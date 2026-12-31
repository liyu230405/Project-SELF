import { TALK, since } from './editions.js'

// One person's serial identifies a work, not its name or who is now holding it.
export const sameWork = (a, b) =>
  !!a && !!b && a.owner === b.owner && a.serial === b.serial && a.theme === b.theme && a.title === b.title

function keep(list, entry) {
  list.push(entry)
  if (list.length > 2) list.splice(1, 1)
}

// A source can lead to both a signed visit and a later conversation.
// Keep the one real event, even after it has left the ordinary diary.
// Neither the event nor a copy is supplied by the save or the interface.
export function keepsPaper(w, actor, id) {
  return (
    w.me.relationships[actor]?.papers?.some((p) => p.source === id) ||
    w.meetingArchive?.[actor]?.some((p) => p.receipts.includes(id)) ||
    w.greetingArchive?.[actor]?.some((p) => p.receipts.includes(id))
  )
}

export function trimPapers(w) {
  if (!w.talkPapers?.length) return
  w.talkPapers = w.talkPapers.filter(({ id, actor }) => keepsPaper(w, actor, id))
}

function incident(stage, source) {
  return { stage, source }
}

// A later conversation may be about a project finished before an
// upgrade. Keep the result the speaker saw at that particular check.
function completion(project, source) {
  const fact = incident('finish', source)
  if (project.finalCheck) fact.result = project.finalCheck
  return fact
}

// One idea, one hands-on detail and the most recent concrete method.
// An author's particular recollection of a project may focus on the
// beginning, middle or end. A preferred phase with no actual work can't
// generate an anecdote. Keep the nearest step they really took instead.
function learn(sheet, spec, text, source) {
  const category = spec.hands.includes(text) ? 'hand' : spec.ideas.includes(text) ? 'idea' : null
  if (!category) return
  const step = { source, text }
  const list = category === 'hand' ? spec.hands : spec.ideas
  const distance = (x) => Math.abs(list.indexOf(x) - sheet.cue[category])
  if (!sheet[category] || distance(text) < distance(sheet[category].text)) sheet[category] = step
  sheet.method = step
}

// Keep specific methods alongside the latest turning point. A
// generic adjustment ("taking a look at it again") is poor evidence. Older
// steps seen at the time of the invitation cite that observation, not a
// fabricated step ID. Never carry a collaborator's memory or private motive.
function startingPoint(w, p, message, spec, roll) {
  const project = p.project
  const source = message.id
  let fact = incident('plan', source)
  if (project.status === '搁置') fact = incident('pause', source)
  else if (project.setback && project.obstacle) fact = incident('block', source)
  else if (project.setback && !project.obstacle) fact = incident('fix', source)
  else if (project.finishedAt != null) fact = completion(project, source)
  else {
    const found = w.events.find((e) => e.id === project.source)
    if (
      found?.actor === p.id &&
      found.kind === 'item' &&
      found.thread?.stage === 'supply' &&
      found.thread.owner === p.id &&
      found.thread.serial === project.id &&
      found.thread.theme === project.theme &&
      found.thread.title === project.title &&
      found.place === spec.place
    )
      fact = incident('supply', found.id)
  }
  const phase = (channel) => Math.floor(roll(w, p.id, channel, project.id) * 3)
  const memory = { fact, cue: { hand: phase(1104), idea: phase(1105) } }
  for (const text of project.steps) learn(memory, spec, text, source)
  return memory
}

export function saveSubject(w, p, date, message, spec, roll) {
  const s = date.subject
  if (
    !since(w, TALK) ||
    !s ||
    s.owner !== p.id ||
    message.actor !== p.id ||
    message.target !== -1 ||
    message.kind !== 'meeting' ||
    date.target !== p.id ||
    date.status !== 'pending' ||
    date.source !== message.id ||
    s.source !== message.id ||
    s.serial !== p.project.id ||
    s.theme !== p.project.theme ||
    s.title !== p.project.title
  )
    return
  const address = w.me.relationships[p.id]
  if (!address) return
  // Only the sender has a record of their own work. The recipient gets
  // the actual message, stamp, date and place, never the progress.
  keep((address.papers ??= []), {
    source: s.source,
    title: s.title,
    theme: s.theme,
    at: date.at,
    posted: message.at,
    island: date.island,
    place: date.place,
    message: message.detail,
  })
  keep((p.subjects ??= []), { ...s, ...startingPoint(w, p, message, spec, roll) })
  trimPapers(w)
}

export function withdrawSubject(w, p, date) {
  if (!since(w, TALK) || !date.subject) return
  const original = p.subjects?.find((s) => s.source === date.subject.source && sameWork(s, date.subject))
  if (original) original.withdrawn = true
}

// Called at the domain event. Neither a projected film nor a look at the
// general archive can teach the author what they did. Retain only changes
// on the work they themselves brought up, in the past tense.
export function rememberStep(w, event) {
  const beat = event.thread
  if (
    beat?.kind !== 'work' ||
    beat.owner !== event.actor ||
    event.actor < 0 ||
    event.participants.length !== 1 ||
    event.shot.people.length !== 1 ||
    !since(w, TALK)
  )
    return
  const list = w.people[beat.owner]?.subjects
  if (!list) return
  for (const s of list) {
    if (s.closed || s.withdrawn || !sameWork(s, beat) || event.id <= s.source) continue
    const step = beat.stage
    if (step === 'supply' && event.kind === 'item' && s.fact.stage === 'plan')
      s.fact = incident(step, event.id)
    if (event.kind !== 'project') continue
    if (['block', 'pause', 'resume', 'fix'].includes(step)) s.fact = incident(step, event.id)
    if (step === 'finish' && ['plan', 'supply'].includes(s.fact.stage)) {
      const j = w.people[beat.owner].project
      s.fact = j?.id === beat.serial ? completion(j, event.id) : incident(step, event.id)
    }
  }
}

// Additional personal steps do not all receive a thread card. Remember the
// latest specific step from the actual work session instead of guessing
// which of the alternatives in a practice was used.
export function rememberMethod(w, p, event, spec) {
  if (!p.subjects || !since(w, TALK)) return
  const j = p.project
  const text = event.shot.activity
  if (
    event.actor !== p.id ||
    event.kind !== 'project' ||
    event.participants.length !== 1 ||
    j.steps.at(-1) !== text ||
    (!spec.ideas.includes(text) && !spec.hands.includes(text))
  )
    return
  for (const s of p.subjects)
    if (
      !s.closed &&
      !s.withdrawn &&
      s.owner === p.id &&
      s.serial === j.id &&
      s.title === j.title &&
      s.theme === j.theme &&
      event.id > s.source
    )
      learn(s, spec, text, event.id)
}

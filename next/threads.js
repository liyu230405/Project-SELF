import { visibleEvents } from './events.js'
import { benchFrame } from './shelf-frame.js'

// A title is not an identity. Shelved projects may resume long after a new
// project has started, and exhibitions continue independently of either.
export function workBeat(p, stage, item = null) {
  const beat = {
    kind: 'work', owner: p.id, stage, serial: item ? item.workId : p.project.id,
    theme: item ? item.theme : p.project.theme, title: item ? item.name : p.project.title,
  }
  if (stage === 'finish' && p.completed === 1) beat.firstCompleted = true
  if (stage === 'open' && p.displays === 0) beat.firstOpened = true
  return beat
}

// The player can watch recorded actions, never unsent correspondence, live
// plans, inferred motives or a cause outside the selected film. Each kind of
// thread must opt in to a list of visible events before it can be shown.
const allowed = {
  work: {
    opportunity: ['start'],
    project: ['start', 'craft', 'block', 'pause', 'resume', 'fix', 'finish', 'reserve', 'measure', 'label', 'keep'],
    item: ['supply', 'retire'],
    public: ['publish', 'open'],
    social: ['help'],
  },
}

function watchable(event, owner) {
  const beat = event.thread
  if (!beat || beat.owner !== owner || !Object.hasOwn(allowed, beat.kind)) return false
  const stages = allowed[beat.kind]
  if (!Object.hasOwn(stages, event.kind) || !stages[event.kind].includes(beat.stage)) return false
  if (event.actor !== owner && beat.stage !== 'help') return false
  return event.shot?.people.includes(owner) && event.participants.includes(owner)
}

function still(event) {
  const { id, actor, at, detail, verb, place, island, kind, shot } = event
  const bench = benchFrame(event)
  return {
    id, actor, at, detail: shot.summary ?? detail, verb, place, island, kind, stage: event.thread.stage,
    ...(bench ? { bench } : {}),
    shot: { place: shot.place, island: shot.island, activity: shot.activity, people: [...shot.people] },
  }
}

// Newest stories first. Steps within a story always run from past to present.
// Nothing in this read model depends on which scenes a player previously saw.
export function collection(w, id) {
  if (!Number.isInteger(id) || !w.people[id]) return []
  const stories = new Map()
  for (const event of visibleEvents(w, 'all').reverse()) {
    if (!watchable(event, id)) continue
    const beat = event.thread
    const key = [beat.kind, id, beat.serial].join(':')
    if (beat.stage === 'start') {
      stories.set(key, {
        id: key, kind: beat.kind, owner: id, serial: beat.serial, title: beat.title, theme: beat.theme,
        initial: beat.serial === 1, firstCompleted: false, firstOpened: false,
        startedAt: event.at, updatedAt: event.at, steps: [],
      })
    }
    // A late retirement from a long-forgotten display is still a valid
    // standalone scene. Never manufacture a missing beginning for it.
    const entry = stories.get(key)
    if (!entry) continue
    if (beat.firstCompleted) entry.firstCompleted = true
    if (beat.firstOpened) entry.firstOpened = true
    entry.updatedAt = event.at
    entry.steps.push(still(event))
  }
  return [...stories.values()].sort((a, b) => b.steps.at(-1).id - a.steps.at(-1).id)
}

// Keep the beginning and present outcome. When the work went through several
// stages, prefer the obstacle and the person who actually turned up to help.
export function highlights(entry) {
  const steps = entry.steps
  if (steps.length <= 5) return steps.slice()
  const selected = new Set([steps[0], steps.at(-1)])
  for (const phase of ['block', 'help', 'finish', 'open', 'pause', 'fix', 'resume', 'craft', 'reserve', 'publish', 'supply']) {
    const step = steps.find(s => s.stage === phase)
    if (step) selected.add(step)
    if (selected.size === 5) break
  }
  return steps.filter(step => selected.has(step))
}

import { DAY, clamp, coPresent, keepAppointment, record, roll, sceneAt } from './events.js'
import { habitScore, valueWeight } from './habits.js'
import { mailPause, visitPause } from './letters.js'
import { practice } from './life.js'
import { currentVisit } from './reunion.js'
import { affect, reject, respond } from './social.js'
import { savedLine } from './bulletin.js'
import { sameWork } from './work-memory.js'
import { writeLine } from './talk-lines.js'
import { TALK, since } from './editions.js'

const mine = (w, id) => Number.isInteger(id) && !Object.is(id, -0) && id >= 0 && w.me.known.includes(id)
const positive = (n) => Number.isSafeInteger(n) && n > 0
const voices = ['ask', 'imagine', 'differ', 'quote', 'contrast']
const usesLine = (voice) => voice === 'quote' || voice === 'contrast'
const keys = ['type', 'target', 'moment', 'paper', 'voice', 'clip', 'page']

export function validSpeech(a) {
  if (
    !a ||
    typeof a !== 'object' ||
    Array.isArray(a) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(a)) ||
    !keys.every((k) => Object.hasOwn(a, k)) ||
    Reflect.ownKeys(a).length !== keys.length ||
    a.type !== 'speak' ||
    !voices.includes(a.voice) ||
    !Number.isInteger(a.target) ||
    Object.is(a.target, -0) ||
    a.target < 0 ||
    a.target >= 8 ||
    !positive(a.moment) ||
    !positive(a.paper)
  )
    return false
  return usesLine(a.voice)
    ? positive(a.clip) && positive(a.page)
    : Object.is(a.clip, 0) && Object.is(a.page, 0)
}

// A greeting earns neither a commitment nor a hold on the other person's
// day. They can still move, fall asleep, meet somebody else or decline.
export function heardHello(w, p, event, accepted) {
  if (!since(w, TALK)) return
  delete w.me.hello
  if (
    !accepted ||
    !coPresent(w.me, p) ||
    !w.me.relationships[p.id]?.papers?.length ||
    mailPause(w, p.id) ||
    visitPause(w, p.id) ||
    w.me.known.some((n) => currentVisit(w, n))
  )
    return
  w.me.hello = {
    id: event.id,
    target: p.id,
    at: w.min,
    place: event.place,
    island: event.island,
    until: Math.min(w.min + 5, p.nextAt),
  }
}

// Only a signed visit in progress, or the brief exchange just started in
// the same place. No certificate of presence from a diary or a film.
function opening(w, id) {
  if (!since(w, TALK) || !mine(w, id)) return null
  const p = w.people[id]
  if (
    !p ||
    p.sleeping ||
    p.talkingUntil > w.min ||
    p.withFriendUntil > w.min ||
    !coPresent(w.me, p) ||
    p.relationships[-1]?.aloneUntil > w.min
  )
    return null
  const visit = currentVisit(w, id)
  if (visit) return visit.subject ? { ...visit, arranged: true } : null
  const h = w.me.hello
  if (
    !h ||
    h.target !== id ||
    w.min < h.at ||
    w.min >= h.until ||
    w.min >= p.nextAt ||
    h.island !== p.location ||
    h.place !== p.place ||
    p.relationships[-1]?.lastHello !== h.at ||
    mailPause(w, id) ||
    visitPause(w, id) ||
    w.me.known.some((n) => currentVisit(w, n)) ||
    w.me.appointments.some((d) => d.target === id && d.arrived)
  )
    return null
  const e = sceneAt(w, h.id)
  if (
    !e ||
    e.target !== id ||
    e.actor !== -1 ||
    e.verb !== '当面打招呼' ||
    e.at !== h.at ||
    e.place !== h.place ||
    e.island !== h.island ||
    !e.shot.people.includes(id)
  )
    return null
  return { ...h, arranged: false }
}

function subjects(w, id) {
  const moment = opening(w, id)
  if (!moment) return []
  const address = w.me.relationships[id]
  // A new signed invitation is the author's choice to meet again. The
  // cooldown only prevents pursuing someone from place to place unasked.
  if (
    address.lastSpoken &&
    (address.lastSpoken.moment === moment.id || (!moment.arranged && w.min < address.lastSpoken.at + DAY))
  )
    return []
  return (address.papers ?? [])
    .slice()
    .reverse()
    .flatMap((paper) => {
      if (moment.arranged ? paper.source !== moment.subject.source : paper.at >= w.min) return []
      const author = w.people[id].subjects?.find((s) => s.source === paper.source)
      if (
        !author ||
        author.closed ||
        author.withdrawn ||
        author.owner !== id ||
        author.title !== paper.title ||
        author.theme !== paper.theme ||
        (moment.arranged && !sameWork(author, moment.subject))
      )
        return []
      const clip = address.clipping
      const line =
        sameWork(clip, author) && clip.at <= w.min && clip.source > clip.page && clip.text
          ? savedLine(w, id)
          : null
      return [{ moment, author, paper, line }]
    })
}

// This is all that crosses the table before the player speaks. In particular
// a blank or unfinished work has exactly the same options as its namesake.
export function tableTopics(w, id) {
  return subjects(w, id).map(({ moment, paper, line }) => ({
    target: id,
    moment: moment.id,
    arranged: moment.arranged,
    until: moment.until,
    ...paper,
    line,
  }))
}

export function speechDraft(w, action) {
  if (!validSpeech(action)) return null
  const topic = tableTopics(w, action.target).find(
    (t) => t.moment === action.moment && t.source === action.paper,
  )
  if (!topic) return null
  if (usesLine(action.voice) && (topic.line?.source !== action.clip || topic.line.page !== action.page))
    return null
  return {
    text: writeLine(topic, action.voice),
    title: topic.title,
    theme: topic.theme,
    at: topic.at,
    until: topic.until,
    posted: topic.posted,
    arranged: topic.arranged,
    quoted: usesLine(action.voice),
  }
}

export function possibleLines(topic) {
  if (!topic) return []
  const { target, moment, source: paper, line } = topic
  const choices = line ? ['quote', 'contrast', 'ask', 'imagine', 'differ'] : voices.slice(0, 3)
  return choices.map((voice) => {
    const quote = usesLine(voice)
    return {
      type: 'speak',
      target,
      moment,
      paper,
      voice,
      clip: quote ? line.source : 0,
      page: quote ? line.page : 0,
    }
  })
}

function response(w, p, sheet, voice, line) {
  const t = p.traits
  const rel = p.relationships[-1]
  const sharing = habitScore(p, 'milestone') - 50
  const chance = clamp(
    0.67 +
      0.003 * sharing +
      0.003 * (t.social - t.autonomy) +
      0.003 * (p.energy - 52) +
      0.004 * (rel.trust - 38) +
      0.1 * valueWeight(p, '亲密'),
    0.14,
    0.92,
  )
  // Different phrasings cannot reroll the same invitation. The speech
  // can influence which detail comes up, not purchase a reply.
  const choice = roll(w, p.id, 1101, sheet.serial)
  if (choice > chance) {
    if (choice > chance + (1 - chance) * 0.56)
      return { pose: 'quiet', verb: '没有接话', detail: p.name + '没有接话。' }
    const words = ['这件事，今天就不说了吧。', '这段我想自己留着。', '说到这儿就好。']
    const phrase = words[Math.floor(roll(w, p.id, 1102, sheet.serial) * words.length)]
    return { pose: 'pass', verb: '婉拒这个话题', detail: p.name + '说：“' + phrase + '”' }
  }
  const spec = practice(sheet.theme)
  const test = sheet.fact.result ?? spec.test
  const snag = spec.snag
  const fact = sheet.fact.stage
  // A picture can bring an early idea back. A practical suggestion can
  // remind the maker of working with their hands. The archive comes from
  // *this* work, even if a later one has exactly the same title.
  const priority = {
    ask: ['method', 'hand', 'idea'],
    imagine: ['idea', 'method', 'hand'],
    differ: ['hand', 'method', 'idea'],
    quote: ['method', 'idea', 'hand'],
    contrast: ['hand', 'idea', 'method'],
  }
  const methods = priority[voice]
    .map((k) => sheet[k]?.text)
    .filter(
      (s) => s && (spec.ideas.includes(s) || spec.hands.includes(s)) && (!line || !line.text.includes(s)),
    )
  const tell = {
    plan: '我当初想的是，先去' + spec.place + '找' + spec.material + '。',
    supply: '我还记得在' + spec.place + '找到的那' + spec.material + '。',
    block: '我记得有个地方把我难住了。' + snag + '。',
    pause: '有一阵子，' + snag + '。还没做完，我就把它收起来了。',
    resume: '我把它搁下过。后来，又拿出来接着做了。',
    fix: '有一回，' + snag + '。后来我' + spec.fix + '。',
    finish: '我还记得最后试的那次。' + test + '。',
  }[fact]
  const echo =
    line &&
    ([spec.fix, test].some((s) => line.text.includes(s) && tell.includes(s)) ||
      ((line.text.includes(snag) || (sheet.theme === '木工' && line.text.includes('一边下水就往左歪'))) &&
        tell.includes(snag)))
  const turn = ['block', 'pause', 'resume', 'fix'].includes(fact)
  const intro = {
    ask: '有一步我记得很清楚。我',
    imagine: '我想到的是另一幕。那时候我',
    differ: '我那次倒是',
    quote: '记得。那会儿我',
    contrast: '听你这么一说，我又想起一个细节。我',
  }[voice]
  // An earlier conversation is a cue, never a new source of facts.
  // If this happens to be the sixth boat in a row, the person may have
  // something to tell besides the same crooked first launch. Prefer a
  // detail not recently shared with me, even across differently titled work.
  const answers = [...new Set(methods)].map((step) => ({ topic: step, words: intro + step + '。' }))
  if (!echo && (turn || fact === 'finish' || !answers.length)) {
    const story = { topic: tell, words: voice === 'quote' ? '记得。' + tell : tell }
    if (turn && (voice === 'ask' || voice === 'quote')) answers.unshift(story)
    else answers.push(story)
  }
  const prior = rel.told ?? []
  const fresh = (a) => !prior.some((o) => o.topic === a.topic)
  const last = prior.at(-1)
  const pick = answers.find(fresh) ?? answers.find((a) => a.topic !== last?.topic) ?? answers[0]
  const words = pick?.words ?? '这句我也记得。'
  return { pose: 'tell', verb: '讲起这件作品', detail: p.name + '说：“' + words + '”', topic: pick?.topic }
}

export function sayIt(w, a) {
  const draft = speechDraft(w, a)
  if (!draft) return reject('刚才那一面或手里的摘句有了变化。这句话没有说出口。')
  const { moment, author, paper, line } = subjects(w, a.target).find((row) => row.paper.source === a.paper)
  const p = w.people[a.target]
  const answer = response(w, p, author, a.voice, draft.quoted ? line : null)
  const question = record(
    w,
    -1,
    'conversation',
    draft.quoted ? '念出摘句' : '提起那件作品',
    '我说：“' + draft.text + '”',
    {
      target: p.id,
      with: [p.id],
      cause: paper.source,
    },
  )
  question.meetingPose = draft.quoted ? 'quote' : 'ask'
  question.appointment = moment.arranged ? moment.id : question.id
  if (!moment.arranged) keepAppointment(w, p.id, question, true)
  const receipt = record(w, p.id, 'conversation', answer.verb, answer.detail, {
    target: -1,
    with: [-1],
    cause: question.id,
  })
  receipt.meetingPose = answer.pose
  receipt.appointment = question.appointment
  w.me.relationships[p.id].lastSpoken = { moment: moment.id, at: w.min, first: question.id, last: receipt.id }
  for (const old of p.subjects) if (sameWork(old, author)) old.closed = question.id
  affect(w, p, -1, question, 0)
  const address = affect(w, p, -1, receipt, 0)
  if (answer.topic)
    address.told = [...(address.told ?? []).slice(-1), { source: receipt.id, topic: answer.topic }]
  return {
    ...respond(answer.detail, answer.pose),
    question: question.id,
    reply: receipt.id,
    visit: question.appointment,
  }
}

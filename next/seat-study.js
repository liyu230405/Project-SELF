import { ITEMS } from './identity.js'
import { deriveHabits, seatQuestion } from './habits.js'
import { portrait } from './origin.js'
import { takeBreak, finishReading } from './life.js'

const questions = new Map(ITEMS.filter((q) => seatQuestion(q.id)).map((q) => [q.id, q]))
const weights = { window: -1, table: 1, either: 0 }
export const tokenAt = (topic) => (topic === 'reading' ? 'book' : 'cup')

// One answer in the draft, whichever entrance the player used. The two
// questions were written in opposite orders. Never infer meaning from an index.
export function placed(draft, topic) {
  if (topic === 'tiredSeat') return draft.tiredSeat
  const value = questions.get(topic)?.choices[draft.answers[topic]]?.value
  if (value == null) return
  return value < 0 ? 'window' : value > 0 ? 'table' : 'either'
}

export function placeSeat(draft, topic, chair) {
  if (!seatQuestion(topic) && topic !== 'tiredSeat') return false
  if (chair !== 'clear' && !Object.hasOwn(weights, chair)) return false
  const target = topic === 'tiredSeat' ? draft : draft.answers
  if (chair === 'clear') {
    if (!Object.hasOwn(target, topic)) return false
    delete target[topic]
    return true
  }
  const next =
    topic === 'tiredSeat' ? chair : questions.get(topic).choices.findIndex((x) => x.value === weights[chair])
  if (target[topic] === next) return false
  target[topic] = next
  return true
}

export function seatPhrase(draft, topic) {
  if (topic === 'tiredSeat') {
    const chosen = placed(draft, topic)
    if (chosen === 'window') return '有点累时，我常回家坐在窗边。'
    if (chosen === 'table') return '有点累时，我常到长桌边找人聊聊。'
    if (chosen === 'either') return '有点累时，坐哪儿我都行。'
    return ''
  }
  const choice = questions.get(topic)?.choices[draft.answers[topic]]
  if (!choice) return ''
  const intro = topic === 'reading' ? '读完喜欢的书' : '手里的活告一段落'
  if (choice.value === 0) return intro + '，独处或聊天都行。'
  const where =
    topic === 'reading'
      ? choice.value > 0
        ? '找人聊聊结尾'
        : '一个人重读几页'
      : choice.value > 0
        ? '去长桌边聊聊'
        : '到窗边独自歇会儿'
  return intro + '，我' + (Math.abs(choice.value) < 1 ? '稍微偏爱' : '常常') + where + '。'
}

export function seatShort(draft, topic) {
  const chair = placed(draft, topic)
  if (!chair) return '还没放'
  if (chair === 'either') return '都可以'
  const lean = Math.abs(questions.get(topic)?.choices[draft.answers[topic]]?.value) === 0.5
  return (lean ? '略偏' : '') + (chair === 'window' ? '窗边' : '长桌')
}

// A paper scene begins just as work stops or the last page turns. Each
// trial gets a disposable actor and runs the same actions as the island.
// No simulated future, player memories, voyage seed or save API enters it.
// Changing an answer never chooses a different day or a more flattering draw.
const conditions = { unwind: 72, reading: 72, tiredSeat: 40, sleepy: 24 }
export function studySeat(draft, topic, who = 0, day = 0) {
  if (!Object.hasOwn(conditions, topic) || ![0, 1].includes(who) || !Number.isInteger(day) || day < 0)
    throw new RangeError('请选要试的那一幕。')
  const report = portrait(draft)
  const person = {
    id: who,
    island: '练习岛',
    location: '练习岛',
    place: topic === 'reading' ? '图书馆' : '工坊',
    energy: conditions[topic],
    mood: 62,
    interests: [...draft.interests],
    routine: { chores: true, work: 2, pastimes: [], leisure: 0 },
    traits: report.traits,
    habits: deriveHabits(draft, report),
    lessons: [],
    memory: [],
  }
  const world = {
    seed: 0x53454154,
    min: day * 1440,
    startMinute: 900,
    islands: [person.island],
    people: [],
    seq: 0,
    events: [],
  }
  world.people[who] = person
  if (topic === 'reading') finishReading(world, person)
  else takeBreak(world, person)
  const event = world.events[0]
  const where = event.verb === '小睡一会儿' ? 'sleep' : event.place === '住处' ? 'window' : 'table'
  return { where, place: event.place, verb: event.verb, line: event.detail, pose: event.breakPose }
}

// Trying a seat and adopting a habit are two separate acts. Dismissing
// the scene must leave even a partially completed draft exactly as it was.
export function compareTired(draft, chair, who = 0, day = 0) {
  const before = studySeat(draft, 'tiredSeat', who, day)
  const afterDraft = { ...draft }
  placeSeat(afterDraft, 'tiredSeat', chair)
  const after = studySeat(afterDraft, 'tiredSeat', who, day)
  return { before, after, moved: before.where !== after.where }
}

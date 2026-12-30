import { dayOf, midnight, record, roll } from './events.js'
import { afterBreakfast, afterDinner, breakfastChoice, dinnerChoice } from './bread-choice.js'
import { breakfastPlace, indoors, soups } from './bread-frame.js'
import { BREAD, since } from './editions.js'

const nextDay = (time, parcel) =>
  time.day === parcel.day + 1 && time.at > parcel.at && time.minute >= 240 && time.minute < 720
const suppers = ['save', 'warm']
const mornings = ['toast', 'milk', 'other']
const indoor = (p) => !p.away && indoors(p.place) && (p.place !== '住处' || p.home === p.island)
const clock = (w) => ({ at: w.min, day: dayOf(w), minute: w.min - midnight(w) })

// The corner is part of this person's supper, with the meal event as its
// unique receipt. It neither appears in a visitor's bag nor uses up an
// exhibit, material, crafted gift, or future inventory number.
function finishSupper(p, event, ctx, soup, choice) {
  const source = event.id
  const previous = p.supper
  const ordinal = (previous?.ordinal ?? 0) + 1
  const serving = (p.supper = { day: ctx.day, ordinal })
  event.bread = { source, ordinal, stage: choice, soup }
  if (p.id >= 0) serving.history = afterDinner(previous?.history, ctx, choice)
  const lead = p.place === '住处' ? '端了一碗' : '在店里点了一碗'
  const bowl = lead + soups[soup] + '，配一只小餐包。'
  if (choice === 'save') {
    serving.packet = { owner: p.id, source, day: ctx.day, at: event.at, soup }
    event.detail =
      bowl +
      (soup === 'broth'
        ? '留下最后一角，用纸折好，装进随身的提袋。'
        : '把边上最脆的那一角掰下来。包好放进提袋，明早再吃。')
  } else {
    event.detail =
      bowl +
      (soup === 'broth'
        ? '掰到最后一角，蘸着热汤吃完了。'
        : '碗底还留了一圈浓汤。拿最后一角面包抹净，趁热吃掉了。')
  }
}

function finishPacket(p, event, ctx, packet, choice) {
  const state = p.supper
  event.bread = { source: packet.source, ordinal: state.ordinal, stage: choice, soup: packet.soup }
  event.cause = packet.source
  if (p.id >= 0) state.history = afterBreakfast(state.history, packet, ctx, choice)
  delete state.packet
  if (choice === 'late') {
    event.detail = '那天包好的一角没赶上第二天的早饭。把硬面包放进厨余桶，叠起了空纸。'
  } else if (choice === 'other') {
    event.detail = '拆开昨晚的纸包，又改了主意。把那一角放进厨余盒。' + event.detail
  } else if (choice === 'toast') {
    event.detail =
      p.place === '面包店'
        ? '把昨晚留的那一角拿到店里烘热。咬开时，碎屑都落在摊开的包纸上。'
        : '把昨晚的纸包拆开。面包烤得边上微微发焦，趁脆吃掉了。'
  } else {
    event.detail = indoors(p.place)
      ? '把昨晚包好的一角掰成小块，就着一杯牛奶吃完了。'
      : '摊开昨晚的包纸。吹着风，一口牛奶一口面包，吃完了那一角。'
  }
}

// Autonomous meals use the original event; no extra visit, stamina,
// scheduled decision or duplicate breakfast is produced by the package.
export function mealCorner(w, p, event, weather, soup, dish) {
  if (
    !since(w, BREAD) ||
    p.id < 0 ||
    p.sleeping ||
    p.away ||
    w.people[p.id] !== p ||
    !event ||
    event !== w.events[0] ||
    event.actor !== p.id ||
    event.kind !== 'activity' ||
    event.at !== w.min ||
    event.place !== p.place ||
    event.island !== p.location ||
    event.verb !== p.activity ||
    event.bread ||
    event.shot?.people?.length !== 1 ||
    event.shot.people[0] !== p.id
  )
    return false
  const ctx = { ...clock(w), seed: w.seed, id: p.id, place: p.place, weather, dish }
  const state = p.supper
  const packet = state?.packet
  if (event.verb === '吃早饭' && packet && nextDay(ctx, packet) && breakfastPlace(event.place)) {
    const choice = breakfastChoice(packet, ctx)
    if (!choice || packet.source >= event.id) return false
    finishPacket(p, event, ctx, packet, choice)
    return true
  }
  // Even if a journey cost a character breakfast, missing it does not
  // count as actively changing their mind. Never grant a later lesson.
  if (packet && ctx.day > packet.day && (ctx.day > packet.day + 1 || ctx.minute >= 720)) delete state.packet
  if (
    event.verb !== '吃晚饭' ||
    !indoors(event.place) ||
    !Object.hasOwn(soups, soup) ||
    (state && ctx.day - state.day < 2)
  )
    return false
  const choice = dinnerChoice(w.checkpoint.table, state?.history, ctx)
  if (!choice) return false
  finishSupper(p, event, ctx, soup, choice)
  return true
}

// Myself can arrive late, choose either supper, or walk out. A packet
// is kept in its own pocket until I personally do something with it.
// No method called from the clock can commit an action on my behalf.
const formats = {
  breadSupper: ['type', 'day', 'island', 'place', 'soup', 'choice'],
  breadPacket: ['type', 'day', 'island', 'place', 'source', 'choice'],
}
export const BREAD_ACTIONS = Object.freeze(Object.keys(formats))
export function validBreadAction(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a) || !BREAD_ACTIONS.includes(a.type)) return false
  const proto = Object.getPrototypeOf(a)
  if (proto !== Object.prototype && proto !== null) return false
  const fields = formats[a.type]
  if (
    Reflect.ownKeys(a).length !== fields.length ||
    !fields.every(
      (k) =>
        Object.getOwnPropertyDescriptor(a, k)?.enumerable &&
        Object.hasOwn(Object.getOwnPropertyDescriptor(a, k), 'value'),
    )
  )
    return false
  if (
    typeof a.island !== 'string' ||
    !a.island.length ||
    a.island.length > 12 ||
    !Number.isSafeInteger(a.day) ||
    a.day < 0 ||
    Object.is(a.day, -0)
  )
    return false
  if (a.type === 'breadSupper')
    return (
      indoors(a.place) &&
      suppers.includes(a.choice) &&
      typeof a.soup === 'string' &&
      Object.hasOwn(soups, a.soup)
    )
  return (
    Number.isSafeInteger(a.source) &&
    a.source > 0 &&
    (a.choice === 'late' || a.choice === 'toast'
      ? indoors(a.place)
      : mornings.includes(a.choice) && breakfastPlace(a.place))
  )
}

export function myTable(w) {
  const me = w.me
  const state = me.supper
  const parcel = state?.packet
  const { day, minute } = clock(w)
  const here = indoor(me)
  const today = { day, place: me.place, island: me.island }
  if (!since(w, BREAD)) return null
  if (parcel) {
    const packet = { ...parcel }
    const args = { ...today, type: 'breadPacket', source: packet.source }
    if (day === packet.day || (day === packet.day + 1 && minute < 240))
      return { phase: 'waiting', packet, options: [] }
    if (day > packet.day + 1 || minute >= 720)
      return { phase: 'late', packet, options: here ? [{ ...args, choice: 'late' }] : [] }
    const atSeat = here || (!me.away && me.place !== '住处' && breakfastPlace(me.place))
    const options = atSeat
      ? mornings.filter((c) => here || c !== 'toast').map((choice) => ({ ...args, choice }))
      : []
    return { phase: 'morning', packet, options }
  }
  if (state?.day === day) return { phase: 'finished', options: [] }
  if (minute < 1020) return { phase: 'later', options: [] }
  // One bowl per person per evening, even after a walk to a second island.
  const soup = roll(w, -1, 1844, day) < 0.5 ? 'broth' : 'potato'
  const options = here ? suppers.map((choice) => ({ ...today, type: 'breadSupper', soup, choice })) : []
  return { phase: 'evening', soup, options }
}

export function breadAction(w, a) {
  const no = { ok: false, message: '这顿饭已经变了，看看现在桌上有什么。' }
  if (!validBreadAction(a)) return no
  const table = myTable(w)
  if (!table?.options.some((candidate) => formats[a.type].every((k) => candidate[k] === a[k]))) return no
  const me = w.me
  const supper = a.type === 'breadSupper'
  const late = a.choice === 'late'
  me.activity = supper ? '吃晚饭' : late ? '收拾纸包' : '吃早饭'
  const detail =
    a.choice === 'other'
      ? indoors(me.place)
        ? '今天另外吃了一碗热粥。'
        : '打开带来的食盒，趁热喝了粥。'
      : ''
  const event = record(w, -1, 'activity', me.activity, detail)
  if (supper) finishSupper(me, event, clock(w), a.soup, a.choice)
  else finishPacket(me, event, clock(w), table.packet, a.choice)
  return { ok: true, outcome: a.choice, message: event.detail }
}

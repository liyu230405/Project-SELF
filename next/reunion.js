import { coPresent, keepAppointment, record } from './events.js'
import { transfer } from './life.js'
import { tagReceipt } from './item-trail.js'
import { KEPT, since } from './editions.js'
import { presentForMe, rememberRefusal } from './gift-memory.js'
import { cancelCard } from './schedule.js'
import { affect, respond, reject } from './social.js'

const keys = {
  callOff: ['type', 'target', 'reference'],
  joinVisit: ['type', 'target', 'reference'],
  takeReturn: ['type', 'target', 'visit', 'item'],
  declineReturn: ['type', 'target', 'visit', 'item'],
  goodbye: ['type', 'target', 'visit'],
}
export const MEETING_ACTIONS = Object.freeze(Object.keys(keys))

export function validMeeting(a) {
  if (
    !a ||
    typeof a !== 'object' ||
    Array.isArray(a) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(a)) ||
    !MEETING_ACTIONS.includes(a.type)
  )
    return false
  const fields = keys[a.type]
  return (
    fields.length === Reflect.ownKeys(a).length &&
    fields.every(
      (k) =>
        Object.hasOwn(a, k) &&
        (k === 'type' ||
          (Number.isSafeInteger(a[k]) &&
            (k === 'target' ? a[k] >= 0 && a[k] < 8 && !Object.is(a[k], -0) : a[k] > 0))),
    )
  )
}

export function beginVisit(w, p, date, event) {
  const rel = w.me.relationships[p.id]
  // A new meeting ends an impromptu exchange, even at the very same
  // table. Saying goodbye cannot restore a draft addressed a minute ago.
  delete w.me.hello
  event.meetingPose = 'nod'
  event.appointment = event.id
  keepAppointment(w, p.id, event)
  const visit = { id: event.id, at: w.min, until: p.nextAt, island: date.island, place: date.place }
  if (date.subject) visit.subject = { ...date.subject }
  rel.visit = visit
  if (!w.me.lastSlot || w.me.lastSlot.at <= date.at) w.me.lastSlot = { target: p.id, at: date.at }
  p.withMeUntil = visit.until
  return visit
}

function atVisit(w, p) {
  const visit = w.me.relationships[p.id]?.visit
  if (
    !visit ||
    visit.closed ||
    w.min >= visit.until ||
    p.withMeUntil !== visit.until ||
    visit.island !== p.location ||
    visit.place !== p.place ||
    !coPresent(p, w.me)
  )
    return null
  return visit
}

export function currentVisit(w, id) {
  if (!Number.isInteger(id) || !w.me.known.includes(id)) return null
  const v = atVisit(w, w.people[id])
  return v ? structuredClone(v) : null
}

export function offerReturn(w, p, gift) {
  const visit = atVisit(w, p)
  if (
    !visit ||
    visit.offer ||
    !gift ||
    gift.maker !== p.id ||
    gift.owner !== p.id ||
    gift.kind !== 'work' ||
    !p.bag.includes(gift)
  )
    return
  if (since(w, KEPT) && presentForMe(w, p) !== gift) return
  // Only the visible object and offer cross the table. No claim about
  // where the wood came from, and no transfer before an answer.
  const e = record(
    w,
    p.id,
    'item',
    '递出一份回礼',
    p.name + '拿出《' + gift.name + '》。“上回收了你的礼物，这件是我做的。愿意收下吗？”',
    { with: [-1], target: -1, cause: visit.id, item: gift.id },
  )
  e.meetingPose = 'offer'
  e.appointment = visit.id
  visit.offer = { item: gift.id, name: gift.name, theme: gift.theme, source: e.id }
  const b = affect(w, p, -1, e, 0)
  b.receivedGift = null
}

function returnGift(w, p, visit, a) {
  const offered = visit.offer
  if (!offered || offered.result || offered.item !== a.item) return reject('这件回礼已经不在桌上了。')
  const gift = p.bag.find((i) => i.id === a.item && i.owner === p.id && i.kind === 'work' && i.maker === p.id)
  if (!gift) return reject('这件东西已不在对方手里。')
  const take = a.type === 'takeReturn'
  if (take && w.me.bag.length >= 32) return reject('背包放不下了。空出一格，再决定收不收。')
  if (take) {
    transfer(p, w.me, gift)
    tagReceipt(w, gift)
  } else if (since(w, KEPT)) rememberRefusal(w, p, -1, gift.id)
  offered.result = take ? 'taken' : 'declined'
  const detail = take
    ? '我收下了' + p.name + '做的《' + gift.name + '》。'
    : '我向' + p.name + '道谢，请对方留着《' + gift.name + '》。'
  const event = record(w, -1, 'item', take ? '收下回礼' : '谢过心意', detail, {
    with: [p.id],
    target: p.id,
    cause: offered.source,
    item: a.item,
  })
  event.meetingPose = take ? 'take' : 'decline'
  event.appointment = visit.id
  affect(w, p, -1, event, 0)
  return respond(detail, offered.result)
}

// A shared event has two physical participants. A trip away ends that
// moment, without making the player say anything, even on an immediate return.
function leave(w, p, spoken) {
  const visit = atVisit(w, p)
  if (!visit) return
  visit.closed = spoken ? 'farewell' : 'left'
  if (visit.offer && !visit.offer.result) visit.offer.result = 'kept'
  delete p.withMeUntil
  p.activity = '收起约纸'
  p.nextAt = Math.min(p.nextAt, w.min + 5)
  const detail = spoken ? '我向' + p.name + '挥了挥手道别。' : p.name + '收起了约纸。'
  const e = record(w, spoken ? -1 : p.id, 'meeting', spoken ? '挥手道别' : '这一面结束了', detail, {
    with: [spoken ? p.id : -1],
    target: spoken ? p.id : -1,
    cause: visit.id,
  })
  if (spoken) {
    e.meetingPose = 'bye'
    e.appointment = visit.id
  }
  affect(w, p, -1, e, 0)
  return detail
}
export function leaveVisits(w) {
  for (const id of w.me.known) if (w.people[id].withMeUntil) leave(w, w.people[id], false)
}

export function meetingAction(w, a) {
  if (!validMeeting(a) || !w.me.known.includes(a.target)) return reject('请先核对约纸。')
  if (a.type === 'callOff') return cancelCard(w, a)
  const p = w.people[a.target]
  const visit = atVisit(w, p)
  if (!visit || visit.id !== a.visit) return reject('那一次见面已经结束了。')
  if (a.type === 'goodbye') return respond(leave(w, p, true))
  return returnGift(w, p, visit, a)
}

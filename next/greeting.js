import { DAY, dayOf, record, remember, roll } from './events.js'
import { coatName } from './coats.js'
import { respond } from './social.js'
import { NOD, since } from './editions.js'

// A wish belongs to this particular break. It only counts while the
// person who wanted company is still here, doing that same thing.
function wantsCompany(w, p) {
  const aim = p.routine?.company
  return !!(
    aim &&
    ['reading', 'unwind'].includes(aim.id) &&
    !p.away &&
    !p.sleeping &&
    p.lastDecision === aim.at &&
    p.activity === aim.activity &&
    p.location === aim.island &&
    p.place === aim.place &&
    w.min >= aim.at &&
    w.min - aim.at <= 75 &&
    w.min < p.nextAt
  )
}

// No points for an invitation or a present. A meeting that actually
// took place can make it easier to pick up a conversation for a few days.
function familiar(w, b) {
  const last = b.lastMeeting
  if (b.missed || !Number.isSafeInteger(last) || last < 0 || last > w.min || w.min - last >= 7 * DAY) return 0
  return Math.max(0, 1 - (dayOf(w) - dayOf(w, last)) / 7)
}

export function greetingWish(w, p, b = p.relationships[-1] ?? {}) {
  if (w.min < b.aloneUntil || p.energy < 28) return 'alone'
  const { social } = p.traits
  if (!since(w, NOD)) return p.traits.autonomy - social > 38 ? 'alone' : 'talk'

  // One inclination for the day. The situation can change, the number of
  // clicks, gifts or letters cannot buy another draw.
  const inclination = roll(w, p.id, 70501, dayOf(w))
  if (p.lastDecision === 0) {
    // Still at the pier with a first plan. This expires at the first
    // autonomous decision, even if they decide to stay at the pier.
    const ready = Math.max(0, Math.min(1, (social - 20) * 0.06))
    if (inclination >= ready) return 'alone'
    return inclination < ready * ready ? 'talk' : 'nod'
  }

  const company = wantsCompany(w, p)
  const condition = (p.energy - 55) / 75 + (p.mood - 60) / 100
  const ease = (social - 24) / 13 + condition + (company ? 1.7 : 0) + familiar(w, b) * 0.9
  const talk = Math.round(1000 / (1 + Math.exp(-ease))) / 1000
  if (inclination < talk) return 'talk'
  // Usually a passing nod is enough. Only an express request for time
  // alone blocks a subsequent invitation or gift.
  if (!company && inclination >= 1 - (1 - talk) * 0.18) return 'alone'
  return 'nod'
}

// A face remembered by the two people at this encounter. In particular,
// never create a relationship on either side, nor promote a one-way
// contact to a mutual introduction when a card is read later.
export function passingNod(w, p) {
  const name = w.me.known.includes(p.id) ? p.name : '穿' + coatName(p.id) + '外套的那个人'
  const detail = '我打了声招呼。' + name + '点了点头，又转过身去。'
  const moment = record(w, -1, 'discovery', '当面打招呼', detail, { target: p.id, with: [p.id] })
  remember(p, moment, '有人打招呼，我点了点头。')
  const faces = (w.me.passing ??= {})
  faces[p.id] = { since: faces[p.id]?.since ?? w.min, at: w.min }
  delete w.me.hello
  return respond(detail, 'nod')
}

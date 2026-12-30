import { DAY, dayOf, midnight, roll, record, clamp, sceneAt } from './events.js'
import { planDay } from './life.js'
import { stopMinutes } from './visits.js'
import { MEETING, since } from './editions.js'
import { send, noteVisit, affect, respond, reject } from './social.js'
import { visitPause } from './letters.js'
import { closeProposal } from './correspondence.js'
import { withdrawSubject } from './work-memory.js'

export const reserved = 30
export const visitLength = 25
export const cancellation = '这回我去不了了，先跟你说一声。'

function inOutbox(w, id) {
  const address = w.me.relationships[id]
  if (address.asked) return address.asked
  // At an edition boundary the sender may have the original public
  // envelope but no local copy yet. Recover only that outgoing proposal.
  const prior = w.people[id].invitation
  if (!prior) return null
  const sent = sceneAt(w, prior.source)
  if (sent?.actor === -1 && sent.target === id && sent.kind === 'meeting') {
    const { island, place, at, source } = prior
    return { island, place, at, source }
  }
  return null
}

// An unanswered invitation holds time for its writer only. Nobody can
// commit me by mailing a proposal. No preview inspects a reader's plan.
export function sentCards(w) {
  const list = []
  for (const id of w.me.known) {
    const sent = inOutbox(w, id)
    if (sent) list.push({ target: id, status: 'asked', ...sent })
  }
  return list
}

// A previous ruleset could already have signed two meetings in one slot.
// Reading them must not change the past or silently select the first signer.
export function overlapping(w, card) {
  return (
    card.status === 'agreed' &&
    (card.overlap ||
      w.me.appointments.some(
        (d) => d.target !== card.target && d.status === 'agreed' && Math.abs(d.at - card.at) < reserved,
      ))
  )
}

export function myCalendar(w) {
  // In particular, do not expose a planned landing, the writer's activity,
  // or an arrival for which there was no message.
  const signed = w.me.appointments.map((card) => {
    const { target, status, island, place, at, source, signed, subject } = card
    return {
      target,
      status,
      island,
      place,
      at,
      source,
      ...(signed ? { signed } : {}),
      ...(subject ? { subject: { ...subject } } : {}),
      ...(overlapping(w, card) ? { overlap: true } : {}),
    }
  })
  return [...signed, ...sentCards(w)].sort((a, b) => a.at - b.at)
}
export function conflict(w, at, except = -1) {
  if (!Number.isSafeInteger(at)) return null
  const occupied = myCalendar(w).find(
    (a) =>
      a.status !== 'pending' &&
      a.target !== except &&
      a.at > w.min - reserved &&
      Math.abs(a.at - at) < reserved,
  )
  if (occupied) return { ...occupied }
  // A visit that just began keeps the rest of its half-hour. Movement is
  // always free and only the next commitment checks the reservation.
  const slot = w.me.lastSlot
  return slot && at < slot.at + reserved && at >= slot.at ? { ...slot } : null
}

export function waitingOnMe(w, p) {
  return w.me.appointments.some(
    (d) =>
      d.target === p.id &&
      d.status === 'agreed' &&
      (d.arrived || (p.headingTo === d.signed && d.signed != null)),
  )
}
export const occupiedUntil = (p) => Math.max(p.withMeUntil ?? 0, p.withFriendUntil ?? 0, p.talkingUntil ?? 0)

function planned(w, p, at) {
  const day = dayOf(w, at)
  return p.routine.day === day ? p.routine : planDay(w, p, day)
}

export function canMakeIt(w, p, at, day = planned(w, p, at)) {
  if (at <= w.min || at <= occupiedUntil(p)) return false
  if (at < p.relationships[-1]?.aloneUntil) return false
  if (at <= day.wake || at + reserved > day.bed) return false
  if (p.promise && Math.abs(p.promise.at - at) < 90) return false
  const trip = day.outing
  if (!trip || trip.appointment) return true
  // A previous deadline is only the *next* leg. A landed visitor is
  // already occupied, even if the return boat is an hour away.
  const start = trip.landed || trip.returning ? w.min : trip.at
  const end = Math.max(trip.at, trip.end ?? trip.at) + 12
  return at >= end || at + reserved <= start
}

// Propose a time of day that fits the writer. Never infer when the player
// will next log in, or inspect a private calendar to pick the answer.
export function suggestTime(w, p, ahead) {
  const soonest = w.min + (ahead ? DAY : 90)
  const first = dayOf(w, soonest)
  const early = p.chronotype < -15
  const late = p.chronotype > 15
  // Leave some room on either side of the half-hour. If every letter
  // expired precisely on the hour, a reader arriving on it could never
  // answer even an invitation for their next free half-hour.
  const times = [520, 545, 580, 635, 780, 810, 845, 900, 960, 990, 1020, 1170, 1200, 1230, 1260]
  if (early) times.push(520, 545, 580, 635)
  if (late) times.push(1170, 1200, 1230, 1260)
  for (let i = 0; i < 2; i++) {
    const zero = midnight(w, first + i)
    const day = planned(w, p, zero)
    const free = times
      .flatMap((t) => [-10, 0, 10].map((offset) => t + zero + offset))
      .filter(
        (at) =>
          at >= soonest &&
          day.meals.every((m) => at + reserved <= m || at >= m + 45) &&
          canMakeIt(w, p, at, day),
      )
    if (free.length) return free[Math.floor(roll(w, p.id, 430 + i * 4) * free.length)]
  }
  // An ordinary afternoon after tomorrow has no prior obligation. A new
  // promise made before the reply can still make the suggestion lapse.
  return midnight(w, first + 2) + 1020
}

// A signed card keeps its original id when the later arrival is reported.
// Long-standing commitments inherited at an upgrade may have no such id.
export const reference = (card) => card.signed ?? card.source

export function sign(w, p, date) {
  date.signed = date.source
  const stop = stopMinutes(w, p, dayOf(w, date.at))
  const landing = date.at - stop
  if (date.island === p.island && p.location === p.island) return
  const day = planned(w, p, date.at)
  if (landing <= Math.max(w.min, occupiedUntil(p), day.wake)) return
  if (day.outing && day.outing.at <= date.at && Math.max(day.outing.at, day.outing.end ?? 0) + 12 >= landing)
    return
  date.landing = landing
}
export const nextDate = (date) => date.until ?? date.landing ?? date.at

// Walk through the pier, even when a very short invitation only leaves
// time for the crossing itself. The hands at the pier are not automatically
// free to collect a print or join a fair.
export function landForVisit(w, p, date) {
  delete date.landing
  if (p.location === date.island || p.sleeping || occupiedUntil(p) > w.min) return
  const from = p.location
  const trip = p.routine.outing
  if (trip && !trip.appointment && (trip.at < date.at + reserved || trip.landed || trip.returning))
    p.routine.outing = null
  p.location = date.island
  p.place = '码头'
  p.activity = '在码头辨认方向'
  noteVisit(p, date.island)
  p.energy = clamp(p.energy - 5)
  record(w, p.id, 'travel', '为赴约靠岸', '从' + from + '乘船来到' + date.island + '，先在码头认了认路。', {
    cause: date.source,
    activity: p.activity,
  })
  if (w.min < date.at) {
    p.headingTo = date.signed
    p.nextAt = date.at
  }
}

export function cancelCard(w, a) {
  const { target, reference: id } = a
  if (!w.me.known.includes(target)) return reject('这份约定不在手边。')
  const p = w.people[target]
  const address = w.me.relationships[target]
  const card = w.me.appointments.find(
    (d) => d.target === target && d.status === 'agreed' && reference(d) === id,
  )
  if (!card && (inOutbox(w, target)?.source !== id || p.invitation?.source !== id))
    return reject('刚才看的那一约已经有变化了。')
  if (card) {
    const e = send(w, p, 'meeting', cancellation, card.source, false)
    // Backing out is different from failing to show up. No loss of trust,
    // make-up appointment or unearned forgiveness follows.
    address.inviteSentAt = w.min
    postVisitReply(w, p, e, 'cancelled')
    w.me.appointments.splice(w.me.appointments.indexOf(card), 1)
    if (card.arrived || p.headingTo === id) {
      delete p.headingTo
      p.activity = '收起约纸'
      p.nextAt = Math.min(p.nextAt, w.min + 1)
    }
  } else {
    const envelope = w.events.find((e) => e.id === id) ?? w.personal.find((e) => e.id === id)
    if (envelope) envelope.withdrawn = true
    record(w, -1, 'appointment', '收回邀约', '收回写给' + p.name + '的邀约，不等这一回的答复了。', {
      cause: id,
    })
    // Older saves opened an empty address in the sleeping reader's name
    // as soon as I mailed the first invitation. Preserve the posting time
    // on my side, without gifting the reader a contact on withdrawal.
    const old = p.relationships[-1]
    if (
      !address.asked &&
      old?.last < 0 &&
      old.lastInvite >= 0 &&
      old.source == null &&
      old.lastLetter < 0 &&
      !p.mail &&
      !p.postbag?.length
    ) {
      address.inviteSentAt = old.lastInvite
      delete p.relationships[-1]
    }
    delete address.asked
    p.invitation = null
  }
  return respond(card ? '已告诉' + p.name + '这次去不了了。' : '收好了。不会替你另约时间。')
}

// My signature commits my calendar now. The other person's memory changes
// only when they can read it. I may even cancel before they wake up.
export function postVisitReply(w, p, e, reply) {
  const inbox = (p.visitInbox ??= [])
  inbox.push({ id: e.id, kind: e.kind, at: e.at, detail: e.detail, reply })
  readVisitReplies(w, p)
}

export function readVisitReplies(w, p, before = Infinity) {
  if (!p.visitInbox || p.sleeping || occupiedUntil(p) > w.min) return
  while (p.visitInbox.length && p.visitInbox[0].id < before) {
    const note = p.visitInbox.shift()
    const b = affect(w, p, -1, note, 0)
    if (note.reply === 'declined') b.declined++
    if (note.reply === 'cancelled') b.lastInvite = note.at
  }
  if (!p.visitInbox.length) delete p.visitInbox
}

// An invitation I haven't answered cannot overwrite a commitment they made
// to someone else. The sender may retract it without naming that person.
export function releaseUnsigned(w, p, at) {
  const proposal = w.me.appointments.find(
    (d) => d.target === p.id && d.status === 'pending' && Math.abs(d.at - at) < 90,
  )
  withdraw(w, p, proposal, '先前提的那个时间，我已经另有安排。这张不用答复了。')
}

export function releaseForRest(w, p, until) {
  const card = w.me.appointments.find((d) => d.target === p.id && d.status === 'pending' && d.at < until)
  withdraw(w, p, card, '先前提的那个时间，我也想给自己留着。这张不用答复了。')
}

function withdraw(w, p, proposal, detail) {
  if (!proposal || !since(w, MEETING)) return
  withdrawSubject(w, p, proposal)
  w.me.appointments.splice(w.me.appointments.indexOf(proposal), 1)
  closeProposal(w, p.id, 'withdrawn')
  if (!visitPause(w, p.id)) {
    const e = send(w, p, 'meeting', detail, proposal.source)
    e.meetingUpdate = 'withdrawn'
  }
}

import { DAY, clamp, coPresent, dayOf, midnight, record, roll } from './events.js'
import { DISTANCE, MEETING, since } from './editions.js'
import { PLACES, practice, transfer } from './life.js'
import { saveSubject } from './work-memory.js'
import { bookingFit, bookingStyle } from './companions.js'
import { habitScore, learnHabit, valueWeight } from './habits.js'
import { visitPause } from './letters.js'
import { closeProposal } from './correspondence.js'
import { affect, bond, noteVisit, reject, respond, send } from './social.js'
import {
  canMakeIt,
  conflict,
  landForVisit,
  occupiedUntil,
  overlapping,
  postVisitReply,
  reference,
  reserved,
  sign,
  suggestTime,
  visitLength,
} from './schedule.js'
import { beginVisit, currentVisit, offerReturn, validMeeting } from './reunion.js'
import { tagReceipt } from './item-trail.js'
import { presentForMe } from './gift-memory.js'

export const appointment = (w, p) => w.me.appointments.find((a) => a.target === p.id)

function when(w, at) {
  const n = at + w.startMinute
  const d = dayOf(w, at) - dayOf(w)
  const day = d === 0 ? '今天' : d === 1 ? '明天' : d + '天后'
  return day + String(Math.floor(n / 60) % 24).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0')
}

function alternative(w, p) {
  if (since(w, MEETING)) {
    // A day of notice makes an answer possible even for someone who
    // comes back just once at the same time of day. Impromptu invitations
    // still matter to a writer who prefers to decide as they go.
    const patience = clamp(0.65 + (habitScore(p, 'booking') - 50) * 0.009, 0.15, 0.95)
    return suggestTime(w, p, roll(w, p.id, 433) < patience)
  }
  const at = midnight(w) + 975 + Math.floor(roll(w, p.id, 430) * 80)
  const planAhead = habitScore(p, 'booking') > 50 && roll(w, p.id, 433) < (habitScore(p, 'booking') - 50) / 60
  const free = at > w.min + 90 && !planAhead ? at : at + DAY
  return p.promise && Math.abs(p.promise.at - free) < 90 ? free + 90 : free
}

export function propose(w, p, cause, counter = false) {
  const at = alternative(w, p)
  const place = counter ? '海边' : p.project.place
  const prefix = counter ? '这个时间不太合适。换到' : '想听听你对《' + p.project.title + '》的想法。'
  const detail = prefix + when(w, at) + '，在' + p.island + '的' + place + '见，可以吗？'
  const e = send(w, p, 'meeting', detail, cause)
  const date = {
    target: p.id,
    island: p.island,
    place,
    at,
    style: bookingStyle(w, at),
    status: 'pending',
    source: e.id,
  }
  if (!counter && since(w, MEETING)) {
    const { id, theme, title } = p.project
    date.subject = { owner: p.id, serial: id, theme, title, source: e.id }
    saveSubject(w, p, date, e, practice(theme), roll)
  }
  w.me.appointments.push(date)
  affect(w, p, -1, e, 0).lastInvite = w.min
  return respond(p.name + '：“' + detail + '”', 'countered')
}

export function invite(w, p, a) {
  const island = a.island ?? w.me.island
  const place = a.place ?? (w.me.place === '住处' ? '码头' : w.me.place)
  const at = a.at ?? w.min + 15
  if (!w.islands.includes(island) || !PLACES.includes(place) || place === '住处')
    return reject('约在双方都能去的公共地点吧。')
  if (!Number.isSafeInteger(at) || at <= w.min || at > w.min + 7 * DAY)
    return reject('请选择接下来七天里的时间。')
  if (appointment(w, p) || p.invitation) return reject('已经有一份见面约定或邀约了。')
  const own = w.me.relationships[p.id]
  const live = since(w, MEETING)
  if (live && conflict(w, at)) return reject('这一段已经留给了另一张约纸。看看来往，或换个时间。')
  if (w.min - Math.max(p.relationships[-1]?.lastInvite ?? -DAY, own.inviteSentAt ?? -DAY) < 90)
    return reject('刚商量过见面的事，给彼此留点时间。')
  const no = p.relationships[-1]?.declinedVisit
  if (since(w, DISTANCE) && no && (w.min < no.at + DAY || dayOf(w, at) === no.day))
    return reject('对方已经婉拒了。隔一天再谈吧，也给那天留点空。')
  const later = p.sleeping || p.talkingUntil || (live && occupiedUntil(p) > w.min)
  // A letter still in my outbox must not grant a sleeping stranger my address.
  const b = live && later ? null : bond(w, p, -1)
  if (b) b.lastInvite = w.min
  if (live) own.inviteSentAt = w.min
  const where = when(w, at) + '，在' + island + '的' + place
  const e = send(w, p, 'meeting', where + '见一面，好吗？', since(w, DISTANCE) ? null : b.source, false)
  // An invitation of my own ends a run of unanswered cards. It never
  // reopens a channel I explicitly closed.
  if (since(w, DISTANCE)) delete w.me.relationships[p.id].skippedVisits
  const request = { island, place, at, source: e.id }
  if (later) {
    p.invitation = request
    if (live) own.asked = { ...request }
    return respond('邀约已投进信箱，等对方看过以后再答复。', 'sent')
  }
  return answerInvite(w, p, request)
}

export function answerInvite(w, p, { island, place, at, source }) {
  const b = bond(w, p, -1)
  const live = since(w, MEETING)
  if (live) {
    const own = w.me.relationships[p.id]
    delete own.asked
    b.lastInvite = own.inviteSentAt ?? b.lastInvite
  }
  const where = when(w, at) + '，在' + island + '的' + place
  const t = p.traits
  const score =
    b.trust * 0.55 +
    t.social * 0.3 +
    t.empathy * 0.2 -
    t.autonomy * 0.2 +
    valueWeight(p, '亲密') * 10 +
    (coPresent(w.me, p) ? 12 : 0) -
    b.missed * 10 +
    bookingFit(p, bookingStyle(w, at))
  const uncertainty = roll(w, p.id, 431) * 60
  const hour = (at + w.startMinute) % DAY
  const inconvenient = live
    ? p.energy < 22 || !canMakeIt(w, p, at) || !!conflict(w, at, p.id)
    : at <= w.min ||
      hour < 420 ||
      hour >= 1320 ||
      p.energy < 22 ||
      (p.talkingUntil && at <= p.talkingUntil) ||
      (p.promise && Math.abs(p.promise.at - at) < 90) ||
      (p.routine.outing && Math.abs(p.routine.outing.at - at) < 60)
  const modern = since(w, DISTANCE)
  const alone = modern && w.min < (b.aloneUntil ?? 0)
  const noCounter = modern && visitPause(w, p.id) && (inconvenient || uncertainty > score - 9)
  if (alone || noCounter || b.missed > 1 || uncertainty > score + 9) {
    const message = alone
      ? '现在想自己待会儿，这回就不约了。'
      : b.missed > 1
        ? '前两回等了很久，暂时不想再约了。'
        : noCounter && inconvenient
          ? '这个时间不方便，这次就不了。'
          : t.autonomy > 60
            ? '这次就不了，我想保留一段自己的时间。'
            : '最近有些事想先忙完，这回就不去了。'
    const response = send(w, p, 'meeting', message, source)
    if (modern) b.declinedVisit = { at: w.min, day: dayOf(w, at) }
    affect(w, p, -1, response, 0)
    return respond(p.name + '：“' + message + '”', 'declined')
  }
  if (inconvenient || uncertainty > score - 9) return propose(w, p, source, true)
  const message = '好，' + where + '见。我会留出半小时。'
  const response = send(w, p, 'meeting', message, source)
  const date = {
    target: p.id,
    island,
    place,
    at,
    style: bookingStyle(w, at),
    status: 'agreed',
    source: response.id,
  }
  if (live) sign(w, p, date)
  w.me.appointments.push(date)
  // Trust belongs to actually turning up. Repeatedly signing and
  // cancelling the same afternoon is no substitute for a visit.
  affect(w, p, -1, response, live ? 0 : 1)
  return respond(p.name + '：“' + message + '”', 'accepted')
}

function closeAppointment(w, date) {
  w.me.appointments.splice(w.me.appointments.indexOf(date), 1)
}

export function respondToOffer(w, p, yes) {
  const date = appointment(w, p)
  if (!date || date.status !== 'pending') return reject('没有待回复的邀约。')
  if (yes && since(w, MEETING)) {
    if (conflict(w, date.at, p.id)) return reject('已经有约了。先看看另一张约纸，或婉拒这一次。')
    if (!canMakeIt(w, p, date.at)) return reject('这次已经来不及约好了。没有替你答复。')
  }
  const detail = yes
    ? '好，' + when(w, date.at) + '在' + date.island + '的' + date.place + '见。'
    : '谢谢你想着我，这次先不了。'
  const e = send(w, p, 'meeting', detail, date.source, false)
  if (since(w, MEETING)) postVisitReply(w, p, e, yes ? 'accepted' : 'declined')
  else {
    const b = affect(w, p, -1, e, yes ? 1 : 0)
    if (!yes) b.declined++
  }
  if (yes) {
    date.status = 'agreed'
    date.source = e.id
    if (since(w, MEETING)) sign(w, p, date)
    if (since(w, DISTANCE)) delete w.me.relationships[p.id].skippedVisits
  } else {
    if (since(w, DISTANCE)) closeProposal(w, p.id, 'declined')
    closeAppointment(w, date)
  }
  return respond(yes ? '已约好。到时候记得自己赴约。' : '已婉拒这次邀请。')
}

export function joinVisit(w, a) {
  if (!validMeeting(a) || !w.me.known.includes(a.target)) return reject('请先核对约纸。')
  const date = appointment(w, w.people[a.target])
  if (!date || !date.arrived || !overlapping(w, date) || reference(date) !== a.reference)
    return reject('刚才看的那一约已经有变化了。')
  if (w.me.known.some((id) => currentVisit(w, id))) return reject('先和眼前的人道别，再开始下一面。')
  if (!attend(w, date, true)) return reject('要在约好的时间当面见到对方。')
  return respond('见到了' + w.people[a.target].name + '。')
}

// Only future decisions are resolved here. At the first point of conflict
// both original commitments are still real. Neither can take priority by
// virtue of address-book order, and neither counts as a broken promise.
function noteOverlap(w, date) {
  if (!overlapping(w, date)) return
  for (const other of w.me.appointments) {
    if (other.status === 'agreed' && Math.abs(date.at - other.at) < reserved) other.overlap = true
  }
}

export function attend(w, date, chosen = false) {
  const p = w.people[date.target]
  const live = since(w, MEETING)
  if (live && (!date.arrived || !coPresent(w.me, p) || p.sleeping || w.min >= date.until)) return
  if (live) {
    if (w.me.known.some((id) => currentVisit(w, id))) return
    noteOverlap(w, date)
    if (date.overlap && !chosen) return
  }
  const detail = live
    ? p.name + '看见了我，在' + date.place + '朝我点了点头。'
    : p.name +
      '走过来打招呼。' +
      (p.project.obstacle
        ? '聊起《' + p.project.title + '》中途出了什么岔子，约好下次再说进展。'
        : '在' + date.place + '坐了一会儿，谈起各自离开起点后的日子。')
  p.activity = live ? '见面中' : '和' + w.me.name + '见面'
  const e = record(w, p.id, 'meeting', '如约相见', detail, {
    with: [-1],
    target: -1,
    cause: date.source,
    activity: live ? '如约相见' : p.activity,
    milestone: true,
  })
  const b = affect(w, p, -1, e, 11)
  if (since(w, DISTANCE)) b.lastMeeting = w.min
  learnHabit(p, 'booking', e, date.style, 'helped')
  w.me.relationships[p.id].firstMet ??= w.min
  b.meetings++
  b.missed = Math.max(0, b.missed - 1)
  p.mood = clamp(p.mood + 8)
  p.nextAt = live ? Math.min(w.min + visitLength, date.until) : w.min + 25
  if (live) beginVisit(w, p, date, e)
  closeAppointment(w, date)
  const gift = presentForMe(w, p)
  if (
    gift &&
    b.receivedGift &&
    (live || w.me.bag.length < 32) &&
    roll(w, p.id, 432) < 0.18 + p.traits.empathy * 0.004 + b.trust * 0.003
  ) {
    if (live) {
      offerReturn(w, p, gift)
      return true
    }
    transfer(p, w.me, gift)
    tagReceipt(w, gift)
    b.receivedGift = null
    const thanks = record(
      w,
      p.id,
      'item',
      '留下一份回礼',
      p.name + '递来《' + gift.name + '》。“上回收了你的礼物，这次带来一件我做的。”',
      {
        with: [-1],
        target: -1,
        cause: e.id,
        item: gift.id,
      },
    )
    affect(w, p, -1, thanks, 3)
  }
  return true
}

export function dueAppointment(w, date) {
  const p = w.people[date.target]
  const modern = since(w, DISTANCE)
  const live = since(w, MEETING)
  const silent = modern && !!visitPause(w, p.id)
  if (live && date.landing === w.min) return landForVisit(w, p, date)
  if (live && date.status === 'agreed') noteOverlap(w, date)
  if (date.status === 'pending') {
    if (modern) closeProposal(w, p.id, 'unanswered')
    else send(w, p, 'meeting', '没等到回复，今天我先按自己的安排走了。', date.source)
    closeAppointment(w, date)
  } else if (date.arrived) {
    if (live && date.overlap) {
      record(
        w,
        -1,
        'appointment',
        '约在了同一段时间',
        '和' +
          p.name +
          '约在' +
          date.island +
          '的' +
          date.place +
          '，时间和另一约重叠，没见上。这次不算失约。',
        { cause: date.source },
      )
      closeAppointment(w, date)
      return
    }
    const e = silent
      ? record(w, p.id, 'meeting', '独自离开', '等了半小时，没能见到人，先走了。', { cause: date.source })
      : send(w, p, 'meeting', '等了半小时，没能见到你。我先走了。', date.source)
    if (silent)
      record(
        w,
        -1,
        'appointment',
        '错过了约定',
        '和' + p.name + '在' + date.island + '的' + date.place + '约好的半小时过去了，我没能赴约。',
        { cause: date.source },
      )
    const b = affect(w, p, -1, e, -9)
    b.missed++
    p.mood = clamp(p.mood - 7)
    closeAppointment(w, date)
  } else {
    // Keep a promise even when a separate routine decision fell on this minute.
    if (live) {
      delete p.headingTo
      date.signed ??= date.source
    }
    if (live && (p.sleeping || occupiedUntil(p) > w.min || w.min >= p.routine.bed)) {
      // An agreement inherited from an older edition can run through
      // someone's sleep or another visit. Do not invent a new commitment
      // or a missed meeting on either side.
      record(
        w,
        -1,
        'appointment',
        '这次没能见面',
        '和' + p.name + '约在' + date.island + '的' + date.place + '，这一回没见上。',
        { cause: date.source },
      )
      closeAppointment(w, date)
      return
    }
    if (live) landForVisit(w, p, date)
    else p.sleeping = false
    const trip = p.routine.outing
    if (trip && !trip.appointment && (live ? trip.at < w.min + reserved : trip.at <= w.min + 55))
      p.routine.outing = null
    p.location = date.island
    noteVisit(p, date.island)
    p.place = date.place
    p.activity = '等' + w.me.name + '来见面'
    date.arrived = true
    date.until = w.min + reserved
    p.nextAt = date.until
    if (coPresent(p, w.me)) attend(w, date)
    else if (!silent)
      date.source = send(
        w,
        p,
        'meeting',
        '我到' + date.island + '的' + date.place + '了，等你半小时。',
        date.source,
      ).id
  }
}

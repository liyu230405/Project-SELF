import { DAY, clamp, coPresent, dayOf, midnight, record, roll } from './events.js'
import { DISTANCE, since } from './editions.js'
import { PLACES, transfer } from './life.js'
import { bookingFit, bookingStyle } from './companions.js'
import { habitScore, learnHabit, valueWeight } from './habits.js'
import { visitPause } from './letters.js'
import { skipVisit } from './correspondence.js'
import { affect, bond, noteVisit, reject, respond, send } from './social.js'

export const appointment = (w, p) => w.me.appointments.find((a) => a.target === p.id)

function when(w, at) {
  const n = at + w.startMinute
  const d = dayOf(w, at) - dayOf(w)
  const day = d === 0 ? '今天' : d === 1 ? '明天' : d + '天后'
  return day + String(Math.floor(n / 60) % 24).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0')
}

function alternative(w, p) {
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
  w.me.appointments.push({
    target: p.id,
    island: p.island,
    place,
    at,
    style: bookingStyle(w, at),
    status: 'pending',
    source: e.id,
  })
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
  if (w.min - (p.relationships[-1]?.lastInvite ?? -DAY) < 90)
    return reject('刚商量过见面的事，给彼此留点时间。')
  const no = p.relationships[-1]?.declinedVisit
  if (since(w, DISTANCE) && no && (w.min < no.at + DAY || dayOf(w, at) === no.day))
    return reject('对方已经婉拒了。隔一天再谈吧，也给那天留点空。')
  const b = bond(w, p, -1)
  b.lastInvite = w.min
  const where = when(w, at) + '，在' + island + '的' + place
  const e = send(w, p, 'meeting', where + '见一面，好吗？', since(w, DISTANCE) ? null : b.source, false)
  // An invitation of my own ends a run of unanswered cards. It never
  // reopens a channel I explicitly closed.
  if (since(w, DISTANCE)) delete w.me.relationships[p.id].skippedVisits
  const request = { island, place, at, source: e.id }
  if (p.sleeping || p.talkingUntil) {
    p.invitation = request
    return respond('邀约已投进信箱，等对方看过以后再答复。', 'sent')
  }
  return answerInvite(w, p, request)
}

export function answerInvite(w, p, { island, place, at, source }) {
  const b = bond(w, p, -1)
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
  const inconvenient =
    at <= w.min ||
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
  w.me.appointments.push({
    target: p.id,
    island,
    place,
    at,
    style: bookingStyle(w, at),
    status: 'agreed',
    source: response.id,
  })
  affect(w, p, -1, response, 1)
  return respond(p.name + '：“' + message + '”', 'accepted')
}

function closeAppointment(w, date) {
  w.me.appointments.splice(w.me.appointments.indexOf(date), 1)
}

export function respondToOffer(w, p, yes) {
  const date = appointment(w, p)
  if (!date || date.status !== 'pending') return reject('没有待回复的邀约。')
  const detail = yes
    ? '好，' + when(w, date.at) + '在' + date.island + '的' + date.place + '见。'
    : '谢谢你想着我，这次先不了。'
  const e = send(w, p, 'meeting', detail, date.source, false)
  const b = affect(w, p, -1, e, yes ? 1 : 0)
  if (yes) {
    date.status = 'agreed'
    date.source = e.id
    if (since(w, DISTANCE)) delete w.me.relationships[p.id].skippedVisits
  } else {
    b.declined++
    if (since(w, DISTANCE)) skipVisit(w, p.id, true)
    closeAppointment(w, date)
  }
  return respond(yes ? '已约好。到时候记得自己赴约。' : '已婉拒这次邀请。')
}

export function attend(w, date) {
  const p = w.people[date.target]
  const detail =
    p.name +
    '走过来打招呼。' +
    (p.project.obstacle
      ? '聊起《' + p.project.title + '》中途出了什么岔子，约好下次再说进展。'
      : '在' + date.place + '坐了一会儿，谈起各自离开起点后的日子。')
  p.activity = '和' + w.me.name + '见面'
  const e = record(w, p.id, 'meeting', '如约相见', detail, {
    with: [-1],
    target: -1,
    cause: date.source,
    activity: p.activity,
    milestone: true,
  })
  const b = affect(w, p, -1, e, 11)
  if (since(w, DISTANCE)) b.lastMeeting = w.min
  learnHabit(p, 'booking', e, date.style, 'helped')
  w.me.relationships[p.id].firstMet ??= w.min
  b.meetings++
  b.missed = Math.max(0, b.missed - 1)
  p.mood = clamp(p.mood + 8)
  p.nextAt = w.min + 25
  closeAppointment(w, date)
  const gift = p.bag.find((i) => i.kind === 'work' && i.maker === p.id)
  if (
    gift &&
    b.receivedGift &&
    w.me.bag.length < 32 &&
    roll(w, p.id, 432) < 0.18 + p.traits.empathy * 0.004 + b.trust * 0.003
  ) {
    transfer(p, w.me, gift)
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
}

export function dueAppointment(w, date) {
  const p = w.people[date.target]
  const modern = since(w, DISTANCE)
  const silent = modern && !!visitPause(w, p.id)
  if (date.status === 'pending') {
    if (modern) skipVisit(w, p.id)
    else send(w, p, 'meeting', '没等到回复，今天我先按自己的安排走了。', date.source)
    closeAppointment(w, date)
  } else if (date.arrived) {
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
    p.sleeping = false
    const trip = p.routine.outing
    if (trip && !trip.appointment && trip.at <= w.min + 55) p.routine.outing = null
    p.location = date.island
    noteVisit(p, date.island)
    p.place = date.place
    p.activity = '等' + w.me.name + '来见面'
    date.arrived = true
    date.until = w.min + 30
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

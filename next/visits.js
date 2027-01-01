import { clamp, dayOf, islandOf, midnight, pick, record, roll } from './events.js'
import { fairKit } from './fair-kit.js'
import { publicCompany } from './habits.js'
import { FAIR, MEETING, SEATS, since } from './editions.js'

// These are things a visitor can do alone even if nobody else turns up.
const venues = ['图书馆', '菜园', '工坊', '海边', '电台', '灯塔', '面包店', '潮汐站']
// The old outing may be a bookmarked frame. Preserve exactly what the
// visitor intended to do, including its wording, while replaying that day.
const previous = ['整理旧借阅卡', '辨认当季的种子', '修补旧物', '沿海滩捡拾漂流物',
  '试听各岛的声音', '登记远处的帆影', '试一批新面粉', '对照今天的潮线']
const activity = (w, place) => since(w, FAIR) ? fairKit(place).activity : previous[venues.indexOf(place)]
const sessions = [[600, 675], [870, 960], [1160, 1215]]

// The calendar is public before anyone decides to travel. Shuffle all islands
// once per round. Back-to-back dates are possible at a boundary. Each island
// gets all three time slots in three rounds, independent of who is online.
export function openDay(w, day = dayOf(w)) {
  if (!Number.isSafeInteger(day) || day < 0 || !Number.isSafeInteger(midnight(w, day + 1))) {
    throw RangeError('请选择出发日或之后的一天。')
  }
  const hosts = w.islands.slice()
  const round = Math.floor(day / hosts.length)
  for (let i = hosts.length - 1; i > 0; i--) {
    const j = Math.floor(roll(w, -1, 620 + i, round) * (i + 1))
    ;[hosts[i], hosts[j]] = [hosts[j], hosts[i]]
  }
  const island = hosts[day % hosts.length]
  const offset = Math.floor(roll(w, -1, 640, w.islands.indexOf(island)) * sessions.length)
  const [from, to] = sessions[(round + offset) % sessions.length]
  const zero = midnight(w, day)
  const place = pick(venues, roll(w, -1, 335, day))
  return { day, island, place, start: zero + from, end: zero + to, activity: activity(w, place) }
}

export function atOpenDay(w, p = w.me) {
  const { island, place, start, end } = openDay(w)
  return w.min >= start && w.min < end && !p.away && !p.sleeping && islandOf(p) === island && p.place === place
}

export const stopMinutes = (w, p, day) => 5 + Math.floor(roll(w, p.id, 641, day) * 8)

// New visits fit inside one half-hour. Earlier editions waited for
// thirty minutes and could stay twenty-five more after arrival.
function booked(w, p, from, to) {
  const live=since(w,MEETING)
  return w.me.appointments.some(a => a.target === p.id && a.status === 'agreed' &&
    (live ? a.landing ?? a.at : a.at) < to && a.at + (live ? 30 : 55) > from)
}

// Only a personal decision, a firsthand radio report or a promise produces
// an outing. The public calendar never contains responses or participants.
export function planOuting(w, p, day, { weekend, practice, habitScore, valueWeight, wake, bed, meals }) {
  const v = p.promise
  if (v?.day === day && v.at > w.min) {
    const pause = v.island === p.island ? 0 : stopMinutes(w, p, day)
    return { at: Math.max(w.min + 1, v.at - pause), island: v.island, place: v.place, appointment: true }
  }
  const fair = openDay(w, day)
  const t = p.traits
  const signal = p.signal
  const radio = signal && signal.at <= w.min && dayOf(w, signal.at) === day - 1 &&
    roll(w, p.id, 338, day) < 0.25 + t.risk * 0.003 + t.novelty * 0.003 - t.autonomy * 0.002
  if (!radio) {
    const affinity = p.interests.some(theme => practice(theme).place === fair.place)
    const company = fair.place !== '图书馆' ? t.social :
      since(w, SEATS) ? publicCompany(p, 'reading') : habitScore(p, 'reading')
    const turnout = (weekend ? 0.18 : 0.05) + company * 0.0044 + t.risk * 0.0017 + t.novelty * 0.0017 +
      valueWeight(p, '亲密') * 0.12 + (affinity ? 0.17 : 0) - t.autonomy * 0.001
    if (roll(w, p.id, 337, day) >= Math.max(0.05, turnout)) return null
  }
  const island = radio ? signal.island : fair.island
  const place = radio ? '电台' : fair.place
  // The radio trip keeps its own afternoon timetable even on an evening fair.
  const start = radio ? midnight(w, day) + 875 : fair.start
  const finish = radio ? midnight(w, day) + 980 : fair.end
  const crossing = island !== p.island
  let at = Math.max(w.min + 1, wake + 18, start + Math.floor(roll(w, p.id, 336, day) * 21))
  let end = Math.min(finish, bed - (crossing ? 12 : 0))
  for (const meal of meals) {
    if (meal <= at + 25) at = Math.max(at, meal + 48)
    else end = Math.min(end, meal - (crossing ? 12 : 0))
  }
  if (at + (crossing ? stopMinutes(w, p, day) : 0) + 15 > end || booked(w, p, at, end + 12)) return null
  return radio ? { at, island, place, end, cause: signal.id } : { at, island, place, end }
}

// One call per real stop. Reusing the day's next outing deadline keeps the
// pier visit in the same clock as meals, appointments and offline catch-up.
// The ordinary away-from-home decision takes the return boat after the wait.
export function stepOuting(w, p, { weatherAt, keepPromise, onPier }) {
  const trip = p.routine.outing
  if (!trip || trip.at > w.min) return 1
  p.routine.outing = null
  const { island, place, appointment, cause, end } = trip
  // An agreed appointment can interrupt an optional trip, including a wait
  // on the very same pier. Do not manufacture a delayed arrival on resuming.
  const interrupted = p.sleeping || p.away || (trip.landed &&
    (p.location !== island || p.place !== '码头' || w.min !== trip.at))
  const crossing = p.location !== island
  const pause = crossing ? stopMinutes(w, p, dayOf(w)) : 0
  if (appointment) {
    const v = p.promise
    if (!v || v.island !== island || v.place !== place) return 10
    if (interrupted || v.at - w.min < (crossing ? 5 : 0)) {
      // Do not let an expired promise block all future invitations.
      p.promise = null
      return 10
    }
    // An earlier engagement may already have brought the visitor to this
    // island. Still honour the agreed time rather than meeting prematurely.
    if (w.min + pause < v.at) {
      p.routine.outing = { ...trip, at: v.at - pause }
      return v.at - pause - w.min
    }
  }
  if (interrupted) return 10

  if (trip.returning) {
    if (p.location !== island || p.place !== place || w.min !== trip.at) return 10
    p.place = '码头'
    p.activity = '在码头等回程船'
    const e = record(w, p.id, 'travel', '去码头候船', '离开' + place + '，沿原路回到码头。', { activity: p.activity })
    onPier?.(w, p, e)
    return 5 + Math.floor(roll(w, p.id, 642) * 8)
  }

  if (!appointment) {
    if (w.min + pause >= end || booked(w, p, w.min, end + 12)) return 10
    if (crossing && p.traits.risk < 55 && weatherAt(w, island) === '浓雾') {
      p.place = '码头'
      p.activity = '在岸边等雾散'
      record(w, p.id, 'travel', '临时改变主意', '本想去' + island + '，雾太大，今天先不过海了。', {
        cause, activity: p.activity,
      })
      return 20
    }
  }
  if (crossing) {
    const at = appointment ? p.promise.at : w.min + pause
    p.location = island
    p.place = '码头'
    if (!p.visited.includes(island)) p.visited.push(island)
    if (!appointment) p.energy = clamp(p.energy - 5)
    p.activity = '在码头看告示'
    p.routine.outing = { ...trip, at, landed: true }
    const e = record(w, p.id, 'travel', '搭船去串门', '在' + island + '下了船，先到栈桥边看看告示。', {
      cause: appointment ? p.promise.source : cause, activity: p.activity,
    })
    onPier?.(w, p, e)
    return at - w.min
  }

  const stay = appointment ? 70 : Math.min(70, end - w.min)
  if (appointment) {
    keepPromise(w, p)
  } else {
    p.place = place
    p.energy = clamp(p.energy - 3)
    p.activity = cause ? '寻找广播里的声音' : activity(w, place)
    if (cause) {
      record(w, p.id, 'travel', '循着广播来访', '昨天听过一段来自' + island + '的广播。今天决定亲自来电台看看。', {
        cause, activity: p.activity,
      })
    } else {
      record(w, p.id, 'activity', '参加开放日', '到' + place + '参加开放日，打算' + p.activity + '。', {
        activity: p.activity,
      })
    }
  }
  if (island !== p.island) p.routine.outing = { at: w.min + stay, island, place, returning: true }
  return stay
}

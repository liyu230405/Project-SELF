// Fictional, offline calendars. Count both actual feasible slots and their
// shortage. This is not player research or a guarantee of an invitation.
import assert from 'node:assert/strict'
import { DAY } from '../next/events.js'
import { DISTANCE, currentEdition } from '../next/editions.js'
import { blank, seal } from '../next/origin.js'
import { createWorld, advance, act } from '../next/world.js'
import { conflict, myCalendar, reference } from '../next/schedule.js'
import { currentVisit } from '../next/reunion.js'

const epoch = Date.UTC(2024, 5, 1, 9)
const fixture = (seed, edition, startMinute = 540, count = 2) => {
  const { checkpoint, starts } = seal(
    { ...blank(epoch), name: '初冬', date: '2024-06-01', startMinute, count },
    seed,
  )
  return createWorld(checkpoint, starts, seed, edition)
}
const perform = (w, type, values = {}) => {
  const result = act(w, { type, ...values })
  assert.ok(result.ok, JSON.stringify({ type, values, result, seed: w.seed, min: w.min }))
  return result.outcome
}
function address(w, p) {
  perform(w, 'travel', { island: p.island })
  perform(w, 'seek')
}
const seeds = 64
const startTimes = [540, 780, 990, 1020, 1200, 1320]
function calendars(edition) {
  const totals = { offers: 0, withdrawals: 0, morning: 0, afternoon: 0, evening: 0 }
  const watched = startTimes.map((start) => ({ start, read: 0, possible: 0, arrived: 0, worlds: 0 }))
  for (let seed = 1; seed <= seeds; seed++) {
    const w = fixture(seed, edition)
    for (const p of w.people) {
      address(w, p)
      perform(w, 'write', { target: p.id, text: '我是初冬，写来问个好。' })
      advance(w, 3)
    }
    perform(w, 'travel', { island: w.me.home })
    const end = DAY * 30 + 1335 - w.startMinute
    const bySource = new Map()
    // Read the schedule at each decision and each time an evening or
    // morning player might come online. Read-only branches never change
    // the main life. Counterfactual visits leave the original unchanged.
    const minutes = []
    for (let d = 1; d <= 30; d++)
      for (const start of startTimes) minutes.push(d * DAY + start - w.startMinute)
    const met = new Set()
    while (w.min < end) {
      let next = Math.min(end, minutes[0] ?? Infinity)
      for (const p of w.people) next = Math.min(next, p.nextAt, p.mail?.due ?? Infinity)
      for (const d of w.me.appointments) next = Math.min(next, d.at)
      for (const c of w.tableTalks ?? []) next = Math.min(next, c.at)
      advance(w, next - w.min)
      const live = new Set()
      for (const d of w.me.appointments) {
        live.add(d.source)
        if (bySource.has(d.source)) continue
        assert.equal(d.status, 'pending')
        if (edition === currentEdition) {
          assert.equal(d.subject.owner, d.target)
          assert.equal(d.subject.serial, w.people[d.target].project.id)
        }
        totals.offers++
        const hour = (w.startMinute + d.at) % DAY
        totals[hour < 720 ? 'morning' : hour < 1140 ? 'afternoon' : 'evening']++
        bySource.set(d.source, { at: d.at, opened: w.min, checked: new Set() })
      }
      for (const [id, offer] of bySource)
        if (!live.has(id)) {
          if (offer.at > w.min) totals.withdrawals++
          bySource.delete(id)
        }
      if (w.min === minutes[0]) minutes.shift()
      const time = (w.startMinute + w.min) % DAY
      const slot = watched.find((s) => time >= s.start && time < s.start + 15)
      if (!slot || w.min + w.startMinute < DAY) continue
      for (const d of w.me.appointments) {
        const history = bySource.get(d.source)
        if (history.checked.has(slot.start)) continue
        history.checked.add(slot.start)
        slot.read++
        // Model someone who is here for at most 15 minutes every day.
        // They have to answer first, and actually come during some window.
        const day = Math.floor((w.startMinute + d.at) / DAY)
        const on = day * DAY + slot.start - w.startMinute
        const arrival = Math.max(on, d.at)
        if (arrival < w.min || arrival >= d.at + 30 || arrival >= on + 15 || day > 30) continue
        slot.possible++
        const visitor = structuredClone(w)
        const answer = act(visitor, { type: 'accept', target: d.target })
        if (!answer.ok) continue
        advance(visitor, arrival - visitor.min)
        perform(visitor, 'travel', { island: d.island, place: d.place })
        const seen = visitor.events.find(
          (e) => e.verb === '如约相见' && e.actor === d.target && e.at === arrival,
        )
        if (!seen) continue
        if (edition === currentEdition) {
          const actual = currentVisit(visitor, d.target)
          assert.equal(actual.id, seen.id)
          assert.equal(actual.subject.title, d.subject.title)
        }
        slot.arrived++
        if (!met.has(slot.start)) slot.worlds++
        met.add(slot.start)
      }
    }
  }
  assert.equal(totals.morning + totals.afternoon + totals.evening, totals.offers)
  console.log(edition, JSON.stringify(totals), JSON.stringify(watched))
  return { totals, watched }
}

function competingLetters(edition) {
  const stats = { bothAsleep: 0, secondRejected: 0, bothAccepted: 0, bothMissed: 0 }
  for (let seed = 1; seed <= seeds; seed++) {
    const w = fixture(seed, edition, 390, 3)
    if (w.people.some((p) => p.id < 2 && !p.sleeping)) continue
    stats.bothAsleep++
    address(w, w.people[0])
    assert.equal(perform(w, 'invite', { target: 0, at: 180, island: w.me.home, place: '灯塔' }), 'sent')
    address(w, w.people[1])
    const before = structuredClone(w)
    const result = act(w, { type: 'invite', target: 1, at: 180, island: w.people[1].island, place: '图书馆' })
    if (!result.ok) {
      stats.secondRejected++
      assert.deepEqual(w, before)
      assert.equal(conflict(w, 180)?.target, 0)
    }
    const frames = structuredClone(w)
    advance(w, 170)
    if (w.me.appointments.filter((a) => a.at === 180 && a.status === 'agreed').length === 2)
      stats.bothAccepted++
    advance(w, 70)
    if (w.people.slice(0, 2).every((p) => p.relationships[-1]?.missed === 1)) stats.bothMissed++
    for (let m = 0; m < 240; m++) advance(frames, 1)
    assert.deepEqual(w, frames)
  }
  console.log('early letters', edition, JSON.stringify(stats))
  return stats
}

const old = calendars(DISTANCE)
const now = calendars(currentEdition)
assert.equal(old.watched.find((s) => s.start === 1200).arrived, 0)
assert.ok(now.totals.morning && now.totals.afternoon && now.totals.evening)
assert.ok(now.watched.find((s) => s.start === 1200).arrived > 0)
const prior = competingLetters(DISTANCE)
const live = competingLetters(currentEdition)
assert.ok(prior.bothMissed > 0)
assert.equal(live.bothAsleep, prior.bothAsleep)
assert.equal(live.bothAsleep, live.secondRejected)
assert.equal(live.bothAccepted + live.bothMissed, 0)

// A person cannot earn trust by arranging a date they never keep.
// Check both accepted times and the other person's counter-proposal.
let signed = 0
for (let seed = 1; seed <= seeds; seed++) {
  const overrides = { social: 85, autonomy: 20, empathy: 85, order: 50 }
  const { checkpoint, starts } = seal(
    { ...blank(epoch), name: '今秋', date: '2024-06-01', startMinute: 560, count: 2, overrides },
    seed,
  )
  const w = createWorld(checkpoint, starts, seed)
  const p = w.people[0]
  const target = p.id
  const trust = 28 + Math.round(p.traits.empathy * 0.14)
  address(w, p)
  perform(w, 'travel', { island: w.me.home })
  for (let day = 0; day < 14; day++)
    for (const hour of [10, 12, 14, 16, 18, 20]) {
      advance(w, day * DAY + hour * 60 - w.startMinute - w.min)
      act(w, { type: 'invite', target, island: p.island, place: '海边', at: w.min + 60 })
      const current = () => myCalendar(w).find((d) => d.target === target)
      if (current()?.status === 'pending') act(w, { type: 'accept', target })
      const card = current()
      if (!card || card.status === 'pending') continue
      if (card.status === 'agreed') signed++
      perform(w, 'callOff', { target, reference: reference(card) })
      assert.equal(p.relationships[-1]?.trust ?? trust, trust)
    }
  const b = p.relationships[-1]
  assert.equal(b.trust, trust)
  assert.equal(b.meetings, 0)
  assert.equal(b.missed, 0)
}
assert.ok(signed > 0)
console.log('cancelled', JSON.stringify({ worlds: seeds, signed, trustGained: 0 }))

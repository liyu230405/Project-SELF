// node tools/checkpoint-cuts.mjs [seeds per profile, default 4] [days, default 90]
// Build a reference outside the game, a day at a time, before the rolling
// window has a chance to forget. No player records, browser or network.
import assert from 'node:assert/strict'
import { breakPose, pauseCuts } from '../next/break-frame.js'
import { DAY, visibleEvents } from '../next/events.js'
import { filmFrame } from '../next/film-marks.js'
import { blank, seal } from '../next/origin.js'
import { reels } from '../next/scenes.js'
import { createWorld, advance } from '../next/world.js'

const seeds = Number(process.argv[2] ?? 4)
const days = Number(process.argv[3] ?? 90)
for (const n of [seeds, days]) assert.ok(Number.isSafeInteger(n) && n > 0)
const samples = [1, 7, 30, days].filter((d, i, a) => d <= days && a.indexOf(d) === i)
const epoch = Date.UTC(2026, 11, 30, 8)

function start(seed, count, unwind) {
  const draft = {
    ...blank(epoch),
    date: '2024-06-01',
    startMinute: 480,
    name: '禾雨',
    interests: ['木工'],
    count,
    answers: { unwind },
  }
  const { checkpoint, starts } = seal(draft, seed, '2026-12-30')
  return createWorld(checkpoint, starts, seed)
}

// Independent batch selection. Protect the first use of the other seat
// once, then fill remaining slots from the end, without duplicating frames.
function pick(list, opening) {
  const turn = list.find((x) => x.place !== list[0].place)
  const kept = new Set(list.slice(0, opening))
  if (turn) kept.add(turn)
  for (let i = list.length - 1; i >= 0 && kept.size < 8; i--) kept.add(list[i])
  return list.filter((x) => kept.has(x))
}

function inspect(w, person, all, row) {
  const { id } = person
  const seen = reels(w, id).reverse().filter(breakPose)
  const older = all.filter((f) => f.id < w.events.at(-1).id)
  const rolling = all.slice(older.length)
  const kept = pick(older, 3)
  assert.deepEqual(seen, [...kept, ...rolling])
  assert.deepEqual(
    (w.breakArchive?.[id] ?? []).map((f) => f.id),
    kept.map((f) => f.id),
  )
  assert.ok(kept.length <= 8)
  assert.equal(person.pauseCount ?? 0, all.length)
  assert.deepEqual(seen.slice(0, 3), all.slice(0, 3))
  assert.deepEqual(seen.slice(-4), all.slice(-4))
  row.people++
  row.real += all.length
  row.shown += seen.length
  let omitted = 0
  let after = 0
  for (const [i, shot] of seen.entries()) {
    const cut = pauseCuts(seen, i)
    assert.equal(cut.before, after)
    after = cut.after
    if (i === 0) assert.equal(shot.pauseNo, 1)
    if (!i) continue
    const earlier = seen[i - 1]
    const skipped = all.slice(earlier.pauseNo, shot.pauseNo - 1)
    assert.equal(cut.before, skipped.length)
    if (!skipped.length) continue
    omitted += skipped.length
    row.cuts++
    row.longest = Math.max(row.longest, skipped.length)
    // A pair of identical bookends can suggest a false constant habit.
    if (earlier.place === shot.place && skipped.some((f) => f.place !== shot.place)) row.hiddenTurns++
  }
  assert.equal(after, 0)
  assert.equal(omitted, all.length - seen.length)
  if (all.length < 4) return
  const old = [...pick(older, 1), ...rolling]
  row.fourOrMore++
  row.firstTwoChanged += Number(all[1].place !== all[0].place)
  row.oldFirstPairChanged += Number(old[1].place !== old[0].place)
  row.thirdFourthChanged += Number(all[3].place !== all[2].place)
  row.selectedThirdFourthChanged += Number(seen[3].place !== seen[2].place)
  if (all.slice(0, 3).every((f) => f.place === all[0].place)) {
    row.sameFirstThree++
    row.fourthChanged += Number(all[3].place !== all[0].place)
    row.fourthShownChanged += Number(seen[3].place !== seen[0].place)
  }
}

const rows = []
for (const unwind of [2, 0, 4]) {
  const group = samples.map((day) => ({
    unwind,
    day,
    people: 0,
    real: 0,
    shown: 0,
    cuts: 0,
    longest: 0,
    hiddenTurns: 0,
    fourOrMore: 0,
    firstTwoChanged: 0,
    oldFirstPairChanged: 0,
    thirdFourthChanged: 0,
    selectedThirdFourthChanged: 0,
    sameFirstThree: 0,
    fourthChanged: 0,
    fourthShownChanged: 0,
  }))
  for (const count of [2, 8])
    for (let seed = 1; seed <= seeds; seed++) {
      const w = start(seed, count, unwind)
      const history = w.people.map(() => [])
      for (let day = 1; day <= days; day++) {
        const before = w.seq
        advance(w, DAY)
        const added = w.seq - before
        assert.ok(added <= w.events.length)
        for (const ev of w.events.slice(0, added).reverse()) {
          if (!breakPose(ev)) continue
          const who = ev.actor
          const shot = filmFrame(w, who, ev)
          assert.ok(breakPose(shot))
          assert.equal(shot.pauseNo, history[who].length + 1)
          history[who].push(shot)
        }
        if (!samples.includes(day)) continue
        const row = group[samples.indexOf(day)]
        for (const p of w.people) inspect(w, p, history[p.id], row)
        assert.deepEqual(w.me.known, [])
        assert.ok(!visibleEvents(w).some(breakPose))
      }
    }
  rows.push(...group)
}
console.log(JSON.stringify({ seeds, days, rows }, null, 2))

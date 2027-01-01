import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blank, seal } from '../next/origin.js'
import { advance, createWorld } from '../next/world.js'
import { DAY, sceneAt, visibleEvents } from '../next/events.js'
import { NOTES } from '../next/editions.js'
import { bindBook } from '../next/book-owner.js'
import { programme } from '../next/cinema.js'
import { myBreakFrames, pauseCuts, pauseGap, trimPauses } from '../next/break-frame.js'
import {
  baseWorld,
  continueRecord,
  intervene,
  markFrame,
  pack,
  parseRecord,
  restore,
  startRecord,
} from '../next/vault.js'

const epoch = Date.UTC(2026, 11, 30, 8)
const now = (w) => epoch + w.min * 60000
const draft = (count) => ({
  ...blank(epoch),
  name: '禾雨',
  date: '2024-06-01',
  startMinute: 480,
  interests: ['木工'],
  count,
  answers: { unwind: 0 },
})

function sit(record, w, place = '工坊', home = true) {
  const play = (type, fields = {}) => {
    const response = intervene(record, w, { type, ...fields })
    assert.ok(response.ok, response.message)
  }
  play('travel', { place })
  play('collect')
  play('make', { item: w.me.bag.find((x) => x.kind === 'material').id })
  play('travel', { place: home ? '住处' : '面包店' })
  const work = w.me.breakWork.source
  play('sitDown', { work })
  assert.equal(intervene(record, w, { type: 'sitDown', work }).ok, false)
  return w.events[0]
}

test('从未换座、很早换、刚好落在剪口和很晚换。两种顺序下每次淘汰都保住首次换座与最近几回', () => {
  for (const mine of [false, true])
    for (let turn = 1; turn <= 38; turn++) {
      const full = [],
        kept = []
      for (let i = 0; i < 38; i++) {
        const second = i >= turn && (i - turn) % 2 === 0
        const e = { id: i + 1, at: i, place: second ? '住处' : '面包店', where: second ? 'window' : 'table' }
        full.push(e)
        if (mine) kept.unshift(e)
        else kept.push(e)
        trimPauses(kept, mine)
        const shown = mine ? kept.slice().reverse() : kept
        assert.equal(shown.length, Math.min(full.length, mine ? 11 : 8))
        assert.deepEqual(shown.slice(0, 3), full.slice(0, 3))
        assert.deepEqual(shown.slice(mine ? -7 : -4), full.slice(mine ? -7 : -4))
        if (i >= turn) assert.ok(shown.includes(full[turn]))
        assert.ok(shown.every((x, j) => j === 0 || x.id > shown[j - 1].id))
      }
    }
})

test('同一分钟能坐两次，几天空白也不表示漏了几回。两个人、信件和无效姿势之间没有剪口', async () => {
  const r = startRecord(draft(2), epoch, 10)
  const w = baseWorld(r)
  sit(r, w)
  sit(r, w, '码头', false)
  advance(w, 7 * DAY)
  sit(r, w)
  const shots = myBreakFrames(w)
  assert.deepEqual(
    shots.map((s) => [s.at, s.pauseNo]),
    [
      [0, 1],
      [0, 2],
      [7 * DAY, 3],
    ],
  )
  assert.ok(shots.every((s) => sceneAt(w, s.id).pauseNo === s.pauseNo))
  assert.deepEqual(pauseCuts(shots, 1), { before: 0, after: 0 })
  const other = programme(w, 1).pauses.at(-1)
  assert.ok(other.pauseNo > 3)
  assert.deepEqual(pauseCuts([shots[0], other], 0), { before: 0, after: 0 })
  assert.deepEqual(pauseCuts([shots[0], { ...shots[2], kind: 'message' }], 0), { before: 0, after: 0 })
  assert.deepEqual(pauseCuts([shots[0], { ...shots[2], shot: null }], 0), { before: 0, after: 0 })
  assert.equal(pauseGap(shots[0], shots[2]), 1)
  for (const n of [undefined, 1, -1, 2.9, '7', Infinity, 2 ** 53]) {
    assert.equal(pauseGap(shots[0], { ...shots[2], pauseNo: n }), null)
  }
  assert.deepEqual(await restore(parseRecord(pack(r, w, now(w)), now(w)), now(w)), w)
})

test('第一次换座可能比第三回晚很多天。两个剪口分别计数，看片仍然不知道对方是谁', () => {
  const w = baseWorld(startRecord(draft(8), epoch, 10))
  const full = w.people.map(() => [])
  for (let i = 0; i < 90; i++) {
    const seq = w.seq
    advance(w, DAY)
    assert.ok(w.seq - seq <= w.events.length)
    for (const e of w.events.slice(0, w.seq - seq).reverse()) if (e.breakPose) full[e.actor].push(e)
  }
  const before = structuredClone(w)
  let double = 0
  for (const p of w.people) {
    const list = programme(w, p.id).pauses
    const real = full[p.id]
    const turn = real.findIndex((e) => e.place !== real[0].place)
    const position = list.map((s) => real.findIndex((e) => e.id === s.id))
    if (turn >= 0) assert.ok(position.includes(turn))
    assert.deepEqual(position.slice(0, 3), [0, 1, 2])
    for (const [i, shot] of list.entries()) {
      assert.equal(shot.pauseNo, position[i] + 1)
      const cut = pauseCuts(list, i)
      assert.equal(cut.before, i ? position[i] - position[i - 1] - 1 : 0)
      assert.equal(cut.after, i + 1 < list.length ? position[i + 1] - position[i] - 1 : 0)
      if (cut.before > 0 && cut.after > 0) double++
    }
  }
  assert.ok(double > 0)
  assert.ok(!visibleEvents(w).some((e) => e.breakPose))
  assert.deepEqual(w.me.known, [])
  assert.deepEqual(w, before)
})

test('接续保留旧八页、旧书签和原有空缺。算到同一分钟，下一次坐下才开始计数', async () => {
  const old = startRecord(draft(2), epoch, 10)
  const { checkpoint, starts } = seal(old.draft, old.seed, '2026-12-30', NOTES)
  const live = createWorld(checkpoint, starts, old.seed, NOTES)
  // This historical fixture bypasses baseWorld, which normally binds the log.
  bindBook(live, old)
  advance(live, 74 * DAY)
  const ids = []
  for (let day = 0; day < 17; day++) {
    advance(live, DAY)
    ids.push(sit(old, live, '工坊', day >= 5).id)
  }
  const prior = programme(live, 0).pauses
  const mark = prior[5]
  assert.ok(prior.length > 8)
  markFrame(old, 0, mark.id, live)
  const raw = JSON.stringify({ ...old, rules: NOTES, last: now(live), min: live.min })
  const { record, world: w } = await continueRecord(raw, now(live))
  const expected = structuredClone(live)
  delete expected.replayEdition
  assert.deepEqual(w, expected)
  assert.deepEqual(
    myBreakFrames(w).map((s) => s.id),
    [ids[0], ...ids.slice(-7)],
  )
  assert.deepEqual(programme(w, 0).pauses, prior)
  assert.deepEqual(pauseCuts(prior, 1), { before: null, after: null })
  assert.ok(prior.every((s) => !('pauseNo' in s)))
  assert.ok(w.people.every((p) => !('pauseCount' in p)))
  const first = sit(record, w, '码头')
  assert.equal(first.at, live.min)
  assert.equal(first.pauseNo, 1)
  for (let day = 0; day < 6; day++) {
    advance(w, DAY)
    sit(record, w)
  }
  const mine = myBreakFrames(w)
  assert.equal(mine.length, 11)
  assert.deepEqual(
    mine.slice(-7).map((s) => s.pauseNo),
    [1, 2, 3, 4, 5, 6, 7],
  )
  assert.deepEqual(pauseCuts(mine, 4), { before: null, after: 0 })
  assert.ok(mine.slice(0, 4).every((s) => !('pauseNo' in s)))
  advance(w, 68 * DAY)
  const restored = await restore(parseRecord(pack(record, w, now(w)), now(w)), now(w))
  assert.deepEqual(restored, w)
  const reel = programme(restored, 0, mark.id)
  assert.ok(!reel.pauses.some((s) => s.id === mark.id))
  assert.deepEqual(reel.bookmarked, mark)
  assert.equal('pauseNo' in reel.bookmarked, false)
  const start = reel.pauses.findIndex((s) => s.pauseNo)
  assert.ok(start > 0)
  assert.equal(pauseCuts(reel.pauses, start).before, null)
  assert.equal(pauseCuts(reel.pauses, reel.pauses.length - 1).before, 0)
  assert.deepEqual(restored.me.known, [])
})

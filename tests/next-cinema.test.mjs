import test from 'node:test'
import assert from 'node:assert/strict'
import { sample, calendar } from '../next/origin.js'
import { programme } from '../next/cinema.js'
import { reels, watchState } from '../next/scenes.js'
import { startRecord, baseWorld, pack, restore, parseRecord, markFrame, intervene } from '../next/vault.js'
import { advance, who } from '../next/world.js'
import { highlights } from '../next/threads.js'

function fixture() {
  const d = sample()
  d.date = '2023-01-03'
  d.count = 8
  d.memories[0].meaning = '测试专用的私人篇章'
  const r = startRecord(d, Date.UTC(2025, 0, 1), 1)
  return { r, w: baseWorld(r) }
}

test('八个人一个月后仍能从其日历直达最初决定，从作品追到真实的完成经过', () => {
  const { w } = fixture()
  advance(w, 30 * 1440)
  const before = structuredClone(w)
  for (const p of w.people) {
    const programmeForP = programme(w, p.id)
    const { origin, days, works, featured, shots } = programmeForP
    assert.equal(origin.actor, p.id)
    assert.equal(origin.at, 0)
    assert.ok(days.get(1).some((s) => s.id === origin.id))
    assert.ok(works.some((item) => item.firstCompleted))
    assert.ok(featured.some((item) => item.initial))
    assert.ok(featured.length <= 3)
    assert.deepEqual([...days.values()].flat(), shots)
    assert.equal(new Set(shots.map((s) => s.id)).size, shots.length)
    for (const [day, group] of days) {
      assert.ok(group.every((s) => calendar(w.checkpoint, s.at).day === day))
    }
    for (const work of works) {
      const short = highlights(work)
      assert.ok(short.length <= 5)
      assert.equal(short[0].id, work.steps[0].id)
      assert.equal(short.at(-1).id, work.steps.at(-1).id)
      assert.ok(work.steps.every((step) => shots.some((s) => s.id === step.id)))
    }
    for (const shot of shots) {
      assert.ok(!('reason' in shot || 'cause' in shot || 'target' in shot))
      assert.ok(shot.shot.people.includes(p.id))
      const projection = watchState(w, shot)
      assert.equal(projection.minute, calendar(w.checkpoint, shot.at).minute)
      assert.equal(projection.weather.length > 0, true)
      assert.equal(projection.island, shot.island)
      assert.equal(projection.direction.actor, shot.actor)
    }
    assert.equal(who(w, p.id), null)
    assert.ok(!JSON.stringify(programmeForP).includes('测试专用的私人篇章'))
  }
  assert.deepEqual(w, before)
})

test('只有玩家能看自己的书签。取下与放回不产生行动，重演状态等于从未看过', async () => {
  const { r, w } = fixture()
  advance(w, 60)
  const first = reels(w, 0)[0]
  const before = structuredClone(w)
  markFrame(r, 0, first.id)
  assert.deepEqual(w, before)
  assert.equal(r.log.length, 0)
  assert.equal(r.markers[1], null)
  assert.equal(programme(w, 0, first.id).after.length, 0)
  const savedAt = r.epoch + w.min * 60000
  const backup = pack(r, w, savedAt)
  const copy = parseRecord(backup, savedAt)
  advance(w, 1440 * 7)
  const restored = await restore(copy, r.epoch + w.min * 60000)
  assert.deepEqual(restored, w)
  const after = programme(restored, 0, copy.markers[0]).after
  assert.ok(after.length > 0 && after.every((s) => s.id > first.id))
  assert.deepEqual(w.me.known, [])
  markFrame(copy, 0, null)
  assert.ok(copy.markers.every((v) => v === null))
  assert.throws(() => markFrame(copy, -1, 12))
  assert.throws(() => markFrame(copy, 0, '12'))
  for (const markers of [['a'], [10], Array(8).fill(-1), Array(8).fill({ reason: 'x' })]) {
    assert.throws(() => parseRecord(JSON.stringify({ ...r, markers }), savedAt))
  }
})

test('回看片段不包括写给某一人的信和对方的私下回复', () => {
  const { r, w } = fixture()
  for (const action of [
    { type: 'travel', island: w.people[0].island },
    { type: 'seek' },
    { type: 'write', target: 0, intent: 'memory', text: '请把这段话留在两个人之间。' },
  ])
    assert.equal(intervene(r, w, action).ok, true)
  advance(w, 600)
  assert.ok(w.events.some((e) => e.kind === 'message' && e.actor === 0))
  const page = programme(w, 0)
  assert.ok(!JSON.stringify(page).includes('两个人之间'))
  assert.ok(!page.shots.some((e) => e.kind === 'message' || e.kind === 'meeting'))
})

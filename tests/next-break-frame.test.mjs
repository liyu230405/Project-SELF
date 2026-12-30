import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sample } from '../next/origin.js'
import { programme } from '../next/cinema.js'
import { breakPose, myBreakFrames } from '../next/break-frame.js'
import { breakArt } from '../next/break-art.js'
import { DAY, sceneAt, visibleEvents } from '../next/events.js'
import { playState, selfLook, watchState } from '../next/scenes.js'
import { setFilmMark } from '../next/film-marks.js'
import { baseWorld, intervene, markFrame, pack, parseRecord, restore, startRecord } from '../next/vault.js'
import { advance } from '../next/world.js'

const epoch = 1798617600000
function firstDay() {
  const r = startRecord({ ...sample(), date: '2023-01-03', startMinute: 500, count: 3 }, epoch, 0)
  const w = baseWorld(r)
  function doIt(a) {
    const res = intervene(r, w, a)
    assert.ok(res.ok, res.message)
  }
  function rest(home) {
    if (w.me.island !== w.me.home) doIt({ type: 'travel', island: w.me.home })
    doIt({ type: 'travel', place: '工坊' })
    doIt({ type: 'collect' })
    doIt({ type: 'make', item: w.me.bag.find((item) => item.kind === 'material').id })
    if (!home) doIt({ type: 'travel', island: w.islands[1] })
    doIt({ type: 'travel', place: home ? '住处' : '面包店' })
    doIt({ type: 'sitDown', work: w.me.breakWork.source })
    return w.seq
  }
  return { r, w, rest }
}
const now = (w) => epoch + w.min * 60000
function picture(w, e) {
  const { seed, minute, weather, breakPose: pose, people } = watchState(w, e)
  return breakArt({ seed, minute, weather, pose, look: people[0].look, resting: true }, { id: 'test-view' })
}

test('只有在场的一个人能留下当时的姿势。字幕、私信或另一人的身体不能复用这段动作', () => {
  const { w, rest } = firstDay()
  const id = rest(false)
  const e = sceneAt(w, id)
  assert.equal(breakPose(e), 'table')
  assert.equal(breakPose(undefined), null)
  for (const invalid of [
    { place: '住处' },
    { island: '别处' },
    { verb: '读信' },
    { breakPose: 'wish' },
    { actor: 0 },
    { kind: 'message' },
    { shot: { ...e.shot, people: [-1, 0] } },
    { shot: { ...e.shot, activity: '写字' } },
    { shot: { ...e.shot, people: [1] } },
    { shot: null },
  ])
    assert.equal(breakPose({ ...e, ...invalid }), null)
  assert.equal(setFilmMark(w, 0, id), false)
  const note = w.me.breaks[0]
  for (const invalid of [
    { island: w.islands[1], where: 'window' },
    { island: '不存在的岛' },
    { at: w.min + 1 },
    { id: 0 },
    { where: 'wish' },
  ]) {
    const bad = structuredClone(w)
    bad.me.breaks[0] = { ...note, ...invalid }
    assert.deepEqual(myBreakFrames(bad), [])
  }
  const past = myBreakFrames(w)[0]
  assert.deepEqual(watchState(w, past).people[0].look, w.checkpoint.look)
  assert.equal(watchState(w, past).place, '面包店')
  assert.equal(watchState(w, past).island, w.islands[1])
  assert.equal(playState(w, false).breakPose, undefined)
  past.shot.people[0] = 0
  assert.deepEqual(myBreakFrames(w)[0].shot.people, [-1])
})

test('私人的头三回、首次换座和最近七回不受现在住处、天气或其他人的手记影响，重开保留真实镜头', async () => {
  const { w, r, rest } = firstDay()
  const original = []
  for (let day = 0; day < 17; day++) {
    const id = rest(day >= 5 && day % 2 > 0)
    const e = sceneAt(w, id)
    original.push({ id, pose: e.breakPose, art: picture(w, e) })
    advance(w, DAY)
  }
  const later = epoch + 100 * DAY * 60000
  const other = await restore(parseRecord(pack(r, w, now(w)), later), later)
  const before = structuredClone(other)
  const retained = myBreakFrames(other)
  assert.equal(retained.length, 11)
  assert.deepEqual(
    retained.map((e) => ({ id: e.id, pose: e.breakPose, art: picture(other, e) })),
    [...original.slice(0, 3), original[5], ...original.slice(-7)],
  )
  assert.ok(!programme(other, 0).pauses.some((e) => retained.some((s) => s.id === e.id)))
  assert.deepEqual(other.me.known, [])
  assert.deepEqual(other, before)
})

test('分身忙完后的第一回、第一次换处和书签分开保留，旁观不会替本人找到人或留下手记', async () => {
  const { w, r } = firstDay()
  advance(w, 9 * DAY)
  const firstWeek = programme(w, 0).pauses
  assert.ok(firstWeek.length >= 4)
  const first = firstWeek[0],
    other = firstWeek.find((e) => e.place !== first.place)
  assert.ok(other)
  const old = firstWeek.find((e, i) => i >= 3 && e.id !== other.id)
  assert.ok(old)
  assert.equal(sceneAt(w, old.id), null)
  assert.ok(!('cause' in old))
  const pictureAtTheTime = picture(w, old)
  const state = watchState(w, old)
  assert.deepEqual(
    state.people.map((p) => p.look),
    [selfLook(w, 0)],
  )
  assert.notEqual(state.people[0].look.coat, w.checkpoint.look.coat)
  markFrame(r, 0, old.id, w)
  const saved = pack(r, w, now(w))
  const later = epoch + 100 * DAY * 60000
  const restored = await restore(parseRecord(saved, later), later)
  const before = structuredClone(restored)
  const page = programme(restored, 0, old.id)
  assert.equal(restored.breakArchive[0].length, 8)
  assert.equal(page.pauses[0].id, first.id)
  assert.equal(page.pauses.find((e) => e.place !== first.place).id, other.id)
  assert.equal(sceneAt(restored, old.id, 'all'), null)
  assert.deepEqual(page.bookmarked, old)
  assert.equal(picture(restored, page.bookmarked), pictureAtTheTime)
  assert.equal(programme(restored, 1, old.id).bookmarked, null)
  assert.equal(
    visibleEvents(restored).some((e) => e.breakPose),
    false,
  )
  assert.deepEqual(myBreakFrames(restored), [])
  assert.deepEqual(restored.me.known, [])
  assert.deepEqual(restored, before)
  advance(w, 91 * DAY)
  assert.deepEqual(restored, w)
})

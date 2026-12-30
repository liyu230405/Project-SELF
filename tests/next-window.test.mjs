import test from 'node:test'
import assert from 'node:assert/strict'
import { programme } from '../next/cinema.js'
import { DAY, record, sceneAt, visibleEvents } from '../next/events.js'
import { blank } from '../next/origin.js'
import { playState, watchState } from '../next/scenes.js'
import { windowCaption, windowPicture } from '../next/sill-room.js'
import { baseWorld, intervene, markFrame, pack, parseRecord, restore, startRecord } from '../next/vault.js'
import { advance } from '../next/world.js'

const epoch = 1798617600000
const fixture = () => {
  const r = startRecord(
    { ...blank(epoch), name: '秋池', date: '2024-06-01', startMinute: 120, count: 2, interests: ['种植'] },
    epoch,
    3,
  )
  return { w: baseWorld(r), r }
}

test('同一个起点，一位带种子回家，一位留在菜园。两个故事都可看，不杜撰一盆苗', async () => {
  const { r, w } = fixture()
  advance(w, DAY * 3)
  const original = structuredClone(w)
  const first = programme(w, 0)
  const second = programme(w, 1)
  assert.equal(first.plantTitle, '窗台上的一盆苗')
  assert.equal(first.plant[0].sillOrigin, true)
  assert.deepEqual(
    first.plant.slice(1).map((s) => s.sillAction),
    ['placePot', 'turnPot', 'keepPot'],
  )
  assert.equal(second.plantTitle, '菜园里的种子')
  assert.equal(second.plant.length, 1)
  assert.equal(second.plant[0].verb, '还是留在菜园种')
  assert.equal(watchState(w, second.plant[0]).sill, null)
  assert.equal(playState(w, false).sill, null)
  assert.equal(
    visibleEvents(w).some((s) => s.sill || s.sillOrigin),
    false,
  )
  for (const frame of [...first.plant, ...second.plant]) {
    assert.equal(sceneAt(w, frame.id), null)
    assert.equal('cause' in frame || 'reason' in frame, false)
  }
  const [start, turn] = first.plant.slice(1)
  const view = watchState(w, start)
  assert.deepEqual(view.sill.points, [[0, 0]])
  assert.equal(view.sill.face, 1)
  assert.equal(watchState(w, turn).sill.face, -1)
  assert.notEqual(windowCaption(view.sill), windowCaption(turn.sill))
  view.sill.points[0][0] = 36
  assert.deepEqual(start.sill.points, [[0, 0]])
  markFrame(r, 0, turn.id, w)
  markFrame(r, 1, second.plant[0].id, w)
  assert.deepEqual(w, original)
  assert.equal(r.log.length, 0)

  const later = epoch + 90 * DAY * 60000
  advance(w, DAY * 87)
  const restored = await restore(parseRecord(pack(r, w, later), later), later)
  assert.ok(restored.sillArchive.length <= 10)
  assert.deepEqual(programme(restored, 0, turn.id).bookmarked, turn)
  assert.deepEqual(programme(restored, 0).plant, first.plant)
  assert.deepEqual(programme(restored, 1).plant, second.plant)
  assert.deepEqual(programme(restored, 1, second.plant[0].id).bookmarked, second.plant[0])
  assert.equal(
    visibleEvents(restored).some((s) => s.sill || s.sillOrigin),
    false,
  )
  assert.deepEqual(restored, w)
})

test('手记滚动后，仍能比对手上育苗盆的第一次摆放和刻度，密集转动也不会冲掉它们', () => {
  const { r, w } = fixture()
  const doIt = (type, args = {}) => assert.ok(intervene(r, w, { type, ...args }).ok)
  doIt('travel', { place: '菜园' })
  doIt('collect')
  doIt('make', { item: w.me.bag[0].id })
  doIt('travel', { place: '住处' })
  const item = w.me.bag[0].id
  doIt('placePot', { item, side: 1 })
  doIt('markPot', { item })
  advance(w, 480)
  doIt('turnPot', { item })
  doIt('markPot', { item })
  const pictures = visibleEvents(w).filter((s) => s.sill && s.sillAction !== 'turnPot')
  const last = pictures[0].sill
  assert.equal(last.face, -1)
  assert.equal(last.side, 1)
  assert.equal(last.marks.length, 2)
  assert.match(
    windowPicture(w, last, () => '<injected>'),
    /刻痕 2 \/ 8/,
  )
  assert.doesNotMatch(
    windowPicture(w, last, () => '<injected>'),
    /<injected>/,
  )
  for (let n = 0; n < 15; n++) {
    doIt('takePot', { item })
    doIt('placePot', { item, side: -1 })
    doIt('turnPot', { item })
  }
  for (let i = 0; i < 1700; i++) record(w, -1, 'activity', '穿过小路', '')
  assert.equal(w.measurements.length, 3)
  assert.deepEqual(
    visibleEvents(w)
      .filter((s) => s.sill)
      .map((s) => s.sill),
    pictures.map((s) => s.sill),
  )
  assert.equal(playState(w, false).sill.side, -1)
  const shot = sceneAt(w, pictures[0].id)
  shot.sill.marks[0].height = 999
  assert.equal(sceneAt(w, pictures[0].id).sill.marks[0].height, 0)
})

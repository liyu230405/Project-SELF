import test from 'node:test'
import assert from 'node:assert/strict'
import { programme } from '../next/cinema.js'
import { DAY, record, sceneAt, visibleEvents } from '../next/events.js'
import {
  beginFilmMarks,
  captureFilmMark,
  filmFrame,
  finishFilmMarks,
  savedFilmMark,
  setFilmMark,
} from '../next/film-marks.js'
import { blank } from '../next/origin.js'
import { reels, watchState } from '../next/scenes.js'
import { advance } from '../next/world.js'
import { startRecord, baseWorld, intervene, markFrame, parseRecord, pack, restore } from '../next/vault.js'

const epoch = Date.UTC(2026, 11, 30, 8)
const at = (minutes) => epoch + minutes * 60000
const fixture = (count = 8, seed = 1, extras = {}) => {
  const draft = {
    ...blank(epoch),
    name: '芦苇',
    date: '2024-06-01',
    startMinute: 120,
    count,
    interests: ['阅读'],
    answers: { reading: 0 },
    ...extras,
  }
  const r = startRecord(draft, epoch, seed)
  return { r, w: baseWorld(r) }
}

function action(r, w, a) {
  const result = intervene(r, w, a)
  assert.ok(result.ok, result.message)
}

test('八位自己各留一帧，普通折页、睡觉、开工、双人相遇和码头展画在一年后都可原样重看', async () => {
  const { r, w } = fixture()
  advance(w, 6 * DAY)
  const clips = w.people.map((p) => reels(w, p.id).reverse())
  const choices = [
    clips[0].find((s) => s.verb === '独自重读几页'),
    clips[1].find((s) => s.verb === '熄了灯'),
    clips[2].find((s) => s.kind === 'social' && s.shot.people.includes(5)),
    clips[3].find((s) => s.kind === 'project' && s.verb === '动手试做'),
    clips[4].find((s) => s.kind === 'opportunity'),
    clips[5].find((s) => s.kind === 'social' && s.shot.people.includes(2)),
    clips[6].find((s) => s.print),
    clips[7].find((s) => s.kind === 'activity' && s.place === '住处'),
  ]
  assert.deepEqual(choices[2], choices[5])
  const before = structuredClone(w)
  const images = choices.map((shot) => watchState(w, shot))
  for (const [owner, shot] of choices.entries()) {
    assert.ok(shot, '缺少可重现的书签样例 ' + owner)
    markFrame(r, owner, shot.id, w)
    assert.deepEqual(savedFilmMark(w, owner, shot.id), shot)
    const page = programme(w, owner, shot.id)
    assert.equal(page.shots.indexOf(page.bookmarked), page.shots.findIndex((s) => s.id === shot.id))
    assert.equal(savedFilmMark(before, owner, shot.id), null)
  }
  assert.deepEqual(w, before)
  assert.deepEqual(r.log, [])
  const backup = pack(r, w, at(w.min))
  assert.deepEqual(JSON.parse(backup).markers, choices.map((s) => s.id))
  for (const s of choices) assert.ok(!backup.includes(s.detail))

  const oneYear = 365 * DAY
  advance(w, oneYear - w.min)
  assert.equal(sceneAt(w, choices[0].id, 'all'), null)
  assert.equal(programme(w, 0).shots.some((s) => s.id === choices[0].id), false)
  const ids = visibleEvents(w, 'all').map((e) => e.id)
  const parsed = parseRecord(backup, at(oneYear))
  const other = parseRecord(backup, at(oneYear))
  other.markers.fill(null)
  const [restored, unmarked] = await Promise.all([
    restore(parsed, at(oneYear), async () => {
      await new Promise((resolve) => setImmediate(resolve))
    }),
    restore(other, at(oneYear)),
  ])
  assert.deepEqual(restored, w)
  assert.deepEqual(unmarked, w)
  assert.deepEqual(restored.me.known, [])
  const markedPage = programme(restored, 0, parsed.markers[0])
  assert.deepEqual(markedPage.bookmarked, choices[0])
  assert.equal(programme(unmarked, 0, parsed.markers[0]).bookmarked, null)
  assert.deepEqual({ ...markedPage, bookmarked: null }, programme(unmarked, 0, parsed.markers[0]))
  markedPage.bookmarked.shot.people.length = 0
  assert.deepEqual(visibleEvents(restored, 'all').map((e) => e.id), ids)
  for (const [owner, shot] of choices.entries()) {
    const recovered = savedFilmMark(restored, owner, shot.id)
    assert.deepEqual(recovered, shot)
    assert.deepEqual(watchState(restored, recovered), images[owner])
    assert.equal(savedFilmMark(unmarked, owner, shot.id), null)
    assert.equal(savedFilmMark(restored, owner, shot.id + 1), null)
    recovered.shot.people.length = 0
    if (recovered.print) recovered.print.ink[0].points[0][0] = -1
    assert.deepEqual(savedFilmMark(restored, owner, shot.id), shot)
    assert.deepEqual(savedFilmMark(w, owner, shot.id), shot)
  }
  assert.deepEqual(restored, w)
  assert.deepEqual(parsed.log, [])
  markFrame(parsed, 2, null, restored)
  assert.equal(savedFilmMark(restored, 2, choices[2].id), null)
  assert.deepEqual(savedFilmMark(restored, 5, choices[5].id), choices[5])
  assert.deepEqual(restored, w)
})

test('只取到场且允许旁观的片段，私信、私密理由、收件人和未在镜头中的人不能被伪造为书签', async () => {
  const { r, w } = fixture(3, 42, {
    startMinute: 600,
    overrides: { autonomy: 15, social: 90 },
    memories: [{ date: '2012-01-01', title: '绿色玻璃珠', meaning: '藏在门后的私密地图', axis: 'order', shift: 2 }],
  })
  action(r, w, { type: 'travel', island: w.people[0].island, place: '码头' })
  action(r, w, { type: 'seek' })
  action(r, w, { type: 'write', target: 0, text: '你还记得我的纸风筝吗？', intent: 'memory' })
  const reply = w.events[0]
  assert.equal(reply.kind, 'message')
  assert.equal(reply.actor, 0)
  action(r, w, { type: 'greet', target: 0 })
  const greeting = w.events[0]
  assert.match(greeting.detail, /绿色玻璃珠/)
  const before = structuredClone(w)
  assert.ok(setFilmMark(w, 0, greeting.id))
  const selected = savedFilmMark(w, 0, greeting.id)
  assert.equal(selected.detail, greeting.shot.summary)
  assert.doesNotMatch(JSON.stringify(selected), /玻璃珠|纸风筝|私密地图/)
  for (const id of [reply.id, reply.cause, w.seq + 1, { ...selected }, -1, 0, '3']) {
    assert.equal(setFilmMark(w, 0, id), false)
    assert.deepEqual(savedFilmMark(w, 0, greeting.id), selected)
  }
  assert.equal(setFilmMark(w, 1, greeting.id), false)
  assert.equal(setFilmMark(w, -1, greeting.id), false)
  const origin = reels(w, 1).find((s) => s.kind === 'opportunity')
  assert.ok(sceneAt(w, origin.id, 'all').reason)
  assert.ok(setFilmMark(w, 1, origin.id))
  const first = savedFilmMark(w, 1, origin.id)
  assert.ok(!('reason' in first || 'cause' in first || 'target' in first))
  assert.doesNotMatch(JSON.stringify(first), /玻璃珠|私密地图/)
  assert.deepEqual(w, before)

  const forged = JSON.parse(pack(r, w, epoch))
  forged.markers = [reply.id, greeting.id, reply.cause]
  const parsed = parseRecord(JSON.stringify(forged), epoch)
  const restored = await restore(parsed, epoch)
  assert.deepEqual(parsed.markers, [null, null, null])
  assert.equal(programme(restored, 0, reply.id).bookmarked, null)
  assert.equal(programme(restored, 1, greeting.id).bookmarked, null)
  assert.deepEqual(restored, before)
  assert.ok(forged.markers.every((id, owner) => !savedFilmMark(restored, owner, id)))
  assert.throws(() => parseRecord(JSON.stringify({ ...forged, markers: [selected, null, null] }), epoch))
  assert.throws(() => parseRecord(JSON.stringify({ ...forged, savedFrame: selected }), epoch))
  const remote = record(w, 0, 'activity', '寄出一段话', '仅在寄件处', { with: [1], remote: true })
  assert.equal(filmFrame(w, 1, remote), null)
  assert.equal(setFilmMark(w, 1, remote.id), false)
})

test('提前猜中补算中的真实编号也不能预放书签，下一次重开仍然无效', async () => {
  const { r, w } = fixture()
  const forged = JSON.parse(pack(r, w, epoch))
  advance(w, DAY)
  const predicted = reels(w, 0).find((e) => e.verb === '独自重读几页')
  assert.ok(predicted.at > 0)
  forged.markers = [predicted.id, ...Array(7).fill(null)]
  for (const minutes of [DAY, DAY * 45]) {
    const parsed = parseRecord(JSON.stringify(forged), at(minutes))
    const restored = await restore(parsed, at(minutes))
    assert.equal(savedFilmMark(restored, 0, predicted.id), null)
    assert.ok(parsed.markers.every((n) => n === null))
    const updated = parseRecord(pack(parsed, restored, at(minutes)), at(minutes))
    const reopened = await restore(updated, at(minutes))
    assert.equal(savedFilmMark(reopened, 0, predicted.id), null)
    assert.deepEqual(reopened, restored)
  }
})

test('同一分钟超过近期窗口的操作也不漏帧，反复标记、替换与清除只影响所选的一帧', async () => {
  const { r, w } = fixture(2)
  advance(w, DAY)
  const clips = reels(w, 0)
  const a = clips.find((s) => s.verb === '独自重读几页')
  const b = clips.find((s) => s.verb === '吃早饭')
  for (let i = 0; i < 36; i++) {
    const [pick, old] = i % 2 ? [b, a] : [a, b]
    markFrame(r, 0, pick.id, w)
    assert.deepEqual(savedFilmMark(w, 0, pick.id), pick)
    assert.equal(savedFilmMark(w, 0, old.id), null)
    assert.throws(() => markFrame(r, 0, w.seq + 10, w))
    assert.equal(r.markers[0], pick.id)
    assert.deepEqual(savedFilmMark(w, 0, pick.id), pick)
  }
  markFrame(r, 0, a.id, w)
  for (let i = 0; i < 1450; i++) action(r, w, { type: 'travel', place: i % 2 ? '码头' : '工坊' })
  assert.equal(sceneAt(w, a.id, 'all'), null)
  const now = at(w.min)
  const fresh = parseRecord(pack(r, w, now), now)
  const restored = await restore(fresh, now)
  assert.deepEqual(savedFilmMark(restored, 0, a.id), a)
  assert.deepEqual(restored, w)
  assert.equal(fresh.log.length, 1450)
  markFrame(fresh, 0, null, restored)
  assert.equal(savedFilmMark(restored, 0, a.id), null)
  const cleared = parseRecord(pack(fresh, restored, now), now)
  const clean = await restore(cleared, now)
  assert.equal(savedFilmMark(clean, 0, a.id), null)
  assert.deepEqual(clean, w)
})

test('重演开始即固定书签编号。两个同时打开的相同世界不能代替彼此标记', () => {
  const { w } = fixture(2)
  advance(w, DAY)
  const still = reels(w, 0)[0]
  const twin = structuredClone(w)
  const markers = [still.id, null]
  beginFilmMarks(w, markers, w.min)
  assert.equal(setFilmMark(w, 0, null), false)
  markers[0] = null
  assert.equal(savedFilmMark(w, 0, still.id), null)
  assert.ok(setFilmMark(twin, 0, still.id))
  captureFilmMark(twin)
  assert.deepEqual(finishFilmMarks(w), [still.id, null])
  assert.deepEqual(savedFilmMark(w, 0, still.id), still)
  assert.ok(setFilmMark(twin, 0, null))
  assert.deepEqual(savedFilmMark(w, 0, still.id), still)
  assert.deepEqual(w, twin)
})

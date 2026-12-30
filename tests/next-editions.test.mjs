import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blank } from '../next/origin.js'
import { act, advance, visibleEvents } from '../next/world.js'
import {
  canContinue,
  archivedOrigin,
  startRecord,
  continueRecord,
  pack,
  parseRecord,
  restore,
  intervene,
  RULES,
  vault,
  PREFIX,
} from '../next/vault.js'
import { ENCOUNTERS, SILL, checkChapters } from '../next/editions.js'
import { reels } from '../next/scenes.js'
import { savedFilmMark } from '../next/film-marks.js'
import { fairDesk } from '../next/fair.js'

const epoch = Date.UTC(2026, 11, 30)
const at = (m) => epoch + 60000 * m
function previous(rules = SILL, min = 510) {
  const draft = {
    ...blank(epoch),
    count: 2,
    date: '2024-06-01',
    startMinute: 120,
    name: '秋池',
    interests: [],
  }
  return {
    ...startRecord(draft, epoch, 6),
    rules,
    min,
    last: at(min),
    log: [{ min, action: { type: 'travel', place: '工坊' } }],
  }
}

test('接续前的离线时间用原版走完。不能为已经来过开放日的人补做一页手记', async () => {
  const r = previous(SILL, 0)
  const original = JSON.stringify(r)
  assert.ok(canContinue(r.rules))
  assert.throws(() => parseRecord(original, at(510)))
  const { record, world: w, passed } = await continueRecord(original, at(510))
  assert.equal(passed, 510)
  assert.equal(record.min, 510)
  assert.equal(record.epoch, epoch)
  assert.equal(record.rules, RULES)
  assert.notEqual(record.id, r.id)
  assert.deepEqual(record.chapters, [{ rules: r.rules, min: 510, count: 1 }])
  assert.throws(() => {
    record.chapters[0].min = 1
  }, TypeError)
  assert.throws(() => {
    record.chapters = []
  }, TypeError)
  assert.equal(record.revision, null)
  const visit = reels(w, 0).find((e) => e.verb === '参加开放日')
  assert.ok(visit)
  assert.match(visit.detail, /修补旧物/)
  assert.equal(visit.shot.activity, '修补旧物')
  assert.equal(w.people[0].fairPages, undefined)
  assert.deepEqual(fairDesk(w).table, [])
  assert.ok(!act(w, { type: 'fairPage', day: 0, source: 'table', ref: 1, kind: 0, mode: 1, share: true }).ok)
  assert.ok(
    intervene(record, w, {
      type: 'fairPage',
      day: 0,
      source: 'local',
      ref: 0,
      kind: 1,
      mode: 1,
      share: false,
    }).ok,
  )
  assert.equal(w.me.fairPages[0].right.kind, 1)
  advance(w, 1440 * 5)
  assert.ok(w.people.some((p) => p.fairPages?.length))
  const text = pack(record, w, at(w.min))
  const replay = await restore(parseRecord(text, at(w.min)), at(w.min))
  assert.deepEqual(replay, w)
  assert.equal(JSON.stringify(r), original)
})

test('升级以前的书签只认当时已经拍下的那一格。书签不能预订离线期间的未来', async () => {
  const r = previous()
  const baseline = await continueRecord(JSON.stringify(r), r.last)
  const frame = reels(baseline.world, 0).find((e) => e.verb === '参加开放日')
  r.markers = [frame.id, null]
  const after = at(r.min + 1440 * 45)
  const { world: w, record } = await continueRecord(JSON.stringify(r), after)
  assert.deepEqual(savedFilmMark(w, 0, frame.id), frame)
  const text = pack(record, w, after)
  const again = await restore(parseRecord(text, after), at(w.min + 1440))
  assert.deepEqual(savedFilmMark(again, 0, frame.id), frame)
  const old = previous(SILL, 0)
  old.markers = r.markers
  const future = await continueRecord(JSON.stringify(old), after)
  assert.deepEqual(future.record.markers, [null, null])
  assert.equal(savedFilmMark(future.world, 0, frame.id), null)
})

test('同一分钟先在旧版到场再在副本动手，边界既看时间也看成功行动的条数', async () => {
  const source = previous()
  const { record, world: w } = await continueRecord(JSON.stringify(source), source.last)
  const action = { type: 'fairPage', day: 0, source: 'local', ref: 1, kind: 1, mode: 0, share: true }
  assert.ok(intervene(record, w, action).ok)
  assert.equal(record.log[0].min, record.log[1].min)
  const good = pack(record, w, source.last)
  assert.deepEqual(await restore(parseRecord(good, source.last), source.last), w)
  const wrong = JSON.parse(good)
  wrong.chapters[0].count++
  await assert.rejects(async () => restore(parseRecord(JSON.stringify(wrong), source.last), source.last))
  const bogus = { ...source, log: record.log }
  await assert.rejects(continueRecord(JSON.stringify(bogus), source.last))
})

test('接续可以跳版也可同分钟接两次。同一规则不可重复，未知、倒序和越界记录不执行', async () => {
  const r = previous(SILL)
  r.chapters = [{ rules: ENCOUNTERS, count: 0, min: 510 }]
  const { record, world } = await continueRecord(JSON.stringify(r), r.last)
  const [first, last] = record.chapters
  assert.deepEqual(first, r.chapters[0])
  assert.deepEqual(last, { rules: SILL, count: 1, min: 510 })
  assert.deepEqual(await restore(record, r.last), world)
  for (const chapters of [
    null,
    [],
    {},
    [null],
    [1],
    ['x'],
    [first, first],
    [last, first],
    [{ ...first, min: -1 }],
    [{ ...last, min: 511 }],
    [{ ...last, count: 2 }],
    [{ ...last, count: 0.1 }],
    [{ ...last, min: 509 }],
    [
      { ...first, min: 500 },
      { ...last, count: 0, min: 499 },
    ],
    [{ ...last, rules: 'unknown' }],
    [{ ...last, rules: RULES }],
    [{ ...last, id: 1 }],
    [{ ...last, count: -1 }],
    [
      { ...last, count: 1 },
      { ...first, count: 0 },
    ],
  ])
    assert.throws(() => checkChapters({ ...record, chapters }))
  assert.throws(() => checkChapters({ ...record, log: [{ min: 20 }], chapters: [{ ...first, min: 25 }] }))
  for (const rules of [null, undefined, '', 'isles-fair-999', RULES, 'constructor', 42]) {
    assert.ok(!canContinue(rules))
    await assert.rejects(continueRecord(JSON.stringify({ ...r, rules }), r.last))
  }
})

test('首次上窗前的日子不能伪造摆盆。新副本可以在家直接安顿已经做好的盆', async () => {
  const base = previous(ENCOUNTERS, 0)
  base.draft = { ...base.draft, interests: ['种植'] }
  base.log = [
    { type: 'travel', place: '菜园' },
    { type: 'collect' },
    { type: 'make' },
    { type: 'travel', place: '住处' },
  ].map((action) => ({ min: 0, action }))
  const action = { type: 'placePot', item: 3, side: 1 }
  const oldText = JSON.stringify(base)
  const { record, world: w } = await continueRecord(oldText, at(0))
  assert.equal(w.me.sill, undefined)
  assert.ok(intervene(record, w, action).ok)
  advance(w, 2880)
  const text = pack(record, w, at(2880))
  assert.deepEqual(await restore(parseRecord(text, at(2880)), at(2880)), w)
  base.log.push({ min: 0, action })
  await assert.rejects(continueRecord(JSON.stringify(base), at(0)))
})

test('继续时另开编号。保留旧文本格式，过期副本、容量失败、未知动作无法覆盖原档', async () => {
  const source = previous(SILL)
  const oldKey = PREFIX + 'voyage.' + source.id
  const raw = JSON.stringify(source, null, 2)
  const map = new Map([[oldKey, raw]])
  let full = true
  const store = {
    get length() {
      return map.size
    },
    key(index) {
      return [...map.keys()][index] ?? null
    },
    getItem(key) {
      return map.get(key) ?? null
    },
    removeItem(key) {
      map.delete(key)
    },
    setItem(key, value) {
      if (full) throw Error('full')
      map.set(key, value)
    },
  }
  const db = vault(store)
  assert.equal(db.archive(source.id).text, raw)
  assert.ok(!('log' in archivedOrigin(raw)))
  const { record, world } = await continueRecord(raw, source.last)
  assert.throws(() => db.write(record, world, source.last), /full/)
  assert.equal(map.size, 1)
  assert.equal(record.revision, null)
  full = false
  db.write(record, world, source.last)
  assert.equal(map.size, 2)
  assert.throws(() => db.write({ ...record, id: source.id }, world, source.last))
  assert.throws(() => db.remove(source.id, null))
  const wrong = structuredClone(source)
  wrong.log[0].action = { type: 'readAll' }
  await assert.rejects(continueRecord(JSON.stringify(wrong), source.last))
  assert.equal(map.get(oldKey), raw)
  assert.ok(visibleEvents(world).every((e) => !e.fairPage))
})

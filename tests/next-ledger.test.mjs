import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blank } from '../next/origin.js'
import { GLIMPSE } from '../next/editions.js'
import { advance } from '../next/world.js'
import {
  MAX_TEXT,
  MAX_FILE,
  PREFIX,
  startRecord,
  recordSpace,
  canWalk,
  baseWorld,
  continueRecord,
  parseRecord,
  pack,
  intervene,
  restore,
  vault,
  markFrame,
  noteScreening,
  storageProblem,
} from '../next/vault.js'
const epoch = Date.UTC(2024, 0, 1)
const now = (m) => epoch + 60000 * m
const make = () =>
  startRecord({ ...blank(epoch), date: '2020-02-28', name: '沿岸', count: 2, startMinute: 480 }, epoch, 31)
const slot = (id) => PREFIX + 'voyage.' + id
function disk(entries = []) {
  const map = new Map(entries)
  const storage = {
    get length() {
      return map.size
    },
    key: (i) => [...map.keys()][i],
    getItem: (k) => map.get(k) ?? null,
    setItem(k, v) {
      if (this.full) throw new DOMException('No space', 'QuotaExceededError')
      map.set(k, v)
    },
    removeItem: (k) => map.delete(k),
  }
  return { map, storage, db: vault(storage) }
}
const leave = { type: 'stepAway', x: 0.35, z: -1.1 }
const check = (r) => {
  const { chapters, ...body } = r
  const expected = JSON.stringify({
    ...body,
    revision: r.id,
    min: Number.MAX_SAFE_INTEGER,
    last: Number.MAX_SAFE_INTEGER,
  }).length
  assert.equal(recordSpace(r).units, Math.max(0, MAX_TEXT - 1 - expected))
}
test('本机容量与一份档案的行动余量分开。首次写入重试成功，再次受限不破坏上次可用内容', async () => {
  const { db, map, storage } = disk()
  const r = make(),
    w = baseWorld(r)
  storage.full = true
  assert.throws(
    () => db.write(r, w, epoch),
    (e) => storageProblem(e).includes('空间不足'),
  )
  assert.equal(r.revision, null)
  assert.equal(map.size, 0)
  assert.equal(recordSpace(r).near, false)
  check(r)
  assert.ok(intervene(r, w, { type: 'collect' }).ok)
  const raw = pack(r, w, epoch)
  assert.deepEqual(await restore(parseRecord(raw, epoch), epoch), w)
  storage.full = false
  db.write(r, w, epoch)
  const old = db.read(r.id)
  const rev = r.revision
  storage.full = true
  assert.ok(intervene(r, w, { type: 'travel', place: '面包店' }).ok)
  assert.throws(() => db.write(r, w, epoch))
  assert.equal(r.revision, rev)
  assert.deepEqual(db.read(r.id), old)
  assert.notDeepEqual(JSON.parse(pack(r, w, epoch)).log, old.log)
  storage.full = false
  db.write(r, w, epoch)
  assert.deepEqual(await restore(db.read(r.id), epoch), w)
  assert.match(storageProblem({ name: 'SecurityError' }), /浏览器/)
})

test('只剩一格时不先走离原地。地图直达仍能使用最后一格，满档依然可回看、标记和导出', async () => {
  const r = make(),
    w = baseWorld(r)
  const one = (i) => ({ type: 'travel', place: i % 2 ? '码头' : '图书馆' })
  for (let i = 0; i < 24998; i++) assert.equal(intervene(r, w, one(i)).ok, true)
  assert.equal(recordSpace(r).rows, 2)
  assert.equal(recordSpace(r).near, true)
  assert.equal(canWalk(r, w.min, leave), true)
  const walker = parseRecord(pack(r, w, epoch), epoch)
  const guest = structuredClone(w)
  assert.ok(intervene(walker, guest, leave).ok)
  assert.ok(guest.me.away)
  const stopped = parseRecord(pack(walker, guest, epoch), epoch)
  const later = await restore(stopped, now(720))
  const drawing = {
    type: 'drawCard',
    version: 0,
    turn: false,
    strokes: [
      {
        color: 3,
        points: [
          [96, 150],
          [208, 69],
        ],
      },
    ],
  }
  assert.throws(() => intervene(stopped, later, drawing), /散步的终点/)
  assert.equal(later.me.card.version, 0)
  assert.equal(recordSpace(stopped).rows, 1)
  assert.ok(intervene(stopped, later, { type: 'travel', place: '潮汐站' }).ok)
  assert.equal(later.me.away, undefined)
  assert.equal(later.me.place, '潮汐站')
  assert.equal(recordSpace(stopped).full, true)
  assert.ok(intervene(r, w, one(24998)).ok)
  assert.equal(canWalk(r, w.min, leave), false)
  assert.throws(() => intervene(r, w, leave), /还在原地/)
  assert.equal(w.me.away, undefined)
  assert.equal(recordSpace(r).rows, 1)
  assert.equal(recordSpace(r).full, false)
  check(r)
  assert.ok(intervene(r, w, { type: 'travel', place: '面包店' }).ok)
  assert.equal(w.me.place, '面包店')
  assert.equal(w.me.away, undefined)
  assert.equal(recordSpace(r).rows, 0)
  assert.equal(recordSpace(r).full, true)
  const before = JSON.stringify(w)
  assert.throws(
    () => intervene(r, w, { type: 'collect' }),
    (e) => e.code === 'LEDGER_FULL',
  )
  assert.equal(before === JSON.stringify(w), true)
  assert.ok(noteScreening(r, 0))
  check(r)
  const shot = w.origins.find((x) => x.actor === 0)
  markFrame(r, 0, shot.id, w)
  check(r)
  advance(w, 480)
  const copy = parseRecord(pack(r, w, now(w.min)), now(w.min))
  assert.deepEqual(copy.markers, r.markers)
  assert.equal(recordSpace(copy).full, true)
  const origin = JSON.stringify(copy)
  await assert.rejects(
    restore(copy, now(w.min), async (minute, end, done, total) => {
      assert.equal(minute, 0)
      assert.equal(end, 480)
      assert.ok(done <= 512)
      assert.equal(total, 25000)
      throw Error('停止读取')
    }),
    /停止读取/,
  )
  assert.equal(JSON.stringify(copy) === origin, true)
  const view = await restore(copy, now(w.min))
  assert.equal(JSON.stringify(view) === JSON.stringify(w), true)
})

// Produce a legal earlier ledger. A fresh source has a full-sized revision,
// and just enough room for a later timestamp but not another chapter header.
function fullBroadcasts() {
  const r = { ...make(), rules: GLIMPSE, revision: 'd'.repeat(24) }
  r.log.push({ min: 0, action: { type: 'travel', place: '电台' } })
  let used = JSON.stringify(r).length
  while (used < MAX_TEXT + 256) {
    const entry = { min: r.log.length * 30, action: { type: 'post', text: '潮'.repeat(500) } }
    used += 1 + JSON.stringify(entry).length
    r.log.push(entry)
  }
  r.min = r.log.at(-1).min
  r.last = now(r.min)
  let delta = JSON.stringify(r).length - (MAX_TEXT - 36)
  for (let i = 1; delta > 0; i++) {
    const n = Math.min(450, delta)
    r.log.at(-i).action.text = '潮'.repeat(500 - n)
    delta -= n
  }
  return JSON.stringify(r)
}

test('最末一封长广播旁仍能写下换版边界。无须删原档或丢一封信。不把预留量变成正文空间', async () => {
  const text = fullBroadcasts()
  const source = JSON.parse(text)
  assert.equal(text.length, MAX_TEXT - 36)
  const { db, map } = disk([[slot(source.id), text]])
  const { world: w, record: r } = await continueRecord(text, source.last)
  assert.deepEqual(source.log, r.log)
  assert.notEqual(source.id, r.id)
  assert.deepEqual(r.chapters, [{ rules: GLIMPSE, count: source.log.length, min: source.min }])
  const { near, full } = recordSpace(r)
  assert.ok(near && full)
  assert.equal(canWalk(r, w.min, leave), false)
  check(r)
  assert.throws(() => intervene(r, w, { type: 'travel', place: '住处' }), /已满/)
  db.write(r, w, source.last)
  assert.equal(map.get(slot(source.id)), text)
  const saved = map.get(slot(r.id))
  assert.ok(saved.length >= MAX_TEXT && saved.length < MAX_FILE)
  assert.throws(() => db.legacyText(r.id), /已更新/)
  assert.equal(db.list().length, 2)
  assert.ok(!db.list().find((x) => x.id === r.id).archived)
  const copy = db.read(r.id)
  const other = await restore(copy, source.last)
  assert.equal(JSON.stringify(w) === JSON.stringify(other), true)
  advance(other, 1440)
  db.write(copy, other, now(other.min))
  const tomorrow = db.read(r.id)
  assert.equal(tomorrow.min, w.min + 1440)
  assert.equal(map.get(slot(source.id)), text)
  const forged = JSON.parse(saved)
  forged.chapters[0].count++
  assert.throws(() => parseRecord(JSON.stringify(forged), source.last))
  const bloated = JSON.parse(saved)
  bloated.log.at(-1).action.text = '加'.repeat(500)
  assert.throws(() => parseRecord(JSON.stringify(bloated), source.last), /太大/)
  const plain = JSON.parse(saved)
  delete plain.chapters
  assert.throws(() => parseRecord(JSON.stringify(plain) + ' '.repeat(180), source.last), /太大/)
  assert.throws(() => parseRecord(' '.repeat(MAX_FILE), source.last), /太大/)
})

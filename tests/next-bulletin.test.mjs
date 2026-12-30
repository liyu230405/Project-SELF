import test from 'node:test'
import assert from 'node:assert/strict'
import { localPages, rereadPage } from '../next/bulletin.js'
import { DAY, visibleEvents, sceneAt } from '../next/events.js'
import { programme } from '../next/cinema.js'
import { blank, sample } from '../next/origin.js'
import { baseWorld, startRecord, restore, pack, intervene, parseRecord } from '../next/vault.js'
import { advance, act } from '../next/world.js'

const epoch = Date.UTC(2026, 11, 30, 8)
function fixture() {
  const draft = { ...sample(), date: '2026-12-30' }
  const r = startRecord(draft, epoch, 4201781)
  const w = baseWorld(r)
  const run = (type, fields = {}) => {
    const reply = intervene(r, w, { type, ...fields })
    assert.ok(reply.ok, reply.message)
    return reply
  }
  return { w, r, run }
}

test('抄过地址，人在家，仍然不知道半个月后那座岛贴了什么笔记。看片不算亲历', async () => {
  const { w, r, run } = fixture()
  const island = w.people[0].island
  run('travel', { island, place: '码头' })
  run('seek')
  run('travel', { island: w.me.home, place: '码头' })
  run('travel', { place: '住处' })
  advance(w, 30 * DAY)
  const note = w.notices.find((n) => n.author === 0)
  const { id } = note
  assert.ok(note.at > 14 * DAY)
  assert.ok(programme(w, 0).shots.some((s) => s.id === id))
  assert.ok(!visibleEvents(w).some((e) => e.id === id))
  assert.equal(sceneAt(w, id), null)
  assert.deepEqual(localPages(w), [])
  const old = structuredClone(w)
  const action = { type: 'readPage', item: id }
  assert.equal(intervene(r, w, action).ok, false)
  assert.deepEqual(w, old)
  run('travel', { island, place: '码头' })
  const pick = () => localPages(w).find((n) => n.id === id)
  assert.equal(pick().read, false)
  assert.equal(pick().by, w.people[0].name)
  assert.equal(rereadPage(w, id), null)
  assert.equal(sceneAt(w, id), null)
  const message = run('readPage', { item: id }).message
  assert.ok(message.includes(note.excerpt))
  const read = visibleEvents(w)[0]
  assert.equal(read.actor, -1)
  assert.equal(read.island, island)
  assert.equal(read.verb, '读到制作笔记')
  assert.equal(read.cause, null)
  assert.equal(read.at, w.min)
  assert.equal(read.detail, message)
  assert.equal(sceneAt(w, read.id, 0), null)
  assert.equal(sceneAt(w, read.id, 'all').cause, id)
  assert.equal(pick().read, true)
  const seq = w.seq
  assert.equal(intervene(r, w, action).ok, false)
  const review = rereadPage(w, id)
  assert.equal(review.excerpt, note.excerpt)
  review.excerpt = '擅自改了'
  assert.notEqual(rereadPage(w, id).excerpt, review.excerpt)
  assert.equal(w.seq, seq)
  run('travel', { place: '图书馆' })
  assert.ok(rereadPage(w, id))
  run('stepAway', { x: 1, z: 1 })
  assert.deepEqual(localPages(w), [])
  assert.equal(rereadPage(w, id), null)
  const now = epoch + w.min * 60000
  assert.deepEqual(await restore(parseRecord(pack(r, w, now), now), now), w)
})

test('陌生读者只拿到已公开的实际制作步骤，不能得到通信地址、私人解释或远处的新状态', () => {
  const { w, run } = fixture()
  advance(w, 30 * DAY)
  assert.ok(w.notices.length >= 3)
  for (const n of w.notices) {
    assert.doesNotMatch(n.excerpt, /undefined|奶奶|老院子/)
    if (w.me.island !== n.island || w.me.place !== '码头') run('travel', { island: n.island, place: '码头' })
    assert.equal(w.me.island, n.island)
    assert.equal(w.me.place, '码头')
    const entry = localPages(w).find((p) => p.id === n.id)
    assert.equal(entry.by, '一位岛民')
    assert.equal('author' in entry, false)
    const text = run('readPage', { item: n.id }).message
    assert.ok(!text.includes(w.people[n.author].name))
    assert.ok(text.includes(n.title))
  }
  assert.deepEqual(w.me.known, [])
  assert.ok(visibleEvents(w).every((e) => e.participants.includes(-1)))
})

test('普通广播不自带寻访路线。明确附上，实际听到的人才有机会自由决定明日行程', () => {
  let hears = 0,
    visits = 0
  for (let seed = 1; seed <= 32; seed++) {
    const draft = {
      ...blank(epoch),
      name: '潮生',
      date: '2024-06-01',
      startMinute: 120,
      count: 2,
      interests: ['音乐'],
    }
    const plain = baseWorld(startRecord(draft, epoch, seed))
    assert.ok(act(plain, { type: 'travel', place: '电台' }).ok)
    const beacon = structuredClone(plain)
    const message = { type: 'post', text: '请别来电台找我。' }
    assert.ok(act(plain, message).ok)
    assert.ok(act(beacon, { ...message, text: '这里有风声。', beacon: true }).ok)
    for (const w of [plain, beacon]) {
      advance(w, 2 * DAY)
      assert.deepEqual(w.me.known, [])
      const callers = w.events.filter((e) => e.verb === '循着广播来访')
      if (w === plain) {
        assert.equal(callers.length, 0)
        hears += w.events.filter((e) => e.verb === '听到一段广播').length
      } else {
        visits += callers.length
        for (const e of callers) {
          const heard = sceneAt(w, e.cause, e.actor)
          assert.equal(heard.verb, '听到一段广播')
          assert.match(heard.detail, /电台的路线/)
          assert.equal(sceneAt(w, e.id), null)
        }
      }
    }
  }
  assert.ok(visits > 0 && hears > visits)
})

test('读笔记和附路线操作都要验证。不能借阅信件，不能附在别的动作上', () => {
  const { w, r } = fixture()
  for (const a of [
    { type: 'readPage', item: 1, target: 0 },
    { type: 'readPage', item: '1' },
    { type: 'readPage', item: -3 },
    { type: 'seek', beacon: true },
    { type: 'post', text: '你好', beacon: 'true' },
  ]) {
    assert.throws(() => intervene(r, w, a))
    assert.throws(() => parseRecord(JSON.stringify({ ...r, log: [{ min: 0, action: a }] }), epoch))
    assert.equal(act(w, a).ok, false)
  }
  assert.equal(r.log.length, 0)
})

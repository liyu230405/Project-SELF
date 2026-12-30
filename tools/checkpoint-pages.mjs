// Revisit real, published work after six months and a year. Everything is
// generated from fictional profiles. Visits use a copy of the same clock.
import assert from 'node:assert/strict'
import { DAY, visibleEvents } from '../next/events.js'
import { blank } from '../next/origin.js'
import { act, advance } from '../next/world.js'
import { baseWorld, intervene, pack, parseRecord, restore, startRecord } from '../next/vault.js'
import { localPages, myPages, references, rereadPage, savedLine } from '../next/bulletin.js'

const epoch = Date.UTC(2024, 5, 1, 9)
const now = (w) => epoch + 60000 * w.min
function start(seed, count, same = false) {
  const d = { ...blank(epoch), name: '初冬', date: '2024-06-01', startMinute: 540, count }
  if (same) {
    d.custom = true
    for (const b of d.branches) b.opportunity = d.branches[0].opportunity
  }
  const r = startRecord(d, epoch, seed)
  const w = baseWorld(r)
  function must(type, values) {
    const a = intervene(r, w, { type, ...values })
    assert.ok(a.ok, a.message)
  }
  const hello = (target) => must('write', { target, text: '我是初冬，写来问个好。' })
  for (const p of w.people) {
    must('travel', { island: p.island })
    must('seek')
    hello(p.id)
    advance(w, 3)
  }
  must('travel', { island: w.me.home })
  const departure = w.min
  const published = new Map()
  const received = new Map()
  function days(end) {
    while (w.min < departure + end * DAY) {
      const seq = w.seq
      advance(w, Math.min(DAY, departure + end * DAY - w.min))
      const added = w.seq - seq
      assert.ok(added <= w.events.length)
      for (const ev of w.events.slice(0, added).reverse()) {
        if (ev.thread?.stage === 'publish') {
          const actual = w.notices.find((n) => n.id === ev.id)
          assert.ok(actual)
          assert.deepEqual(
            [actual.author, actual.serial, actual.title],
            [ev.actor, ev.thread.serial, ev.thread.title],
          )
          published.set(ev.id, { ...actual })
        }
        if (ev.target !== -1 || ev.kind !== 'message' || ev.actor < 0 || !published.has(ev.cause)) continue
        const item = published.get(ev.cause)
        assert.equal(item.author, ev.actor)
        assert.ok(ev.detail.includes('《' + item.title + '》'))
        received.set(ev.id, { page: item, message: ev.detail })
      }
    }
  }
  async function check() {
    const data = parseRecord(pack(r, w, now(w)), now(w))
    assert.deepEqual(await restore(data, now(w)), w)
  }
  return { w, r, hello, must, days, received, check }
}

function inspect(session) {
  const { w, received } = session
  const res = { letters: received.size, present: 0, public: 0 }
  const list = myPages(w).flatMap((b) => b.letters)
  assert.ok(list.length <= 2 * w.people.length)
  assert.equal(w.me.island, w.me.home)
  assert.deepEqual(localPages(w), [])
  assert.ok(w.notices.length <= 32)
  const w2 = structuredClone(w)
  for (const p of w.people) {
    const all = Array.from(received.entries()).filter(([, r]) => r.page.author === p.id)
    const keys = references(w, p.id).map((leaf) => leaf.letter)
    const expected = all.map(([id]) => id).filter((id, i, a) => i === 0 || i === a.length - 1)
    assert.deepEqual(keys, expected)
    if (!keys.length) continue
    assert.ok(act(w2, { type: 'travel', island: p.island }).ok)
    const atPier = localPages(w2)
    assert.equal(new Set(atPier.map((a) => a.id)).size, atPier.length)
    for (const key of keys) {
      const ref = list.find((x) => x.letter === key)
      const { page, message } = received.get(key)
      assert.equal(ref.id, page.id)
      assert.equal(ref.message, message)
      assert.ok(!('excerpt' in ref || 'serial' in ref))
      assert.equal(rereadPage(w, ref.id), null)
      assert.ok(atPier.find((n) => n.id === ref.id))
      const lives = w.notices.some((n) => n.id === ref.id)
      if (lives) res.public++
      if (!ref.read) {
        assert.ok(!rereadPage(w2, ref.id))
        assert.ok(act(w2, { type: 'readPage', item: ref.id }).ok)
      }
      const read = rereadPage(w2, ref.id)
      assert.equal(read.excerpt, page.excerpt)
      assert.equal(read.clip.target, p.id)
      assert.equal(read.clip.lines.join(''), page.excerpt)
      assert.ok(!act(w2, { type: 'readPage', item: ref.id }).ok)
      res.present++
    }
  }
  assert.deepEqual(w2.people, w.people)
  assert.deepEqual(w2.notices, w.notices)
  return res
}

for (const count of [2, 8])
  for (const same of [false, true]) {
    const total = {}
    for (let seed = 1; seed <= 16; seed++) {
      const session = start(seed, count, same)
      for (const d of [30, 183, 365]) {
        session.days(d)
        const stats = inspect(session)
        const t = (total[d] ??= { letters: 0, present: 0, public: 0 })
        for (const k of Object.keys(t)) t[k] += stats[k]
      }
      if (seed === 1) await session.check()
    }
    console.log(count, same ? 'same' : 'auto', JSON.stringify(total))
  }

// More than two letters per address. Keep a middle line while its original
// page rotates away. None of this pins a new document in the public book.
const session = start(1, 8)
const { w, days, hello, must, received } = session
let chosen
for (let day = 30; day <= 360; day += 30) {
  days(day)
  if (!chosen) {
    const pair = myPages(w).find((b) => b.letters.length === 2)
    if (pair) {
      const leaf = pair.letters[1]
      must('travel', { island: leaf.island })
      must('readPage', { item: leaf.id })
      must('copyLine', { target: leaf.target, page: leaf.id, line: 0, replace: 0 })
      chosen = savedLine(w, leaf.target)
      assert.equal(chosen.text, rereadPage(w, leaf.id).clip.lines[0])
      must('travel', { island: w.me.home })
    }
  }
  for (const p of w.people) hello(p.id)
}
days(365)
assert.ok(chosen)
const result = inspect(session)
assert.ok(received.size > result.present)
assert.deepEqual(savedLine(w, chosen.target), chosen)
assert.ok(!references(w, chosen.target).some((ref) => ref.id === chosen.page))
assert.ok(!w.notices.some((n) => n.id === chosen.page))
assert.ok(visibleEvents(w).every((e) => !e.sealedBreak))
await session.check()
console.log('monthly', JSON.stringify({ ...result, selected: 1 }))

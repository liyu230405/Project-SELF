import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DAY, sceneAt } from '../next/events.js'
import { GLIMPSE, TALK, hasRule } from '../next/editions.js'
import { blank, sample } from '../next/origin.js'
import { advance } from '../next/world.js'
import { collection } from '../next/threads.js'
import { programme } from '../next/cinema.js'
import { catalogue, catalogueOrder, opening, cover, ownScene, tablePeer } from '../next/glimpse.js'
import {
  baseWorld,
  continueRecord,
  intervene,
  markFrame,
  noteScreening,
  pack,
  parseRecord,
  restore,
  startRecord,
} from '../next/vault.js'

const epoch = Date.UTC(2026, 11, 30)
const time = (w) => epoch + 60000 * w.min
function depart(count = 8, seed = 10, props = {}) {
  const d = { ...blank(epoch), name: '禾雨', date: '2024-06-01', count, startMinute: 120, ...props }
  const r = startRecord(d, epoch, seed)
  return { r, w: baseWorld(r) }
}

test('开场八个人还在睡。亲眼看到起点和熄灯才留下旁观记录，没人被叫醒，原画、选择与地址都保留原样', async () => {
  const { w, r } = depart()
  const before = structuredClone(w)
  const order = catalogueOrder(10, 8)
  assert.deepEqual(order, [7, 4, 0, 5, 2, 3, 6, 1])
  assert.ok(w.people.every((p) => p.sleeping))
  const card = cover(w, true)
  assert.match(card, /02:00/)
  for (const p of w.people) assert.ok(!card.includes(p.name) && !card.includes(p.island))
  for (const [i, id] of order.entries()) {
    const list = catalogue(w, r)
    assert.deepEqual(list, { watched: order.slice(0, i), known: [], priorPins: [], next: id })
    const { shots } = opening(w, id)
    assert.deepEqual(
      shots.map((x) => x.kind),
      ['opportunity', 'rest'],
    )
    assert.equal(shots[1].verb, '熄了灯')
    for (const shot of shots) {
      assert.ok(ownScene(shot, id))
      assert.equal(shot.at, 0)
      assert.equal(shot.island, w.people[id].island)
      assert.equal(shot.place, '住处')
      assert.equal(tablePeer(shot, id), null)
      assert.equal(shot.detail, sceneAt(w, shot.id, 'all').detail)
      assert.ok(!('cause' in shot))
    }
    assert.deepEqual(catalogue(w, r), list)
    assert.equal(noteScreening(r, id), true)
    assert.equal(noteScreening(r, id), false)
    list.watched.length = 0
    assert.deepEqual(r.glimpses, order.slice(0, i + 1))
  }
  assert.equal(catalogue(w, r).next, null)
  assert.deepEqual(r.log, [])
  assert.deepEqual(w, before)
  const copied = parseRecord(pack(r, w, epoch), epoch)
  const next = await restore(copied, epoch + 8 * 3600000)
  advance(w, 480)
  assert.deepEqual(next, w)
  assert.deepEqual(catalogue(next, copied).watched, order)
  assert.deepEqual(next.me.known, [])
})

test('有本人的通信地址、旧书签和看过单独一幕是三件事。先记下最后一位的地址不重排开场', async () => {
  const { w, r } = depart(3)
  const order = catalogueOrder(r.seed, w.people.length)
  const [a, b, c] = order
  for (const action of [{ type: 'travel', place: '码头', island: w.people[c].island }, { type: 'seek' }])
    assert.ok(intervene(r, w, action).ok)
  assert.deepEqual(catalogue(w, r), { watched: [], priorPins: [], known: [c], next: a })
  const pin = opening(w, a).shots[1]
  markFrame(r, a, pin.id, w)
  const source = JSON.stringify({ ...r, rules: TALK })
  const later = epoch + 90 * DAY * 60000
  const { record, world: copy } = await continueRecord(source, later)
  assert.notEqual(r.id, record.id)
  assert.deepEqual(catalogue(copy, record), { watched: [], priorPins: [a], known: [c], next: b })
  assert.deepEqual(programme(copy, a, pin.id).bookmarked, pin)
  const choices = structuredClone(record.log)
  assert.ok(noteScreening(record, b))
  assert.deepEqual(catalogue(copy, record), { watched: [b], priorPins: [a], known: [c], next: c })
  assert.ok(noteScreening(record, a))
  assert.deepEqual(catalogue(copy, record), { watched: [b, a], priorPins: [], known: [c], next: c })
  assert.deepEqual(record.markers, r.markers)
  assert.deepEqual(record.log, choices)
  assert.deepEqual(copy.me.known, [c])
  assert.deepEqual(await restore(parseRecord(pack(record, copy, later), later), later), copy)
  assert.equal(source, JSON.stringify({ ...r, rules: TALK }))
})

test('同一位作者，两条同名的船。只看第一件的开头、搁置和后来，不能把先开放的新船算进来', () => {
  const draft = {
    ...blank(epoch),
    custom: true,
    startMinute: 480,
    interests: ['木工'],
    answers: { receiver: 1, practice: 0 },
  }
  for (const b of draft.branches) b.opportunity = draft.branches[0].opportunity
  const { w } = depart(2, 1, { ...draft, date: '2024-06-01', name: '岬灯', count: 2 })
  const [first] = opening(w, 0).shots
  for (const day of [14, 21, 90]) {
    advance(w, day * DAY - w.min)
    const works = collection(w, 0)
    const one = works.find((t) => t.serial === 1),
      two = works.find((t) => t.serial === 2)
    assert.equal(one.title, two.title)
    assert.ok(two.firstOpened)
    const { shots, title } = opening(w, 0)
    assert.match(title, /选段/)
    assert.equal(shots[0].id, first.id)
    assert.ok(shots.length <= 5)
    for (const s of shots) {
      assert.ok(one.steps.some((x) => x.id === s.id))
      assert.ok(!two.steps.some((x) => x.id === s.id))
    }
    if (day === 14) {
      assert.ok(!shots.some((s) => s.stage === 'finish' || s.stage === 'open'))
      assert.equal(shots.at(-1).stage, 'pause')
    } else assert.ok(shots.some((s) => s.stage === 'finish' && s.at === 25952))
  }
})

test('同桌两人的合影可以指向彼此，不能凭旁白或别人的书签记为单人史', () => {
  const { w } = depart(3, 4201781, { ...sample(), date: '2026-12-30', overrides: { social: 55 } })
  advance(w, 30 * DAY)
  const talk = programme(w, 1).conversations.find((s) => s.peer === 2)
  assert.ok(talk)
  for (const s of talk.steps) {
    assert.equal(tablePeer(s, 1), 2)
    assert.equal(tablePeer(s, 2), 1)
    assert.equal(tablePeer(s, 0), null)
    assert.equal(tablePeer(s, -1), null)
    assert.equal(ownScene(s, 1), false)
    assert.equal(ownScene(s, 2), false)
    assert.equal(tablePeer({ ...s, tableMoment: null }, 1), null)
    for (const people of [[1], [1, 1], [-1, 1], [0, 2], [1, 2, 0]])
      assert.equal(tablePeer({ ...s, shot: { ...s.shot, people } }, 1), null)
  }
  assert.equal(tablePeer(null, null), null)
  assert.deepEqual(w.me.known, [])
})

test('旁观记录只接受当时人数内的不重复整数。旧规则没有观影史，不能偷偷塞入', async () => {
  const { r, w } = depart(2)
  for (const id of [-1, -0, 2, '1', null, NaN, Infinity, 0.01, {}, [1]])
    assert.throws(() => noteScreening(r, id))
  assert.ok(!('glimpses' in r))
  for (const glimpses of [
    [0, 0],
    [0, 1, 0],
    [-1],
    ['1'],
    [2],
    [1.2],
    [null],
    [{}],
    [[0]],
    1,
    null,
    false,
    { 0: 1, length: 1 },
  ]) {
    assert.throws(() => parseRecord(JSON.stringify({ ...r, glimpses }), epoch), /旁观记录/)
  }
  assert.throws(
    () =>
      parseRecord(
        JSON.stringify({ ...r, glimpses: [0] }).replace('"glimpses":[0]', '"glimpses":[-0]'),
        epoch,
      ),
    /旁观记录/,
  )
  for (const invalid of [Array(1), Object.assign([1], { fake: 0 })])
    assert.throws(() => pack({ ...r, glimpses: invalid }, w, epoch), /旁观记录/)
  assert.ok(!hasRule(TALK, GLIMPSE))
  assert.ok(hasRule(GLIMPSE, TALK))
  assert.ok(!hasRule(GLIMPSE, 'unknown'))
  await assert.rejects(
    () => continueRecord(JSON.stringify({ ...r, rules: TALK, glimpses: [1] }), epoch),
    /旁观记录/,
  )
  assert.deepEqual(w.me.known, [])
})

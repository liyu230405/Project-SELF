import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DAY, midnight, record, remember, sceneAt, visibleEvents } from '../next/events.js'
import { blank } from '../next/origin.js'
import { pinPrint, takePrint } from '../next/postcards.js'
import { reels } from '../next/scenes.js'
import {
  availableToMeet, finishTableTalks, recallTableTalk, seatAtTable, tryTableTalk,
} from '../next/table-talk.js'
import { baseWorld, pack, parseRecord, restore, startRecord } from '../next/vault.js'
import { openDay, stepOuting } from '../next/visits.js'
import { act, advance, createWorld } from '../next/world.js'

const copy = value => JSON.parse(JSON.stringify(value))
const starts = ['小枝', '初七', '余白'].map((name, i) => ({ name, island: '岛' + i }))
const ink = [{ color: 3, points: [[96, 150], [208, 69], [386, 146]] }]

// Isolate the decision to go: two fictional visitors have independently picked
// the same open day. Actual pier stops, opening hours and return trips still run.
function arrive(seed, topic = 'reading', day = 0) {
  const w = createWorld({
    date: '2024-06-01', startMinute: 480, name: '三月', island: '主岛', ink,
    interests: topic === 'reading' ? ['阅读'] : ['木工'],
    habits: { [topic]: { base: 85 } },
  }, starts, seed)
  const fair = openDay(w, day)
  if (fair.island !== w.me.home) return null
  const shown = pinPrint(w, w.me, '在风里')
  const [p, q] = w.people
  const source = record(w, p.id, 'activity', '独自歇脚', '有一句话想找人聊。')
  p.tableQuestion = { topic, source: source.id, at: source.at }
  for (const a of [p, q]) {
    a.sleeping = false
    a.routine = {
      day, bed: midnight(w, day) + 1320, meals: [],
      outing: { at: fair.start, island: fair.island, place: fair.place, end: fair.end },
    }
  }
  const stop = a => {
    const trip = a.routine.outing
    const duration = stepOuting(w, a, {
      weatherAt: () => '晴朗',
      onPier(world, visitor) {
        assert.ok(takePrint(world, visitor, shown.id))
        visitor.activity = '翻看明信片'
      },
    })
    seatAtTable(w, a, trip, duration)
    a.nextAt = w.min + duration
  }
  w.min = fair.start
  for (const a of [p, q]) {
    stop(a)
    assert.equal(a.place, '码头')
    assert.equal(a.routine.table, undefined)
    assert.equal(tryTableTalk(w, a), false)
  }
  const visitors = [p, q].sort((a, b) => a.nextAt - b.nextAt)
  for (const a of visitors) {
    w.min = a.nextAt
    stop(a)
    assert.equal(a.place, fair.place)
    assert.equal(a.routine.table.until, a.nextAt)
  }
  return { w, p, q, arrival: visitors[1] }
}

function example(yes, topic) {
  for (let seed = 1; seed <= 256; seed++) {
    const sample = arrive(seed, topic)
    if (!sample) continue
    const { w, arrival } = sample
    const testWorld = structuredClone(w)
    if (tryTableTalk(testWorld, testWorld.people[arrival.id]) && !!testWorld.tableTalks?.length === yes) return sample
  }
  assert.fail('缺少可复现的开放日情境')
}

function affect(w, p, id, e, delta) {
  const b = p.relationships[id] ??= { meetings: 0, trust: 30 }
  b.trust += delta
  b.last = w.min
  remember(p, e)
  return b
}

function complete(w) {
  const offers = []
  finishTableTalks(w, affect, (world, host, guest, e) => offers.push([host.id, guest.id, e.id]))
  return offers
}

test('先到码头再到会场，两人同意且完整聊十分钟才形成记忆。重放保留明信片、返程和旁观边界', () => {
  const { w, p, q, arrival } = example(true)
  const before = copy(w.people.map(a => [a.card, a.routine.outing, a.nextAt]))
  const activities = [p.activity, q.activity]
  assert.ok(tryTableTalk(w, arrival))
  const start = w.events[0]
  assert.equal(start.verb, '拉过一把椅子')
  assert.equal(sceneAt(w, start.id, q.id).cause, null)
  assert.equal(availableToMeet(w, p, w.people[2]), false)
  assert.equal(availableToMeet(w, w.people[2], q), false)
  assert.equal(p.talkingUntil, w.min + 10)
  assert.equal(q.talkingUntil, p.talkingUntil)
  assert.equal(w.tableTalks.length, 1)
  w.min += 9
  assert.deepEqual(complete(w), [])
  assert.deepEqual([p.relationships, q.relationships], [{}, {}])
  const restored = copy(w)
  for (const state of [w, restored]) {
    state.min++
    assert.deepEqual(complete(state), [[q.id, p.id, start.id + 1]])
    assert.deepEqual(complete(state), [])
  }
  assert.deepEqual(w, restored)
  assert.deepEqual(w.people.map(a => [a.card, a.routine.outing, a.nextAt]), before)
  const e = w.events[0]
  assert.equal(e.tableMoment, 'talk')
  assert.equal(e.recalledId, undefined)
  assert.equal(e.at - start.at, 10)
  assert.equal(e.cause, start.id)
  assert.equal(e.visibility, 'shared')
  assert.equal(sceneAt(w, e.id), null)
  assert.equal(sceneAt(w, e.id, 2), null)
  assert.deepEqual([p.activity, q.activity], activities)
  for (const [a, b] of [[p, q], [q, p]]) {
    assert.equal(a.talkingUntil, undefined)
    assert.equal(a.relationships[b.id].meetings, 1)
    assert.equal(a.relationships[b.id].lastTalk.id, e.id)
    assert.equal(a.memory[0].note, e.detail)
    assert.deepEqual(a.lessons, [])
    assert.equal(a.card.prints.length, 1)
    assert.ok(reels(w, a.id).some(s => s.id === e.id))
  }
  assert.deepEqual(w.me.known, [])
  assert.ok(visibleEvents(w).every(e => e.actor === -1))
})

test('婉拒只约束这一对本次接触。没有强行配对，没有反复询问，也不替空座记拒绝', () => {
  const { w, p, q, arrival } = example(false)
  assert.ok(tryTableTalk(w, arrival))
  assert.equal(w.events[0].verb, '这回先不了')
  assert.equal(availableToMeet(w, p, q), false)
  assert.equal(availableToMeet(w, q, p), false)
  assert.equal(availableToMeet(w, p, w.people[2]), true)
  const before = copy(w)
  assert.equal(tryTableTalk(w, q), false)
  assert.equal(tryTableTalk(w, p), false)
  assert.deepEqual(w, before)
  assert.deepEqual([p.relationships, q.relationships, p.lessons, q.lessons], [{}, {}, [], []])
  w.min = p.routine.table.until
  assert.ok(availableToMeet(w, p, q))
})

test('不同地点、约定、饭点、返程、画画和一次刚发生的交谈都能让机会错过', () => {
  const sample = example(true)
  for (const change of [
    (w, p, q) => { q.location = q.island },
    (w, p, q) => { q.place = '码头' },
    (w, p, q) => { q.away = { x: 1, z: 2 } },
    (w, p) => { p.sleeping = true },
    (w, p) => { p.promise = { at: w.min + 9 } },
    (w, p) => { p.routine.meals = [w.min + 6] },
    (w, p, q) => { q.routine.outing.at = w.min + 4 },
    (w, p, q) => { q.activity = '在明信片上画画' },
    (w, p, q) => { p.relationships[q.id] = { last: w.min - 6 } },
    (w, p, q) => { w.me.appointments = [{ target: q.id, at: w.min + 5, status: 'agreed' }] },
  ]) {
    const w = copy(sample.w)
    change(w, w.people[0], w.people[1])
    const before = copy(w)
    assert.equal(tryTableTalk(w, w.people[sample.arrival.id]), false, String(change))
    assert.deepEqual(w, before)
  }
})

test('提前离开时不补记完整交谈，也不覆盖插入的约会', () => {
  const { w, p, q, arrival } = example(true)
  tryTableTalk(w, arrival)
  q.place = '码头'
  q.activity = '和三月见面'
  w.min += 10
  assert.deepEqual(complete(w), [])
  assert.equal(q.activity, '和三月见面')
  assert.ok(!p.talkingUntil && !q.talkingUntil && !w.tableTalks.length)
  assert.equal(w.events[0].verb, '拉过一把椅子')
  assert.deepEqual([p.relationships, q.relationships], [{}, {}])
})

test('旧问题会过期，不爱读书也能提出收工后的问题。答案只属于当时的两个人', () => {
  const { w, p, q, arrival } = example(true, 'unwind')
  let stale
  for (let seed = 1; seed <= 64 && !stale; seed++) stale = arrive(seed, 'unwind', 4)
  assert.ok(stale)
  assert.equal(stale.p.tableQuestion, undefined)
  assert.equal(stale.p.routine.table.offer, undefined)
  assert.equal(tryTableTalk(stale.w, stale.arrival), false)
  tryTableTalk(w, arrival)
  w.min += 10
  complete(w)
  const original = w.events[0]
  assert.equal(p.relationships[q.id].lastTalk.topic, 'unwind')
  assert.notStrictEqual(p.relationships[q.id].lastTalk, q.relationships[p.id].lastTalk)
  const line = '又聊了几句。'
  function meet(a, b) {
    const e = record(w, a.id, 'social', '遇到老朋友', line, { target: b.id, with: [b.id] })
    recallTableTalk(w, a, b, e)
    return e
  }
  assert.equal(meet(p, q).detail, line)
  w.min += DAY
  const r = w.people[2]
  r.location = p.location
  r.place = p.place
  assert.equal(meet(p, r).detail, line)
  const remote = record(w, p.id, 'social', '遇到老朋友', line, { target: q.id, with: [q.id], remote: true })
  recallTableTalk(w, p, q, remote)
  assert.equal(remote.detail, line)
  assert.equal(remote.recalledId, undefined)
  const again = meet(q, p)
  assert.equal(again.cause, original.id)
  assert.equal(again.tableMoment, 'recall')
  assert.equal(again.recalledId, original.id)
  assert.notEqual(again.detail, line)
  assert.equal(meet(p, q).detail, line)
  assert.equal(sceneAt(w, again.id, r.id), null)
  assert.equal(sceneAt(w, again.id, -1), null)
})

test('真实三人日程，交谈中途存档。下一场既是新问题也是上次的续答，旁观不会让本人认识他们', async () => {
  const epoch = Date.UTC(2025, 2, 1, 8, 20)
  const draft = {
    ...blank(epoch), name: '雨桥', date: '2024-06-01', startMinute: 480, count: 3,
    interests: ['阅读'], answers: { reading: 4, unwind: 4 },
    overrides: { social: 85 },
  }
  const r = startRecord(draft, epoch, 65)
  const w = baseWorld(r)
  advance(w, 1849)
  const [chat] = w.tableTalks
  assert.equal(chat.at, w.min + 5)
  const now = epoch + w.min * 60000
  const saved = pack(r, w, now)
  const visitor = copy(w)
  const { island, place } = openDay(visitor)
  assert.ok(act(visitor, { type: 'travel', island, place }).ok)
  assert.equal(act(visitor, { type: 'greet', target: chat.asker }).ok, false)
  advance(visitor, 5)
  assert.ok(act(visitor, { type: 'greet', target: chat.asker }).ok)
  advance(w, DAY * 7 - w.min)
  assert.deepEqual(await restore(parseRecord(saved, now), epoch + DAY * 7 * 60000), w)
  const talks = w.events.filter(e => e.tableMoment === 'talk')
  const middle = talks.find(e => e.cause === chat.source)
  const first = talks.find(e => e.id === middle.recalledId)
  const last = w.events.find(e => e.recalledId === middle.id)
  assert.ok(first.at < middle.at && middle.at < last.at)
  assert.equal(last.tableMoment, 'recall')
  assert.deepEqual(new Set(first.participants), new Set(last.participants))
  for (const e of [first, middle, last]) {
    for (const id of e.participants) assert.ok(reels(w, id).some(s => s.id === e.id))
    assert.equal(sceneAt(w, e.id, -1), null)
    assert.equal(sceneAt(w, e.id, 2), null)
  }
  assert.deepEqual(w.me.known, [])
})

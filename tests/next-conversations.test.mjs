import { test } from 'node:test'
import assert from 'node:assert/strict'
import { programme } from '../next/cinema.js'
import { DAY, record, sceneAt, visibleEvents } from '../next/events.js'
import { blank } from '../next/origin.js'
import { poseFor } from '../next/poses.js'
import { baseWorld, startRecord, intervene, pack, parseRecord, restore } from '../next/vault.js'
import { act, advance, createWorld } from '../next/world.js'

const epoch = Date.UTC(2025, 2, 1, 8, 20)
function fiction() {
  const draft = {
    ...blank(epoch),
    name: '雨桥',
    date: '2024-06-01',
    startMinute: 480,
    count: 3,
    interests: ['阅读'],
    answers: { reading: 4, unwind: 4 },
    // Her inclination to talk to a stranger is independent of her two seats.
    overrides: { social: 85 },
  }
  const r = startRecord(draft, epoch, 65)
  return { r, w: baseWorld(r) }
}

test('两个视角都能连看一次真谈话和后来想起它的时刻，旁观和操作两不相扰', () => {
  const { w } = fiction()
  advance(w, 7 * DAY)
  const before = structuredClone(w)
  const page = programme(w, 0)
  const linked = page.conversations.find((c) => c.peer === 1)
  const other = programme(w, 1).conversations.find((c) => c.peer === 0)
  assert.ok(linked.recalled)
  assert.deepEqual(linked.steps, other.steps)
  assert.equal(linked.steps.length, 3)
  const [first, next, last] = linked.steps
  assert.equal(last.recalledId, next.id)
  assert.equal(next.recalledId, first.id)
  assert.ok(!programme(w, 2).shots.some((s) => linked.steps.some((x) => s.id === x.id)))
  assert.equal(poseFor('在长桌聊十分钟'), 'talk')
  assert.equal(poseFor('摆出一张小纸条'), 'write')
  assert.equal(poseFor('这回先不了'), 'wave')
  assert.equal(
    page.shots.some((s) => s.verb === '拉过一把椅子'),
    true,
  )
  next.shot.people.pop()
  assert.deepEqual(w, before)
})

test('对话跨出近期留存区后，保住初见、首次提起的前因后果和最近的两次，过期引用不泄露', () => {
  const { w } = fiction()
  const talks = []
  for (let i = 0; i < 50; ++i) {
    const actor = i % 2
    const e = record(w, actor, 'social', '长桌聊了十分钟', '谈话' + i, { with: [1 - actor] })
    e.tableMoment = 'talk'
    if (i >= 3) e.recalledId = talks[i - 1].id
    talks.push(e)
  }
  for (let i = 0; i < 1500; ++i) record(w, 2, 'activity', '散步', '')
  assert.equal(w.conversationArchive.length, 1)
  const retained = w.conversationArchive[0]
  assert.equal(retained.length, 6)
  for (const i of [0, 2, 3, 48, 49]) assert.ok(retained.includes(talks[i]))
  assert.equal(sceneAt(w, talks[3].id, 1).recalledId, talks[2].id)
  assert.equal(sceneAt(w, talks[3].id, 2), null)
  assert.equal(sceneAt(w, talks[3].id), null)
  assert.equal(sceneAt(w, talks[47].id, 1).recalledId, undefined)
  assert.equal(visibleEvents(w, 'all').filter((e) => e.tableMoment).length, 6)
  const list = programme(w, 0).conversations[0].steps
  assert.deepEqual(
    list.map((s) => s.id),
    [0, 2, 3, 48, 49].map((i) => talks[i].id),
  )
})

test('十分钟长谈中不打断两人读信或答复邀约，等待到场后再恢复相同世界', async () => {
  const { w, r } = fiction()
  advance(w, 1849)
  const { asker: target, at } = w.tableTalks[0]
  const visitor = w.people[target]
  const perform = (action) => {
    const result = intervene(r, w, action)
    assert.ok(result.ok, result.message)
    return result
  }
  perform({ type: 'travel', island: visitor.island, place: '码头' })
  perform({ type: 'seek' })
  perform({ type: 'travel', island: visitor.location, place: visitor.place })
  perform({ type: 'write', text: '早安。', target })
  assert.equal(perform({ type: 'invite', at: at + 200, target }).outcome, 'sent')
  assert.ok(visitor.mail)
  assert.ok(visitor.invitation)
  const now = epoch + w.min * 60000
  const saved = pack(r, w, now)
  advance(w, at - w.min - 1)
  assert.ok(visitor.mail && visitor.invitation)
  advance(w, 1)
  assert.ok(!visitor.mail && !visitor.invitation)
  assert.deepEqual(await restore(parseRecord(saved, now), epoch + at * 60000), w)
})

function letterWorld() {
  const memories = [{ date: '2012-03-08', title: '红摇椅', meaning: '抽屉里的纸条' }]
  const w = createWorld(
    {
      date: '2024-06-01',
      startMinute: 600,
      name: '雨桥',
      island: '起点',
      memories,
      traits: { social: 90, autonomy: 20 },
    },
    [
      { name: '小知', island: '甲' },
      { name: '阿澜', island: '乙' },
    ],
    42,
  )
  assert.ok(act(w, { type: 'travel', island: '甲' }).ok)
  assert.ok(act(w, { type: 'seek' }).ok)
  return w
}

test('见面时会续上信里主动提过的共同回忆，只谈一次，旁观画面和旁人没有信的内容', () => {
  const w = letterWorld()
  assert.ok(act(w, { type: 'write', target: 0, text: '那把椅子在窗边，你还记得吗？', intent: 'memory' }).ok)
  const reply = w.events[0]
  assert.match(reply.detail, /红摇椅/)
  const hello = act(w, { type: 'greet', target: 0 })
  assert.match(hello.message, /红摇椅/)
  assert.doesNotMatch(hello.message, /纸条|卡片/)
  const e = w.events[0]
  assert.equal(e.cause, reply.id)
  assert.equal(sceneAt(w, e.id, 1), null)
  assert.doesNotMatch(JSON.stringify(programme(w, 0)), /红摇椅|窗边|纸条/)
  advance(w, 5)
  const friend = w.people[0]
  assert.ok(act(w, { type: 'travel', island: friend.location, place: friend.place }).ok)
  const repeat = act(w, { type: 'greet', target: 0 })
  assert.ok(repeat.ok)
  assert.doesNotMatch(repeat.message, /红摇椅|卡片/)
})

test('只有通信地址或不愿联系，不会在碰面时声称已回过信', () => {
  for (const send of [true, false]) {
    const w = letterWorld()
    if (send) act(w, { type: 'write', target: 0, text: '希望暂时不要回信。', intent: 'quiet' })
    const hello = act(w, { type: 'greet', target: 0 })
    assert.ok(hello.ok)
    assert.doesNotMatch(hello.message, /回信|红摇椅|卡片/)
    assert.equal(w.events[0].cause, null)
  }
})

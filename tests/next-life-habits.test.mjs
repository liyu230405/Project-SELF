import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DAY, record, roll } from '../next/events.js'
import { habitScore, habitSummary } from '../next/habits.js'
import { observeBreak, planDay, takeBreak, workOnProject } from '../next/life.js'
import { blank, seal } from '../next/origin.js'
import { pack, parseRecord, restore, startRecord } from '../next/vault.js'
import { advance, createWorld, sceneAt } from '../next/world.js'

const draft = (answers = {}, extra = {}) => ({
  ...blank(), name: '雨桥', date: '2024-06-01', startMinute: 480, count: 3,
  interests: ['阅读'], answers, ...extra,
})

function run(seed, answers, extra) {
  const { checkpoint, starts } = seal(draft(answers, extra), seed)
  return createWorld(checkpoint, starts, seed)
}

// Hold the same opportunity and chance draw on either side of a comparison.
function near(channel, lo, hi, filter = () => true, at = 0) {
  for (let seed = 0; seed < 1024; seed++) {
    const chance = roll({ seed }, 0, channel, at)
    if (chance >= lo && chance < hi && filter(seed)) return seed
  }
  assert.fail('没有找到接近选择边界的试验场景')
}

function leisure(seed, answers = {}, theme = '阅读') {
  const w = run(seed, answers, { startMinute: 600, interests: [theme], overrides: { novelty: 0 } })
  const [p] = w.people
  p.routine.chores = true
  return w
}

test('三天配对对照只看行动。社交分数和岛况相同，忙完与读完的不同选择仍然可辨', () => {
  const tally = [{}, {}]
  const verbs = ['独自歇一会儿', '坐到长桌边', '独自重读几页', '找人聊聊这本书']
  let changed = 0
  for (let seed = 1; seed <= 32; seed++) {
    const pair = [4, 0].map(n => run(seed, { unwind: n, reading: n }))
    const [a, b] = pair
    assert.deepEqual(a.checkpoint.traits, b.checkpoint.traits)
    assert.equal(a.checkpoint.traits.social, 50)
    assert.deepEqual(a.people.map(p => p.opportunity), b.people.map(p => p.opportunity))
    // Remove only the contextual answers. A difference in the control would
    // expose a confound such as a changed starting opportunity or seed.
    const controls = pair.map(w => {
      const cp = structuredClone(w.checkpoint)
      delete cp.habits
      const starts = w.people.map(({ name, island, opportunity }) => ({ name, island, opportunity }))
      const control = createWorld(cp, starts, seed)
      advance(control, 3 * DAY)
      return control.events
    })
    assert.deepEqual(controls[0], controls[1])
    const outcomes = pair.map((w, i) => {
      advance(w, 3 * DAY)
      for (const p of w.people) {
        for (const entry of p.lessons) {
          const scene = sceneAt(w, entry.eventId, p.id)
          assert.ok(scene?.shot.people.includes(p.id))
          assert.equal(scene.at, entry.at)
        }
      }
      const actions = w.events.filter(e => verbs.includes(e.verb)).map(e => e.verb)
      for (const action of actions) tally[i][action] = (tally[i][action] ?? 0) + 1
      return actions.join(',')
    })
    if (outcomes[0] !== outcomes[1]) changed++
  }
  // Require a consistent signal in both directions, not perfect prediction.
  assert.ok(changed >= 28)
  for (const [i, verb] of verbs.entries()) {
    const expected = i === 0 || i === 3 ? 0 : 1
    assert.ok(tally[1 - expected][verb] > 0)
    assert.ok(tally[expected][verb] > 2 * tally[1 - expected][verb])
  }
})

test('忙完有余力才选择如何歇脚。独处实际恢复或心烦才记结果，困得睡着没有偏好证据', () => {
  const seed = near(356, 0.42, 0.58)
  for (const [energy, obstacle, outcome] of [[28, '', null], [78, '', null], [48, '', 'helped'], [48, '缺一根弦', 'cost']]) {
    const w = leisure(seed, { unwind: 4 })
    const [p] = w.people
    p.routine.work = 2
    p.project.obstacle = obstacle
    p.energy = energy
    takeBreak(w, p)
    assert.equal(p.activity, energy < 29 ? '小睡一会儿' : '独自歇一会儿')
    assert.equal(p.place, '住处')
    if (!outcome) assert.deepEqual(p.lessons, [])
    else {
      assert.equal(p.lessons[0].outcome, outcome)
      assert.equal(p.lessons[0].eventId, w.events[0].id)
      assert.equal(Math.sign(p.lessons[0].delta), obstacle ? 1 : -1)
      if (outcome === 'helped') assert.ok(p.energy > energy + 1)
    }
  }
})

test('想小聚只改变自己的地点。没人出现、通信、错过、换地点及非交谈都不增加或扣减经验', () => {
  const w = leisure(near(356, 0.42, 0.58), { unwind: 0 })
  const [p, q] = w.people
  p.routine.work = 3
  takeBreak(w, p)
  assert.equal(p.place, '面包店')
  assert.deepEqual(w.events[0].participants, [p.id])
  assert.deepEqual(p.lessons, [])
  const remote = record(w, p.id, 'social', '碰见另一个自己', '远程', { with: [q.id], remote: true })
  q.location = p.location
  q.place = p.place
  const e = record(w, q.id, 'social', '碰见另一个自己', '聊了一阵。', { with: [p.id] })
  const before = structuredClone(p)
  for (const miss of [null, remote, { ...e, at: e.at + 76 }, { ...e, verb: '交换心意' },
    { ...e, place: '码头' }, { ...e, island: q.island }, { ...e, kind: 'letter' }]) {
    assert.equal(observeBreak(p, miss), null)
    assert.deepEqual(p, before)
  }
  assert.equal(observeBreak(p, e).id, 'unwind')
  assert.equal(observeBreak(q, e), null)
  assert.equal(observeBreak(p, e), null)
  assert.equal(p.lessons.length, 1)
  assert.deepEqual(q.lessons, [])
  assert.match(e.detail, /疲惫/)
})

test('只有真正聊到书的人改变了下一次边界选择，事件可核对，另一位和起点都不变', () => {
  const w = leisure(near(357, 0.2, 0.45))
  const [p, q] = w.people
  const cp = structuredClone(w.checkpoint)
  takeBreak(w, p)
  assert.equal(p.activity, '找人聊聊这本书')
  const intent = w.events[0].id
  const alone = structuredClone(w)
  q.location = p.location
  q.place = p.place
  const e = record(w, p.id, 'social', '碰见另一个自己', '在阅览室认出了彼此。', { with: [q.id] })
  observeBreak(p, e)
  observeBreak(q, e)
  const learned = habitSummary(p, 'reading')
  assert.equal(learned.score, 58)
  assert.equal(learned.history[0].eventId, e.id)
  assert.equal(sceneAt(w, e.id, p.id).cause, intent)
  assert.match(sceneAt(w, e.id, p.id).detail, /书里的结尾/)
  assert.equal(sceneAt(w, e.id, -1), null)
  assert.equal(habitScore(p, 'unwind'), 50)
  assert.equal(habitScore(q, 'reading'), 50)
  assert.deepEqual(w.checkpoint, cp)
  // Same free hour on the following day, same draw; only one met a reader.
  let at = DAY
  while (at < DAY + 500 && (roll(w, 0, 357, at) < 0.5 || roll(w, 0, 357, at) >= 0.57)) at++
  assert.ok(at < DAY + 500)
  for (const state of [w, alone]) {
    const self = state.people[0]
    state.min = at
    self.routine = planDay(state, self)
    self.routine.chores = true
    takeBreak(state, self)
  }
  assert.equal(w.people[0].activity, '找人聊聊这本书')
  assert.equal(alone.people[0].activity, '独自重读几页')
})

test('日常模拟中，图书馆的真实交谈进入两人的记忆。另一位没来时，等待的人不作推断', () => {
  const seed = near(357, 0, 0.45, seed => roll({ seed }, 0, 523, 1) > 0.7 && roll({ seed }, 0, 501, 1) < 0.4, 1)
  const w = leisure(seed)
  const [p, q, r] = w.people
  p.nextAt = 1
  p.routine.meals = []
  p.routine.outing = null
  q.nextAt = r.nextAt = 10
  const absent = structuredClone(w)
  q.location = p.location
  q.place = '图书馆'
  advance(absent, 1)
  advance(w, 1)
  assert.equal(absent.people[0].place, '图书馆')
  assert.deepEqual(absent.people[0].lessons, [])
  const e = w.events.find(e => e.kind === 'social')
  assert.ok(e)
  assert.match(e.detail, /书里的结尾/)
  assert.equal(p.lessons[0].eventId, e.id)
  assert.equal(p.memory.find(m => m.id === e.id).note, e.detail)
  assert.equal(q.memory.find(m => m.id === e.id).note, e.detail)
  assert.deepEqual(q.lessons, [])
})

test('反向题按真实选项画明信片。草稿产生灵感后才影响本人，未寄出的画不进入他人的消息', () => {
  const seed = near(358, 0.4, 0.6, seed => roll({ seed }, 0, 352, 0) < 0.28)
  for (const station of [0, 1]) {
    const w = leisure(seed, { station }, '摄影')
    const [p] = w.people
    takeBreak(w, p)
    const e = w.events[0]
    assert.equal(e.verb, '画明信片草稿')
    assert.match(e.detail, station ? /眼前的灯塔/ : /装上船帆/)
    assert.equal(p.inspiration.source, e.id)
    assert.equal(p.lessons[0].direction, station ? -1 : 1)
    assert.equal(sceneAt(w, e.id, 1), null)
    assert.equal(sceneAt(w, e.id, -1), null)
    assert.deepEqual(w.notices, [])
  }
})

function finish(w) {
  const [p] = w.people
  p.project.target = 1
  p.project.attempted = true
  workOnProject(w, p)
  if (!p.completed) workOnProject(w, p)
  assert.equal(p.project.status, '完成')
  return w.notices.some(n => n.author === p.id)
}

test('好消息是否立即分享看具体情境。整体被手动校准为相同值，答案仍可改变选择', () => {
  const seed = near(320, 0.4, 0.44)
  const options = { overrides: { social: 50 } }
  const quiet = run(seed, { milestone: 0 }, options)
  const open = run(seed, { milestone: 4 }, options)
  assert.equal(quiet.people[0].traits.social, open.people[0].traits.social)
  assert.equal(finish(quiet), false)
  assert.equal(finish(open), true)
  assert.match(quiet.events.find(e => e.verb === '完成作品').detail, /自己悄悄高兴/)
  assert.doesNotMatch(open.events.find(e => e.verb === '完成作品').detail, /自己悄悄高兴/)
  assert.equal(quiet.people[0].lessons.length, 0)
  assert.equal(open.people[0].lessons.length, 0)
})

test('助人排在第三位时加成变小。与排在第一位相比，原有加成没有叠加', () => {
  const seed = near(320, 0.59, 0.63)
  const first = run(seed, {}, { values: ['助人', '亲密', '诚实'] })
  const later = run(seed, {}, { values: ['诚实', '亲密', '助人'] })
  assert.deepEqual(first.people[0].project, later.people[0].project)
  assert.equal(finish(first), true)
  assert.equal(finish(later), false)
})

test('解决难题或真的做成下一件事才获得经验。受人指点时不算独自坚持的功劳', () => {
  const seed = near(321, 0.46, 0.81, seed => roll({ seed }, 0, 314, 0) >= 0.55)
  for (const [receiver, helper] of [[0, null], [1, null], [1, '山月']]) {
    const w = run(seed, { receiver }, { overrides: { persistence: 50 } })
    const [p] = w.people
    Object.assign(p.project, { status: '卡住', setback: true, obstacle: '材料不合适', helper })
    workOnProject(w, p)
    if (helper) {
      assert.equal(p.project.status, '在做')
      assert.deepEqual(p.lessons, [])
      continue
    }
    if (receiver === 1) {
      assert.equal(p.project.status, '搁置')
      assert.deepEqual(p.lessons, [])
      workOnProject(w, p)
      assert.notEqual(p.shelved.id, p.project.id)
      assert.deepEqual(p.lessons, [])
      finish(w)
    }
    const [l] = p.lessons
    assert.equal(l.id, 'receiver')
    assert.equal(l.direction, receiver ? -1 : 1)
    assert.equal(sceneAt(w, l.eventId, 0).verb, receiver ? '完成作品' : '找到办法')
  }
})

test('旧起点没有局部偏好时，普通消遣和公开笔记仍可依整体倾向运作', () => {
  const seed = near(320, 0.38, 0.45)
  const { checkpoint, starts } = seal(draft({}, { startMinute: 600, overrides: { social: 95, novelty: 0 } }), seed)
  const legacy = structuredClone(checkpoint)
  delete legacy.habits
  const w = createWorld(legacy, starts, seed)
  const [p] = w.people
  p.routine.chores = true
  p.routine.work = 2
  takeBreak(w, p)
  assert.equal(w.events[0].verb, '留点空闲')
  assert.equal(habitScore(p, 'milestone'), 95)
  assert.equal(finish(w), true)
  assert.deepEqual(p.lessons, [])
})

test('三天的个人经验和行动可经真实存档重建，跨日分段推进也完全一致', async () => {
  const seed = 19
  const answers = { unwind: 4, reading: 4, milestone: 3, station: 0, receiver: 1 }
  const epoch = Date.UTC(2025, 3, 5)
  const r = startRecord(draft(answers), epoch, seed)
  const single = run(seed, answers)
  advance(single, 3 * DAY)
  assert.ok(single.people.some(p => p.lessons.length))
  const partial = await restore(r, epoch + (DAY + 3) * 60000)
  const at = epoch + partial.min * 60000
  const saved = pack(r, partial, at)
  const restored = await restore(parseRecord(saved, at), epoch + 3 * DAY * 60000)
  assert.deepEqual(restored, single)
  assert.deepEqual(JSON.parse(JSON.stringify(single.people.map(p => p.lessons))), single.people.map(p => p.lessons))
})

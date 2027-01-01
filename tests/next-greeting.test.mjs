import { test } from 'node:test'
import assert from 'node:assert/strict'
import { afterVisit, answers, beach, departed } from '../tools/checkpoint-greeting.mjs'
import { DAY, sceneAt, visibleEvents, who } from '../next/events.js'
import { act } from '../next/world.js'
import { tableTopics } from '../next/conversation.js'
import { selfLook, coatName } from '../next/coats.js'
import { besideMe, inPerson } from '../next/greeting-room.js'
import { greetingWish } from '../next/greeting.js'
import { noteScreening, markFrame, intervene } from '../next/vault.js'
import { opening } from '../next/glimpse.js'

const target = 0
const pier = (s) => s.go('码头', '南栖')
const greet = (s) => s.play('greet', { target })
function reject(s, type, fields = {}) {
  const before = structuredClone([s.r, s.w])
  const result = intervene(s.r, s.w, { type, target, ...fields })
  assert.equal(result.ok, false)
  assert.deepEqual([s.r, s.w], before)
}

test('一个点头认得衣服，双方都没有名址。再见愿意开口才交换署名卡', async () => {
  const s = departed(7)
  const { w, r } = s
  const p = w.people[0]
  const mark = opening(w, target).shots[0]
  noteScreening(r, target, w)
  markFrame(r, target, mark.id, w)
  pier(s)
  const a = greet(s)
  assert.equal(a.outcome, 'nod')
  assert.match(a.message, /海蓝外套.*点了点头/)
  assert.doesNotMatch(a.message, /阿澜|署名卡|南栖|远灯/)
  assert.equal(who(w, 0), null)
  assert.equal(who(w, -1, 0), null)
  assert.deepEqual(w.me.known, [])
  assert.equal(p.relationships[-1], undefined)
  assert.equal(w.me.relationships[0], undefined)
  assert.deepEqual(w.me.passing[0], { since: 0, at: 0 })
  assert.equal(w.me.hello, undefined)
  assert.equal(sceneAt(w, w.seq).detail, a.message)
  assert.equal(sceneAt(w, w.seq, 1), null)
  assert.deepEqual(tableTopics(w, 0), [])
  assert.equal(p.memory[0].note, '有人打招呼，我点了点头。')
  for (const [type, fields] of [
    ['greet', {}],
    ['write', { text: '你好' }],
    ['invite', { place: '海边', at: 120 }],
    ['give', { item: 1 }],
  ])
    reject(s, type, fields)
  const fresh = await s.reload()
  fresh.to(DAY + 120)
  assert.equal(fresh.w.people[0].place, '码头')
  const second = greet(fresh)
  assert.equal(second.outcome, 'accepted')
  assert.match(second.message, /又碰见了阿澜。我们交换了署名卡/)
  assert.doesNotMatch(second.message, /头一回见到/)
  assert.deepEqual(fresh.w.me.known, [0])
  assert.equal(who(fresh.w, -1, 0).name, '远灯')
  assert.equal(who(fresh.w, 0).name, '阿澜')
  assert.equal(fresh.w.me.relationships[0].firstMet, 1560)
  await fresh.reload()
})

test('先抄地址再点头或反过来，过一周只有我有地址。对方没有读过我的信也不能先给我来信', async () => {
  for (const before of [null, true, false]) {
    const s = departed(7)
    pier(s)
    if (before === true) s.play('seek')
    const result = greet(s)
    assert.equal(result.outcome, 'nod')
    assert.equal(result.message.includes('阿澜'), !!before)
    if (before === false) s.play('seek')
    reject(s, 'greet')
    s.to(7 * DAY)
    assert.equal(who(s.w, -1, 0), null)
    assert.equal(s.w.people[0].relationships[-1], undefined)
    assert.equal(!!who(s.w, 0), before !== null)
    assert.deepEqual(s.w.me.appointments, [])
    assert.ok(!visibleEvents(s.w).some((e) => e.actor === 0))
    await s.reload()
  }
})

test('只改海报各自定稿或一起商量，海报习惯不同，不能让一次普通问候从全接变成全拒', () => {
  const seen = new Set()
  for (let seed = 1; seed <= 32; seed++) {
    const joint = departed(seed, { answers: { ...answers, poster: 0 } })
    const solo = departed(seed)
    const p = solo.w.people[0],
      q = joint.w.people[0]
    assert.equal(p.traits.social, q.traits.social)
    assert.notEqual(p.traits.autonomy, q.traits.autonomy)
    assert.notEqual(p.habits.poster.base, q.habits.poster.base)
    if (p.sleeping || q.sleeping) continue
    pier(solo)
    pier(joint)
    const one = greet(solo),
      two = greet(joint)
    assert.deepEqual(one, two)
    seen.add(one.outcome)
  }
  assert.deepEqual(seen, new Set(['accepted', 'declined', 'nod']))
})

test('说过要独处时，礼物、每天的新意愿和反复问候都不能让他提前结束，也不会不断顺延', async () => {
  const s = departed(3)
  pier(s)
  const { w } = s
  const p = w.people[0]
  assert.equal(greet(s).outcome, 'declined')
  const b = p.relationships[-1]
  assert.equal(b.aloneUntil, 15)
  const first = structuredClone(w)
  assert.equal(s.play('give', { target, item: 1 }).outcome, 'declined')
  assert.equal(s.play('invite', { target, at: 5, place: '海边' }).outcome, 'declined')
  assert.equal(b.aloneUntil, 15)
  assert.equal(w.me.bag[0].owner, -1)
  assert.deepEqual(w.me.appointments, [])
  for (const t of [5, 10]) {
    // Isolate a stationary person from the travel routine.
    first.min = t
    const reply = act(first, { type: 'greet', target })
    assert.equal(reply.outcome, 'declined')
    assert.equal(first.people[0].relationships[-1].aloneUntil, 15)
  }
  await s.reload()
})

test('主动找人时可能想说两句。只有他还在那一处的那一段歇息内才算', async () => {
  for (const [seed, at, place] of [
    [1, 12124, '面包店'],
    [3, 5053, '图书馆'],
  ]) {
    const s = departed(seed)
    s.to(at)
    const { w } = s,
      p = w.people[0]
    assert.equal(p.place, place)
    assert.equal(p.routine.company.at, at)
    const loose = { ...p, routine: { ...p.routine, company: null } }
    assert.equal(greetingWish(w, loose), 'nod')
    assert.equal(greetingWish(w, p), 'talk')
    for (const change of [
      { activity: '翻书' },
      { lastDecision: at + 1 },
      { location: '白鹭屿' },
      { place: '工坊' },
      { away: true },
      { nextAt: at },
    ])
      assert.equal(greetingWish(w, { ...p, ...change }), 'nod')
    assert.equal(greetingWish(w, { ...p, energy: 27 }), 'alone')
    assert.equal(greetingWish(w, p, { aloneUntil: at + 15 }), 'alone')
    const state = structuredClone(p.routine.company)
    pier(s)
    s.go(place)
    assert.equal(greet(s).outcome, 'accepted')
    assert.deepEqual(p.routine.company, state)
    assert.deepEqual(tableTopics(w, 0), [])
    await s.reload()
  }
})

test('阿澜主动邀约，谈到船底的弧形，第二天电台遇见。另一次先见面，海边也可以只点头', async () => {
  const a = afterVisit(3),
    b = afterVisit(31)
  assert.equal(a.w.min, 21720)
  assert.equal(a.w.me.place, '电台')
  assert.ok(visibleEvents(a.w).some((e) => e.detail.includes('浅弧形')))
  assert.equal(greet(a).outcome, 'accepted')
  assert.equal(b.w.min, 8760)
  assert.equal(b.w.me.place, '海边')
  const before = structuredClone(b.w.people[0].relationships[-1])
  assert.equal(greet(b).outcome, 'nod')
  assert.deepEqual(b.w.people[0].relationships[-1], before)
  assert.deepEqual(tableTopics(b.w, 0), [])
  for (const s of [a, b]) await s.reload()
})

test('真的见过面能改变一次问候，过期、失约和未发生的约定都不能永远买下答复', () => {
  for (const seed of [15, 32]) {
    const s = afterVisit(seed)
    const w = s.w,
      p = w.people[0],
      b = p.relationships[-1]
    assert.equal(greetingWish(w, p), 'talk')
    for (const edit of [
      { lastMeeting: undefined, trust: 100 },
      { lastMeeting: -1 },
      { lastMeeting: w.min + 1 },
      { lastMeeting: w.min - 7 * DAY },
      { missed: 1 },
    ])
      assert.equal(greetingWish(w, p, { ...b, ...edit }), 'nod')
    assert.equal(greetingWish(w, p, { ...b, trust: 0 }), 'talk')
    assert.equal(greetingWish(w, p, { ...b, aloneUntil: w.min + 1 }), 'alone')
  }
})

test('再点一次不能重抽。手里已有公开地址时，点头不改变独立的礼物判断和信任', async () => {
  const choices = new Set()
  for (let seed = 1; seed <= 64; seed++) {
    const s = departed(seed, { startMinute: 620 })
    if (s.w.people[0].sleeping) continue
    pier(s)
    s.play('seek')
    const w = s.w
    const matched = structuredClone(w)
    if (greet(s).outcome !== 'nod') continue
    reject(s, 'greet')
    const section = w.people[0]
    assert.equal(section.relationships[-1], undefined)
    const action = { type: 'give', target, item: 1 }
    const without = act(matched, action),
      withNod = intervene(s.r, w, action)
    assert.deepEqual(withNod, without)
    choices.add(withNod.outcome)
    assert.equal(section.relationships[-1].trust, matched.people[0].relationships[-1].trust)
    await s.reload()
  }
  assert.deepEqual(choices, new Set(['accepted', 'declined']))
})

test('陌生的两人先交换拾到的东西。只握住一个地址，八小时和一周后也只认识这一个人', async () => {
  const idle = beach(),
    met = beach()
  const e = idle.w.events[0]
  assert.equal(sceneAt(idle.w, e.id), null)
  const [later, first] = idle.w.events.filter((x) => x.fairPage?.place === '海边')
  const { from, ...thing } = later.fairPage.left
  assert.equal(from, 'table')
  assert.deepEqual(thing, first.fairPage.right)
  assert.equal(met.play('greet', { target: 1 }).outcome, 'accepted')
  for (const minute of [480, 7 * DAY]) {
    for (const s of [idle, met]) {
      s.to(minute)
      assert.deepEqual(s.w.me.known, s === idle ? [] : [1])
      assert.equal(who(s.w, 0), null)
      assert.equal(s.r.log.length, s === idle ? 3 : 4)
      await s.reload()
    }
  }
  assert.deepEqual(
    visibleEvents(met.w)
      .filter((e) => e.actor === 1)
      .map((e) => [e.at, e.verb]),
    [
      [6011, '商量见面'],
      [4268, '寄出一封信'],
    ],
  )
  assert.deepEqual(met.w.me.appointments, [])
  assert.equal(met.w.me.relationships[1].firstMet, 394)
})

test('八件外套和实际镜头一致。点头不借来微笑或名字，问候转义文本', () => {
  const { w } = departed(4, { count: 8 })
  const colors = new Set(),
    labels = new Set()
  for (const p of w.people) {
    const look = selfLook(w, p.id)
    labels.add(coatName(p.id))
    colors.add(look.coat)
    const tag = besideMe(p.id, '陌生的自己', '<i>海边</i>', look)
    assert.ok(tag.includes(look.coat) && tag.includes(coatName(p.id)))
    assert.ok(!tag.includes(p.name) && !tag.includes('<i>'))
    const nod = inPerson(look, { outcome: 'nod', message: '<b>转过身去</b>' })
    assert.equal(nod.includes('<b>'), false)
    assert.equal(nod.match(/class="bow-head"/g).length, 2)
    assert.ok(nod.includes('data-gesture="nod"'))
  }
  assert.equal(labels.size, 8)
  assert.equal(colors.size, 8)
})

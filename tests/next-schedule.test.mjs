import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blank } from '../next/origin.js'
import {
  baseWorld,
  intervene,
  pack,
  parseRecord,
  restore,
  startRecord,
  continueRecord,
} from '../next/vault.js'
import { act, advance, who, visibleEvents, sceneAt } from '../next/world.js'
import { conflict, canMakeIt, cancellation, myCalendar, reference, waitingOnMe } from '../next/schedule.js'
import { currentVisit, validMeeting } from '../next/reunion.js'
import { DAY, dayOf, midnight } from '../next/events.js'
import { planDay } from '../next/life.js'
import { DISTANCE } from '../next/editions.js'

const epoch = Date.UTC(2026, 11, 1)
const time = (min) => epoch + min * 60000
const draft = (startMinute = 600, extra = {}) => ({
  ...blank(epoch),
  name: '雁尾',
  date: '2024-06-01',
  startMinute,
  count: 3,
  ...extra,
})
function run(seed = 1, minutes = 600, extra = {}) {
  const r = startRecord(draft(minutes, extra), epoch, seed)
  const w = baseWorld(r)
  const send = (type, params = {}) => {
    const result = intervene(r, w, { type, ...params })
    assert.ok(result.ok, JSON.stringify({ type, params, result, min: w.min, seed }))
    return result.outcome
  }
  const address = (id) => {
    send('travel', { island: w.people[id].island })
    send('seek')
  }
  return { w, r, send, address }
}
function denied(w, action) {
  const old = structuredClone(w)
  assert.equal(act(w, action).ok, false, JSON.stringify(action))
  assert.deepEqual(w, old)
}
async function check(w, r, end = w.min) {
  const now = time(w.min)
  const parsed = parseRecord(pack(r, w, now), now)
  const replayed = await restore(parsed, time(end))
  const split = structuredClone(w)
  while (split.min < end) advance(split, 1)
  advance(w, end - w.min)
  assert.deepEqual(split, w)
  assert.deepEqual(replayed, w)
}
function booked() {
  const result = run()
  result.address(0)
  const { w, send } = result
  assert.equal(send('invite', { target: 0, at: 15, island: w.me.home, place: '灯塔' }), 'accepted')
  assert.ok(w.me.appointments[0].landing > 0)
  return result
}
function outbox() {
  const result = run(7, 390)
  result.address(0)
  const { w, send } = result
  assert.ok(w.people[0].sleeping && w.people[1].sleeping)
  assert.equal(send('invite', { target: 0, at: 180, island: w.me.home, place: '灯塔' }), 'sent')
  return result
}
const off = (card) => ({ target: card.target, reference: reference(card) })
test('两位自己还未醒来。我寄出的约纸先占半小时，收回后才可约另一人，原收件人从未读到', async () => {
  const { w, r, address, send } = outbox()
  const [card] = myCalendar(w)
  assert.equal(card.status, 'asked')
  assert.equal(w.me.appointments.length, 0)
  assert.equal(who(w, -1, 0), null)
  assert.equal(sceneAt(w, card.source, 0), null)
  address(1)
  for (const at of [151, 179, 180, 181, 209]) {
    const second = { type: 'invite', target: 1, island: w.people[1].island, place: '图书馆', at }
    denied(w, second)
    assert.equal(conflict(w, at).source, card.source)
  }
  assert.equal(conflict(w, 150), null)
  assert.equal(conflict(w, 210), null)
  send('callOff', off(card))
  assert.equal(conflict(w, 180), null)
  denied(w, { type: 'callOff', ...off(card) })
  assert.equal(send('invite', { target: 1, at: 180, island: w.people[1].island, place: '图书馆' }), 'sent')
  await check(w, r, 241)
  assert.equal(who(w, -1, 0), null)
  assert.equal(sceneAt(w, card.source, 0), null)
  assert.ok(sceneAt(w, card.source).withdrawn)
  assert.equal(w.people[0].relationships[-1], undefined)
  assert.equal(w.people[1].relationships[-1].missed, 1)
})

test('一张撤回草稿不会变成取消约定。签名跨越抵达通知而不失效，说明来不了与缺席分别处理', async () => {
  const { w, r, send } = outbox()
  const [asked] = myCalendar(w)
  advance(w, 150)
  const [promised] = myCalendar(w)
  assert.equal(promised.status, 'agreed')
  assert.notEqual(reference(promised), reference(asked))
  denied(w, { type: 'callOff', ...off(asked) })
  const b = w.people[0].relationships[-1]
  const before = b.trust
  const absent = structuredClone(w)
  advance(w, 31)
  const [arrived] = myCalendar(w)
  assert.notEqual(promised.source, arrived.source)
  assert.equal(reference(promised), reference(arrived))
  for (const label of ['landing', 'arrived', 'location', 'until', 'style']) assert.ok(!(label in arrived))
  send('callOff', off(promised))
  assert.equal(w.events[0].detail, cancellation)
  assert.equal(b.missed, 0)
  assert.equal(b.trust, before)
  assert.equal(w.me.appointments.length, 0)
  denied(w, { type: 'callOff', ...off(promised) })
  await check(w, r, 300)
  advance(absent, 150)
  assert.equal(absent.people[0].relationships[-1].missed, 1)
  assert.equal(b.missed, 0)
  assert.ok(!visibleEvents(w).some((e) => /等了半小时|如约相见/.test(e.detail)))
})

test('可以在靠岸之前、码头停步时或对方已经在等的时候取消，不会后来再赴这场约', async () => {
  for (const where of ['before', 'pier', 'late']) {
    const { w, r, send } = booked()
    const card = w.me.appointments[0]
    const when = where === 'before' ? 0 : where === 'pier' ? card.landing : card.at + 29
    advance(w, when)
    const p = w.people[0]
    assert.equal(waitingOnMe(w, p), where !== 'before')
    send('callOff', off(card))
    assert.equal(waitingOnMe(w, p), false)
    assert.equal(p.headingTo, undefined)
    await check(w, r, 360)
    assert.equal(w.people[0].relationships[-1].missed, 0)
    assert.equal(visibleEvents(w).filter((e) => e.verb === '如约相见').length, 0)
  }
})

test('跨岛预约沿途确实到过码头。只有亲身及时到达才有这一面，晚到不会借走下一约的时间', async () => {
  const { w, r } = booked()
  const p = w.people[0]
  const date = w.me.appointments[0]
  const landing = date.landing
  assert.ok(date.at - landing >= 5 && date.at - landing <= 12)
  advance(w, landing)
  assert.equal(p.location, date.island)
  assert.equal(p.place, '码头')
  assert.notEqual(p.place, date.place)
  assert.equal(p.nextAt, date.at)
  const landed = w.events.find((e) => e.verb === '为赴约靠岸')
  assert.equal(landed.at, landing)
  assert.equal(sceneAt(w, landed.id), null)
  assert.equal(who(w, 0).location, '')
  assert.ok(!currentVisit(w, 0))
  await check(w, r, 44)
  const no = structuredClone(w)
  advance(no, 1)
  assert.ok(act(no, { type: 'travel', island: date.island, place: date.place }).ok)
  assert.equal(no.people[0].relationships[-1].missed, 1)
  assert.equal(currentVisit(no, 0), null)
  assert.ok(intervene(r, w, { type: 'travel', island: date.island, place: date.place }).ok)
  const visit = currentVisit(w, 0)
  assert.equal(visit.until, 45)
  assert.equal(visit.at, 44)
  assert.equal(sceneAt(w, visit.id).place, '灯塔')
  assert.doesNotMatch(sceneAt(w, visit.id).detail, /约好|下次|散步|谈|说/)
  await check(w, r, 45)
  assert.equal(currentVisit(w, 0), null)
  denied(w, { type: 'goodbye', target: 0, visit: visit.id })
})

test('难得赶早的同一面。拒绝二次计数、非法移动和过时道别，真正走开马上结束', async () => {
  for (const how of ['goodbye', 'stepAway', 'travel']) {
    const { w, r, send } = booked()
    send('travel', { island: w.me.home, place: '灯塔' })
    await check(w, r, 15)
    const visit = currentVisit(w, 0)
    assert.ok(visit)
    assert.equal(visit.subject, undefined)
    const b = w.people[0].relationships[-1]
    assert.equal(b.meetings, 1)
    denied(w, { type: 'greet', target: 0 })
    denied(w, { type: 'travel', island: w.me.home, place: '灯塔' })
    denied(w, { type: 'stepAway', x: 100, z: 1 })
    denied(w, { type: 'goodbye', target: 0, visit: visit.id + 1 })
    assert.deepEqual(currentVisit(w, 0), visit)
    send(
      how,
      how === 'goodbye'
        ? { target: 0, visit: visit.id }
        : how === 'stepAway'
          ? { x: 3, z: 0 }
          : { place: '工坊' },
    )
    assert.equal(b.meetings, 1)
    assert.equal(currentVisit(w, 0), null)
    if (how !== 'goodbye') send('travel', { place: '灯塔' })
    assert.equal(currentVisit(w, 0), null)
    denied(w, { type: 'goodbye', target: 0, visit: visit.id })
    assert.equal(
      visibleEvents(w).some((e) => e.verb === '挥手道别'),
      how === 'goodbye',
    )
    await check(w, r, DAY)
  }
})

test('身在朋友的回访现场。两个人的行动一致，给任一位寄的邀约都得等这场见完', async () => {
  const { w, r, send, address } = run(1, 600, {
    count: 8,
    answers: { reading: 4, unwind: 4 },
    interests: ['阅读'],
  })
  while (w.min < 10 * DAY && !w.people.some((p) => p.promise)) advance(w, 15)
  const v = w.people.find((p) => p.promise)?.promise
  assert.ok(v)
  for (const target of [v.guest, v.host]) address(target)
  advance(w, v.at - w.min)
  send('travel', { island: v.island, place: v.place })
  const pair = [w.people[v.guest], w.people[v.host]]
  for (const p of pair) {
    assert.equal(p.withFriendUntil, v.at + 70)
    assert.equal(p.activity, '和朋友一起看作品')
    denied(w, { type: 'greet', target: p.id })
    denied(w, { type: 'give', target: p.id, item: 1 })
  }
  const target = v.guest
  assert.equal(send('invite', { target, at: v.at + 5, place: '灯塔', island: w.me.home }), 'sent')
  const id = w.seq
  send('write', { target, text: '今天岛上有风。' })
  const letter = w.seq
  await check(w, r, v.at + 69)
  for (const p of pair) {
    assert.equal(p.location, v.island)
    assert.equal(p.place, v.place)
    assert.equal(p.activity, '和朋友一起看作品')
  }
  assert.equal(sceneAt(w, id, target), null)
  assert.equal(sceneAt(w, letter, target), null)
  advance(w, 1)
  assert.ok(sceneAt(w, id, target))
  assert.ok(sceneAt(w, letter, target))
  assert.notEqual(w.people[target].activity, '和朋友一起看作品')
  assert.ok(!w.me.appointments.some((a) => a.status === 'agreed'))
  assert.ok(!w.events.some((e) => e.verb === '为赴约靠岸' && e.actor === target))
  assert.equal(w.people[target].relationships[-1].missed, 0)
})

test('不能在起床之前或者熄灯的半小时以内约成。预想明天不改任何现实进度', () => {
  let checked = 0
  for (let seed = 0; seed < 24; seed++) {
    const { w, address } = run(seed)
    address(0)
    const p = w.people[0]
    const before = structuredClone(w)
    const next = planDay(w, p, dayOf(w) + 1)
    assert.equal(canMakeIt(w, p, next.wake), false)
    assert.equal(canMakeIt(w, p, next.bed - 29), false)
    assert.deepEqual(w, before)
    for (const at of [next.wake - 1, next.wake, next.bed - 29, next.bed, next.bed + 1]) {
      const x = structuredClone(w)
      const answer = act(x, { type: 'invite', target: 0, island: x.me.home, place: '灯塔', at })
      assert.ok(answer.ok)
      assert.notEqual(answer.outcome, 'accepted')
      const counter = x.me.appointments[0]
      assert.ok(!counter || (counter.status === 'pending' && counter.at > x.min && !counter.subject))
      checked++
    }
  }
  assert.equal(checked, 120)
})

test('取消跨夜的预约，自己的时间马上空出来，熟睡中的人等醒来才看到那句话', async () => {
  const { w, r, send, address } = run()
  address(0)
  assert.equal(send('invite', { target: 0, at: DAY, island: w.me.home, place: '灯塔' }), 'accepted')
  advance(w, midnight(w, 1))
  const p = w.people[0]
  assert.ok(p.sleeping)
  send('callOff', off(w.me.appointments[0]))
  const id = w.seq
  assert.equal(sceneAt(w, id).detail, cancellation)
  assert.equal(sceneAt(w, id, 0), null)
  assert.ok(!p.memory.some((m) => m.id === id))
  assert.equal(conflict(w, DAY), null)
  await check(w, r, p.nextAt)
  assert.equal(sceneAt(w, id, 0).detail, cancellation)
  assert.equal(p.memory.filter((m) => m.id === id).length, 1)
  await check(w, r, DAY + 35)
  assert.equal(p.relationships[-1].missed, 0)
})

test('我还没答应的两张约纸可以撞期。第一封明确签收后，另一张可以保留或婉拒', () => {
  // Exercise autonomous proposals, not calendar injection.
  let both = 0
  for (let seed = 1; seed <= 24 && !both; seed++) {
    const { w, address, send } = run(seed, 600, {
      count: 8,
      overrides: { social: 85, autonomy: 15, empathy: 65 },
    })
    for (const p of w.people) {
      address(p.id)
      send('write', { target: p.id, text: '岛上见。' })
    }
    for (let i = 0; i < 12 * 24 * 2; i++) {
      advance(w, 30)
      const pending = myCalendar(w)
      const index = pending.findIndex((d, j) => j > 0 && Math.abs(d.at - pending[j - 1].at) < 30)
      if (index < 1) continue
      const first = pending[index - 1],
        second = pending[index]
      assert.equal(first.status, 'pending')
      assert.equal(second.status, 'pending')
      assert.equal(conflict(w, first.at), null)
      send('accept', { target: first.target })
      assert.equal(conflict(w, second.at).target, first.target)
      denied(w, { type: 'accept', target: second.target })
      assert.equal(w.me.appointments.find((a) => a.target === second.target).status, 'pending')
      send('decline', { target: second.target })
      assert.equal(w.me.appointments.find((a) => a.target === first.target).status, 'agreed')
      both++
      break
    }
  }
  assert.equal(both, 1)
})

test('本人发出的上一版邀约在接续点仍有原件，可以主动收回，早先的送达状态不重写', async () => {
  const source = { ...startRecord(draft(390), epoch, 7), rules: DISTANCE }
  const prior = [
    { type: 'travel', island: '南栖' },
    { type: 'seek' },
    { type: 'invite', target: 0, island: '白鹭屿', place: '灯塔', at: 180 },
  ]
  source.log = prior.map((action) => ({ min: 0, action }))
  const text = JSON.stringify(source)
  const { world: w, record: r } = await continueRecord(text, time(3))
  const [card] = myCalendar(w)
  assert.equal(card.status, 'asked')
  assert.equal(card.at, 180)
  assert.equal(card.place, '灯塔')
  assert.equal(sceneAt(w, card.source, 0), null)
  assert.equal(who(w, -1, 0), null)
  assert.ok(intervene(r, w, { type: 'callOff', ...off(card) }).ok)
  assert.equal(sceneAt(w, card.source, 0), null)
  assert.equal(who(w, -1, 0), null)
  denied(w, { type: 'invite', target: 0, island: '白鹭屿', place: '灯塔', at: 180 })
  await check(w, r, 181)
  assert.equal(w.me.appointments.length, 0)
  assert.equal(who(w, -1, 0), null)
  assert.equal(w.people[0].relationships[-1], undefined)
  assert.deepEqual(
    source.log.map((a) => a.action),
    prior,
  )
})

test('不能写入朋友、回礼、未来约定或冒名的决定，即使读档时也检查完整字段', () => {
  const { r, w } = booked()
  const bad = [
    { type: 'callOff', target: 0, reference: 1, actor: 0 },
    { type: 'callOff', target: 0, reference: 0 },
    { type: 'callOff', target: 0, reference: '7' },
    { type: 'goodbye', target: 0 },
    { type: 'goodbye', target: -1, visit: 5 },
    { type: 'takeReturn', target: 0, visit: 2, item: 5, accept: true },
    { type: 'takeReturn', target: 0, visit: 2, item: -1 },
    { type: 'declineReturn', target: 0, visit: 1, item: 0 },
    { type: 'declineReturn', target: 0, visit: 1.5, item: 2 },
    { type: 'callOff', target: 8, reference: 19 },
  ]
  for (const a of bad) {
    assert.equal(validMeeting(a), false)
    denied(w, a)
    assert.throws(() => intervene(r, w, a))
    assert.throws(() => parseRecord(JSON.stringify({ ...r, log: [{ min: 0, action: a }] }), epoch))
  }
  const bogus = { type: 'callOff', target: 0, reference: w.seq + 88 }
  assert.ok(validMeeting(bogus))
  denied(w, bogus)
})

test('旧档已有两张撞期的签名。未选谁都不算失约，先见谁都行，不能两场同时进行', async () => {
  for (const end of [170, 181]) {
    const source = { ...startRecord(draft(390), epoch, 7), rules: DISTANCE, min: end, last: time(end) }
    const from = ['南栖', '望潮岛']
    const trip = { type: 'travel', island: source.draft.island, place: '灯塔' }
    source.log = from
      .flatMap((island, target) => [
        { type: 'travel', island },
        { type: 'seek' },
        { type: 'invite', target, at: 180, island: trip.island, place: trip.place },
      ])
      .map((action) => ({ min: 0, action }))
    const raw = JSON.stringify(source)
    for (const first of [1, 0, null]) {
      const { record: r, world: w } = await continueRecord(raw, time(end))
      const show = (action) => assert.ok(intervene(r, w, action).ok)
      assert.equal(w.me.appointments.length, 2)
      assert.ok(myCalendar(w).every((d) => d.overlap && d.status === 'agreed'))
      const prior = structuredClone(w.me.appointments)
      const join = (id) => ({ type: 'joinVisit', ...off(myCalendar(w).find((d) => d.target === id)) })
      denied(w, join(0))
      show(trip)
      if (end < 180) {
        denied(w, join(1))
        advance(w, 180 - w.min)
      }
      assert.ok(!currentVisit(w, 0) && !currentVisit(w, 1))
      assert.ok(myCalendar(w).every((d) => d.overlap))
      if (first != null) {
        const ask = join(first)
        denied(w, { ...ask, reference: join(1 - first).reference })
        denied(w, { ...ask, place: '灯塔' })
        show(ask)
        const v = currentVisit(w, first)
        assert.equal(v.place, '灯塔')
        denied(w, ask)
        denied(w, join(1 - first))
        if (first === 1) {
          show({ type: 'goodbye', target: first, visit: v.id })
          advance(w, 209 - w.min)
          show(join(0))
          assert.equal(currentVisit(w, 0).until, 210)
          assert.equal(currentVisit(w, 1), null)
        }
      }
      await check(w, r, 215)
      assert.ok(!currentVisit(w, 0) && !currentVisit(w, 1))
      assert.equal(w.me.appointments.length, 0)
      assert.ok(w.people.slice(0, 2).every((p) => p.relationships[-1].missed === 0))
      const contacts = visibleEvents(w)
      const count = first == null ? 0 : first + 1
      assert.equal(contacts.filter((x) => x.verb === '如约相见').length, count)
      assert.equal(contacts.filter((x) => x.verb === '约在了同一段时间').length, 2 - count)
      assert.ok(prior.every((d) => sceneAt(w, d.source).kind === 'meeting'))
      assert.equal(raw, JSON.stringify(source))
    }
  }
})

test('夜里答复对方的邀约，早上才读到。签名、普通信、取消在同一晚按原顺序拆开', async () => {
  for (const choice of ['accept', 'decline', 'callOff']) {
    const { w, r, address, send } = run(1, 540, {
      count: 2,
      overrides: { social: 85, autonomy: 25, empathy: 65, order: 50 },
    })
    for (const p of w.people) {
      address(p.id)
      send('write', { target: p.id, text: '我来问个好。' })
    }
    send('travel', { island: w.me.home })
    advance(w, 3840)
    const target = 0
    const p = w.people[target]
    assert.ok(p.sleeping)
    const pending = myCalendar(w).find((c) => c.target === target)
    assert.equal(pending.status, 'pending')
    const earlier = structuredClone(p.relationships[-1])
    const remembered = structuredClone(p.memory)
    const refuse = choice === 'decline'
    send(refuse ? 'decline' : 'accept', { target })
    const id = w.seq
    assert.equal(sceneAt(w, id, target), null)
    assert.equal(sceneAt(w, id).cause, pending.source)
    assert.equal(conflict(w, pending.at)?.target, refuse ? undefined : target)
    const received = [id]
    if (choice === 'callOff') {
      send('write', { target, text: '这封不用回。' })
      received.push(w.seq)
      send('callOff', off(myCalendar(w).find((c) => c.target === target)))
      received.push(w.seq)
      assert.ok(!conflict(w, pending.at))
    }
    const wake = p.nextAt
    await check(w, r, wake - 1)
    assert.deepEqual(p.memory, remembered)
    assert.equal(p.relationships[-1].trust, earlier.trust)
    assert.equal(p.relationships[-1].declined, earlier.declined)
    for (const event of received) assert.equal(sceneAt(w, event, target), null)
    await check(w, r, wake)
    for (const event of received) assert.ok(sceneAt(w, event, target))
    assert.deepEqual(
      p.memory.filter((m) => received.includes(m.id)).map((m) => m.id),
      [...received].reverse(),
    )
    assert.equal(p.relationships[-1].declined, earlier.declined + Number(refuse))
    assert.equal(p.relationships[-1].trust, earlier.trust)
    assert.equal(p.visitInbox, undefined)
  }
})

test('今天想留给自己。收回今天未签的约纸，留住双方说好的承诺，问候不能缩短一天', async () => {
  for (const agreed of [false, true]) {
    const { w, r, send } = run(1, 560, {
      count: 2,
      overrides: { social: 85, autonomy: 80, empathy: 50, order: 50 },
    })
    for (const p of w.people) {
      send('travel', { island: p.island })
      send('greet', { target: p.id })
    }
    send('travel', { island: w.me.home })
    advance(w, 8466)
    const row = myCalendar(w).find((a) => a.target === 0)
    assert.equal(row.at, 9280)
    assert.equal(row.status, 'pending')
    const target = 0
    if (agreed) send('accept', { target })
    send('write', { target, text: '最近好吗？' })
    advance(w, 20)
    const p = w.people[0]
    const b = p.relationships[-1]
    assert.ok(b.aloneUntil > row.at)
    const first = b.aloneUntil
    if (agreed) {
      assert.equal(myCalendar(w).find((c) => c.target === target).status, 'agreed')
      assert.match(sceneAt(w, b.lastReply.id).detail, /说好的见面/)
      send('travel', { island: row.island, place: row.place })
      advance(w, row.at - w.min)
      assert.ok(currentVisit(w, 0))
    } else {
      assert.ok(!myCalendar(w).some((c) => c.target === target))
      const e = visibleEvents(w).find((e) => e.meetingUpdate === 'withdrawn')
      assert.equal(e.cause, row.source)
      denied(w, { type: 'accept', target })
    }
    await check(w, r, first + 4)
    assert.equal(b.missed, 0)
  }
  const { w, r, send, address } = run(1, 560, {
    count: 2,
    overrides: { social: 85, autonomy: 80, empathy: 50, order: 50 },
  })
  const target = 0
  address(target)
  send('write', { target, text: '最近好吗？' })
  const b = w.people[0].relationships[-1]
  assert.equal(b.aloneUntil, 880)
  assert.equal(send('greet', { target }), 'declined')
  assert.equal(b.aloneUntil, 880)
  advance(w, 20)
  assert.equal(send('invite', { target, place: '海边', at: 60 }), 'declined')
  await check(w, r, 100)
})

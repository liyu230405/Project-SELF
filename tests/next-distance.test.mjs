import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DAY, sceneAt, visibleEvents, who } from '../next/events.js'
import { sample } from '../next/origin.js'
import { BREAK } from '../next/editions.js'
import { continueRecord } from '../next/vault.js'
import { act, advance, createWorld } from '../next/world.js'
import { mailPause, visitPause } from '../next/letters.js'
import { validContact, addressLimits, prepareLetter } from '../next/correspondence.js'
import { breakStatus } from '../next/afterwork.js'
import { baseWorld, intervene, pack, parseRecord, restore, startRecord } from '../next/vault.js'

const epoch = 1798617600000
const target = 0
const outgoing = (channel, setting) => ({ type: 'setContact', channel, setting, target })
const write = (text, intent) => ({ type: 'write', target, text, ...(intent ? { intent } : {}) })
const people = [
  { name: '林', island: '近海' },
  { name: '虹', island: '花屿' },
]
const read = (w) => visibleEvents(w).filter((e) => e.actor === target && e.target === -1)
const open = { social: 85, empathy: 65, autonomy: 15 }
const neutral = { social: 50, empathy: 50, autonomy: 50 }
const quiet = { social: 20, empathy: 60, autonomy: 85 }

function run(w, a) {
  const answer = act(w, a)
  assert.ok(answer.ok, JSON.stringify(a) + ' / ' + answer.message)
  return answer
}
function direct(seed = 0, traits = neutral, startMinute = 540, memories = []) {
  const w = createWorld(
    { date: '2024-02-28', startMinute, name: '星', island: '白湾', traits, memories },
    people,
    seed,
  )
  run(w, { type: 'travel', island: '近海' })
  run(w, { type: 'seek' })
  return w
}
function recorded(seed = 0, changes = {}) {
  const r = startRecord(
    { ...sample(), date: '2023-01-03', startMinute: 500, count: 3, overrides: open, ...changes },
    epoch,
    seed,
  )
  const w = baseWorld(r)
  function step(action) {
    const answer = intervene(r, w, action)
    assert.ok(answer.ok, answer.message)
    return answer
  }
  step({ type: 'travel', island: w.islands[1] })
  step({ type: 'seek' })
  return { w, r, step }
}
async function replay(w, r) {
  const now = epoch + w.min * 60000
  const saved = parseRecord(pack(r, w, now), now)
  assert.deepEqual(await restore(saved, now), w)
}
function reject(w, action) {
  const old = structuredClone(w)
  assert.equal(act(w, action).ok, false)
  assert.deepEqual(w, old)
}

test('只能为自己的一个已知地址安排来信或邀约，不能填入对方的打算、时间或未认识的人', () => {
  const { r, w } = recorded()
  const correct = outgoing('visit', 'off')
  for (const a of [
    null,
    {},
    [correct],
    Object.create(correct),
    { ...correct, target: 8 },
    { ...correct, target: -1 },
    { ...correct, target: -0 },
    { ...correct, setting: 'visit' },
    { ...correct, channel: 'all' },
    { ...correct, at: 17 },
    { ...correct, actor: 1 },
    { ...correct, [Symbol('b')]: true },
  ]) {
    assert.ok(!validContact(a))
    reject(w, a)
    assert.throws(() => intervene(r, w, a))
  }
  assert.ok(validContact(correct))
  reject(w, { ...correct, target: 1 })
  reject(w, outgoing('mail', 'open'))
  assert.equal(addressLimits(w, 1), null)
  const before = structuredClone(w.people)
  run(w, correct)
  reject(w, correct)
  const prefs = addressLimits(w, target)
  prefs.visit.until = 100
  assert.equal(visitPause(w, target).until, null)
  assert.equal(mailPause(w, target), null)
  assert.deepEqual(w.people, before)
  assert.equal(sceneAt(w, w.seq, target), null)
  assert.equal(sceneAt(w, w.seq).kind, 'address')
})

test('请不要再邀约不暂停一封歇息短笺。停收来信才会收好。两项各自恢复，短笺不会自动重寄', async () => {
  const { r, w, step } = recorded()
  step({ type: 'travel', place: '工坊' })
  step({ type: 'collect' })
  step({ type: 'make', item: w.me.bag.find((x) => x.kind === 'material').id })
  step({ type: 'travel', place: '面包店' })
  step({ type: 'sitDown', work: w.me.breakWork.source })
  step({ type: 'askBreak', target, seat: w.me.breaks[0].id })
  const sent = breakStatus(w, target).latest
  const text = '请不要再邀约。'
  const before = structuredClone(w)
  const preview = prepareLetter(w, target, text)
  assert.equal(preview.words.visit, 'off')
  assert.deepEqual(w, before)
  step(write(text))
  assert.deepEqual(breakStatus(w, target).latest, sent)
  assert.deepEqual(visitPause(w, target), preview.limits.visit)
  assert.equal(mailPause(w, target), null)
  step(outgoing('mail', 'week'))
  assert.equal(breakStatus(w, target).latest.closed, 'pause')
  advance(w, DAY)
  step(write('我想歇一下。', 'space'))
  assert.equal(visitPause(w, target).until, null)
  assert.equal(mailPause(w, target).until, w.min + 7 * DAY)
  advance(w, 8 * DAY)
  assert.equal(visitPause(w, target).until, null)
  assert.equal(mailPause(w, target), null)
  assert.equal(breakStatus(w, target).latest.answer, undefined)
  assert.equal(
    read(w).some((e) => e.kind === 'meeting'),
    false,
  )
  step(outgoing('visit', 'open'))
  assert.equal(visitPause(w, target), null)
  await replay(w, r)
})

test('睡着的人读不到信、邀约或陌生地址。暂停后恢复也不补回旧信，下一封仍能回', async () => {
  const { w, r, step } = recorded(0, { startMinute: 5 })
  step(write('要不要听一听海？'))
  const first = w.seq
  const reader = w.people[0]
  assert.ok(reader.sleeping)
  assert.ok(sceneAt(w, first))
  assert.equal(sceneAt(w, first, target), null)
  assert.equal(who(w, -1, target), null)
  step(outgoing('mail', 'off'))
  advance(w, 5)
  step(write('夜里写了一句。'))
  const second = w.seq
  assert.equal(sceneAt(w, second, target), null)
  step(outgoing('mail', 'open'))
  const split = structuredClone(w)
  advance(w, reader.nextAt - w.min)
  while (split.min < w.min) advance(split, 1)
  assert.deepEqual(split, w)
  assert.ok(who(w, -1, target))
  assert.equal(sceneAt(w, first, target).detail, '要不要听一听海？')
  assert.ok(sceneAt(w, second, target))
  assert.equal(read(w).length, 0)
  step(write('谢谢你。', 'thanks'))
  advance(w, 25)
  assert.equal(read(w).filter((e) => e.kind === 'message').length, 1)
  assert.match(read(w)[0].detail, /谢谢/)
  await replay(w, r)
})

test('主动约一次和明确暂停按任意顺序寄出，不会越过拒绝重新改约、报位置或发送到期信', () => {
  const outcomes = new Set()
  for (let seed = 0; seed < 12; seed++) {
    const invite = { type: 'invite', target, place: '码头', at: 535 }
    const stop = write('别再联系我。')
    const replies = []
    for (const actions of [
      [invite, stop],
      [stop, invite],
    ]) {
      const w = direct(seed, neutral, 5)
      for (const a of actions) run(w, a)
      assert.ok(w.people[target].sleeping)
      assert.equal(
        visibleEvents(w, target).some((e) => e.actor === -1),
        false,
      )
      run(w, { type: 'travel', island: w.me.home })
      advance(w, w.people[target].nextAt)
      const answer = w.me.appointments[0]?.status ?? 'declined'
      assert.notEqual(answer, 'pending')
      outcomes.add(answer)
      replies.push(answer)
      const response = read(w)
      assert.equal(response.length, 1)
      assert.equal(response[0].kind, 'meeting')
      advance(w, DAY)
      assert.deepEqual(read(w), response)
      const missed = visibleEvents(w).filter((e) => e.verb === '错过了约定')
      assert.equal(missed.length, answer === 'agreed' ? 1 : 0)
      if (missed.length) {
        assert.equal(sceneAt(w, missed[0].id, target), null)
        assert.doesNotMatch(missed[0].detail, /等了|离开/)
        assert.equal(w.people[target].relationships[-1].missed, 1)
      }
    }
    assert.equal(replies[0], replies[1])
  }
  assert.deepEqual(outcomes, new Set(['agreed', 'declined']))
})

test('“我想自己待会儿”包括接下来的约见。改几分钟或换岛不能重新抽一次同一天的决定', () => {
  for (const a of [{ type: 'greet', target }, write('上午好。')]) {
    for (let seed = 0; seed < 16; seed++) {
      const w = direct(seed, quiet)
      assert.match(run(w, a).message, /自己待会儿/)
      assert.equal(run(w, { type: 'invite', target, at: 5 }).outcome, 'declined')
      assert.equal(w.me.appointments.length, 0)
    }
  }
  const w = direct(3)
  run(w, { type: 'travel', island: w.me.home })
  assert.equal(run(w, { type: 'invite', target, at: 600, place: '码头' }).outcome, 'declined')
  for (let i = 0; i < 4; i++) {
    advance(w, 90)
    reject(w, { type: 'invite', target, at: 600 + i, place: '图书馆', island: '花屿' })
  }
  assert.equal(w.me.appointments.length, 0)
})

test('不答与婉拒保留同一份原话。没人替我道歉，至少再过一周才可能有另一件事要聊', async () => {
  const { w, r, step } = recorded(2, { count: 3 })
  step({ type: 'greet', target })
  step({ type: 'travel', island: w.me.home })
  advance(w, 2060)
  const first = structuredClone(w.me.appointments[0])
  assert.equal(first.status, 'pending')
  const trust = w.people[0].relationships[-1].trust
  const silent = structuredClone(w)
  const pressed = structuredClone(w)
  run(pressed, write('请不要再联系我。'))
  advance(pressed, first.at - w.min + 2 * DAY)
  assert.equal(
    read(pressed).some((e) => e.at > w.min),
    false,
  )
  const firstText = sceneAt(w, first.source).detail
  step({ type: 'decline', target })
  advance(silent, first.at - silent.min)
  assert.equal(read(silent).length, read(w).length)
  for (const state of [silent, w]) {
    assert.equal(sceneAt(state, first.source).detail, firstText)
    assert.equal(state.people[0].relationships[-1].trust, trust)
    assert.equal(state.people[0].relationships[-1].missed, 0)
    advance(state, 7 * DAY - 1)
    assert.equal(state.me.appointments.length, 0)
    assert.equal(
      read(state).some((e) => e.detail.includes('没等到回复')),
      false,
    )
  }
  advance(silent, 14365 - silent.min)
  const second = silent.me.appointments[0]
  assert.equal(second.status, 'pending')
  assert.notEqual(second.source, first.source)
  advance(silent, second.at - silent.min)
  assert.equal(addressLimits(silent, target).skipped, 2)
  const stop = silent.seq
  advance(silent, 30 * DAY)
  assert.ok(!read(silent).some((e) => e.kind === 'meeting' && e.id > stop))
  assert.equal(silent.me.appointments.length, 0)
  run(silent, outgoing('visit', 'open'))
  assert.equal(addressLimits(silent, target).skipped, 0)
  await replay(w, r)
})

test('第二封邀约被写信的人自己收回，没有替我拒绝、扣分或多出一次打扰的机会', async () => {
  const { w, r, step } = recorded(0)
  step({ type: 'greet', target })
  step({ type: 'travel', island: w.me.home })
  advance(w, 14550)
  const retracted = w.me.appointments[0]
  assert.equal(retracted.status, 'pending')
  const b = w.people[target].relationships[-1]
  const { trust, declined, missed } = b
  const paused = structuredClone(w)
  run(paused, outgoing('visit', 'week'))
  for (const state of [w, paused]) {
    advance(state, retracted.at - state.min)
    assert.equal(state.me.appointments.length, 0)
    assert.equal(addressLimits(state, target).skipped, 1)
    assert.equal(addressLimits(state, target).withdrawn, 1)
    const notice = read(state).filter((e) => e.cause === retracted.source && e.meetingUpdate === 'withdrawn')
    assert.equal(notice.length, state === w ? 1 : 0)
    if (notice.length) assert.match(notice[0].detail, /不用答复/)
    assert.equal(state.me.relationships[target].skippedVisits.declined, false)
    const after = state.people[target].relationships[-1]
    assert.deepEqual([after.trust, after.declined, after.missed], [trust, declined, missed])
    const stop = state.seq
    advance(state, 30 * DAY)
    assert.ok(!read(state).some((e) => e.kind === 'meeting' && e.id > stop))
    assert.equal(state.me.appointments.length, 0)
  }
  step(outgoing('visit', 'open'))
  assert.equal(addressLimits(w, target).withdrawn, 0)
  assert.equal(addressLimits(w, target).skipped, 0)
  await replay(w, r)
})

test('“没寄出的星图”中的没不是拒绝聊往事。同名开头优先识别整段标题，不引用私密解释', () => {
  const names = ['没寄出的星图', '没寄出的星图和蓝碗']
  for (const titles of [names, [...names].reverse()]) {
    const memories = titles.map((title) => ({ title, date: '2017-03-05', meaning: '不想公开的那句话' }))
    const w = direct(42, open, 600, memories)
    const reply = run(w, write('你还记得没寄出的星图和蓝碗吗？', 'memory'))
    assert.match(reply.message, /「没寄出的星图和蓝碗」/)
    assert.doesNotMatch(reply.message, /不想公开/)
    assert.match(run(direct(), write('我最近没事。谢谢你！', 'thanks')).message, /谢谢/)
    for (const line of ['请别再提过去。', '今天不聊那件事了。', '请不要提没寄出的星图。', '先别提这件事。']) {
      const refuse = run(direct(42, open, 600, memories), write(line, 'memory'))
      assert.doesNotMatch(refuse.message, /星图/)
    }
  }
})

test('老版本已经作出的七天暂停按原来的范围执行，接续时不能把过去的文字重读为永久限制', async () => {
  const r = {
    ...startRecord({ ...sample(), date: '2023-01-03', startMinute: 120, count: 3 }, epoch, 1),
    rules: BREAK,
  }
  r.log = [{ type: 'travel', island: '南栖' }, { type: 'seek' }, write('请不要再邀约。')].map((action) => ({
    action,
    min: 0,
  }))
  const original = JSON.stringify(r)
  const { world: w, record } = await continueRecord(original, epoch + 20 * 60000)
  assert.equal(w.people[0].sleeping, true)
  assert.equal(mailPause(w, 0).until, 7 * DAY)
  assert.equal(visitPause(w, 0).until, 7 * DAY)
  assert.ok(intervene(record, w, outgoing('mail', 'open')).ok)
  assert.equal(mailPause(w, 0), null)
  advance(w, 9 * DAY)
  assert.equal(visitPause(w, 0), null)
  assert.ok(intervene(record, w, write('请不要再邀约。')).ok)
  advance(w, 9 * DAY)
  assert.deepEqual(visitPause(w, 0), { intent: 'quiet', until: null })
  assert.equal(mailPause(w, 0), null)
  await replay(w, record)
  const wrong = JSON.parse(original)
  wrong.log.push({ min: 0, action: outgoing('visit', 'off') })
  await assert.rejects(continueRecord(JSON.stringify(wrong), epoch))
})

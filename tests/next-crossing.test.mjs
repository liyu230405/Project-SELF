import assert from 'node:assert/strict'
import { test } from 'node:test'
import { first, piers, mail, noReply } from '../tools/checkpoint-crossing.mjs'
import { trip, epoch } from '../tools/checkpoint-folds.mjs'
import { startRecord, markFrame, noteScreening } from '../next/vault.js'
import { blank } from '../next/origin.js'
import { sceneAt, visibleEvents, who, DAY } from '../next/events.js'
import { laterMeeting } from '../next/first-hello.js'
import { opening } from '../next/glimpse.js'
import { reels } from '../next/scenes.js'
import { act, advance } from '../next/world.js'
import { letterHeading, pairedLetters, previousLetter } from '../next/letter-pair.js'
const target = 0
function meet(seed = 5, overrides = {}) {
  const d = {
    ...blank(epoch),
    date: '2024-06-01',
    startMinute: 500,
    name: '远灯',
    count: 2,
    overrides,
    memories: [
      { date: '2017-06-03', title: '黑色木马', meaning: '试骑时摔了跤', axis: '', shift: 0 },
      { date: '2018-01-12', title: '第一炉蛋糕', meaning: '烤成了木炭', axis: '', shift: 0 },
    ],
  }
  return trip(startRecord(d, epoch, seed))
}
const intro = (s) => s.play('greet', { target })
const home = (s) => s.go('码头', s.w.me.home)
const pier = (s) => s.go('码头', '南栖')
const request = (s) => s.play('invite', { target, island: '南栖', place: '海边', at: 30 })
const card = (s) => {
  pier(s)
  s.play('seek')
}

test('初见时先抄过他的地址、看过开头、信还在船上、已经收过一封不用回的信，都不替他说出「终于」', async () => {
  const plain = meet()
  pier(plain)
  const start = intro(plain)
  assert.match(start.message, /头一回见到阿澜/)
  assert.doesNotMatch(start.message, /终于|来信|约好/)
  for (const mode of ['card', 'glimpse', 'posted', 'silent', 'closed']) {
    const s = meet()
    const { r, w, play } = s
    if (mode === 'glimpse') {
      const pin = opening(w, target).shots[0]
      markFrame(r, target, pin.id, w)
      noteScreening(r, target, w)
      assert.deepEqual(w.me.known, [])
      pier(s)
    } else card(s)
    if (mode === 'posted') {
      home(s)
      mail(s, '还记得黑色木马吗？')
      assert.equal(sceneAt(w, w.people[0].mail.source, 0), null)
      pier(s)
    }
    if (mode === 'silent') {
      mail(s, noReply)
      assert.equal(w.people[0].relationships[-1].lastMailMemory, 0)
      assert.equal(first(s), undefined)
    }
    if (mode === 'closed') {
      play('write', { target, text: '还记得黑色木马吗？', intent: 'memory' })
      play('setContact', { target, channel: 'mail', setting: 'off' })
      assert.ok(first(s))
    }
    if (['card', 'glimpse', 'posted'].includes(mode)) {
      assert.equal(who(w, -1, 0), null)
      assert.equal(w.people[0].relationships[-1], undefined)
    }
    assert.deepEqual(intro(s), start)
    assert.equal(w.me.relationships[target].firstMet, 0)
    assert.equal(w.events[0].cause, null)
    assert.equal(who(w, -1, 0).name, '远灯')
    await s.reload()
  }
})

test('说出回信里的事只引用这位自己真正回过的信。另一封还在路上，或旁观这次碰面，都不能替换原话', async () => {
  for (const withMemory of [true, false]) {
    const s = meet()
    const { w, play } = s
    card(s)
    if (withMemory) play('write', { target, text: '还记得「黑色木马」吗？', intent: 'memory' })
    else mail(s, '想和你说句话。')
    const answer = first(s)
    assert.ok(answer)
    home(s)
    s.to(5)
    mail(s, '你记不记得第一炉蛋糕？')
    const p = w.people[target]
    assert.ok(p.mail)
    pier(s)
    if (p.place !== w.me.place) s.go(p.place)
    const response = intro(s)
    const hello = w.events[0]
    assert.equal(hello.cause, answer.id)
    const film = reels(w, target).find((e) => e.id === hello.id)
    assert.doesNotMatch(film.detail, /黑色木马|表情|第一炉蛋糕/)
    assert.match(response.message, withMemory ? /黑色木马/ : /写回信/)
    assert.doesNotMatch(response.message, /第一炉蛋糕|试骑时摔了跤/)
    if (withMemory) assert.doesNotMatch(hello.shot.summary, /黑色木马/)
    assert.equal(p.relationships[-1].lastReply, undefined)
    await s.reload()
  }
})

test('说了改约还没有署名、撤销、婉拒、失约都没有一张未来的双签。先碰面不等于赴约', async () => {
  for (const [mode, seed] of [
    ['sign', 5],
    ['accept', 1],
    ['counter', 1],
    ['decline', 3],
    ['expired', 5],
    ['cancel', 5],
    ['noMail', 5],
    ['noVisits', 5],
    ['old', 5],
  ]) {
    const s = meet(seed)
    card(s)
    home(s)
    const { w, go, play } = s
    const p = w.people[0]
    const response = request(s)
    const d = w.me.appointments[0]
    if (mode === 'accept') play('accept', { target })
    if (mode === 'counter') assert.equal(response.outcome, 'countered')
    if (mode === 'decline') assert.equal(response.outcome, 'declined')
    if (mode === 'cancel') play('callOff', { target, reference: d.signed })
    if (mode === 'expired') s.to(60)
    if (mode === 'noMail' || mode === 'noVisits')
      play('setContact', { channel: mode === 'noMail' ? 'mail' : 'visit', setting: 'week', target })
    pier(s)
    if (mode === 'old') {
      for (let i = 0; i < 1562; i++) go(i % 2 ? '码头' : '工坊')
      assert.equal(sceneAt(w, d.signed), null)
    }
    if (p.place !== w.me.place) go(p.place)
    const signed = ['sign', 'accept'].includes(mode) ? d.signed : null
    assert.equal(laterMeeting(w, p), signed, mode)
    assert.equal(w.me.relationships[target].firstMet, null)
    const before = structuredClone(w.me.appointments)
    const hello = intro(s)
    assert.equal(w.events[0].cause, signed)
    const film = reels(w, target).find((e) => e.id === w.events[0].id)
    assert.doesNotMatch(film.detail, /约好|约定|失约/)
    assert.equal(sceneAt(w, w.events[0].id, 1), null)
    assert.equal(hello.message.includes('约好的时间'), !!signed)
    assert.equal(w.me.relationships[target].visit, undefined)
    assert.deepEqual(w.me.appointments, before)
    if (mode === 'expired') assert.equal(p.relationships[-1].missed, 1)
    await s.reload()
  }
})

test('我 16:55 寄出。他的两行明信片 16:56 照常寄出。17:01 以前他不知道我这次说了什么', async () => {
  const a = piers(1),
    b = piers(1)
  const p = b.w.people[target]
  b.to(415)
  const before = structuredClone(p.relationships[-1])
  mail(b)
  const { source, due } = p.mail
  assert.equal(due, 421)
  assert.deepEqual(p.relationships[-1], before)
  assert.equal(b.w.me.relationships[0].lastPosted, 415)
  for (const s of [a, b]) s.to(416)
  assert.match(first(a).detail, /两行的明信片/)
  assert.equal(first(b).detail, first(a).detail)
  assert.equal(letterHeading(first(b)), '主动来信')
  assert.equal(pairedLetters(visibleEvents(b.w)).size, 0)
  assert.equal(first(b).cause, null)
  b.to(420)
  assert.equal(sceneAt(b.w, source, target), null)
  assert.ok(!p.memory.some((e) => e.id === source))
  const resumed = await b.reload()
  b.to(due)
  assert.equal(p.relationships[-1].lastLetter, 415)
  assert.equal(p.relationships[-1].lastMailMemory, 421)
  assert.equal(sceneAt(b.w, source, 0).detail, noReply)
  assert.ok(!visibleEvents(b.w).some((e) => e.cause === source))
  for (const s of [b, resumed]) s.to(DAY * 7)
  assert.deepEqual(b.w, resumed.w)
})

test('先到的那封真能先回。后寄的这一封都还没到，不能抢走前一封的回答', async () => {
  const a = piers(2, 'card'),
    b = piers(2, 'card')
  for (const s of [a, b]) {
    s.to(4)
    mail(s, '刚刚路过你的码头。')
    assert.equal(s.w.people[0].mail.due, 14)
    s.to(9)
  }
  const p = b.w.people[0]
  const initial = p.mail.source
  mail(b)
  const next = p.postbag[0]
  assert.equal(next.due, 22)
  assert.equal(p.relationships[-1], undefined)
  const split = structuredClone(b.w)
  for (const s of [a, b]) s.to(14)
  assert.equal(first(b).detail, first(a).detail)
  assert.equal(first(b).cause, initial)
  assert.equal(letterHeading(first(b)), '回信')
  assert.equal(first(b).at, 14)
  assert.equal(p.relationships[-1].lastLetter, 4)
  assert.equal(sceneAt(b.w, next.source, 0), null)
  b.to(22)
  assert.equal(p.relationships[-1].lastLetter, 9)
  assert.equal(sceneAt(b.w, next.source, 0).detail, noReply)
  assert.equal(visibleEvents(b.w).filter((e) => e.actor === 0 && e.kind === 'message').length, 1)
  const prior = pairedLetters(visibleEvents(b.w))
  assert.deepEqual(prior.get(first(b).id), { at: 4, text: '刚刚路过你的码头。' })
  assert.ok(!pairedLetters(visibleEvents(b.w).filter((e) => e.id !== initial)).size)
  for (let i = 9; i < 22; i++) advance(split, 1)
  assert.deepEqual(b.w, split)
  await b.reload()
})

test('不提供读信回执。五分钟按我自己投信的时刻算，停收和再开启都不会补发旧信', async () => {
  const s = piers(2, 'card')
  s.to(4)
  const msg = mail(s, '刚刚路过你的码头。')
  assert.doesNotMatch(msg.message, /到达|已读|醒来|分钟|开启|收信/)
  s.to(8)
  const p = s.w.people[target]
  assert.equal(p.relationships[-1], undefined)
  const another = { type: 'write', text: '还有一件事', target }
  const control = structuredClone(s.w)
  control.people[target].mail = null
  const failed = act(s.w, another)
  assert.ok(!failed.ok)
  assert.deepEqual(act(control, another), failed)
  s.to(9)
  s.play('setContact', { target, channel: 'mail', setting: 'off' })
  s.play('setContact', { target, channel: 'mail', setting: 'open' })
  s.to(14)
  assert.equal(first(s), undefined)
  assert.equal(p.relationships[-1].lastMailMemory, 14)
  await s.reload()
})

test('只拆开当前这页有确切寄件人、时间、原信的回信，不从相邻文字和其他联系人的信补全', () => {
  const sent = {
    kind: 'message',
    id: 10,
    target: 0,
    actor: -1,
    at: 0,
    participants: [-1, 0],
    detail: '<b>信</b>',
  }
  const back = {
    kind: 'message',
    id: 11,
    target: -1,
    actor: 0,
    at: 0,
    participants: [-1, 0],
    detail: '今天潮水正好。',
    letterKind: 'reply',
    cause: 10,
  }
  const first = pairedLetters([back, sent]).get(11)
  assert.deepEqual(first, { at: 0, text: '<b>信</b>' })
  first.text = '无关的另一封'
  assert.equal(sent.detail, '<b>信</b>')
  assert.equal(previousLetter(undefined, String), '')
  assert.match(previousLetter({ text: sent.detail, at: 0 }, String), /&lt;b&gt;信&lt;\/b&gt;/)
  for (const patch of [
    { withdrawn: true },
    { target: 1 },
    { participants: [-1, 1] },
    { at: 1 },
    { id: 12 },
    { kind: 'meeting' },
  ]) {
    assert.equal(pairedLetters([back, { ...sent, ...patch }]).size, 0)
  }
  for (const patch of [
    { withdrawn: true },
    { actor: 1 },
    { participants: [0, 1] },
    { at: -1 },
    { id: 10 },
    { letterKind: 'new' },
    { letterKind: undefined },
    { cause: null },
    { kind: 'meeting' },
  ]) {
    assert.equal(pairedLetters([{ ...back, ...patch }, sent]).size, 0)
  }
  assert.equal(letterHeading({ ...back, letterKind: undefined }), '')
})

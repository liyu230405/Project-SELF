import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DAY, sceneAt, visibleEvents, who } from '../next/events.js'
import { sample } from '../next/origin.js'
import { act, advance, contactPause } from '../next/world.js'
import { baseWorld, intervene, pack, parseRecord, restore, startRecord } from '../next/vault.js'
import { openDay } from '../next/visits.js'
import { AFTER_ACTIONS, breakStatus, recentBreak, validAfterAction } from '../next/afterwork.js'
import { filmFrame, setFilmMark } from '../next/film-marks.js'

const epoch = 1798617600000
const target = 0
const now = (w) => epoch + w.min * 60000
function fresh(seed = 0, changes = {}) {
  const draft = { ...sample(), date: '2023-01-03', startMinute: 500, count: 3, ...changes }
  const r = startRecord(draft, epoch, seed)
  const w = baseWorld(r)
  function step(type, args = {}, minutes = 1) {
    advance(w, minutes)
    const result = intervene(r, w, { type, ...args })
    assert.ok(result.ok, type + ' / ' + result.message)
    return result
  }
  function craft(place = '工坊') {
    step('travel', { place })
    step('collect')
    step('make', { item: w.me.bag.find((item) => item.kind === 'material').id })
  }
  function sit(place = '住处', island = w.me.home) {
    if (w.me.place !== place || island !== w.me.island || w.me.away) step('travel', { island, place })
    step('sitDown', { work: recentBreak(w).work.source })
    return recentBreak(w).last
  }
  return { w, r, step, craft, sit }
}
function setup(seed = 0, changes = {}) {
  const run = fresh(seed, changes)
  const { w, step, craft, sit } = run
  craft()
  step('travel', { island: w.islands[1] })
  step('seek')
  sit()
  return run
}
const status = (w) => breakStatus(w, target)
function ask(run) {
  const { w, step } = run
  const { seat, text } = status(w)
  step('askBreak', { target, seat })
  assert.equal(status(w).latest.text, text)
  return status(w).latest
}
function reject(w, ...actions) {
  const before = structuredClone(w)
  for (const a of actions) assert.equal(act(w, a).ok, false, JSON.stringify(a))
  assert.deepEqual(w, before)
}
async function replay({ w, r }) {
  const saved = parseRecord(pack(r, w, now(w)), now(w))
  assert.deepEqual(await restore(saved, now(w)), w)
}

test('只收本人做事、歇息和通信的事件编号，不能指定分身、答案、地点或时间', () => {
  assert.ok(Object.isFrozen(AFTER_ACTIONS))
  const sit = { type: 'sitDown', work: 1 }
  const write = { type: 'askBreak', target, seat: 2 }
  const answer = { type: 'answerBreak', target, question: 3, seat: 4 }
  const close = { type: 'closeBreak', target, question: 3 }
  for (const a of [sit, write, answer, close, { ...close, type: 'declineBreak' }])
    assert.ok(validAfterAction(a))
  const { r, w } = fresh()
  const before = structuredClone(w)
  for (const a of [
    null,
    [],
    {},
    'askBreak',
    { ...sit, actor: -1 },
    { ...sit, target: 0 },
    { ...sit, work: 0 },
    { ...sit, work: true },
    { ...sit, work: 1.1 },
    { ...sit, where: 'table' },
    { ...sit, at: 10 },
    { ...write, target: -1 },
    { ...write, target: -0 },
    { ...write, target: 8 },
    { ...write, text: '代替你选择' },
    { ...write, seat: '1' },
    { ...answer, question: 0 },
    { ...answer, seat: Number.MAX_SAFE_INTEGER + 1 },
    { ...close, actor: 0 },
    { ...close, seat: 4 },
    { ...close, question: NaN },
    { ...close, [Symbol('secret')]: 1 },
    Object.create(answer),
  ]) {
    assert.equal(validAfterAction(a), false)
  }
  assert.equal(status(w), null)
  reject(w, sit, write, answer, close)
  assert.throws(() => intervene(r, w, { ...sit, actor: 0 }))
  assert.throws(() => intervene(r, w, { ...write, target: w.people.length }))
  assert.deepEqual(w, before)
  assert.deepEqual(r.log, [])
})

test('到场才坐下，窗边只在自己家，外岛面包店的手记保留当时的岛。一天只限制那件事的时效', async () => {
  const run = fresh(0, { startMinute: 1435 }),
    { w, craft, step, sit } = run
  craft()
  const work = recentBreak(w).work.source
  const sitNow = { type: 'sitDown', work }
  reject(w, sitNow)
  step('travel', { island: w.islands[1] })
  reject(w, { type: 'travel', place: '住处' })
  step('seek')
  step('travel', { place: '面包店' })
  step('stepAway', { x: 0.1, z: 11.05 })
  assert.equal(recentBreak(w).at, null)
  reject(w, sitNow)
  const seat = sit('面包店', w.islands[1])
  const e = sceneAt(w, seat.id)
  assert.deepEqual([seat.where, seat.island, e.cause, e.breakPose], ['table', w.islands[1], work, 'table'])
  reject(w, sitNow)
  step('travel', { island: w.me.home, place: '住处' })
  assert.equal(recentBreak(w).last.island, w.islands[1])
  const later = structuredClone(w)
  advance(later, seat.at + DAY - later.min)
  assert.equal(status(later).canAsk, false)
  reject(later, { type: 'askBreak', seat: seat.id, target })
  craft()
  const newWork = recentBreak(w).work
  step('travel', { place: '住处' })
  reject(w, sitNow)
  advance(w, newWork.at + DAY - w.min)
  assert.equal(recentBreak(w).work, null)
  reject(w, { ...sitNow, work: newWork.source })
  await replay(run)
})

test('画过的明信片、真正安顿好的苗、开放日做过的手记可以聊，重摆、画面和私人标题不跟信走', async () => {
  const run = fresh(0, { interests: ['种植'] }),
    { w, step, sit, craft } = run
  step('drawCard', {
    version: 0,
    turn: false,
    strokes: [
      {
        color: 3,
        points: [
          [96, 150],
          [208, 69],
          [386, 146],
        ],
      },
    ],
  })
  step('issueCard', { version: 1, title: '带着秘密出走' })
  step('travel', { island: w.islands[1] })
  step('seek')
  sit()
  const q = ask(run)
  assert.match(q.text, /明信片/)
  assert.doesNotMatch(JSON.stringify(q), /带着秘密出走|points|strokes/)
  craft('菜园')
  step('travel', { place: '住处' })
  const item = w.me.bag[0].id
  step('placePot', { item, side: 1 })
  assert.match(sit().text, /窗台/)
  step('takePot', { item })
  step('placePot', { item, side: -1 })
  assert.equal(recentBreak(w).work, null)
  const f = openDay(w)
  advance(w, f.start - w.min)
  step('travel', { place: f.place, island: f.island })
  step('fairPage', { day: f.day, source: 'local', ref: 0, kind: 1, mode: 0, share: false })
  const page = w.events[0]
  assert.equal(recentBreak(w).work.source, page.id)
  assert.match(sit().text, /手记/)
  await replay(run)
})

test('收到问题后，先真实歇息再决定是否寄出；无人能从信箱查读信、此刻的地方或私事', async () => {
  for (const [seed, outcome] of [
    [0, 'table'],
    [2, 'window'],
    [5, null],
    [1, undefined],
  ]) {
    const run = setup(seed),
      { w } = run,
      p = w.people[target]
    const q = ask(run)
    const mailed = status(w)
    assert.equal(mailed.canAsk, false)
    assert.equal(sceneAt(w, q.source, 1), null)
    assert.equal(sceneAt(w, q.source, target), null)
    const original = sceneAt(w, q.source)
    assert.equal(who(w, target).place, '')
    assert.equal(p.breakLetter, undefined)
    assert.equal(setFilmMark(w, target, q.source), false)
    while (w.min < q.expires && !status(w).latest.answer) {
      assert.deepEqual(status(w), mailed)
      advance(w, Math.min(q.expires, p.nextAt) - w.min)
    }
    const { answer } = status(w).latest
    assert.equal(answer?.where, outcome)
    assert.equal(status(w).pending, false)
    const heard = p.breakLetter
    assert.equal(sceneAt(w, q.source, target).cause, null)
    assert.equal(sceneAt(w, q.source, target).detail, q.text)
    assert.deepEqual(sceneAt(w, q.source), original)
    assert.ok(heard.tried && heard.at >= q.opened + 15 && heard.first.at > heard.at)
    const pause = sceneAt(w, heard.first.id, 'all')
    assert.equal(pause.breakPose, heard.first.result)
    assert.equal(sceneAt(w, pause.id), null)
    if (!answer) {
      assert.equal(w.min, q.expires)
      assert.equal(status(w).latest.closed, undefined)
    } else {
      assert.ok(!p.sleeping && p.place !== pause.place && answer.at >= pause.at + 60)
      const e = sceneAt(w, answer.id)
      assert.equal(e.detail, answer.text)
      assert.equal(e.cause, q.source)
      assert.equal(e.place, '码头')
      assert.equal(sceneAt(w, e.id, 1), null)
      assert.equal(filmFrame(w, target, e), null)
      assert.equal(setFilmMark(w, target, e.id), false)
      if (outcome === null) {
        assert.doesNotMatch(answer.text, /长桌|独自|窗边/)
        assert.equal(p.relationships[-1].sharedBreak, undefined)
      } else {
        assert.equal(outcome, heard.first.where)
        if (outcome === 'table') assert.match(answer.text, /长桌.*想/)
        else if (answer.text.includes('肩背')) assert.equal(pause.breakPose, 'helped')
      }
    }
    await replay(run)
  }
})

test('一封问句不会把对方带去长桌，也不会改变一周的真实歇息、感受和学到的事', () => {
  const choices = (w) =>
    w.events
      .filter((e) => e.actor === target && e.breakPose)
      .map(({ at, island, place, breakPose, detail }) => ({ at, island, place, breakPose, detail }))
  const lessons = (w) =>
    w.people[target].lessons.filter((l) => l.id === 'unwind').map(({ eventId, ...l }) => l)
  for (let seed = 0; seed < 12; seed++) {
    const run = setup(seed),
      { w } = run,
      other = structuredClone(w)
    const q = ask(run)
    const selected = recentBreak(w)
    assert.equal(selected.last.used, q.source)
    reject(
      w,
      { type: 'askBreak', seat: selected.last.id, target },
      { type: 'declineBreak', target, question: q.source },
    )
    advance(w, 7 * DAY - 1)
    advance(other, w.min - other.min)
    assert.ok(choices(w).length)
    assert.deepEqual(choices(w), choices(other))
    assert.deepEqual(lessons(w), lessons(other))
    assert.equal(status(other).latest, null)
  }
})

test('撤回等回复和主动提出暂停都不会撤销已寄出的原话，重开通讯不会复活问句或缩短七天间隔', async () => {
  for (const intent of ['close', 'space', 'quiet']) {
    const run = setup(),
      { w, step, sit, craft } = run
    const q = ask(run)
    advance(w, 60)
    const trust = w.people[target].relationships[-1].trust
    if (intent === 'close') {
      step('closeBreak', { target, question: q.source })
      assert.equal(sceneAt(w, w.seq, target), null)
    } else {
      step('write', { target, intent, text: '我想先安静一下。' })
      assert.equal(contactPause(w, target).intent, intent)
      advance(w, DAY)
      step('write', { target, intent: 'resume', text: '可以恢复联络了。' })
      assert.equal(contactPause(w, target), null)
    }
    assert.equal(sceneAt(w, q.source).detail, q.text)
    assert.equal(status(w).latest.closed, intent === 'close' ? 'withdraw' : 'pause')
    reject(w, { type: 'closeBreak', target, question: q.source })
    advance(w, q.expires - w.min)
    assert.equal(status(w).latest.answer, undefined)
    craft()
    const seat = sit().id
    reject(w, { type: 'askBreak', target, seat })
    assert.equal(status(w).nextAt, q.opened + 7 * DAY)
    assert.equal(w.people[target].relationships[-1].trust, trust)
    await replay(run)
  }
})

function incoming() {
  const run = setup(),
    { w, step } = run,
    p = w.people[target]
  step('write', { target, text: '我做了枚书签，给你捎个好。' })
  while (!status(w).latest && w.min < 7 * DAY) advance(w, p.nextAt - w.min)
  const q = status(w).latest
  assert.equal(q.from, target)
  assert.equal(q.where, p.recentBreak.where)
  assert.ok(q.opened >= p.recentBreak.at + 60)
  assert.equal(sceneAt(w, q.source).cause, null)
  assert.equal(sceneAt(w, q.source, target).cause, p.recentBreak.id)
  assert.equal(status(w).canAnswer, false)
  return run
}

test('对方主动写来时，可以不回、悄悄收好或直说不聊。没有自动答复或催问，私下收好不改变他的选择', async () => {
  const sent = (w) =>
    visibleEvents(w)
      .filter((e) => e.actor === target && ['message', 'meeting'].includes(e.kind))
      .map(({ at, detail }) => [at, detail])
  const run = incoming(),
    { w, step } = run
  const question = status(w).latest.source
  const silent = structuredClone(w),
    refused = structuredClone(w)
  step('closeBreak', { target, question })
  assert.equal(status(w).latest.closed, 'putAway')
  assert.equal(sceneAt(w, w.seq, target), null)
  assert.equal(act(refused, { type: 'declineBreak', target, question }).outcome, 'declined')
  assert.equal(status(refused).latest.answer.where, null)
  const decline = refused.seq
  assert.equal(sceneAt(refused, decline, target), null)
  const trust = w.people[target].relationships[-1].trust
  for (const state of [w, silent, refused]) {
    advance(state, status(state).latest.opened + 14 * DAY - state.min)
    assert.equal(status(state).latest.source, question)
    assert.equal(status(state).pending, false)
    reject(state, { type: 'declineBreak', target, question }, { type: 'closeBreak', target, question })
    assert.equal(state.people[target].relationships[-1].trust, trust)
  }
  assert.deepEqual(sent(w), sent(silent))
  assert.equal(sceneAt(refused, decline, target).cause, question)
  assert.equal(status(w).latest.answer, undefined)
  assert.equal(status(silent).latest.answer, undefined)
  assert.equal(status(silent).latest.closed, undefined)
  await replay(run)
})

test('答复只用来问以后的新一回，明确预览，不能沿用、改词或同一条转寄给第二人', async () => {
  const run = incoming(),
    { w, step, craft, sit } = run
  const question = status(w).latest.source
  const answer = { type: 'answerBreak', target, question }
  reject(w, { ...answer, seat: recentBreak(w).last.id })
  craft()
  const seat = sit('面包店').id
  const preview = status(w)
  assert.ok(preview.canAnswer && !preview.canAsk)
  assert.equal(preview.seat, seat)
  reject(
    w,
    { ...answer, seat, question: question + 1 },
    { ...answer, seat: seat + 1 },
    { ...answer, seat, text: '替他决定' },
  )
  step('answerBreak', { target, question, seat })
  const reply = status(w).latest.answer
  assert.equal(reply.text, preview.text)
  assert.equal(reply.where, 'table')
  assert.equal(sceneAt(w, reply.id, target), null)
  assert.equal(recentBreak(w).last.used, reply.id)
  step('travel', { island: w.islands[2] })
  step('seek')
  reject(w, { ...answer, seat }, { type: 'askBreak', target: 1, seat })
  advance(w, DAY)
  assert.equal(w.people[target].receivedAnswer, reply.id)
  assert.equal(sceneAt(w, reply.id, target).cause, question)
  await replay(run)
})

test('十一周后仍有第一条、第一次真正有回应的信和最近几次。只对照对方自己说过的话', async () => {
  const run = setup(1),
    { w, craft, sit } = run
  const first = ask(run)
  const earliest = recentBreak(w).last
  const replies = []
  for (let week = 0; week <= 10; week++) {
    advance(w, status(w).nextAt - 5 - w.min)
    const q = status(w).latest
    replies.push(q)
    if (week === 10) break
    craft()
    sit(week % 2 ? '住处' : '面包店')
    assert.ok(status(w).canAsk)
    ask(run)
  }
  assert.equal(replies[0].answer, undefined)
  const told = replies.filter((q) => q.answer?.where)
  assert.doesNotMatch(told[0].answer.text, /上回/)
  assert.equal(told[0].answer.where, told[1].answer.where)
  assert.match(told[1].answer.text, /上回.*一样/)
  assert.notEqual(told[1].answer.where, told[2].answer.where)
  assert.match(told[2].answer.text, /上回.*换/)
  const { latest, history } = status(w)
  assert.equal(history.length, 8)
  assert.deepEqual(history.at(-1), first)
  assert.deepEqual(history.at(-2), told[0])
  assert.deepEqual(history.slice(0, 6), replies.slice(-6).reverse())
  const { notes } = recentBreak(w)
  assert.equal(notes.length, 11)
  assert.deepEqual(notes.map(note => note.pauseNo), [11,10,9,8,7,6,5,4,3,2,1])
  assert.deepEqual(notes.at(-1), earliest)
  latest.text = history.at(-1).text = notes.at(-1).text = '尝试覆盖旧信'
  assert.deepEqual(status(w).latest, replies.at(-1))
  assert.deepEqual(status(w).history.at(-1), first)
  assert.deepEqual(recentBreak(w).notes.at(-1), earliest)
  await replay(run)
})

test('趁对方熟睡时寄出又收好的话，后来也没有被拆开。发信人看不出谁读过', async () => {
  for (const withdraw of [true, false]) {
    const run = setup(1, { startMinute: 120 })
    const { w, step } = run
    const q = ask(run)
    const before = sceneAt(w, q.source)
    assert.ok(w.people[target].sleeping)
    assert.ok(!('sealedBreak' in before))
    assert.equal(sceneAt(w, q.source, target), null)
    if (withdraw) step('closeBreak', { target, question: q.source })
    advance(w, DAY)
    const p = w.people[target]
    assert.equal(p.breakLetter?.source, withdraw ? undefined : q.source)
    assert.equal(sceneAt(w, q.source, target)?.detail, withdraw ? undefined : q.text)
    assert.deepEqual(sceneAt(w, q.source), before)
    assert.equal(
      p.memory.some((m) => m.id === q.source),
      !withdraw,
    )
    await replay(run)
  }
})

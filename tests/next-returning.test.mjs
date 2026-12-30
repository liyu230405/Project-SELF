import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DAY } from '../next/events.js'
import { sample } from '../next/origin.js'
import { act, advance, sceneAt } from '../next/world.js'
import { baseWorld, startRecord } from '../next/vault.js'
import { dateStatus, deliveredToMe, elapsedText, whileAway } from '../next/returning.js'

const epoch = 1798617600000
const summary = (w) => whileAway(w, w.min, (at) => '第' + at + '分钟')
function expectAction(w, type, fields) {
  const result = act(w, { type, ...fields })
  assert.ok(result.ok, result.message)
  return result
}
function voyage(seed = 1, settings = {}) {
  const w = baseWorld(startRecord({ ...sample(), date: '2023-01-02', ...settings }, epoch, seed))
  expectAction(w, 'travel', { island: '南栖' })
  expectAction(w, 'greet', { target: 0 })
  return w
}
function promise() {
  const w = voyage()
  const res = expectAction(w, 'invite', { target: 0, at: 15, place: '码头' })
  assert.equal(res.outcome, 'accepted')
  return w
}

test('按天显示跨周时长，不把赴约打招呼当成发来一条信，也不把我的回话算对方来信', () => {
  assert.equal(elapsedText(8 * 60), '8 小时')
  assert.equal(elapsedText(7 * DAY), '7 天')
  assert.equal(elapsedText(20 * DAY + 1), '20 天 1 分钟')
  const w = promise()
  advance(w, 9)
  assert.match(summary(w).text, /第15分钟.*南栖的码头/)
  advance(w, 6)
  const greeting = w.events.find((e) => e.verb === '如约相见')
  assert.ok(greeting)
  assert.equal(deliveredToMe(greeting), false)
  assert.match(summary(w).text, /南栖的码头见到了阿澜/)
  assert.doesNotMatch(summary(w).text, /消息/)
  expectAction(w, 'write', { target: 0, text: '谢谢。', intent: 'quiet' })
  assert.equal(deliveredToMe(sceneAt(w, w.seq)), false)
})

test('抵达时停收邀约，稍后恢复仍只能看日历。收到消息的对照组可以从自己读过的信得知', () => {
  const w = promise()
  expectAction(w, 'travel', { island: w.me.home })
  const received = structuredClone(w)
  expectAction(w, 'setContact', { target: 0, channel: 'visit', setting: 'off' })
  advance(w, 16)
  advance(received, 16)
  assert.ok(w.me.appointments[0].arrived && received.me.appointments[0].arrived)
  assert.equal(dateStatus(w, w.me.appointments[0]), '到了约定时间')
  const first = summary(w)
  assert.doesNotMatch(first.text, /已到|等你|写来/)
  assert.match(first.text, /第45分钟/)
  expectAction(w, 'setContact', { target: 0, channel: 'visit', setting: 'open' })
  assert.deepEqual(summary(w), first)
  assert.equal(dateStatus(received, received.me.appointments[0]), '有抵达消息')
  assert.match(summary(received).text, /阿澜写来说已到南栖的码头/)
  assert.doesNotMatch(JSON.stringify(first), /source|target|arrived|trust/)
})

test('离线回来优先看一张仍然可以回答的邀请，阅读不会改变真实日程', () => {
  const w = voyage(0, { date: '2023-01-03', overrides: { social: 85, empathy: 65, autonomy: 15 } })
  expectAction(w, 'travel', { island: w.me.home })
  advance(w, 1510)
  const before = structuredClone(w)
  const s = summary(w)
  assert.equal(s.action, 'contacts')
  assert.match(s.text, /阿澜约你.*面包店.*可以答复/)
  assert.deepEqual(w, before)
})

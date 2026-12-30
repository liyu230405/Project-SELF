import { test } from 'node:test'
import assert from 'node:assert/strict'
import { framePace } from '../next/frame-pace.js'

const live = { mode: 'play' }
const still = { ...live, still: true }
const walk = { ...still, moving: true }
const film = { mode: 'watch' }

test('停在码头读信时，背景不反复重画。关信、看片和真正走路不受静止间隔限制', () => {
  for (const software of [true, false]) {
    const clock = framePace(software)
    const idle = clock.plan(0, live)
    assert.ok(idle.interval >= 50)
    clock.drawn(0)
    assert.equal(clock.plan(13, { ...live, paused: true }).interval, Infinity)
    assert.equal(clock.plan(14400000, still).interval, Infinity)
    const move = clock.plan(14400017, walk)
    assert.ok(move.starting)
    assert.equal(move.interval, 16)
    assert.equal(clock.plan(14400034, walk).starting, false)
    assert.equal(clock.plan(14400051, film).interval, 16)
    assert.equal(clock.plan(14400068, { ...film, still: true }).interval, 16)
  }
})

test('停止移动后镜头有时间跟上。回静止的那一帧必须能恢复全分辨率', () => {
  const clock = framePace(true)
  clock.plan(50, walk)
  const near = clock.plan(580, still)
  assert.ok(near.settling)
  assert.equal(near.interval, 16)
  const rest = clock.plan(650, still)
  assert.ok(rest.stopping)
  assert.equal(rest.interval, Infinity)
  assert.ok(!rest.settling)
  assert.ok(!clock.plan(670, still).stopping)
  const next = clock.plan(680, walk)
  assert.ok(next.starting && next.settling)
  assert.equal(next.interval, 16)
})

test('只采样绘制后的下一次回调。主动等海浪、一次长帧和打开对话框都不能触发持续降质', () => {
  const clock = framePace(false)
  for (let now = 0; now < 50000; now += 1000) {
    clock.drawn(now)
    assert.ok(!clock.plan(now + 16, live).slow)
    assert.ok(!clock.plan(now + 320, live).slow)
    assert.ok(!clock.plan(now + 990, live).slow)
  }
  clock.drawn(50000)
  assert.ok(!clock.plan(50999, live).slow)
  for (let i = 0; i < 100; i++) {
    clock.drawn(51000 + i * 1000)
    assert.ok(!clock.plan(51300 + i * 1000, { ...live, paused: true }).slow)
  }
})

test('即使渲染器名称不明，也能通过持续的慢帧调整预算。连续顺畅后恢复，软件设备不当成硬件', () => {
  for (const software of [true, false]) {
    const clock = framePace(software)
    for (let n = 0; n < 8; n++) {
      clock.drawn(n * 100)
      clock.plan(n * 100 + 75, live)
    }
    const slow = clock.plan(888, live)
    assert.equal(slow.slow, true)
    assert.equal(slow.interval, 125)
    assert.equal(clock.plan(900, walk).interval, 16)
    for (let n = 0; n < 24; n++) {
      clock.drawn(1000 + n * 17)
      clock.plan(1016 + n * 17, walk)
    }
    assert.equal(clock.plan(1500, live).slow, software)
    assert.equal(clock.plan(2500, live).interval, software ? 125 : 50)
  }
})

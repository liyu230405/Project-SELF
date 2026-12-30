import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { breakArt } from '../next/break-art.js'
import { paletteFor } from '../next/scenery-village.js'
import { COATS, SKINS } from '../next/origin.js'

const weatherTypes = ['晴朗', '海风', '多云', '小雨', '浓雾']
const poses = ['window', 'table', 'wish', 'water', 'helped', 'cost']
const view = Object.freeze({ pose: 'window', weather: '晴朗', seed: 7, minute: 976 })
const placed = Object.freeze({ id: 'close-up' })
const still = (changes = {}) => breakArt({ ...view, ...changes }, placed)

function verify(svg, seen = new Set()) {
  assert.match(svg, /^<svg class="break-art.*viewBox="0 0 500 316".*<\/svg>$/s)
  assert.doesNotMatch(svg, /\b(?:NaN|undefined|Infinity)\b|<script|<image|<foreignObject|\shref=|\son\w+=/i)
  const ids = Array.from(svg.matchAll(/ id="([^"]+)"/g), (m) => m[1])
  for (const id of ids) {
    assert.match(id, /^ba-[a-z0-9-]+$/)
    assert.ok(!seen.has(id))
    seen.add(id)
  }
  for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(ref))
}

// One missing separator used to make all six rules on the page invisible.
// Parse just the path commands used by this illustration, without a DOM.
function verifyPaths(svg) {
  const arity = { M: 2, L: 2, V: 1, H: 1, C: 6, Q: 4, T: 2, S: 4, A: 7, Z: 0 }
  for (const [, d] of svg.matchAll(/<path d="([^"]+)"/g)) {
    for (const [, command, numbers] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
      const count = arity[command.toUpperCase()]
      const args = numbers.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []
      if (count === 0) assert.equal(args.length, 0, d)
      else assert.ok(args.length > 0 && args.length % count === 0, d)
    }
  }
}

test('本人只在坐下后合上手记，旧页不会重演收笔动作，也不会泄露信件或当前住处', () => {
  for (const pose of ['window', 'table']) {
    const state = Object.freeze({ ...view, pose, resting: true })
    const preview = still({ pose })
    const history = breakArt(state, placed)
    const first = breakArt(state, { ...placed, enter: true })
    verify(preview)
    verify(history)
    verify(first)
    verifyPaths(first)
    assert.match(preview, /手记还摊着/)
    assert.match(preview, /break-opened/)
    assert.doesNotMatch(preview, /break-closed|break-settle/)
    assert.match(history, /手记已经合上/)
    assert.match(history, /break-closed/)
    assert.doesNotMatch(history, /break-opened|break-settle/)
    assert.match(first, /break-settle/)
    assert.match(first, /class="break-opened" display="none"/)
    assert.equal(
      history,
      still({
        ...state,
        island: '私名',
        target: 4,
        people: [2, 3],
        text: '未寄出的文字',
        weatherNow: '小雨',
        sill: { height: 20 },
      }),
    )
  }
})

test('望门、喝水、留有烦恼和放松各有一双手。片段不自动带出手记、收件人或同桌者', () => {
  const films = new Set()
  for (const pose of poses.slice(2)) {
    const snapshot = Object.freeze({ ...view, pose })
    const svg = breakArt(snapshot, placed)
    verify(svg)
    verifyPaths(svg)
    assert.equal(
      svg,
      breakArt(
        { ...snapshot, people: ['某人'], mail: '别告诉他', resting: true },
        { ...placed, enter: true },
      ),
    )
    assert.doesNotMatch(svg, /break-settle|break-closed|break-opened|手记|某人|别告诉他|交谈/)
    films.add(svg.replace(/aria-label="[^"]*"/, ''))
  }
  assert.equal(films.size, 4)
  for (const skin of SKINS) {
    for (const coat of COATS) {
      const svg = still({ pose: 'water', look: { skin, coat } })
      assert.ok(svg.includes(skin) && svg.includes(coat))
    }
  }
})

test('过去的岛决定店篷配色。天气来自同一时刻，夜里、晨昏和日间各自成立', () => {
  for (const seed of [0, 1, 2, 3, 37, 0xffffffff]) {
    const shade = '#' + paletteFor(seed).canopy.toString(16).padStart(6, '0')
    for (const pose of ['table', 'wish']) assert.ok(still({ pose, seed }).includes(shade))
  }
  for (const pose of poses) {
    const weatherSeries = new Set()
    for (const weather of weatherTypes) {
      const cycles = new Set()
      for (const minute of [0, 285, 350, 385, 720, 1080, 1190, 1439]) {
        const svg = still({ pose, weather, minute })
        verify(svg)
        assert.equal(svg.includes('class="break-rain"'), weather === '小雨')
        cycles.add(svg)
      }
      assert.ok(cycles.size >= 4)
      weatherSeries.add(still({ pose, weather }).replace(/aria-label="[^"]*"/, ''))
    }
    assert.equal(weatherSeries.size, 5)
  }
})

test('多张画并置时使用独立的纹理、渐变和标签。缺失的历史不能猜成窗边一刻', () => {
  const seen = new Set()
  for (const id of [null, undefined, 1, '蓝 · 1', '蓝 · 2', '_20', ' ', '🪟', '-', '3?'])
    verify(breakArt(view, { id }), seen)
  const payload = '"><script>alert(0)</script>&'
  const escaped = breakArt(
    { ...view, pose: 'water', look: { coat: payload, skin: payload } },
    { id: payload, label: payload },
  )
  assert.match(escaped, /aria-label="&quot;&gt;&lt;script&gt;alert\(0\)&lt;\/script&gt;&amp;"/)
  verify(escaped, seen)
  assert.match(breakArt(view, { label: '' }), /aria-hidden="true"/)
  for (const invalid of [
    null,
    {},
    ...[
      { pose: 'prototype' },
      { pose: 'chat' },
      { pose: null },
      { minute: -1 },
      { minute: 1440 },
      { minute: '34' },
      { minute: 100.5 },
      { seed: {} },
      { weather: '不存在' },
    ].map((x) => ({ ...view, ...x })),
  ]) {
    assert.equal(breakArt(invalid), '')
  }
})

test('减弱动效时直接显示结果，按下按钮无需等待动画', () => {
  const css = readFileSync(new URL('../next/break-art.css', import.meta.url), 'utf8')
  const before = css.split('@media')[0]
  assert.doesNotMatch(before, /animation:|transition:/)
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*no-preference\)/)
  assert.match(css, /\.break-art\.break-settle \.break-opened\s*{\s*display:\s*inline/)
  assert.doesNotMatch(css.slice(css.indexOf('@keyframes')), /\banimation\s*:/)
})

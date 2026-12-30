import { test } from 'node:test'
import assert from 'node:assert/strict'
import { knotArt, boatTransform } from '../next/knot-art.js'
import { MAX_LENGTH, knotInk, knotPoint, tryRoute } from '../next/knot-course.js'
import { inkArt, turnInk, INK_COLORS } from '../next/ink.js'
import { DEMO_INK } from '../next/sketches.js'

const straight = { left: 135, right: 135, anchor: 240, color: 1 }
const dots = (...xs) => xs.map((x, i) => ({ color: i % 6, points: [[x, 135]] }))
function draw(ink, pose = straight, state = {}) {
  return knotArt({ ink, pose, route: tryRoute(pose, ink), ...state })
}
const crossings = (svg) => Array.from(svg.matchAll(/data-knot-crossing="(\w+)"/g), (m) => m[1])
function boat(svg) {
  const group = Array.from(svg.matchAll(/<g data-knot-boat="" transform="([^"]+)"/g))
  assert.equal(group.length, 1)
  return group[0][1]
}

test('每张底纸原样铺在同一坐标系。并排试船不用外部资源，也不改变纸和摆法', () => {
  const full = dots(...Array.from({ length: 32 }, (_, i) => i * 15))
  for (const ink of [[], DEMO_INK, turnInk(DEMO_INK), full]) {
    const frame = { ink, pose: straight, route: tryRoute(straight, ink) }
    const before = structuredClone(frame)
    const svg = knotArt(frame)
    assert.match(svg, /^<svg class="knot-art" viewBox="0 0 480 300" width="100%" aria-hidden="true"/)
    assert.ok(svg.includes(inkArt(ink).replace('width="100%"', 'width="480" height="300"')))
    assert.doesNotMatch(
      svg,
      /NaN|Infinity|undefined|url\(|\s(?:id|href|on\w+)=|<(?!\/?(?:svg|g|path|circle|rect)\b)/i,
    )
    assert.equal(knotArt(frame), svg)
    assert.deepEqual(frame, before)
  }
  assert.equal(
    knotArt({
      ink: [{ color: 1, points: [[25, '<script>']] }],
      pose: straight,
      route: tryRoute(straight, []),
    }),
    '',
  )
})

test('放船只需移动同一个船身。两个转折前后和靠岸时的坐标都取自实线', () => {
  const pose = { ...straight, left: 95, right: 175, anchor: null }
  const scene = draw(DEMO_INK, pose)
  for (const x of [25, 42.5, 159.8, 160, 160.2, 231.051, 319.99, 320, 320.01, 455]) {
    const transform = boatTransform(pose, x)
    const [, u, v] = transform.match(/^translate\(([\d.]+) ([\d.]+)\)/)
    const [, y] = knotPoint(pose, x)
    assert.ok(Math.abs(+u - x) < 0.001 && Math.abs(+v - y) < 0.001)
    const next = draw(DEMO_INK, pose, { x })
    assert.equal(boat(next), transform)
    assert.equal(next, scene.replace(boat(scene), transform))
  }
  assert.equal(boat(draw(DEMO_INK, pose, { done: true })), boatTransform(pose, 455))
})

test('同一张纸留锚少一座桥。首处缺桥和后续缺桥分开标记，停在东岸也可能未过桥', () => {
  const free = { ...straight, anchor: null }
  const stopped = draw(DEMO_INK, straight, { done: true })
  assert.deepEqual(crossings(stopped), ['bridge', 'stop'])
  assert.equal(boat(stopped), boatTransform(straight, 305))
  const passed = draw(DEMO_INK, free, { done: true })
  assert.deepEqual(crossings(passed), ['bridge', 'bridge'])
  assert.doesNotMatch(passed, /data-knot-anchor/)
  assert.deepEqual(crossings(draw(dots(80, 144, 198, 300, 390), free)), [
    'bridge',
    'bridge',
    'stop',
    'miss',
    'miss',
  ])
  const edge = draw(dots(100, 321, 463), free, { done: true })
  assert.equal(boat(passed), boat(edge))
  assert.deepEqual(crossings(edge), ['bridge', 'bridge', 'stop'])
  assert.deepEqual(crossings(draw([], straight)), [])
})

test('梳齿般密集的墨迹也只凸显第一处停点，后面的缺口各留一记', () => {
  const ink = Array.from({ length: 31 }, (_, i) => {
    const x = 25 + i * 14
    return {
      color: i % 6,
      points: [
        [x, 127],
        [x + 3, 72],
        [x + 7, 127],
      ],
    }
  })
  const svg = draw(ink, straight, { done: true })
  assert.deepEqual(crossings(svg), ['bridge', 'stop', ...Array(60).fill('miss')])
  assert.equal(boat(svg), boatTransform(straight, 32))
})

test('留锚紧贴桩时，挂件让出桩头，命中点仍在纸内，挂绳和落印同源', () => {
  const ink = dots(54, 168)
  for (const [color, anchor] of [65, 159, 160, 240, 320, 415].entries()) {
    for (const y of [24, 135, 210, 232, 233, 274]) {
      const pose = { left: y, right: y, anchor, color }
      const svg = draw(ink, pose, { done: true })
      const [, a, b, x, v] = svg.match(
        /data-knot-anchor="" data-x="(\d+)" data-y="(\d+)" transform="translate\((\d+) (\d+)\)"/,
      )
      assert.deepEqual([+x, +v], knotInk(pose)[1].points[0])
      assert.equal(+a, anchor)
      assert.ok(+b >= 20 && +b <= 280)
      assert.ok(svg.includes(INK_COLORS[color]))
      for (const [side, at] of [
        ['left', 160],
        ['right', 320],
      ]) {
        assert.ok(svg.includes(`data-knot-peg="${side}" transform="translate(${at} ${y})"`))
        if (Math.abs(at - anchor) < 20) assert.ok(Math.abs(+b - y) >= 45)
      }
    }
  }
  assert.equal(boat(draw(ink, { ...straight, anchor: 160 }, { done: true })), boatTransform(straight, 160))
})

test('绳子短时实线只铺到绳尾，不给无法起航的摆法挂桥', () => {
  for (const [left, right] of [
    [274, 24],
    [24, 274],
    [186, 251],
  ]) {
    const pose = { ...straight, left, right }
    const scene = draw(DEMO_INK, pose)
    assert.deepEqual(crossings(scene), [])
    assert.equal(boat(scene), boatTransform(pose, 25))
    const [, x, y] = scene.match(/d="M25 135L160 \d+L320 \d+L([\d.]+) ([\d.]+)"/)
    const length =
      Math.hypot(135, left - 135) + Math.hypot(160, right - left) + Math.hypot(+x - 320, +y - right)
    assert.ok(+x < 455 && Math.abs(length - MAX_LENGTH) < 0.001)
  }
})

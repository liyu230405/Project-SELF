import { test } from 'node:test'
import assert from 'node:assert/strict'
import { INK_COLORS, inkArt, turnInk, validateInk } from '../next/ink.js'

const stroke = () => ({ color: 3, points: [[0, 0], [101, 85], [480, 300]] })
const page = n => Array.from({ length: n }, stroke)

test('留白是完整的纸，单点是墨点，色号和四角均可使用', () => {
  assert.equal(validateInk([]), true)
  assert.equal(validateInk([], 0), true)
  assert.equal(validateInk(page(1), 0), false)
  assert.equal(new Set(INK_COLORS).size, 6)
  for (let color = 0; color <= 5; color++) {
    const dot = [{ color, points: [[0, 300]] }]
    assert.equal(validateInk(dot), true)
    assert.match(inkArt(dot), /<circle cx="0" cy="300"/)
    assert.ok(inkArt(dot).includes(INK_COLORS[color]))
  }
  assert.equal(validateInk([{ color: 0, points: [[480, 0], [0, 300]] }]), true)
})

test('八笔底稿和二十四笔续作分开计数，整张上限三十二笔，每笔至多六十四点', () => {
  const full = Array.from({ length: 32 }, () => ({
    color: 1,
    points: Array.from({ length: 64 }, (_, i) => [2 * i, i]),
  }))
  assert.equal(validateInk(full.slice(0, 8)), true)
  assert.equal(validateInk(full.slice(0, 9)), false)
  assert.equal(validateInk(full.slice(8), 24), true)
  assert.equal(validateInk(full.slice(7), 24), false)
  assert.equal(validateInk(full, 32), true)
  assert.equal(validateInk([...full, stroke()], 99), false)
  assert.match(inkArt(full), /^<svg/)
  full[31].points.push([0, 0])
  assert.equal(validateInk(full, 32), false)
  for (const bad of [-1, 1.2, '8', Infinity, NaN, null]) assert.equal(validateInk([], bad), false)
})

test('空笔、小数、越界、缺项、非数组、稀疏数组和附带字段均拒绝', () => {
  for (const bad of [undefined, '3', -1, 6, 4.2, null, {}, Infinity, NaN]) {
    assert.equal(validateInk([{ ...stroke(), color: bad }]), false)
  }
  for (const points of [
    null, '', {}, [], new Array(1), [null], [new Array(2)], [[0]], [[0, 0, 0]],
    [[-1, 0]], [[0, -1]], [[481, 0]], [[0, 301]], [[NaN, 3]], [[0, Infinity]],
    [[1, null]], [[1.5, 0]], [[0, 0.5]], [[false, 0]], [['1', 23]],
    [Object.assign([1, 1], { tool: 1 })], Object.assign([[0, 0]], { x: 3 }),
  ]) assert.equal(validateInk([{ color: 0, points }]), false)
  for (const bad of [
    undefined, null, '[]', {}, { 0: stroke(), length: 1 }, new Array(1), [null],
    [{ color: 1 }], [{ points: [[0, 0]] }], [{ ...stroke(), author: 0 }],
    Object.assign(page(1), { title: '纸' }), [Object.assign(stroke(), { [Symbol('x')]: 1 })],
    [Object.defineProperty(stroke(), 'other', { value: 2 })],
  ]) assert.equal(validateInk(bad), false)
})

test('反向围绕纸心旋转半圈，重转恢复原稿，各自保留独立的点', () => {
  const paper = page(1)
  const turned = turnInk(paper)
  assert.deepEqual(turned, [{ color: 3, points: [[480, 300], [379, 215], [0, 0]] }])
  assert.deepEqual(turnInk(turned), paper)
  turned[0].points[0][0] = 30
  assert.deepEqual(paper, page(1))
  assert.deepEqual(turnInk([]), [])
})

test('静态纸面可在无 DOM 的环境渲染，透明留白没有笔迹，拒绝非法 SVG 输入', () => {
  const sheet = inkArt(page(1))
  assert.equal(inkArt(page(1)), sheet)
  assert.match(sheet, /viewBox="0 0 480 300"/)
  assert.doesNotMatch(sheet, /<text|<image|<script|<foreignObject|\bid="/)
  assert.match(inkArt([], { paper: false }), /^<svg[^>]*><\/svg>$/)
  assert.doesNotMatch(inkArt(page(1), { paper: false }), /<rect/)
  for (const bad of [[{ color: 0, points: [['0"/><script>', 0]] }], [{ ...stroke(), color: 'red' }], page(33)]) {
    assert.throws(() => inkArt(bad), TypeError)
    assert.throws(() => turnInk(bad), TypeError)
  }
})

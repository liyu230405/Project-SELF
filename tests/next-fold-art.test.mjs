import assert from 'node:assert/strict'
import { test } from 'node:test'
import { foldArt } from '../next/fold-art.js'

const kinds = ['letter', 'blank', 'window', 'table', 'display', 'make', 'sill']

test('来信、空白与五类亲历各有一幅小印。翻回来时不读别处的资料', () => {
  const prints = new Set()
  const other = new Proxy({}, { get: () => assert.fail('不应读取人物或世界') })
  for (const kind of kinds) {
    const svg = foldArt(kind)
    assert.equal(svg, foldArt(kind, other))
    assert.match(svg, /^<svg class="fold-art" viewBox="0 0 400 104" width="100%" .*<path .*<\/svg>$/s)
    assert.match(svg, /aria-hidden="true" focusable="false"/)
    assert.match(svg, /<g class="fold-motif">/)
    assert.doesNotMatch(
      svg,
      /[\u4e00-\u9fff]|NaN|Infinity|undefined|url\(|\s(?:id|role|href|style|on\w+)=|<(?!\/?(?:svg|g|path|circle)\b)/i,
    )
    prints.add(svg)
  }
  assert.equal(prints.size, kinds.length)
})

test('不认识的纸面与误传的事件留空，不取名称、不补成信件', () => {
  for (const value of [
    null,
    undefined,
    '',
    ' window',
    'letter"',
    'table<script>',
    'constructor',
    '__proto__',
    'toString',
    true,
    1,
    Symbol('sill'),
    ['display'],
    { kind: 'make' },
    new String('letter'),
    { toString: () => assert.fail('不应尝试转为名称') },
  ])
    assert.equal(foldArt(value), '')
})

test('夹页笔画指令完整，避免浏览器只绘制断笔前的部分', () => {
  const arity = { M: 2, L: 2, H: 1, V: 1, Q: 4, T: 2, C: 6, S: 4, A: 7, Z: 0 }
  for (const kind of kinds) {
    for (const [, d] of foldArt(kind).matchAll(/<path d="([^"]+)"/g)) {
      assert.match(d, /^M[-0-9 .,MLHVQTCSAZ]+$/i)
      for (const [, op, rest] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
        const size = arity[op.toUpperCase()]
        const n = rest.match(/-?(?:\d+\.?\d*|\.\d+)/g)?.length ?? 0
        assert.ok(size === 0 ? !n : n && n % size === 0, d)
      }
    }
  }
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fairArt, fairMarkArt } from '../next/fair-art.js'
import { fairKit } from '../next/fair-kit.js'

const places = ['图书馆', '菜园', '工坊', '海边', '电台', '灯塔', '面包店', '潮汐站']
const right = (place, kind, mode) => Object.freeze({ place, side: 'right', kind, mode })
const sample = (place, kind) => Object.freeze({ place, side: 'left', kind, mode: 0, from: 'local' })
const variants = places.flatMap((place) =>
  [0, 1].flatMap((kind) => [0, 1].map((mode) => right(place, kind, mode))),
)

function verify(svg, seen = new Set()) {
  assert.match(svg, /^<svg .*<\/svg>$/s)
  assert.doesNotMatch(svg, /\b(?:NaN|undefined|Infinity)\b|<script|<image|<foreignObject|\shref=|\bon\w+=/i)
  const tokens = Array.from(svg.matchAll(/ id="(.*?)"/g), (m) => m[1])
  for (const token of tokens) {
    assert.match(token, /^[a-z0-9-]+$/)
    assert.ok(!seen.has(token))
    seen.add(token)
  }
  for (const [, target] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(tokens.includes(target))
}

test('八个现场的参照和每种动手方式各有图案，预览和收到的单印画法相同', () => {
  const art = new Set()
  const opts = { id: 'single', label: '' }
  for (const mark of [...variants, ...places.flatMap((place) => [sample(place, 0), sample(place, 1)])]) {
    const svg = fairMarkArt(mark, opts)
    verify(svg)
    assert.match(svg, /aria-hidden="true"/)
    assert.equal(fairMarkArt({ ...mark, from: 'table', author: '不应出现', at: 21 }, opts), svg)
    assert.notEqual(svg, fairMarkArt(null, opts))
    art.add(svg)
  }
  assert.equal(art.size, 48)
})

test('跨地点拓样带着原来的手势。更换来历或桌上状态不会改掉图案', () => {
  const page = Object.freeze({ left: right('工坊', 1, 0), right: right('灯塔', 0, 1) })
  const opts = { id: '两页' }
  const svg = fairArt(page, opts)
  assert.match(svg, /左边，宽藤条，先合碗沿。右边，三角帆，框住船尾。/)
  assert.equal(svg, fairArt({ ...page, left: { ...page.left, from: 'mine' }, shared: true }, opts))
  assert.equal(svg, fairArt({ ...page, island: '不可见', private: '请勿转发' }, opts))
  assert.notEqual(svg, fairArt({ ...page, left: right('工坊', 1, 1) }, opts))
  assert.match(fairArt({ left: page.left, right: null }), /右边，留白/)
  assert.match(fairArt({ left: { ...page.left, kind: 2 }, right: null }), /左边，留白/)
})

test('手记、选样与旁观可以并列展示，不重用其他图的渐变或裁剪，也不执行外部标记', () => {
  const seen = new Set()
  for (const [i, mark] of variants.entries()) {
    const page = { left: variants[(i + 5) % variants.length], right: mark }
    const svg = fairArt(page, { id: '共同纸页 ' + i })
    assert.match(svg, /role="img"/)
    const kit = fairKit(mark.place)
    assert.ok(svg.includes('右边，' + kit.objects[mark.kind] + '，' + kit.modes[mark.mode]))
    verify(svg, seen)
    verify(fairArt(page), seen)
    verify(fairMarkArt(mark), seen)
  }
  const payload = '"><script>alert(0)</script>&'
  const escaped = fairArt({ left: null, right: variants[0] }, { id: payload, label: payload })
  assert.match(escaped, /aria-label="&quot;&gt;&lt;script&gt;alert\(0\)&lt;\/script&gt;&amp;"/)
  verify(escaped, seen)
})

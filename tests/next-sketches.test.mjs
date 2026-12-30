import { test } from 'node:test'
import assert from 'node:assert/strict'
import { turnInk, validateInk } from '../next/ink.js'
import { DEMO_INK, SKETCHES, extendInk } from '../next/sketches.js'

const stroke = (...points) => [{ color: 3, points }]
const allPoints = ink => ink.flatMap(s => s.points)
const touches = (ink, [x, y]) => allPoints(ink).some(([u, v]) => u === x && v === y)
function check(base, options) {
  const added = extendInk(base, options)
  assert.ok(added.length >= 1 && added.length <= 10)
  assert.ok(validateInk(added, 10))
  assert.ok(validateInk([...base, ...added], 18))
  assert.ok(added.some(s => s.color === options.color))
  return added
}

test('同一张出发日明信片，六种接画只生成新笔，不改底稿也不复制整张纸', () => {
  assert.ok(validateInk(DEMO_INK))
  const base = structuredClone(DEMO_INK)
  const required = ['小船', '屋顶', '树', '窗', '浪花', '星空']
  const images = new Set()
  for (const theme of required) {
    assert.ok(SKETCHES.includes(theme))
    const options = { theme, color: 4, variant: .72 }
    const ink = check(base, options)
    assert.deepEqual(ink, extendInk(base, options))
    images.add(JSON.stringify(ink))
    for (const pen of ink) assert.notDeepEqual(pen, base[0])
    ink[0].points[0][0] = -30
    assert.deepEqual(base, DEMO_INK)
    assert.ok(validateInk(extendInk(base, options), 10))
  }
  assert.equal(images.size, required.length)
})

test('正向画屋顶、倒过来画船底，都接住原来一笔的两端，移动纸上那一笔也跟着移动', () => {
  for (const [theme, source] of [['屋顶', DEMO_INK], ['小船', turnInk(DEMO_INK)]]) {
    const base = stroke(...source[0].points.map(([x, y]) => [x + 33, y - 12]))
    const options = { theme, color: 0, variant: .1 }
    const ink = check(base, options)
    assert.ok(touches(ink, base[0].points[0]))
    assert.ok(touches(ink, base[0].points.at(-1)))
    assert.notDeepEqual(ink, extendInk(source, options))
  }
})

test('留白能独立起笔，单点和短线可从一端接画；边缘、竖线与回环都保留原始几何', () => {
  const dot = stroke([126, 144]), short = stroke([158, 153], [173, 152])
  const pages = [[], dot, short, stroke([0, 300]), stroke([480, 0], [480, 0]),
    stroke([0, 0], [480, 0]), stroke([240, 3], [240, 297]),
    stroke([111, 110], [172, 92], [90, 59], [67, 89], [111, 110])]
  for (const theme of SKETCHES) {
    for (const base of pages) {
      const initial = structuredClone(base)
      for (let color = 0; color < 6; color++) {
        const a = check(base, { theme, color, variant: 0 })
        const b = check(base, { theme, color, variant: 1 })
        assert.notDeepEqual(a, b)
        if (base === dot || base === short) {
          assert.ok(base[0].points.some(p => touches(a, p)))
        }
      }
      assert.deepEqual(base, initial)
    }
  }
})

test('回环线左上方密集时，在空白的右下角选位置，不用穿过原作的中间', () => {
  const loop = stroke([20, 225], [118, 124], [196, 77], [246, 45], [185, 6], [146, 103],
    [126, 170], [247, 29], [258, 51], [179, 99], [146, 112], [174, 154], [232, 116], [345, 14])
  for (const theme of SKETCHES) {
    const ink = check(loop, { theme, color: 0, variant: .6 })
    assert.ok(allPoints(ink).every(([x, y]) => x + y > 365))
  }
})

test('满页八笔、每笔六十四点可重复生成；只有几何和明确美术参数参与', () => {
  let seed = 27096
  function draw(upper) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return (seed >>> 8) % upper
  }
  const full = Array.from({ length: 8 }, () => ({
    color: draw(6),
    points: Array.from({ length: 64 }, () => [draw(481), draw(301)]),
  }))
  for (const theme of SKETCHES) {
    const options = { theme, color: draw(6), variant: draw(100) / 100 }
    const a = check(full, options)
    const b = extendInk(full, { ...options, note: '不进入画面的虚构文字' })
    assert.deepEqual(a, b)
  }
  for (const bad of [undefined, null, [{}], [{ color: 5, points: [] }]]) {
    assert.ok(validateInk(extendInk(bad, { variant: NaN, color: -1 }), 10))
  }
})

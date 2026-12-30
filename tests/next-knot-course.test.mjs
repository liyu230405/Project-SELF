import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAX_LENGTH, validPose, knotInk, knotPoint, prepareCourse, tryRoute } from '../next/knot-course.js'
import { INK_COLORS, turnInk, validateInk } from '../next/ink.js'
import { DAY } from '../next/events.js'
import { sample, blank } from '../next/origin.js'
import { advance } from '../next/world.js'
import { startRecord, baseWorld, intervene, pack } from '../next/vault.js'
import { localPrint, myAlbum } from '../next/postcards.js'

const pose = (left = 135, right = 135, anchor = null, color = 1) => ({ left, right, anchor, color })
const dot = (x, y) => ({ color: 1, points: [[x, y]] })
const wall = (x) => ({
  color: 2,
  points: [
    [x, 0],
    [x, 300],
  ],
})
const span = (x, to) => ({ x, y: 135, to })

test('只收两桩、一锚、一色。拒绝负零、额外和继承来的字段，读取前先查属性', () => {
  const p = pose()
  const field = Object.defineProperty({ ...p }, 'left', { enumerable: false, value: 100 })
  let seen = false
  const getter = {
    ...p,
    get anchor() {
      seen = true
      return 240
    },
  }
  for (const bad of [
    undefined,
    null,
    false,
    '',
    1n,
    [],
    Object.create(p),
    Object.assign([], p),
    field,
    getter,
    { ...p, extra: 0 },
    { ...p, [Symbol()]: true },
    { ...p, anchor: undefined },
    { ...p, left: '135' },
    { ...p, right: 135.5 },
    pose(23),
    pose(275),
    pose(24, 23),
    pose(24, 275),
    pose(60, 70, 64),
    pose(60, 70, 416),
    pose(60, 70, 210.5),
    pose(60, 70, NaN),
    pose(60, 70, false),
    pose(60, 70, null, -0),
    pose(60, 70, null, Infinity),
    pose(60, 70, null, 6),
    pose(60, 70, null, 1.1),
  ]) {
    assert.equal(validPose(bad), false)
    assert.throws(() => knotInk(bad), TypeError)
    assert.throws(() => tryRoute(bad, []), TypeError)
  }
  assert.equal(seen, false)
  assert.ok(validPose(Object.assign(Object.create(null), p)))
  for (const bad of [null, [{}], Array(2), Array(33).fill(dot(0, 0)), [dot(481, 300)], [dot(4, 1.5)]]) {
    assert.throws(() => prepareCourse(bad), TypeError)
  }
})

test('船、桩与落笔共用纸坐标。锚贴近纸底会调头，全色、极值和半圈都能落印', () => {
  const p = pose(95, 175, 241, 3)
  assert.deepEqual(knotPoint(p, 240.5), [240.5, 135.25])
  assert.deepEqual(knotInk(p)[0].points, [
    [25, 135],
    [160, 95],
    [160, 95],
    [320, 175],
    [320, 175],
    [455, 135],
  ])
  assert.deepEqual(knotInk(p)[1].points[0], [241, 136])
  for (const x of [24.9, 455.1, NaN, Infinity, undefined, '135'])
    assert.throws(() => knotPoint(p, x), TypeError)
  for (const color of INK_COLORS.keys())
    for (const left of [24, 232, 233, 274])
      for (const right of [24, 232, 233, 274]) {
        for (const anchor of [null, 65, 160, 240, 320, 415]) {
          const k = pose(left, right, anchor, color)
          const ink = knotInk(k)
          assert.equal(ink.length, anchor === null ? 1 : 2)
          assert.ok(validateInk(ink))
          assert.deepEqual(turnInk(turnInk(ink)), ink)
          for (const stroke of ink) assert.equal(stroke.color, color)
          for (const point of ink[0].points) assert.deepEqual(knotPoint(k, point[0]), point)
          if (anchor !== null) {
            const y = Math.round(knotPoint(k, anchor)[1])
            assert.deepEqual(ink[1].points[0], [anchor, y])
            assert.deepEqual(ink[1].points[9], [anchor, y + (y > 232 ? -20 : 20)])
          }
        }
      }
})

test('先按实际三段长度判断。绳长相差不到百分之一格的两次摆法，只有一次能放船', () => {
  const trial = prepareCourse([])
  // A sum of hypotenuses with a different last decimal in Chromium and WebKit.
  assert.equal(trial(pose(50, 52)).length, Math.sqrt(25450) + Math.sqrt(25604) + Math.sqrt(25114))
  assert.deepEqual(trial(pose()), { length: 430, tooLong: false, spans: [], loops: 2, okay: true, stop: 455 })
  const fit = trial(pose(190, 251))
  const short = trial(pose(186, 251))
  assert.equal(MAX_LENGTH, 495)
  assert.ok(fit.length > 494.999 && fit.length < MAX_LENGTH)
  assert.ok(short.length > MAX_LENGTH && short.length < 495.003)
  assert.deepEqual([fit.tooLong, fit.okay, fit.stop], [false, true, 455])
  assert.deepEqual([short.tooLong, short.okay, short.stop], [true, false, 25])
  const crossed = tryRoute(pose(24, 274, 65), [wall(45), wall(350)])
  assert.deepEqual([crossed.tooLong, crossed.spans.length, crossed.okay, crossed.stop], [true, 2, false, 25])
})

test('一个墨点也有圆边。纸角的墨碰不到船，两岸、笔尖和相切位置都算接触', () => {
  const paper = [dot(0, 0), dot(480, 300), dot(17, 135), dot(110, 143), dot(206, 144), dot(463, 135)]
  const r = tryRoute(pose(), paper)
  assert.deepEqual(r.spans, [span(25, 25), span(110, 110), span(455, 455)])
  // A last contact can occur at the destination itself.
  assert.equal(r.stop, 455)
  assert.equal(r.okay, false)
  const contact = [
    {
      color: 3,
      points: [
        [25, 20],
        [185, 56],
      ],
    },
  ]
  const k = pose(36, 110, 240)
  // At column 186, y = 48.025. |160*(y-20) - 36*(186-25)| / 164 = 8 exactly.
  assert.equal(knotPoint(k, 186)[1], 48.025)
  assert.equal(tryRoute(k, contact).stop, 186)
  assert.equal(
    tryRoute(k, [
      {
        color: 0,
        points: [
          [185, 56],
          [25, 20],
        ],
      },
    ]).stop,
    186,
  )
})

test('桥按沿途接触的连续墨带计，六格并桥、七格分桥，留锚少一桥', () => {
  const a = dot(100, 135),
    b = dot(122, 135),
    c = dot(123, 135)
  assert.deepEqual(tryRoute(pose(), [b, a, a]).spans, [span(92, 130)])
  const two = prepareCourse([
    a,
    c,
    {
      color: 5,
      points: [
        [100, 135],
        [100, 135],
      ],
    },
  ])
  assert.deepEqual(two(pose()).spans, [span(92, 108), span(115, 131)])
  assert.ok(two(pose()).okay)
  for (const x of [65, 200, 415]) {
    const k = two(pose(135, 135, x))
    assert.deepEqual([k.loops, k.okay, k.stop], [1, false, 115])
  }
  const blocked = prepareCourse([348, 110, 229].map(wall))
  assert.deepEqual(blocked(pose()).spans, [span(102, 118), span(221, 237), span(340, 356)])
  for (const k of [pose(), pose(24, 105), pose(251, 190), pose(184, 82)]) {
    const result = blocked(k)
    assert.deepEqual([result.tooLong, result.okay, result.stop], [false, false, 340])
  }
})

test('笔锋沿实际印出的曲线平滑，回折、自交和叠色都按纸上位置计桥', () => {
  const arc = {
    color: 2,
    points: [
      [60, 260],
      [135, 10],
      [210, 260],
    ],
  }
  const cross = {
    color: 1,
    points: [
      [100, 100],
      [100, 200],
      [400, 100],
      [100, 100],
      [400, 200],
      [400, 100],
    ],
  }
  const fold = {
    color: 0,
    points: [
      [0, 135],
      [300, 135],
      [0, 135],
      [0, 135],
    ],
  }
  assert.deepEqual(tryRoute(pose(), [arc]).spans, [span(97, 114), span(165, 180)])
  assert.deepEqual(tryRoute(pose(), [cross]).spans, [
    span(98, 115),
    span(190, 231),
    span(269, 310),
    span(392, 408),
  ])
  const print = [arc, cross, fold]
  const expected = tryRoute(pose(), print).spans
  assert.deepEqual(tryRoute(pose(), [fold, cross, arc, { ...arc, color: 0 }]).spans, expected)
  assert.equal(expected[0].x, 25)
  assert.ok(expected[0].to < 300)
})

test('拖桩时取打开那张纸的快照。满纸重复笔迹只算一次，改动手中结果也不会影响下次', () => {
  const ink = Array.from({ length: 32 }, (_, i) => ({
    color: i % 6,
    points: Array.from({ length: 64 }, (_, j) => [j % 2 ? 480 : 0, 147]),
  }))
  const before = structuredClone(ink)
  const trial = prepareCourse(ink)
  const k = Object.freeze(pose(147, 147))
  assert.deepEqual(ink, before)
  ink[0].points[0][1] = 135
  ink.length = 0
  const one = trial(k),
    other = tryRoute(k, ink)
  assert.equal(one.spans.length, 1)
  assert.equal(other.spans.length, 0)
  const original = structuredClone(one)
  one.spans[0].x = -1
  one.spans.length = 0
  assert.deepEqual(trial(k), original)
  assert.deepEqual(trial(pose()).spans, [])
})

const epoch = Date.UTC(2026, 11, 30)
function tie(name, count, seed) {
  const draft = {
    ...(name === '小满' ? sample() : blank(epoch)),
    name,
    count,
    date: '2026-12-30',
    startMinute: 500,
  }
  const r = startRecord(draft, epoch, seed)
  const w = baseWorld(r)
  function play(type, args = {}) {
    const v = intervene(r, w, { type, ...args })
    assert.ok(v.ok, v.message)
  }
  play('collect')
  play('make', { item: w.me.bag[0].id })
  assert.equal(w.me.bag[0].name, '双环绳结')
  return { w, play, save: () => pack(r, w, epoch + w.min * 60000) }
}

test('小满第 91 天亲取云角画，同一朝向同一根线在屋顶停住。只抬左桩就能过去', () => {
  const { w, play, save } = tie('小满', 3, 4201781)
  advance(w, 90 * DAY)
  play('travel', { place: '码头', island: '云角' })
  const print = localPrint(w)
  assert.equal(print.title, '歇脚的地方')
  assert.equal(print.held, false)
  play('copyCard', { edition: print.edition })
  const { first, prints } = myAlbum(w)
  const copy = prints[0]
  assert.equal(copy.title, print.title)
  const before = save(),
    frozen = structuredClone(w)
  const own = prepareCourse(first)
  const cloud = prepareCourse(copy.turned ? turnInk(copy.ink) : copy.ink)
  const k = pose(184, 82),
    changed = pose(110, 82)
  assert.deepEqual([own(k).spans.length, own(k).okay], [2, true])
  const blocked = cloud(k)
  assert.deepEqual([blocked.spans.length, blocked.okay, blocked.stop], [4, false, 272])
  assert.deepEqual(knotPoint(k, blocked.stop), [272, 112.6])
  // The old mountain is now the roof. Another line has already used
  // the second bridge before the boat meets that same stroke again.
  assert.equal(blocked.spans[1].x, 180)
  assert.deepEqual(blocked.spans[2], own(k).spans[1])
  assert.deepEqual(
    [own(changed).spans.length, cloud(changed).spans.length, cloud(changed).okay],
    [1, 2, true],
  )
  // The new eaves can also join two crossings and free a loop for the anchor.
  const anchor = pose(157, 152, 240)
  assert.equal(own(anchor).stop, 333)
  assert.equal(cloud(anchor).okay, true)
  assert.deepEqual(
    cloud(anchor).spans.map((s) => [s.x, s.to]),
    [[117, 376]],
  )
  assert.equal(save(), before)
  assert.deepEqual(w, frozen)
  play('drawCard', { version: 0, turn: false, strokes: knotInk(changed) })
  assert.deepEqual(myAlbum(w).ink, [...first, ...knotInk(changed)])
  assert.deepEqual(myAlbum(w).prints, prints)
  assert.deepEqual(w.me.known, [])
})

test('白桨不遇到任何人也能用试线做底。26 张自己转过的签有 4 次原路受阻，沿上边全能绕过', () => {
  const { w, save } = tie('白桨', 2, 1)
  const before = save()
  const blankPage = prepareCourse(myAlbum(w).first)
  const attempts = [
    [135, 135],
    [215, 215],
    [45, 45],
    [95, 165],
    [165, 95],
    [105, 105],
    [165, 165],
    [190, 130],
    [120, 190],
    [70, 125],
    [140, 65],
    [184, 82],
    [110, 82],
  ]
  let stopped = 0,
    both = 0,
    choice = 0
  for (const anchor of [null, 240])
    for (const [left, right] of attempts) {
      const k = pose(left, right, anchor)
      assert.ok(blankPage(k).okay)
      const again = prepareCourse(turnInk(knotInk(k)))
      if (!again(k).okay) stopped++
      const counts = attempts.map(([a, b]) => again(pose(a, b, 240)).spans.length)
      assert.ok(again(pose(45, 45, 240)).okay)
      if (counts.some((x) => x > 1)) both++
      if (counts.includes(2)) choice++
    }
  assert.deepEqual({ stopped, both, choice }, { stopped: 4, both: 24, choice: 23 })
  const own = prepareCourse(turnInk(knotInk(pose(215, 215, 240))))
  assert.equal(own(pose(215, 215, 240)).okay, false)
  assert.equal(own(pose(215, 215)).okay, true)
  assert.equal(save(), before)
  assert.deepEqual(myAlbum(w).ink, [])
})

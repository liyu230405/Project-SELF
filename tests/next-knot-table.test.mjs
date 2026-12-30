import test from 'node:test'
import assert from 'node:assert/strict'
import { colors, place, setup, tie, visit } from '../tools/checkpoint-knots.mjs'
import { layCord, lastLine, myCords } from '../next/knot-table.js'
import { knotInk } from '../next/knot-course.js'
import { turnInk, inkArt } from '../next/ink.js'
import { holdPencil } from '../next/vault.js'
import { DAY } from '../next/events.js'

const first = { left: 135, right: 135, anchor: 240, color: 1 }
const next = { left: 184, right: 82, anchor: null, color: 1 }
const one = { left: 157, right: 152, anchor: 160, color: 3 }
const dots = (n) => Array.from({ length: n }, (_, i) => ({ color: i % 6, points: [[90 + i, 211]] }))

test('夹上没靠岸的航路，青禾取到后借了新笔色。也有人拿了没借，或取的是旧色', async () => {
  const rust = colors(101, 'red'),
    violet = colors(101, 'purple')
  const bird = { island: '云角', at: 680, drew: 752, issued: 763, title: '有人在家 · 归鸟', remains: true }
  assert.deepEqual(rust.people[2], { ...bird, color: 1 })
  assert.deepEqual(violet.people[2], { ...bird, color: 4 })
  for (const p of [rust, violet]) await p.s.reload()
  const picked = colors(4201781, 'red').people
  assert.equal(picked.filter((p) => p.at !== undefined).length, 2)
  assert.ok(picked.every((p) => p.drew === undefined))
  const blue = colors(104, 'purple').people.filter((p) => p.drew !== undefined)
  assert.deepEqual(
    blue.map((p) => p.color),
    [3, 3],
  )
  assert.deepEqual(colors(101, 'withdraw').people, [{}, {}, {}])
})
const tieAtHome = (s = setup()) => {
  const id = tie(s)
  return { ...s, id, table: place(s, id) }
}

test('星空结尾的海水是辅色。另一位自己也能借青禾的鸟色，没夹出的画不能取', () => {
  for (const [mode, color] of [
    ['red', 1],
    ['purple', 4],
  ]) {
    const stars = colors(112, mode)
    assert.equal(stars.people[2].title, '夜航图')
    assert.equal(stars.people[2].color, color)
    assert.equal(stars.s.w.people[2].card.ink.at(-1).color, 3)
    const { s, people } = colors(103, mode)
    const [, reader, author] = s.w.people
    const held = reader.card.prints.find((p) => p.source === reader.card.borrowed)
    assert.equal(people[2].color, color)
    assert.equal(held.edition, author.card.board.edition)
    assert.equal(held.owner, author.id)
    assert.ok(held.at < held.takenAt && held.takenAt < reader.card.at)
    assert.equal(held.ink[10].color, color)
    assert.equal(reader.card.ink[1].color, color)
    assert.deepEqual(Object.keys(people[1]), ['at'])
    assert.equal(reader.card.board, null)
    assert.equal(
      place(s).papers.some((p) => p.kind === 'copy'),
      false,
    )
  }
})

test('在码头拿出真实绳结，试过一条没靠岸的线。再摆、取下和离开不改变手记与世界', async () => {
  const s = setup()
  assert.throws(() => place(s, 1), /没有这根/)
  const { w, r, table, id } = tieAtHome(s)
  assert.equal(table.origin.found.at, 0)
  assert.equal(table.origin.found.island, w.me.home)
  assert.equal(table.origin.found.name, '一段旧缆绳')
  const prior = s.save()
  const baseline = structuredClone(w)
  assert.throws(() => table.storeLine())
  assert.equal(table.tryPose(first).okay, false)
  assert.throws(() => table.proofOfLine())
  assert.equal(table.run(first).route.stop, 305)
  assert.equal(lastLine(w), null)
  const held = table.storeLine()
  assert.deepEqual(lastLine(w), held)
  held.pose.left = 100
  assert.deepEqual(lastLine(w).pose, first)
  assert.equal(table.papers.length, 2)
  assert.equal(table.sheet.kind, 'origin')
  assert.deepEqual(table.select(1).ink, knotInk(first))
  assert.deepEqual(
    table.run(next).route.spans.map((p) => p.x),
    [25, 220, 435],
  )
  assert.deepEqual(lastLine(w).pose, first)
  table.select(1, true)
  assert.throws(() => table.storeLine())
  table.run(next)
  table.storeLine()
  assert.equal(table.sheet.reverse, true)
  assert.deepEqual(table.sheet.ink, turnInk(knotInk(next)))
  assert.deepEqual(lastLine(w).pose, next)
  assert.deepEqual(
    myCords(w).map((i) => i.id),
    [id],
  )
  assert.equal(r.pencil, undefined)
  assert.deepEqual(w, baseline)
  assert.equal(s.save(), prior)
  const other = await s.reload()
  assert.equal(lastLine(other.w), null)
  assert.equal(place(other).papers.length, 1)
})

test('同一分钟只见过画、取到摹本是两步。新笔能挡船，也能把两段墨连在一起', async () => {
  const s = setup()
  tie(s)
  const p = visit(s)
  const seen = place(s)
  assert.deepEqual(
    seen.papers.map((t) => t.kind),
    ['origin'],
  )
  assert.throws(() => seen.select(1))
  assert.throws(() => seen.selectPrint(p.edition))
  seen.run(first)
  s.play('copyCard', { edition: p.edition })
  assert.throws(() => seen.storeLine())
  const t = place(s)
  assert.equal(t.papers.length, 2)
  const a = t.run(next).route
  const b = t.run(one).route
  const paper = t.selectPrint(p.edition)
  assert.equal(paper.kind, 'copy')
  assert.equal(paper.title, p.title)
  assert.deepEqual(
    Object.keys(paper).sort(),
    ['kind', 'title', 'island', 'at', 'aligned', 'ink', 'turned', 'index', 'reverse'].sort(),
  )
  const c = t.run(next).route
  const d = t.run(one).route
  assert.deepEqual([a.okay, a.spans.length, b.okay, b.stop], [true, 2, false, 333])
  assert.deepEqual([c.okay, c.spans.length, c.stop, d.okay, d.spans.length], [false, 4, 272, true, 1])
  assert.deepEqual(
    a.spans.map((k) => k.x),
    [85, 272],
  )
  assert.deepEqual(
    c.spans.map((k) => k.x),
    [85, 180, 272, 308],
  )
  const print = structuredClone(s.w.me.card.prints)
  const before = s.w.me.card.ink
  paper.ink[0].color = 4
  t.select(1, true)
  t.run(one)
  t.storeLine()
  assert.equal(t.sheet.index, 2)
  assert.equal(t.sheet.reverse, true)
  assert.equal(t.sheet.kind, 'copy')
  assert.deepEqual(t.sheet.ink, turnInk(p.ink))
  assert.equal(t.selectPrint(p.edition).index, 2)
  t.select(2, true)
  t.run(next)
  const proof = t.proofOfLine()
  assert.deepEqual(proof.image, before.concat(turnInk(knotInk(next))))
  t.saveToSketch()
  s.play('drawCard', s.r.pencil)
  assert.deepEqual(s.w.me.card.prints, print)
  assert.deepEqual(s.w.me.card.ink, proof.image)
  assert.deepEqual(s.w.me.known, [])
  await s.reload()
})

test('半圈只转底纸。交叉原件两版、旧纸、试摆、未交草稿的 32 种朝向', async () => {
  for (let mask = 0; mask < 32; mask++) {
    const [a, b, older, reverse, turn] = [1, 2, 4, 8, 16].map((n) => Boolean(mask & n))
    const s = tieAtHome()
    const { w, r, play } = s
    play('drawCard', { version: 0, turn: a, strokes: dots(1) })
    const edition = structuredClone(w.me.card.ink)
    play('issueCard', { version: 1, title: '第一版' })
    const pinned = structuredClone(w.me.card.board)
    play('drawCard', { version: 1, turn: b, strokes: dots(2) })
    const original = structuredClone(w.me.card)
    const previous = dots(2)
    holdPencil(r, w, turn, previous)
    const draft = structuredClone(r.pencil)
    const t = place(s)
    assert.deepEqual(
      t.papers.map((p) => p.version),
      [2, 0, 1],
    )
    const paper = t.select(older ? 2 : 1, reverse)
    const old = older ? edition : w.checkpoint.ink
    assert.deepEqual(paper.ink, reverse ? turnInk(old) : old)
    const facing = (older && a) !== reverse
    const flip = (a !== b) !== turn
    const expected = facing === flip ? knotInk(one) : turnInk(knotInk(one))
    const mine = turn ? turnInk(original.ink) : original.ink
    t.run(one)
    const check = t.proofOfLine(false)
    assert.equal(check.left, 19)
    assert.equal(check.prior, 2)
    assert.deepEqual(check.image, [...mine, ...previous, expected[0]])
    const proof = t.proofOfLine()
    assert.deepEqual(r.pencil, draft)
    assert.equal(proof.turn, turn)
    assert.deepEqual(proof.image, [...mine, ...previous, ...expected])
    proof.strokes[0].points[0][0]++
    t.saveToSketch()
    assert.deepEqual(w.me.card, original)
    assert.deepEqual(r.pencil.strokes, previous.concat(expected))
    assert.throws(() => t.saveToSketch())
    assert.equal(r.log.length, 5)
    play('drawCard', r.pencil)
    assert.equal(w.me.card.left, 17)
    assert.equal(r.pencil, undefined)
    assert.deepEqual(w.me.card.ink, [...mine, ...previous, ...expected])
    assert.deepEqual(w.me.card.board, pinned)
    await s.reload()
  }
})

test('原纸已有八笔。剩一笔选只画航路，画满时仍可试船。没地方就不画假印样', async () => {
  const s = tieAtHome(setup({ ink: dots(8) }))
  s.play('drawCard', { version: 0, turn: false, strokes: dots(20) })
  holdPencil(s.r, s.w, false, dots(3))
  const t = place(s)
  const prior = s.save()
  t.run(first)
  const both = t.proofOfLine()
  assert.equal(both.left, 1)
  assert.equal(both.fits, false)
  assert.equal(both.image.length, 31)
  assert.ok(inkArt(both.image))
  assert.throws(() => t.saveToSketch(), /空白笔数/)
  assert.equal(s.save(), prior)
  const slim = t.proofOfLine(false)
  assert.ok(slim.fits)
  assert.equal(slim.image.length, 32)
  t.saveToSketch()
  const full = place(s)
  full.run(first)
  const none = full.proofOfLine(false)
  assert.ok(!none.fits)
  assert.equal(inkArt(none.image), inkArt(slim.image))
  assert.throws(() => full.saveToSketch())
  full.storeLine()
  s.play('drawCard', s.r.pencil)
  assert.equal(s.w.me.card.left, 0)
  const t2 = place(s)
  assert.deepEqual(t2.papers[1].ink, knotInk(first))
  t2.run(next)
  assert.equal(t2.proofOfLine().fits, false)
  assert.throws(() => t2.saveToSketch())
  await s.reload()
})

test('换色或加深旧线要看得到，反过来描同一条线也提示。改动桩或换纸使旧印样失效', () => {
  const s = tieAtHome()
  const firstInk = knotInk(first)
  const reversed = firstInk.map(({ color, points }) => ({ color, points: points.toReversed() }))
  holdPencil(s.r, s.w, false, reversed)
  const t = place(s)
  t.run(first)
  assert.deepEqual(t.proofOfLine().repeated, ['same', 'same'])
  t.run({ ...first, color: 2 })
  assert.deepEqual(t.proofOfLine().repeated, ['color', 'color'])
  t.tryPose({ ...first, left: 136 })
  assert.throws(() => t.saveToSketch())
  t.run({ ...first, anchor: 250 })
  assert.deepEqual(t.proofOfLine().repeated, ['same', ''])
  t.select(0, true)
  assert.throws(() => t.saveToSketch())
  assert.deepEqual(s.r.pencil.strokes, reversed)
})

test('只从本档的背包开桌。收回、放进箱子、重开草稿和同号异档都不能沿用旧按钮', () => {
  const a = tieAtHome(),
    b = tieAtHome()
  const { r, w, table, id, go, play } = a
  assert.equal(id, b.id)
  assert.throws(() => layCord(b.r, w, id), /世界/)
  assert.throws(() => holdPencil(r, b.w, false, dots(1)), /世界/)
  table.run(first)
  table.proofOfLine()
  holdPencil(r, w, true, dots(1))
  assert.throws(() => table.saveToSketch())
  const open = place(a)
  open.run(first)
  open.proofOfLine()
  go('住处')
  assert.throws(() => place(a), /码头/)
  const sort = (put, take) => play('sortChest', { turn: w.me.chestTurn, put, take })
  sort([id], [])
  go('码头')
  assert.equal(myCords(w).length, 0)
  assert.throws(() => place(a, id), /没有这根/)
  go('住处')
  sort([], [id])
  go('码头')
  assert.throws(() => open.storeLine())
  assert.throws(() => open.saveToSketch())
  assert.ok(place(a).run(first))
  assert.deepEqual(r.pencil.strokes, dots(1))
})

test('当面送出，旧绳不能再摆。到新的码头再打一个结仍能照临时试线重摆', async () => {
  const s = tieAtHome(setup({ count: 2 }, 2))
  s.table.run(first)
  s.table.storeLine()
  s.go('码头', '南栖')
  s.play('seek')
  s.to(112)
  s.go('海边')
  assert.equal(s.play('give', { item: s.id, target: 0 }).outcome, 'accepted')
  s.go('码头')
  assert.throws(() => s.table.run(first))
  assert.throws(() => place(s, s.id))
  const other = tie(s)
  assert.notEqual(other, s.id)
  const t = place(s)
  assert.equal(t.origin.found.island, '南栖')
  t.run(lastLine(s.w).pose)
  assert.deepEqual(t.proofOfLine().add, knotInk(first))
  await s.reload()
})

test('离线时间不冻住，试船只看本人手里的东西，空白的纸也能玩', async () => {
  const s = tieAtHome(setup({ ink: [] }))
  const { w, r, table } = s
  const launched = table.run(first)
  assert.equal(launched.route.okay, true)
  assert.deepEqual(launched.route.spans, [])
  launched.pose.left = 255
  s.to(2 * DAY)
  assert.deepEqual(table.proofOfLine().add, knotInk(first))
  assert.equal(table.storeLine().at, 0)
  assert.equal(w.min, 2 * DAY)
  assert.equal(r.log.length, 2)
  assert.equal(table.tryPose({ ...first, left: 24, right: 274 }).tooLong, true)
  assert.throws(() => table.run({ ...first, left: 24, right: 274 }), /绳子不够/)
  assert.throws(() => table.storeLine())
  assert.throws(() => table.run({ ...first, owner: -1 }))
  assert.equal(r.pencil, undefined)
  await s.reload()
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { DAY, visibleEvents, sceneAt } from '../next/events.js'
import { availableLeaves, foldedPages, LEAF_LIMIT } from '../next/folds.js'
import { contactWindow, diaryWindow, relatedEntries } from '../next/diary.js'
import { CHEST, KEPT } from '../next/editions.js'
import { epoch, when, origin, trip, sendFlour, backAtTable } from '../tools/checkpoint-folds.mjs'
import {
  startRecord,
  restore,
  parseRecord,
  continueRecord,
  editFolds,
  recordSpace,
  pack,
  markFrame,
  noteScreening,
  vault,
} from '../next/vault.js'

function refused(s, fn, match) {
  const before = s.save(),
    pages = s.pages()
  assert.throws(fn, match)
  assert.equal(s.save(), before)
  assert.deepEqual(s.pages(), pages)
}
const seek = (s, kind) => s.pool().find((p) => p.kind === kind)
const flour = (s) => s.pool().find((p) => p.kind === 'letter' && p.text.includes('你带来的一小罐面粉'))

test('谢绝小卷、送粉、夹信、亲见陈列，换到门边再拆开。不把墙的消息带到第 4 天', async () => {
  const s = sendFlour(),
    a = flour(s)
  assert.deepEqual(a, {
    kind: 'letter',
    id: 174,
    at: 4644,
    name: '阿澜',
    text: '你带来的一小罐面粉，我用在《冷了也松软的餐包》上了。想让你也知道。',
  })
  assert.equal(seek(s, 'display'), undefined)
  const before = structuredClone(s.w)
  s.edit('keep', a.id)
  assert.deepEqual(s.w, before)
  assert.deepEqual(s.r.folds, { leaves: [{ id: a.id, min: 4644, count: 14 }], pairs: [] })
  s.to(90 * DAY)
  const b = s.pool().find((p) => p.kind === 'letter' && p.text.includes('靠门'))
  assert.ok(b)
  assert.ok(!JSON.stringify(s.pages()).includes('墙'))
  s.edit('keep', b.id)
  backAtTable(s)
  const wall = seek(s, 'display'),
    seat = seek(s, 'table')
  assert.equal(wall.verb, '发现夜航食谱墙')
  assert.deepEqual([wall.at, wall.island, wall.place], [90 * DAY, '南栖', '面包店'])
  assert.deepEqual([seat.at, seat.island, seat.place], [90 * DAY, '南栖', '面包店'])
  assert.match(seat.text, /船锚饼干.*长桌靠门/)
  s.go('码头')
  s.go('码头', '白鹭屿')
  s.go('住处')
  s.to(91 * DAY)
  const log = structuredClone(s.r.log),
    world = structuredClone(s.w)
  s.edit('pair', a.id, wall.id)
  assert.deepEqual(s.pages()[0], { front: a, back: wall })
  const c = await s.reload()
  assert.equal(c.r.folds.leaves.at(-1).min, 91 * DAY)
  c.edit('pair', a.id, seat.id, wall.id)
  assert.deepEqual(c.pages(), [
    { front: a, back: seat },
    { front: null, back: wall },
    { front: b, back: null },
  ])
  refused(c, () => c.edit('remove', a.id, null, wall.id), /已经变了/)
  refused(c, () => c.edit('pair', b.id, seat.id), /已经夹在别处/)
  c.edit('pair', seat.id, b.id, a.id)
  assert.deepEqual(c.pages()[0], { front: b, back: seat })
  assert.deepEqual(c.pages().at(-1), { front: a, back: null })
  c.edit('split', seat.id, null, b.id)
  assert.equal(c.pages().length, 4)
  c.edit('pair', b.id, seat.id)
  c.edit('remove', b.id, null, seat.id)
  assert.deepEqual(c.pages()[0], { front: null, back: seat })
  assert.deepEqual(c.w, world)
  assert.deepEqual(c.r.log, log)
  assert.doesNotMatch(c.save(), /靠门|冷了也松软|食谱墙/)
  assert.doesNotMatch(JSON.stringify(c.r.folds), /阿澜|name|text|island|cause|item/)
  await c.reload()
})

test('先有我，独自做一件东西，窗台上的两次半圈，坐下。没有通信地址也能留下或取下', async () => {
  const s = trip()
  s.go('菜园')
  s.play('collect')
  s.play('stepAway', { x: 0, z: 4 })
  s.play('make')
  const p = seek(s, 'make')
  assert.equal(p.place, '散步途中')
  assert.equal(p.material.place, '菜园')
  s.go('住处')
  const item = s.w.me.bag[0].id
  s.play('placePot', { item, side: 1 })
  s.play('turnPot', { item })
  const left = seek(s, 'sill')
  s.play('turnPot', { item })
  const right = seek(s, 'sill')
  assert.equal(left.at, right.at)
  assert.equal(left.text, right.text)
  assert.match(left.rim, /圆点在左边/)
  assert.match(right.rim, /圆点在右边/)
  s.play('markPot', { item })
  const mark = seek(s, 'sill')
  assert.match(mark.rim, /1 道刻痕/)
  s.play('takePot', { item })
  s.play('sitDown', { work: s.w.me.breakWork.source })
  const seat = seek(s, 'window')
  const held = [p, left, right, mark, seat]
  for (const page of held) s.edit('keep', page.id)
  const view = s.pages()
  view[4].back.material.name = '已换料'
  view[0].back.text = '另一次'
  assert.deepEqual(s.w.me.known, [])
  assert.deepEqual(
    s.pages(),
    [...held].reverse().map((back) => ({ front: null, back })),
  )
  refused(s, () => s.edit('pair', p.id, right.id), /来信|一封信/)
  s.to(365 * DAY)
  const r = await s.reload()
  for (const page of held) r.edit('remove', page.id)
  assert.ok(!Object.hasOwn(r.r, 'folds'))
  assert.deepEqual(r.pages(), [])
  await r.reload()
})

test('同名同制作地点的双环结，在信背面仍能认出源自哪个岛', async () => {
  const s = trip(startRecord(origin({ count: 3 }), epoch, 9))
  const first = s.w.me.home
  const islands = s.w.islands
  for (const island of islands) {
    s.go('码头', island)
    s.play('collect')
  }
  s.go('码头', first)
  for (let i = 0; i < islands.length; i++) s.play('make')
  const knots = s.pool().filter((p) => p.kind === 'make')
  assert.equal(knots.length, islands.length)
  assert.equal(new Set(knots.map((k) => k.text)).size, 1)
  assert.deepEqual(
    knots.map((k) => k.material.island),
    islands,
  )
  for (const k of knots) s.edit('keep', k.id)
  for (let i = 0; i < 180; i++) s.go(i % 2 ? '住处' : '菜园')
  s.to(180 * DAY)
  assert.ok(!seek(s, 'make'))
  await s.reload()
})

function spring(seed) {
  const d = origin({
    name: '春浦',
    custom: true,
    interests: ['烹饪'],
    overrides: { ...origin().overrides, novelty: 15, persistence: 8, risk: 90 },
  })
  for (const branch of d.branches.slice(0, 2)) branch.opportunity = '工坊留有待修的小船'
  return trip(startRecord(d, epoch, seed))
}
test('同一作者同题，两炉面包。信和墙各自有出处，不把配对说成用料证明', async () => {
  for (const [seed, day] of [
    [29, 18],
    [119, 15],
  ]) {
    const s = spring(seed)
    s.go('面包店')
    s.play('collect')
    const m = s.w.me.bag[0].id
    s.go('码头', '南栖')
    s.play('greet', { target: 0 })
    assert.equal(s.play('give', { target: 0, item: m }).outcome, 'accepted')
    s.go('码头', '白鹭屿')
    s.to((day - 1) * DAY)
    const f = flour(s)
    s.edit('keep', f.id)
    const work = s.w.landmarks.find((k) => k.island === '南栖' && k.place === '面包店')
    assert.notEqual(work.source, m)
    assert.ok(f.text.includes(work.name))
    assert.equal(sceneAt(s.w, f.id).cause, null)
    s.go('码头', '南栖')
    s.go('面包店')
    const b = seek(s, 'display')
    assert.ok(b.text.includes(work.name))
    s.edit('pair', f.id, b.id)
    assert.deepEqual(s.pages(), [{ front: f, back: b }])
    assert.deepEqual(Object.keys(b).sort(), ['at', 'id', 'island', 'kind', 'place', 'text', 'verb'])
    assert.deepEqual(Object.keys(f).sort(), ['at', 'id', 'kind', 'name', 'text'])
    const fresh = await s.reload()
    fresh.to(90 * DAY)
    assert.deepEqual(fresh.pages(), [{ front: f, back: b }])
  }
})

test('先看陈列再认出作者。同一分钟的后一眼才署名。不会把新名字补到旧页', async () => {
  const s = spring(1)
  s.to(40 * DAY)
  const place = s.w.landmarks.find((m) => m.island === '南栖' && m.maker === 0 && m.place !== '码头').place
  s.go('码头', '南栖')
  s.go(place)
  const first = seek(s, 'display')
  assert.doesNotMatch(first.text, /阿澜/)
  s.edit('keep', first.id)
  s.go('码头')
  s.play('seek')
  s.go(place)
  const again = seek(s, 'display')
  assert.match(again.text, /阿澜/)
  assert.equal(again.at, first.at)
  s.edit('keep', again.id)
  s.to(185 * DAY)
  const r = await s.reload()
  assert.deepEqual(r.pages(), [
    { front: null, back: again },
    { front: null, back: first },
  ])
})

test('旁观书签、我的出信、邀约与他人的私事都不在夹页候选里。拿不到寄信岛或私下的原因', async () => {
  const s = sendFlour()
  const f = flour(s)
  for (const [id, actor] of [
    [171, 0],
    [170, 1],
  ]) {
    markFrame(s.r, actor, id, s.w)
    noteScreening(s.r, actor, s.w)
    assert.equal(sceneAt(s.w, id), null)
  }
  s.edit('keep', f.id)
  s.play('write', { target: 0, text: '路边看见一只小鱼。' })
  const mine = visibleEvents(s.w).find((p) => p.actor === -1 && p.kind === 'message')
  const visit = visibleEvents(s.w).find((p) => p.kind === 'meeting')
  for (const id of [170, 171, mine.id, visit.id]) {
    refused(s, () => s.edit('keep', id), /最近/)
    const forged = JSON.parse(s.save())
    forged.folds.leaves[0] = { id, min: s.w.min, count: s.r.log.length }
    await assert.rejects(restore(parseRecord(JSON.stringify(forged), when(s.w.min)), when(s.w.min)), /最近/)
  }
  s.to(91 * DAY)
  const later = await s.reload()
  assert.equal(later.r.markers[0], 171)
  assert.deepEqual(later.pages()[0].front, f)
  assert.equal(f.cause ?? f.reason ?? f.island, undefined)
})

test('两处都翻过去才失去新夹的机会。第 65 条本人手记或第 24 条来往仍在边界内', async () => {
  for (const goal of [24, 25]) {
    const s = sendFlour(),
      f = flour(s)
    const { w, r, go, to, play } = s
    const rank = (collection) => collection.findIndex((p) => p.id === f.id) + 1
    const inBook = () => rank(visibleEvents(w))
    const inLetters = () => rank(relatedEntries(visibleEvents(w), 0))
    let next = w.min
    while (inLetters() < goal) {
      to(next++)
      if (inLetters() < goal && (next - 4645) % 30 === 0) play('write', { target: 0, text: '望了一眼大海。' })
      assert.ok(w.min < 4644 + DAY)
    }
    const walk = () => go(w.me.place === '住处' ? '工坊' : '住处')
    while (inBook() < 65) walk()
    assert.deepEqual([inBook(), inLetters()], [65, goal])
    assert.equal(rank(contactWindow(visibleEvents(w), 0)), goal === 24 ? 24 : 0)
    assert.equal(diaryWindow(visibleEvents(w)).at(-1).id, f.id)
    s.edit('keep', f.id)
    walk()
    assert.deepEqual([inBook(), inLetters()], [66, goal])
    assert.equal(!!flour(s), goal === 24)
    assert.equal(s.pages()[0].front.id, f.id)
    const copy = await s.reload()
    copy.edit('remove', f.id)
    if (goal === 24) copy.edit('keep', f.id)
    else {
      refused(copy, () => copy.edit('keep', f.id), /最近/)
      const late = JSON.parse(s.save())
      late.folds.leaves[0].count = r.log.length
      await assert.rejects(restore(late, when(w.min)), /最近/)
    }
    backAtTable(s)
    const seat = seek(s, 'table')
    go('码头')
    go('码头', w.me.home)
    for (let i = 0; i < 62; i++) walk()
    assert.equal(visibleEvents(w)[64].id, seat.id)
    s.edit('pair', f.id, seat.id)
    walk()
    assert.ok(!seek(s, 'table'))
    const stale = JSON.parse(s.save())
    stale.folds.leaves[1].count++
    await assert.rejects(restore(stale, when(w.min)), /最近/)
    await s.reload()
  }
})

test('32 面夹满后不自动顶掉旧页。原件可合、可拆，取下才腾出一页。容量即时结算', async () => {
  const s = sendFlour()
  const { w, r } = s
  const remaining = () => recordSpace(r, w.min).units
  const f = flour(s)
  s.edit('keep', f.id)
  s.go('菜园')
  s.play('collect')
  s.play('make')
  s.go('住处')
  const item = w.me.bag[0].id
  s.play('placePot', { item, side: -1 })
  const first = w.seq
  s.edit('keep', first)
  for (let i = 2; i < LEAF_LIMIT; i++) {
    s.play('turnPot', { item })
    s.edit('keep', w.seq)
  }
  s.play('turnPot', { item })
  const last = w.seq,
    full = remaining()
  refused(s, () => s.edit('keep', last), /已满/)
  refused(s, () => s.edit('pair', f.id, last), /已满/)
  s.edit('pair', first, f.id)
  assert.ok(remaining() < full)
  s.edit('split', first, null, f.id)
  assert.equal(remaining(), full)
  s.edit('remove', first)
  assert.ok(remaining() > full)
  s.edit('pair', f.id, last)
  assert.equal(r.folds.leaves.length, 32)
  assert.equal(s.pages()[0].back.id, last)
  assert.deepEqual(s.pages()[0].front, f)
  await s.reload()
})

test('两世界有同一个数字的制作记录，不能认作同一页。重命名导入副本不影响所属手记', async () => {
  const make = (place) => {
    const s = trip()
    s.go(place)
    s.play('collect')
    s.play('make')
    return s
  }
  const a = make('面包店'),
    b = make('工坊')
  assert.equal(a.w.seq, b.w.seq)
  const id = a.w.seq
  refused(a, () => editFolds(a.r, b.w, { type: 'keep', id }), /不相符/)
  a.edit('keep', id)
  b.edit('keep', id)
  assert.throws(() => foldedPages(b.w, a.r), /不相符/)
  assert.throws(() => pack(a.r, b.w, epoch), /不相符/)
  assert.notEqual(a.pages()[0].back.text, b.pages()[0].back.text)
  const fresh = await a.reload()
  fresh.r.id = 'b'.repeat(24)
  assert.deepEqual(fresh.pages(), a.pages())
  await fresh.reload()
})

test('同分钟、同笔数接续。换版之前没有夹页，之后可选仍然在手记里的旧事', async () => {
  const s = sendFlour()
  const data = JSON.parse(s.save())
  const now = when(s.w.min)
  data.rules = KEPT
  data.chapters = [{ rules: CHEST, count: 1, min: 0 }]
  const original = JSON.stringify(data)
  const { record, world } = await continueRecord(original, now)
  const resumed = trip(record, world)
  const id = flour(resumed).id
  resumed.edit('keep', id)
  const { min, count } = record.chapters.at(-1)
  assert.deepEqual(record.folds.leaves, [{ min, count, id }])
  backAtTable(resumed)
  resumed.edit('pair', id, seek(resumed, 'table').id)
  await resumed.reload()
  const earlier = JSON.parse(resumed.save())
  earlier.folds.leaves[0].min--
  assert.throws(() => parseRecord(JSON.stringify(earlier), when(world.min)), /夹页/)
  data.folds = { leaves: [{ min, count, id }], pairs: [] }
  await assert.rejects(continueRecord(JSON.stringify(data), now), /夹页/)
})

test('非法的页码、夹入时间、配对、额外文字、伪造地名和穿越的背页都过不了校验', async () => {
  const s = sendFlour()
  const a = flour(s)
  s.edit('keep', a.id)
  backAtTable(s)
  const b = seek(s, 'table')
  s.edit('pair', a.id, b.id)
  const { w, r } = s
  const raw = s.save(),
    time = when(w.min)
  const check = (fn) => {
    const x = JSON.parse(raw)
    fn(x.folds.leaves, x.folds.pairs, x.folds, x)
    assert.throws(() => parseRecord(JSON.stringify(x), time), /夹页/)
  }
  for (const fn of [
    (l, p, f, x) => (x.folds = null),
    (l, p, f) => (f.extra = true),
    (l) => (l[1].place = '南栖'),
    (l) => (l[0].text = '回信'),
    (l) => (l[0].id = 0),
    (l) => (l[0].id = 2 ** 53),
    (l) => (l[0].min = 1.5),
    (l) => (l[1].count = -1),
    (l) => (l[0].count = '14'),
    (l) => l[1].count++,
    (l) => l[1].min++,
    (l) => l.reverse(),
    (l) => l.push(l[1]),
    (l) => l.splice(0),
    (l) => (l[0].min = 0),
    (l, p) => p[0].push(1),
    (l, p) => (p[0][0] = b.id),
    (l, p) => (p[0][1] = 88),
    (l, p) => p.push(p[0]),
    (l, p) => (p[0] = null),
  ])
    check(fn)
  assert.throws(() => parseRecord(raw.replace('"count":14', '"count":-0'), time), /夹页/)
  for (const patch of [
    (l) => l[1].count--, // same minute but before sitting down
    (l) => l[0].min--, // same action count but before the letter
    (l, p) => p[0].reverse(),
    (l, p) => (l[0].id = p[0][0] = 171),
  ]) {
    const x = JSON.parse(raw)
    patch(x.folds.leaves, x.folds.pairs)
    await assert.rejects(restore(parseRecord(JSON.stringify(x), time), time), /最近|来信/)
  }
  const slots = new Map()
  const db = vault({ getItem: (k) => slots.get(k) ?? null, setItem: (k, v) => slots.set(k, v) })
  db.write(r, w, time)
  const previous = new Map(slots)
  const invalid = JSON.parse(raw)
  invalid.folds.leaves[0].id = invalid.folds.pairs[0][0] = 171
  await assert.rejects(restore(parseRecord(JSON.stringify(invalid), time), time))
  assert.deepEqual(slots, previous)
  await s.reload()
})

test('移除操作只接受实际动作。不能夹带任意文字、继承字段、数组或 getter', () => {
  const s = sendFlour(),
    id = flour(s).id
  s.edit('keep', id)
  const remove = { type: 'remove', id }
  let read = false
  for (const op of [
    null,
    Object.create(remove),
    Object.assign([], remove),
    { ...remove, from: 0 },
    { ...remove, text: '伪造' },
    { ...remove, [Symbol()]: 0 },
    {
      id,
      get type() {
        read = true
        return 'remove'
      },
    },
    { ...remove, prior: false },
  ])
    refused(s, () => editFolds(s.r, s.w, op))
  assert.equal(read, false)
  assert.equal(s.pages()[0].front.id, id)
})

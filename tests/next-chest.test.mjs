import test from 'node:test'
import assert from 'node:assert/strict'
import { DAY, sceneAt, visibleEvents } from '../next/events.js'
import { blank, sample } from '../next/origin.js'
import { advance, act } from '../next/world.js'
import { itemTrail } from '../next/item-trail.js'
import { recentBreak } from '../next/afterwork.js'
import { sillView } from '../next/sill.js'
import { OFFERS } from '../next/editions.js'
import { validChestAction } from '../next/chest.js'
import { cards, pageOf, spaceFor } from '../next/chest-view.js'
import { currentVisit } from '../next/reunion.js'
import {
  baseWorld,
  startRecord,
  restore,
  pack,
  parseRecord,
  intervene,
  continueRecord,
  recordSpace,
  fitsActions,
} from '../next/vault.js'

const epoch = Date.UTC(2026, 11, 30, 16)
const now = (w) => epoch + w.min * 60000
function game(changes = {}, seed = 4201781) {
  const r = startRecord({ ...sample(), date: '2026-12-30', ...changes }, epoch, seed)
  const w = baseWorld(r)
  function play(type, fields = {}) {
    const result = intervene(r, w, { type, ...fields })
    assert.ok(result.ok, result.message)
    return result
  }
  const go = (place, island = w.me.island) => {
    if (w.me.place !== place || island !== w.me.island || w.me.away) play('travel', { place, island })
  }
  const box = (put = [], take = []) => play('sortChest', list(w, put, take))
  const craft = () => {
    play('collect')
    play('make', { item: w.me.bag[0].id })
    return w.me.bag[0]
  }
  return { r, w, me: w.me, play, go, box, craft }
}
const list = (w, put = [], take = []) => ({ type: 'sortChest', turn: w.me.chestTurn ?? 0, put, take })
const replay = async (r, w) => {
  const text = pack(r, w, now(w))
  const restored = await restore(parseRecord(text, now(w)), now(w))
  assert.deepEqual(restored, w)
  return restored
}
function denied(w, r, a, reason) {
  const before = structuredClone(w),
    old = structuredClone(r.log)
  const result = intervene(r, w, a)
  assert.ok(!result.ok)
  if (reason) assert.match(result.message, reason)
  assert.deepEqual(w, before)
  assert.deepEqual(r.log, old)
}

test('手选四个同名结之一放下。满包时可以等量对换，不必送人。旧收据和原件一起跨年', async () => {
  const { w, r, go, me, craft, box, play } = game()
  const pieces = []
  for (const island of w.islands) {
    for (const place of ['码头', '工坊', '海边', '潮汐站', '灯塔', '面包店', '电台', '图书馆']) {
      if (pieces.length === 31) break
      go(place, island)
      pieces.push(craft())
      advance(w, 1)
    }
  }
  assert.equal(me.bag.length, 32)
  go('菜园', me.home)
  denied(w, r, { type: 'collect' }, /住处.*木箱/)
  go('住处')
  const [a, b] = [pieces[16], pieces[8]]
  assert.equal(a.name, '双环绳结')
  assert.equal(b.name, a.name)
  const tag = itemTrail(a)
  assert.equal(tag.found.island, '望潮岛')
  const otherLives = structuredClone(w.people)
  const rest = recentBreak(w)
  box([a.id])
  assert.deepEqual(w.people, otherLives)
  assert.deepEqual(recentBreak(w), rest)
  assert.equal(me.chest[a.id].item, a)
  assert.equal(me.chest[a.id].at, w.min)
  assert.equal(w.events[0].visibility, 'private')
  assert.equal(sceneAt(w, w.events[0].id, 0), null)
  assert.deepEqual(me.known, [])
  go('菜园')
  play('collect')
  assert.equal(me.bag.length, 32)
  go('住处')
  denied(w, r, list(w, [], [a.id]), /缺 1 格/)
  box([b.id], [a.id])
  assert.equal(me.bag.length, 32)
  assert.equal(me.bag[0], a)
  assert.equal(me.chest[a.id], undefined)
  assert.equal(me.chest[b.id].item, b)
  box([a.id], [b.id])
  assert.equal(me.bag[0], b)
  advance(w, 365 * DAY)
  const copy = await replay(r, w)
  assert.deepEqual(itemTrail(copy.me.chest[a.id].item), tag)
  assert.equal(itemTrail(copy.me.bag[0]).found.island, '南栖')
  box([b.id], [a.id])
  assert.equal(me.bag[0], a)
  assert.deepEqual(itemTrail(a), tag)
  assert.ok(!visibleEvents(w, 0).some((e) => e.verb === '整理木箱'))
  await replay(r, w)
})

test('室内选好后走到门外、同分返回或再存回同一件都得再核对。在手和在家不能重用', async () => {
  const { w, r, go, me, play, box } = game()
  play('collect')
  const rope = me.bag[0]
  denied(w, r, list(w, [rope.id]), /住处/)
  go('住处')
  const first = list(w, [rope.id])
  play('stepAway', { x: 0, z: 2 })
  denied(w, r, first, /住处/)
  go('住处')
  denied(w, r, first, /上次/)
  const second = list(w, [rope.id])
  box([rope.id])
  const putAt = w.min
  denied(w, r, { type: 'make', item: rope.id })
  denied(w, r, list(w, [rope.id], [me.bag[0].id]))
  const back = list(w, [], [rope.id])
  box([], [rope.id])
  denied(w, r, second, /上次/)
  box([rope.id])
  denied(w, r, back, /上次/)
  go('码头', '南栖')
  denied(w, r, { type: 'travel', place: '住处' }, /私人/)
  denied(w, r, list(w, [], [rope.id]), /住处/)
  denied(w, r, { type: 'make', item: rope.id })
  go('住处', me.home)
  assert.equal(me.chest[rope.id].at, putAt)
  box([], [rope.id])
  play('make', { item: rope.id })
  const knot = me.bag[0]
  assert.equal(knot.source, rope.id)
  assert.equal(knot.name, '双环绳结')
  assert.deepEqual(itemTrail(knot).found, {
    kind: 'found',
    name: rope.name,
    at: putAt,
    place: '码头',
    island: me.home,
  })
  denied(w, r, list(w, [rope.id]))
  await replay(r, w)
})

test('只接受1至8件真实物号。装饰字段、符号、访问器、替身和疏数组在复制前就拒绝', async () => {
  const { w, r, go } = game()
  go('住处')
  const good = list(w, [1])
  const raw = JSON.parse(pack(r, w, now(w)))
  const prior = structuredClone(w)
  const get = () => {
    throw Error('不能执行这个属性')
  }
  for (const malformed of [
    {},
    { type: 'sortChest' },
    { ...good, actor: -1 },
    { ...good, island: w.me.island },
    { ...good, target: 0 },
    { ...good, turn: -1 },
    { ...good, turn: '1' },
    { ...good, take: [1] },
    { ...good, take: [2, 2] },
    { ...good, put: [] },
    ...[
      null,
      '1',
      1,
      [{ id: 1 }],
      [[1]],
      ['1'],
      [0],
      [-1],
      [1.9],
      [NaN],
      [Infinity],
      [2 ** 53],
      new Array(1),
      [, 1],
      Object.assign(new Array(1), { a: 1 }),
      Object.assign([1], { x: 1 }),
      Object.assign([1], { [Symbol()]: 1 }),
      Object.defineProperty([1], 'hidden', { value: 1 }),
      Object.setPrototypeOf([1], null),
      Object.defineProperty([1], 0, { enumerable: true, get }),
      [1, 2, 3, 4, 5, 6, 7, 8, 9],
    ].map((put) => ({ ...good, put })),
    { ...good, put: [1, 2, 3, 4], take: [5, 6, 7, 8, 9] },
  ]) {
    const a = { ...malformed, type: 'sortChest' }
    assert.equal(validChestAction(a), false)
    assert.ok(!act(w, a).ok)
    assert.throws(() => intervene(r, w, a), /木箱/)
    assert.deepEqual(w, prior)
    assert.deepEqual(r.log, raw.log)
  }
  assert.ok(validChestAction({ ...good, put: [1, 2, 3, 4], take: [5, 6, 7, 8] }))
  denied(w, r, list(w, [1, 2]))
  denied(w, r, list(w, [], [1]))
  const bad = { ...raw, log: raw.log.concat({ min: 0, action: { ...good, take: [1] } }) }
  assert.throws(() => parseRecord(JSON.stringify(bad), epoch), /木箱/)
  bad.log.at(-1).action = list(w, [21])
  await assert.rejects(restore(parseRecord(JSON.stringify(bad), epoch), epoch), /不一致/)
  const frozen = Object.freeze([1])
  assert.ok(intervene(r, w, { ...good, put: frozen }).ok)
  await replay(r, w)
})

for (const when of ['先收好', '先归档'])
  test(when + '再过季。木尺和第一道弯保留，木箱里没有阳光，另一盆量了也不挤掉它', async () => {
    const { w, r, go, me, play, box, craft } = game({ count: 2, startMinute: 480 }, 19)
    function pot(side) {
      go('菜园')
      const p = craft()
      go('住处')
      play('placePot', { item: p.id, side })
      return p
    }
    function clearDiary() {
      for (let i = 0; i < 96; i++) {
        go('码头')
        go('住处')
      }
      advance(w, 75 * DAY)
    }
    const item = pot(1).id
    const moments = [w.events[0].id]
    for (let i = 0; i < 8; i++) {
      advance(w, 15)
      play('markPot', { item })
      moments.push(w.events[0].id)
    }
    advance(w, 90)
    const before = sillView(w, me)
    play('takePot', { item })
    if (when === '先归档') {
      clearDiary()
      assert.deepEqual(
        w.measurements.map((x) => x.id),
        moments,
      )
    }
    box([item])
    clearDiary()
    const other = pot(-1).id
    play('markPot', { item: other })
    play('takePot', { item: other })
    clearDiary()
    assert.deepEqual(
      me.chest[item].album.map((x) => x.id),
      moments,
    )
    assert.ok(!w.measurements.some((x) => x.item === item))
    assert.equal(w.measurements.filter((e) => e.item === other).length, 2)
    assert.equal(me.chest[item].item.plant.marks.length, 8)
    assert.equal(sillView(w, me), null)
    denied(w, r, { type: 'placePot', item, side: 1 })
    await replay(r, w)
    box([other], [item])
    play('placePot', { item, side: 1 })
    const later = sillView(w, me)
    for (const field of ['points', 'marks', 'height', 'face']) assert.deepEqual(later[field], before[field])
    for (const id of moments) {
      assert.equal(sceneAt(w, id).sill.item.id, item)
      assert.equal(sceneAt(w, id, 0), null)
    }
    denied(w, r, list(w, [item]))
    play('takePot', { item })
    box([item])
    clearDiary()
    assert.equal(me.chest[item].album.length, 9)
    box([], [item])
    assert.deepEqual(
      w.measurements.map((x) => x.id),
      moments,
    )
    await replay(r, w)
  })

test('旧档已在家里，同分钟另存后第一次整理从头编号，旧章节不能接受这张清单', async () => {
  const { w, r, go, craft } = game()
  const piece = craft()
  go('住处')
  const old = JSON.stringify({ ...JSON.parse(pack(r, w, epoch)), rules: OFFERS })
  const { record, world } = await continueRecord(old, epoch)
  assert.equal(world.me.chestTurn, undefined)
  assert.notEqual(record.id, r.id)
  assert.equal(record.log.length, r.log.length)
  const cmd = list(world, [piece.id])
  assert.equal(cmd.turn, 0)
  assert.ok(intervene(record, world, cmd).ok)
  assert.equal(world.me.chestTurn, 1)
  const copy = await replay(record, world)
  assert.deepEqual(itemTrail(copy.me.chest[piece.id].item), itemTrail(piece))
  const forged = JSON.parse(old)
  forged.log.push({ min: 0, action: cmd })
  await assert.rejects(continueRecord(JSON.stringify(forged), epoch), /不一致/)
  const changed = JSON.parse(pack(record, world, epoch))
  changed.chapters[0].count++
  await assert.rejects(restore(parseRecord(JSON.stringify(changed), epoch), epoch), /不一致/)
})

test('最后一条行动可以明知地用完。没有退路时，原件留在家里，读档和导出仍可用', async () => {
  const { r, w, go } = game({ count: 2 })
  for (let i = 0; i < 24998; i++) go(i % 2 ? '码头' : '海边')
  go('住处')
  const put = list(w, [1]),
    undo = { ...list(w, [], [1]), turn: put.turn + 1 }
  assert.equal(recordSpace(r).rows, 1)
  assert.equal(fitsActions(r, w.min, put), true)
  assert.equal(fitsActions(r, w.min, put, undo), false)
  assert.equal(spaceFor(r, w, put).final, true)
  assert.ok(intervene(r, w, put).ok)
  assert.equal(recordSpace(r).full, true)
  assert.equal(fitsActions(r, w.min, undo), false)
  assert.equal(spaceFor(r, w, undo).ok, false)
  const before = structuredClone(w)
  assert.throws(
    () => intervene(r, w, undo),
    (err) => err.code === 'LEDGER_FULL',
  )
  assert.deepEqual(w, before)
  const copy = await replay(r, w)
  assert.equal(copy.me.bag.length, 0)
  assert.equal(itemTrail(copy.me.chest[1].item).kind, 'arrival')
})

test('涌来的长广播先占满了文字容量。清单说能否放与实际写入逐字相符', async () => {
  const { r, w, go, play } = game({ count: 2 })
  go('电台')
  const cost = (a) => JSON.stringify({ min: w.min, action: a }).length + 1
  const home = { type: 'travel', island: w.me.home, place: '住处' }
  const put = { type: 'sortChest', turn: 1, put: [1], take: [] }
  const back = { type: 'sortChest', turn: 2, put: [], take: [1] }
  const post = { type: 'post', text: '潮'.repeat(500) }
  while (recordSpace(r, w.min).units > cost(post) + cost(home) + cost(put)) {
    play('post', post)
    advance(w, 30)
  }
  // Leave room for the outgoing list with less than the cost of a return.
  const extra = recordSpace(r, w.min).units - cost(home) - cost(put)
  const fixed = cost({ ...post, text: '' })
  if (extra > fixed) play('post', { text: '风'.repeat(extra - fixed) })
  go('住处')
  const room = recordSpace(r, w.min)
  assert.ok(room.rows > 15000)
  assert.ok(room.units >= cost(put) && room.units < cost(put) + cost(back))
  const warning = spaceFor(r, w, put)
  assert.equal(warning.ok, true)
  assert.equal(warning.final, true)
  assert.match(warning.note, /字符/)
  play('sortChest', put)
  assert.equal(recordSpace(r, w.min).units, room.units - cost(put))
  assert.equal(spaceFor(r, w, back).ok, false)
  const last = structuredClone(w)
  assert.throws(
    () => intervene(r, w, back),
    (err) => err.code === 'LEDGER_FULL',
  )
  assert.deepEqual(w, last)
  await replay(r, w)
})

test('从图书馆收下的回礼按接手时刻和入箱时刻找。未见过的制作时间不能用于搜索', async () => {
  const { r, w, me, play, go, box } = game(
    {
      ...blank(epoch),
      name: '秋池',
      date: '2024-06-01',
      startMinute: 600,
      count: 2,
      interests: [],
      overrides: { social: 85, empathy: 65, autonomy: 15 },
    },
    1,
  )
  go('码头', '南栖')
  play('greet', { target: 0 })
  play('give', { target: 0, item: me.bag[0].id })
  go('码头', me.home)
  advance(w, 4620)
  const date = me.appointments[0]
  play('accept', { target: 0 })
  go('码头', date.island)
  go(date.place)
  advance(w, date.at - w.min)
  const visit = currentVisit(w, 0)
  play('takeReturn', { item: visit.offer.item, target: 0, visit: visit.id })
  const gift = me.bag[0]
  play('goodbye', { target: 0, visit: visit.id })
  go('住处', me.home)
  advance(w, DAY)
  const arrival = w.min
  box([gift.id])
  const find = (world) =>
    cards(
      world.me,
      (n) => '时刻' + n,
      (id) => world.people[id].name,
    ).take
  for (const world of [w, await replay(r, w)]) {
    const before = structuredClone(world)
    const items = find(world)
    assert.equal(pageOf(items, '时刻' + gift.at).count, 0)
    assert.equal(pageOf(items, '采集').count, 0)
    assert.equal(pageOf(items, '阿澜 南栖 图书馆 时刻6410').rows[0].item.id, gift.id)
    assert.equal(pageOf(items, '时刻' + arrival).count, 1)
    assert.deepEqual(world, before)
  }
  box([], [gift.id])
  assert.equal(gift, me.bag[0])
  assert.equal(itemTrail(gift).at, 6410)
  await replay(r, w)
})

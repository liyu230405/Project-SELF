import assert from 'node:assert/strict'
import test from 'node:test'
import { sample, blank } from '../next/origin.js'
import { advance } from '../next/world.js'
import { DAY, visibleEvents } from '../next/events.js'
import { BREAD } from '../next/editions.js'
import { currentVisit } from '../next/reunion.js'
import {
  baseWorld,
  startRecord,
  restore,
  pack,
  parseRecord,
  intervene,
  continueRecord,
} from '../next/vault.js'
import { itemTrail } from '../next/item-trail.js'
import { description, pocketRow, paperTag } from '../next/pocket.js'

const epoch = Date.UTC(2026, 11, 30, 16)
const now = (w) => epoch + w.min * 60000
const info = (item) => description(item, String, (id) => ['阿澜', '小屿'][id])
const label = (x) => [pocketRow(x, info(x)), paperTag(x, info(x))]
function fixture(draft = { ...sample(), date: '2026-12-30' }, seed = 4201781) {
  const r = startRecord(draft, epoch, seed),
    w = baseWorld(r)
  const play = (type, fields = {}) => {
    const result = intervene(r, w, { type, ...fields })
    assert.ok(result.ok, result.message)
    return result
  }
  return { w, r, play }
}

test('四处码头捡绳，同地同时做成四个双环结。九十天后能逐一找到原来的海岸，读签和筛选不改历史', async () => {
  const { r, w, play } = fixture()
  const places = w.islands
  assert.equal(places.length, 4)
  assert.deepEqual(itemTrail(w.me.bag[0]), { kind: 'arrival' })
  const inputs = []
  for (const island of places) {
    if (island !== w.me.island) play('travel', { island, place: '码头' })
    play('collect')
    const input = w.me.bag[0]
    assert.equal(input.name, '一段旧缆绳')
    inputs.push(input)
    assert.deepEqual(itemTrail(input), { kind: 'found', name: input.name, island, place: '码头', at: w.min })
  }
  play('travel', { island: w.me.home, place: '菜园' })
  for (const input of inputs) {
    play('make', { item: input.id })
    const knot = w.me.bag[0]
    assert.equal(knot.name, '双环绳结')
    assert.equal(knot.source, input.id)
    assert.equal(itemTrail(input), null)
    assert.equal(itemTrail(knot).found.island, input.island)
    assert.equal(itemTrail(knot).place, '菜园')
  }
  const read = (world) =>
    world.me.bag.map((x) => ({ key: x.id, info: info(x), tag: itemTrail(x), view: label(x) }))
  const initial = read(w)
  const unit = initial[0]
  assert.match(unit.info.summary, /云角/)
  assert.deepEqual(
    unit.info.lines.map((a) => a.place),
    ['云角 · 码头', '白鹭屿 · 菜园'],
  )
  assert.equal(new Set(initial.slice(0, 4).map((x) => x.info.summary)).size, 4)
  const trail = itemTrail(w.me.bag[0])
  trail.found.island = '调换第一张'
  for (let i = 0; i < 220; i++) play('travel', { place: i % 2 ? '码头' : '工坊' })
  advance(w, 90 * DAY)
  assert.equal(
    visibleEvents(w).some((e) => e.verb === '收集材料'),
    false,
  )
  const frozen = structuredClone(w)
  const previous = structuredClone(r)
  assert.deepEqual(read(w), initial)
  assert.deepEqual(w, frozen)
  assert.deepEqual(r, previous)
  const text = pack(r, w, now(w))
  assert.doesNotMatch(text, /手里接过|纸签|亲手做好|取材于|绳结|一段旧缆绳/)
  const loaded = await restore(parseRecord(text, now(w)), now(w))
  assert.deepEqual(loaded, w)
  assert.deepEqual(read(loaded), initial)
  // The very same travel and handwork actions also ran on the previous
  // edition. Even the paper now outside the diary can be read honestly.
  const old = JSON.stringify({ ...JSON.parse(text), rules: BREAD })
  const { world, record } = await continueRecord(old, now(w))
  assert.deepEqual(read(world), initial)
  const after = await restore(parseRecord(pack(record, world, now(w)), now(w)), now(w))
  assert.deepEqual(read(after), initial)
})

test('回礼只记下我接过的这一面。谢绝不添加，想送回作者又被婉拒，纸签仍跟原物在一起', async () => {
  const { w, r, play } = fixture(
    {
      ...blank(epoch),
      date: '2024-06-01',
      name: '秋池',
      startMinute: 600,
      count: 2,
      interests: [],
      overrides: { social: 85, empathy: 65, autonomy: 15 },
    },
    1,
  )
  play('travel', { island: '南栖' })
  play('greet', { target: 0 })
  const bookmark = w.me.bag[0]
  assert.equal(play('give', { item: bookmark.id, target: 0 }).outcome, 'accepted')
  assert.equal(itemTrail(bookmark), null)
  play('travel', { island: w.me.home })
  advance(w, 4620)
  const appointment = w.me.appointments[0]
  play('accept', { target: 0 })
  play('travel', { island: appointment.island })
  play('travel', { place: appointment.place })
  advance(w, appointment.at - w.min)
  const visit = currentVisit(w, 0)
  const answer = { target: 0, visit: visit.id, item: visit.offer.item }
  const item = w.people[0].bag.find((i) => i.id === answer.item)
  assert.equal(itemTrail(item), null)
  const before = pack(r, w, now(w))
  const other = parseRecord(before, now(w))
  const clone = await restore(other, now(w))
  assert.ok(intervene(other, clone, { type: 'declineReturn', ...answer }).ok)
  assert.equal(clone.me.bag.length, 0)
  assert.equal(itemTrail(clone.people[0].bag.find((i) => i.id === answer.item)), null)
  play('takeReturn', answer)
  assert.equal(item, w.me.bag[0])
  assert.equal(item.at, 4740)
  assert.deepEqual(itemTrail(item), { kind: 'received', island: '南栖', place: '图书馆', at: 6410, from: 0 })
  const received = info(item)
  assert.deepEqual(received.lines, [{ label: '从阿澜手里接过', place: '南栖 · 图书馆', time: '6410' }])
  assert.doesNotMatch(JSON.stringify(received), /4740|取材|亲手做好/)
  assert.doesNotMatch(JSON.stringify(info(structuredClone(item))), /4740|6410|取材|亲手做好/)
  const after = label(item)
  assert.equal(play('give', { target: 0, item: item.id }).outcome, 'declined')
  assert.deepEqual(label(item), after)
  play('goodbye', { target: 0, visit: visit.id })
  advance(w, 365 * DAY)
  const copy = await restore(parseRecord(pack(r, w, now(w)), now(w)), now(w))
  assert.deepEqual(label(copy.me.bag[0]), after)
})

test('散步中打结不能称作还在码头。岛名只写在纸签上，不进入标记或绘图', async () => {
  const draft = { ...sample(), date: '2026-12-30', island: '江<&>棠' }
  const { w, r, play } = fixture(draft)
  play('collect')
  const material = w.me.bag[0]
  const initial = itemTrail(material)
  assert.equal(initial.place, '码头')
  assert.doesNotMatch(label(material).join(''), /江<&>棠/)
  play('stepAway', { x: 2, z: 2 })
  play('make', { item: material.id })
  const item = w.me.bag[0]
  const tag = itemTrail(item)
  assert.equal(tag.place, '散步途中')
  assert.deepEqual(tag.found, initial)
  const view = label(item).join('')
  assert.match(view, /江&lt;&amp;&gt;棠/)
  assert.doesNotMatch(view, /江<&>棠/)
  const raw = pack(r, w, now(w))
  const again = await restore(parseRecord(raw, now(w)), now(w))
  assert.deepEqual(itemTrail(again.me.bag[0]), tag)
  assert.equal(itemTrail(structuredClone(item)), null)
})

test('同一只盆端进端出，纸签仍是采集的那份。两个世界的同号种子各有出处', async () => {
  const a = fixture(),
    b = fixture()
  for (const [story, island] of [
    [a, '白鹭屿'],
    [b, '望潮岛'],
  ]) {
    const { w, r, play } = story
    play('travel', { island, place: '菜园' })
    play('collect')
    const seed = w.me.bag[0]
    play('travel', { island: w.me.home, place: '住处' })
    play('make', { item: seed.id })
    const pot = w.me.bag[0],
      item = pot.id
    const tag = itemTrail(pot)
    assert.equal(tag.found.island, island)
    play('placePot', { item, side: 1 })
    play('markPot', { item })
    advance(w, DAY)
    play('takePot', { item })
    assert.equal(w.me.bag[0], pot)
    assert.deepEqual(itemTrail(pot), tag)
    const copy = await restore(parseRecord(pack(r, w, now(w)), now(w)), now(w))
    assert.deepEqual(itemTrail(copy.me.bag[0]), tag)
  }
  assert.equal(a.w.me.bag[0].id, b.w.me.bag[0].id)
  assert.notDeepEqual(itemTrail(a.w.me.bag[0]), itemTrail(b.w.me.bag[0]))
})

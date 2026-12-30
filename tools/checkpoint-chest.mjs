// Use real trips, interventions, saves and replay. This is a packing
// pressure test, not an estimate of the rate at which a player will craft.
// node tools/checkpoint-chest.mjs [--full]
import assert from 'node:assert/strict'
import { sample, calendar } from '../next/origin.js'
import { DAY, visibleEvents } from '../next/events.js'
import { PLACES, advance } from '../next/world.js'
import { startRecord, baseWorld, pack, restore, parseRecord, intervene } from '../next/vault.js'
import { itemTrail } from '../next/item-trail.js'
import { cards, pageOf, PAGE } from '../next/chest-view.js'
import { BUNDLE } from '../next/chest.js'

const epoch = Date.UTC(2026, 11, 30, 16)
const full = process.argv.includes('--full')
const standard = () => ({ ...sample(), date: '2026-12-30' })
async function route(count, days, loads, wholeMap = false) {
  const record = startRecord({ ...standard(), count }, epoch, 4201781)
  const w = baseWorld(record)
  const { me } = w
  const noOne = () => assert.fail('This route cannot know a donor')
  let trips = 0,
    moves = 0,
    early,
    tag,
    made = 0,
    blocked = null
  const play = (type, fields = {}) => {
    const result = intervene(record, w, { type, ...fields })
    assert.ok(result.ok, result.message)
  }
  const go = (island, place) => {
    if (me.place !== place || me.island !== island) play('travel', { island, place })
  }
  const stops = wholeMap
    ? w.islands.flatMap((i) => PLACES.filter((x) => x !== '住处').map((x) => [i, x]))
    : [[me.home, '码头']]
  daysLoop: for (let day = 1; day <= days; day++) {
    for (const [island, place] of stops) {
      if (me.bag.length === 32) {
        if (!loads) {
          const result = intervene(record, w, { type: 'collect' })
          assert.ok(!result.ok)
          assert.match(result.message, /木箱/)
          blocked = day
          advance(w, (days - day + 1) * DAY)
          break daysLoop
        }
        go(me.home, '住处')
        trips++
        for (let batch = 0; batch < loads; batch++) {
          const put = me.bag
            .filter((x) => x.id !== 1)
            .slice(-BUNDLE)
            .map((x) => x.id)
          assert.equal(put.length, BUNDLE)
          play('sortChest', { turn: me.chestTurn, put, take: [] })
          moves++
        }
      }
      go(island, place)
      play('collect')
      play('make', { item: me.bag[0].id })
      made++
      early ??= me.bag[0]
      tag ??= itemTrail(early)
    }
    advance(w, DAY)
  }
  assert.equal(w.min, days * DAY)
  const held = me.bag.concat(Object.values(me.chest ?? {}).map((x) => x.item))
  assert.equal(held.length, made + 1)
  assert.equal(new Set(held.map((i) => i.id)).size, made + 1)
  assert.ok(held.every((i) => i.owner === -1))
  assert.equal(me.known.length, 0)
  assert.equal(made, loads ? days * stops.length : 31)
  assert.equal(blocked, loads ? null : 32)
  const stamp = (min) => {
    const { day, time } = calendar(w.checkpoint, min)
    return `第 ${day} 天 · ${time}`
  }
  const now = epoch + w.min * 60000
  const before = pack(record, w, now)
  const loaded = parseRecord(before, now)
  const recovered = await restore(loaded, now)
  assert.deepEqual(recovered, w)
  const renderStart = performance.now()
  const archived = cards(recovered.me, stamp, noOne).take
  const search = pageOf(archived, '双环绳结 第 1 天 ' + me.home)
  const elapsed = Math.round(performance.now() - renderStart)
  assert.equal(archived.length, moves * BUNDLE)
  assert.equal(search.count, loads ? 1 : 0)
  if (loads) {
    const oldest = pageOf(archived, '', Number.MAX_SAFE_INTEGER)
    assert.equal(oldest.pages, Math.ceil(archived.length / PAGE))
    assert.ok(oldest.rows.some((x) => x.item.id === early.id))
    const chosen = search.rows[0].item
    assert.deepEqual(chosen, early)
    assert.deepEqual(itemTrail(chosen), tag)
    const again = (type, fields) => assert.ok(intervene(loaded, recovered, { type, ...fields }).ok)
    again('travel', { island: me.home, place: '住处' })
    again('sortChest', {
      turn: recovered.me.chestTurn,
      put: recovered.me.bag.length === 32 ? [1] : [],
      take: [chosen.id],
    })
    assert.equal(recovered.me.bag[0], chosen)
    const againCopy = await restore(parseRecord(pack(loaded, recovered, now), now), now)
    assert.deepEqual(againCopy, recovered)
    assert.deepEqual(itemTrail(againCopy.me.bag[0]), tag)
  }
  return {
    count,
    days,
    made,
    blocked,
    trips,
    moves,
    actions: record.log.length,
    stored: archived.length,
    bag: me.bag.length,
    units: before.length,
    availableMakingEntries: visibleEvents(w).filter((e) => e.verb === '动手制作').length,
    loadedSearchMs: elapsed,
  }
}

const runs = []
for (const count of full ? [2, 3, 8] : [2]) {
  for (const loads of [0, 1, 2]) {
    const result = await route(count, 90, loads)
    assert.equal(result.trips, [0, 8, 4][loads])
    assert.equal(result.actions, [62, 204, 196][loads])
    runs.push(result)
  }
}
if (full) {
  runs.push(await route(2, 365, 2))
  runs.push(await route(8, 90, 1, true))
}
console.table(runs)

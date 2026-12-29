import { test } from 'node:test'
import assert from 'node:assert/strict'
import { harvest, plantSeed, waterPlant, waterPlot, cropAge } from '../src/venues.js'
import { advance, buy, lock, sampleCP, unreadDm, tell, markChat } from '../src/sim.js'
import { interiors, publicSites } from '../src/layout.js'
import { islandActions, islandScreens, runThing } from '../src/island.js'
import { networkScreens } from '../src/network.js'
import { deskScreens } from '../src/desk.js'
import { pieceScreens } from '../src/workshop.js'
import { newSave, parseSave, serialize } from '../src/storage.js'

const start = () => newSave(sampleCP(), { seed: 4201781 })
test('planting is a real sequence; stock, moisture and harvest survive reload', () => {
  const r = start(),
    w = r.lines[0]
  assert(!plantSeed(w))
  assert(buy(w, 2, '从海滨花园买入'))
  assert.equal(w.cash, 17)
  assert(plantSeed(w))
  assert(!plantSeed(w))
  assert(!w.bag.includes('一包种子'))
  assert.equal(cropAge(w), 0)
  assert(waterPlot(w))
  assert(!waterPlot(w))
  advance(w, 1440)
  assert(!harvest(w))
  const newer = parseSave(serialize(r)).lines[0]
  advance(newer, 1440)
  assert(interiors(newer, 'park').find((x) => x.key === 'plant').grown)
  assert(harvest(newer))
  assert(!harvest(newer))
  assert(newer.bag.includes('一盆薄荷'))
  assert(!w.bag.includes('一盆薄荷'))
  assert.equal(newer.objects[3].verb, '从海滨花园买入')
})
test('watering and switches are local to each location', () => {
  const w = start().lines[0]
  assert(waterPlant(w, 'park'))
  assert(!waterPlant(w, 'park'))
  assert(waterPlant(w, 'home'))
  assert(!waterPlant(w, 'home'))
  assert(waterPlant(w, 'attic'))
  const app = { zone: 'secret', w, mutate: (fn) => fn(w), rebuild() {} }
  runThing(app, { id: 'lamp' })
  assert(w.lights)
  assert.equal(w.lamps.secret, false)
  advance(w, 1440)
  assert(waterPlant(w, 'home'))
  lock(w)
  assert(!waterPlant(w, 'park'))
  assert(!harvest(w))
  assert(!plantSeed(w))
})
test('every public venue object has a unique key and a working action', () => {
  const w = start().lines[0]
  const entries = { ...islandActions, ...islandScreens, ...networkScreens, ...deskScreens, ...pieceScreens }
  for (const zone of Object.keys(publicSites)) {
    const layout = interiors(w, zone)
    assert.equal(new Set(layout.map((item) => item.key)).size, layout.length)
    for (const x of layout.filter((o) => o.action))
      assert(x.action === 'photoShot' || Object.hasOwn(entries, x.action))
  }
})
test('looking at a station, a TV and the front hall triggers distinct actions', () => {
  const w = start().lines[0],
    calls = []
  const app = { zone: 'home', w, show: (k) => calls.push(k), act: (k) => calls.push(k) }
  for (const id of ['radio', 'tv', 'wallclock', 'wardrobe', 'artwork', 'window']) runThing(app, { id })
  assert.deepEqual(calls, ['tuner', 'tv', 'time', 'look', 'prints', 'windowView'])
})
test('reading one conversation leaves messages from other residents alone', () => {
  const w = start().lines[0]
  assert.equal(unreadDm(w), 1)
  w.people[2].activity = '吹海风'
  tell(w, 2, '你好')
  markChat(w, 2)
  assert.equal(unreadDm(w, 2), 0)
  assert.equal(unreadDm(w), 1)
  assert(w.fresh)
  markChat(w, 0)
  assert.equal(unreadDm(w), 0)
  tell(w, 2, '今天忙什么？')
  assert.equal(unreadDm(w), 1)
})

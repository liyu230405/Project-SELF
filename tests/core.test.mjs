import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  checkpoint,
  sampleCP,
  createWorld,
  advance,
  tell,
  visit,
  give,
  askSecret,
  post,
  price,
  buy,
  checkTask,
  recover,
  lock,
  originId,
  dateAt,
  isSleeping,
} from '../src/sim.js'
import { newSave, parseSave, save, serialize, branch, change, openTime, readStore } from '../src/storage.js'
import {
  portLayout,
  pointNear,
  pathTo,
  interiors,
  sideAt,
  waterEnd,
  homeStart,
  publicSites,
  canPlace,
  setFurniture,
} from '../src/layout.js'
const clock = Date.parse('2026-05-26T04:12:00Z')
const start = () => newSave(sampleCP(), { seed: 4201781 }, clock)
const world = () => start().lines[0]
const frozen = () =>
  checkpoint({
    name: '示例本人',
    date: '2023-07-06',
    answers: ['浅绿色的瓷碗放在厨房窗台上。'],
    likes: [5],
    sample: false,
  })
test('Checkpoint rejects missing, future and invalid records', () => {
  assert.throws(() => checkpoint({ date: '2099-01-01', answers: ['one'] }))
  assert.throws(() => checkpoint({ date: '2024-02-30', answers: ['x'] }))
  assert.throws(() => checkpoint({ date: '2025-01-02', answers: [] }))
  const cp = frozen()
  assert.throws(() => {
    cp.answers[0] = 'later'
  })
  assert.equal(cp.answers[1], '')
})
test('identical starting self across alternate lines, no future leakage', () => {
  const r = newSave(frozen(), { seed: 2323 }, clock),
    w = r.lines[0]
  w.papers.push({ title: 'not public', body: 'not carried into a branch', at: w.min })
  post(w, -1, 'not past', '岛屿来信')
  tell(w, 0, 'a newly shared clue')
  advance(w, 14400)
  const alt = branch(r, 43613, clock)
  assert.equal(alt.cp.date, w.cp.date)
  assert.equal(originId(alt.cp), originId(w.cp))
  assert.equal(alt.papers.length, 0)
  assert(!JSON.stringify(alt).includes('a newly shared clue'))
  assert(!JSON.stringify(alt).includes('not past'))
  assert(!alt.cp.sample)
  assert.equal(alt.boat.state, 'absent')
  assert.equal(dateAt(alt), '2023-07-07')
  assert(!JSON.stringify([w.news, w.posts]).includes('浅绿色'))
})
test('a personal recollection belongs to private dialogue, not a headline', () => {
  const w = createWorld(frozen(), { seed: 81 })
  w.people[0].activity = '休息'
  assert.match(tell(w, 0, '你记得以前的事吗'), /浅绿色的瓷碗/)
  advance(w, 1440)
  assert(!JSON.stringify(w.posts).includes('瓷碗'))
  assert(!JSON.stringify(w.news).includes('瓷碗'))
})
test('deterministic event clock, same result in 1,008 x 10 min vs one week', () => {
  const w = world(),
    x = world()
  for (let i = 0; i < 1008; i++) advance(w, 10)
  advance(x, 10080)
  assert.deepEqual(w, x)
})
test('balanced residents, capped archives, activity and rooms evolve', () => {
  const cp = frozen(),
    r = newSave(cp, { count: 100, seed: 42 }, clock),
    w = r.lines[0]
  advance(w, 30 * 1440)
  assert.equal(w.people.length, 100)
  assert(
    w.people.every((p) => p.bonds.length > 0 && p.memo.length > 0 && p.decor.length && p.diary.length > 0),
  )
  assert(w.track.length <= 160)
  assert(w.events.length <= 240)
  assert(w.posts.length <= 150)
  assert(w.people[0].done > 0)
  assert.deepEqual(parseSave(serialize(r, clock)).lines[0], w)
})
test('user gives real item exactly once, public news resolves to its post', () => {
  const w = world()
  assert(visit(w, 0).yes)
  assert(!askSecret(w))
  assert.match(give(w, 0, 0), /出发/)
  assert(!w.bag.includes('黄铜铆钉'))
  assert.equal(w.boat.state, 'friend')
  assert(askSecret(w))
  assert.equal(w.people[0].activity, '给小红船取名字')
  const s = w.news[0].stories[0]
  assert.equal(s.icon, 0)
  assert.equal(s.text, w.posts.find((p) => p.id === s.id).text)
  assert.equal(w.objects[0].item, '黄铜铆钉')
  assert.equal(w.placed.length, 0)
  advance(w, 1440 * 2)
  assert.equal(w.boat.state, 'friend')
})
test('the resident finds an alternative without a player', () => {
  const w = world()
  advance(w, 24 * 60)
  assert.equal(w.boat.state, 'self')
  assert(w.bag.includes('黄铜铆钉'))
  assert(w.posts.some((p) => p.text.includes('铜丝')))
})
test('no entry when asleep, private message is answered later', () => {
  const w = world()
  advance(w, 23 * 60 - w.min)
  assert(isSleeping(w.people[0]))
  assert.equal(visit(w, 0).yes, false)
  tell(w, 0, '今天在吗？')
  assert.equal(w.dms[0].role, -1)
  advance(w, 8 * 60)
  assert.equal(w.dms[0].role, 0)
  assert.equal(w.schedule.length, 0)
})
test('time skip on resume is bounded, cannot fabricate real study records', () => {
  const w = world(),
    n = w.min
  assert.equal(recover(w, clock, clock - 3000).used, 0)
  assert.equal(recover(w, clock, clock + 60000, false).used, 0)
  assert.equal(recover(w, clock, clock + 60 * 86400000).used, 43200)
  assert.equal(w.study.length, 0)
  assert.equal(w.min, n + 43200)
})
test('world changes preserve distinct clocks and do not borrow outcomes', () => {
  const r = start(),
    one = r.lines[0]
  advance(one, 200)
  const two = branch(r, 113, clock)
  advance(two, 60)
  change(r, 0, clock + 180000)
  assert.equal(one.min, 1253)
  assert.equal(two.min, 1110)
  assert.notDeepEqual(one.people, two.people)
  assert.equal(r.lines.length, 2)
})
test('save guard catches two windows, corruption and incompatible archives', () => {
  let raw = ''
  const store = {
    getItem() {
      return raw
    },
    setItem(_, v) {
      raw = v
    },
  }
  const a = start()
  save(a, store, clock)
  const b = readStore(store)
  assert.deepEqual(b, a)
  save(a, store, clock + 1000)
  const expected = raw
  assert.throws(() => save(b, store, clock + 2000), /窗口/)
  assert.equal(raw, expected)
  for (const x of ['bad', '{}', 'null', '{"__proto__":{"polluted":true}}', '{"format":"other","lines":[]}'])
    assert.throws(() => parseSave(x))
  assert.equal({}.polluted, undefined)
  const invalid = JSON.parse(raw)
  invalid.lines[0].people[0].interest = 8888
  assert.throws(() => parseSave(JSON.stringify(invalid)))
})
test('no offline simulation when paused and consistent resume', () => {
  const r = start(),
    w = r.lines[0]
  r.speed = 0
  openTime(r, clock + 86400000)
  assert.equal(w.min, 1050)
  r.speed = 1
  openTime(r, clock + 86400000 + 7200000)
  assert.equal(w.min, 1170)
})
test('one work shift per hour, inventory and market', () => {
  const w = world()
  assert.equal(price(w, 0), 3)
  assert(buy(w, 0))
  assert.equal(w.cash, 18)
  assert(checkTask(w, '整理'))
  assert.equal(w.cash, 22)
  assert(!checkTask(w, '整理'))
  w.cash = 0
  assert(!buy(w, 1))
  const r = newSave(sampleCP(), { abundant: true })
  assert.equal(price(r.lines[0], 1), 0)
})
test('observation cannot be forked into a mutable copy', () => {
  const a = start()
  lock(a.lines[0])
  assert.throws(() => branch(a, 192))
  assert(!checkTask(a.lines[0], '值班'))
})
test('every accessible spot has a walkable route on its side of the water', () => {
  const w = world()
  for (let zone of [
    'home',
    'other',
    'neighbor',
    'town',
    'secret',
    'attic',
    'tunnel',
    ...Object.keys(publicSites),
  ]) {
    const sea = zone === 'town',
      objects = sea ? portLayout() : interiors(w, zone)
    for (const o of objects) {
      const pos = sea ? waterEnd[sideAt(o.x)] : homeStart
      const near = pointNear(objects, sea, pos, o, sea ? 0.79 : 0.56)
      assert.ok(near, zone + ' ' + o.id)
      const path = pathTo(objects, sea, pos, near)
      assert.ok(path, 'No route to ' + o.id + ' at ' + zone)
    }
  }
  assert.equal(pathTo(portLayout(), true, waterEnd[0], waterEnd[1]), null)
})
test('furniture arrangements cannot overlap exits, player or one another', () => {
  const w = world(),
    items = interiors(w, 'home'),
    lamp = items.find((x) => x.id === 'lamp')
  assert(!canPlace(items, { ...lamp, x: homeStart[0], z: homeStart[1] }, homeStart))
  assert(!canPlace(items, { ...lamp, x: 0.42, z: 3.63 }, homeStart))
  assert(!canPlace(items, { ...lamp, x: -0.6, z: -3 }, homeStart))
  const next = { ...lamp, x: -4, z: 2 }
  assert(canPlace(items, next, homeStart))
  setFurniture(w, next)
  assert.equal(interiors(w, 'home').find((o) => o.id === 'lamp').x, -4)
})
test('eight worlds fit a local save without player photos', () => {
  const r = start()
  for (let i = 0; i < 8; i++) {
    if (i) branch(r, 563 + i * 79, clock)
    advance(r.lines[i], 30 * 1440)
  }
  const doc = serialize(r, clock)
  assert.equal(parseSave(doc).lines.length, 8)
  assert.throws(() => branch(r))
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { coPresent, DAY, dayOf, midnight, visibleEvents } from '../next/events.js'
import { habitScore, valueWeight } from '../next/habits.js'
import { practice } from '../next/life.js'
import { NOD, useEdition } from '../next/editions.js'
import { atOpenDay, openDay, planOuting, stepOuting } from '../next/visits.js'

const copy = w => JSON.parse(JSON.stringify(w))
const calm = { weatherAt: () => '晴朗' }
const fog = { weatherAt: () => '浓雾' }

function fresh(seed = 1, count = 3) {
  const islands = Array.from({ length: count }, (_, i) => '岛' + i)
  const people = islands.slice(1).map((island, id) => ({
    id, name: '未署名' + id, island, location: island, place: '工坊', routine: {}, visited: [island],
    traits: { social: 60, risk: 50, novelty: 50, autonomy: 50 }, energy: 70,
    values: ['亲密'], interests: ['阅读'], relationships: {},
  }))
  return {
    seed, min: 0, startMinute: 120, islands, people,
    me: { id: -1, home: islands[0], island: islands[0], place: '码头', appointments: [], known: [] },
    seq: 0, events: [], origins: [], milestones: [], personal: [],
  }
}

function plan(w, p = w.people[0], day = 0, options = {}) {
  const zero = midnight(w, day)
  return planOuting(w, p, day, {
    weekend: false, practice, habitScore, valueWeight, wake: zero + 420, bed: zero + 1320,
    meals: [438, 735, 1105].map(t => zero + t), ...options,
  })
}

function visiting(local = false) {
  for (let seed = 0; seed < 100; seed++) {
    const w = fresh(seed)
    const p = w.people[0]
    const trip = plan(w)
    if (trip?.island !== (local ? p.island : w.me.home)) continue
    p.routine.outing = trip
    w.min = trip.at
    return w
  }
  assert.fail('这一组没有任何自愿到访者')
}

test('每轮所有岛各办一次，允许连办，三轮内每岛都能办早、中、晚场', () => {
  let repeated = false
  for (let n = 3; n <= 9; n++) {
    for (let seed = 0; seed < 16; seed++) {
      const w = fresh(seed, n)
      const slots = new Map(w.islands.map(i => [i, new Set()]))
      let last
      for (let round = 0; round < 6; round++) {
        const hosts = new Set()
        for (let day = round * n; day < (round + 1) * n; day++) {
          const a = openDay(w, day)
          assert.ok(a.start < a.end && dayOf(w, a.start) === day && dayOf(w, a.end) === day)
          assert.ok(a.place !== '住处' && a.activity)
          slots.get(a.island).add(a.start - midnight(w, day))
          hosts.add(a.island)
          if (last === a.island) repeated = true
          last = a.island
        }
        assert.deepEqual(hosts, new Set(w.islands))
        if (round === 2) for (const times of slots.values()) assert.equal(times.size, 3)
      }
    }
  }
  assert.ok(repeated)
})

test('告示跨午夜可回查，只依赖公开地图、时钟和种子，查看不暴露姓名或预约', () => {
  const w = fresh()
  w.startMinute = 1439
  w.me.appointments.push({ target: 0, status: 'agreed', at: 888 })
  const saved = copy(w)
  const yesterday = openDay(w)
  const tomorrow = openDay(w, 1)
  assert.deepEqual(Object.keys(tomorrow).sort(), ['activity', 'day', 'end', 'island', 'place', 'start'])
  assert.deepEqual(w, saved)
  w.min++
  assert.deepEqual(openDay(w), tomorrow)
  w.min += 365 * DAY
  delete w.me
  delete w.people
  assert.deepEqual(openDay(w, 0), yesterday)
  assert.deepEqual(openDay(w, 1), tomorrow)
  assert.throws(() => openDay(w, -1), RangeError)
})

test('亲临公告地点才算在场，离开、睡着、未开场和闭场都不算', () => {
  const w = fresh()
  const a = openDay(w)
  Object.assign(w.me, { island: a.island, place: a.place })
  w.min = a.start - 1
  assert.equal(atOpenDay(w), false)
  w.min++
  assert.equal(atOpenDay(w), true)
  w.me.away = { x: 2, z: 1 }
  assert.equal(atOpenDay(w), false)
  delete w.me.away
  w.me.island = w.islands.find(i => i !== a.island)
  assert.equal(atOpenDay(w), false)
  const p = w.people[0]
  p.location = a.island
  p.place = a.place
  p.sleeping = true
  assert.equal(atOpenDay(w, p), false)
  p.sleeping = false
  assert.equal(atOpenDay(w, p), true)
  w.min = a.end
  assert.equal(atOpenDay(w, p), false)
})

test('同一告示可以无人赴会。旧版读书偏好能改变图书馆的决定，新版尚未读书就不带上选座的答案', () => {
  let empty = 0, changed = 0
  for (let seed = 0; seed < 256; seed++) {
    const w = fresh(seed)
    if (w.people.every(p => !plan(w, p))) empty++
    const person = w.people[0]
    const now = [0, 100].map(base => plan(w, { ...person, habits: { reading: { base } } }, 0,
      { habitScore: () => base }))
    assert.deepEqual(now[0], now[1])
    useEdition(w, NOD)
    const low = plan(w, w.people[0], 0, { habitScore: () => 0 })
    const high = plan(w, w.people[0], 0, { habitScore: () => 100 })
    if (!!low !== !!high) {
      assert.equal(openDay(w).place, '图书馆')
      assert.ok(high)
      changed++
    }
  }
  assert.ok(empty > 0 && changed > 0)
})

test('访客先在我的码头停五至十二分钟，再到会场，返程可在码头再次看到新东西', () => {
  const w = visiting()
  const p = w.people[0]
  const a = openDay(w)
  const stops = []
  const onPier = (world, visitor, e) => {
    assert.equal(visitor.place, '码头')
    assert.equal(visitor.location, a.island)
    assert.ok(visitor.visited.includes(a.island))
    assert.equal(e.at, world.min)
    assert.equal(e.place, visitor.place)
    stops.push(e.verb)
  }
  const pause = stepOuting(w, p, { ...calm, onPier })
  assert.ok(pause >= 5 && pause <= 12)
  assert.equal(coPresent(p, w.me), true)
  assert.equal(atOpenDay(w, p), false)
  assert.equal(p.routine.outing.at, w.min + pause)
  const restored = copy(w)
  w.min += pause - 1
  stepOuting(w, p, { ...calm, onPier })
  assert.equal(p.place, '码头')
  w.min++
  const stay = stepOuting(w, p, { ...calm, onPier })
  assert.equal(atOpenDay(w, p), true)
  assert.equal(coPresent(p, w.me), false)
  assert.equal(p.activity, a.activity)
  assert.ok(stay >= 15 && w.min + stay <= a.end)
  restored.min += pause
  stepOuting(restored, restored.people[0], calm)
  assert.deepEqual(w, restored)
  w.min += stay
  stepOuting(w, p, { ...calm, onPier })
  assert.deepEqual(stops, ['搭船去串门', '去码头候船'])
  assert.equal(p.routine.outing, null)
  assert.deepEqual(w.me.known, [])
  assert.deepEqual(visibleEvents(w), [])
})

test('浓雾可取消渡海，同岛仍可参加，均不冒充下船或触发异岛见闻', () => {
  for (const local of [false, true]) {
    const w = visiting(local)
    const p = w.people[0]
    stepOuting(w, p, { ...fog, onPier: () => assert.fail('没有渡海') })
    assert.equal(p.location, p.island)
    assert.deepEqual(p.visited, [p.island])
    assert.equal(p.routine.outing, null)
    assert.equal(atOpenDay(w, p), local)
    assert.equal(w.events[0].verb, local ? '参加开放日' : '临时改变主意')
  }
})

test('昨天听过的广播能改变目的地。今天的广播不会提前起效，也不会修改告示', () => {
  let visitor
  for (let seed = 0; seed < 64; seed++) {
    const w = fresh(seed)
    const p = w.people[0]
    const before = openDay(w, 1)
    const ordinary = plan(w, p, 1)
    p.signal = { id: 27, at: DAY, island: w.me.home }
    assert.deepEqual(plan(w, p, 1), ordinary)
    p.signal.at = 0
    const trip = plan(w, p, 1)
    assert.deepEqual(openDay(w, 1), before)
    if (!trip?.cause) continue
    w.seq = 27
    p.routine.outing = trip
    w.min = trip.at
    const pause = stepOuting(w, p, calm)
    assert.equal(p.place, '码头')
    w.min += pause
    stepOuting(w, p, calm)
    assert.equal(w.events[0].verb, '循着广播来访')
    assert.equal(w.events[0].cause, p.signal.id)
    assert.equal(p.place, '电台')
    assert.equal(p.location, w.me.home)
    visitor = p
    break
  }
  assert.ok(visitor)
})

test('朋友回访提前下船，约定时才交给原有见面规则，广播和开放日都不能抢占', () => {
  const w = fresh()
  const [host, guest] = w.people
  const visit = { day: 1, at: midnight(w, 1) + 930, island: host.island, place: '工坊', source: 29 }
  for (const p of w.people) {
    p.signal = { id: 28, at: 0, island: w.me.home }
    p.promise = { ...visit }
    p.routine.outing = plan(w, p, 1)
    assert.equal(p.routine.outing.appointment, true)
  }
  const arrived = []
  function keepPromise(world, person) {
    assert.equal(world.min, visit.at)
    assert.equal(person.location, visit.island)
    person.place = person.promise.place
    person.promise = null
    arrived.push(person.id)
  }
  assert.equal(host.routine.outing.at, visit.at)
  w.min = guest.routine.outing.at
  const pause = stepOuting(w, guest, { ...calm, keepPromise })
  assert.ok(pause >= 5 && pause <= 12)
  assert.equal(w.min + pause, visit.at)
  assert.equal(guest.place, '码头')
  assert.deepEqual(arrived, [])
  w.min = visit.at
  for (const p of w.people) stepOuting(w, p, { ...calm, keepPromise })
  assert.ok(coPresent(host, guest))
  assert.deepEqual(arrived, [host.id, guest.id])
  assert.equal(host.routine.outing, null)
  assert.ok(guest.routine.outing.returning)
})

test('已有约定、临时插队、离开码头或错过下一段，均不从别处补记参加', () => {
  const w = visiting()
  const p = w.people[0]
  const trip = p.routine.outing
  w.me.appointments = [{ target: p.id, status: 'agreed', at: trip.at + 8 }]
  w.min = 0
  assert.equal(plan(w), null)
  w.min = trip.at
  const interrupted = copy(w)
  stepOuting(w, p, calm)
  assert.equal(p.routine.outing, null)
  assert.equal(p.location, p.island)
  interrupted.me.appointments = []
  const wait = stepOuting(interrupted, interrupted.people[0], calm)
  for (const change of ['otherPlace', 'otherIsland', 'late', 'away']) {
    const x = copy(interrupted)
    const q = x.people[0]
    x.min += wait
    if (change === 'otherPlace') q.place = '工坊'
    if (change === 'otherIsland') q.location = q.island
    if (change === 'late') x.min += 25
    if (change === 'away') q.away = { x: 1, z: 1 }
    const old = [q.location, q.place]
    stepOuting(x, q, calm)
    assert.deepEqual([q.location, q.place], old)
    assert.equal(q.routine.outing, null)
    assert.equal(x.events.length, 1)
  }
})

test('已经在朋友岛上也不能提前见面，错过码头停靠窗口不会把旧约留到明天', () => {
  for (const early of [false, true]) {
    const w = fresh()
    const [host, guest] = w.people
    const at = midnight(w, 1) + 930
    guest.promise = { day: 1, at, island: host.island, place: '电台', source: 29 }
    guest.routine.outing = plan(w, guest, 1)
    const hooks = { ...calm, keepPromise: () => assert.fail('不能伪造见面') }
    if (early) {
      guest.location = host.island
      w.min = guest.routine.outing.at
      const wait = stepOuting(w, guest, hooks)
      assert.equal(w.min + wait, at)
      assert.equal(guest.routine.outing.at, at)
    } else {
      w.min = at - 3
      stepOuting(w, guest, hooks)
      assert.equal(guest.promise, null)
      assert.equal(guest.routine.outing, null)
      assert.equal(guest.location, guest.island)
    }
  }
})

test('饭点、睡觉和已结束的场次都会改变计划。未接受的邀请不替本人作决定', () => {
  const w = visiting()
  const p = w.people[0]
  const trip = p.routine.outing
  w.min = 0
  const a = openDay(w)
  w.me.appointments.push({ target: p.id, status: 'pending', at: trip.at })
  assert.deepEqual(plan(w), trip)
  assert.equal(plan(w, p, 0, { bed: trip.at + 15 }), null)
  assert.equal(plan(w, p, 0, { meals: [trip.at, trip.at + 45] }), null)
  w.min = a.end
  assert.equal(plan(w), null)
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DAY, record, sceneAt, visibleEvents } from '../next/events.js'
import { blank } from '../next/origin.js'
import { playState, reels, watchState } from '../next/scenes.js'
import { isPot, MAX_MARKS, previewPot, sillView, validSillAction } from '../next/sill.js'
import { tendSill } from '../next/sill-life.js'
import { baseWorld, intervene, pack, parseRecord, restore, startRecord } from '../next/vault.js'
import { act, advance, PLACES, weatherAt } from '../next/world.js'

const epoch = Date.UTC(2026, 11, 30)
const at = (minute) => epoch + minute * 60000
const fresh = (seed = 3, draft = {}) => {
  const r = startRecord(
    {
      ...blank(epoch),
      name: '秋池',
      date: '2024-06-01',
      startMinute: 360,
      count: 2,
      interests: ['种植'],
      ...draft,
    },
    epoch,
    seed,
  )
  const w = baseWorld(r)
  function doIt(type, args = {}) {
    const result = intervene(r, w, { type, ...args })
    assert.ok(result.ok, type + ' / ' + result.message)
    return result
  }
  return { w, r, doIt }
}

function ready(seed, draft, side = 1) {
  const state = fresh(seed, draft)
  const { w, doIt } = state
  doIt('travel', { place: '菜园' })
  doIt('collect')
  const input = w.me.bag[0]
  doIt('make', { item: input.id })
  const original = w.me.bag[0]
  assert.ok(isPot(original))
  assert.equal(original.source, input.id)
  assert.ok(!w.me.bag.includes(input))
  doIt('travel', { place: '住处' })
  const pot = { item: original.id }
  if (side) doIt('placePot', { ...pot, side })
  return { ...state, original, pot }
}

test('先拾种做成真盆。只准本人在自家操作，不能夹带目标、时间或模拟状态', async () => {
  const { w, r, doIt } = fresh()
  const valid = { type: 'placePot', item: 3, side: 1 }
  assert.ok(validSillAction(valid))
  for (const bad of [
    null,
    'placePot',
    { ...valid, actor: -1 },
    { ...valid, target: 0 },
    { ...valid, at: 5 },
    { ...valid, stage: 5 },
    { ...valid, item: 3.5 },
    { ...valid, item: '3' },
    { ...valid, item: 0 },
    { ...valid, item: -1 },
    { ...valid, item: Number.MAX_SAFE_INTEGER + 1 },
    { ...valid, side: 0 },
    { ...valid, side: true },
    { ...valid, side: '1' },
    { ...valid, type: 'takePot' },
    { ...valid, type: 'turnPot' },
    { ...valid, type: 'markPot' },
    { type: 'keepPot', item: 3 },
    { type: 'placePot', item: 3 },
    { type: 'markPot' },
    Object.assign(Object.create({ actor: 1 }), valid),
  ]) {
    assert.equal(validSillAction(bad), false)
    assert.equal(act(w, bad).ok, false)
  }
  const before = structuredClone(w)
  assert.throws(() => intervene(r, w, { ...valid, target: 0 }))
  assert.deepEqual(w, before)
  doIt('travel', { place: '住处' })
  assert.equal(intervene(r, w, valid).ok, false)
  assert.equal(intervene(r, w, { ...valid, item: w.me.bag[0].id }).ok, false)
  assert.equal(w.me.bag.length, 1)
  const forged = JSON.parse(pack(r, w, epoch))
  forged.log.push({ min: 0, action: valid })
  await assert.rejects(restore(parseRecord(JSON.stringify(forged), epoch), epoch), /行动记录/)
  forged.log.at(-1).action.side = 0
  assert.throws(() => parseRecord(JSON.stringify(forged), epoch))
})

test('试摆不转移物权。离开门口、渡海、再捡一份材料都不能远程转盆或冒充原件', () => {
  const { w, r, doIt, original, pot } = ready(3, {}, 0)
  const before = structuredClone(w)
  const log = structuredClone(r.log)
  for (const side of [-1, 1]) {
    const preview = previewPot(w, original, side)
    assert.equal(preview.side, side)
    assert.deepEqual(preview.points, [[0, 0]])
    preview.points[0][0] = 500
    preview.item.name = '伪造'
    preview.marks.push({ at: 10, height: 100 })
  }
  assert.equal(previewPot(w, structuredClone(original), 1), null)
  assert.equal(previewPot(w, original, 0), null)
  assert.equal(previewPot(w, w.me.bag[1], -1), null)
  assert.deepEqual(before, w)
  assert.deepEqual(log, r.log)
  doIt('placePot', { ...pot, side: -1 })
  assert.equal(w.me.sill, original)
  assert.ok(!w.me.bag.includes(original))
  assert.deepEqual(playState(w, false).sill, sillView(w, w.me))
  assert.equal(previewPot(w, original, -1), null)
  assert.equal(act(w, { type: 'placePot', ...pot, side: -1 }).ok, false)
  doIt('stepAway', { x: 2, z: 1 })
  for (const leave of [false, true]) {
    if (leave) {
      doIt('travel', { island: w.people[0].island, place: '菜园' })
      doIt('collect')
    }
    const remote = structuredClone(w)
    assert.equal(playState(w, false).sill, null)
    for (const type of ['markPot', 'turnPot', 'takePot']) assert.equal(act(w, { type, ...pot }).ok, false)
    assert.equal(act(w, { type: 'travel', place: '住处' }).ok, !leave)
    if (leave) assert.deepEqual(w, remote)
  }
  doIt('travel', { island: w.me.home, place: '住处' })
  const wrong = w.me.bag[0]
  assert.equal(act(w, { type: 'turnPot', item: wrong.id }).ok, false)
  assert.equal(w.me.sill, original)
})

test('06:00–12:00 同一束晴光，中途九点转一次，后来即便长回中心也留着原先的弯', () => {
  const { w, doIt, pot } = ready()
  assert.equal(sillView(w, w.me).weather, '晴朗')
  advance(w, 180)
  const morning = sillView(w, w.me)
  assert.equal(morning.light, 'morning')
  assert.deepEqual(morning.points, [
    [0, 0],
    [15, 15.75],
  ])
  const none = structuredClone(w)
  const twice = structuredClone(w)
  doIt('turnPot', pot)
  const turned = sillView(w, w.me)
  assert.equal(turned.face, -1)
  assert.deepEqual(turned.points, [
    [0, 0],
    [-15, 15.75],
  ])
  for (let i = 0; i < 2; i++) assert.ok(act(twice, { type: 'turnPot', ...pot }).ok)
  assert.deepEqual(sillView(twice, twice.me), morning)
  for (const state of [w, none, twice]) advance(state, 180)
  assert.deepEqual(sillView(w, w.me).points, [
    [0, 0],
    [-15, 15.75],
    [0, 31.5],
  ])
  assert.equal(sillView(w, w.me).light, 'afternoon')
  assert.deepEqual(sillView(none, none.me).points, [
    [0, 0],
    [30, 31.5],
  ])
  assert.deepEqual(sillView(twice, twice.me), sillView(none, none.me))
  assert.equal(sillView(w, w.me, 0), null)
  assert.equal(sillView(w, w.me, w.min + 1), null)
  assert.deepEqual(sillView(w, w.me, 180), turned)
})

test('刻度随盆走，黑夜与背包都不生长。取回后换窗续长，读档、逐分钟与整段离线相同', async () => {
  const { w, r, doIt, original, pot } = ready(3, { startMinute: 120 })
  doIt('markPot', pot)
  assert.deepEqual(sillView(w, w.me).marks, [{ at: 0, height: 0 }])
  advance(w, 240)
  assert.equal(sillView(w, w.me).height, 0)
  assert.equal(intervene(r, w, { type: 'markPot', ...pot }).ok, false)
  advance(w, 180)
  doIt('turnPot', pot)
  advance(w, 180)
  doIt('markPot', pot)
  const measured = sillView(w, w.me)
  const originalShot = sceneAt(w, w.seq)
  assert.deepEqual(originalShot.sill, measured)
  doIt('takePot', pot)
  assert.equal(w.me.bag[0], original)
  assert.equal(sillView(w, w.me), null)
  assert.deepEqual(sceneAt(w, w.seq).sill, measured)
  advance(w, 3 * DAY)
  const preview = previewPot(w, original, -1)
  for (const field of ['height', 'face', 'points', 'marks']) assert.deepEqual(preview[field], measured[field])
  doIt('placePot', { ...pot, side: -1 })
  assert.deepEqual(sillView(w, w.me), preview)
  const save = pack(r, w, at(w.min))
  const split = structuredClone(w)
  for (let i = 0; i < 4 * DAY; i++) advance(split, 1)
  advance(w, 4 * DAY)
  assert.deepEqual(split, w)
  assert.deepEqual(await restore(parseRecord(save, at(w.min)), at(w.min)), w)
  const grown = sillView(w, w.me)
  assert.ok(grown.mature)
  assert.equal(grown.height, 157.5)
  assert.deepEqual(grown.points.slice(0, measured.points.length), measured.points)
  assert.deepEqual(grown.marks, measured.marks)
  assert.deepEqual(sceneAt(w, originalShot.id), originalShot)
  assert.equal(w.events.filter((e) => e.sill && e.actor === -1).length, 6)
  assert.equal(w.me.sill, original)
})

test('木尺刻满不会擦掉第一道，收盆时背包无空位则原件和记录都不动', () => {
  const { w, doIt, original, pot } = ready(3, { count: 4 })
  for (let i = 0; i < MAX_MARKS; i++) {
    doIt('markPot', pot)
    advance(w, 30)
  }
  const marks = sillView(w, w.me).marks
  assert.equal(marks.length, MAX_MARKS)
  assert.equal(marks[0].height, 0)
  assert.equal(act(w, { type: 'markPot', ...pot }).ok, false)
  for (const island of w.islands) {
    for (const place of PLACES.slice(1)) {
      if (w.me.bag.length >= 32) break
      doIt('travel', { island, place })
      if (island !== w.me.home || place !== '菜园') doIt('collect')
    }
  }
  doIt('travel', { island: w.me.home, place: '住处' })
  assert.equal(w.me.bag.length, 32)
  const before = structuredClone(w)
  assert.equal(act(w, { type: 'takePot', ...pot }).ok, false)
  assert.deepEqual(w, before)
  assert.equal(w.me.sill, original)
  assert.deepEqual(sillView(w, w.me).marks, marks)
})

test('同岛同日换窗可以改变倾向，改岛名不改变天气。离岛后仍生长，没有动作就没有照看记录', () => {
  const east = ready(3, { startMinute: 120 })
  const west = ready(3, { startMinute: 120 }, -1)
  const away = ready(3, { startMinute: 120, island: '小院' })
  for (const { w } of [east, west, away]) advance(w, DAY)
  const morning = sillView(east.w, east.w.me)
  const evening = sillView(west.w, west.w.me)
  assert.ok(morning.points.at(-1)[0] > 0)
  assert.ok(evening.points.at(-1)[0] < 0)
  // Renaming a home cannot reroll its forecast.
  assert.deepEqual(sillView(away.w, away.w.me).points, morning.points)
  const { w, doIt } = east
  doIt('travel', { island: w.people[0].island, place: '码头' })
  advance(w, 6 * DAY)
  const log = visibleEvents(w).filter((e) => e.sill)
  assert.deepEqual(
    log.map((e) => e.sillAction),
    ['placePot'],
  )
  assert.equal(playState(w, false).sill, null)
  doIt('travel', { island: w.me.home, place: '住处' })
  const matured = sillView(w, w.me)
  assert.equal(matured.island, w.me.home)
  assert.ok(matured.mature)
  assert.deepEqual(matured.marks, [])
  assert.deepEqual(matured.points.slice(0, morning.points.length), morning.points)
})

test('过了夜、别人的菜园、正在睡觉或本人只是看了一个镜头，都不能替人物拿种子或布置住处', () => {
  const { w } = fresh(3, { startMinute: 120 })
  const p = w.people[0]
  assert.equal(tendSill(w, w.me), null)
  for (const condition of ['睡着', '离开', '隔日', '别岛', '别人的记录', '没有劳动']) {
    const s = structuredClone(w)
    const owner = s.people[0]
    owner.project.theme = '种植'
    owner.place = '菜园'
    owner.sleeping = condition === '睡着'
    if (condition === '离开') owner.away = { x: 0, z: 0 }
    if (condition === '别岛') owner.location = s.people[1].island
    record(
      s,
      condition === '别人的记录' ? 1 : owner.id,
      'item',
      condition === '没有劳动' ? '送人' : '收集材料',
      '测试',
      { island: owner.location, place: owner.place },
    )
    if (condition === '隔日') s.min += DAY
    const before = structuredClone(s)
    assert.equal(tendSill(s, owner), null)
    assert.deepEqual(s, before)
  }
  advance(w, 480)
  assert.ok(p.sillSeed)
  assert.equal(p.sill, undefined)
  for (const state of ['睡着', '小睡', '不在家']) {
    const s = structuredClone(w)
    const owner = s.people[0]
    owner.place = '住处'
    owner.sleeping = state === '睡着'
    if (state === '不在家') owner.location = s.people[1].island
    record(s, 0, state === '小睡' ? 'rest' : 'activity', state === '小睡' ? '小睡一会儿' : '打理住处', '测试')
    const before = structuredClone(s)
    assert.equal(tendSill(s, owner), null)
    assert.deepEqual(s, before)
  }
})

test('真实日程可出现室内外两种打算，私家种子与项目物料独立，只有亲自回家才留下镜头', async () => {
  const { w, r } = fresh(3, { startMinute: 120 })
  advance(w, 7 * DAY)
  const [a, b] = w.people
  const events = visibleEvents(w, 'all').reverse()
  const story = events.filter((e) => e.actor === a.id && e.sill)
  assert.deepEqual(
    story.map((e) => e.sillAction),
    ['placePot', 'turnPot', 'keepPot'],
  )
  assert.ok(b.outdoorGarden && !b.sill && !b.sillSeed)
  const origin = sceneAt(w, story[0].cause, a.id)
  assert.equal(origin.place, '菜园')
  assert.ok(origin.sillOrigin && origin.at < story[0].at)
  assert.equal(origin.item, a.sill.source)
  const gardenWork = sceneAt(w, origin.cause, a.id)
  assert.ok(gardenWork && gardenWork.place === '菜园')
  assert.notEqual(gardenWork.item, origin.item)
  assert.ok(events.filter((e) => e.thread && e.actor === a.id).every((e) => e.item !== origin.item))
  assert.ok(!a.bag.some((i) => [origin.item, a.sill.id].includes(i.id)))
  assert.ok(!a.shelf.some((i) => [origin.item, a.sill.id].includes(i.id)))
  for (const frame of story) {
    const prior = events[events.indexOf(frame) - 1]
    assert.equal(prior.actor, a.id)
    assert.equal(prior.place, '住处')
    assert.equal(prior.at, frame.at)
    assert.ok(['拉开窗帘', '打理住处'].includes(prior.verb))
    assert.equal(frame.sill.at, frame.at)
    assert.equal(frame.sill.island, a.island)
    assert.equal(frame.sill.item.id, a.sill.id)
    assert.equal(sceneAt(w, frame.id, -1), null)
    assert.equal(sceneAt(w, frame.id, b.id), null)
    if (frame.sillAction === 'keepPot') assert.ok(Math.abs(frame.sill.points.at(-1)[0]) >= 5)
  }
  const first = story[0]
  const before = structuredClone(w)
  const film = reels(w, a.id).find((s) => s.id === first.id)
  const still = watchState(w, film)
  assert.equal(still.sill.height, 0)
  assert.equal(still.sillAction, 'placePot')
  assert.ok(sillView(w, a).mature)
  still.sill.points[0][0] = 99
  film.sill.marks.push({ at: 1, height: 100 })
  sceneAt(w, first.id, 'all').sill.item.owner = -1
  sillView(w, a).points[0][1] = 98
  assert.deepEqual(w, before)
  assert.deepEqual(w.me.known, [])
  assert.deepEqual(r.log, [])
  const saved = pack(r, w, at(w.min))
  advance(w, DAY * 83)
  assert.deepEqual(await restore(parseRecord(saved, at(w.min)), at(w.min)), w)
  assert.ok(!b.sill && !b.sillSeed)
  assert.deepEqual(sceneAt(w, first.id, 'all').sill, first.sill)
  assert.equal(sceneAt(w, b.outdoorGarden.id, b.id).verb, '还是留在菜园种')
})

function bring(seed) {
  const session = ready(seed)
  const { w, pot, doIt } = session
  doIt('markPot', pot)
  advance(w, 180)
  doIt('turnPot', pot)
  advance(w, 60)
  doIt('markPot', pot)
  const present = sillView(w, w.me)
  doIt('takePot', pot)
  const resident = w.people[0]
  const packet = resident.sillSeed
  doIt('travel', { island: resident.location, place: resident.place })
  doIt('greet', { target: resident.id })
  const offer = doIt('give', { target: resident.id, ...pot })
  const exchange = w.events[0]
  return { ...session, present, resident, packet, offer, exchange }
}

test('同一礼物能被婉拒、接手照料，或收下留在包里。已有的另一份种子不会跟着消失', async () => {
  const declined = bring(1)
  assert.equal(declined.offer.outcome, 'declined')
  assert.equal(declined.original.owner, -1)
  assert.ok(declined.w.me.bag.includes(declined.original))
  for (const seed of [12, 16]) {
    const { w, r, original, resident, packet, present, offer, exchange } = bring(seed)
    assert.ok(packet && offer.outcome === 'accepted')
    assert.ok(!w.me.bag.includes(original) && resident.bag.includes(original))
    assert.equal(original.owner, resident.id)
    assert.ok(!resident.sill)
    const now = at(w.min)
    const saved = pack(r, w, now)
    advance(w, 7 * DAY)
    const place = w.events.find((e) => e.actor === resident.id && e.sillAction === 'placePot')
    assert.ok(place.at > exchange.at)
    assert.equal(sceneAt(w, place.id), null)
    assert.equal(sceneAt(w, place.id, 1), null)
    if (seed === 12) {
      assert.equal(resident.sill, original)
      assert.equal(resident.sillSeed, packet)
      assert.equal(place.cause, exchange.id)
      assert.equal(place.sill.item.owner, resident.id)
      assert.equal(place.sill.item.maker, -1)
      for (const field of ['points', 'height', 'marks', 'face']) {
        assert.deepEqual(place.sill[field], present[field])
      }
      assert.ok(!resident.bag.includes(original) && !resident.shelf.includes(original))
    } else {
      assert.equal(resident.sill.source, packet.id)
      assert.ok(!resident.sillSeed && resident.bag.includes(original))
      const held = w.events.find((e) => e.verb === '先把礼物收好' && e.item === original.id)
      assert.equal(held.cause, exchange.id)
      assert.equal(held.sill, undefined)
      assert.ok(held.sillOrigin)
      assert.equal(sceneAt(w, held.id), null)
      assert.deepEqual(original.plant.marks, present.marks)
    }
    assert.equal(act(w, { type: 'turnPot', item: resident.sill.id }).ok, false)
    assert.deepEqual(await restore(parseRecord(saved, now), at(w.min)), w)
  }
})

test('本人先决定在园里种，收到已有刻线的真实花盆后才可能改变打算。只观看不会触发', async () => {
  const { w, r, resident, present, exchange } = bring(24)
  assert.ok(resident.outdoorGarden)
  const noGift = JSON.parse(pack(r, w, at(w.min)))
  assert.equal(noGift.log.pop().action.type, 'give')
  const control = await restore(parseRecord(JSON.stringify(noGift), at(w.min)), at(w.min))
  assert.deepEqual(control.people[0].outdoorGarden, resident.outdoorGarden)
  const before = structuredClone(control)
  reels(control, 0).forEach((shot) => watchState(control, shot))
  assert.deepEqual(control, before)
  advance(control, 7 * DAY)
  advance(w, 7 * DAY)
  assert.equal(control.people[0].sill, undefined)
  assert.equal(resident.sill.id, present.item.id)
  const placed = w.events.find((e) => e.actor === 0 && e.sillAction === 'placePot')
  assert.equal(placed.cause, exchange.id)
  assert.equal(placed.sill.island, resident.island)
  assert.equal(placed.sill.weather, weatherAt(w, resident.island, placed.at))
  assert.notEqual(placed.sill.weather, weatherAt(w, w.me.home, placed.at))
  assert.deepEqual(placed.sill.marks, present.marks)
})

test('即使每分钟翻盆，也保留真实折点、首尾和木尺。密集画面每条细茎的横向误差不超过四分之一', async () => {
  const { w, r, doIt, original, pot } = ready()
  const first = w.seq
  doIt('markPot', pot)
  const initial = w.seq
  // A visible three-hour bend followed by nearly 2,000 tiny back-and-forth
  // gestures. The physical stem never discards a change of direction.
  advance(w, 180)
  doIt('markPot', pot)
  const second = w.seq
  for (let day = 0; day < 3; day++) {
    for (let m = day ? 0 : 180; m < 720; m++) {
      doIt('turnPot', pot)
      advance(w, 1)
    }
    advance(w, 720)
  }
  doIt('turnPot', pot)
  const plant = original.plant
  assert.equal(plant.stem.length, 1981)
  const view = sillView(w, w.me)
  const line = view.points
  assert.ok(line.length < 64 && line.length >= 3)
  assert.deepEqual(line[0], [0, 0])
  let dx = 0,
    dy = 0,
    end = 1
  for (const node of plant.stem) {
    dx += node.dx
    dy += node.dy
    const x = (plant.face * dx) / (84 * 480)
    const y = dy / 480
    while (line[end][1] < y) end++
    const [x0, y0] = line[end - 1]
    const [x1, y1] = line[end]
    const drawn = x0 + ((x1 - x0) * (y - y0)) / (y1 - y0)
    assert.ok(Math.abs(x - drawn) <= 0.25000001)
  }
  assert.deepEqual(line.at(-1), [(plant.face * dx) / (84 * 480), dy / 480])
  const archive = visibleEvents(w)
  for (const id of [first, initial, second]) assert.equal(archive.filter((e) => e.id === id).length, 1)
  assert.deepEqual(sceneAt(w, second).sill.marks, [
    { at: 0, height: 0 },
    { at: 180, height: 15.75 },
  ])
  const restored = await restore(parseRecord(pack(r, w, at(w.min)), at(w.min)), at(w.min))
  assert.deepEqual(sillView(restored, restored.me), view)
  assert.deepEqual(restored.me.sill.plant, plant)
  assert.deepEqual(sceneAt(restored, second), sceneAt(w, second))
})

test('八个人 90 天后仍能看到自己在园里做的决定。无人拿旁观当材料，归档不混人也不制造留弯', () => {
  const { w } = fresh(3, { count: 8, startMinute: 120 })
  advance(w, 7 * DAY)
  const early = visibleEvents(w, 'all').filter((e) => e.sill || e.sillOrigin)
  assert.ok(early.some((e) => e.sillOrigin))
  assert.ok(early.some((e) => e.sillAction === 'placePot'))
  advance(w, 83 * DAY)
  const records = visibleEvents(w, 'all').filter((e) => e.sill || e.sillOrigin)
  assert.ok(w.sillArchive.length <= 40)
  assert.equal(new Set(records.map((e) => e.id)).size, records.length)
  for (const old of early) {
    const shot = records.find((e) => e.id === old.id)
    assert.equal(shot.actor, old.actor)
    assert.equal(shot.verb, old.verb)
    assert.deepEqual(shot.sill, old.sill)
  }
  for (const p of w.people) {
    const film = reels(w, p.id).filter((e) => e.sill || e.sillOrigin)
    const seed = film.find((e) => e.sillOrigin)
    assert.ok(film.length <= 5)
    assert.ok(film.every((e) => e.actor === p.id && e.island === p.island))
    if (p.outdoorGarden) {
      assert.equal(seed.id, p.outdoorGarden.id)
      assert.ok(!p.sill && !p.sillSeed)
      assert.ok(film.every((e) => !e.sill))
    }
    if (p.sill) {
      const first = film.find((e) => e.sillAction === 'placePot')
      assert.ok(seed.at < first.at)
      assert.equal(p.sill.source, sceneAt(w, seed.id, p.id).item)
      assert.equal(first.sill.height, 0)
      assert.equal(first.sill.item.owner, p.id)
    }
  }
  assert.equal(sillView(w, w.me), null)
  assert.deepEqual(w.me.known, [])
  assert.ok(visibleEvents(w).every((e) => !e.sill && !e.sillOrigin))
})

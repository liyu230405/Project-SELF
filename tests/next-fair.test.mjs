import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DAY, sceneAt, visibleEvents } from '../next/events.js'
import { FAIR_ACTIONS, fairAction, fairDesk, fairPages, validFairAction, visitFair } from '../next/fair.js'
import { fairKit } from '../next/fair-kit.js'
import { filmFrame } from '../next/film-marks.js'
import { blank } from '../next/origin.js'
import { baseWorld, intervene, pack, parseRecord, restore, startRecord } from '../next/vault.js'
import { atOpenDay, openDay } from '../next/visits.js'
import { act, advance } from '../next/world.js'

const epoch = 1798617600000
const now = w => epoch + w.min * 60000
const copy = value => structuredClone(value)
const page = (options = {}) => ({
  type: 'fairPage', day: 0, source: 'local', ref: 0, kind: 0, mode: 0, share: false, ...options,
})
const withdraw = { type: 'removeFairPrint', day: 0 }

function fresh(seed = 1, changes = {}) {
  const draft = { ...blank(epoch), name: '小益', date: '2024-06-01', startMinute: 120, count: 2, ...changes }
  const r = startRecord(draft, epoch, seed)
  const w = baseWorld(r)
  const f = openDay(w)
  function doIt(action) {
    const result = intervene(r, w, action)
    assert.ok(result.ok, result.message)
    return result
  }
  function enter(day = 0, later = 0) {
    const fair = openDay(w, day)
    advance(w, fair.start + later - w.min)
    if (w.me.island !== fair.island || w.me.place !== fair.place || w.me.away) {
      doIt({ type: 'travel', island: fair.island, place: fair.place })
    }
    return fair
  }
  return { r, w, f, enter, doIt }
}

function reject(w, ...actions) {
  const before = copy(w)
  for (const a of actions) assert.equal(act(w, a).ok, false)
  assert.deepEqual(w, before)
}

async function replay(r, w) {
  const saved = parseRecord(pack(r, w, now(w)), now(w))
  const again = await restore(saved, now(w))
  assert.deepEqual(again, w)
  return again
}

test('开放日操作只接收本次选择，拒绝嵌入完整印迹、作者、任意来源和无效姿态', () => {
  assert.ok(Object.isFrozen(FAIR_ACTIONS))
  for (const ok of [
    page(), page({ mode: 1, kind: 1, ref: 1, share: true }), page({ source: 'mine' }),
    page({ source: 'table', ref: 9 }), withdraw,
  ]) assert.ok(validFairAction(ok))
  const { w, r, enter } = fresh()
  enter()
  const before = copy(w)
  for (const bad of [
    null, false, 'fairPage', [], { type: 'fairPage' }, { ...withdraw, item: 3 }, { ...withdraw, day: -1 },
    page({ day: 0.5 }), page({ day: '0' }), page({ day: Number.MAX_SAFE_INTEGER + 1 }),
    page({ source: '__proto__' }), page({ source: 'mine', ref: 1 }), page({ source: 'table', ref: 0 }),
    page({ source: 'table', ref: 10 }), page({ source: 'table', ref: '1' }), page({ ref: 2 }),
    page({ mode: -0 }), page({ ref: -0 }), page({ kind: -0 }),
    page({ mode: false }), page({ kind: '0' }), page({ share: 1 }), page({ text: '代替选择' }),
    page({ actor: 0 }), page({ target: 1 }), page({ owner: -1 }), page({ left: {} }), page({ right: {} }),
    Object.assign(Object.create({ owner: -1 }), page()), page({ [Symbol('hidden')]: 1 }),
  ]) {
    assert.equal(validFairAction(bad), false)
    assert.equal(fairAction(w, bad).ok, false)
  }
  assert.throws(() => intervene(r, w, page({ target: 0 })))
  assert.deepEqual(w, before)
  assert.deepEqual(r.log.map(x => x.action.type), ['travel'])
})

test('03:28 捡了白贝，10:10 能和身旁的自己各自参加。完成不耗材料，也不自动相识', async () => {
  const { w, r, f, doIt, enter } = fresh(2545174404, { startMinute: 200, count: 3 })
  assert.deepEqual([f.island, f.place, f.start, f.end], ['白鹭屿', '海边', 400, 475])
  advance(w, 8)
  doIt({ type: 'travel', place: '海边' })
  doIt({ type: 'collect' })
  assert.equal(w.me.bag[0].name, '一片白贝壳')
  const items = copy(w.me.bag)
  assert.equal(fairDesk(w), null)
  reject(w, page())
  enter(0, 10)
  assert.ok(atOpenDay(w, w.people[0]))
  reject(w, { type: 'collect' }, page({ source: 'mine' }), page({ source: 'table', ref: 1 }))
  doIt(page({ kind: 1, mode: 1 }))
  assert.equal(fairPages(w)[0].right.kind, 1)
  advance(w, 19)
  assert.equal(w.people.filter(p => atOpenDay(w, p)).length, 2)
  assert.deepEqual(w.me.bag, items)
  assert.deepEqual(w.me.known, [])
  assert.equal(w.me.collected.length, 1)
  reject(w, page(), withdraw)
  await replay(r, w)
})

test('开场前、过时、离开门口、隔海与跨日的旧确认均不生效。满背包和零来客也可完整留一页', async () => {
  const { w, f, enter, doIt, r } = fresh()
  doIt({ type: 'travel', island: f.island, place: f.place })
  advance(w, f.start - 1)
  reject(w, page(), withdraw)
  advance(w, 1)
  doIt({ type: 'stepAway', x: 1, z: 0 })
  assert.equal(fairDesk(w), null)
  reject(w, page())
  doIt({ type: 'travel', island: w.me.home, place: f.place })
  reject(w, page())
  enter(0, f.end - f.start - 1)
  assert.equal(w.events.some(e => e.verb === '参加开放日'), false)
  const full = copy(w)
  while (full.me.bag.length < 32) full.me.bag.push({ id: -full.me.bag.length })
  assert.ok(act(full, page()).ok)
  assert.equal(full.me.bag.length, 32)
  doIt(page({ share: true }))
  const d = fairDesk(w)
  assert.deepEqual(d.table, [])
  assert.equal(d.sharing, true)
  advance(w, 1)
  assert.equal(fairDesk(w), null)
  reject(w, withdraw, page())
  enter(1)
  reject(w, withdraw, page(), page({ day: 1, source: 'table', ref: 1 }))
  assert.deepEqual(fairDesk(w).previous, d.page.right)
  assert.equal(fairDesk(w).sharing, false)
  await replay(r, w)
})

test('亲身参加也可能没动手、只自己收好，或者公开。桌面只留匿名的右印，零号人不例外', async () => {
  const silent = fresh(2)
  silent.enter(0, 40)
  assert.equal(silent.w.events.filter(e => e.verb === '参加开放日').length, 2)
  assert.equal(silent.w.events.some(e => e.kind === 'fair'), false)
  const privateOnly = fresh(3)
  privateOnly.enter(0, 10)
  assert.equal(privateOnly.w.people[0].fairPages[0].shared, false)
  assert.deepEqual(fairDesk(privateOnly.w).table, [])
  reject(privateOnly.w, page({ source: 'table', ref: 1 }))
  const { w, r, enter, doIt } = fresh(6)
  enter(0, 24)
  reject(w, page({ source: 'table', ref: 1 }))
  advance(w, 1)
  const p = w.people[0]
  const print = { place: '工坊', side: 'right', kind: 0, mode: 0 }
  const table = [{ id: 1, mark: print }]
  assert.deepEqual(fairDesk(w).table, table)
  const before = copy(w)
  const view = fairDesk(w)
  view.table[0].mark.kind = 1
  view.table.length = 0
  const e = w.events.find(e => e.actor === 0 && e.fairPage)
  assert.equal(sceneAt(w, e.id), null)
  assert.equal(filmFrame(w, 1, e), null)
  const film = filmFrame(w, 0, e)
  film.fairPage.right.kind = 1
  sceneAt(w, e.id, 'all').fairPage.left.from = 'mine'
  assert.deepEqual(w, before)
  doIt(page({ source: 'table', ref: 1, kind: 1, mode: 1, share: true }))
  const study = fairDesk(w)
  assert.deepEqual(study.page.left, { ...print, from: 'table' })
  assert.deepEqual(study.table, table)
  assert.equal(fairPages(w).length, 1)
  assert.equal(w.me.known.length, 0)
  assert.equal(w.me.relationships[0], undefined)
  assert.deepEqual(p.fairPages[0].right, print)
  enter(1)
  assert.deepEqual(fairDesk(w).previous, study.page.right)
  doIt(page({ day: 1, source: 'mine', share: true }))
  assert.deepEqual(fairPages(w)[0].left, { ...study.page.right, from: 'mine' })
  assert.equal(fairPages(w)[0].right.place, '电台')
  assert.notDeepEqual(fairPages(w)[0].left, study.page.left)
  const read = fairPages(w)
  read[0].left.kind = 0
  read[1].right.kind = 0
  study.page.left.mode = 1
  assert.equal(fairPages(w)[0].left.kind, 1)
  assert.equal(fairPages(w)[1].right.kind, 1)
  assert.equal(fairPages(w)[1].left.mode, 0)
  await replay(r, w)
})

test('另一位确实看了桌上的样子才改变左边。先撤回不影响选择，晚撤回不擦旧页，空位不会顶替', async () => {
  const results = {}
  for (const route of ['absent', 'private', 'withdrawn', 'left']) {
    const { w, r, enter, doIt } = fresh(7)
    enter()
    if (route !== 'absent') doIt(page({ share: route !== 'private' }))
    if (route === 'withdrawn') doIt(withdraw)
    advance(w, 6)
    const p = w.people[0]
    const study = p.fairPages[0]
    if (route === 'left') {
      assert.deepEqual(study.left, { ...fairPages(w)[0].right, from: 'table' })
      doIt(withdraw)
      reject(w, withdraw, page({ share: true }))
    }
    if (route === 'withdrawn' || route === 'left') {
      assert.equal(fairDesk(w).sharing, false)
      assert.equal(fairDesk(w).page.shared, true)
      advance(w, 21)
      assert.deepEqual(fairDesk(w).table.map(x => x.id), [2])
      assert.deepEqual(p.fairPages[0], study)
    }
    results[route] = study
    assert.deepEqual(w.me.known, [])
    assert.equal(visibleEvents(w).some(e => e.actor === 0 && e.fairPage), false)
    await replay(r, w)
  }
  assert.deepEqual(results.private, results.absent)
  assert.deepEqual(results.withdrawn, results.absent)
  assert.equal(results.absent.left.from, 'local')
  assert.deepEqual(results.left, { ...results.absent, left: results.left.left })
})

test('只有本人亲自完成开放日到场动作才有机会留痕。睡觉、路过、交谈、回看不能补做', () => {
  const { w, f, enter } = fresh(6)
  enter(0, 25)
  const p = w.people[0]
  const event = w.events.find(e => e.actor === 0 && e.verb === '参加开放日')
  const before = copy(w)
  assert.equal(visitFair(w, p, event), null)
  assert.equal(visitFair(w, w.me, event), null)
  assert.deepEqual(w, before)

  // Isolate the instant of arrival and vary just one prerequisite.
  const start = copy(w)
  start.events.splice(0, start.events.findIndex(e => e.id === event.id))
  start.seq = event.id
  delete start.people[0].fairPages
  delete start.fairTable
  for (const change of [
    (p, e) => { e.verb = '循着广播来访' }, (p, e) => { e.at-- }, (p, e) => { e.actor = 1 },
    (p, e) => { e.shot.people = [] }, p => { p.location = p.island }, p => { p.place = '码头' },
    p => { p.sleeping = true }, p => { p.energy = 5 }, p => { p.away = {} },
    p => { p.talkingUntil = f.end }, p => { p.activity = '独自散步' },
  ]) {
    const scene = copy(start)
    change(scene.people[0], scene.events[0])
    const snapshot = copy(scene)
    assert.equal(visitFair(scene, scene.people[0], scene.events[0]), null)
    assert.deepEqual(scene, snapshot)
  }
  const guest = start.people[0]
  const snapshot = copy(guest)
  assert.equal(visitFair(start, guest, copy(start.events[0])), null)
  assert.ok(visitFair(start, guest, start.events[0]))
  assert.equal(guest.activity, snapshot.activity)
  assert.equal(guest.nextAt, snapshot.nextAt)
  assert.deepEqual(guest.routine, snapshot.routine)
  assert.deepEqual(guest.bag, snapshot.bag)
  assert.equal(guest.fairPages.length, 1)
})

test('八种实物各有两种拿法，另一半只作对照，离场以后不会回填新的当天状态', () => {
  const places = new Set()
  for (let seed = 1; seed <= 128 && places.size < 8; seed++) {
    const { w, f, enter } = fresh(seed)
    if (places.has(f.place)) continue
    places.add(f.place)
    const kit = fairKit(f.place)
    assert.equal(f.activity, kit.activity)
    assert.ok(Object.isFrozen(kit))
    for (const names of [kit.reference, kit.objects, kit.modes, kit.effect]) {
      assert.ok(Object.isFrozen(names))
      assert.equal(names.length, 2)
      assert.notEqual(names[0], names[1])
    }
    enter()
    for (const ref of [0, 1]) for (const kind of [0, 1]) for (const mode of [0, 1]) {
      const trial = copy(w)
      const result = act(trial, page({ ref, kind, mode }))
      assert.ok(result.ok)
      const saved = fairPages(trial)[0]
      assert.deepEqual(saved.right, { place: f.place, kind, mode, side: 'right' })
      assert.deepEqual(saved.left, { place: f.place, kind: ref, mode: 0, side: 'left', from: 'local' })
      for (const name of [kit.objects[kind], kit.reference[ref], kit.effect[mode]]) {
        assert.ok(result.message.includes(name))
      }
    }
  }
  assert.equal(places.size, 8)
  assert.equal(fairKit('constructor'), null)
  assert.equal(fairKit('住处'), null)
})

test('只改一处分享意愿，同一次在场可决定留下右样或自己收好，不能指定形状', () => {
  let changed = 0
  for (let seed = 1; seed <= 32; seed++) {
    const { w, f } = fresh(seed)
    const left = copy(w), right = copy(w)
    for (const p of left.people) p.habits.milestone.base = 0
    for (const p of right.people) p.habits.milestone.base = 100
    advance(left, f.end)
    advance(right, f.end)
    for (const p of left.people) {
      const x = p.fairPages?.at(-1)
      const y = right.people[p.id].fairPages?.at(-1)
      assert.deepEqual(x?.right, y?.right)
      if (x?.shared !== y?.shared) {
        assert.equal(x.shared, false)
        assert.equal(y.shared, true)
        changed++
      }
    }
  }
  assert.ok(changed > 0)
})

test('八人世界每人独立保留第一和最近几页，本人手记不随事件池淘汰。一次、分段、恢复均一致', async () => {
  const { w, r, doIt, enter } = fresh(3, { count: 8 })
  const mine = []
  for (let day = 0; day < 90; day++) {
    enter(day, 35)
    const d = fairDesk(w)
    const source = d.table.length ? 'table' : d.previous ? 'mine' : 'local'
    doIt(page({ day, source, ref: d.table[0]?.id ?? 0, mode: day % 2, kind: (day >> 1) % 2, share: day % 3 === 1 }))
    mine.unshift(fairDesk(w).page)
  }
  assert.ok(mine.some(p => p.left.from === 'table'))
  assert.ok(mine.some(p => p.left.from === 'mine'))
  const other = copy(w)
  advance(w, 90 * DAY)
  for (let day = 0; day < 90; day++) {
    advance(other, 37)
    advance(other, DAY - 37)
  }
  assert.deepEqual(w, other)
  assert.deepEqual(fairPages(w), mine)
  assert.ok(!visibleEvents(w).some(e => e.fairPage?.day === 0))
  const events = visibleEvents(w, 'all')
  for (const p of w.people) {
    const kept = p.fairPages
    assert.equal(kept.length, 7)
    const frames = events.filter(e => e.actor === p.id && e.fairPage)
    assert.deepEqual(frames.at(-1).fairPage, kept[0])
    assert.deepEqual(frames[0].fairPage, kept.at(-1))
    for (const shot of frames) {
      assert.ok(shot.fairPage.shared === true || shot.fairPage.shared === false)
      assert.deepEqual(shot.participants, [p.id])
    }
  }
  const again = await replay(r, w)
  assert.deepEqual(fairPages(again), mine)
})

test('伪造场次或未公开的序号不能变成合法手记，恢复过程拒绝不在场的操作', async () => {
  const { w, r, doIt, enter } = fresh(1)
  enter()
  doIt(page())
  const raw = JSON.parse(pack(r, w, now(w)))
  const forged = patch => {
    const doc = copy(raw)
    Object.assign(doc.log.at(-1).action, patch)
    return parseRecord(JSON.stringify(doc), now(w))
  }
  assert.throws(() => forged({ actor: 0 }))
  assert.throws(() => forged({ mode: 2 }))
  await assert.rejects(restore(forged({ day: 1 }), now(w)))
  await assert.rejects(restore(forged({ source: 'table', ref: 1 }), now(w)))
  await assert.rejects(restore(forged({ source: 'mine', ref: 0 }), now(w)))
  const before = copy(raw)
  before.log.splice(0, 1)
  await assert.rejects(restore(parseRecord(JSON.stringify(before), now(w)), now(w)))
  await replay(r, w)
})

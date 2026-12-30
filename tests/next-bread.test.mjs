import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blank, calendar, seal } from '../next/origin.js'
import { act, advance, PLACES, visibleEvents } from '../next/world.js'
import { midnight, sceneAt, DAY } from '../next/events.js'
import { GLIMPSE } from '../next/editions.js'
import {
  baseWorld,
  continueRecord,
  intervene,
  startRecord,
  markFrame,
  pack,
  parseRecord,
  restore,
  vault,
  DRAFT,
  noteScreening,
} from '../next/vault.js'
import { myTable, validBreadAction, mealCorner } from '../next/bread.js'
import { breadFrame, mealPages } from '../next/bread-frame.js'
import { mealRows } from '../next/bread-room.js'
import { filmFrame, savedFilmMark } from '../next/film-marks.js'
import { programme } from '../next/cinema.js'
import { watchState, reels } from '../next/scenes.js'

const epoch = Date.UTC(2026, 11, 29)
const now = (m) => epoch + m * 60000
function draft(opts) {
  return {
    ...blank(epoch),
    name: '麦苗',
    island: '夏果岛',
    date: '2024-02-28',
    startMinute: 1020,
    count: 2,
    interests: ['烹饪'],
    answers: { supper: 0 },
    bread: 'save',
    ...opts,
  }
}
function setup(seed = 41, opts) {
  const r = startRecord(draft(opts), epoch, seed)
  const w = baseWorld(r)
  const asMe = (a) => {
    const result = intervene(r, w, a)
    assert.ok(result.ok, JSON.stringify({ a, result }))
    return result
  }
  const go = (place, island = w.me.island) => asMe({ type: 'travel', island, place })
  const at = (day, time) => {
    const min = midnight(w, day) + time
    assert.ok(min >= w.min)
    advance(w, min - w.min)
    assert.equal(w.min, min)
  }
  const option = (choice) => {
    const a = myTable(w).options.find((o) => o.choice === choice)
    assert.ok(a, choice)
    return a
  }
  const bite = (choice) => {
    const a = option(choice)
    assert.equal(asMe(a).outcome, choice)
    const shot = w.events[0]
    assert.equal(shot.actor, -1)
    assert.equal(breadFrame(shot).stage, choice)
    return shot
  }
  return { r, w, asMe, go, at, option, bite }
}
const choices = (w) => myTable(w).options.map((o) => o.choice)
function refused(state, ...actions) {
  const { r, w } = state
  const before = JSON.stringify([r, w])
  for (const action of actions) {
    assert.equal(act(w, action).ok, false)
    assert.equal(JSON.stringify([r, w]) === before, true, '拒绝的操作不留下一角或一行日志')
  }
}
async function replay({ r, w }, extra = 0) {
  const wall = now(w.min)
  const copy = parseRecord(pack(r, w, wall), wall)
  const other = await restore(copy, now(w.min + extra))
  if (!extra) assert.equal(JSON.stringify(w) === JSON.stringify(other), true, '复演的所有决定一致')
  return other
}

test('不填过去吃法也能启程，问试吃不会凭空造出餐包。旧草稿在原地，确认过的习惯跟新档一起封存', () => {
  const person = draft()
  delete person.bread
  const r = startRecord(person, epoch, 1)
  const w = baseWorld(r)
  assert.deepEqual(w.checkpoint.table, { known: null, taste: 1 })
  assert.equal(w.me.supper, undefined)
  assert.ok(w.people.every((p) => !p.supper))
  assert.equal(myTable(w).options.length, 0)
  delete person.answers.supper
  assert.ok(!Object.hasOwn(seal(person, 1).checkpoint, 'table'))
  for (const bad of [true, 'save ', 'other', null, [], 1, {}])
    assert.throws(() => startRecord({ ...person, bread: bad }, epoch, 2))
  const storage = new Map()
  const db = vault({
    get length() {
      return storage.size
    },
    key: (i) => [...storage.keys()][i],
    getItem: (k) => storage.get(k) ?? null,
    setItem: (k, v) => storage.set(k, v),
    removeItem: (k) => storage.delete(k),
  })
  const old = 'self.checkpoint.v3.draft'
  const raw = JSON.stringify({ data: person, revision: '1'.repeat(24), at: epoch })
  storage.set(old, raw)
  assert.equal(db.readDraft(), null)
  assert.equal(db.list().find((x) => x.id === 'v3.draft')?.draft, '麦苗')
  const current = db.oldDraft('v3.draft').data
  current.bread = 'warm'
  const rev = db.saveDraft(current, null)
  assert.notEqual(old, DRAFT)
  assert.deepEqual(db.readDraft().data, current)
  assert.equal(storage.get(old), raw)
  db.clearDraft(rev)
  assert.equal(storage.get(old), raw)
  storage.set(old, JSON.stringify({ ...JSON.parse(raw), data: current }))
  assert.throws(() => db.oldDraft('v3.draft'))
})

function oven(answers) {
  const d = { name: '禾雨', island: '白鹭屿', date: '2024-06-01', startMinute: 480, custom: true, answers }
  d.branches = blank(epoch).branches.map((b) => ({ ...b, opportunity: '面包店的旧烤炉还能用' }))
  return setup(1, d)
}

test('人格总分相同的禾雨，小屿在第一晚真做了不同选择。第一幕看不见明天，回看不能帮他拆', async () => {
  const state = oven({ supper: 1, library: 4 })
  const other = oven({ supper: 0, library: 0 })
  const { at, r, w } = state
  assert.deepEqual(w.checkpoint.traits, other.w.checkpoint.traits)
  at(0, 1074)
  assert.equal(programme(w, 1).meals.length, 0)
  at(0, 1075)
  other.at(0, 1075)
  const then = programme(w, 1).meals[0]
  const [first] = then.frames
  assert.equal(first.place, '面包店')
  assert.equal(first.bread.stage, 'save')
  assert.equal(first.at, 595)
  assert.equal(then.frames.length, 1)
  assert.equal(other.w.events[0].bread.stage, 'warm')
  const before = JSON.stringify(w)
  noteScreening(r, 1)
  markFrame(r, 1, first.id, w)
  assert.equal(watchState(w, first).direction.id, first.id)
  assert.equal(JSON.stringify(w), before)
  assert.deepEqual(r.log, [])
  assert.deepEqual(w.me.known, [])
  assert.equal(sceneAt(w, first.id), null)
  const early = await replay(state, 480)
  assert.equal(calendar(early.checkpoint, early.min).time, '01:55')
  assert.equal(early.people[1].supper.packet.source, first.id)
  assert.equal(programme(early, 1).meals[0].frames.length, 1)
  assert.equal(early.people[1].supper.history.lesson, undefined)
  at(1, 493)
  assert.equal(programme(w, 1).meals[0].frames.length, 1)
  at(1, 494)
  other.at(1, 494)
  const meal = programme(w, 1).meals[0]
  assert.deepEqual(
    meal.frames.map((f) => f.bread.stage),
    ['save', 'milk'],
  )
  assert.equal(meal.frames[1].at, 1454)
  assert.equal(w.people[1].supper.packet, undefined)
  assert.deepEqual(w.people[1].supper.history.lesson, { day: 1, outcome: 'milk' })
  assert.equal(then.frames.length, 1)
  assert.deepEqual(
    programme(other.w, 1).meals[0].frames.map((f) => f.bread.stage),
    ['warm'],
  )
  assert.equal(other.w.people[1].supper.history.lesson, undefined)
  assert.deepEqual(programme(w, 0).meals, programme(other.w, 0).meals)
  assert.deepEqual(
    visibleEvents(w).filter((x) => x.bread),
    [],
  )
  await replay(state)
})

test('同店同一分钟两种汤、两个人、两份纸包。一个人改口，另一个自己复烤', async () => {
  const s = setup()
  const { r, w, go, asMe, at, option, bite } = s
  const p = w.people[0]
  go('码头', p.island)
  asMe({ type: 'seek' })
  go('面包店')
  at(0, 1071)
  const first = w.events.find((e) => e.actor === 0 && e.bread)
  assert.equal(first.bread.stage, 'save')
  assert.equal(first.bread.soup, 'potato')
  const stash = JSON.stringify([p, w.me.bag, w.objectSeq])
  const mine = bite('save')
  assert.equal(mine.bread.soup, 'broth')
  assert.equal(first.at, mine.at)
  assert.equal(first.place, mine.place)
  assert.equal(first.island, mine.island)
  assert.notEqual(mine.id, first.id)
  assert.equal(JSON.stringify([p, w.me.bag, w.objectSeq]), stash)
  assert.equal(w.me.supper.packet.source, mine.id)
  assert.equal(p.supper.packet.source, first.id)
  assert.equal(filmFrame(w, 0, mine), null)
  assert.equal(filmFrame(w, 1, first), null)
  assert.equal(sceneAt(w, first.id), null)
  assert.ok(!mealCorner(w, p, mine, '晴朗', 'broth', 'other'))
  const food = asMe({ type: 'give', target: 0, item: 1 })
  assert.ok(['accepted', 'declined'].includes(food.outcome))
  at(1, 240)
  refused(s, { ...option('milk'), source: first.id }, { ...option('milk'), actor: 0 })
  const last = bite('other')
  assert.equal(last.cause, mine.id)
  assert.match(last.detail, /厨余盒.*热粥/)
  assert.equal(p.supper.packet.source, first.id)
  at(1, 719)
  assert.deepEqual(
    mealPages(visibleEvents(w), -1)[0].frames.map((x) => x.bread.stage),
    ['save', 'other'],
  )
  assert.deepEqual(
    programme(w, 0).meals[0].frames.map((x) => x.bread.stage),
    ['save', 'toast'],
  )
  assert.equal(mealPages(visibleEvents(w), 0).length, 0)
  assert.equal(mealPages(visibleEvents(w, 0), -1).length, 0)
  assert.equal(p.supper.packet, undefined)
  assert.equal(w.me.supper.packet, undefined)
  assert.equal(r.log.filter((e) => e.action.type === 'breadPacket').length, 1)
  await replay(s)
})

test('只有本人站在桌边，17 点到当晚之间，才可以动手一次。走远、改日、换岛都需重看', async () => {
  const s = setup(37, { startMinute: 1019 })
  const { w, go, option, at, asMe } = s
  go('住处')
  assert.equal(myTable(w).phase, 'later')
  at(0, 1020)
  const a = option('save')
  const b = option('warm')
  assert.deepEqual(choices(w), ['save', 'warm'])
  asMe({ type: 'stepAway', x: 0.2, z: 2.5 })
  refused(s, a)
  go('面包店')
  refused(s, a, b)
  const c = option('warm')
  go('面包店', w.people[0].island)
  refused(s, c)
  at(0, 1439)
  s.bite('warm')
  refused(s, a, c)
  go('面包店', w.me.home)
  assert.equal(myTable(w).phase, 'finished')
  at(1, 0)
  refused(s, c)
  at(1, 1020)
  refused(s, c)
  assert.equal(option('warm').day, 1)
  await replay(s)
})

test('午夜、四点和正午按岛上日历，跨闰日、换岛、过期仍然不代吃。只收拾旧包，还能吃新一顿', async () => {
  const s = setup(1, { startMinute: 1439 })
  const { go, w, bite, at, option } = s
  go('住处')
  const original = bite('save')
  at(1, 0)
  assert.equal(calendar(w.checkpoint, w.min).date, '2024-02-29')
  assert.equal(myTable(w).phase, 'waiting')
  at(1, 239)
  assert.deepEqual(choices(w), [])
  at(1, 240)
  const early = option('toast')
  go('码头', w.people[0].island)
  assert.deepEqual(choices(w), ['milk', 'other'])
  refused(s, early, { ...early, island: w.me.island, place: '码头' })
  at(1, 719)
  const take = option('milk')
  at(1, 720)
  assert.equal(myTable(w).phase, 'late')
  assert.deepEqual(choices(w), [])
  refused(s, take)
  go('面包店')
  const cleanup = option('late')
  assert.deepEqual(choices(w), ['late'])
  const waited = await replay(s, 90 * DAY + 360)
  at(91, 1080)
  assert.equal(JSON.stringify(w) === JSON.stringify(waited), true)
  assert.equal(w.me.supper.packet.source, original.id)
  assert.equal(mealPages(visibleEvents(w), -1)[0].frames.length, 1)
  refused(s, cleanup, early, take)
  const late = bite('late')
  assert.equal(late.verb, '收拾纸包')
  assert.equal(late.bread.source, original.id)
  assert.equal(myTable(w).phase, 'evening')
  bite('warm')
  assert.deepEqual(
    mealPages(visibleEvents(w), -1).map((x) => x.frames.map((f) => f.bread.stage)),
    [['warm'], ['save', 'late']],
  )
  await replay(s)
})

test('每个落点都核实供给和炊具，复烤不能带到海边。换岛以后用的仍是手里的同一份', async () => {
  const s = setup(67)
  const { w, go, bite, at } = s
  go('住处')
  const packet = bite('save')
  at(1, 300)
  for (const island of w.islands)
    for (const place of PLACES) {
      if (place === '住处' && island !== w.me.home) continue
      if (place !== w.me.place || island !== w.me.island) go(place, island)
      const inside = place === '面包店' || place === '住处'
      const outside = ['海边', '码头', '菜园'].includes(place)
      assert.deepEqual(choices(w), inside ? ['toast', 'milk', 'other'] : outside ? ['milk', 'other'] : [])
      assert.equal(w.me.supper.packet.source, packet.id)
      for (const action of myTable(w).options) assert.ok(validBreadAction(action))
    }
  if (w.me.place !== '海边') go('海边')
  const current = myTable(w)
  current.packet.source = 42
  assert.equal(w.me.supper.packet.source, packet.id)
  const there = bite('milk')
  assert.notEqual(there.island, packet.island)
  assert.equal(there.bread.source, packet.id)
  assert.match(there.detail, /吹着风/)
  assert.equal(w.me.supper.packet, undefined)
  refused(s, ...current.options)
  await replay(s)
})

test('只接受有来处的动作，同一份打包不能取两次。额外字段、提前、猜编号、错汤、错日和假地点均不行', () => {
  const s = setup(17)
  const { go, at, w, r, option, bite } = s
  go('住处')
  const a = option('save')
  assert.ok(validBreadAction(a))
  const accessor = Object.defineProperty({ ...a }, 'day', { get: () => a.day, enumerable: true })
  const hidden = Object.defineProperty({ ...a }, 'actor', { value: -1 })
  const invented = [
    accessor,
    hidden,
    { ...a, [Symbol('source')]: 1 },
    { ...a, day: -0 },
    { ...a, day: 0.5 },
    { ...a, choice: 'packed' },
    { ...a, place: '海边' },
    { ...a, actor: -1 },
    { ...a, source: 1 },
    { ...a, target: 0 },
    { ...a, soup: 'constructor' },
    { ...a, choice: 'milk' },
    { ...a, island: 0 },
    { ...a, day: NaN },
    { ...a, day: Number.MAX_SAFE_INTEGER + 1 },
    Object.create(a),
  ]
  for (const action of invented) {
    assert.equal(validBreadAction(action), false)
    assert.throws(() => intervene(r, w, action))
  }
  refused(s, ...invented, { ...a, soup: a.soup === 'potato' ? 'broth' : 'potato' })
  const meal = bite('save')
  refused(s, a)
  at(1, 240)
  const b = option('toast')
  refused(
    s,
    { ...b, source: meal.id - 1 },
    { ...b, source: meal.id + 1 },
    { ...b, choice: 'late' },
    { ...b, actor: 0 },
    { ...b, day: 0 },
    { ...b, day: 2 },
    { ...b, place: '面包店' },
    { ...b, soup: meal.bread.soup },
  )
  const last = bite('toast')
  assert.equal(last.bread.source, meal.id)
  assert.equal(w.me.supper.history, undefined)
  refused(s, b, { ...b, choice: 'milk' }, { ...b, choice: 'other' })
})

test('照片只取一位在场者和那一顿。不能拼入别人的、前一天的、先吃完的、错汤的或私下的事', () => {
  const s = setup()
  s.go('住处')
  const first = s.bite('save')
  s.at(1, 280)
  const last = s.bite('toast')
  const change = (e, extra) => ({ ...e, bread: { ...e.bread, ...extra } })
  for (const fake of [
    { ...last, verb: '吃午饭' },
    change(last, { stage: 'warm' }),
    change(last, { stage: 'serve' }),
    change(last, { stage: 'packed' }),
    change(last, { source: 0 }),
    change(last, { ordinal: 0 }),
    change(last, { stage: 'toString' }),
    { ...last, kind: 'public' },
    { ...last, shot: { ...last.shot, people: [-1, 0] } },
    { ...last, shot: { ...last.shot, activity: '睡觉' } },
    { ...last, shot: { ...last.shot, island: '其他岛' } },
    { ...last, shot: { ...last.shot, place: '海边' } },
    { ...last, place: '海边', shot: { ...last.shot, place: '海边' } },
  ])
    assert.equal(breadFrame(fake), null)
  for (const wrong of [
    { ...last, actor: 0, shot: { ...last.shot, people: [0] } },
    { ...last, at: first.at },
    change(last, { source: 1 }),
    change(last, { ordinal: 2 }),
    change(last, { soup: first.bread.soup === 'potato' ? 'broth' : 'potato' }),
  ])
    assert.equal(mealPages([wrong, first], -1)[0].frames.length, 1)
  assert.equal(mealPages([last, change(first, { stage: 'warm' })], -1)[0].frames.length, 1)
  assert.deepEqual(mealPages([last], -1), [])
  const redacted = {
    ...first,
    detail: 'private',
    reason: 'private',
    shot: { ...first.shot, summary: '这句可见', note: 'private' },
  }
  const visible = mealPages([last, redacted, redacted, last], -1)
  assert.equal(visible.length, 1)
  assert.equal(visible[0].frames.length, 2)
  assert.ok(!JSON.stringify(visible).includes('private'))
  const watch = watchState(s.w, visible[0].frames[0])
  assert.equal(watch.bread.stage, 'save')
  assert.equal(watch.people[0].id, -1)
  assert.equal(watch.direction.id, first.id)
  visible[0].frames[0].bread.source = 0
  visible[0].frames[0].shot.people.push(1)
  assert.equal(first.bread.source, first.id)
  assert.deepEqual(first.shot.people, [-1])
  const hide = mealRows(mealPages([first, last], -1), String)
  assert.equal(hide, mealRows(mealPages([first], -1), String))
  assert.equal(hide, mealRows(mealPages([change(first, { stage: 'warm' })], -1), String))
})

test('每人的头三顿和最近五顿旧饭按晚饭成对留，选片未剧透、遗漏可见、书签不偷拼另一幕', async () => {
  const s = setup(37, { count: 8 })
  const { w, go, at, bite, r } = s
  go('面包店')
  for (let i = 0; i < 16; i++) {
    at(i, 1080)
    bite(i % 3 ? 'save' : 'warm')
    if (i % 3) {
      at(i + 1, 540)
      bite(i % 2 ? 'milk' : 'other')
    }
  }
  const prior = mealPages(visibleEvents(w), -1)
  const fourth = programme(w, 0).meals.find((x) => x.ordinal >= 4)
  assert.ok(fourth)
  const pin = fourth.frames.at(-1)
  markFrame(r, 0, pin.id, w)
  at(120, 1080)
  assert.equal(sceneAt(w, pin.id, 'all'), null)
  const album = programme(w, 0, pin.id)
  const marked = savedFilmMark(w, 0, pin.id)
  assert.deepEqual(marked, pin)
  assert.deepEqual(album.bookmarked, pin)
  assert.ok(!album.meals.some((m) => m.source === fourth.source))
  const stories = mealPages(visibleEvents(w), -1)
  assert.deepEqual(
    stories.map((x) => x.ordinal),
    [16, 15, 14, 13, 12, 3, 2, 1],
  )
  assert.match(mealRows(stories, String, true), /中间略去 8 顿/)
  assert.deepEqual(
    stories,
    prior.filter((x) => x.ordinal < 4 || x.ordinal > 11),
  )
  for (const a of Object.values(w.breadArchive)) {
    assert.equal(a.length, 8)
    assert.deepEqual(
      a.slice(0, 3).map((p) => p[0].bread.ordinal),
      [1, 2, 3],
    )
    for (const p of a) assert.ok(p.length === 1 || (p.length === 2 && p[0].id === p[1].bread.source))
  }
  assert.ok(!reels(w, 1).some((x) => x.id === pin.id))
  const restored = await replay(s)
  assert.deepEqual(savedFilmMark(restored, 0, pin.id), pin)
})

test('接续旧岛先走完旧时光，不能把问卷补写成旧习惯。当天接续后主动留一角不改变旧档', async () => {
  const base = draft()
  delete base.bread
  const old = { ...startRecord(base, epoch, 23), rules: GLIMPSE }
  const raw = JSON.stringify(old)
  const date = now(5 * DAY)
  const { world: w, record: r } = await continueRecord(raw, date)
  assert.ok(!Object.hasOwn(w.checkpoint, 'table'))
  assert.ok(w.people.every((p) => !p.supper))
  assert.ok(!visibleEvents(w, 'all').some((e) => e.bread))
  assert.deepEqual(r.chapters, [{ rules: GLIMPSE, min: DAY * 5, count: 0 }])
  assert.ok(intervene(r, w, { type: 'travel', place: '住处' }).ok)
  assert.ok(intervene(r, w, myTable(w).options[0]).ok)
  advance(w, 840)
  assert.ok(intervene(r, w, myTable(w).options[0]).ok)
  assert.deepEqual(
    mealPages(visibleEvents(w), -1)[0].frames.map((f) => f.bread.stage),
    ['save', 'toast'],
  )
  await replay({ r, w })
  assert.equal(JSON.stringify(old), raw)
  await assert.rejects(continueRecord(JSON.stringify({ ...old, draft: draft() }), date), /旧起点/)
  const copy = JSON.parse(pack(r, w, now(w.min)))
  copy.draft.bread = 'save'
  assert.throws(() => parseRecord(JSON.stringify(copy), now(w.min)), /旧起点/)
  delete copy.draft.bread
  copy.log.at(-1).action.source++
  await assert.rejects(restore(parseRecord(JSON.stringify(copy), now(w.min)), now(w.min)))
})

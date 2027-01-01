import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blank, checkDraft, portrait, seal } from '../next/origin.js'
import { NOD, SEATS, currentEdition } from '../next/editions.js'
import { habitScore, habitSummary, publicCompany } from '../next/habits.js'
import { advance, createWorld } from '../next/world.js'
import { takeBreak, finishReading, observeBreak, INTERESTS } from '../next/life.js'
import { record, roll } from '../next/events.js'
import { seatAtTable } from '../next/table-talk.js'
import { openDay } from '../next/visits.js'
import {
  baseWorld,
  continueRecord,
  intervene,
  parseRecord,
  restore,
  startRecord,
  pack,
  vault,
  DRAFT,
} from '../next/vault.js'
import { placeSeat, placed, seatPhrase, seatShort, studySeat, compareTired } from '../next/seat-study.js'

const epoch = Date.UTC(2026, 11, 30, 12)
const after = (minutes) => epoch + minutes * 60000
const draft = (answers = {}, options = {}) => ({
  ...blank(epoch),
  name: '枝白',
  date: '2023-01-03',
  count: 2,
  startMinute: 500,
  answers,
  ...options,
})
const create = (d, seed = 307) => baseWorld(startRecord(d, epoch, seed))

test('杯、书的左右顺序相反，动一次只写同一个答案。略偏、任选、没放是三种状态', () => {
  const d = draft()
  assert.equal(placed(d, 'unwind'), undefined)
  assert.equal(seatShort(d, 'reading'), '还没放')
  for (const [chair, cup, book] of [
    ['table', 0, 4],
    ['window', 4, 0],
    ['either', 2, 2],
  ]) {
    assert.equal(placeSeat(d, 'unwind', chair), true)
    assert.equal(placeSeat(d, 'unwind', chair), false)
    placeSeat(d, 'reading', chair)
    assert.equal(placed(d, 'unwind'), chair)
    assert.equal(placed(d, 'reading'), chair)
    assert.deepEqual(d.answers, { unwind: cup, reading: book })
    assert.equal(portrait(d).answered, 2)
  }
  d.answers.unwind = 1
  d.answers.reading = 1
  assert.equal(seatShort(d, 'unwind'), '略偏长桌')
  assert.equal(seatShort(d, 'reading'), '略偏窗边')
  assert.match(seatPhrase(d, 'unwind'), /聊/)
  assert.match(seatPhrase(d, 'reading'), /重读/)
  placeSeat(d, 'unwind', 'clear')
  assert.deepEqual(d.answers, { reading: 1 })
  assert.equal(placeSeat(d, '__proto__', 'window'), false)
  assert.equal(placeSeat(d, 'reading', 'door'), false)
  assert.equal(placeSeat(d, 'tiredSeat', 'either'), true)
  assert.equal(portrait(d).answered, 1)
  assert.equal(seal(d, 4).checkpoint.habits.tiredSeat.base, 50)
  placeSeat(d, 'tiredSeat', 'clear')
  assert.equal('tiredSeat' in seal(d, 4).checkpoint.habits, false)
  assert.equal('tiredSeat' in d, false)
})

test('只改读后、忙后或累时，第一步问好、地址、旁人和开放日出行都不变', () => {
  function greeting(d, seed) {
    const r = startRecord(d, epoch, seed)
    const w = baseWorld(r)
    const routes = structuredClone(w.people.map((p) => p.routine))
    const travel = intervene(r, w, { type: 'travel', island: '南栖' })
    assert.ok(travel.ok)
    const start = structuredClone(w.events)
    const greet = intervene(r, w, { type: 'greet', target: 0 })
    assert.ok(greet.ok)
    return { start, routes, greet, me: w.me, events: w.events }
  }
  for (let seed = 301; seed <= 364; seed++) {
    const initial = greeting(draft(), seed)
    for (const d of [
      draft({ reading: 0 }),
      draft({ reading: 4 }),
      draft({ unwind: 4 }),
      draft({ unwind: 0 }, { tiredSeat: 'window' }),
      draft({ reading: 4, unwind: 0 }, { tiredSeat: 'table' }),
    ])
      assert.deepEqual(greeting(d, seed), initial, '在亲身遇到这件事以前，种子 ' + seed)
  }
  const social = draft({ unwind: 4, reading: 0 }, { overrides: { social: 79 } })
  assert.equal(create(social).people[0].traits.social, 79)
})

test('习惯落在忙完和读完两处。首幕可以同选，改例外不重抽。只拿起书不需要爱好栏先选阅读', () => {
  const d = draft({ unwind: 0, reading: 4 })
  const saved = structuredClone(d)
  const choices = new Set()
  const changes = new Set()
  for (let day = 0; day < 12; day++) {
    const together = [0, 1].map((id) => studySeat(d, 'unwind', id, day))
    if (together[0].where === together[1].where) choices.add('both')
    for (const id of [0, 1]) {
      const first = studySeat(d, 'tiredSeat', id, day)
      const trial = compareTired(d, 'window', id, day)
      assert.deepEqual(trial.before, first)
      const b = { ...d, tiredSeat: 'window' }
      assert.deepEqual(trial.after, studySeat(b, 'tiredSeat', id, day))
      assert.deepEqual(studySeat(b, 'unwind', id, day), together[id])
      assert.deepEqual(studySeat(b, 'reading', id, day), studySeat(d, 'reading', id, day))
      assert.equal(studySeat(b, 'sleepy', id, day).where, 'sleep')
      changes.add(trial.moved)
    }
  }
  assert.ok(choices.has('both'))
  assert.deepEqual(changes, new Set([false, true]))
  for (const theme of INTERESTS) {
    const b = { ...d, interests: [theme] }
    const read = studySeat(b, 'reading')
    assert.deepEqual(read, studySeat(d, 'reading'))
    assert.ok(['找人聊聊这本书', '独自重读几页'].includes(read.verb))
    assert.equal(read.place, read.where === 'table' ? '图书馆' : '住处')
    const rest = studySeat(b, 'unwind')
    assert.equal(rest.place, rest.where === 'table' ? '面包店' : '住处')
  }
  assert.deepEqual(d, saved)
  assert.throws(() => studySeat(d, 'greet'))
})

function pause(energy, seed, tiredSeat, snag = false) {
  const w = create(draft({ unwind: 0 }, tiredSeat ? { tiredSeat } : {}), seed)
  const p = w.people[0]
  p.routine.work = 2
  p.energy = energy
  if (snag) p.project.obstacle = 1
  takeBreak(w, p)
  return { w, p, e: w.events[0] }
}

test('先恢复一点以前，28 要睡，29 到 54 是有点累，55 以上照平常。手头卡住也可能不奏效', () => {
  let differences = 0
  for (let seed = 1; seed <= 40; seed++) {
    for (const energy of [28, 29, 54, 55, 82]) {
      const a = pause(energy, seed, 'window')
      const b = pause(energy, seed, 'table')
      if (energy < 29) assert.equal(a.e.verb, '小睡一会儿')
      if (energy < 29 || energy >= 55) assert.deepEqual(a.e, b.e)
      else {
        const chance = roll(a.w, 0, 356)
        assert.equal(a.e.place, chance < 0.05 + 0.009 * 12 ? '面包店' : '住处')
        assert.equal(b.e.place, chance < 0.05 + 0.009 * 88 ? '面包店' : '住处')
        if (a.e.place !== b.e.place) differences++
      }
    }
  }
  assert.ok(differences > 0 && differences < 80)
  const seed = Array.from({ length: 20 }, (_, i) => i).find((i) => pause(40, i, 'window').e.place === '住处')
  const relaxed = pause(40, seed, 'window')
  const tense = pause(40, seed, 'window', true)
  assert.equal(relaxed.e.breakPose, 'helped')
  assert.equal(tense.e.breakPose, 'cost')
  assert.equal(habitScore(relaxed.p, 'tiredSeat'), 4)
  assert.equal(habitScore(tense.p, 'tiredSeat'), 20)
  assert.equal(habitScore(relaxed.p, 'unwind'), 88)
  assert.equal(habitScore(relaxed.w.people[1], 'tiredSeat'), 12)
  assert.equal(relaxed.w.checkpoint.habits.tiredSeat.base, 12)
  assert.match(habitSummary(tense.p, 'tiredSeat').notes[0], /窗边/)
})

test('等到人以后，回想的是落座时的例外。没有见到人或者只是等了过久都不算失败', () => {
  const seed = Array.from({ length: 20 }, (_, i) => i).find((i) => pause(40, i, 'table').e.place === '面包店')
  for (const minutes of [1, 76]) {
    const { w, p } = pause(40, seed, 'table')
    assert.equal(p.lessons.length, 0)
    assert.equal(p.tableQuestion.topic, 'unwind')
    const q = w.people[1]
    q.place = p.place
    q.location = p.location
    p.energy = 91
    w.min += minutes
    const event = record(w, p.id, 'social', '碰见另一个自己', '说了几句话。', { with: [q.id] })
    const lesson = observeBreak(p, event)
    if (minutes === 1) {
      assert.equal(lesson.id, 'tiredSeat')
      assert.equal(lesson.after, 96)
      assert.equal(observeBreak(p, event), null)
    } else assert.equal(lesson, null)
    assert.equal(habitScore(p, 'unwind'), 88)
    assert.equal(p.lessons.length, minutes === 1 ? 1 : 0)
  }
})

test('图书馆里自己亲历的交谈可以影响下一次，起点的书、忙后的经历和别人的遭遇不会越界', () => {
  const [a, b] = create(draft({ reading: 0 })).people
  assert.equal(habitScore(a, 'reading'), 12)
  assert.equal(publicCompany(a, 'reading'), 50)
  const learned = { id: 'reading', owner: a.id, direction: 1, outcome: 'helped' }
  for (const p of [a, b]) p.lessons = [learned, { ...learned, id: 'unwind', direction: -1 }]
  assert.equal(publicCompany(a, 'reading'), 58)
  assert.equal(publicCompany(b, 'reading'), 50)
  assert.equal(publicCompany(a, 'unwind'), 42)
  assert.equal(publicCompany(a, 'tiredSeat'), 50)
})

test('阅读后已有同样的问题想问，摆不摆出纸条不再重算一遍读书偏好', () => {
  let pairs = 0
  for (let seed = 301; seed <= 364; seed++) {
    const options = []
    for (const answer of [0, 4]) {
      const w = create(draft({ reading: answer }), seed)
      const p = w.people[0]
      finishReading(w, p)
      if (p.place !== '图书馆') continue
      const fair = openDay(w)
      w.min = fair.start
      Object.assign(p, { location: fair.island, place: fair.place, activity: fair.activity })
      seatAtTable(w, p, { island: fair.island, place: fair.place, at: w.min, end: fair.end }, 30)
      assert.ok(p.routine.table)
      options.push(p.routine.table.offer ?? null)
    }
    if (options.length === 2) {
      pairs++
      assert.deepEqual(...options)
    }
  }
  assert.ok(pairs > 0)
})

test('同一份档案走七天，过去的例外不会被本人现在的选择或重放改写', async () => {
  const d = draft({ unwind: 0, reading: 4 }, { tiredSeat: 'window' })
  const r = startRecord(d, epoch, 42)
  const w = baseWorld(r)
  const sealed = structuredClone(w.checkpoint)
  for (const a of [{ type: 'collect' }, { type: 'make', item: 3 }, { type: 'travel', place: '面包店' }]) {
    const answer = intervene(r, w, a.type === 'make' ? { ...a, item: w.me.bag[0].id } : a)
    assert.ok(answer.ok, answer.message)
  }
  assert.ok(intervene(r, w, { type: 'sitDown', work: w.me.breakWork.source }).ok)
  assert.equal(w.me.breaks[0].where, 'table')
  advance(w, 7 * 1440)
  assert.deepEqual(w.checkpoint, sealed)
  const restored = await restore(parseRecord(pack(r, w, after(w.min)), after(w.min)), after(w.min))
  assert.deepEqual(restored, w)
  assert.equal(r.draft.tiredSeat, 'window')
})

test('版本接续按原义走完离线时间，不补例外。旧草稿只读，不会接收新字段', async () => {
  const d = draft({ unwind: 4, reading: 0 }, { marking: 'paper' })
  const departed = startRecord(d, epoch, 6410)
  const old = { ...departed, rules: NOD }
  const saved = JSON.stringify(old)
  const { record: r, world: w } = await continueRecord(saved, after(1720))
  const original = seal(d, old.seed, '2026-12-30', NOD)
  const expected = createWorld(original.checkpoint, original.starts, old.seed, NOD)
  advance(expected, 1720)
  assert.notEqual(expected.people[0].traits.social, 50)
  assert.equal(w.people[0].traits.social, expected.people[0].traits.social)
  assert.equal(w.people[0].habits.tiredSeat, undefined)
  assert.deepEqual(w.events, expected.events)
  assert.deepEqual(await restore(r, after(1720)), w)
  assert.equal(r.rules, currentEdition)
  assert.deepEqual(r.chapters, [{ min: 1720, count: 0, rules: NOD }])
  const bad = { ...old, draft: { ...d, tiredSeat: 'table' } }
  await assert.rejects(continueRecord(JSON.stringify(bad), after(60)))
  assert.throws(() =>
    parseRecord(
      JSON.stringify({ ...bad, rules: SEATS, chapters: r.chapters, min: 1720, last: after(1720) }),
      after(1720),
    ),
  )
  for (const value of ['', true, 2, 'cup', [], null, '__proto__'])
    assert.throws(() => checkDraft({ ...d, tiredSeat: value }))
  const oldKey = 'self.checkpoint.v5.draft'
  const bytes = JSON.stringify({ data: d, revision: old.id, at: epoch })
  const storage = new Map([[oldKey, bytes]])
  const db = vault({ getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) })
  const copy = db.oldDraft('v5.draft')
  copy.data.tiredSeat = 'table'
  db.saveDraft(copy.data, null)
  assert.notEqual(DRAFT, oldKey)
  assert.equal(storage.get(oldKey), bytes)
  assert.equal(db.readDraft().data.tiredSeat, 'table')
  storage.set(oldKey, storage.get(DRAFT))
  assert.throws(() => db.oldDraft('v5.draft'))
})

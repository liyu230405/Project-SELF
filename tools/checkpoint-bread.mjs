// Compare complete lives with the same final personality profile. Change
// one small food preference without changing the opportunity, scheduler,
// venue, weather or original questionnaire's aggregate novelty value.
// Usage: node tools/checkpoint-bread.mjs [--full]
import assert from 'node:assert/strict'
import { blank } from '../next/origin.js'
import { baseWorld, pack, parseRecord, restore, startRecord } from '../next/vault.js'
import { advance, weatherAt } from '../next/world.js'
import { midnight, visibleEvents } from '../next/events.js'
import { breadFrame, mealPages } from '../next/bread-frame.js'
import { dinnerChoice, afterDinner, afterBreakfast } from '../next/bread-choice.js'
import { programme } from '../next/cinema.js'

const epoch = Date.UTC(2026, 11, 30)
const n = process.argv.includes('--full') ? 32 : 2
const days = 30
const totals = {
  worlds: 0,
  people: 0,
  days,
  offers: 0,
  saved: 0,
  foundMorning: 0,
  notOpened: 0,
  firstNight: 0,
  withinThree: 0,
  changedPlace: 0,
  toast: 0,
  milk: 0,
  other: 0,
  lessonChanged: 0,
  restored: 0,
}
const groups = () => ({ first: 0, later: 0, same: 0 })
const taste = groups(),
  unknown = groups(),
  habit = groups()
const examples = {}
const evening = (e) => e.bread.source === e.id
const index = (xs) => xs.map(({ day, at, place, island, soup, id }) => ({ day, at, place, island, soup, id }))

async function run(seed, count, answers, habit) {
  const d = {
    ...blank(epoch),
    name: '禾雨',
    date: '2024-06-01',
    startMinute: 480,
    count,
    custom: true,
    interests: ['烹饪'],
    answers,
  }
  if (habit) d.bread = habit
  for (const branch of d.branches) branch.opportunity = '面包店的旧烤炉还能用'
  const r = startRecord(d, epoch, seed)
  const w = baseWorld(r)
  const verify = habit === 'save' && answers.supper === 1
  const meals = w.people.map(() => [])
  const histories = w.people.map(() => null)
  for (let day = 0; day <= days; day++) {
    const seq = w.seq
    advance(w, midnight(w, day) + (day === days ? 719 : 1439) - w.min)
    const moments = w.events.slice(0, w.seq - seq).reverse()
    assert.equal(moments.length, w.seq - seq)
    for (const e of moments) {
      if (!e.bread) continue
      const id = e.actor
      const m = meals[id]
      const { stage, source, soup, ordinal } = breadFrame(e)
      assert.equal(e.visibility, 'private')
      assert.deepEqual(e.participants, [id])
      assert.deepEqual(Object.keys(e.bread).sort(), ['ordinal', 'soup', 'source', 'stage'])
      const { at, island, place } = e
      const ctx = {
        id,
        seed,
        at,
        day,
        place,
        minute: at - midnight(w, day),
        weather: weatherAt(w, island, at),
      }
      let prior = histories[id]
      if (evening(e)) {
        assert.equal(ordinal, m.length + 1)
        assert.ok(!m.length || day - m.at(-1).day >= 2)
        const profile = w.checkpoint.table
        assert.equal(dinnerChoice(profile, prior, ctx), stage)
        // A one-decision comparison. Do not let a hypothetical choice
        // change the real person's memory or later breakfast.
        if (verify && prior?.lesson) {
          const { lesson, ...without } = prior
          const alt = dinnerChoice(profile, without, ctx)
          if (alt !== stage) {
            totals.lessonChanged++
            examples[lesson.outcome] ??= {
              seed,
              count,
              id,
              lesson,
              day,
              place,
              minute: ctx.minute,
              stage,
              without: alt,
            }
          }
        }
        histories[id] = afterDinner(prior, ctx, stage)
        m.push({ day, at, place, island, soup, id: e.id, stage })
      } else {
        const parent = m.at(-1)
        assert.ok(parent)
        assert.equal(parent.id, source)
        assert.equal(ordinal, m.length)
        assert.equal(e.cause, parent.id)
        assert.equal(soup, parent.soup)
        assert.equal(parent.day + 1, day)
        assert.equal(parent.stage, 'save')
        assert.equal(parent.morning, undefined)
        parent.morning = { at, stage, island, place }
        histories[id] = afterBreakfast(prior, { ...parent, owner: id }, ctx, stage)
      }
    }
    for (const p of w.people) assert.deepEqual(p.supper?.history ?? null, histories[p.id])
  }
  assert.equal(r.log.length, 0)
  assert.ok(!w.me.supper)
  assert.ok(!visibleEvents(w).some((e) => e.bread))
  assert.deepEqual(w.me.known, [])
  if (verify) {
    totals.worlds++
    for (const p of w.people) {
      const peer = (p.id + 1) % count
      const own = meals[p.id]
      totals.people++
      totals.offers += own.length
      totals.firstNight += +(own[0]?.day === 0)
      totals.withinThree += +(own[0]?.day < 3)
      const their = programme(w, p.id).meals
      assert.deepEqual(their, mealPages(visibleEvents(w, p.id), p.id))
      assert.equal(mealPages(visibleEvents(w, peer), p.id).length, 0)
      for (const { ordinal, frames } of their) {
        const moment = own[ordinal - 1]
        assert.equal(frames[0].id, moment.id)
        assert.equal(frames[0].bread.stage, moment.stage)
        assert.equal(frames[1]?.bread.stage, moment.morning?.stage)
      }
      for (const row of own) {
        if (row.stage === 'save') {
          totals.saved++
          if (!row.morning) {
            totals.notOpened++
            continue
          }
          totals.foundMorning++
          totals[row.morning.stage]++
          totals.changedPlace += +(row.place !== row.morning.place || row.island !== row.morning.island)
        }
      }
    }
  }
  if ([1, 10].includes(seed)) {
    const now = epoch + 60000 * w.min
    const copy = await restore(parseRecord(pack(r, w, now), now), now)
    assert.equal(JSON.stringify(w) === JSON.stringify(copy), true)
    totals.restored++
  }
  return { traits: w.checkpoint.traits, meals }
}

function contrast(list, other, scores) {
  assert.deepEqual(index(list), index(other))
  const k = list.findIndex((e, i) => e.stage !== other[i].stage)
  scores[k === -1 ? 'same' : k === 0 ? 'first' : 'later']++
  for (const [i, e] of list.entries())
    if (e.stage === other[i].stage) assert.deepEqual(e.morning, other[i].morning)
}
for (const count of [2, 8])
  for (let seed = 1; seed <= n; seed++) {
    const familiar = { supper: 1, library: 4 }
    const fresh = { supper: 0, library: 0 }
    const a = await run(seed, count, familiar, 'save')
    const b = await run(seed, count, fresh, 'save')
    const c = await run(seed, count, familiar)
    const d = await run(seed, count, fresh)
    const e = await run(seed, count, familiar, 'warm')
    assert.equal(a.traits.novelty, 50)
    for (const other of [b, c, d, e]) assert.deepEqual(a.traits, other.traits)
    for (let id = 0; id < count; id++) {
      const x = a.meals[id],
        y = b.meals[id],
        z = c.meals[id],
        q = d.meals[id],
        t = e.meals[id]
      contrast(x, y, taste)
      contrast(z, q, unknown)
      contrast(x, t, habit)
      assert.deepEqual(index(z), index(x))
      assert.equal(z[0]?.stage, q[0]?.stage)
      if (t[0]?.stage === 'save') assert.equal(x[0]?.stage, 'save')
      if (z[0]?.stage === 'save') assert.equal(x[0]?.stage, 'save')
    }
  }
assert.equal(unknown.first, 0)
assert.equal(totals.saved, totals.foundMorning + totals.notOpened)
assert.equal(totals.foundMorning, totals.milk + totals.toast + totals.other)
if (n >= 32) {
  for (const x of [
    taste.first,
    taste.same,
    taste.later,
    habit.first,
    habit.same,
    unknown.later,
    totals.lessonChanged,
    totals.changedPlace,
    totals.other,
  ])
    assert.ok(x > 0)
}
console.log(JSON.stringify({ totals, taste, unknown, habit, examples }, null, 2))

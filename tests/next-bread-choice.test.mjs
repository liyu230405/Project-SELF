import { test } from 'node:test'
import assert from 'node:assert/strict'
import { assess } from '../next/identity.js'
import {
  tableOrigin,
  dinnerChoice,
  breakfastChoice,
  afterDinner,
  afterBreakfast,
} from '../next/bread-choice.js'

const dinner = Object.freeze({
  seed: 1,
  id: 0,
  day: 0,
  at: 656,
  minute: 1136,
  weather: '多云',
  place: '住处',
})
const breakfast = Object.freeze({ ...dinner, day: 1, at: 1359, minute: 399, dish: 'other' })
const parcel = Object.freeze({ owner: 0, day: 0, at: dinner.at })
const prior = (bread, answers = {}) => tableOrigin({ bread, answers })
const kept = prior('save'),
  warm = prior('warm'),
  blank = prior()
const history = Object.freeze(afterDinner(null, dinner, 'save'))
const memory = (outcome) => Object.freeze(afterBreakfast(history, parcel, breakfast, outcome))
const next = (seed, days = 2) => ({ ...dinner, seed, at: dinner.at + days * 1440, day: days })

test('只读明确吃法和试吃题，往事、价值、校准、留出题、总分都不能补写留过的这一口', () => {
  for (const value of [undefined, null, '', 0, false, 'new', 'warm ', 'save?'])
    assert.deepEqual(prior(value), { known: null, taste: 0 })
  for (const value of [undefined, null, '', -2, -1, 0.5, 2, NaN, Infinity, '1', false, {}, []])
    assert.deepEqual(prior('save', { supper: value }), kept)
  assert.deepEqual(tableOrigin(Object.create({ bread: 'warm' })), blank)
  assert.deepEqual(prior('save', Object.create({ supper: 0 })), kept)
  const traps = { bread: 'save', answers: { dinner: 0, morning: 0, library: 4 } }
  for (const key of [
    'memory',
    'memories',
    'values',
    'overrides',
    'traits',
    'type',
    'probes',
    'other',
    'log',
  ]) {
    Object.defineProperty(traps, key, {
      get() {
        throw Error('read ' + key)
      },
    })
  }
  assert.deepEqual(tableOrigin(traps), kept)
  assert.deepEqual(prior('save', { dinner: 4, morning: 0 }), prior('save', { dinner: 0, morning: 4 }))
  assert.deepEqual(prior(undefined, { library: 0 }), prior(undefined, { library: 4 }))
  assert.deepEqual(prior(undefined, { supper: 0 }), { known: null, taste: 1 })
  assert.deepEqual(prior(undefined, { supper: 1 }), { known: null, taste: -1 })
})

test('同分的人在同一餐桌也能不同。已试过两种做法后不再把其中一种称为新鲜', () => {
  const a = { supper: 1, library: 4 },
    b = { supper: 0, library: 0 }
  assert.equal(assess(a).traits.novelty, 50)
  assert.deepEqual(assess(a).traits, assess(b).traits)
  const ctx = { ...dinner, id: 1, at: 595, minute: 1075, weather: '浓雾', place: '面包店' }
  assert.equal(dinnerChoice(prior('save', a), null, ctx), 'save')
  assert.equal(dinnerChoice(prior('save', b), null, ctx), 'warm')
  const both = afterDinner(history, next(1), 'warm')
  const before = structuredClone(both)
  const once = afterDinner(null, dinner, 'warm')
  let distinct = 0
  for (let seed = 0; seed < 1024; seed++) {
    const ctx = next(seed, 4)
    assert.equal(dinnerChoice(prior('save', a), both, ctx), dinnerChoice(prior('save', b), both, ctx))
    assert.equal(dinnerChoice(prior(undefined, a), null, ctx), dinnerChoice(prior(undefined, b), null, ctx))
    if (dinnerChoice(prior(undefined, a), once, ctx) !== dinnerChoice(prior(undefined, b), once, ctx))
      distinct++
  }
  assert.ok(distinct > 0 && distinct < 1024)
  assert.deepEqual(both, before)
})

test('固定天气、时刻、经历和心情后，只改变旧吃法，不能反而更少做原来的事', () => {
  const held = memory('milk'),
    passed = memory('other')
  let compared = 0
  for (const prev of [null, history, held, passed, afterDinner(held, next(1), 'warm')]) {
    for (const temperature of ['多云', '小雨']) {
      for (const minute of [1035, 1105, 1160]) {
        for (const answers of [{}, { supper: 1 }, { supper: 0 }]) {
          const seen = new Set()
          const profiles = ['warm', undefined, 'save'].map((b) => prior(b, answers))
          for (let seed = 1; seed <= 512; seed++) {
            const ctx = { ...next(seed), weather: temperature, minute }
            const [left, mid, right] = profiles.map((p) => Number(dinnerChoice(p, prev, ctx) === 'save'))
            assert.ok(left <= mid && mid <= right)
            seen.add([left, mid, right].join(''))
            compared++
          }
          assert.ok(seen.has('000') && seen.has('111') && seen.size > 2)
        }
      }
    }
  }
  assert.equal(compared, 46080)
})

test('当天、过期、他人的纸包和过期的按钮不产生早餐选择。玩家永不自动行动', () => {
  const invalid = [
    undefined,
    null,
    {},
    [parcel],
    { ...parcel, owner: 1 },
    { ...parcel, day: -1 },
    { ...parcel, day: 1 },
    { ...parcel, at: breakfast.at },
    { ...parcel, at: Infinity },
    { ...parcel, at: undefined },
  ]
  for (const item of invalid) {
    assert.equal(breakfastChoice(item, breakfast), null)
    assert.equal(afterBreakfast(history, item, breakfast, 'toast'), history)
  }
  for (const id of [-1, 8, 1.1, -0, null, {}, NaN, '0']) {
    const ctx = { ...breakfast, id }
    assert.equal(dinnerChoice(kept, history, ctx), null)
    assert.equal(breakfastChoice({ ...parcel, owner: id }, ctx), null)
    assert.equal(afterDinner(history, ctx, 'warm'), history)
  }
  assert.equal(dinnerChoice(kept, null, { ...dinner, place: '海边' }), null)
  assert.equal(afterBreakfast(history, parcel, breakfast, 'pending'), history)
  assert.equal(afterBreakfast(history, parcel, { ...breakfast, place: '海边' }, 'toast'), history)
  const notWrapped = afterDinner(null, dinner, 'warm')
  assert.equal(afterBreakfast(notWrapped, parcel, breakfast, 'milk'), notWrapped)
  const own = memory('toast')
  assert.equal(afterBreakfast(own, parcel, breakfast, 'other'), own)
  assert.deepEqual(history, { owner: 0, saved: true, warmed: false })
})

test('包装没有早餐。下一顿当场拆包才选复烤、配牛奶或改口，户外没有烤炉', () => {
  const indoor = new Set(),
    outdoor = new Set()
  for (let seed = 1; seed <= 1024; seed++) {
    const ctx = { ...breakfast, seed }
    const choice = breakfastChoice(parcel, ctx)
    assert.equal(breakfastChoice(parcel, { ...ctx, ownerChoice: 'toast', seen: true }), choice)
    indoor.add(choice)
    for (const place of ['海边', '菜园', '码头']) outdoor.add(breakfastChoice(parcel, { ...ctx, place }))
  }
  assert.deepEqual(indoor, new Set(['milk', 'toast', 'other']))
  assert.deepEqual(outdoor, new Set(['milk', 'other']))
  assert.deepEqual(history, { owner: 0, saved: true, warmed: false })
})

test('只有本人的真实早餐有一次后效，隔两周不再影响。拆开改吃别的和根本没拆会不同', () => {
  const yes = memory('milk'),
    no = memory('other')
  let more = 0,
    less = 0
  const old = JSON.stringify(no)
  for (let seed = 1; seed <= 1024; seed++) {
    const ctx = next(seed)
    const withMeal = dinnerChoice(kept, yes, ctx),
      without = dinnerChoice(kept, history, ctx)
    const different = dinnerChoice(kept, no, ctx)
    if (withMeal !== without) {
      more++
      assert.equal(withMeal, 'save')
    }
    if (different !== without) {
      less++
      assert.equal(different, 'warm')
    }
    assert.equal(dinnerChoice(kept, { ...no, owner: 1 }, ctx), dinnerChoice(kept, null, ctx))
    assert.equal(dinnerChoice(kept, yes, next(seed, 15)), dinnerChoice(kept, no, next(seed, 15)))
    for (const old of [yes, no]) {
      assert.deepEqual(afterDinner(old, ctx, 'save'), history)
      assert.deepEqual(afterDinner(old, ctx, 'warm'), afterDinner(history, ctx, 'warm'))
    }
    assert.equal(dinnerChoice(kept, yes, ctx), dinnerChoice(kept, JSON.parse(JSON.stringify(yes)), ctx))
  }
  assert.ok(more > 0 && less > 0)
  assert.equal(JSON.stringify(no), old)
})

test('不看明天的早餐决定今晚。多次旁观不重抽，其他人不会因为我刚才怎么吃而改口', () => {
  const proxy = new Proxy(
    { ...dinner },
    {
      get(target, key) {
        if (
          [
            'preferences',
            'result',
            'tomorrow',
            'breakfast',
            'people',
            'look',
            'name',
            'me',
            'opportunity',
            'viewer',
          ].includes(key)
        )
          throw Error('peeked')
        return target[key]
      },
    },
  )
  const versions = [
    {},
    { tomorrow: 'toast' },
    { me: { breakfast: 'milk' } },
    { viewer: true },
    { look: 'red' },
  ]
  for (const profile of [blank, warm, kept]) {
    const choice = dinnerChoice(profile, null, proxy)
    for (const fields of versions) assert.equal(dinnerChoice(profile, null, { ...dinner, ...fields }), choice)
    assert.equal(dinnerChoice(profile, null, proxy), choice)
  }
})

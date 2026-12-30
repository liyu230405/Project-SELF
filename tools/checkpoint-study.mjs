// Offline design experiments. No browser, user saves, network, telemetry or wall-clock decisions.
// Run with node tools/checkpoint-study.mjs [seed count] [fair|window|gift|all].
// Each group restarts seed numbering. Keep results by rule version, including null/negative findings.
import assert from 'node:assert/strict'
import { DAY, visibleEvents } from '../next/events.js'
import { blank } from '../next/origin.js'
import { baseWorld, RULES, startRecord } from '../next/vault.js'
import { openDay } from '../next/visits.js'
import { act, advance } from '../next/world.js'

const epoch = 1798617600000
const n = Number(process.argv[2] ?? 64)
const study = process.argv[3] ?? 'all'
assert.ok(Number.isInteger(n) && n >= 1 && n <= 1024, 'Choose 1–1024 seeds')
assert.ok(['all', 'fair', 'window', 'gift'].includes(study), 'Choose fair, window, gift or all')

function world(seed, config = {}) {
  const draft = { ...blank(epoch), name: '小益', date: '2024-06-01', startMinute: 120, count: 2, ...config }
  return baseWorld(startRecord(draft, epoch, seed))
}

function eachSeed(run) {
  for (let seed = 1; seed <= n; seed++) run(seed)
}

function openDays(count) {
  const result = {
    people: count,
    fairs: n * 7,
    choseToVisit: 0,
    none: 0,
    one: 0,
    laterThan29: 0,
    laterThan50: 0,
  }
  Object.assign(result, { madePage: 0, leftPrint: 0, usedPrint: 0, usedPrevious: 0 })
  eachSeed((seed) => {
    const w = world(seed, { count })
    for (let day = 0; day < 7; day++) {
      const fair = openDay(w, day)
      advance(w, fair.end - w.min)
      const visits = w.events.filter((e) => e.verb === '参加开放日' && e.at >= fair.start && e.at < fair.end)
      assert.equal(new Set(visits.map((v) => v.actor)).size, visits.length)
      for (const v of visits) {
        assert.equal(v.island, fair.island)
        assert.equal(v.place, fair.place)
      }
      result.choseToVisit += visits.length
      result.none += Number(!visits.length)
      result.one += Number(visits.length === 1)
      result.laterThan29 += Number(visits.some((v) => v.at > fair.start + 29))
      result.laterThan50 += Number(visits.some((v) => v.at > fair.start + 50))
      const pages = w.events.filter((e) => e.fairPage?.day === day)
      for (const e of pages) {
        assert.ok(visits.some((v) => v.actor === e.actor && v.id === e.cause))
        result.madePage++
        result.leftPrint += Number(e.fairPage.shared)
        result.usedPrint += Number(e.fairPage.left.from === 'table')
        result.usedPrevious += Number(e.fairPage.left.from === 'mine')
      }
    }
    assert.deepEqual(w.me.known, [])
  })
  return result
}

function windows(interest) {
  const days = [1, 3, 7, 30, 90]
  const result = days.map((day) => ({ day, placed: 0, leftOutside: 0, turned: 0, kept: 0, measured: 0 }))
  eachSeed((seed) => {
    const w = world(seed, {
      name: '秋池',
      interests: interest ? [interest] : [],
      values: ['自由', '创造'],
      memories: [
        {
          date: '2017-06-05',
          title: '第一盆薄荷',
          meaning: '出梅以后，窗台有两片小小的叶子。',
          axis: 'persistence',
          shift: 3,
        },
      ],
    })
    for (const r of result) {
      advance(w, r.day * DAY - w.min)
      const observations = visibleEvents(w, 'all').filter((e) => e.sill)
      assert.equal(
        visibleEvents(w).some((e) => e.sill || e.sillOrigin),
        false,
      )
      for (const p of w.people) {
        const visits = observations.filter((e) => e.actor === p.id).map((e) => e.sillAction)
        assert.equal(visits.includes('placePot'), !!p.sill)
        r.placed += Number(!!p.sill)
        r.leftOutside += Number(!!p.outdoorGarden)
        r.turned += Number(visits.includes('turnPot'))
        r.kept += Number(visits.includes('keepPot'))
        r.measured += Number(visits.includes('markPot'))
      }
    }
  })
  return { interest: interest || '未填', people: 2 * n, observations: result }
}

// Synthetic stress test, not a suggested player route. Follow identical movement and greetings
// in the control. The test harness can inspect locations. The player UI cannot.
function pressure() {
  const result = { worlds: n, offers: 0, declined: 0, maximumTrust: 0, accepted: 0, control: 0, noToYes: 0 }
  const perform = (w, type, fields = {}) => {
    const response = act(w, { type, ...fields })
    assert.ok(response.ok, type + ' / ' + response.message)
    return response.outcome
  }
  eachSeed((seed) => {
    const w = world(seed, {
      name: '青岩',
      startMinute: 591,
      count: 8,
      custom: true,
      interests: ['木工'],
      overrides: { autonomy: 95 },
    })
    for (const island of w.islands) {
      if (island !== w.me.island) perform(w, 'travel', { island, place: '码头' })
      perform(w, 'travel', { island, place: '工坊' })
      perform(w, 'collect')
      perform(w, 'make', { item: w.me.bag[0].id })
      advance(w, 1)
    }
    const p = w.people[0]
    perform(w, 'travel', { island: p.island, place: '码头' })
    perform(w, 'seek')
    const control = structuredClone(w)
    for (let hour = 0; hour < 11; hour++) {
      if (p.location === p.island && p.place !== '住处') {
        if (p.location !== w.me.island || p.place !== w.me.place) {
          for (const v of [w, control]) perform(v, 'travel', { island: p.location, place: p.place })
        }
        if (w.me.relationships[0].firstMet == null)
          for (const v of [w, control]) perform(v, 'greet', { target: 0 })
        const item = w.me.bag.find((x) => x.theme === '木工')
        if (item) {
          result.offers++
          result.declined += Number(perform(w, 'give', { target: 0, item: item.id }) === 'declined')
        }
      }
      for (const v of [w, control]) advance(v, 60)
    }
    result.maximumTrust += Number(p.relationships[-1]?.trust === 100)
    const ask = (v) => perform(v, 'invite', { target: 0, at: v.min + 720, island: '南栖', place: '海边' })
    const gift = ask(w)
    const none = ask(control)
    result.accepted += Number(gift === 'accepted')
    result.control += Number(none === 'accepted')
    result.noToYes += Number(gift === 'accepted' && none === 'declined')
  })
  return result
}

const data = { rules: RULES, seeds: n }
if (study === 'all' || study === 'fair') data.attendance = [2, 8].map(openDays)
if (study === 'all' || study === 'window') data.window = ['种植', '木工', ''].map(windows)
if (study === 'all' || study === 'gift') data.gift = pressure()
console.log(JSON.stringify(data, null, 2))

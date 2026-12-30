// Independent old checkouts are optional. They must be trusted source
// trees, never imported player files. Only the synthetic baker below plays.
// node tools/checkpoint-returns.mjs [--full] [/path/to/9d74c65 /path/to/chest]
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DAY } from '../next/events.js'
import { blank } from '../next/origin.js'
import { advance } from '../next/world.js'
import { currentVisit } from '../next/reunion.js'
import {
  baseWorld,
  startRecord,
  intervene,
  continueRecord,
  pack,
  parseRecord,
  restore,
} from '../next/vault.js'
import { CHEST, OFFERS, KEPT, useEdition } from '../next/editions.js'

const epoch = Date.UTC(2026, 11, 30)
const at = (m) => epoch + m * 60000
const seedCount = process.argv.includes('--full') ? 48 : 6
const draft = {
  ...blank(epoch),
  name: '秋池',
  date: '2024-06-01',
  startMinute: 600,
  count: 2,
  interests: [],
  overrides: { social: 85, empathy: 65, autonomy: 15 },
}

function trial(seed, answer, send, rules) {
  const r = startRecord(draft, epoch, seed)
  const w = baseWorld(r)
  useEdition(w, rules)
  const run = (type, args = {}) => intervene(r, w, { type, ...args })
  const play = (type, args = {}) => {
    const result = run(type, args)
    assert.ok(result.ok, type + ' ' + result.message)
  }
  const go = (island, place = '码头') => {
    if (w.me.island !== island || place !== w.me.place) play('travel', { island, place })
  }
  go('南栖')
  play('greet', { target: 0 })
  play('give', { target: 0, item: 1 })
  go(w.me.home)
  const seen = new Set()
  const result = { visits: 0, offers: 0, repeats: 0, first: null }
  const edge = DAY * 30
  while (w.min < edge) {
    const d = w.me.appointments.find((a) => a.target === 0 && a.status === 'pending')
    if (!d || d.at >= edge || d.at - w.min < 2 || !run('accept', { target: 0 }).ok) {
      advance(w, Math.min(edge - w.min, 45))
      continue
    }
    if (d.island !== w.me.island) go(d.island)
    go(d.island, d.place)
    const gift = run('collect').ok ? w.me.bag[0] : null
    advance(w, d.at - w.min)
    const v = currentVisit(w, 0)
    if (!v) continue
    result.visits++
    if (v.offer) {
      const item = v.offer.item
      const fields = { item, visit: v.id, target: 0 }
      result.first ??= [v.at, item, v.offer.name]
      result.offers++
      if (seen.has(item)) result.repeats++
      seen.add(item)
      if (answer === 'late') advance(w, v.until - 1 - w.min)
      if (answer !== 'silent') play(answer === 'take' ? 'takeReturn' : 'declineReturn', fields)
      const owner = answer === 'take' ? w.me : w.people[0]
      assert.ok(owner.bag.some((i) => i.id === item && i.owner === owner.id))
    }
    if (send && gift) run('give', { target: 0, item: gift.id })
    play('goodbye', { target: 0, visit: v.id })
  }
  return result
}
function totals(list) {
  const sum = (key) => list.reduce((n, q) => n + q[key], 0)
  return {
    seenAgain: list.filter((q) => q.repeats).length,
    offers: sum('offers'),
    repeats: sum('repeats'),
    visits: sum('visits'),
  }
}
for (const [answer, send] of [
  ['decline', true],
  ['late', true],
  ['silent', true],
  ['take', true],
  ['decline', false],
]) {
  const before = [],
    after = []
  for (let seed = 1; seed <= seedCount; seed++) {
    const a = trial(seed, answer, send, CHEST),
      b = trial(seed, answer, send, KEPT)
    assert.deepEqual(b.first, a.first)
    if (answer === 'silent' || answer === 'take' || !send) assert.deepEqual(a, b)
    if (answer !== 'silent') assert.equal(b.repeats, 0)
    before.push(a)
    after.push(b)
  }
  if (seedCount === 48 && send && answer !== 'take') assert.ok(totals(before).seenAgain > 0)
  console.log(
    answer,
    send ? 'offered material' : 'kept material',
    seedCount,
    JSON.stringify({ before: totals(before), after: totals(after) }),
  )
}

async function oldGame(dir) {
  const load = (name) => import(pathToFileURL(resolve(dir, 'next', name + '.js')))
  const old = await load('vault')
  const sim = await load('world')
  const { currentVisit: visit } = await load('reunion')
  assert.ok([CHEST, OFFERS].includes(old.RULES))
  const r = old.startRecord(draft, epoch, 19)
  const w = old.baseWorld(r)
  const play = (type, args = {}) => {
    const result = old.intervene(r, w, { type, ...args })
    assert.ok(result.ok, result.message)
  }
  const until = (m) => sim.advance(w, m - w.min)
  const snapshots = []
  function save() {
    snapshots.push({
      raw: old.pack(r, w, at(w.min)),
      time: at(w.min),
      last: structuredClone(w),
      saw: visit(w, 0),
    })
  }
  play('travel', { island: '南栖', place: '码头' })
  play('greet', { target: 0 })
  play('give', { item: 1, target: 0 })
  play('travel', { island: w.me.home, place: '码头' })
  until(2880)
  play('accept', { target: 0 })
  play('travel', { island: '南栖', place: '码头' })
  play('travel', { place: '面包店' })
  play('collect')
  until(4365)
  save()
  const answer = { target: 0, item: 5, visit: 155 }
  play('declineReturn', answer)
  save()
  play('give', { target: 0, item: 4 })
  play('goodbye', { target: 0, visit: 155 })
  save()
  until(7110)
  play('accept', { target: 0 })
  play('collect')
  until(7810)
  save()
  play('declineReturn', { ...answer, visit: 273 })
  assert.equal(r.log.length, 14)
  save()
  for (const { raw, time, last, saw } of snapshots) {
    const restored = await old.restore(old.parseRecord(raw, time), time)
    assert.deepEqual(restored, last)
    const { world, record } = await continueRecord(raw, time)
    const hadRefused = record.log.some((x) => x.action.type === 'declineReturn')
    const expected = structuredClone(last)
    if (hadRefused) expected.people[0].relationships[-1].keptWorks = [5]
    assert.deepEqual(world, expected)
    assert.deepEqual(record.log, JSON.parse(raw).log)
    assert.deepEqual(currentVisit(world, 0), saw)
    if (saw?.offer && !saw.offer.result) {
      assert.ok(
        intervene(record, world, { type: 'takeReturn', target: 0, item: saw.offer.item, visit: saw.id }).ok,
      )
      assert.equal(world.me.bag[0].id, 5)
    }
    const next = time + DAY * 60000
    advance(world, DAY)
    assert.deepEqual(await restore(parseRecord(pack(record, world, next), next), next), world)
  }
  console.log(
    'Original and continued',
    old.RULES,
    snapshots.length,
    'versions of a gift and two appointments',
  )
}
for (const dir of process.argv.slice(2).filter((x) => x !== '--full')) await oldGame(dir)

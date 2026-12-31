// Exercise two real conversations during the trip between piers. The
// reader must still be free to write an unrelated letter of their own.
// node tools/checkpoint-crossing.mjs [--full] [path to isles-bench-20]
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import * as vault from '../next/vault.js'
import { advance } from '../next/world.js'
import { DAY, sceneAt, visibleEvents, who } from '../next/events.js'
import { sample } from '../next/origin.js'
import { epoch, origin, trip, when } from './checkpoint-folds.mjs'

const live = { ledger: vault, step: advance }
const target = 0
export const noReply = '刚才捡到一段绳子。收到不用回信。'

export function piers(seed, mode = 'greet', profile = 'white', { ledger, step } = live) {
  const d = profile === 'demo' ? { ...sample(), date: '2024-06-01', startMinute: 600, count: 2 } : origin()
  const r = ledger.startRecord(d, epoch, seed)
  const s = trip(r, ledger.baseWorld(r), ledger, step)
  s.go('码头', '南栖')
  if (mode === 'greet') s.play('greet', { target })
  else s.play('seek')
  s.go('码头', s.w.me.home)
  return s
}

export const mail = (s, text = noReply) => s.play('write', { target, text })
export const first = (s) =>
  visibleEvents(s.w)
    .reverse()
    .find((e) => e.actor === target && ['message', 'meeting'].includes(e.kind))

// The order of events and their IDs can legitimately shift as one more
// envelope is posted. Compare the actual words, author and minute.
function words(s) {
  const letter = first(s)
  if (!letter) return null
  const { actor, target, at, verb, detail } = letter
  return { actor, target, at, verb, detail }
}

function crossing(seed, profile, version) {
  const control = piers(seed, 'greet', profile, version)
  control.to(2 * DAY)
  const at = first(control)?.at
  if (!at) return null
  const posted = piers(seed, 'greet', profile, version)
  posted.to(at - 1)
  mail(posted)
  const envelope = posted.w.people[target].mail
  // A same-pier or waking delivery is not a letter still at sea.
  if (!envelope || envelope.due <= at) return null
  posted.to(at)
  assert.equal(sceneAt(posted.w, envelope.source, target), null)
  return { left: words(control), right: words(posted) }
}

function second(seed, version) {
  const one = piers(seed, 'card', 'white', version)
  const two = piers(seed, 'card', 'white', version)
  for (const s of [one, two]) {
    s.to(4)
    mail(s, '刚刚路过你的码头。')
  }
  const { due } = one.w.people[target].mail
  if (due <= 9) return null
  two.to(9)
  mail(two, '我也该动身去海边了。收到不用回信。')
  const later = two.w.people[target].postbag[0]
  if (later.due <= due) return null
  one.to(due)
  two.to(due)
  assert.equal(sceneAt(two.w, later.source, target), null)
  assert.ok(first(one))
  return { left: words(one), right: words(two) }
}

function survey(version, full) {
  const stats = {}
  for (const [name, scenario] of [
    ['white', (seed) => crossing(seed, 'white', version)],
    ['demo', (seed) => crossing(seed, 'demo', version)],
    ['two', (seed) => second(seed, version)],
  ]) {
    const group = (stats[name] = { valid: 0, missing: 0 })
    for (let seed = 1; seed <= (full ? 64 : 4); seed++) {
      const row = scenario(seed)
      if (!row) continue
      group.valid++
      if (row.right === null) group.missing++
      else assert.deepEqual(row.left, row.right)
      if (version === live) assert.deepEqual(row.left, row.right)
    }
    assert.ok(group.valid)
  }
  console.log(version.ledger.RULES, stats)
  return stats
}

async function old(path) {
  const load = (file) => import(pathToFileURL(resolve(path, 'next', file)))
  const ledger = await load('vault.js')
  const { advance: step } = await load('world.js')
  return { ledger, step }
}

export async function promote(s) {
  const original = s.save()
  const { record, world } = await vault.continueRecord(original, when(s.w.min))
  assert.equal(original, s.save())
  assert.deepEqual(world, s.w)
  return trip(record, world)
}

async function boundary(previous) {
  // Address only, first post at 4, second post at 9, opened at 14 and 22.
  for (const minute of [0, 4, 9, 13, 14, 21, 22, 8 * 60]) {
    const s = piers(2, 'card', 'white', previous)
    if (minute >= 4) {
      s.to(4)
      mail(s, '刚刚路过你的码头。')
      assert.equal(s.w.people[0].mail.due, 14)
    }
    if (minute >= 9) {
      s.to(9)
      mail(s, '我也该动身去海边了。收到不用回信。')
      assert.equal(s.w.people[0].postbag[0].due, 22)
    }
    s.to(minute)
    const next = await promote(s)
    if (minute === 0) assert.equal(who(next.w, -1, target), null)
    if (minute === 4 || minute === 9) {
      const again = vault.intervene(next.r, next.w, { type: 'write', target, text: '再写一封。' })
      assert.equal(again.ok, false)
      assert.match(again.message, /刚刚才寄过/)
    }
    if (minute === 4) {
      next.to(9)
      mail(next, '我也该动身去海边了。收到不用回信。')
    }
    next.to(Math.max(minute, 22))
    if (minute === 4) assert.equal(first(next).at, 14)
    if (minute >= 9 && minute <= 22) assert.equal(first(next), undefined)
    if (minute <= 22) mail(next, '今天看到了潮水。收到不用回信。')
    next.to(7 * DAY)
    await next.reload()
  }

  // An address already copied, a face already seen and an encounter
  // already recorded all remain independent at the upgrade.
  for (const met of [false, true]) {
    const s = piers(5, 'card', 'demo', previous)
    s.go('码头', '南栖')
    if (met) assert.match(s.play('greet', { target }).message, /终于/)
    const next = await promote(s)
    const result = met
      ? visibleEvents(next.w).find((e) => e.verb === '当面打招呼').detail
      : next.play('greet', { target }).message
    if (met) assert.match(result, /终于/)
    else assert.doesNotMatch(result, /终于/)
    next.to(7 * DAY)
    await next.reload()
  }
  console.log('Eight dispatch boundaries and both sides of a first greeting', previous.ledger.RULES)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const full = process.argv.includes('--full')
  const current = survey(live, full)
  for (const path of process.argv.slice(2).filter((v) => v !== '--full')) {
    const previous = await old(path)
    const earlier = survey(previous, full)
    for (const name of Object.keys(earlier)) assert.equal(earlier[name].valid, current[name].valid)
    await boundary(previous)
  }
}

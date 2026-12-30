// Fictional journeys, never reading an installed game, storage or a player archive.
// node tools/checkpoint-folds.mjs [path to an earlier checkout ...]
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { blank } from '../next/origin.js'
import { advance } from '../next/world.js'
import { DAY, visibleEvents } from '../next/events.js'
import { availableLeaves, foldedPages } from '../next/folds.js'
import { relatedEntries } from '../next/diary.js'
import * as ledger from '../next/vault.js'

export const epoch = Date.UTC(2026, 11, 30)
export const when = (min) => epoch + min * 60000
export const origin = (overrides) => ({
  ...blank(epoch),
  name: '秋池',
  date: '2024-06-01',
  startMinute: 600,
  count: 2,
  interests: [],
  overrides: { social: 85, empathy: 65, autonomy: 15 },
  ...overrides,
})

export function trip(
  r = ledger.startRecord(origin(), epoch, 19),
  w = ledger.baseWorld(r),
  vault = ledger,
  step = advance,
) {
  function play(type, fields = {}) {
    const result = vault.intervene(r, w, { type, ...fields })
    assert.ok(result.ok, result.message)
    return result
  }
  function go(place, island = w.me.island) {
    if (w.me.island !== island || w.me.place !== place || w.me.away) play('travel', { place, island })
  }
  function to(min) {
    assert.ok(min >= w.min)
    step(w, min - w.min)
  }
  const pool = () => availableLeaves(w)
  const pages = () => foldedPages(w, r)
  const edit = (type, id, choice = null, prior = null) => ledger.editFolds(r, w, { type, id, choice, prior })
  const save = () => vault.pack(r, w, when(w.min))
  async function reload() {
    const r2 = ledger.parseRecord(save(), when(w.min))
    const w2 = await ledger.restore(r2, when(w.min))
    assert.deepEqual(w2, w)
    assert.deepEqual(foldedPages(w2, r2), pages())
    assert.deepEqual(availableLeaves(w2), pool())
    return trip(r2, w2)
  }
  return { r, w, play, go, to, pool, pages, edit, save, reload }
}

export function sendFlour(s = trip(), give = true) {
  const { play, go, to, w } = s
  go('码头', '南栖')
  play('greet', { target: 0 })
  play('give', { item: 1, target: 0 })
  go('码头', w.me.home)
  to(2880)
  play('accept', { target: 0 })
  go('码头', '南栖')
  go('面包店')
  play('collect')
  to(4365)
  play('declineReturn', { target: 0, item: 5, visit: 155 })
  if (give) assert.equal(play('give', { target: 0, item: 4 }).outcome, 'accepted')
  play('goodbye', { target: 0, visit: 155 })
  go('码头')
  go('码头', w.me.home)
  go('住处')
  to(4644)
  return s
}

export function backAtTable(s, old = false, home = false) {
  const { go, to, play, w } = s
  to(90 * DAY)
  go('码头')
  go('码头', '南栖')
  go('面包店')
  play('collect')
  play('make', { item: old ? 4 : w.me.bag[0].id })
  if (home) {
    go('码头')
    go('码头', w.me.home)
    go('住处')
  }
  play('sitDown', { work: w.me.breakWork.source })
}

async function ages(walk, write, give) {
  const s = sendFlour(trip(), give)
  const { w, r, play, to, go, pool, edit, pages } = s
  const letter = pool().find((p) => p.kind === 'letter' && p.text.includes('你带来的一小罐面粉'))
  assert.equal(!!letter, give)
  if (letter) edit('keep', letter.id)
  for (let day = 4; day < 90; day++) {
    to(day * DAY)
    if (walk) {
      go('工坊')
      if (walk > 1) go('菜园')
      go('住处')
    }
    if (write && day % 7 === 0) play('write', { target: 0, text: '刚在窗边看了一会儿海。' })
  }
  to(DAY * 90)
  const events = visibleEvents(w)
  const rank = (list) => list.findIndex((e) => e.id === letter?.id) + 1
  const recent = [rank(events), rank(relatedEntries(events, 0))]
  if (give) {
    assert.deepEqual(pages(), [{ front: letter, back: null }])
    assert.equal(
      pool().some((p) => p.id === letter.id),
      recent.some((i, j) => i > 0 && i <= [65, 24][j]),
    )
  }
  assert.ok(!pool().some((p) => p.kind === 'display'))
  backAtTable(s, !give)
  const wall = pool().find((p) => p.kind === 'display')
  const seat = pool().find((p) => p.kind === 'table')
  const work = pool().find((p) => p.kind === 'make')
  assert.ok(seat && work)
  // Only the idle comparison holds the ordinary story still. In the
  // active trials correspondence can affect another person's plans.
  if (!walk && !write) assert.equal(!!wall, give)
  assert.equal(work.material.at, give ? 90 * DAY : 2880)
  go('码头')
  go('码头', w.me.home)
  go('住处')
  to(DAY * 91)
  edit('keep', work.id)
  if (letter) {
    if (wall) edit('pair', letter.id, wall.id)
    edit('pair', letter.id, seat.id, wall?.id)
  } else edit('keep', seat.id)
  to(365 * DAY)
  const copy = await s.reload()
  assert.ok(copy.pages().some((page) => page.back?.id === seat.id))
  const clean = structuredClone(r)
  delete clean.folds
  const same = await ledger.restore(
    ledger.parseRecord(ledger.pack(clean, w, when(w.min)), when(w.min)),
    when(w.min),
  )
  assert.deepEqual(same, w)
  console.log('Private pages', { walk, write, give, recent, wall: !!wall, pages: r.folds.leaves.length })
}

async function earlier(dir) {
  const load = (name) => import(pathToFileURL(resolve(dir, 'next', name + '.js')))
  const before = await load('vault')
  const move = await load('world')
  const r = before.startRecord(origin(), epoch, 19)
  const old = sendFlour(trip(r, before.baseWorld(r), before, move.advance))
  const raw = old.save(),
    time = when(old.w.min)
  const { record, world } = await ledger.continueRecord(raw, time)
  assert.deepEqual(old.w, world)
  const current = trip(record, world)
  const letter = current.pool().find((p) => p.kind === 'letter' && p.text.includes('你带来的一小罐面粉'))
  current.edit('keep', letter.id)
  const boundary = record.chapters.at(-1),
    leaf = record.folds.leaves[0]
  assert.equal(boundary.min, leaf.min)
  assert.equal(boundary.count, leaf.count)
  await current.reload()
  backAtTable(current)
  current.edit('pair', letter.id, current.pool().find((p) => p.kind === 'table').id)
  await current.reload()
  assert.equal(old.save(), raw)
  console.log('Private pages continued', before.RULES, record.log.length)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const give of [true, false]) {
    for (const [walk, write] of [
      [0, false],
      [1, false],
      [0, true],
      [1, true],
      [2, false],
    ])
      await ages(walk, write, give)
  }
  for (const dir of process.argv.slice(2)) await earlier(dir)
}

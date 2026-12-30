// node tools/checkpoint-glimpse.mjs [--full]
// Fictional control pairs. Let one spectator page through all eight lives,
// then compare the entire state to an unwatched world at four checkpoints.
import assert from 'node:assert/strict'
import { blank, shuffled } from '../next/origin.js'
import { DAY } from '../next/events.js'
import { catalogueOrder, catalogue, opening, ownScene } from '../next/glimpse.js'
import { programme } from '../next/cinema.js'
import { advance } from '../next/world.js'
import {
  baseWorld,
  markFrame,
  noteScreening,
  pack,
  parseRecord,
  restore,
  startRecord,
} from '../next/vault.js'

const full = process.argv.includes('--full')
const ids = Array.from({ length: 8 }, (_, i) => i)
const bins = () => ids.map(() => 0)
const independent = bins(),
  same = bins(),
  first = bins()
const trials = 32768
for (let seed = 1; seed <= trials; seed++) {
  const opportunities = shuffled(ids, seed)
  const order = catalogueOrder(seed, 8)
  assert.deepEqual(
    catalogueOrder(seed, 2),
    order.filter((x) => x < 2),
  )
  assert.deepEqual(
    order.toSorted((a, b) => a - b),
    ids,
  )
  independent[opportunities[order[0]]]++
  // Negative control: reusing the same permutation overrepresents some openings.
  same[opportunities[opportunities[0]]]++
  first[order[0]]++
}
assert.ok(Math.max(...same) > 7000)
for (const bin of [...independent, ...first]) assert.ok(bin > 3700 && bin < 4500)
console.log(JSON.stringify({ trials, first, independent, same }))

const epoch = Date.UTC(2026, 11, 30)
const stats = { pairs: 0, selves: 0, asleep: 0, origins: 0, comparisons: 0, restored: 0, markers: 0 }
for (const count of [2, 8])
  for (const custom of [true, false])
    for (const startMinute of [120, 500]) {
      for (let seed = 1; seed <= (full ? 16 : 1); seed++) {
        const d = {
          ...blank(epoch),
          name: '晴岬',
          date: '2024-06-01',
          startMinute,
          interests: ['木工'],
          values: ['自由'],
          count,
          custom,
        }
        if (custom) for (const b of d.branches) b.opportunity = d.branches[0].opportunity
        const r = startRecord(d, epoch, seed)
        const a = baseWorld(r),
          b = baseWorld(r)
        const order = catalogueOrder(seed, count)
        const initial = Array(count)
        stats.pairs++
        for (const owner of order) {
          const list = catalogue(b, r)
          assert.equal(owner, list.next)
          const { shots } = opening(b, owner)
          const frame = shots[0]
          assert.ok(ownScene(frame, owner))
          assert.equal(frame.at, 0)
          assert.equal(frame.kind, 'opportunity')
          assert.equal(shots.length, b.people[owner].sleeping ? 2 : 1)
          initial[owner] = frame.id
          stats.selves++
          stats.asleep += Number(b.people[owner].sleeping)
          if (seed % 2 === 0 && owner === order[0]) {
            markFrame(r, owner, shots.at(-1).id, b)
            stats.markers++
          }
          assert.ok(noteScreening(r, owner))
          assert.ok(!noteScreening(r, owner))
        }
        assert.equal(catalogue(b, r).next, null)
        for (const day of [0, 3, 30, 90]) {
          advance(a, day * DAY - a.min)
          advance(b, day * DAY - b.min)
          for (const owner of order) {
            const { shots } = opening(b, owner)
            assert.ok(shots.length > 0 && shots.length <= 5)
            assert.equal(shots[0].id, initial[owner])
            stats.origins++
            if (!day) continue
            const marker = r.markers?.[owner]
            const p = programme(b, owner, marker)
            if (marker) assert.equal(p.bookmarked.id, marker)
            const source = p.works.find((t) => t.initial)
            if (source?.steps.length > 1)
              assert.ok(shots.every((s) => source.steps.some((x) => x.id === s.id)))
          }
          assert.deepEqual(r.log, [])
          assert.deepEqual(b.me.known, [])
          assert.deepEqual(b, a)
          stats.comparisons++
        }
        if (seed % 4 === 0 || !full) {
          const now = epoch + 60000 * a.min
          const saved = parseRecord(pack(r, b, now), now)
          assert.deepEqual(saved.glimpses, order)
          const opened = await restore(saved, now)
          assert.deepEqual(opened, a)
          assert.deepEqual(catalogue(opened, saved), catalogue(b, r))
          assert.deepEqual(saved.markers, r.markers)
          stats.restored++
        }
      }
    }
console.log(JSON.stringify(stats))

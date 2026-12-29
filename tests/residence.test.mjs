import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sampleCP, advance, tell, visit, give, askSecret } from '../src/sim.js'
import { newSave, parseSave, serialize } from '../src/storage.js'
import { interiors, homeStart, pathTo, pointNear } from '../src/layout.js'
import { roomTheme } from '../src/residence.js'
import { islandActions, runThing } from '../src/island.js'

test('home displays and dialogue are based on residents and their work', () => {
  const r = newSave(sampleCP(), { seed: 4201781, count: 100 }),
    w = r.lines[0]
  advance(w, 43200)
  assert(w.people.every((p) => p.corner?.key && p.corner.at <= w.min))
  assert(w.people.every((p) => p.corner.key <= w.seq))
  assert.equal(new Set(w.people.map((p) => p.corner.theme)).size, 8)
  const restored = parseSave(serialize(r))
  assert.deepEqual(restored.lines[0].people[0].corner, w.people[0].corner)
  const p = w.people[0]
  p.activity = '读书'
  const msg = tell(w, 0, '你家怎么布置的？')
  assert(msg.includes(roomTheme(p).name) && msg.includes(p.corner.title) && msg.includes(roomTheme(p).seat))
})
test('every private studio has a walkable display, floor and exit', () => {
  const w = newSave(sampleCP(), { seed: 42 }).lines[0]
  for (const side of [0, 1, 2])
    for (let theme = 0; theme < 8; theme++) {
      const p = w.people[0]
      p.corner = { theme, side, at: w.min, key: 3, title: '一件旧作' }
      const objects = interiors(w, 'secret', 0, true)
      assert(objects.find((o) => o.id === roomTheme(p).prop))
      assert(objects.find((o) => o.id === 'case'))
      assert(!objects.some((o) => o.id === 'passage'))
      for (const o of objects) {
        const to = pointNear(objects, false, homeStart, o, 0.56)
        assert(to && pathTo(objects, false, homeStart, to), roomTheme(p).name + ' ' + o.id)
      }
    }
  const mine = interiors(w, 'secret', 0, false)
  assert(mine.some((o) => o.id === 'passage'))
})
test('a camera alone cannot open a locked cabinet', () => {
  const w = newSave(sampleCP(), { seed: 4201781 }).lines[0]
  let outside = true
  const a = {
    w,
    host: 0,
    guest: true,
    zone: 'other',
    watch: true,
    note: () => {},
    act: (k) => islandActions[k](a),
    passage: () => (outside = false),
  }
  runThing(a, { id: 'shelf' })
  assert(outside)
  assert(visit(w, 0).yes)
  assert(!askSecret(w, 0))
  give(w, 0, 0)
  assert(askSecret(w, 0))
  a.watch = false
  runThing(a, { id: 'shelf' })
  assert(!outside)
  advance(w, 1440 - w.min)
  assert(!w.perm[0])
  assert(!askSecret(w, 0))
})

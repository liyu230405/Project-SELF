import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blank } from '../next/origin.js'
import { INTERESTS, practice } from '../next/life.js'
import { advance, gatheringHere } from '../next/world.js'
import { firstSteps, landingPlan, localCraft } from '../next/landing.js'
import { catalogue, opening } from '../next/glimpse.js'
import { itemTrail } from '../next/item-trail.js'
import { myTable } from '../next/bread.js'
import { baseWorld, intervene, noteScreening, restore, startRecord } from '../next/vault.js'

const now = Date.parse('2026-12-30T00:00:00Z')
function trip(interests = [], seed = 3, draft = {}) {
  const r = startRecord(
    { ...blank(now), name: '星露', date: '2024-06-01', count: 2, startMinute: 500, interests, ...draft },
    now,
    seed,
  )
  const w = baseWorld(r)
  function act(type, fields = {}) {
    const result = intervene(r, w, { type, ...fields })
    assert.ok(result.ok, result.message)
  }
  const plan = () => steps(w, r)
  return { r, w, act, plan }
}
function steps(w, r, passed = 0) {
  const offer = w.me.away ? null : { ...gatheringHere(w), key: 'here-' + w.me.place }
  return landingPlan(w.me, w.checkpoint, r, w.min, offer, { elapsed: passed, meal: myTable(w) })
}

test('岛上十二种爱好都能从真实地点做到一件小东西，昼夜皆可。任一顺序旁观都不会替我认识人', () => {
  for (const theme of INTERESTS)
    for (const before of [false, true])
      for (const startMinute of [120, 500, 1439]) {
        const { w, r, act, plan } = trip([theme], 3, { startMinute })
        const cp = structuredClone(w.checkpoint)
        const people = structuredClone(w.people)
        const target = catalogue(w, r).next
        const watch = () => {
          const film = plan().actions.find((a) => a.action === 'peekNext')
          assert.ok(film)
          assert.ok(opening(w, target)?.shots.length)
          assert.ok(noteScreening(r, target, w))
          assert.equal(plan().actions.find((a) => a.action === 'peekFirst').value, target)
        }
        if (before) watch()
        const spec = practice(theme)
        const { action, value } = plan().actions[0]
        if (w.me.place !== spec.place) {
          assert.equal(action, 'go')
          assert.equal(value, spec.place)
          act('travel', { place: value })
        }
        const pickup = plan().actions[0]
        assert.equal(pickup.action, 'collect')
        assert.equal(pickup.value, 'here-' + spec.place)
        assert.ok(pickup.text.includes(spec.material))
        assert.equal(localCraft(cp, spec.place), spec.small)
        act('collect')
        const { found, actions } = plan()
        assert.equal(found, w.me.bag[0])
        assert.equal(actions[0].action, 'make')
        assert.equal(actions[0].value, found.id)
        assert.equal(actions[0].text, '用' + found.name + '做' + spec.small)
        assert.equal(actions[0].note, undefined)
        assert.match(pickup.text, /此处每日一次/)
        assert.ok(!intervene(r, w, { type: 'collect' }).ok)
        act('make', { item: found.id })
        const made = plan().made
        assert.equal(made.source, found.id)
        assert.equal(made.name, spec.small)
        assert.equal(itemTrail(made).found.place, spec.place)
        assert.equal(itemTrail(found), null)
        assert.equal(plan().found, undefined)
        if (!before) watch()
        assert.deepEqual(w.people, people)
        assert.deepEqual(w.checkpoint, cp)
        assert.deepEqual(w.me.known, [])
        assert.ok(firstSteps(r.log))
        if (theme === '种植') assert.equal(plan().actions[0].value, '住处')
        else assert.equal(plan().actions[0].action, 'cross')
        assert.deepEqual(
          r.log.map(({ action: a }) => a.type),
          spec.place === '码头' ? ['collect', 'make'] : ['travel', 'collect', 'make'],
        )
      }
})

test('同一处取材的爱好不能串线。到了现场以面前的材料为准', () => {
  for (const a of INTERESTS)
    for (const b of INTERESTS) {
      const goal = practice(a)
      if (a === b || goal.place !== practice(b).place) continue
      const { w, r, act, plan } = trip([a, b])
      assert.equal(plan().actions[0].text, '去' + goal.place + '做' + goal.small)
      assert.equal(localCraft(w.checkpoint, goal.place), goal.small)
      act('travel', { place: goal.place })
      assert.equal(gatheringHere(w).theme, a)
      const changed = { theme: b, done: false, key: 'new exhibit' }
      const step = landingPlan(w.me, w.checkpoint, r, 0, changed)
      assert.equal(step.actions[0].value, changed.key)
      assert.ok(step.body.includes(practice(b).small))
      assert.equal(
        landingPlan(w.me, w.checkpoint, r, 0, { ...changed, done: true }).actions[0].action,
        'places',
      )
    }
})

test('刚下船可读署名卡。自己另拾缆绳后，先接着手上的事', () => {
  const { r, w, act, plan } = trip(['种植'], 9, { bread: 'save', startMinute: 1100 })
  const order = catalogue(w, r).next
  noteScreening(r, order, w)
  const destination = w.people[1 - order].island
  act('travel', { place: '码头', island: destination })
  const card = plan().actions[0]
  assert.equal(card.action, 'seek')
  assert.equal(card.value, '')
  assert.ok(!plan().body.includes(w.people[order].island))
  act('collect')
  assert.equal(plan().actions[0].action, 'make')
  assert.equal(plan().found.theme, '航海')
  assert.deepEqual(w.me.known, [])
  act('seek')
  assert.deepEqual(w.me.known, [1 - order])
  assert.ok(!firstSteps(r.log))
})

test('育苗盆收好再回来，能从包里的原件接到窗边，没摆之前不会自己长', async () => {
  const { r, w, act, plan } = trip(['种植'], 167, { startMinute: 1320 })
  noteScreening(r, catalogue(w, r).next, w)
  act('travel', { place: '菜园' })
  act('collect')
  act('make', { item: plan().found.id })
  const pot = plan().made
  const later = await restore(r, now + 480 * 60000)
  assert.deepEqual(pot, later.me.bag[0])
  assert.ok(!later.me.sill)
  assert.equal(steps(later, r, 480).actions[0].value, '住处')
  advance(w, 480)
  act('travel', { place: '住处' })
  assert.equal(plan().actions[0].action, 'tryPot')
  assert.equal(plan().actions[0].value, pot.id + ':1')
  act('placePot', { item: pot.id, side: 1 })
  assert.ok(w.me.sill)
  assert.ok(!firstSteps(r.log))
  assert.equal(plan().actions[0].action, 'window')
})

test('留到早饭的一角可以过夜。取出、变硬和下一顿均按岛上的钟提示', () => {
  const { w, act, plan } = trip([], 3, { bread: 'save', startMinute: 1019 })
  assert.equal(plan().actions[0].action, 'collect')
  advance(w, 1)
  assert.equal(plan().actions[0].value, '面包店')
  act('travel', { place: '面包店' })
  assert.equal(plan().actions[0].action, 'breadTable')
  act(
    'breadSupper',
    myTable(w).options.find((a) => a.choice === 'save'),
  )
  assert.match(plan().body, /早饭/)
  act('travel', { place: '码头', island: w.islands[1] })
  assert.equal(plan().actions[0].action, 'seek')
  advance(w, 420)
  assert.doesNotMatch(plan().body, /明早/)
  assert.equal(plan().actions[0].action, 'seek')
  advance(w, 240)
  assert.match(plan().actions[0].text, /中午前/)
  advance(w, 479)
  assert.equal(plan().actions[0].action, 'breadTable')
  advance(w, 1)
  assert.equal(plan().actions[0].action, 'seek')
  act('travel', { place: '面包店' })
  assert.match(plan().body, /硬/)
  assert.equal(w.checkpoint.table.known, 'save')
})

test('带着小盆在码头看早饭时，临近中午先问纸包，午后仍能读卡，盆照常在手上', () => {
  const { w, act, plan } = trip(['种植'], 167, { bread: 'save', startMinute: 1320 })
  act('travel', { place: '面包店' })
  act(
    'breadSupper',
    myTable(w).options.find((a) => a.choice === 'save'),
  )
  act('travel', { place: '菜园' })
  act('collect')
  act('make', { item: plan().found.id })
  const id = plan().made.id
  advance(w, 839)
  act('travel', { place: '码头', island: w.islands[1] })
  assert.equal(plan().actions[0].action, 'breadTable')
  assert.equal(plan().made.id, id)
  advance(w, 1)
  assert.equal(plan().actions[0].action, 'seek')
  assert.equal(plan().made.id, id)
  assert.deepEqual(w.me.known, [])
})

test('不填兴趣可以拾缆绳，走开就不再拾。手上有东西关注背包，署名卡必须亲自去读', () => {
  const { w, r, act, plan } = trip([], 3, { bread: 'save' })
  assert.doesNotMatch(plan().body, /明早/)
  assert.equal(plan().actions[0].action, 'collect')
  act('stepAway', { x: 0, z: 0 })
  assert.equal(plan().actions[0].action, 'go')
  act('travel', { place: '工坊' })
  assert.match(plan().actions[0].text, /松木/)
  act('collect')
  act('make', { item: plan().found.id })
  noteScreening(r, 0, w)
  act('travel', { island: w.islands[1], place: '码头' })
  assert.ok(firstSteps(r.log))
  assert.equal(plan().actions[0].action, 'seek')
  assert.deepEqual(w.me.known, [])
  act('seek')
  assert.equal(plan().actions[0].action, 'contacts')
  assert.ok(!firstSteps(r.log))
  assert.deepEqual(w.me.known, [0])
})

test('第一次坐下以前和以后都能找到另一个我。手记和旁观从来是两件事', () => {
  const { w, r, act, plan } = trip()
  act('collect')
  act('make', { item: plan().found.id })
  act('travel', { place: '住处' })
  act('sitDown', { work: w.me.breakWork.source })
  assert.ok(firstSteps(r.log))
  assert.equal(plan().actions[0].action, 'peekNext')
  assert.deepEqual(r.glimpses ?? [], [])
  assert.deepEqual(w.me.known, [])
  assert.equal(w.me.breaks[0].where, 'window')
})

test('先旁观再动手，离开八小时后认得同一件物品和最早看过的人，包括编号零', async () => {
  const { w, r, plan, act } = trip(['天文', '摄影'])
  noteScreening(r, 0, w)
  act('travel', { place: '灯塔' })
  act('collect')
  const raw = plan().found
  const initial = await restore(r, now)
  assert.equal(steps(initial, r).found.id, raw.id)
  act('make', { item: raw.id })
  const log = structuredClone(r.log)
  const later = await restore(r, now + 480 * 60000)
  assert.equal(later.min, 480)
  const snapshot = structuredClone(later)
  const view = steps(later, r, 480)
  assert.match(view.body, /8 小时/)
  assert.equal(view.made.id, plan().made.id)
  assert.deepEqual(itemTrail(view.made), itemTrail(plan().made))
  assert.equal(view.actions[0].action, 'firstWork')
  assert.equal(view.actions[0].value, 0)
  noteScreening(r, 1, w)
  assert.equal(steps(later, r, 480).actions[0].action, 'chooseWork')
  assert.deepEqual(later, snapshot)
  advance(w, 480)
  assert.deepEqual(later, w)
  assert.deepEqual(r.log, log)
})

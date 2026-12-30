import assert from 'node:assert/strict'
import test from 'node:test'
import { blank, seal } from '../next/origin.js'
import { createWorld, advance, act, visibleEvents } from '../next/world.js'
import { bookingStyle, bookingFit, trouble, visitGallery } from '../next/companions.js'
import { habitScore } from '../next/habits.js'
import { inspire } from '../next/life.js'
import { DAY } from '../next/events.js'

function voyage(answers = {}, seed = 1) {
  const draft = Object.assign(blank(), { name: '柚圆', date: '2023-01-03', startMinute: 600, answers })
  const { checkpoint, starts } = seal(draft, seed)
  return createWorld(checkpoint, starts, seed)
}

test('共用起点保留情境的例外，后来的经历按人分开，整体取向和共同过去不被改写', () => {
  const w = voyage({ unwind: 0, reading: 0, booking: 0, morning: 0 })
  const [p, q] = w.people
  assert.equal(p.traits.social, 50)
  assert.equal(p.traits.order, 50)
  assert.equal(habitScore(p, 'booking'), 83)
  assert.equal(habitScore(p, 'unwind'), 83)
  assert.equal(habitScore(p, 'reading'), 17)
  assert.deepEqual(p.habits, w.checkpoint.habits)
  assert.deepEqual(p.habits, q.habits)
  assert.notEqual(p.habits, q.habits)
  assert.notEqual(p.habits.unwind, w.checkpoint.habits.unwind)
  assert.notEqual(p.lessons, q.lessons)
  const before = structuredClone(w.checkpoint)
  advance(w, 30 * DAY)
  assert.deepEqual(w.checkpoint, before)
  assert.deepEqual(p.traits, q.traits)
  for (const person of w.people) {
    assert.ok(person.lessons.every((l) => l.owner === person.id))
    assert.ok(person.lessons.length <= 36)
  }
})

test('只互换两个具体回答，整体秩序相同，临时和提前的邀请得到不同考虑', () => {
  const early = voyage({ booking: 0, morning: 0 })
  const late = voyage({ booking: 4, morning: 4 })
  const a = early.people[0],
    b = late.people[0]
  assert.deepEqual(a.traits, b.traits)
  assert.equal(bookingStyle(early, 15), -1)
  assert.equal(bookingStyle(early, DAY), 1)
  assert.ok(bookingFit(a, -1) < bookingFit(b, -1))
  assert.ok(bookingFit(a, 1) > bookingFit(b, 1))
  const differences = []
  for (const at of [40, DAY + 40]) {
    let different = 0
    for (let seed = 0; seed < 32; seed++) {
      const result = [early, late].map((template) => {
        const w = structuredClone(template)
        w.seed = seed
        const p = w.people[0]
        assert.ok(act(w, { type: 'travel', island: p.island, place: '码头' }).ok)
        assert.ok(act(w, { type: 'seek' }).ok)
        const offer = act(w, { type: 'invite', target: 0, island: p.island, place: '码头', at })
        assert.ok(offer.ok)
        assert.equal(p.lessons.length, 0, '邀约无论答应与否都还没见面')
        if (offer.outcome === 'accepted') {
          const absent = structuredClone(w)
          act(absent, { type: 'travel', island: p.island, place: '海边' })
          advance(absent, at + 35)
          assert.ok(!absent.people[0].lessons.some((l) => l.id === 'booking'), '失约不应被记作提前约定的成败')
          advance(w, at)
          const learned = p.lessons.find((l) => l.id === 'booking')
          assert.ok(learned)
          assert.equal(learned.direction, bookingStyle(template, at))
          const event = w.events.find((e) => e.id === learned.eventId)
          assert.equal(event.verb, '如约相见')
          assert.ok(event.participants.includes(-1))
        }
        return offer.outcome
      })
      if (result[0] !== result[1]) different++
    }
    differences.push(different)
  }
  assert.ok(differences.every((n) => n > 0 && n < 32))
})

test('当面商量才可能一起处理困难。先关心还是先厘清、各想各的还是一起想，都是实在的选择', () => {
  const w = voyage({ poster: 0, setback: 1 })
  const [p, q] = w.people
  p.project.obstacle = '漆面裂开'
  assert.equal(trouble(w, p, p, q), null)
  q.location = p.location
  const outcomes = new Set()
  for (let seed = 0; seed < 200; seed++) {
    w.seed = seed
    const a = trouble(w, p, p, q)
    if (!a) {
      outcomes.add('没开口')
      continue
    }
    if (!a.accepted) {
      outcomes.add('拒绝')
      continue
    }
    const together = structuredClone(p)
    const listening = structuredClone(q)
    listening.habits.setback.base = 100
    together.habits.poster.base = 100
    const b = trouble(w, together, together, listening)
    if (!b?.accepted) continue
    assert.equal(b.mode, 1)
    assert.equal(b.style, 1)
    if (a.mode === -1) outcomes.add('不同的提问')
    if (a.style === -1) outcomes.add('不同的合作')
  }
  assert.deepEqual(outcomes, new Set(['没开口', '拒绝', '不同的提问', '不同的合作']))
  assert.equal(p.project.helper, null)
  assert.deepEqual(p.lessons, [])
})

test('两人决定一起看展需要确实同地并愿意同行，学习只来自当时看到的作品', () => {
  const w = voyage({}, 0)
  const [p, q, owner] = w.people
  const site = {
    island: owner.island,
    place: '工坊',
    sourceEvent: 1,
    maker: owner.id,
    title: '工坊小架',
    name: '木船',
    id: 'a',
    theme: '木工',
  }
  p.relationships[q.id] = { trust: 48 }
  q.relationships[p.id] = { trust: 39 }
  assert.equal(visitGallery(w, p, site, inspire), undefined)
  for (const actor of [p, q]) {
    actor.place = site.place
    actor.location = site.island
    actor.habits.show.base = 95
  }
  // Hold the setting constant, including the independent random choices.
  const alone = structuredClone(w)
  alone.people[1].habits.show.base = 1
  const away = structuredClone(w)
  away.people[1].location = away.people[1].island
  const refused = visitGallery(alone, alone.people[0], site, inspire)
  const absent = visitGallery(away, away.people[0], site, inspire)
  assert.deepEqual(absent.participants, [p.id])
  assert.deepEqual(refused.participants, [p.id])
  assert.deepEqual(alone.people[0].lessons, [])
  assert.deepEqual(alone.people[1].seenDisplays, [])
  const watched = visitGallery(w, p, site, inspire)
  assert.deepEqual(watched.participants, [p.id, q.id])
  assert.equal(visitGallery(w, q, site, inspire), undefined)
  for (const actor of [p, q]) {
    assert.deepEqual(actor.seenDisplays, ['a'])
    assert.equal(actor.inspiration.source, watched.id)
    assert.equal(actor.lessons[0].eventId, watched.id)
    assert.equal(actor.lessons[0].id, 'show')
  }
  assert.deepEqual(owner.lessons, [])
  assert.ok(!visibleEvents(w).some((e) => e.id === watched.id))
  assert.deepEqual(w.me.known, [])
})

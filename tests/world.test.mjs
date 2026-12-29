import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  sampleCP,
  checkpoint,
  give,
  visit,
  askSecret,
  advance,
  post,
  replyPost,
  tell,
  buy,
  lock,
} from '../src/sim.js'
import { newSave, serialize, parseSave } from '../src/storage.js'
import { makeObject, findPiece } from '../src/workshop.js'
import { interiors, portLayout, sideAt, waterEnd, pathTo, pointNear, homeStart } from '../src/layout.js'

test('saved scene, camera and gear survive a round trip', () => {
  const a = newSave(sampleCP(), { seed: 12 }),
    w = a.lines[0]
  w.step = { zone: 'tunnel', x: 0.1, z: -0.45, yaw: 0.56, pitch: 0.39, mode: 'trail', zoom: 1.385 }
  w.furniture = [{ id: 'lamp', x: 1.5, z: 0, rot: 2 }]
  w.bag.push('明信片')
  w.plans.push({ label: 'wait for the tide', done: false })
  w.papers.push({ title: 'tide is coming', body: '离开海湾', at: w.min })
  const b = parseSave(serialize(a))
  assert.deepEqual(b.lines[0], w)
  w.step.zone = 'other'
  assert.throws(() => parseSave(serialize(a)))
})
test('paper and inventory can never be embedded in the automatic news', () => {
  const a = newSave(checkpoint({ name: '海子', date: '2025-01-01', answers: ['今天拾到第十九枚硬币。'] }))
  const w = a.lines[0]
  w.papers.push({ at: w.min, title: '秘密笔记', body: '机密手记七六五' })
  w.bag.push('藏起的船票')
  tell(w, 0, '只有我们俩知道的花园')
  advance(w, 43200)
  const content = JSON.stringify([w.news, w.posts])
  for (const word of ['十九枚硬币', '秘密笔记', '七六五', '藏起的船票', '我们俩知道'])
    assert(!content.includes(word))
})
test('the clock, position and roster remain bounded after many long sessions', () => {
  const a = newSave(sampleCP(), { seed: 81, count: 100 }),
    w = a.lines[0]
  advance(w, 43200)
  advance(w, 43200)
  advance(w, 43200)
  for (const p of w.people) {
    assert(p.energy >= 0 && p.energy <= 100 && p.hunger <= 100)
    assert(p.works.length <= (p.i ? 2 : 18))
  }
  assert.equal(w.news.length, 20)
  assert.equal(parseSave(serialize(a)).lines[0].min, w.min)
})
test('an island publication opens the artifact with its correct author, process and title', () => {
  const r = newSave(sampleCP(), { seed: 2976 }),
    w = r.lines[0]
  advance(w, 4400)
  const live = w.posts.filter((y) => y.piece && findPiece(w, y.piece))
  assert(live.length > 0)
  for (const pub of live) {
    const thing = findPiece(w, pub.piece)
    assert.equal(thing.post, pub.id)
    assert(pub.text.includes(thing.title))
    assert.equal(thing.author, pub.author)
    assert(thing.steps.every((s) => s.at <= thing.at))
  }
  const selected = w.people[0].works[0]
  w.collected = [selected.key]
  w.library = [{ ...selected }]
  advance(w, 43200)
  assert.equal(parseSave(serialize(r)).lines[0].library[0].title, selected.title)
})
test('crafting consumes the actual ingredient, not a duplicate inventory count', () => {
  const w = newSave().lines[0]
  assert.equal(makeObject(w, 'skiff'), '掌心木船')
  assert(!w.bag.includes('黄铜铆钉'))
  assert.equal(makeObject(w, 'skiff'), false)
  assert(w.museum.some((x) => x.title === '掌心木船'))
})
test('locked world is sealed for all player writes, not for its residents', () => {
  const w = newSave().lines[0]
  visit(w, 0)
  lock(w)
  const original = JSON.stringify(w)
  assert.equal(makeObject(w, 'skiff'), false)
  assert.equal(buy(w, 0), false)
  assert.throws(() => post(w, -1, 'player'))
  assert.equal(replyPost(w, w.posts[0].id, 'new'), false)
  assert(!give(w, 0, 0))
  assert.equal(visit(w, 0).yes, false)
  assert(!askSecret(w, 0))
  assert.throws(() => tell(w, 0, 'Hi'))
  assert.equal(JSON.stringify(w), original)
  advance(w, 1440)
  assert.notEqual(JSON.stringify(w), original)
})
test('each dynamic residence can be entered and left on every furnishing variant', () => {
  const w = newSave().lines[0]
  for (const who of [0, 1, 3]) {
    for (let r = 0; r < 5; r++) {
      w.people[who].decor = Array.from({ length: r }, (_, k) => k)
      const objects = interiors(w, who ? 'neighbor' : 'other', who)
      for (const o of objects) {
        const target = pointNear(objects, false, homeStart, o, 0.56)
        assert(target && pathTo(objects, false, homeStart, target), o.id)
      }
    }
  }
})
test('a reached doorway always leads to a free route back to its own gangway', () => {
  const items = portLayout()
  for (const o of items) {
    const base = waterEnd[sideAt(o.x)],
      target = pointNear(items, true, base, o, 0.79)
    assert(target)
    assert.equal(sideAt(target[0]), sideAt(o.x), o.id)
    assert(pathTo(items, true, target, base))
  }
})

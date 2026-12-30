import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { sample } from '../next/origin.js'
import { baseWorld, startRecord } from '../next/vault.js'
import { watchState, selfLook } from '../next/scenes.js'
import { directShot } from '../next/poses.js'
import { breadMark, breadStill } from '../next/scenery-bread.js'
import { floorY } from '../next/scenery-island.js'
import { sites } from '../next/scenery-village.js'
import { makePerson, removePerson } from '../next/scenery-people.js'

const w = baseWorld(startRecord({ ...sample(), date: '2023-01-02', count: 2 }, 1798617600000, 0))
const stages = ['warm', 'save', 'toast', 'milk', 'other', 'late']
function frame(stage, actor = -1, place = '住处', soup = 'broth') {
  const dinner = stage === 'save' || stage === 'warm'
  const island = w.islands[dinner ? 0 : 1]
  const verb = dinner ? '吃晚饭' : stage === 'late' ? '收拾纸包' : '吃早饭'
  return {
    id: dinner ? 27 : 39,
    kind: 'activity',
    at: dinner ? 720 : 1440,
    actor,
    verb,
    place,
    island,
    detail: '一角面包，蓝绿绳，纸袋，复烤，厨余盒',
    shot: { people: [actor], place, island, activity: verb },
    bread: { source: 27, ordinal: 1, stage, soup },
  }
}

test('只拍一人做过的那个动作。本人和分身共用规则，换岛不带回昨晚的地点，旧片不从文字补菜', () => {
  const before = structuredClone(w)
  for (const stage of stages)
    for (const actor of stage === 'late' ? [-1] : [-1, 0]) {
      const event = frame(stage, actor, stage === 'milk' ? '海边' : '面包店')
      const state = watchState(w, event)
      const {
        direction,
        people: [lead],
      } = state
      const shot = directShot(state)
      assert.equal(shot.action, 'bread')
      assert.deepEqual(shot.bread, event.bread)
      assert.notEqual(shot.bread, event.bread)
      assert.equal(state.island, event.island)
      assert.equal(lead.place, event.place)
      assert.deepEqual(lead.look, selfLook(w, actor))
      assert.deepEqual(shot.cast, [{ ...lead, pose: 'bread' }])
      const old = { ...event }
      delete old.bread
      assert.equal(directShot(watchState(w, old)).action, stage === 'late' ? 'idle' : 'eat')
      for (const change of [
        { mode: 'play' },
        { people: [] },
        { people: [lead, { ...lead, id: 1 }] },
        { people: [{ ...lead, id: 1 }] },
        { people: [{ ...lead, place: '菜园' }] },
        { people: [{ ...lead, activity: '吃午饭' }] },
        { place: '电台' },
        { direction: { ...direction, kind: 'social' } },
        { direction: { ...direction, id: 26 } },
        { direction: { ...direction, activity: '吃午饭' } },
        { direction: { ...direction, verb: '吃午饭' } },
        ...[{ soup: 'unknown' }, { stage: 'packed' }, { stage: 'serve' }, { ordinal: 0 }, { source: 40 }].map(
          (v) => ({ bread: { ...state.bread, ...v } }),
        ),
      ])
        assert.equal(directShot({ ...state, ...change }).bread, undefined)
    }
  for (const event of [frame('late', 0), frame('toast', -1, '菜园'), frame('warm', 1, '码头')])
    assert.notEqual(directShot(watchState(w, event)).action, 'bread')
  assert.deepEqual(w, before)
})

const vector = () => new T.Vector3()
function setup(t, stage, place = '住处', soup) {
  const shot = directShot(watchState(w, frame(stage, -1, place, soup)))
  const material = new T.MeshLambertMaterial()
  const { root, animate } = makePerson(material, shot.cast[0].look, shot.action, shot)
  const [body, legs, decor, held] = root.children
  const [head, upperR, lowerR, upperL, lowerL] = body.children
  const [eyes, mouth] = head.children
  const live = new Set()
  root.traverse((obj) => {
    if (!obj.geometry) return
    live.add(obj.geometry)
    obj.geometry.addEventListener('dispose', () => live.delete(obj.geometry))
  })
  assert.ok(live.size <= 12)
  t.after(() => {
    removePerson(root)
    material.dispose()
    assert.equal(live.size, 0)
  })
  const tick = (at) => {
    animate(at)
    root.updateMatrixWorld(true)
  }
  tick(breadStill[stage])
  return { tick, body, legs, decor, held, head, eyes, mouth, arms: [upperR, lowerR, upperL, lowerL] }
}

test('双手在桌边够得到。右手始终握到交出这一角，减弱动态的瞬间可以重现，动作不会循环', (t) => {
  for (const stage of stages) {
    const { tick, held, legs, head, eyes, mouth, arms, body } = setup(t, stage)
    const at = breadStill[stage]
    const snapshot = () => [held, head, ...arms].flatMap((obj) => obj.matrixWorld.elements)
    const exposure = snapshot()
    assert.ok(held.visible && eyes.scale.y === 1)
    const foot = new T.Box3().setFromObject(legs).min.y
    assert.ok(Math.abs(foot) < 1e-6)
    const right = vector(),
      left = vector(),
      face = vector(),
      joint = vector()
    for (let i = 0; i <= 240; i++) {
      const time = i / 60
      tick(time)
      joint.set(0, 0.381, 0).applyMatrix4(body.matrixWorld)
      assert.ok(joint.distanceTo(new T.Vector3(0, 0.344, 0)) < 1e-6)
      face.set(0, 0, 0.026).applyMatrix4(head.matrixWorld)
      for (const link of arms) assert.ok(Math.abs(link.scale.y - 1) < 1e-6)
      right.set(0, -0.213, 0).applyMatrix4(arms[1].matrixWorld)
      left.set(0, -0.213, 0).applyMatrix4(arms[3].matrixWorld)
      assert.ok(right.distanceTo(left) > 0.15)
      for (const hand of [right, left]) {
        assert.ok(hand.y > 0.616)
        assert.ok(hand.distanceTo(face) > 0.408)
      }
      if (time <= at) {
        assert.ok(held.visible)
        const grip = held.worldToLocal(right.clone())
        assert.ok(grip.x < -0.128 && grip.x > -0.177 && Math.hypot(grip.y, grip.z) < 0.07)
      }
      if (time >= 3.5) assert.equal(held.visible, stage === 'save')
    }
    tick(60)
    assert.equal(held.visible, stage === 'save')
    tick(at)
    assert.deepEqual(snapshot(), exposure)
    if (stage === 'milk' || stage === 'toast' || stage === 'warm') {
      if (stage === 'warm') tick(2.2)
      assert.ok(mouth.getWorldPosition(vector()).distanceTo(held.position) < 1e-6)
    }
  }
})

// Props share one draw call. Check their actual surfaces in that geometry
// rather than querying the viewer's inventory or a second set of flags.
function bounds(mesh, hex) {
  const { position, color } = mesh.geometry.attributes
  const rgb = new T.Color(hex).toArray().map((v) => Math.round(v * 255))
  const box = new T.Box3(),
    v = vector()
  for (let i = 0; i < position.count; i++) {
    const k = i * 3,
      a = color.array
    if (a[k] === rgb[0] && a[k + 1] === rgb[1] && a[k + 2] === rgb[2])
      box.expandByPoint(v.fromBufferAttribute(position, i))
  }
  return box
}

test('空盘旁只一包或一角。手能蘸到两种汤。早餐、改吃别的与错过早饭互不借用食物', (t) => {
  for (const stage of stages)
    for (const soup of ['broth', 'potato']) {
      const { tick, decor, held } = setup(t, stage, stage === 'toast' ? '面包店' : '住处', soup)
      const box = new T.Box3().setFromObject(held, true)
      const bag = bounds(decor, 0xe5cca1),
        bin = bounds(decor, 0x61845b)
      const dish = bounds(decor, soup === 'broth' ? 0xd78a33 : 0xffe191)
      assert.equal(!dish.isEmpty(), ['warm', 'save'].includes(stage))
      assert.equal(!bag.isEmpty(), stage === 'save')
      assert.equal(!bin.isEmpty(), stage === 'other' || stage === 'late')
      assert.equal(!bounds(decor, 0xfffae2).isEmpty(), stage === 'milk')
      assert.equal(!bounds(held, 0x208980).isEmpty(), stage === 'save')
      assert.equal(!bounds(held, 0x9c502c).isEmpty(), stage === 'toast')
      if (stage === 'save') {
        assert.ok(box.max.y > bag.max.y && box.min.y < bag.max.y)
        tick(3)
        assert.ok(bag.containsBox(box.setFromObject(held, true)))
      }
      if (stage === 'warm') {
        assert.ok(dish.intersectsBox(box) && box.min.y < dish.max.y)
        assert.ok(held.position.x > dish.min.x && held.position.z < dish.max.z)
      }
      if (!bin.isEmpty()) {
        assert.ok(box.min.y > bin.max.y)
        tick(1.53)
        assert.ok(bin.containsPoint(held.position) && !held.visible)
        if (stage === 'late') assert.ok(bounds(decor, 0x398b7d).isEmpty())
      }
    }
})

test('户外餐桌的椅脚和桌腿在同一块地上', () => {
  for (const site of sites.filter((s) => ['海边', '码头', '菜园'].includes(s.name))) {
    const [x, z, floor] = breadMark(site)
    assert.equal(floor, 0)
    for (const dx of [-0.64, 0.64])
      for (const dz of [-0.29, 0.77]) assert.equal(floorY(x + dx, z + dz), floorY(x, z))
  }
})

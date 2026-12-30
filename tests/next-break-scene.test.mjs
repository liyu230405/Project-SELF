import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { sample } from '../next/origin.js'
import { baseWorld, startRecord } from '../next/vault.js'
import { selfLook, watchState } from '../next/scenes.js'
import { directShot } from '../next/poses.js'
import { breakLayout } from '../next/scenery-break.js'
import { floorY } from '../next/scenery-island.js'
import { sites } from '../next/scenery-village.js'
import { makePerson, removePerson } from '../next/scenery-people.js'

const poses = ['window', 'helped', 'cost', 'water', 'table', 'wish']
const w = baseWorld(
  startRecord({ ...sample(), date: '2023-01-03', startMinute: 500, count: 3 }, 1798617600000, 0),
)

function frame(pose) {
  const actor = pose === 'table' || pose === 'window' ? -1 : 0
  const place = pose === 'table' || pose === 'wish' ? '面包店' : '住处'
  const island = actor === -1 ? w.me.home : w.islands[1]
  const verb = place === '住处' ? '独自歇一会儿' : '坐到长桌边'
  return {
    actor,
    island,
    place,
    verb,
    kind: pose === 'wish' ? 'activity' : 'rest',
    at: 0,
    breakPose: pose,
    shot: { people: [actor], place, island, activity: verb },
  }
}

test('窗边和长桌只拍当时那一个人。旧片、来信、同伴、错位地点与动作均不推断结果', () => {
  const before = structuredClone(w)
  for (const pose of poses) {
    const event = frame(pose)
    const state = watchState(w, event)
    const {
      direction,
      people: [lead],
    } = state
    const shot = directShot(state)
    assert.equal(shot.action, 'break')
    assert.equal(shot.breakPose, pose)
    assert.deepEqual(shot.cast, [{ ...lead, pose: 'break' }])
    assert.equal(lead.id, event.actor)
    assert.deepEqual(lead.look, selfLook(w, event.actor))
    const old = { ...event, detail: '坐到长桌边，歇了一会儿，喝了一杯水。' }
    delete old.breakPose
    assert.notEqual(directShot(watchState(w, old)).action, 'break')
    for (const change of [
      { mode: 'play' },
      { place: '图书馆' },
      { breakPose: 'talk' },
      { breakPose: event.actor === -1 ? 'water' : 'table' },
      { people: [] },
      { people: [lead, { ...lead, id: 1 }] },
      { people: [{ ...lead, id: 2 }] },
      { people: [{ ...lead, place: '图书馆' }] },
      { people: [{ ...lead, activity: '喝水' }] },
      { direction: { ...direction, activity: '寄出回信' } },
      { direction: { ...direction, kind: 'letter' } },
      { direction: { ...direction, verb: '收到回信' } },
    ]) {
      const fallback = directShot({ ...state, ...change })
      assert.notEqual(fallback.action, 'break')
      assert.equal(fallback.breakPose, undefined)
    }
  }
  assert.deepEqual(w, before)
})

function stage(pose) {
  const shot = directShot(watchState(w, frame(pose)))
  const material = new T.MeshLambertMaterial()
  const { root, animate } = makePerson(material, shot.cast[0].look, shot.action, shot)
  const [seated, decor] = root.children
  const [body, legs] = seated.children
  const [head, upperL, lowerL, upperR, lowerR, , cup] = body.children
  const [eyes, mouth] = head.children
  const tick = (t) => {
    animate(t)
    root.updateMatrixWorld(true)
  }
  const dispose = () => {
    removePerson(root)
    material.dispose()
  }
  return {
    root,
    seated,
    decor,
    body,
    legs,
    head,
    eyes,
    mouth,
    cup,
    arms: [upperL, lowerL, upperR, lowerR],
    tick,
    dispose,
  }
}
const vector = () => new T.Vector3()
test('就座时脚底和髋部位置不漂移，双臂够长，杯沿跟随嘴唇，切走一并释放', () => {
  for (const pose of poses) {
    const { root, seated, legs, body, arms, cup, mouth, tick, dispose } = stage(pose)
    const [x, z, yaw] = breakLayout(pose).seat
    const atHip = vector().set(x, 0.344, z)
    const left = vector(),
      right = vector(),
      pivot = vector(),
      lip = vector(),
      rim = vector()
    const live = new Set()
    root.traverse((obj) => {
      if (!obj.isMesh) return
      live.add(obj.geometry)
      obj.geometry.addEventListener('dispose', () => live.delete(obj.geometry))
    })
    assert.ok(live.size <= 11)
    assert.equal(Boolean(cup), pose === 'water')
    for (let i = 0; i <= 150; i++) {
      const t = i / 30
      tick(t)
      assert.equal(seated.rotation.y, yaw)
      pivot.set(0, 0.381, 0).applyMatrix4(body.matrixWorld)
      assert.ok(pivot.distanceTo(atHip) < 1e-6)
      assert.ok(Math.abs(new T.Box3().setFromObject(legs).min.y) < 1e-6)
      for (const link of arms) assert.ok(Math.abs(link.scale.y - 1) < 1e-6)
      left.set(0, -0.213, 0).applyMatrix4(arms[1].matrixWorld)
      right.set(0, -0.213, 0).applyMatrix4(arms[3].matrixWorld)
      assert.ok(left.distanceTo(right) >= 0.148)
      if (pose === 'wish' || pose === 'table') {
        for (const wrist of [left, right]) assert.ok(Math.abs(wrist.y - (0.535 + 0.074)) < 0.009)
      }
      if (cup) {
        lip.setFromMatrixPosition(mouth.matrixWorld)
        rim.setFromMatrixPosition(cup.matrixWorld)
        if (t >= 1 && t <= 2.58) assert.ok(lip.distanceTo(rim) < 1e-6)
        if (t === 0 || t >= 3.5) assert.ok(lip.y - rim.y > 0.2)
      }
    }
    dispose()
    assert.equal(live.size, 0)
  }
})

test('同一张椅子上，本人平坐、放松后仰、心烦低头、喝水举杯不会混用', () => {
  for (const pose of ['window', 'helped', 'cost', 'water']) {
    const { decor, body, head, eyes, cup, tick, dispose } = stage(pose)
    const footprint = new T.Box3().setFromObject(decor)
    const home = sites.find((s) => s.name === '住处')
    assert.ok(footprint.max.x <= home.w / 2 && footprint.min.x >= -home.w / 2)
    assert.ok(footprint.max.z <= home.d / 2 && footprint.min.z >= -home.d / 2)
    tick(1.85)
    const y = head.getWorldDirection(vector()).y
    if (pose === 'helped') assert.ok(body.rotation.x < -0.1 && y > 0.25 && eyes.scale.y < 0.2)
    if (pose === 'cost') assert.ok(body.rotation.x > 0.25 && y < -0.4 && eyes.scale.y > 0.5)
    if (pose === 'window')
      assert.ok(Math.abs(body.rotation.x) < 0.1 && Math.abs(y) < 0.15 && eyes.scale.y === 1)
    if (pose === 'water') assert.ok(cup.rotation.x < -0.3)
    dispose()
  }
})

test('面包店门外的桌椅落在同一块平地，想遇到人时才转向真实的门', () => {
  const bakery = sites.find((s) => s.name === '面包店')
  const front = bakery.z + (bakery.d - 0.77) / 2
  for (const pose of ['table', 'wish']) {
    const { decor, head, tick, dispose } = stage(pose)
    const layout = breakLayout(pose)
    const x = bakery.door[0] + layout.dx,
      z = bakery.door[1] + layout.dz
    const bounds = new T.Box3().setFromObject(decor)
    assert.ok(z + bounds.min.z > front + 0.665)
    for (const a of [bounds.min.x, bounds.max.x])
      for (const b of [bounds.min.z, bounds.max.z]) assert.equal(floorY(x + a, z + b), floorY(x, z))
    const door = new T.Vector3(bakery.x - 0.92 - x, 1.14, front + 0.18 - z)
    function away(t) {
      tick(t)
      return head.getWorldDirection(vector()).angleTo(door.clone().sub(head.getWorldPosition(vector())))
    }
    assert.ok(away(0) > 1)
    if (pose === 'wish') assert.ok(away(1.85) < 0.18)
    else assert.ok(away(1.85) > 1)
    assert.ok(away(4.2) > 1)
    dispose()
  }
})

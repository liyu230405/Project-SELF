import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { sample } from '../next/origin.js'
import { baseWorld, startRecord } from '../next/vault.js'
import { selfLook, watchState } from '../next/scenes.js'
import { directShot, poseFor } from '../next/poses.js'
import { makePerson, removePerson } from '../next/scenery-people.js'
import { meetingCenter, meetingLayout, meetingMark, meetingStill } from '../next/scenery-meet.js'
import { sites } from '../next/scenery-village.js'
import { floorY } from '../next/scenery-island.js'
import { nearbyDoor, walkMap } from '../next/scenery-walk.js'

const w = baseWorld(startRecord({ ...sample(), date: '2024-02-28', name: '挥手道别' }, 1798617600000, 5))
const takes = {
  nod: [0, 'meeting', '如约相见'],
  offer: [0, 'item', '递出一份回礼'],
  take: [-1, 'item', '收下回礼'],
  decline: [-1, 'item', '谢过心意'],
  bye: [-1, 'meeting', '挥手道别'],
}
function frame(meetingPose) {
  const [actor, kind, verb] = takes[meetingPose]
  const target = actor === -1 ? 0 : -1
  const place = '工坊'
  const island = w.islands[1]
  return {
    id: meetingPose === 'nod' ? 1 : 2,
    appointment: 1,
    at: 0,
    meetingPose,
    kind,
    verb,
    actor,
    target,
    participants: [actor, target],
    island,
    place,
    ...(kind === 'item' && { item: 20 }),
    shot: { people: [actor, target], activity: verb, place, island },
  }
}

test('只拍记录在场的两个人。邀约、寄件、离开、旧动作与同名文字不补演点头、交接或道别', () => {
  const prior = structuredClone(w)
  for (const gesture of Object.keys(takes)) {
    const event = frame(gesture)
    const state = watchState(w, event)
    const { people, direction } = state
    const [actor, peer] = people
    const shot = directShot(state)
    assert.equal(shot.action, 'meet')
    assert.equal(shot.meetingPose, gesture)
    assert.deepEqual(
      shot.cast.map((p) => p.id),
      [event.actor, event.target],
    )
    for (const p of shot.cast) {
      assert.equal(p.pose, p.id === -1 ? 'myMeet' : 'meet')
      assert.deepEqual(p.look, selfLook(w, p.id))
    }
    for (const change of [
      { mode: 'play' },
      { meetingPose: null },
      { meetingPose: 'wave' },
      { meetingPose: 'constructor' },
      { direction: { ...direction, actor: peer.id } },
      { direction: { ...direction, kind: 'message' } },
      { direction: { ...direction, verb: '寄走回礼' } },
      { direction: { ...direction, activity: '离开' } },
      { people: [] },
      { people: [actor] },
      { people: [actor, actor] },
      { people: [peer, actor] },
      { people: [actor, { ...peer, id: 8 }] },
      { people: [actor, { ...peer, place: '码头' }] },
      { people: [actor, { ...peer, activity: '没去' }] },
      { people: [...people, { ...peer, id: 1 }] },
      { place: '住处', people: people.map((p) => ({ ...p, place: '住处' })) },
      { place: '打招呼', people: people.map((p) => ({ ...p, place: '打招呼' })) },
    ]) {
      const fallback = directShot({ ...state, ...change })
      assert.equal(fallback.action, 'idle')
      assert.equal(fallback.meetingPose, undefined)
      assert.ok(fallback.cast.every((p) => p.pose === 'idle'))
    }
  }
  for (const text of ['见面中', '如约相见', '和打招呼见面', '和摆出一张小纸条见面', '和挥手道别见面'])
    assert.equal(poseFor(text, '工坊'), 'idle')
  const left = frame('nod')
  delete left.meetingPose
  left.verb = left.shot.activity = '这一面结束了'
  assert.equal(directShot(watchState(w, left)).action, 'idle')
  const legacy = frame('nod')
  delete legacy.meetingPose
  legacy.shot.activity = '和挥手道别见面'
  assert.equal(directShot(watchState(w, legacy)).action, 'talk')
  const letter = frame('offer')
  letter.kind = 'message'
  letter.verb = letter.shot.activity = '寄出一封信'
  letter.shot.people = [letter.actor]
  letter.detail = '如约相见，递出一份回礼。'
  assert.equal(directShot(watchState(w, letter)).action, 'idle')
  assert.deepEqual(w, prior)
})

function pair(gesture) {
  const state = watchState(w, frame(gesture))
  const shot = directShot(state)
  const material = new T.MeshLambertMaterial()
  const live = new Set()
  const people = [0, -1].map((id) => {
    const p = shot.cast.find((p) => p.id === id)
    const { root, animate } = makePerson(material, p.look, p.pose, shot)
    const [x, z, yaw] = meetingMark([0, 0], 0, id === -1)
    root.position.set(x, 0, z)
    root.rotation.y = yaw
    const [body, parcel] = root.children
    const [head, , upperL, lowerL, upperR, lowerR, legL, legR, palm] = body.children
    assert.equal(!!palm, id === -1 && gesture === 'bye')
    const [eyes, mouth] = head.children
    const hands = [new T.Vector3(), new T.Vector3()]
    const gaze = new T.Vector3()
    root.traverse((node) => {
      if (!node.isMesh) return
      live.add(node.geometry)
      node.geometry.addEventListener('dispose', () => live.delete(node.geometry))
    })
    function tick(t) {
      animate(t)
      root.updateMatrixWorld(true)
      assert.equal(root.position.x, x)
      for (const leg of [legL, legR]) assert.equal(leg.rotation.x, 0)
      for (const arm of [upperL, lowerL, upperR, lowerR]) assert.ok(Math.abs(arm.scale.y - 1) < 1e-6)
      for (const [i, wrist] of [lowerL, lowerR].entries())
        hands[i].set(0, -0.213, 0).applyMatrix4(wrist.matrixWorld)
      assert.ok(hands[0].distanceTo(hands[1]) > 0.15)
      for (const h of hands) {
        if (h.y < 0.406 || h.y > 0.74) continue
        const coat = 0.214 - ((h.y - 0.406) * 0.05) / 0.392
        assert.ok(Math.hypot(h.x - x, h.z) > coat + 0.065)
      }
      if (palm) assert.ok(palm.getWorldPosition(new T.Vector3()).distanceTo(hands[1]) < 1e-6)
      head.getWorldDirection(gaze)
      assert.ok(gaze.x * x < 0)
      assert.equal(mouth.scale.y, 1)
    }
    return { root, tick, hands, eyes, gaze, parcel, palm }
  })
  function dispose() {
    for (const person of people) removePerson(person.root)
    material.dispose()
    assert.equal(live.size, 0)
  }
  const tick = (t) => people.forEach((p) => p.tick(t))
  return { other: people[0], me: people[1], tick, dispose }
}

test('只在对方点头时低头致意。本人双手垂下，只有主动道别才举手，动作不会循环重演', () => {
  for (const gesture of ['nod', 'bye']) {
    const { other, me, tick, dispose } = pair(gesture)
    assert.ok(!other.parcel && !me.parcel)
    const down = (p) => p.hands.every((h) => h.y < 0.36)
    for (let i = 0; i <= 300; i++) {
      tick(i / 60)
      assert.ok(down(other))
      assert.ok(Math.abs(me.gaze.y) < 0.1)
      if (gesture === 'nod' || i >= 180) assert.ok(down(me) && !me.palm?.visible)
      if (gesture === 'bye' || i >= 100) assert.ok(Math.abs(other.gaze.y) < 0.1)
    }
    tick(meetingStill[gesture])
    if (gesture === 'nod') {
      assert.ok(other.gaze.y < -0.24 && other.eyes.scale.y < 0.15)
      assert.ok(me.eyes.scale.y === 1 && down(me))
    } else {
      assert.ok(me.hands[1].y > 0.9 && me.hands[0].y < 0.36)
      assert.ok(me.hands[1].x > 0 && me.hands[1].x < 0.32)
      assert.ok(me.palm.visible)
      tick(0.92)
      const turn = me.palm.rotation.z
      tick(1.26)
      assert.ok(turn - me.palm.rotation.z > 0.6)
    }
    dispose()
  }
})

test('递出、收下与谢过只有一个纸包。接稳前不松手，谢过时本人始终没有碰到', () => {
  for (const gesture of ['offer', 'take', 'decline']) {
    const { other, me, tick, dispose } = pair(gesture)
    const items = [other.parcel, me.parcel].filter(Boolean)
    assert.equal(items.length, 1)
    const item = items[0]
    const shell = new T.Box3()
    // The bow is above the folded paper. Check contact against the
    // actual bottom and lower corners rather than the knot on top.
    const center = new T.Vector3()
    const touching = (p) => p.hands.every((h) => h.y < center.y && shell.distanceToPoint(h) < 0.074)
    const clear = (p) => p.hands.every((h) => shell.distanceToPoint(h) > 0.115)
    for (let i = 0; i <= 240; i++) {
      const t = i / 60
      tick(t)
      shell.setFromObject(item).getCenter(center)
      if (gesture !== 'take' || t <= 1) assert.ok(touching(other))
      if (gesture === 'take' && t >= 0.9) assert.ok(touching(me))
      if (gesture !== 'take' || t < 0.18) assert.ok(clear(me))
      if (gesture === 'take' && t >= 1.65) assert.ok(clear(other))
      if (gesture === 'offer') assert.ok(me.hands.every((h) => h.y < 0.36))
    }
    tick(meetingStill[gesture])
    const { x } = item.getWorldPosition(new T.Vector3())
    if (gesture === 'offer') assert.ok(Math.abs(x) < 1e-6)
    if (gesture === 'take') assert.ok(x > 0.14)
    if (gesture === 'decline') assert.ok(x < -0.14 && me.hands[1].y > 0.68)
    dispose()
  }
})

test('约见镜头保持两人同高、同深度、在公共地点的入口范围，行动者变化也不换边', () => {
  const map = walkMap(sites.filter((s) => s.w).map((s) => [s.x, s.z, s.w / 2 + 0.155, s.d / 2 + 0.155]))
  for (const site of sites.filter((s) => s.name !== '住处')) {
    const yaw = meetingLayout.angles[site.name]
    const center = meetingCenter(site)
    const positioned = [false, true].map((mine) => {
      const [x, z] = meetingMark(center, yaw, mine)
      assert.equal(nearbyDoor(x, z), site.name)
      assert.ok(map.clear(x, z))
      const dx = x - center[0],
        dz = z - center[1]
      assert.equal(dx * Math.cos(yaw) - dz * Math.sin(yaw) > 0, mine)
      assert.ok(Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw)) < 1e-6)
      return floorY(x, z)
    })
    assert.equal(positioned[0], positioned[1])
  }
})

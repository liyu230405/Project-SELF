import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { directShot } from '../next/poses.js'
import { makePerson, removePerson } from '../next/scenery-people.js'
import { meetingLayout, meetingMark, meetingStill } from '../next/scenery-meet.js'

const gestures = ['ask', 'quote', 'tell', 'pass', 'quiet']
const vector = () => new T.Vector3()
const camera = new T.Vector3(0, Math.sin(meetingLayout.elevation), Math.cos(meetingLayout.elevation))

test('只有完整的当面谈话才能拿出摘句和开口，缺少动作的记录不从题名补演', () => {
  const names = ['提起那件作品', '念出摘句', '讲起这件作品', '婉拒这个话题', '没有接话']
  for (const [i, meetingPose] of gestures.entries()) {
    const actor = i < 2 ? -1 : 7
    const other = actor === -1 ? 7 : -1
    const place = '图书馆'
    const verb = names[i]
    const direction = { kind: 'conversation', actor, verb, activity: verb }
    const people = [actor, other].map((id) => ({ id, place, activity: verb }))
    const frame = { mode: 'watch', place, people, direction, meetingPose }
    assert.equal(directShot(frame).meetingPose, meetingPose)
    for (const wrong of [
      { mode: 'play' },
      { people: [people[0]] },
      { people: people.slice().reverse() },
      { direction: { ...direction, kind: 'message' } },
      { direction: { ...direction, verb: '收下回礼' } },
      { people: [people[0], { ...people[1], place: '码头' }] },
      { meetingPose: null, direction: { ...direction, activity: '写信' } },
    ]) {
      const shot = directShot({ ...frame, ...wrong })
      assert.equal(shot.action, 'idle')
      assert.ok(shot.cast.every((p) => p.pose === 'idle'))
      assert.equal(shot.meetingPose, undefined)
    }
  }
})

// Exercise the actual meshes on both marks. The camera is at the positive
// end of Z. Neither a landmark nor someone's current inventory enters here.
function performers(t, gesture) {
  const material = new T.MeshLambertMaterial()
  const geometries = new Set()
  const pair = [false, true].map((mine) => {
    const pose = mine ? 'myMeet' : 'meet'
    const { root, animate } = makePerson(material, { style: 4 }, pose, {
      action: 'meet',
      meetingPose: gesture,
    })
    const [x, z, yaw] = meetingMark([0, 0], 0, mine)
    root.position.set(x, 0, z)
    root.rotation.y = yaw
    const [body] = root.children
    // The only loose prop in a conversation is my clipping. There is
    // never a second person holding it, or a parcel from a previous shot.
    assert.equal(root.children.length, 1)
    const [head, , upperL, lowerL, upperR, lowerR, legL, legR, held] = body.children
    const [eyes, mouth, lips] = head.children
    const palm = gesture === 'quote' ? null : held
    const hand = [vector(), vector()]
    const gaze = vector()
    root.traverse((node) => {
      if (!node.isMesh) return
      geometries.add(node.geometry)
      node.geometry.addEventListener('dispose', () => geometries.delete(node.geometry))
    })
    const facing = Math.sign(x)
    function tick(at) {
      animate(at)
      root.updateMatrixWorld(true)
      assert.equal(root.position.x, x)
      assert.equal(legL.rotation.x, 0)
      assert.equal(legR.rotation.x, 0)
      for (const bone of [upperL, lowerL, upperR, lowerR]) assert.ok(Math.abs(bone.scale.y - 1) < 1e-6)
      for (const [i, wrist] of [lowerL, lowerR].entries()) {
        const point = hand[i].set(0, -0.213, 0).applyMatrix4(wrist.matrixWorld)
        assert.ok(point.x * facing > 0.1)
        // Allow for the radius of a hand over the tapered coat.
        if (point.y >= 0.406 && point.y <= 0.74) {
          const coat = 0.214 - ((point.y - 0.406) * 0.05) / 0.392
          assert.ok(Math.hypot(point.x - x, point.z) > coat + 0.07)
        }
      }
      assert.ok(hand[0].distanceTo(hand[1]) > 0.15)
      if (palm?.visible) assert.ok(palm.getWorldPosition(vector()).distanceTo(hand[mine ? 1 : 0]) < 1e-6)
      head.getWorldDirection(gaze)
      assert.ok(gaze.x * facing < -0.57)
      assert.equal(mouth.visible, !lips?.visible)
    }
    return { root, head, held, eyes, mouth, lips, hand, gaze, tick }
  })
  const [author, me] = pair
  t.after(() => {
    for (const { root } of pair) removePerson(root)
    material.dispose()
    assert.equal(geometries.size, 0)
  })
  const tick = (at) => pair.forEach((p) => p.tick(at))
  return { pair, author, me, tick }
}

test('五种当面镜头不串台词。听的人不开口，沉默时两人不说话，话说完了不循环', (t) => {
  for (const gesture of gestures) {
    const { pair, me, author, tick } = performers(t, gesture)
    const mine = gesture === 'ask' || gesture === 'quote'
    const speaker = gesture === 'quiet' ? null : mine ? me : author
    const at = meetingStill[gesture]
    assert.ok(at > 0 && at < 3)
    const closed = (p) => {
      assert.ok(p.mouth.visible && !p.lips?.visible)
      assert.ok(p.hand.every((v) => v.y < 0.36))
      assert.ok(!p.held)
    }
    for (let frame = 0; frame <= 300; ++frame) {
      tick(frame / 60)
      for (const p of pair) {
        if (p !== speaker) closed(p)
        if (frame >= 192) {
          assert.ok(!p.lips?.visible)
          if (gesture !== 'quote') {
            assert.ok(!p.held?.visible)
            assert.ok(p.hand.every((v) => v.y < 0.36))
          }
        }
      }
    }
    // The reduced-motion exposure is reproducible after an ordinary cut.
    tick(at)
    for (const p of pair) {
      assert.equal(!!p.lips?.visible, p === speaker)
      assert.equal(p.eyes.scale.y, 1)
      if (p !== speaker) closed(p)
    }
    const before = pair.map((p) => [...p.head.matrixWorld.elements, ...p.hand.flatMap((h) => h.toArray())])
    tick(30)
    tick(at)
    assert.deepEqual(
      pair.map((p) => [...p.head.matrixWorld.elements, ...p.hand.flatMap((h) => h.toArray())]),
      before,
    )
  }
})

test('读摘句时我双手一直捏着纸边，画面能看见有字那面，纸张始终留在我这一侧', (t) => {
  const { me, author, tick } = performers(t, 'quote')
  const sheet = me.held
  const direction = vector()
  const sheetBox = new T.Box3()
  const viewer = vector()
  assert.ok(sheet && !author.held)
  for (let frame = 0; frame <= 210; ++frame) {
    tick(frame / 60)
    sheet.getWorldDirection(direction).negate()
    assert.ok(direction.dot(camera) > 0.2)
    viewer.subVectors(me.head.getWorldPosition(vector()), sheet.getWorldPosition(vector())).normalize()
    assert.ok(direction.dot(viewer) > 0.94)
    sheetBox.setFromObject(sheet, true)
    assert.ok(sheetBox.min.x > 0.04)
    for (const h of author.hand) assert.ok(sheetBox.distanceToPoint(h) > 0.38)
    for (const [i, h] of me.hand.entries()) {
      const local = sheet.worldToLocal(h.clone())
      assert.ok(Math.abs(local.x - (i ? 0.191 : -0.191)) < 0.05)
      assert.ok(Math.abs(local.y) < 0.11 && Math.abs(local.z) < 0.016)
    }
  }
  tick(meetingStill.quote)
  assert.ok(me.gaze.y < -0.31 && Math.abs(author.gaze.y) < 0.09)
  // The large head mustn't lean so far forward that my eyes pass the
  // page. The centre of the slip stays below and in front of my face.
  const eyes = me.eyes.localToWorld(vector().set(0, 0.002, 0.337))
  const page = sheet.getWorldPosition(vector())
  assert.ok(page.y < eyes.y && page.x < eyes.x)
  assert.ok(me.hand.every((h) => h.y > 0.58))
  tick(4)
  assert.ok(Math.abs(me.gaze.y) < 0.09 && me.hand.every((h) => h.y < 0.51))
})

test('问起作品时本人摊手，讲述时作者摊手，婉拒时只有作者立掌轻轻摇头', (t) => {
  const up = vector().set(0, 1, 0)
  for (const gesture of ['ask', 'tell', 'pass']) {
    const { me, author, tick } = performers(t, gesture)
    tick(meetingStill[gesture])
    const speaker = gesture === 'ask' ? me : author
    const palm = speaker.held
    assert.ok(palm?.visible)
    const fingers = up.clone().transformDirection(palm.matrixWorld)
    if (gesture === 'pass') {
      assert.ok(fingers.y > 0.9)
      tick(0.82)
      const first = author.gaze.z
      tick(1.22)
      assert.ok(author.gaze.z - first > 0.28)
    } else {
      assert.ok(fingers.y < 0.32 && Math.abs(fingers.x) > 0.84)
      if (gesture === 'ask') assert.ok(me.hand[1].y > 0.6 && me.hand[0].y < 0.36)
      else assert.ok(author.hand[0].y > 0.67 && author.hand[1].y > 0.5)
    }
  }
})

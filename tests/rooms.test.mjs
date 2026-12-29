import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group, Raycaster, Vector3 } from 'three'
import { enclose } from '../src/enclosure.js'
import { roomPose, roomBounds, interiorPoint, interiorPitch } from '../src/room-camera.js'
import { createWorld, sampleCP } from '../src/sim.js'
import { interiors, homeStart, publicSites, free, pointNear, size } from '../src/layout.js'
import { Stage } from '../src/stage.js'

globalThis.document = {
  createElement(tag) {
    assert.equal(tag, 'canvas')
    return {
      width: 1,
      height: 1,
      getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
    }
  },
}
const vec = (x, y, z) => new Vector3(x, y, z)
const rooms = ['home', 'neighbor', 'other', 'secret', 'tunnel', 'attic', ...Object.keys(publicSites)]
function walls(scene) {
  const g = new Group(),
    stage = {}
  enclose(g, scene, stage)
  g.updateMatrixWorld(true)
  const solids = []
  g.traverse((o) => {
    if (o.isMesh) solids.push(o)
  })
  const ray = new Raycaster()
  return {
    stage,
    hits: (p, dir) => {
      ray.set(p, dir.normalize())
      return ray.intersectObjects(solids, false)[0]
    },
  }
}
for (const zone of rooms)
  test('all six directions meet the enclosure in ' + zone, () => {
    const { stage, hits } = walls(zone)
    assert(stage.ceiling.visible)
    for (const look of [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ]) {
      const hit = hits(vec(0, 1.56, 0), vec(...look))
      assert(hit && hit.distance < 7)
      if (look[1] > 0) assert.equal(hit.object.parent, stage.ceiling)
    }
  })
test('no open seams when looking up, down, or diagonally from a corner', () => {
  for (const zone of ['home', 'attic', 'secret']) {
    const { hits } = walls(zone)
    for (const p of [vec(0, 1.56, 0), vec(5.93, 2.81, -3.72), vec(-5.89, 1.56, 4.04)]) {
      for (let i = 0; i < 256; i++) {
        const a = i * 2.399963,
          y = 1 - (2 * i + 1) / 256,
          k = Math.sqrt(1 - y * y)
        const v = vec(k * Math.cos(a), y, k * Math.sin(a))
        assert(hits(p, v), zone + ' open towards ' + v.toArray().join(','))
      }
    }
  }
})
const checkInterior = ([x, y, z]) => {
  assert(Number.isFinite(x + y + z))
  assert(Math.abs(x) < roomBounds.halfX && Math.abs(z) < roomBounds.halfZ)
  assert(y > roomBounds.bottom && y < roomBounds.top)
}
test('camera, including the computer close-up, stays inside at every side', () => {
  const w = createWorld(sampleCP(), { seed: 4201781 })
  for (const scene of rooms) {
    const objects = interiors(w, scene)
    const items = objects
      .filter((o) => !o.hanging)
      .map((o) => ({
        x: o.x,
        z: o.z,
        halfX: size(o)[0] / 2,
        halfZ: size(o)[1] / 2,
        h: o.id === 'shelf' ? 3.19 : 1.8,
      }))
    const starts = [homeStart, [-6.01, -4.09], [5.91, -4.09], [-6.14, 4.04], [6.07, 4.03]]
    for (const [x, z] of starts)
      for (const mode of ['orbit', 'trail', 'eyes'])
        for (let i = 0; i < 32; i++) {
          const yaw = (i * Math.PI) / 16,
            pitch = interiorPitch(mode, i / 8 - 2),
            zoom = [0.43, 1, 3.2][i % 3]
          const result = roomPose({
            target: [x, 0.06, z],
            yaw,
            pitch,
            zoom,
            mode,
            aspect: i % 2 ? 390 / 844 : 16 / 9,
            items,
          })
          checkInterior(result.eye)
          assert(result.fov > 0 && result.fov < 110)
          assert(result.look.every(Number.isFinite))
        }
    for (const obj of objects) checkInterior(interiorPoint(obj.x + 3, 1.7, obj.z - 3))
  }
})
test('the explicit floor plan has a predictable direction and fits the footprint', () => {
  for (const [aspect, yaw] of [
    [16 / 9, 0],
    [390 / 844, Math.PI / 2],
  ]) {
    const { eye, look } = roomPose({ target: [1, 0, 0], aspect, yaw, zoom: 1, mode: 'above' })
    assert(eye[1] > roomBounds.top)
    assert.equal(look[0], 0)
    assert.equal(look[2], 0)
  }
})
test('returning from a passage has an accessible landing next to its source', () => {
  const w = createWorld(sampleCP(), { seed: 111 }),
    list = interiors(w, 'home')
  for (const key of ['bed', 'shelf', 'attic']) {
    const obj = list.find((o) => o.id === key)
    const place = pointNear(list, false, homeStart, obj, 0.77)
    assert(place && free(list, false, ...place))
    assert(Math.hypot(place[0] - obj.x, place[1] - obj.z) < 3.5)
  }
})
test('a door outside the image cannot override the desk action in front', () => {
  const model = {
    me: { g: { position: vec(0, 0.06, 2.5) } },
    actors: [],
    layout: [
      { id: 'exit', key: 'exit', x: 0, z: 4.1, w: 1.98, d: 0.35 },
      { id: 'desk', key: 'desk', x: 0, z: -3, w: 3, d: 1.3 },
    ],
    renderer: true,
    open: false,
    mode: 'orbit',
    vw: 1280,
    vh: 720,
    getObject: () => ({ height: 1.5 }),
    screen: ([x, y, z]) => [640, 380, z > 0],
  }
  assert.equal(Stage.prototype.nearest.call(model).id, 'desk')
  model.screen = ([x, y, z]) => [640, 380, z < 0]
  assert.equal(Stage.prototype.nearest.call(model).id, 'exit')
  model.screen = () => [640, 380, true]
  assert.equal(Stage.prototype.nearest.call(model), null)
})

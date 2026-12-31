import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { sample } from '../next/origin.js'
import { baseWorld, startRecord } from '../next/vault.js'
import { watchState, selfLook } from '../next/scenes.js'
import { directShot } from '../next/poses.js'
import { makePerson, removePerson } from '../next/scenery-people.js'
import { benchStill, benchWindow } from '../next/scenery-shelf.js'

const w = baseWorld(startRecord({ ...sample(), date: '2024-06-01' }, 1798617600000, 113))
const verbs = {
  look: '从架上取下旧作',
  note: '对照旧作留了张纸',
  paper: '调整细节',
  cut: '调整细节',
  check: '完成作品',
  show: '向路过的人开放',
}
function frame(beat, kind = 'wood', piece = 2, mark = 0) {
  const home = beat === 'look' || beat === 'note'
  const place = home ? '住处' : kind === 'wood' ? '工坊' : '图书馆'
  const actor = 1,
    island = w.islands[actor + 1]
  const touch =
    beat === 'show' ? 0 : beat === 'note' || beat === 'paper' || (beat === 'check' && !mark) ? 1 : 2
  return {
    at: 900,
    id: 216,
    kind: home ? 'activity' : beat === 'show' ? 'public' : 'project',
    actor,
    verb: verbs[beat],
    place,
    island,
    detail: '手边的东西',
    shot: { place, island, people: [actor], activity: '桌旁' },
    bench: { kind, piece, beat, mark, touch },
  }
}

test('工作台只由当时的一双手重现。看展、送礼、今天的私物和旧片字幕不能补出动作', () => {
  const before = structuredClone(w)
  for (const beat of Object.keys(verbs)) {
    const event = frame(beat, 'wood', 2, beat === 'cut' ? 2 : 0)
    const state = watchState(w, event)
    const {
      direction,
      people: [lead],
    } = state
    const shot = directShot(state)
    assert.equal(shot.action, 'bench')
    assert.deepEqual(shot.bench, event.bench)
    assert.notEqual(shot.bench, event.bench)
    assert.notEqual(shot.bench, state.bench)
    assert.deepEqual(lead.look, selfLook(w, event.actor))
    assert.deepEqual(shot.cast, [{ ...lead, pose: 'bench' }])
    const legacy = { ...event, detail: '索引卡边上有两道短线。' }
    delete legacy.bench
    assert.notEqual(directShot(watchState(w, legacy)).action, 'bench')
    for (const change of [
      { mode: 'play' },
      { people: [] },
      { people: [lead, lead] },
      { people: [{ ...lead, id: -1 }] },
      { people: [{ ...lead, place: '电台' }] },
      { people: [{ ...lead, activity: '整理' }] },
      { people: [{ ...lead, place: '码头' }], place: '码头' },
      { direction: { ...direction, id: 0 } },
      { direction: { ...direction, verb: '做东西' } },
      { direction: { ...direction, kind: 'social' } },
      { direction: { ...direction, actor: 0 } },
      { bread: {} },
      { peerGift: 'accept' },
      { fairPage: {} },
      { meetingPose: 'give' },
      ...[{ piece: 4 }, { mark: 3 }, { touch: 3 }, { beat: 'draft' }, { kind: 'boat' }].map((b) => ({
        bench: { ...state.bench, ...b },
      })),
    ])
      assert.equal(directShot({ ...state, ...change }).bench, undefined)
  }
  assert.deepEqual(w, before)
})

function rig(event, verify) {
  const shot = directShot(watchState(w, event))
  assert.equal(shot.action, 'bench')
  const material = new T.MeshLambertMaterial()
  const { root, animate } = makePerson(material, shot.cast[0].look, shot.action, shot)
  const tick = (t) => {
    animate(t)
    root.updateMatrixWorld(true)
  }
  const live = new Set()
  const track = (o) => {
    live.add(o)
    o.addEventListener('dispose', () => live.delete(o))
  }
  let draws = 0
  root.traverse((o) => {
    if (!o.geometry) return
    draws++
    track(o.geometry)
    if (o.material.map) {
      track(o.material)
      track(o.material.map)
    }
  })
  try {
    assert.ok(draws <= 14)
    const meshes = root.children.filter((o) => o.geometry?.attributes.color)
    const { beat, touch } = shot.bench
    const [, item] = meshes
    const slip = touch === 1 ? meshes[2] : null
    const right = touch === 0 ? null : meshes.at(-2)
    assert.equal(meshes.length, touch === 0 ? 2 : slip ? 7 : 6)
    tick(benchStill[beat])
    verify({ tick, root, item, slip, right, meshes })
  } finally {
    removePerson(root)
    material.dispose()
    assert.equal(live.size, 0)
  }
}

const point = (part, x, y, z) => new T.Vector3(x, y, z).applyMatrix4(part.matrixWorld)
const markTip = (part) => {
  part.geometry.computeBoundingBox()
  return point(part, 0, part.geometry.boundingBox.min.y, 0.0028)
}

// Test the actual surfaces down the front of the original. A colour in
// a caption, a hidden mesh or a pencil path behind a board would not do.
function checkEdge(item, mark) {
  const ray = new T.Raycaster()
  const direction = new T.Vector3(0, 0, -1).applyQuaternion(item.quaternion)
  const lines = item.children
  assert.equal(lines.length, mark)
  for (const stroke of lines) {
    assert.equal(stroke.visible, true)
    assert.equal(stroke.scale.y, 1)
    stroke.geometry.computeBoundingBox()
    const box = stroke.geometry.boundingBox
    assert.ok(box.min.y < -0.062 && box.min.x < -0.006)
    for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
      const from = point(stroke, 0, box.min.y * fraction, 0.0028)
      ray.set(from.addScaledVector(direction, -0.1), direction)
      const hit = ray.intersectObject(item, false)[0]
      assert.ok(hit && hit.distance > 0.1 && hit.distance < 0.111)
    }
  }
  if (mark === 2) assert.ok(markTip(lines[0]).distanceTo(markTip(lines[1])) > 0.025)
}

test('铅笔尖沿实际接缝下行，抬笔后另画第二道。展台只保留原件上可见的线', () => {
  for (const kind of ['wood', 'cards']) {
    for (let piece = 0; piece < 4; piece++) {
      for (const mark of [0, 1, 2]) {
        rig(frame('show', kind, piece, mark), ({ item }) => checkEdge(item, mark))
        if (!mark) continue
        rig(frame('cut', kind, piece, mark), ({ tick, item, right, root }) => {
          checkEdge(item, mark)
          const exposure = () => root.children.flatMap((o) => o.matrixWorld.elements)
          const still = exposure()
          tick(0)
          assert.ok(item.children.every((line) => !line.visible))
          const times = mark === 2 ? [0.63, 0.86, 1.384, 1.553, 1.78] : [0.62, 0.925, 1.505, 1.78]
          for (const t of times) {
            tick(t)
            const visible = item.children.filter((line) => line.visible)
            assert.equal(visible.length, mark === 2 && t < 1 ? 1 : mark)
            assert.ok(right.position.distanceTo(markTip(visible.at(-1))) < 0.001)
          }
          tick(32)
          checkEdge(item, mark)
          assert.ok(right.position.distanceTo(markTip(item.children.at(-1))) > 0.05)
          tick(benchStill.cut)
          assert.deepEqual(exposure(), still)
        })
      }
    }
  }
})

test('画在纸上的痕迹不会出现在板上。翻起的是最上面一张，核对时不多带一支笔', () => {
  for (const kind of ['wood', 'cards']) {
    for (const beat of ['note', 'paper', 'check']) {
      const mark = beat === 'note' ? 1 : 0
      rig(frame(beat, kind, 2, mark), ({ tick, item, slip, right }) => {
        checkEdge(item, mark)
        assert.ok(slip)
        const [stroke] = slip.children
        stroke.geometry.computeBoundingBox()
        const end = () => point(stroke, stroke.geometry.boundingBox.max.x, 0, 0.002)
        if (beat === 'check') {
          assert.ok(end().distanceTo(right.position) > 0.025)
          assert.equal(stroke.visible, true)
          return
        }
        tick(0.1)
        assert.equal(stroke.visible, false)
        for (const t of [0.68, 0.96, 1.54]) {
          tick(t)
          assert.equal(stroke.visible, true)
          assert.ok(end().distanceTo(right.position) < 1e-6)
          checkEdge(item, mark)
        }
        tick(20)
        assert.ok(end().distanceTo(right.position) > 0.05)
      })
    }
  }
  rig(frame('look', 'cards', 1, 0), ({ tick, item, slip, right }) => {
    assert.equal(slip, null)
    assert.equal(item.children.length, 1)
    const [leaf] = item.children
    const corner = () => point(leaf, 0.141, 0.004, 0.226)
    assert.ok(corner().distanceTo(right.position) < 1e-6)
    const lifted = corner().y
    tick(4)
    assert.ok(lifted - corner().y > 0.16)
    assert.ok(Math.abs(leaf.rotation.x) < 1e-9)
  })
})

// All artwork, paper and active fingers must fit in the small rectangle
// remaining after the two caption panels have taken their space. Only
// the sleeves enter from the edges of this first-person shot.
test('横竖屏共同的最小画框能装下作品、笔尖和抬起的纸张。换手时袖口和手指不穿过桌面', () => {
  const camera = new T.OrthographicCamera()
  const matrix = new T.Matrix4(),
    vertex = new T.Vector3()
  const eraser = new T.Color(0xff7e62).toArray().map((channel) => Math.round(channel * 255))
  let count = 0
  for (const kind of ['wood', 'cards'])
    for (let piece = 0; piece < 4; piece++) {
      for (const beat of Object.keys(verbs))
        for (const mark of [0, 1, 2]) {
          if ((beat === 'cut' && !mark) || (beat === 'paper' && mark)) continue
          const event = frame(beat, kind, piece, mark)
          const { width, height, elevation, y, z } = benchWindow(event.bench)
          Object.assign(camera, { left: -width / 2, right: width / 2, bottom: -height / 2, top: height / 2 })
          camera.position.set(0, y + Math.sin(elevation) * 40, z + Math.cos(elevation) * 40)
          camera.lookAt(0, y, z)
          camera.updateProjectionMatrix()
          camera.updateMatrixWorld()
          matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
          rig(event, ({ tick, item, meshes, right }) => {
            const hasHands = meshes.length > 2
            const sleeves = hasHands ? [meshes.at(-1), meshes.at(-3)] : []
            if (right) {
              const color = right.geometry.attributes.color.array
              const writing = beat === 'note' || beat === 'cut' || beat === 'paper'
              let hasPencil = false
              for (let i = 0; i < color.length; i += 3) {
                if (eraser.every((c, j) => color[i + j] === c)) hasPencil = true
              }
              assert.equal(hasPencil, writing)
            }
            for (const t of hasHands ? [0, 1.35, benchStill[beat], 3] : [0]) {
              tick(t)
              for (const part of [...meshes.slice(1), ...item.children]) {
                const positions = part.geometry.attributes.position
                let lowest = Infinity,
                  bound = 0
                const crop = sleeves.includes(part)
                for (let i = 0; i < positions.count; i++) {
                  vertex.fromBufferAttribute(positions, i).applyMatrix4(part.matrixWorld)
                  lowest = Math.min(lowest, vertex.y)
                  if (!crop) {
                    vertex.applyMatrix4(matrix)
                    bound = Math.max(bound, Math.abs(vertex.x), Math.abs(vertex.y))
                  }
                }
                assert.ok(
                  lowest > 0 && bound < 1,
                  JSON.stringify({ kind, piece, beat, mark, t, lowest, bound }),
                )
              }
            }
          })
          count++
        }
    }
  assert.equal(count, 120)
})

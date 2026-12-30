import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { publicPrint, pierPost } from '../next/scenery-post.js'
import { directShot, poseFor } from '../next/poses.js'
import { INK_COLORS } from '../next/ink.js'
import { disposeScene } from '../next/scenery-kit.js'

const ink = [
  {
    color: 4,
    points: [
      [0, 300],
      [135, 81],
      [480, 0],
    ],
  },
  { color: 1, points: [[190, 56]] },
]
const print = { edition: 22, ink }
const here = { mode: 'play', place: '码头', print }

test('木板只接收当前码头的有效公开摹本，离开、离岛和开场都不留画', () => {
  assert.deepEqual(publicPrint({ ...here, print: { ...print, title: '标题', owner: 3 } }, '码头'), print)
  for (const [state, near] of [
    [here, null],
    [here, '海边'],
    [{ ...here, away: { x: 0, z: 8 } }, '码头'],
    [{ ...here, place: '住处' }, '码头'],
    [{ ...here, mode: 'intro' }, '码头'],
  ])
    assert.equal(publicPrint(state, near), null)
  for (const invalid of [
    null,
    { edition: 0, ink },
    { edition: 1, ink: [] },
    { edition: 1, ink: [{ color: 12, points: [[30, 60]] }] },
  ])
    assert.equal(publicPrint({ ...here, print: invalid }, '码头'), null)
})

test('回看时只在夹好的那一帧允许看见墨迹，没提供历史摹本就保持空板', () => {
  const event = { ...here, mode: 'watch', people: [{ id: 3, activity: '散步' }] }
  for (const [activity, pose] of [
    ['在明信片上画画', 'drawCard'],
    ['夹好明信片', 'pinCard'],
    ['收起明信片', 'pullCard'],
    ['翻看明信片', 'viewCard'],
  ]) {
    const shot = { ...event, direction: { kind: 'postcard', activity, actor: 3 } }
    assert.equal(directShot(shot).action, pose)
    assert.deepEqual(publicPrint(shot, null), pose === 'pinCard' ? print : null)
    assert.equal(publicPrint({ ...shot, print: null }, '码头'), null)
  }
  assert.equal(publicPrint(event, '码头'), null)
  assert.equal(publicPrint({ ...event, direction: { kind: 'social', activity: '夹好明信片' } }, '码头'), null)
  assert.equal(poseFor('夹好明信片', '工坊'), 'idle')
})

test('收件板在栈桥步行范围之外，不挤占登船口', () => {
  const post = pierPost(new T.MeshBasicMaterial())
  const bounds = new T.Box3().setFromObject(post.frame)
  assert.ok(bounds.max.x < -0.79 && bounds.max.z < 12.08)
  disposeScene(post.frame)
})

test('纸面使用原来的色号、二次曲线和落点。同版刷新不重传贴图，收起后释放', (t) => {
  const calls = []
  const ctx = new Proxy(
    {},
    {
      get:
        (target, name) =>
        (...args) =>
          calls.push([name, target.strokeStyle, ...args]),
    },
  )
  const original = globalThis.document
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  t.after(() => {
    if (original === undefined) delete globalThis.document
    else globalThis.document = original
  })
  const post = pierPost(new T.MeshBasicMaterial())
  t.after(() => disposeScene(post.frame))
  assert.equal(post.paper.visible, false)
  post.show(print)
  const texture = post.paper.material.map
  const version = texture.version
  assert.equal(post.paper.visible, true)
  assert.deepEqual([texture.image.width, texture.image.height], [480, 300])
  assert.deepEqual(
    calls.find((c) => c[0] === 'quadraticCurveTo'),
    ['quadraticCurveTo', INK_COLORS[4], 135, 81, 307.5, 40.5],
  )
  assert.deepEqual(calls.find((c) => c[0] === 'arc').slice(0, 4), ['arc', INK_COLORS[1], 190, 56])
  for (let i = 0; i < 16; i++) post.show(structuredClone(print))
  assert.equal(post.paper.material.map, texture)
  assert.equal(texture.version, version)
  post.show({ edition: 22, ink: ink.slice(1) })
  assert.equal(post.paper.material.map, texture)
  assert.ok(texture.version > version)
  let releases = 0
  texture.addEventListener('dispose', () => releases++)
  post.show(null)
  post.clear()
  assert.equal(releases, 1)
  assert.equal(post.paper.visible, false)
  assert.equal(post.paper.material.map, null)
  assert.equal(texture.image.width, 1)
})

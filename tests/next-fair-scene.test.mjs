import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { blank } from '../next/origin.js'
import { baseWorld, startRecord } from '../next/vault.js'
import { advance } from '../next/world.js'
import { reels, watchState } from '../next/scenes.js'
import { directShot } from '../next/poses.js'
import { Model } from '../next/scenery-kit.js'
import { fairRig } from '../next/scenery-fair.js'
import { removePerson } from '../next/scenery-people.js'
import { fairArt } from '../next/fair-art.js'

function workshop() {
  const now = Date.UTC(2026, 11, 30)
  const record = startRecord(
    { ...blank(now), name: '小益', date: '2024-06-01', startMinute: 120, count: 2, interests: [] },
    now,
    6,
  )
  const w = baseWorld(record)
  advance(w, 505)
  const e = reels(w, 0).find((e) => e.fairPage)
  assert.equal(e.place, '工坊')
  assert.ok(reels(w, 1).every((other) => other.id !== e.id))
  const state = watchState(w, e)
  assert.notEqual(state.fairPage, e.fairPage)
  return state
}

test('工坊到场、收回、仅有字幕和错位的出场人都不会挂出手记', () => {
  const state = workshop()
  const { direction, fairPage } = state
  const { left, right } = fairPage
  assert.equal(directShot(state).action, 'fair')
  assert.equal(directShot({ ...state, fairPage: { ...fairPage, shared: false } }).action, 'fair')
  for (const change of [
    { mode: 'play' },
    { island: '另一座岛' },
    { place: '菜园' },
    { people: [] },
    { direction: { ...direction, kind: 'activity' } },
    { direction: { ...direction, actor: 1 } },
    { fairPage: null },
    { fairPage: { ...fairPage, right: null } },
    { fairPage: { ...fairPage, right: { ...right, mode: '0' } } },
    { fairPage: { ...fairPage, right: { ...right, place: '灯塔' } } },
    { fairPage: { ...fairPage, left: { ...left, from: 'table' } } },
  ]) {
    const shot = directShot({ ...state, ...change })
    assert.notEqual(shot.action, 'fair')
    assert.equal(shot.fairPage, undefined)
  }
})

function model(page) {
  const root = new T.Group(),
    material = new T.MeshLambertMaterial()
  function part(parent, x, y, z, draw) {
    const m = new Model()
    draw(m)
    const mesh = m.mesh(material)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const animate = fairRig(root, part, page)
  return {
    root,
    animate,
    dispose() {
      removePerson(root)
      material.dispose()
    },
  }
}

test('八处各两件实物，两种手法。一双手都够得着，动作停在手记选择的那一端', () => {
  for (const place of ['工坊', '图书馆', '面包店', '海边', '菜园', '灯塔', '潮汐站', '电台']) {
    for (const kind of [0, 1])
      for (const mode of [0, 1]) {
        const right = { place, kind, mode, side: 'right' }
        const page = { place, right, left: { ...right, from: 'mine' } }
        const before = structuredClone(page)
        const { root, animate, dispose } = model(page)
        const leftHand = new T.Vector3(),
          rightHand = new T.Vector3(),
          head = new T.Group()
        const shoulders = [new T.Vector3(-0.198, 0.739, 0), new T.Vector3(0.198, 0.739, 0)]
        const props = root.children.slice(2)
        const transforms = () => props.map((p) => [...p.position, ...p.quaternion])
        let opening
        for (let i = 0; i <= 90; i++) {
          animate(i / 30, false, leftHand, rightHand, head)
          if (i === 0) opening = transforms()
          assert.ok(leftHand.distanceTo(shoulders[0]) <= 0.426)
          assert.ok(rightHand.distanceTo(shoulders[1]) <= 0.426)
          assert.ok(leftHand.distanceTo(rightHand) >= 0.148)
        }
        assert.notDeepEqual(transforms(), opening)
        if (place === '工坊') assert.equal(props[0].rotation.z > 0, !!mode)
        else if (place === '图书馆') assert.equal(props[1].position.y < props[0].position.y, !!mode)
        else if (place === '面包店') assert.equal(props[1].rotation.z > 0, !!mode)
        else if (place === '海边') assert.equal(props[0].rotation.y, mode * Math.PI)
        else if (place === '菜园') assert.equal(props[1].position.y > props[0].position.y, !!mode)
        else assert.equal(props[1].position.x < 0, !!mode)
        assert.deepEqual(page, before)
        dispose()
      }
  }
})

test('手记只取当次两张印。快速切走时待解码图与纹理跟随演员释放', () => {
  const previous = globalThis.Image
  const pending = []
  globalThis.Image = class {
    constructor() {
      pending.push(this)
    }
    removeAttribute(k) {
      delete this[k]
    }
  }
  try {
    const page = workshop().fairPage
    const next = { ...page, left: { side: 'right', place: '海边', kind: 1, mode: 1, from: 'table' } }
    const first = model(page),
      second = model(next)
    const paper = second.root.children[1].children[0]
    assert.equal(paper.visible, false)
    const svg = decodeURIComponent(pending[1].src.split(',')[1])
    assert.equal(
      svg,
      fairArt(next, { id: 'notebook', label: '' }).replace('<svg ', '<svg width="480" height="216" '),
    )
    first.dispose()
    assert.equal(pending[0].onload, null)
    assert.equal(pending[0].src, undefined)
    let freed = 0
    paper.material.map.addEventListener('dispose', () => freed++)
    pending[1].onload()
    assert.equal(paper.visible, true)
    second.dispose()
    assert.equal(freed, 1)
    assert.equal(pending[1].onload, null)
  } finally {
    if (previous === undefined) delete globalThis.Image
    else globalThis.Image = previous
  }
})

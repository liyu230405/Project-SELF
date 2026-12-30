import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { blank } from '../next/origin.js'
import { baseWorld, startRecord } from '../next/vault.js'
import { act, advance } from '../next/world.js'
import { playState, watchState } from '../next/scenes.js'
import { directShot, sillOnScreen } from '../next/poses.js'
import { makePerson, removePerson } from '../next/scenery-people.js'
import { liveSill } from '../next/scenery-sill.js'

function frames() {
  const now = Date.UTC(2026, 11, 30)
  const w = baseWorld(
    startRecord(
      { ...blank(now), name: '秋池', date: '2024-06-01', startMinute: 360, count: 2, interests: ['种植'] },
      now,
      3,
    ),
  )
  function step(type, args = {}) {
    const result = act(w, { type, ...args })
    assert.ok(result.ok, result.message)
    return w.events[0]
  }
  step('travel', { place: '菜园' })
  step('collect')
  step('make', { item: w.me.bag[0].id })
  const item = w.me.bag[0].id
  step('travel', { place: '住处' })
  const place = step('placePot', { item, side: 1 })
  const live = playState(w, false)
  advance(w, 3 * 1440)
  const mark = step('markPot', { item })
  const turn = step('turnPot', { item })
  const take = step('takePot', { item })
  assert.equal(playState(w, false).sill, null)
  return {
    live,
    ...Object.fromEntries([place, mark, turn, take].map((e) => [e.sillAction, watchState(w, e)])),
  }
}

test('窗台按地点和出场人投影。不能凭字幕、残缺曲线或另一人的盆补演', () => {
  const { live, placePot, turnPot } = frames()
  assert.equal(sillOnScreen(live, '住处'), live.sill)
  assert.equal(sillOnScreen(live, '码头'), null)
  assert.equal(sillOnScreen({ ...live, away: {} }, '住处'), null)
  assert.equal(sillOnScreen({ ...live, island: '别处' }, '住处'), null)
  const { sill, direction } = turnPot
  const other = { ...sill, item: { ...sill.item, owner: 2 } }
  assert.equal(sillOnScreen({ ...live, sill: other }, '住处'), null)
  assert.equal(directShot(placePot).sill.height, 0)
  assert.equal(directShot(turnPot).sill.height, 157.5)
  for (const change of [
    { sill: null },
    { sill: other },
    { direction: { ...direction, kind: 'activity' } },
    { place: '菜园' },
    { people: [] },
    { sillAction: 'unknown' },
    { sill: { ...sill, face: '1' } },
    {
      sill: {
        ...sill,
        points: [
          [0, 0],
          [0, 0],
          [1, 157.5],
        ],
      },
    },
    {
      sill: {
        ...sill,
        points: [
          [0, 0],
          [NaN, 157.5],
        ],
      },
    },
    { sillAction: 'markPot', sill: { ...sill, marks: [] } },
  ])
    assert.notEqual(directShot({ ...turnPot, ...change }).action, 'sill')
  const keep = {
    ...turnPot,
    sill: other,
    sillAction: 'keepPot',
    direction: { ...direction, actor: 2 },
    people: [{ id: 2, place: '住处' }],
  }
  assert.equal(directShot(keep).cast[0].pose, 'sill')
})

test('门前只增加一个批次。没长高时复用，转向、换窗和离开时释放旧几何', () => {
  const { live, turnPot } = frames()
  const cottage = new T.Group()
  const material = new T.MeshLambertMaterial()
  const sill = liveSill(cottage, { d: 2.5 }, material)
  let disposed = 0
  sill.show(live.sill)
  const first = cottage.children[0]
  first.geometry.addEventListener('dispose', () => disposed++)
  assert.ok(first.position.x > 0)
  assert.equal(first.material, material)
  sill.show({ ...live.sill, at: live.sill.at + 1 })
  assert.equal(cottage.children[0], first)
  sill.show({ ...turnPot.sill, side: -1 })
  assert.equal(disposed, 1)
  assert.equal(cottage.children.length, 1)
  const last = cottage.children[0]
  last.geometry.addEventListener('dispose', () => disposed++)
  assert.ok(last.position.x < 0)
  sill.reveal(false)
  assert.equal(last.visible, false)
  sill.show(null)
  sill.clear()
  assert.equal(cottage.children.length, 0)
  assert.equal(disposed, 2)
  material.dispose()
})

test('托盘与尺同起落，转盆时只转半圈，量高时笔尖紧跟刻线，两臂不拉长', () => {
  const { live, ...shots } = frames()
  const material = new T.MeshLambertMaterial()
  for (const state of Object.values(shots)) {
    const before = structuredClone(state)
    const shot = directShot(state)
    const { root, animate } = makePerson(material, shot.cast[0].look, shot.action, shot)
    const [body, , pot, tray, line, pencil] = root.children
    const [, left, foreleft, right, foreright] = body.children
    animate(0)
    const start = pot.position.y
    const angle = Math.abs(pot.rotation.y)
    for (let i = 0; i <= 90; i++) {
      const t = i / 30
      animate(t)
      for (const link of [left, foreleft, right, foreright]) assert.ok(Math.abs(link.scale.y - 1) < 1e-6)
      if (shot.sillAction === 'markPot' && t >= 0.9 && t <= 1.89) {
        assert.ok(Math.abs(pencil.position.y - line.position.y) < 1e-6)
        assert.ok(Math.abs(pencil.position.x - new T.Box3().setFromObject(line).max.x) < 1e-5)
      }
      if (shot.sillAction !== 'turnPot') assert.equal(pot.position.y, tray.position.y)
    }
    if (shot.sillAction === 'turnPot') {
      assert.equal(angle, Math.PI)
      assert.equal(Math.abs(pot.rotation.y), 0)
    } else if (shot.sillAction === 'placePot') assert.ok(pot.position.y < start)
    else if (shot.sillAction === 'takePot') assert.ok(pot.position.y > start)
    else assert.equal(line.scale.x, 1)
    assert.deepEqual(state, before)
    removePerson(root)
  }
  material.dispose()
})

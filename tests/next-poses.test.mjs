import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { directShot, poseFor } from '../next/poses.js'
import { practice } from '../next/life.js'
import { actionRig } from '../next/scenery-actions.js'
import { Model } from '../next/scenery-kit.js'

test('熄灯与小睡镜头不在屋外挂出清醒的人，其他休息照常入镜', () => {
  const people = [{ id: 0, activity: '吃早饭' }, { id: -1 }]
  for (const direction of [{ activity: '睡觉' }, { activity: '小睡一会儿' }, { verb: '熄了灯' }]) {
    const shot = directShot({ place: '住处', people, direction })
    assert.equal(shot.action, 'sleep')
    assert.deepEqual(shot.cast, [])
  }
  assert.equal(directShot({ place: '住处', people, direction: { activity: '拉开窗帘' } }).action, 'wake')
  assert.equal(poseFor('拉开窗帘', '工坊'), 'idle')
})

test('片段只按记录的地点、行动和出场者排演，不改动输入，保留玩家编号 -1', () => {
  const people = Object.freeze([
    Object.freeze({ id: 5, place: '菜园', activity: '翻阅木工书刊' }),
    Object.freeze({ id: -1, place: '码头', activity: '散步' }),
  ])
  const direction = Object.freeze({ actor: -1, activity: '记下木工计划', verb: '遇到了机会' })
  const { cast } = directShot({ people, place: '工坊', direction })
  assert.deepEqual(
    cast.map((p) => [p.id, p.place, p.pose]),
    [
      [5, '工坊', 'idle'],
      [-1, '工坊', 'write'],
    ],
  )
  assert.equal(people[0].place, '菜园')
  assert.equal(directShot({ people, place: '图书馆' }).action, 'read')
  assert.deepEqual(directShot({ place: '住处' }), { action: 'idle', cast: [] })
})

test('交谈由双方轮流回应，独处时不补演未入镜的朋友', () => {
  const people = [{ id: -1 }, { id: 2 }]
  const direction = { kind: 'social', actor: 2, activity: '朋友如约来访' }
  const shot = directShot({ people, place: '图书馆', direction })
  assert.deepEqual(
    shot.cast.map((p) => p.pose),
    ['reply', 'talk'],
  )
  assert.equal(directShot({ people: people.slice(1), direction }).cast.length, 1)
  assert.equal(poseFor('等一位朋友来看作品'), 'wait')
  assert.equal(poseFor('当面打招呼'), 'wave')
})

test('实际生活记录能区分饭点、计划、阅读、手艺、观察与散步', () => {
  for (const meal of ['吃早饭', '吃午饭', '吃晚饭']) assert.equal(poseFor(meal, '住处'), 'eat')
  assert.equal(poseFor('记下木工计划', '码头'), 'write')
  assert.equal(poseFor('记下散步计划', '码头'), 'write')
  assert.equal(poseFor('翻阅木工书刊', '图书馆'), 'read')
  assert.equal(poseFor('备好一小袋种子', '菜园'), 'seeds')
  assert.equal(poseFor(practice('木工').off, '工坊'), 'carving')
  for (const [theme, i, pose] of [
    ['木工', 0, 'plane'],
    ['木工', 1, 'hammer'],
    ['木工', 2, 'timber'],
    ['种植', 1, 'plant'],
    ['烹饪', 0, 'knead'],
    ['摄影', 0, 'camera'],
    ['天文', 0, 'telescope'],
    ['绘画', 0, 'paint'],
    ['编程', 1, 'type'],
    ['音乐', 2, 'listen'],
    ['航海', 0, 'write'],
    ['运动', 0, 'walk'],
  ]) {
    const { hands, place } = practice(theme)
    assert.equal(poseFor(hands[i], place), pose, hands[i])
    if (!['walk', 'write'].includes(pose)) assert.equal(poseFor(hands[i], '住处'), 'idle')
  }
  for (const activity of [undefined, '', '留点空闲', '修补旧物', '打开潮间带散步线']) {
    assert.equal(poseFor(activity, '工坊'), 'idle')
  }
})

test('工具动作保持有效变换，行走时收起道具，未知活动空手', () => {
  const part = (parent, x, y, z, draw) => {
    const m = new Model()
    draw(m)
    const mesh = m.mesh(null)
    parent.add(mesh)
    mesh.position.set(x, y, z)
    return mesh
  }
  for (const pose of [
    'write',
    'read',
    'paint',
    'eat',
    'plant',
    'knead',
    'hammer',
    'plane',
    'timber',
    'camera',
    'telescope',
    'type',
    'listen',
    'cards',
    'carving',
    'shavings',
    'seeds',
    'idle',
  ]) {
    const root = new T.Group(),
      head = new T.Group(),
      mouth = new T.Group()
    const perform = actionRig(pose, root, part)
    const left = new T.Vector3(),
      right = new T.Vector3()
    const props = root.children[0]
    assert.equal(props.children.length > 0, pose !== 'idle')
    for (let i = 0; i < 82; i++) {
      perform(i * 0.05, false, left, right, head, mouth)
      root.updateMatrixWorld()
      root.traverse((node) => assert.ok(node.matrixWorld.elements.every(Number.isFinite), pose))
      assert.ok([...left, ...right].every(Number.isFinite), pose)
      assert.equal(props.visible, true)
    }
    perform(4.3, true, left, right, head, mouth)
    assert.equal(props.visible, false)
    root.traverse((node) => node.geometry?.dispose())
  }
})

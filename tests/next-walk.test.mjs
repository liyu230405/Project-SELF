import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nearbyDoor, proximity, standingSpot, walkMap, yieldPosition } from '../next/scenery-walk.js'
import { sites } from '../next/scenery-village.js'

const doors = sites.map((s) => s.door)
const map = walkMap(sites.filter((s) => s.w).map((s) => [s.x, s.z, s.w / 2 + 0.155, s.d / 2 + 0.155]))
const quay = sites.find((s) => s.name === '码头').door

test('初次定位不通知，离开门口、经过其他入口、重新进入分别只通知一次', () => {
  const door = proximity(),
    events = []
  function sample(x, z) {
    door.sample(x, z)
    door.publish((name) => events.push(name))
  }
  sample(...quay)
  door.enter()
  sample(...quay)
  assert.equal(door.entered, '码头')
  assert.deepEqual(events, [])
  sample(quay[0], quay[1] - 0.81)
  assert.equal(door.near, '码头')
  sample(quay[0], quay[1] - 0.811)
  sample(0, 5)
  assert.equal(door.entered, null)
  sample(...sites[0].door)
  assert.equal(door.near, '住处')
  assert.equal(door.entered, null)
  sample(0, 4)
  sample(...quay)
  sample(...quay)
  assert.deepEqual(events, [null, '住处', null, '码头'])
  assert.equal(door.entered, null)
  door.enter()
  assert.equal(door.entered, '码头')
})

test('暂停期间仅更新位置，恢复时只公布最后一次变化', () => {
  const door = proximity(),
    events = []
  door.sample(...quay)
  door.enter()
  door.sample(0, 4)
  door.sample(...sites[0].door)
  assert.equal(door.near, '住处')
  assert.deepEqual(events, [])
  door.publish((name) => events.push(name))
  door.publish((name) => events.push(name))
  assert.deepEqual(events, ['住处'])
})

test('所有建筑入口都可到达，整段行走不穿墙、不踏出栈桥', () => {
  for (const from of sites)
    for (const to of sites) {
      let [x, z] = from.door
      const path = map.plan(x, z, ...to.door)
      const pair = from.name + ' → ' + to.name
      assert.deepEqual(path.at(-1), to.door, pair)
      for (const [u, v] of path) {
        const steps = Math.ceil(Math.hypot(u - x, v - z) * 100)
        for (let i = 1; i <= steps; i++)
          assert.ok(map.clear(x + ((u - x) * i) / steps, z + ((v - z) * i) / steps), pair)
        x = u
        z = v
      }
      assert.equal(nearbyDoor(x, z), to.name)
    }
  assert.equal(map.clear(1.4, 11.9), false)
  assert.equal(map.clear(1.4, 12.2), true)
  assert.equal(map.openLine(0.7, 11.7, 1.4, 12.2), false)
})

test('被截断的路径、无效目标和细小的障碍物都不能穿越', () => {
  const blocked = walkMap([[0, 0, 0.5, 20]])
  assert.deepEqual(blocked.plan(-2, 1, 2, 1), [])
  assert.deepEqual(blocked.plan(-2, 1, Infinity, 4), [])
  assert.deepEqual(blocked.plan(-2, 1, NaN, 4), [])
  const fence = walkMap([[0.013, 0, 0.004, 0.58]])
  assert.equal(fence.openLine(-1, 0, 1, 0), false)
  const path = fence.plan(-1, 0, 1, 0)
  assert.deepEqual(path.at(-1), [1, 0])
  assert.ok(path.some(([, z]) => Math.abs(z) > 0.58))
})

test('八个人会合时留出玩家入口，边走边避让时不会把人推入海中', () => {
  for (const site of sites) {
    const taken = [...doors]
    for (let i = 0; i < 8; i++) {
      const spot = standingSpot(site, map, taken)
      assert.ok(map.clear(...spot), site.name)
      assert.ok(
        taken.every(([x, z]) => Math.hypot(spot[0] - x, spot[1] - z) >= 0.8399),
        site.name,
      )
      taken.push(spot)
    }
  }
  const person = [0.74, 10]
  const next = yieldPosition(...person, [[0.63, 10]], map)
  assert.ok(map.openLine(...person, ...next))
  assert.ok(Math.hypot(next[0] - 0.63, next[1] - 10) >= 0.72)
  assert.equal(yieldPosition(...next, [[0.63, 10]], map), null)
})

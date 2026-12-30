import { radius } from './scenery-island.js'
import { sites } from './scenery-village.js'

export function nearbyDoor(x, z) {
  return sites.find(({ door: [a, b] }) => (x - a) ** 2 + (z - b) ** 2 <= 0.81 ** 2 + 1e-12)?.name ?? null
}

// A click can move past several entrances. Report these changes immediately,
// while keeping the last arrival independent of what is currently in reach.
export function proximity() {
  let near = null,
    entered = null,
    published
  return {
    get near() {
      return near
    },
    get entered() {
      return entered
    },
    sample(x, z) {
      const next = nearbyDoor(x, z)
      if (next !== near) entered = null
      near = next
      if (published === undefined) published = near
    },
    publish(callback) {
      if (published === near) return
      published = near
      callback?.(near)
    },
    enter() {
      entered = near
    },
  }
}

const free = (x, z, taken, distance) => taken.every(([a, b]) => (a - x) ** 2 + (b - z) ** 2 >= distance ** 2)

// Reserve the player entrances first. The T-shaped quay needs its own
// arrangement since its center is much narrower than the open streets.
export function standingSpot(site, map, taken, center = false) {
  const [x, z] = site.door
  const slots = center ? [[0, 0]] : []
  if (site.name === '码头') slots.push([0.95, 0.72], [-0.93, 0.72], [0, -0.94], [0, 0.86])
  if (site.name === '海边') slots.push([0.87, 0], [0.58, -0.84], [0.58, 0.84])
  for (let ring = 1; ring <= 6; ring++) {
    const r = ring * 0.86
    slots.push([-r, 0], [r, 0])
    for (let i = 0; i < ring * 6; i++) {
      const angle = (i * Math.PI) / (3 * ring)
      slots.push([r * Math.cos(angle), r * Math.sin(angle)])
    }
  }
  for (const [dx, dz] of slots) {
    const a = x + dx,
      b = z + dz
    if (map.clear(a, b) && free(a, b, taken, 0.84)) return [a, b]
  }
  return map.settle(x, z)
}

// Earlier walkers (the player first) keep their path. Let the next walker
// yield toward the closest clear side rather than blocking the whole pier.
export function yieldPosition(x, z, taken, map) {
  const space = 0.72
  if (free(x, z, taken, space)) return null
  const [a, b] = taken.find(([i, j]) => (i - x) ** 2 + (j - z) ** 2 < space ** 2)
  const angle = Math.atan2(z - b, x - a)
  for (const r of [space + 0.008, 0.89, 1.08, 1.44])
    for (let n = 0; n < 20; n++) {
      const theta = angle + ((n % 2 ? 1 : -1) * Math.ceil(n / 2) * Math.PI) / 10
      const u = a + r * Math.cos(theta),
        v = b + r * Math.sin(theta)
      if (free(u, v, taken, space) && map.openLine(x, z, u, v)) return [u, v]
    }
  return null
}

// Test the full segment against each footprint. Point samples alone miss
// short corner crossings when straightening a path around a narrow building.
function crosses(x, z, dx, dz, [a, b, w, d]) {
  let first = 0,
    last = 1
  if (dx === 0) {
    if (Math.abs(x - a) >= w) return false
  } else {
    const t = (a - x) / dx,
      r = w / Math.abs(dx)
    first = Math.max(first, t - r)
    last = Math.min(last, t + r)
  }
  if (dz === 0) {
    if (Math.abs(z - b) >= d) return false
  } else {
    const t = (b - z) / dz,
      r = d / Math.abs(dz)
    first = Math.max(first, t - r)
    last = Math.min(last, t + r)
  }
  return last > first + 1e-12
}

// All three ways of walking (keyboard, click-to-walk and autonomous travel)
// use this same clearance test. Grid search is only needed at blocked corners.
export function walkMap(obstacles) {
  function land(x, z) {
    const deck = z >= 7.4 && z <= 13.19 && Math.abs(x) < (z > 12.08 ? 1.79 : 0.79)
    return deck || (radius(x, z) <= 0.941 && !(Math.abs(x) < 1.24 && z > 7.67))
  }
  function clear(x, z) {
    return land(x, z) && !obstacles.some(([a, b, w, d]) => Math.abs(x - a) < w && Math.abs(z - b) < d)
  }
  function openLine(x, z, a, b) {
    const dx = a - x,
      dz = b - z
    if (!clear(x, z) || !clear(a, b)) return false
    if (obstacles.some((rect) => crosses(x, z, dx, dz, rect))) return false
    // Include the exact turns at the deck edges as well as the curved beach.
    if (dz !== 0)
      for (const edge of [7.67000001, 12.08]) {
        const t = (edge - z) / dz
        if (t > 0 && t < 1 && !land(x + dx * t, edge)) return false
      }
    const n = Math.ceil(Math.hypot(dx, dz) / 0.036)
    for (let i = 1; i < n; i++) if (!land(x + (dx * i) / n, z + (dz * i) / n)) return false
    return true
  }
  const size = 151,
    half = 75,
    step = 0.2
  const X = (i) => ((i % size) - half) * step,
    Z = (i) => (Math.floor(i / size) - half) * step
  // A narrow fence can run between two clear grid cells.
  const fences = obstacles.filter(([, , w, d]) => Math.min(w, d) * 2 <= step)
  const grid = new Uint8Array(size * size)
  const cells = []
  for (let i = 0; i < grid.length; i++)
    if (clear(X(i), Z(i))) {
      cells.push(i)
      grid[i] = 1
    }
  function nearest(x, z, connect = false) {
    const exact = (Math.round(z / step) + half) * size + Math.round(x / step) + half
    const reachable = (i) => !connect || openLine(x, z, X(i), Z(i))
    if (Math.abs(x) < 15 && Math.abs(z) < 15 && grid[exact] && reachable(exact)) return exact
    let dist = Infinity,
      best = -1
    for (const i of cells) {
      const d = (x - X(i)) ** 2 + (z - Z(i)) ** 2
      if (d < dist && reachable(i)) {
        dist = d
        best = i
      }
    }
    return best
  }
  function settle(x, z) {
    if (clear(x, z)) return [x, z]
    const i = nearest(x, z)
    return i < 0 ? null : [X(i), Z(i)]
  }
  function plan(x, z, toX, toZ) {
    if (!clear(x, z) || !Number.isFinite(toX) || !Number.isFinite(toZ)) return []
    const goal = settle(toX, toZ)
    if (!goal) return []
    const [a, b] = goal
    if (openLine(x, z, a, b)) return [[a, b]]
    const start = nearest(x, z, true),
      end = nearest(a, b, true)
    if (start < 0 || end < 0) return []
    const queue = [start],
      prev = new Int32Array(grid.length).fill(-1)
    prev[start] = start
    for (let i = 0; i < queue.length && prev[end] === -1; i++) {
      const at = queue[i]
      for (const dir of [1, -1, size, -size, size + 1, size - 1, -size + 1, -size - 1]) {
        const next = at + dir
        if (!grid[next] || prev[next] >= 0) continue
        if (Math.abs(dir) > size / 2 && dir % size !== 0) {
          const row = dir > 0 ? size : -size
          if (!grid[at + row] || !grid[at + dir - row]) continue
        }
        if (
          fences.length &&
          fences.some((rect) => crosses(X(at), Z(at), X(next) - X(at), Z(next) - Z(at), rect))
        )
          continue
        prev[next] = at
        queue.push(next)
      }
    }
    if (prev[end] < 0) return []
    const route = [[a, b]]
    for (let i = end; i !== start; i = prev[i]) route.push([X(i), Z(i)])
    route.push([X(start), Z(start)])
    const path = []
    while (route.length) {
      const i = route.findIndex(([u, v]) => openLine(x, z, u, v))
      if (i === -1) return []
      path.push(route[i])
      x = route[i][0]
      z = route[i][1]
      route.length = i
    }
    return path
  }
  return { clear, settle, plan, openLine }
}

import { INK_COLORS, validateInk } from './ink.js'

export const MAX_LENGTH = 495
const west = 25,
  east = 455,
  start = 135,
  leftPeg = 160,
  rightPeg = 320
const clearance = 8,
  gap = 6
const field = (o, k) => {
  const d = Object.getOwnPropertyDescriptor(o, k)
  return d?.enumerable && Object.hasOwn(d, 'value') ? d.value : undefined
}
const between = (n, low, high) => Number.isInteger(n) && !Object.is(n, -0) && n >= low && n <= high
export function validPose(pose) {
  if (
    !pose ||
    typeof pose !== 'object' ||
    ![null, Object.prototype].includes(Object.getPrototypeOf(pose)) ||
    Reflect.ownKeys(pose).length !== 4
  )
    return false
  const anchor = field(pose, 'anchor')
  return (
    between(field(pose, 'left'), 24, 274) &&
    between(field(pose, 'right'), 24, 274) &&
    (anchor === null || between(anchor, 65, 415)) &&
    between(field(pose, 'color'), 0, INK_COLORS.length - 1)
  )
}
function check(pose) {
  if (!validPose(pose)) throw new TypeError('请核对两根桩的位置、锚和笔色。')
}
function yAt({ left, right }, x) {
  if (x <= leftPeg) return start + ((left - start) * (x - west)) / (leftPeg - west)
  if (x <= rightPeg) return left + ((right - left) * (x - leftPeg)) / (rightPeg - leftPeg)
  return right + ((start - right) * (x - rightPeg)) / (east - rightPeg)
}

export function knotPoint(pose, x) {
  check(pose)
  if (!Number.isFinite(x) || x < west || x > east) throw new TypeError('船要留在两岸之间。')
  return [x, yAt(pose, x)]
}

const flukes = [
  [0, 0],
  [-6, -4],
  [-6, -10],
  [0, -14],
  [6, -10],
  [6, -4],
  [0, 0],
  [0, 0],
  [0, 20],
  [0, 20],
  [-12, 13],
  [-13, 9],
  [-12, 13],
  [0, 20],
  [0, 20],
  [12, 13],
  [13, 9],
]
export function knotInk(pose) {
  check(pose)
  const { left, right, anchor, color } = pose
  // Repeat each peg to keep the turn sharp through ink.js's quadratic smoothing.
  const points = [
    [west, start],
    [leftPeg, left],
    [leftPeg, left],
    [rightPeg, right],
    [rightPeg, right],
    [east, start],
  ]
  const strokes = [{ color, points }]
  if (anchor !== null) {
    const y = Math.round(yAt(pose, anchor)),
      direction = y > 232 ? -1 : 1
    strokes.push({ color, points: flukes.map(([u, v]) => [anchor + u, y + direction * v]) })
  }
  return strokes
}

// Use the same control points as the print. Subdivide until each curve lies
// within a tenth of a paper unit of its chord, including at tight folds.
function flatten(points, add) {
  function quadratic(x, y, u, v, p, q) {
    const ax = u - x,
      ay = v - y,
      bx = p - u,
      by = q - v
    const dx = ax - bx,
      dy = ay - by
    // Maximum error from the chord is |a-b|/4. A monotonic straight run
    // can be one line even if the speed along it varies.
    if (dx * dx + dy * dy < 0.16 || (ax * by === ay * bx && ax * bx + ay * by >= 0)) return add(x, y, p, q)
    const lx = x + ax / 2,
      ly = y + ay / 2,
      rx = u + bx / 2,
      ry = v + by / 2
    const mx = (lx + rx) / 2,
      my = (ly + ry) / 2
    quadratic(x, y, lx, ly, mx, my)
    quadratic(mx, my, rx, ry, p, q)
  }
  let [x, y] = points[0]
  for (let i = 1; i < points.length - 1; i++) {
    const [u, v] = points[i],
      [x1, y1] = points[i + 1]
    const a = (u + x1) / 2,
      b = (v + y1) / 2
    quadratic(x, y, u, v, a, b)
    x = a
    y = b
  }
  add(x, y, ...points.at(-1)) // A single dot is a zero-length segment.
}

// Sorted, closed intervals on one vertical slice of the page. Merge ink
// now so drawing the same line over and over cannot slow a later drag.
function extend(edges, low, high) {
  let i = 0
  while (i < edges.length && edges[i + 1] < low) i += 2
  if (i === edges.length) {
    edges.push(low, high)
    return
  }
  if (edges[i] > high) {
    edges.splice(i, 0, low, high)
    return
  }
  edges[i] = Math.min(edges[i], low)
  if (high <= edges[i + 1]) return
  let j = i + 2
  while (j < edges.length && edges[j] <= high) j += 2
  edges[i + 1] = Math.max(high, edges[j - 1])
  if (j > i + 2) edges.splice(i + 2, j - i - 2)
}

const cap = (delta) => Math.sqrt(clearance * clearance - delta * delta)
function paper(ink) {
  const strips = Array.from({ length: east + 1 }, () => [])
  function add(x0, y0, x1, y1) {
    if (x0 > x1) return add(x1, y1, x0, y0)
    const dx = x1 - x0,
      dy = y1 - y0
    const first = Math.max(west, Math.ceil(x0 - clearance)),
      last = Math.min(east, Math.floor(x1 + clearance))
    if (dx === 0) {
      for (let x = first; x <= last; x++) {
        const h = cap(x - x0)
        extend(strips[x], Math.min(y0, y1) - h, Math.max(y0, y1) + h)
      }
      return
    }
    // The hull can touch a line anywhere inside its two parallel edges
    // and rounded ends. Shifting the edges along the normal also shifts
    // the x values where the semicircles begin, in opposite directions.
    const length = Math.sqrt(dx * dx + dy * dy)
    const shift = (clearance * dy) / length,
      offset = (clearance * length) / dx
    for (let x = first; x <= last; x++) {
      const y = y0 + ((x - x0) * dy) / dx
      const low = x - shift < x0 ? y0 - cap(x - x0) : x - shift > x1 ? y1 - cap(x - x1) : y - offset
      const high = x + shift < x0 ? y0 + cap(x - x0) : x + shift > x1 ? y1 + cap(x - x1) : y + offset
      extend(strips[x], low, high)
    }
  }
  for (const { points } of ink) flatten(points, add)
  // A tangency counts. Allow for rounding of a sloped line's offset so
  // that an exact contact cannot slip a column to the right.
  const epsilon = 1e-9
  return (x, y) => {
    const edges = strips[x]
    for (let i = 0; i < edges.length; i += 2) {
      if (y < edges[i] - epsilon) return false
      if (y <= edges[i + 1] + epsilon) return true
    }
    return false
  }
}

// These small integer squares are exact. Math.hypot rounds a little
// differently across engines, which would make replay lengths disagree.
const distance = (dx, dy) => Math.sqrt(dx * dx + dy * dy)

export function prepareCourse(ink) {
  if (!validateInk(ink, 32)) throw new TypeError('请核对试船纸上的笔迹。')
  const touches = paper(ink)
  return (pose) => {
    check(pose)
    const { left, right, anchor } = pose
    const length =
      distance(leftPeg - west, left - start) +
      distance(rightPeg - leftPeg, right - left) +
      distance(east - rightPeg, start - right)
    const tooLong = length > MAX_LENGTH
    const loops = anchor === null ? 2 : 1
    const spans = []
    // A fixed, west-to-east scan. One bridge spans a single continuous
    // band of ink, including gaps narrower than the bow.
    for (let x = west; x <= east; x++) {
      const y = yAt(pose, x)
      if (!touches(x, y)) continue
      const last = spans.at(-1)
      if (!last || x - last.to > gap) spans.push({ x, y, to: x })
      else last.to = x
    }
    const okay = !tooLong && spans.length <= loops
    const stop = tooLong ? west : (spans[loops]?.x ?? east)
    return { length, tooLong, spans, loops, okay, stop }
  }
}

export function tryRoute(pose, ink) {
  return prepareCourse(ink)(pose)
}

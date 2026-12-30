import { inkArt, INK_COLORS, validateInk } from './ink.js'
import { validPose, knotPoint, knotInk, MAX_LENGTH } from './knot-course.js'

// A scale model laid on the player's paper. Keep all the fittings in
// paper units: replacing the view with a larger copy cannot move a peg.
const ink = '#4c322a'
const teal = '#0c5357'
const lagoon = '#158687'
const foam = '#a2e6cf'
const paper = '#fffbed'
const gold = '#feba49'
const cream = '#ffedb0'
const red = '#ba3f22'
const coral = '#ec6432'
const ochre = '#aa5326'
const n = (x) => +x.toFixed(3)
const clamp = (x, a, b) => Math.min(Math.max(a, x), b)
const at = (x, y) => `translate(${n(x)} ${n(y)})`
const group = (t, d) => `<g transform="${t}">${d}</g>`
const wash = (d, c, a = 1) => `<path d="${d}" fill="${c}" opacity="${a}"/>`
const rim = (d, c, edge = ink, width = 2) =>
  `<path d="${d}" fill="${c}" stroke="${edge}" stroke-width="${width}"/>`
const line = (d, c, width, a = 1, dash = '') =>
  `<path d="${d}" stroke="${c}" stroke-width="${width}" opacity="${a}"${dash ? ' stroke-dasharray="' + dash + '"' : ''}/>`
const dot = (x, y, r, c, edge = 'none', width = 1) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${edge}" stroke-width="${width}"/>`
const path = (points) => 'M' + points.map(([x, y]) => n(x) + ' ' + n(y)).join('L')

// The sail leans gently in the direction of travel. Read a short stretch
// to either side so the boat doesn't jump in pitch on a sharp turn.
// Seven degrees of lean per radian of slope keeps the sail upright.
export function boatTransform(pose, x) {
  const [, y] = knotPoint(pose, x)
  const [u, a] = knotPoint(pose, Math.max(25, x - 15))
  const [v, b] = knotPoint(pose, Math.min(455, x + 15))
  return at(x, y) + ` rotate(${n(Math.atan2(b - a, v - u) * 7)})`
}

function boat(color) {
  return (
    wash('M-20 4 Q-12 2 -5 5T14 4L12 9Q6 7 0 10T-16 8Z', lagoon, 0.33) +
    line('M-19 10q5 -3 9 0t10 0t10 0m3 -3h5', teal, 2) +
    rim('M-19 -2L-5 -4L-4 -21L14 -4L20 -4L13 6L-13 7Z', paper, paper, 4.5) +
    rim('M-4 -21L15 -5Q6 -7 -4 -4Z', paper, teal, 2.2) +
    wash('M-2 -17L10 -7L-2 -8Z', gold) +
    rim('M-8 -17L-18 -5L-8 -5Z', cream, teal, 1.8) +
    line('M-4 -21V-1', ink, 2.2) +
    rim('M-4 -21L-16 -20L-4 -16Z', coral, red, 1.2) +
    rim('M-19 -2Q-3 0 20 -4L12 6Q-1 8 -13 6Z', color, ink, 2.2) +
    line('M-15 0Q-2 2 15 -1', cream, 1.8) +
    line('M-15 -7L-9 -8', gold, 1.6) +
    dot(9, 2, 1.25, paper)
  )
}

// The laminated wood lies outside the two ends. The paper boat can
// actually sit between the planks without losing its hull in the grain.
function pier(east) {
  const splash =
    wash(
      'M0 75L8 85L13 82L8 98L33 92L26 102L45 109L35 116L45 122L30 128L39 139L33 153L51 158L39 164L43 174L26 171L36 185L14 178L4 193L0 191Z',
      lagoon,
      0.14,
    ) +
    wash(
      'M0 93L6 88L4 101L17 94L15 105L41 111L27 123L40 129L27 140L45 162L30 161L27 175L12 169L9 185L0 178Z',
      lagoon,
      0.14,
    ) +
    line(
      'M1 91L11 90M21 101Q30 98 39 100M18 113L32 112M25 119H37M23 148H41M15 151H30M7 168L27 167M12 181L19 180M39 170L47 169',
      paper,
      3.7,
      0.8,
    ) +
    line(
      'M0 93H7M20 101L27 100M31 100H39M30 114L39 113M29 119H33M29 146L42 147M34 152H37M6 169L28 168M26 175H32M13 181H17M36 164H47',
      lagoon,
      1.6,
      0.95,
    ) +
    dot(49, 113, 1.6, lagoon) +
    dot(5, 178, 1.4, teal) +
    dot(36, 179, 1.9, lagoon)

  const plank =
    line('M4 99L5 116M23 104L23 113', ink, 5) +
    rim('M1 105L27 105L27 118L0 119', ochre, ink, 1.8) +
    rim('M0 102L26 102L27 114L0 115', gold, ink, 1.65) +
    line('M4 103L23 103M3 110H13M15 112H23', cream, 1.2) +
    line('M2 108H18M12 104L13 114M4 113L8 112', ochre, 1.35, 0.86) +
    dot(4, 107, 1, ink) +
    dot(21, 111, 1, ink) +
    dot(20, 103, 4.3, cream, ink, 1.6) +
    dot(20, 103, 1.8, ochre)
  const bunting =
    line('M7 101V71', paper, 5) +
    line('M7 101V71', ink, 2.5) +
    rim('M8 73Q23 69 34 77L26 80L33 87Q20 82 8 87Z', coral, ink, 1.9) +
    line('M14 75L14 83', cream, 2.9) +
    line('M18 74Q23 74 26 76', cream, 1.4) +
    dot(7, 71, 2.6, gold, ink, 1.6)
  const tie =
    rim('M-1 130L21 129L21 140L0 141', ochre, ink, 1.8) +
    line('M0 132L18 131', gold, 2) +
    dot(23, 135, 6.5, cream, ink, 2) +
    dot(23, 135, 3.6, ochre)
  const body =
    splash +
    group('translate(0 -7)', plank) +
    tie +
    group('translate(0 270) scale(1 -1)', plank) +
    (east ? bunting : '')
  return east ? group('translate(480 0) scale(-1 1)', body) : body
}

function guides() {
  const ticks = 'M160 22V278M320 22V278'
  return line(ticks, paper, 3, 0.58) + line(ticks, teal, 1.7, 0.43, '3 6')
}

const docks = guides() + pier(false) + pier(true)

function peg(key, x, y) {
  const up = 'M-7 -19L0 -24L7 -19',
    down = 'M-7 19L0 24L7 19'
  const arrows = (y > 27 ? up : '') + (y < 273 ? down : '')
  return (
    `<g data-knot-peg="${key}" transform="${at(x, y)}">` +
    line(arrows, paper, 6) +
    line(arrows, teal, 3.3) +
    dot(0, 1, 16, paper) +
    dot(0, 1, 13.6, ochre, ink, 2.6) +
    dot(0, -1.5, 13.1, gold, ink, 2.05) +
    line('M-11 -5Q-9 -12 0 -13', cream, 2.5) +
    dot(0, -1, 10.1, teal) +
    dot(0, -2.4, 8.5, lagoon) +
    line('M-7 -5Q-5 -10 3 -10', foam, 2.3) +
    line('M-4.7 -1.5H4.7M-4 2.9H4', paper, 2.3) +
    '</g>'
  )
}

// Crosswise fibres rotate with the strand. Keep them inside the
// silhouette so they cannot be mistaken for another band of ink.
function fibres([x, y], [u, v]) {
  const length = Math.hypot(u - x, v - y)
  let d = ''
  for (let a = 3; a < length - 3; a += 7) d += `M${a} -2.6q.3 2.5 3.6 5.1`
  if (!d) return ''
  return group(
    at(x, y) + ` rotate(${n((Math.atan2(v - y, u - x) * 180) / Math.PI)})`,
    line('M2 -1.5H' + n(length - 2), cream, 1.7, 0.9) +
      group('translate(-1.6 0)', line(d, cream, 1.65, 0.86)) +
      line(d, ochre, 1.8),
  )
}

// A stroke can continue under a whole length of rope. Mark its extent.
function contacts(pose, route) {
  return route.spans
    .map(({ x, to }, i) => {
      const stations = [x, ...[160, 320].filter((u) => u > x && u < to), to]
      const d = path(stations.map((u) => knotPoint(pose, u)))
      return line(d, i < route.loops ? lagoon : red, 15, 0.52)
    })
    .join('')
}

// The first two runs always fit, even at the opposite peg limits.
// The frayed end marks the real limit. Show the rest as a dotted gap.
function cutPoint(points, { length, tooLong }) {
  if (!tooLong) return null
  const [x, y] = points.at(-1),
    [u, v] = points.at(-2)
  const fraction = (length - MAX_LENGTH) / Math.hypot(x - u, y - v)
  return [x - (x - u) * fraction, y - (y - v) * fraction]
}

function strand(points, cut) {
  const [start, left, , right, , end] = points
  const tied = cut ?? end
  let rest = ''
  if (cut) {
    const [x, y] = end,
      [u, v] = right
    const gap = path([cut, end])
    const fray = 'M0 0L7 -6M0 0H9M0 0L6 5'
    const flare = 'M-5 -9L-8 -14M0 -10V-16M5 -9L9 -13M-4 9L-7 14M2 10V15M6 8L10 12'
    rest =
      line(gap, paper, 6) +
      line(gap, red, 3.5, 1, '4 6') +
      group(
        at(...cut) + ` rotate(${n((Math.atan2(y - v, x - u) * 180) / Math.PI)})`,
        line(flare, paper, 5) +
          line(flare, red, 2.5) +
          line('M-3 -4V4', red, 5) +
          line(fray, paper, 4.8) +
          line(fray, ochre, 2.3),
      )
  }
  const rope = path([start, left, right, tied])
  return (
    line(rope, paper, 11.2) +
    line(rope, ink, 8.6) +
    line(rope, ochre, 6.3) +
    line(rope, gold, 5.3) +
    fibres(start, left) +
    fibres(left, right) +
    fibres(right, tied) +
    rest
  )
}

function anchor(points, color, occupied) {
  const [x, y] = points[0],
    dir = points[9][1] > y ? 1 : -1
  const dy = drop(x, y, dir, occupied)
  const lead = 'M0 0V' + dy
  const fork = 'M0 -1V19M-12 10Q-9 16 0 19Q9 16 12 10M-6 5H6'
  const arrows = (x > 65 ? 'M-17 2L-20 5L-17 8' : '') + (x < 415 ? 'M17 2L20 5L17 8' : '')
  return (
    `<g data-knot-anchor="" data-x="${x}" data-y="${y + dy + 4 * dir}" transform="${at(x, y)}">` +
    (dy ? line(lead, paper, 5) + line(lead, ink, 2, 0.94, '2 4') + dot(0, 0, 2.5, cream, ink, 1.3) : '') +
    group(
      at(0, dy) + ' scale(1 ' + dir + ')',
      line(arrows, paper, 5) +
        line(arrows, color, 2.5) +
        dot(0, -6, 6.5, paper, paper, 5.7) +
        dot(0, -6, 6, color, paper, 2) +
        dot(0, -6, 2.7, paper) +
        line(fork, paper, 8) +
        line(fork, color, 4.2) +
        rim('M-14 8L-14 14L-8 11ZM14 8L14 14L8 11Z', color, color, 1.5),
    ) +
    '</g>'
  )
}

// A block can start exactly at a handle. A short painter lets the boat
// float clear of it while keeping the actual stop point under the line.
function berth(pose, route) {
  if (route.okay || route.tooLong) return 0
  const [x, y] = knotPoint(pose, route.stop)
  const peg = Math.abs(160 - x) < 40 ? pose.left : Math.abs(320 - x) < 40 ? pose.right : null
  if (peg == null) return 0
  const up = Math.min(y - 42, peg - 45)
  const down = Math.max(y + 53, peg + 56)
  return (up > 27 && (y < 179 || down > 280) ? up : down) - y
}

function overlap(occupied, x, y, w, h) {
  return occupied.some(([u, v, r, s]) => Math.abs(u - x) < w + r + 3 && Math.abs(v - y) < h + s + 3)
}

// The anchor slides horizontally. Its charm may move up or down
// to clear the posts but always stays directly over its true x.
function drop(x, y, dir, occupied) {
  const center = y + 4 * dir
  for (const distance of [0, 42, 50, 60, 70, 80, 95, 110, 125, 145, 170, 205]) {
    for (const sign of [dir, -dir]) {
      const b = clamp(center + distance * sign, 21, 279)
      if ((distance && Math.abs(b - center) < 36) || overlap(occupied, x, b, 20, 17)) continue
      occupied.push([x, b, 20, 19])
      return b - center
    }
  }
  return 0
}

function signPosition(pose, occupied, u, v, size) {
  for (const height of [49, 75, 104, 137]) {
    for (const sign of v < 179 ? [1, -1] : [-1, 1]) {
      const b = v + height * sign
      if (b < 19 || b > 281) continue
      for (const dx of [0, -30, 30, -55, 55]) {
        const a = u + dx
        if (a < 19 || a > 461 || overlap(occupied, a, b, size, size)) continue
        const [, y] = knotPoint(pose, clamp(a, 25, 455))
        if (Math.abs(y - b) < size * 1.8 + 7) continue
        return [a, b]
      }
    }
  }
}

// Hang signs off the route, with the first missing bridge taking
// priority. Keep a separate handhold for each peg and room for the
// ferry to stop even if the ink passes straight through a peg.
function signs(pose, route, occupied) {
  let lines = '',
    labels = ''
  for (let i = 0; i < route.spans.length; i++) {
    const { x, to } = route.spans[i]
    const u = i === route.loops ? x : (x + to) / 2
    const [, v] = knotPoint(pose, u)
    const bridge = i < route.loops
    const first = i === route.loops
    // At most 62 distinct tangencies fit across this width. Beyond
    // seven labels keep the later shortfalls on the rope itself.
    if (!bridge && !first && route.spans.length > 7) {
      labels +=
        `<g data-knot-crossing="miss" transform="${at(u, v)}">` + dot(0, 0, 3.4, red, paper, 1.2) + '</g>'
      continue
    }
    const size = bridge || first ? 15 : 9
    const hue = bridge ? teal : red
    const place = signPosition(pose, occupied, u, v, size)
    const [a, b] = place ?? [u, v]
    if (place) {
      occupied.push([a, b, size, size])
      const leader = path([
        [u, v],
        [a, b],
      ])
      lines += line(leader, paper, 4.7, 0.9) + line(leader, hue, 2.1, 1, '2 4')
    }
    const icon = bridge
      ? rim('M-10 4V-3Q0 -7 10 -3V4H6Q0 -5 -6 4Z', gold, teal, 2.1) +
        line('M-9 -3V-6Q0 -10 9 -6V-3M0 -8V-5', teal, 1.9) +
        line('M-7 7q2 -2 4 0t4 0t4 0t4 0', lagoon, 2.1)
      : line('M-5 -5L5 5M-5 5L5 -5', first ? paper : red, 3.4)
    labels +=
      `<g data-knot-crossing="${bridge ? 'bridge' : first ? 'stop' : 'miss'}" transform="${at(a, b)} scale(${n(size / 14)})">` +
      dot(0, 0, 14, first ? red : paper, paper, 5) +
      dot(0, 0, 13, 'none', hue, 2.3) +
      icon +
      '</g>'
  }
  return lines + labels
}

function finish(pose, route, lift) {
  const [x, y] = knotPoint(pose, route.stop)
  if (route.okay)
    return group(
      at(x, y),
      line('M-33 14q4 -3 9 0t10 0m6 0h9m-30 -25l-6 -4m12 -1l-4 -6', lagoon, 2.6) +
        wash('M-20 -34L-18 -29L-13 -27L-18 -25L-20 -20L-22 -25L-27 -27L-22 -29Z', gold) +
        dot(-29, -36, 2.1, coral) +
        line('M-39 5h8M-25 7h4', lagoon, 1.8),
    )
  const close = Math.abs(x - 160) < 14 || Math.abs(x - 320) < 14
  const spot = lift && !close ? 7.5 : 21.5
  const lead = 'M0 0V' + n(lift)
  return group(
    boatTransform(pose, x),
    (lift ? line(lead, paper, 5) + line(lead, red, 2.2) : '') +
      dot(0, 0, spot, 'none', paper, 4) +
      `<circle r="${spot}" stroke="${red}" stroke-width="2.9" stroke-dasharray="${lift ? '3 3' : '6 5'}"/>`,
  )
}

export function knotArt({ ink, pose, route, x = 25, done = false } = {}) {
  if (!validPose(pose) || !validateInk(ink, 32) || !route || !Array.isArray(route.spans)) return ''
  const [rope, hook] = knotInk(pose)
  const color = INK_COLORS[pose.color]
  const lift = berth(pose, route)
  const occupied = [
    [160, pose.left, 16, 27],
    [320, pose.right, 16, 27],
    [20, 128, 21, 44],
    [460, 116, 21, 57],
  ]
  if (!route.okay) {
    const [end, y] = knotPoint(pose, route.stop)
    occupied.push([end, y + lift, 23, 26])
    if (lift) occupied.push([end, y, 11, 12])
  }
  const cut = cutPoint(rope.points, route)
  if (cut) occupied.push([...cut, 15, 16])
  const charm = hook ? anchor(hook.points, color, occupied) : ''
  const paperArt = inkArt(ink).replace('width="100%"', 'width="480" height="300"')
  const position = boatTransform(pose, done ? route.stop : x)
  return (
    `<svg class="knot-art" viewBox="0 0 480 300" width="100%" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" stroke="none" fill="none" stroke-linejoin="round" stroke-linecap="round" style="display:block">` +
    paperArt +
    docks +
    (route.tooLong ? '' : contacts(pose, route)) +
    strand(rope.points, cut) +
    (route.tooLong ? '' : signs(pose, route, occupied)) +
    charm +
    (done && !route.tooLong ? finish(pose, route, lift) : '') +
    peg('left', 160, pose.left) +
    peg('right', 320, pose.right) +
    `<g data-knot-boat="" transform="${position}">` +
    (done && lift ? group(at(0, lift), boat(color)) : boat(color)) +
    '</g></svg>'
  )
}

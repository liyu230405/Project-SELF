import * as T from 'three'
import { Model, TAU } from './scenery-kit.js'

// The same local coordinates as the close-up (460 × 310), with y up. The
// first 17 units from the soil to the tips do not count as new growth.
const unit = 0.0017
const x = -0.045,
  y = -0.343,
  z = 0.396
export const sillHeight = 1.408
const baseline = 97
const ivory = 0xfff6ca
const clay = 0xda6740
const rulerX = x - 158 * unit
const gauge = (height) => y + unit * (baseline + height)

function symbol(m, face) {
  // Both sides are painted. A half-turn brings the other one to the front.
  m.at(0, 0, 0, face < 0 ? Math.PI : 0, () => {
    m.at(0, 67, 0, 0.55 * face, () => {
      m.orb(0x952f25, 0, 0, 74, 6.4, 6.4, 2)
      m.orb(ivory, 0, 0, 76, 5.6, 5.6, 1.4)
    })
    m.at(0, 40, 0, 0.41 * face, () => {
      if (face > 0) {
        m.orb(ivory, 0, 0, 61, 6, 6, 2)
        for (let i = 0; i < 8; i++) {
          const a = (i * TAU) / 8
          m.box(ivory, 10 * Math.cos(a), 10 * Math.sin(a), 61 + Math.sin(a) * 2.3, 4, 2, 2, 0, 0, a)
        }
      } else {
        m.orb(ivory, 0, 0, 61, 10, 10, 2.8)
        m.orb(clay, -4, 2.2, 63.5, 8, 9, 1.5)
        m.orb(ivory, -6, 2.2, 65, 1.9)
      }
    })
  })
}

function leaf(m, from, height, side, size, tilt, fresh = false) {
  const colors = fresh ? [0xd4e963, 0x9dcb40] : [0x79b449, 0x438b54]
  // Fold the blade along the midrib. The two halves pick up different
  // amounts of sunlight as they turn. Each petiole sits on the actual stem.
  const v = (u, h, d) => [
    from + side * (u * Math.cos(tilt) - h * Math.sin(tilt)) * size,
    baseline + height + (h * Math.cos(tilt) + u * Math.sin(tilt)) * size,
    d * size,
  ]
  const a = v(0, 0, 0),
    b = v(21, 10, 4),
    c = v(46, 17, 0)
  for (const [i, dir] of [1, -1].entries()) {
    const edge = v(17, 10 + dir * 11, dir * -6),
      tip = v(34, 14 + dir * 7, dir * -4)
    m.triangle(colors[i], a, b, edge)
    m.triangle(colors[i], b, tip, edge)
    m.triangle(colors[i], b, c, tip)
  }
  m.rod(fresh ? 0xf5faaf : 0xd3ef89, a, b, 1.1, 4)
  m.rod(fresh ? 0xf5faaf : 0xd3ef89, b, c, 0.85, 4)
}

function seedling(m, { points, height, face }) {
  let before = [0, 80, 0]
  for (const [dx, dy] of points) {
    const end = [dx, baseline + dy, 0]
    m.rod(0x408047, before, end, 3.3, 6)
    before = end
  }
  for (const [i, h] of [0, 34, 69, 103, 132].entries()) {
    if (h && h >= height - 3) break
    const index = points.findIndex((p) => p[1] >= h)
    const [u, v] = points[index]
    const [a, b] = points[index - 1] ?? points[0]
    const dx = index ? a + ((u - a) * (h - b)) / (v - b) : 0
    const spread = i % 2 ? -face : face
    const size = h ? Math.min(1.15, (height - h) / 19) : 0.96
    leaf(m, dx, h, spread, size, i % 2 ? -0.05 : 0.122, h === 0 && height < 15)
    leaf(m, dx, h, -spread, size * 0.83, i % 2 ? 0.19 : -0.105)
  }
  if (height > 2) {
    const size = 0.27 + Math.min(height, 28) / 62
    leaf(m, before[0], height, face, size, 0.4, true)
    leaf(m, before[0], height, -face, size * 0.82, 0.157, true)
  }
}

function pot(m, view) {
  m.glow = 0.134
  m.post(0x923f31, 0, 7, 0, 77, 71, 14, 22)
  m.post(0xffac6b, 0, 15, 0, 77, 77, 3, 22)
  m.post(0x85392c, 0, 17, 0, 72, 72, 2, 22)
  m.post(clay, 0, 40, 0, 66, 53, 50, 22)
  m.post(0x953b30, 0, 56, 0, 68, 65, 6, 22)
  m.post(0xe87848, 0, 69, 0, 74, 74, 20, 22)
  m.post(0xffbc78, 0, 79, 0, 74.5, 74.5, 4, 22)
  m.post(0x5a392d, 0, 81, 0, 66, 66, 2, 22)
  symbol(m, view.face)
  symbol(m, -view.face)
  m.glow = 0.049
  seedling(m, view)
  m.glow = 0
}

function gaugeBoard(m, view, drawing) {
  m.glow = 0.102
  // A shared carrying tray keeps the ruler and its marks with the pot.
  m.box(0x862d25, 109, -8, 0, 275, 15, 158)
  m.box(0xe87a40, 109, -3, 0, 276, 5, 161)
  for (const handle of [58, 243]) m.box(0xffc772, handle, 1, -12, 7, 23, 106)
  m.box(0xc18045, 0, 137, 0, 26, 271, 13)
  m.box(0xffcc7f, 0, 137, 7, 24, 269, 3)
  m.post(0x9a5c3c, 0, 265, 0, 13, 13, 14, 9, 0, Math.PI / 2)
  m.box(0xb47045, 0, 9, 0, 48, 18, 34)
  for (let i = 0; i < 33; i++) m.box(0x764931, 9, baseline + i * 5, 9, i % 2 ? 5 : 10, 1, 2)
  for (const [i, mark] of view.marks.entries()) {
    if (drawing && i === view.marks.length - 1) continue
    m.box(ivory, 0, baseline + mark.height, 11, 34, 5, 3)
    m.box(0x9d3129, 0, baseline + mark.height, 13, 34, 3, 2)
  }
  m.glow = 0
}

function shelf(m) {
  m.glow = 0.105
  m.box(0x824732, 0, y - 0.071, 0.31, 0.83, 0.07, 0.48)
  m.box(0xe9a45b, 0, y - 0.035, 0.31, 0.84, 0.018, 0.49)
  m.box(0xffd78d, 0, y - 0.033, 0.546, 0.855, 0.014, 0.024)
  for (const side of [-1, 1]) {
    m.rod(0x955032, [side * 0.318, y - 0.197, 0.086], [side * 0.318, y - 0.083, 0.441], 0.034)
    m.orb(0xf7cb86, side * 0.319, y - 0.047, 0.549, 0.012)
  }
  m.glow = 0
}

// Keep just one extra batched mesh in play. A projection has no click
// handlers, world references or timers and is released on departure.
export function liveSill(cottage, site, material) {
  let key = '',
    potMesh = null
  function clear() {
    if (!potMesh) return
    potMesh.removeFromParent()
    potMesh.geometry.dispose()
    potMesh = null
    key = ''
  }
  function show(view) {
    if (!view) return clear()
    const fresh = JSON.stringify([view.side, view.face, view.points, view.marks])
    if (key === fresh) return
    clear()
    const m = new Model()
    shelf(m)
    m.at(x, y, z, 0, () => pot(m, view), unit)
    m.at(rulerX, y, z, 0, () => gaugeBoard(m, view, false), unit)
    potMesh = m.mesh(material)
    potMesh.position.set(0.94 * view.side, sillHeight, (site.d - 0.37) / 2 + 0.125)
    potMesh.castShadow = false
    cottage.add(potMesh)
    key = fresh
  }
  return {
    clear,
    show,
    reveal: (visible) => {
      if (potMesh) potMesh.visible = visible
    },
  }
}

function openWindow(m) {
  m.box(0x4e3133, 0, 0, 0, 0.828, 0.842, 0.04)
  m.glow = 0.052
  m.box(0x5e4440, 0, 0, 0.02, 0.718, 0.794, 0.02)
  m.glow = 0.185
  for (const side of [-1, 1]) {
    m.box(0x9b5633, side * 0.36, 0, 0.114, 0.05, 0.81, 0.192)
    m.box(ivory, side * 0.376, 0, 0.208, 0.072, 0.82, 0.045)
    m.box(ivory, 0, side * 0.39, 0.14, 0.824, 0.056, 0.267)
    for (let i = 0; i < 3; i++) {
      const dx = side * (0.31 - 0.021 * i)
      m.box(i % 2 ? 0xd56438 : 0xf58e4f, dx, 0, 0.193, 0.023, 0.716, 0.045)
      m.box(0xffeda4, dx, -0.15, 0.219, 0.023, 0.029, 0.01)
    }
  }
  m.box(0x7a4330, 0, -0.321, 0.225, 0.714, 0.086, 0.019)
  m.glow = 0
  shelf(m)
}

export function tendWindow(shot, root, body, head, eyes, coat, skin, part, arms) {
  const view = shot.sill,
    action = shot.sillAction
  const placing = action === 'placePot',
    turning = action === 'turnPot',
    drawing = action === 'markPot',
    taking = action === 'takePot'
  part(root, 0, 0, 0, openWindow)
  const vessel = part(root, x, y, z, (m) => m.at(0, 0, 0, 0, () => pot(m, view), unit))
  const tray = part(root, rulerX, y, z, (m) => m.at(0, 0, 0, 0, () => gaugeBoard(m, view, drawing), unit))
  const lineY = gauge(view.height)
  const leftEdge = rulerX - 17 * unit
  const line =
    drawing &&
    part(root, leftEdge, lineY, z + 0.022, (m) => {
      m.box(ivory, 17 * unit, 0, 0, 34 * unit, 5 * unit, 3 * unit)
      m.box(0xa43127, 17 * unit, 0, 2 * unit, 34 * unit, 3 * unit, 2 * unit)
    })
  const pencil =
    drawing &&
    part(root, 0, 0, 0, (m) => {
      m.post(0x392834, 0, 0.006, 0, 0.0035, 0.0017, 0.012, 7)
      m.post(0xf8cb85, 0, 0.021, 0, 0.012, 0.0035, 0.021, 7)
      m.post(0xd7583b, 0, 0.113, 0, 0.012, 0.012, 0.164, 7)
      m.post(0xffda85, 0, 0.182, 0, 0.013, 0.013, 0.012, 7)
      m.post(0xf4aaa1, 0, 0.208, 0, 0.012, 0.012, 0.026, 7)
    })
  body.scale.setScalar(0.544)
  head.position.z = -0.107
  part(body, 0, 0, 0, (m) => {
    m.glow = 0.084
    m.orb(coat, 0, 0.595, 0, 0.25, 0.259, 0.179)
    m.rod(skin, [0, 0.752, 0], [0.094, 0.91, -0.054], 0.089)
    m.ring(ivory, 0, 0.788, 0, 0.159, 0.037, Math.PI / 2)
    m.box(ivory, 0, 0.633, 0.169, 0.024, 0.256, 0.022)
    for (const h of [0.564, 0.658, 0.754]) m.orb(0xffbf56, 0, h, 0.189, 0.021)
  })
  const hands = [new T.Vector3(), new T.Vector3()]
  const shaft = new T.Vector3(0.106, -0.075, -0.099).normalize()
  if (drawing) pencil.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), shaft)
  const turnSign = view.points.at(-1)[0] < 0 ? 1 : -1
  function animate(t) {
    const ease = (from, to) => T.MathUtils.smoothstep(t, from, to)
    const reach = placing ? 1 : turning || taking ? ease(0.07, 0.65) : 0
    const release = placing ? ease(1.38, 2.26) : turning ? ease(2.18, 2.94) : 0
    const hold = reach - release
    const lift = placing ? 1 - ease(0.24, 1.26) : taking ? ease(0.71, 1.81) : 0
    const angle = turning ? turnSign * Math.PI * (1 - ease(0.66, 2.09)) : 0
    tray.position.set(rulerX + 0.037 * lift, y + 0.089 * lift, z - 0.033 * lift)
    vessel.position.copy(tray.position)
    vessel.position.x += x - rulerX
    vessel.position.y += 0.009 * Math.sin(Math.abs(angle))
    vessel.rotation.y = angle
    const focus = drawing ? ease(0.07, 0.87) - ease(1.95, 2.87) : hold
    const shift = drawing ? -0.11 * focus : -0.106 * hold
    body.position.set(
      0.109 + shift,
      -0.549 -
        0.04 * hold +
        0.004 * Math.sin(t * 2.47) +
        (drawing ? (0.044 * focus * view.height) / 157.5 : 0),
      0.2,
    )
    head.position.x = 0.107 + 0.092 * focus
    const gaze = drawing ? 0.54 : 0.32 + 0.065 * Math.sin(t * 1.18)
    head.rotation.set(
      0.34 - view.height * 0.0014 + 0.087 * Math.cos(t * 2.43),
      -gaze,
      -0.124 + 0.031 * Math.sin(t * 1.41),
    )
    eyes.scale.y = (t + 0.77) % 3.77 < 0.13 ? 0.09 : 1
    for (const [i, hand] of hands.entries()) {
      const side = i ? 1 : -1
      hand.set(i ? 0.202 : -0.06, -0.292, i ? 0.283 : 0.204)
      if (hold) {
        const gripX = turning ? vessel.position.x + side * 0.148 : tray.position.x + (i ? 257 : 44) * unit
        const gripZ = vessel.position.z - (turning ? 0.033 - side * 0.023 * Math.sin(angle * 4) : 0.075)
        hand.x += (gripX - hand.x) * hold
        hand.y += (vessel.position.y + (turning ? 0.063 : 0.026) - hand.y) * hold
        hand.z += (gripZ - hand.z) * (i ? hold : T.MathUtils.smoothstep(hold, 0.61, 1))
      }
    }
    if (drawing) {
      const stroke = ease(0.9, 1.89)
      const resting = 1 - focus
      line.visible = stroke > 0
      line.scale.x = Math.max(0.0001, stroke)
      pencil.position.set(
        T.MathUtils.lerp(rulerX + 0.122, leftEdge + stroke * 34 * unit, focus),
        lineY + (-0.213 - lineY) * resting,
        z + 0.024 - 0.125 * resting,
      )
      hands[0].copy(pencil.position).addScaledVector(shaft, 0.172)
    }
    // Pin wrists to the real rim or pencil in window coordinates first,
    // then reuse the two-link elbow solver in the small actor's local frame.
    for (const [i, hand] of hands.entries()) arms[i](hand.sub(body.position).divideScalar(body.scale.x))
  }
  return { root, animate }
}

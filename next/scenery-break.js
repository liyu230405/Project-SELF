import * as T from 'three'
import { sites } from './scenery-village.js'

const sides = [-1, 1]
const ivory = 0xffefd0,
  honey = 0xf1b868,
  red = 0xb65339,
  blue = 0x367a80,
  dark = 0x57362e
const wood = 0x965335,
  oak = 0xc47b44,
  denim = 0x375275
const halfPi = Math.PI / 2
const seatTop = 0.258,
  hipY = 0.344

// Separate takes reuse the same chair. The room is a cutaway inside the
// original cottage footprint, with its floor at the top of the foundation.
const room = {
  indoor: true,
  floor: 0.33,
  angle: -0.38,
  elevation: 0.211,
  x: 0.152,
  y: 0.748,
  z: -0.422,
  width: 2.1,
  height: 1.61,
  seat: [0.594, -0.481, -1.126],
  samples: [
    [-1.14, 0.12],
    [-0.91, 0.81],
    [-0.89, 0.22],
    [-0.27, 1.1],
    [0.33, 1.16],
    [0.65, 1.26],
    [0.55, 0.66],
    [0.09, 0.13],
    [0.66, 0.16],
    [1.16, 0.07],
  ],
}
const tableAngle = 0.42
function placeChair(side) {
  const x = side * 0.637,
    z = side * 0.132
  const s = Math.sin(tableAngle),
    c = Math.cos(tableAngle)
  return [x * c + z * s, z * c - x * s, tableAngle - side * halfPi]
}
const atTable = {
  indoor: false,
  dx: -0.18,
  dz: 0.515,
  angle: -0.418,
  elevation: 0.337,
  x: -0.192,
  y: 0.729,
  z: 0.008,
  width: 2.62,
  height: 1.76,
  seat: placeChair(1),
  // In camera space: face, shoulders, tabletop, vacant chair, knees and feet.
  samples: [
    [0.59, 1.13],
    [0.56, 0.65],
    [0, 0.53],
    [-0.61, 0.63],
    [-0.59, 0.24],
    [0.3, 0.33],
    [0.19, 0.09],
  ],
}
export const breakLayout = (pose) => (pose === 'wish' || pose === 'table' ? atTable : room)

export function chair(m, indoor) {
  m.glow = 0.044
  m.orb(0x75412d, 0, 0.007, 0, 0.282, 0.006, 0.247)
  for (const s of sides) {
    for (const z of [-0.176, 0.157]) {
      m.rod(wood, [s * 0.216, 0.006, z * 1.18], [s * 0.195, 0.226, z], 0.032, 7)
      m.orb(dark, s * 0.215, 0.019, z * 1.17, 0.036, 0.016, 0.036)
    }
    m.box(oak, s * 0.205, 0.141, -0.009, 0.034, 0.039, 0.364)
    m.rod(wood, [s * 0.217, 0.2, -0.192], [s * 0.217, 0.672, -0.271], 0.031)
    m.orb(honey, s * 0.217, 0.668, -0.27, 0.038)
    if (indoor) {
      m.box(oak, s * 0.241, 0.297, 0.116, 0.042, 0.149, 0.044)
      m.soft(honey, s * 0.241, 0.369, -0.032, 0.072, 0.036, 0.389)
    }
  }
  m.soft(wood, 0, 0.208, -0.014, 0.487, 0.057, 0.443)
  m.soft(indoor ? red : blue, 0, seatTop - 0.021, 0.002, 0.441, 0.042, 0.38)
  m.soft(oak, 0, 0.6, -0.257, 0.45, 0.116, 0.045, 0, -0.147)
  m.box(honey, 0, 0.622, -0.23, 0.437, 0.009, 0.011)
  for (let i = -1; i <= 1; i++) m.box(wood, i * 0.101, 0.405, -0.226, 0.043, 0.33, 0.034, 0, -0.165)
}

export function readingWindow(m) {
  const cottage = sites.find((s) => s.name === '住处')
  const w = cottage.w - 0.23,
    d = cottage.d - 0.37
  const back = -d / 2,
    sill = 1.23 - room.floor - 0.44
  const h = 2.03 - room.floor
  // Align the opening with the real back window. The island outside,
  // passing weather and night sky remain part of the existing scene.
  m.glow = 0.043
  m.box(wood, 0, -room.floor / 2 - 0.018, 0, w + 0.09, room.floor - 0.047, d + 0.072)
  for (let i = 0; i < 12; i++) {
    m.box(i % 2 ? 0xd59658 : 0xdca365, 0, -0.031, ((i - 5.5) * d) / 12, w, 0.034, d / 12 - 0.004)
  }
  m.box(honey, 0, -0.049, d / 2, w + 0.111, 0.077, 0.092)
  m.box(0xf5da9f, 0, sill / 2, back, w, sill, 0.103)
  m.box(0xffe5ad, 0, (h + sill + 0.88) / 2, back, w, h - sill - 0.88, 0.103)
  for (const side of sides) {
    m.box(0xffe5ad, (side * (w + 1.03)) / 4, sill + 0.44, back, (w - 1.03) / 2, 0.88, 0.103)
    m.box(wood, side * (w / 2 - 0.043), h / 2, back + 0.054, 0.133, h, 0.145)
    m.box(wood, side * 0.536, sill + 0.44, back + 0.057, 0.063, 0.973, 0.087)
    m.box(0xffdd89, side * 0.496, sill + 0.44, back + 0.097, 0.03, 0.866, 0.043)
    for (let i = 0; i < 4; i++) {
      const x = side * (0.505 + i * 0.048)
      m.box(i % 2 ? 0xb95536 : 0xe77c43, x, sill + 0.487, back + 0.15 - i * 0.009, 0.06, 1.03, 0.045)
      m.box(ivory, x, sill + 0.25, back + 0.176 - i * 0.009, 0.055, 0.044, 0.013)
    }
  }
  // Cut the two camera-side walls away. Retain the far window and trim.
  const wall = w / 2
  m.box(0xf5da9f, wall, 0.22, 0, 0.086, 0.44, d)
  m.box(0xf5da9f, wall, (h + 1.34) / 2, 0, 0.086, h - 1.34, d)
  for (const edge of sides) m.box(0xf5da9f, wall, 0.89, (edge * (d + 0.82)) / 4, 0.086, 0.9, (d - 0.82) / 2)
  m.box(honey, wall, 0.89, 0, 0.065, 0.9, 0.051)
  m.box(honey, wall, 0.89, 0, 0.065, 0.051, 0.82)
  m.box(honey, wall, h, 0, 0.134, 0.082, d + 0.08)
  m.box(wood, wall, h / 2, d / 2, 0.117, h + 0.074, 0.106)
  m.box(blue, wall - 0.05, 0.215, 0, 0.023, 0.43, d)
  m.box(wood, wall - 0.062, 0.445, 0, 0.044, 0.044, d)
  m.box(blue, 0, 0.188, back + 0.07, w, 0.376, 0.034)
  for (let i = 0; i < 18; i++) m.box(0x53989a, ((i - 8.5) * w) / 18, 0.189, back + 0.092, 0.012, 0.369, 0.02)
  m.box(wood, 0, 0.4, back + 0.09, w, 0.051, 0.057)
  m.box(wood, 0, sill + 0.91, back + 0.077, 1.187, 0.079, 0.128)
  m.box(wood, 0, sill, back + 0.1, 1.253, 0.073, 0.21)
  m.box(honey, 0, sill + 0.034, back + 0.1, 1.284, 0.025, 0.225)
  m.box(0xf5dda7, 0, sill + 0.44, back, 0.044, 0.89, 0.068)
  m.box(0xf5dda7, 0, sill + 0.5, back, 1.034, 0.04, 0.067)
  m.box(wood, 0, h - 0.055, back + 0.029, w, 0.124, 0.136)
  m.rod(wood, [-0.79, sill + 1.015, back + 0.149], [0.79, sill + 1.015, back + 0.149], 0.025)
  for (const s of sides) m.orb(honey, s * 0.793, sill + 1.015, back + 0.149, 0.043)
  // Weave, foot shadows and lamp belong to the room, with no props from
  // the current inventory, project, household or windowsill.
  for (const [color, dy, r] of [
    [red, -0.012, 0.864],
    [honey, -0.009, 0.825],
    [red, -0.006, 0.789],
    [0xca7448, -0.003, 0.672],
  ])
    m.post(color, 0.194, dy, -0.056, r, r, 0.006, 32)
  m.at(-0.581, 0, -0.655, 0, () => {
    for (const s of sides) {
      m.box(wood, s * 0.131, 0.196, 0, 0.052, 0.381, 0.24)
      m.box(honey, s * 0.131, 0.054, 0, 0.06, 0.035, 0.252)
    }
    m.soft(oak, 0, 0.392, 0, 0.42, 0.057, 0.351)
    m.post(dark, 0, 0.441, 0, 0.082, 0.124, 0.043, 14)
    m.post(blue, 0, 0.53, 0, 0.061, 0.113, 0.155, 14)
    m.post(honey, 0, 0.623, 0, 0.068, 0.059, 0.04)
    m.glow = 1.15
    m.post(0xffe693, 0, 0.741, 0, 0.114, 0.167, 0.209, 16)
    m.glow = 0.14
    m.post(red, 0, 0.647, 0, 0.169, 0.17, 0.022, 16)
    m.post(honey, 0, 0.846, 0, 0.12, 0.124, 0.016, 16)
  })
}

function longTable(m) {
  const [x, z, angle] = placeChair(-1)
  m.at(x, 0, z, angle, () => chair(m, false))
  m.at(0, 0, 0, tableAngle, () => {
    m.glow = 0.047
    for (const s of sides) {
      for (const q of sides) {
        m.box(wood, s * 0.267, 0.235, q * 0.689, 0.084, 0.468, 0.073)
        m.box(honey, s * 0.267, 0.048, q * 0.689, 0.093, 0.049, 0.08)
      }
      m.box(oak, 0, 0.152, s * 0.69, 0.553, 0.077, 0.064)
      m.box(wood, s * 0.269, 0.431, 0, 0.076, 0.065, 1.495)
    }
    m.soft(wood, 0, 0.479, 0, 0.696, 0.069, 1.735)
    for (let i = -1; i <= 1; i++) m.box(i ? 0xe6a360 : honey, i * 0.241, 0.515, 0, 0.238, 0.039, 1.784)
    m.box(ivory, 0, 0.537, 0, 0.209, 0.008, 1.803)
    for (const s of sides) {
      m.box(red, s * 0.077, 0.543, 0, 0.023, 0.007, 1.8)
      m.box(red, s * 0.048, 0.543, 0, 0.008, 0.007, 1.8)
      m.box(ivory, 0, 0.443, s * 0.9, 0.21, 0.194, 0.013)
      for (const x of [-0.076, 0.076]) m.box(red, x, 0.443, s * 0.908, 0.024, 0.19, 0.009)
      for (let i = -2; i <= 2; i++) m.box(honey, i * 0.041, 0.34, s * 0.898, 0.02, 0.036, 0.01)
    }
  })
}

function seatedLegs(m) {
  // The cushion meets the hip. Front and rear feet touch the same floor.
  m.orb(denim, 0, hipY, 0, 0.184, 0.092, 0.144)
  for (const side of sides) {
    const knee = [side * 0.119, 0.328, 0.24]
    m.rod(denim, [side * 0.094, hipY, 0.019], knee, 0.081, 9)
    m.orb(denim, ...knee, 0.081)
    m.rod(denim, knee, [side * 0.127, 0.089, 0.294], 0.072, 9)
    m.orb(0x834931, side * 0.127, 0.082, 0.34, 0.093, 0.078, 0.133, side * 0.053)
    m.orb(ivory, side * 0.127, 0.026, 0.34, 0.093, 0.026, 0.138, side * 0.053)
  }
}

function cupShape(m) {
  // Local origin is the point on the lip which touches the mouth.
  m.glow = 0.083
  m.post(0x377889, 0, -0.075, 0.082, 0.082, 0.061, 0.146, 16)
  m.post(0x56aaa4, 0, -0.022, 0.082, 0.083, 0.081, 0.038, 16)
  m.post(honey, 0, -0.044, 0.082, 0.079, 0.078, 0.011, 16)
  m.post(0x88bed0, 0, 0.001, 0.082, 0.08, 0.08, 0.006, 16)
  m.ring(ivory, 0, 0, 0.082, 0.082, 0.007, halfPi)
}

// Both chairs use the same hip, leg lengths and joint pivot. Prop
// targets live in seat coordinates. The inverse takes them to the arms.
export function seatActor(seated, body, coat, skin, part) {
  part(seated, 0, 0, 0, seatedLegs)
  part(body, 0, 0, 0, (m) => {
    m.orb(coat, 0, 0.603, 0, 0.205, 0.244, 0.179)
    m.post(coat, 0, 0.518, 0, 0.197, 0.203, 0.225, 13)
    m.post(skin, 0, 0.841, 0, 0.098, 0.114, 0.126)
    m.ring(ivory, 0, 0.793, 0, 0.145, 0.035, halfPi)
    m.box(ivory, 0, 0.59, 0.187, 0.024, 0.296, 0.022, 0, -0.076)
    for (const h of [0.518, 0.601, 0.692]) m.orb(honey, 0, h, 0.203, 0.017)
  })
  const hip = new T.Vector3(0, 0.381, 0)
  const local = new T.Matrix4()
  return (lean, twist, roll) => {
    body.rotation.set(lean, twist, roll, 'YXZ')
    body.position.copy(hip).applyQuaternion(body.quaternion).negate()
    body.position.y += hipY
    body.updateMatrix()
    return local.copy(body.matrix).invert()
  }
}

export function seatedBreak(pose, { root, body, head, eyes, mouth, skin, coat, part, arms }) {
  const layout = breakLayout(pose)
  const {
    indoor,
    seat: [x, z, yaw],
  } = layout
  const water = pose === 'water',
    easeBack = pose === 'helped',
    tense = pose === 'cost',
    watchDoor = pose === 'wish'
  const seated = new T.Group()
  seated.position.set(x, 0, z)
  seated.rotation.y = yaw
  root.add(seated)
  seated.add(body)
  part(root, 0, 0, 0, (m) => {
    if (indoor) readingWindow(m)
    else longTable(m)
    m.at(x, 0, z, yaw, () => chair(m, indoor))
  })
  const sit = seatActor(seated, body, coat, skin, part)
  const cup = water && part(body, 0, 0, 0, cupShape)
  // On hardware with shadow maps, sunlight shadows may have been baked
  // before the cottage roof was cut away. Light the room independently.
  if (indoor)
    root.traverse((obj) => {
      if (obj.isMesh) obj.receiveShadow = false
    })
  const rest = new T.Vector3(0, 0.625, 0.229)
  const lip = new T.Vector3()
  const hands = [new T.Vector3(), new T.Vector3()]
  function animate(t) {
    const ease = (a, b) => T.MathUtils.smoothstep(t, a, b)
    const breath = Math.sin(2.18 * t)
    const settle = easeBack ? ease(0.18, 1.82) : 0
    const worry = tense ? ease(0.11, 0.99) : 0
    const turn = watchDoor ? ease(0.28, 1.53) - ease(2.48, 4.05) : 0
    const sip = water ? ease(0.96, 1.59) - ease(2.13, 2.58) : 0
    const reach = water ? ease(0.21, 0.94) - ease(2.62, 3.44) : 0
    const lean = 0.085 + 0.013 * breath + 0.233 * worry - 0.236 * settle - 0.051 * turn
    const twist = -0.219 * turn
    const local = sit(lean, twist, -0.021 * worry)
    const gaze = water ? 0 : -0.064 + 0.081 * Math.sin(1.6 * t) * (1 - turn) - 0.842 * turn - 0.292 * settle
    const nod = water ? 0.236 - 0.07 * sip : 0.028 + 0.029 * breath + 0.172 * worry - 0.193 * settle
    head.rotation.set(nod, gaze, -0.057 * settle - 0.088 * worry, 'YXZ')
    const blink = (t + 1.18) % 4.83 < 0.125
    eyes.scale.y = blink ? 0.07 : easeBack && t > 1.07 && t < 2.27 ? 0.11 : tense ? 0.67 : 1
    mouth.rotation.z = tense ? Math.PI : 0
    mouth.scale.y = water ? 0.21 : tense ? 0.78 : 1
    if (water) {
      lip.copy(mouth.position).applyQuaternion(head.quaternion).add(head.position)
      cup.position.lerpVectors(rest, lip, reach)
      cup.rotation.x = -0.342 * sip
    }
    for (const [i, hand] of hands.entries()) {
      const s = i ? 1 : -1
      if (water) {
        hand
          .set(s * 0.123, -0.067, 0.036)
          .applyQuaternion(cup.quaternion)
          .add(cup.position)
      } else {
        if (indoor) {
          const fidget = 0.011 * worry * Math.sin(6.2 * t)
          hand.set(
            s * (0.138 + 0.095 * settle - 0.059 * worry),
            0.479 - 0.024 * settle + 0.029 * worry + s * fidget,
            0.207 - 0.087 * settle + 0.073 * worry + s * fidget,
          )
        } else {
          hand.set(s * (0.178 + 0.043 * turn), 0.611 + 0.004 * breath, 0.33 + 0.016 * s * turn)
        }
        hand.applyMatrix4(local)
      }
      arms[i](hand)
    }
  }
  return { root, animate }
}

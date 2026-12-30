import * as T from 'three'
import { indoors } from './bread-frame.js'
import { chair, readingWindow, seatActor } from './scenery-break.js'
import { sites } from './scenery-village.js'

// The exposure falls on the action, before the parcel drops below the
// rim of the bag, the bite is swallowed or the scraps go into the bin.
export const breadStill = { save: 1.14, warm: 0.87, milk: 1.12, toast: 1.12, other: 1.06, late: 1.06 }
export const breadLayout = {
  angle: -0.122,
  elevation: 0.343,
  width: 1.53,
  height: 1.52,
  y: 1.051,
  z: 0.234,
  samples: [
    [0, 1.49],
    [-0.28, 1.26],
    [0.28, 1.26],
    [0.03, 1.016, 0.34],
    [-0.25, 0.79, 0.34],
    [0.26, 0.79, 0.34],
    [-0.41, 0.55, 0.55],
    [0, 0.61, 0.55],
    [0.46, 0.55, 0.55],
  ],
}

// The table is in the recorded room, on the sand or by the pier/plots.
// No travel to the place of the original supper is implied.
const inset = 0.18
export function breadMark(site) {
  if (indoors(site.name)) return [site.x, site.z - inset, 0.281]
  const [x, z] = site.door
  return [x, z + 0.29, 0]
}

const oak = 0xb46c42,
  wood = 0x754433,
  shadow = 0x77422b,
  ivory = 0xfff5d4
const teal = 0x3e8d80,
  blue = 0x208980,
  gold = 0xf3b960,
  paper = 0xd89a59
const halfPi = Math.PI / 2,
  top = 0.54
const sides = [-1, 1]
const unit = new T.Matrix4()

function bakeryWindow(m) {
  const shop = sites.find((s) => s.name === '面包店')
  const w = shop.w - 0.23,
    d = shop.d - 0.77,
    back = -d / 2
  m.glow = 0.05
  m.box(wood, 0, -0.17, 0, w, 0.292, d)
  for (let i = -4; i <= 4; i++) m.box(i % 2 ? oak : 0xd99752, 0, -0.013, (i * d) / 9, w, 0.026, d / 9 - 0.004)
  m.box(0xffe19d, 0, 0.23, back, w, 0.46, 0.1)
  m.box(0xffe19d, 0, 1.52, back, w, 0.361, 0.1)
  for (const s of sides) {
    m.box(0xffe19d, (s * (w + 1.03)) / 4, 0.9, back, (w - 1.03) / 2, 0.88, 0.1)
    m.box(wood, s * 0.531, 0.9, back + 0.065, 0.067, 0.948, 0.115)
    m.box(wood, s * (w / 2 - 0.06), 0.85, back + 0.054, 0.115, 1.7, 0.122)
    m.box(teal, s * (w / 2 - 0.06), 0.365, 0, 0.119, 0.73, d)
    // Two hanging paddles echo the bakery sign outside.
    const x = s * 0.883
    m.box(wood, x, 1.016, back + 0.118, 0.041, 0.39, 0.041)
    m.soft(oak, x, 0.882, back + 0.144, 0.204, 0.278, 0.038)
    m.orb(gold, x, 0.875, back + 0.176, 0.085, 0.045, 0.016, 0, 0, 0.24)
  }
  m.box(teal, 0, 0.216, back + 0.05, w, 0.43, 0.095)
  m.box(wood, 0, 0.439, back + 0.075, w, 0.048, 0.172)
  m.box(oak, 0, 0.479, back + 0.086, w, 0.053, 0.225)
  m.box(ivory, 0, 0.89, back, 0.04, 0.903, 0.05)
  m.box(ivory, 0, 0.909, back, 1.058, 0.057, 0.052)
  m.box(wood, 0, 1.33, back + 0.063, w, 0.067, 0.17)
  for (let i = -8; i <= 8; i++) {
    const color = i % 2 ? ivory : 0xc85236
    m.box(color, (i * w) / 17, 1.361, back + 0.178, w / 17, 0.214, 0.05)
    m.orb(color, (i * w) / 17, 1.264, back + 0.178, w / 34, 0.055, 0.025)
  }
}

function table(m) {
  chair(m, false)
  for (const s of sides) {
    for (const z of [0.359, 0.724]) m.box(wood, s * 0.592, 0.232, z, 0.08, 0.464, 0.081)
    m.box(oak, s * 0.59, 0.184, 0.54, 0.058, 0.063, 0.41)
  }
  m.soft(wood, 0, 0.453, 0.543, 1.307, 0.068, 0.456)
  for (let i = -1; i <= 1; i++)
    m.box(i ? 0xe1a15f : 0xe9ad67, 0, 0.506, 0.543 + i * 0.164, 1.404, 0.046, 0.161)
  m.box(teal, -0.345, 0.534, 0.543, 0.318, 0.012, 0.493)
  m.box(teal, -0.345, 0.437, 0.792, 0.318, 0.203, 0.013)
  for (const s of sides)
    for (const edge of [0.116, 0.136]) {
      const x = -0.345 + s * edge
      m.box(ivory, x, 0.54, 0.543, 0.008, 0.003, 0.493)
      m.box(ivory, x, 0.437, 0.799, 0.008, 0.203, 0.003)
    }
}

function plate(m) {
  m.glow = 0.072
  m.post(0x30716d, 0, 0.002, 0, 0.139, 0.145, 0.004, 22)
  m.post(ivory, 0, 0.018, 0, 0.17, 0.11, 0.025, 22)
  m.ring(ivory, 0, 0.026, 0, 0.161, 0.014, halfPi)
  m.ring(0x398b7d, 0, 0.034, 0, 0.151, 0.005, halfPi)
}

// Hollow vessels let a hand lower the corner past the rim.
const vessel = (points) =>
  new T.LatheGeometry(
    points.map((p) => new T.Vector2(...p)),
    24,
  )
const bowlProfile = vessel([
  [0, 0],
  [0.088, 0],
  [0.142, 0.055],
  [0.166, 0.124],
  [0.152, 0.124],
  [0.136, 0.075],
  [0.107, 0.043],
  [0, 0.033],
])
const binProfile = vessel([
  [0, 0],
  [0.124, 0],
  [0.151, 0.185],
  [0.14, 0.185],
  [0.109, 0.022],
  [0, 0.022],
])
const soupLevel = (soup, low) => (low && soup === 'potato' ? 0.076 : 0.108)
function bowl(m, soup, low = false) {
  m.glow = 0.082
  m.post(shadow, 0, 0.002, 0, 0.108, 0.116, 0.004, 22)
  m.add(bowlProfile, teal, unit)
  m.ring(ivory, 0, 0.124, 0, 0.161, 0.01, halfPi)
  m.ring(gold, 0, 0.098, 0, 0.156, 0.004, halfPi)
  // 'other' records a different breakfast. Keep the lid on instead
  // of illustrating an unrecorded dish with a bowl of last night's soup.
  if (!soup) {
    m.orb(ivory, 0, 0.133, 0, 0.165, 0.044, 0.165)
    m.post(teal, 0, 0.184, 0, 0.035, 0.024, 0.028)
    return
  }
  const broth = soup === 'broth'
  const level = soupLevel(soup, low)
  const r = low && !broth ? 0.137 : 0.148
  m.glow = 0.19
  m.post(broth ? 0xd78a33 : 0xffe191, 0, level - 0.006, 0, r, r - 0.005, 0.012, 24)
  for (const [x, z] of [
    [0.061, -0.023],
    [0.085, 0.003],
    [-0.071, 0.058],
  ]) {
    m.orb(broth ? 0x79a03d : 0xe0a750, x, level + 0.001, z, 0.013, 0.003, 0.008)
  }
}

function glass(m) {
  m.glow = 0.166
  m.post(shadow, 0, 0.002, 0, 0.072, 0.076, 0.004, 20)
  m.post(0xb4d7d1, 0, 0.108, 0, 0.087, 0.064, 0.212, 20)
  m.post(0xfffae2, 0, 0.098, 0, 0.086, 0.068, 0.165, 20)
  m.post(0xfffae2, 0, 0.211, 0, 0.081, 0.079, 0.009, 20)
  m.ring(0x9bc5c6, 0, 0.216, 0, 0.085, 0.007, halfPi)
  m.rod(0xffffff, [-0.038, 0.046, 0.062], [-0.041, 0.196, 0.076], 0.006)
}

function stamp(m, x, y, z, flat = false) {
  const ink = 0x955538
  const dot = (a, b) => (flat ? [x + a, y, z - b] : [x + a, y + b, z])
  m.rod(ink, dot(0, 0), dot(-0.006, 0.058), 0.0023)
  for (const s of sides)
    for (let i = 0; i < 3; i++)
      m.orb(
        ink,
        ...dot(s * 0.008 - i * 0.002, 0.017 + i * 0.012),
        0.005,
        flat ? 0.003 : 0.011,
        flat ? 0.011 : 0.003,
        flat ? -s * 0.83 : 0,
        0,
        flat ? 0 : -s * 0.83,
      )
}

function wrapper(m, folded) {
  const depth = folded ? 0.159 : 0.267
  m.glow = 0.117
  m.box(paper, 0, 0.005, 0, 0.314, 0.009, depth)
  m.box(0xf7c079, 0, 0.01, 0, 0.266, 0.004, depth - 0.015)
  m.box(paper, 0, 0.019, depth * 0.45, 0.301, 0.007, 0.033, 0, -0.35)
  for (const s of sides) m.box(0xffd391, s * 0.132, 0.014, 0, 0.005, 0.004, depth)
  m.ring(blue, -0.072, 0.018, 0.022, 0.047, 0.006, halfPi)
  m.rod(blue, [-0.133, 0.019, 0.066], [-0.023, 0.019, -0.016], 0.005)
  stamp(m, 0.086, 0.014, 0.035, true)
}

function packet(m) {
  m.glow = 0.117
  m.soft(paper, 0, 0, 0, 0.219, 0.133, 0.103)
  m.soft(0xefb36c, 0, 0.016, 0.052, 0.19, 0.068, 0.007)
  stamp(m, 0.067, -0.04, 0.057)
  m.glow = 0.027
  m.box(blue, 0, 0, 0, 0.014, 0.137, 0.12)
  m.box(blue, 0, 0, 0, 0.224, 0.014, 0.12)
  for (const s of sides) {
    m.ring(blue, s * 0.029, 0.017, 0.065, 0.024, 0.006)
    m.rod(blue, [0, 0, 0.067], [s * 0.039, -0.036, 0.059], 0.006)
  }
  m.orb(0x31726b, 0, 0, 0.067, 0.016)
}

function tote(m) {
  const bag = 0xe5cca1
  m.glow = 0.091
  m.box(wood, 0, 0.004, 0, 0.358, 0.009, 0.202)
  for (const s of sides) {
    m.box(bag, s * 0.175, 0.092, 0, 0.013, 0.184, 0.21)
    m.box(bag, 0, 0.092, s * 0.1, 0.36, 0.184, 0.013)
    m.box(0xc4996a, 0, 0.165, s * 0.108, 0.36, 0.007, 0.005)
    m.rod(oak, [s * 0.09, 0.164, 0.11], [s * 0.034, 0.069, 0.138], 0.011)
    m.orb(gold, s * 0.091, 0.166, 0.12, 0.013)
  }
  m.rod(oak, [-0.035, 0.069, 0.138], [0.035, 0.069, 0.138], 0.011)
}

function compost(m) {
  const green = 0x61845b,
    straw = 0xffebae
  m.glow = 0.041
  m.post(0x2c6560, 0, 0.002, 0, 0.13, 0.136, 0.004, 22)
  m.add(binProfile, green, unit)
  m.ring(green, 0, 0.189, 0, 0.151, 0.015, halfPi)
  m.ring(gold, 0, 0.145, 0, 0.146, 0.005, halfPi)
  m.post(straw, 0, 0.102, 0.145, 0.065, 0.065, 0.009, 22, 0, 1.422)
  m.rod(green, [-0.015, 0.067, 0.147], [0.01, 0.122, 0.16], 0.004)
  for (const s of sides) m.orb(green, s * 0.018, 0.112 + s * 0.011, 0.16, 0.015, 0.03, 0.005, 0, 0, -s * 0.72)
}

// A single torn piece. Its local origin is the end which meets the
// soup or lips. The hand holds the crust at the other end.
const outline = new T.Shape()
outline.moveTo(-0.156, -0.018)
outline.bezierCurveTo(-0.172, 0.082, -0.036, 0.092, -0.002, 0.013)
outline.lineTo(-0.009, -0.004)
outline.lineTo(-0.003, -0.021)
outline.quadraticCurveTo(-0.064, -0.034, -0.156, -0.018)
const crust = new T.ExtrudeGeometry(outline, {
  depth: 0.059,
  bevelSize: 0.004,
  bevelThickness: 0.006,
  bevelSegments: 2,
  curveSegments: 7,
}).translate(0, 0, -0.0295)
function corner(m, toasted) {
  m.glow = 0.123
  m.add(crust, toasted ? 0xa64d22 : 0xd9822e, unit)
  m.add(
    crust,
    toasted ? 0xfab555 : 0xffdf97,
    new T.Matrix4().makeScale(0.89, 0.78, 0.1).setPosition(-0.007, 0.001, 0.034),
  )
  m.glow = 0.071
  if (toasted)
    for (let i = 0; i < 3; i++)
      m.box(0x9c502c, -0.107 + i * 0.028, 0.012, 0.039, 0.01, 0.051, 0.004, 0, 0, -0.208)
  else
    for (const [x, y, r] of [
      [-0.103, 0.022, 0.008],
      [-0.068, -0.004, 0.006],
      [-0.054, 0.01, 0.009],
      [-0.03, 0.003, 0.004],
    ]) {
      m.orb(0xd08744, x, y, 0.038, r, r * 1.3, 0.004, 0, 0, -0.36)
    }
}

function setting(m, stage, soup) {
  m.glow = 0.088
  if (stage === 'warm' || stage === 'save') {
    const pack = stage === 'save'
    m.at(pack ? -0.479 : -0.246, top, 0.477, 0, plate)
    m.at(pack ? 0.301 : 0.181, top - 0.011, 0.455, 0, () => bowl(m, soup, !pack))
    if (pack) m.at(-0.105, top - 0.011, 0.442, 0, tote)
    return
  }
  const late = stage === 'late'
  if (late || stage === 'other') {
    m.at(-0.261, top, 0.46, 0, compost)
    if (!late) m.at(0.336, top - 0.011, 0.463, 0, () => bowl(m))
    m.at(
      late ? 0.171 : 0.033,
      top - 0.011,
      late ? 0.401 : 0.621,
      0.084,
      () => wrapper(m, late),
      late ? 1 : 0.785,
    )
  } else {
    m.at(-0.351, top, 0.478, 0, plate)
    m.at(-0.007, top - 0.011, 0.541, -0.039, () => wrapper(m, false))
    if (stage === 'milk') m.at(0.25, top - 0.011, 0.386, 0, glass)
  }
}

export function seatedMeal({ bread, cast }, { root, body, head, eyes, mouth, coat, skin, part, arms }) {
  const { stage, soup } = bread
  const { place } = cast[0]
  const pack = stage === 'save',
    discard = stage === 'other' || stage === 'late',
    warm = stage === 'warm'
  const sit = seatActor(root, body, coat, skin, part)
  part(root, 0, 0, 0, (m) => {
    if (indoors(place)) m.at(0, 0, inset, 0, place === '住处' ? readingWindow : bakeryWindow)
    table(m)
    setting(m, stage, soup)
  })
  const held = part(root, 0, 0, 0, pack ? packet : (m) => corner(m, stage === 'toast'))
  const crumbs =
    stage === 'toast' &&
    place === '面包店' &&
    part(root, 0, 0, 0, (m) => {
      for (const [x, z] of [
        [-0.024, 0.018],
        [0.036, 0.018],
        [0.006, 0.052],
        [0.016, -0.017],
      ])
        m.stone(0xb35a21, x, 0, z, 0.009, 0.006, 0.007)
    })
  // The roof was in the static shadow map before this room was opened.
  // Keep a little fill light on the hands at dawn, even by the sea.
  if (indoors(place)) {
    root.traverse((o) => {
      if (o.isMesh) o.receiveShadow = false
    })
  }
  const tableLight = new T.PointLight(indoors(place) ? 0xfff1d9 : 0xe1f1ff, 0, 3.5)
  tableLight.position.set(-0.152, 1.784, 1.78)
  root.add(tableLight)

  const right = new T.Vector3(),
    left = new T.Vector3()
  const lip = new T.Vector3(),
    rest = new T.Vector3(-0.344, 0.641, 0.237)
  const prop = held.position
  function animate(t) {
    const ease = (a, b) => T.MathUtils.smoothstep(t, a, b)
    const breath = Math.sin(t * 2.165)
    const reach = ease(0.09, 0.77),
      settle = ease(2.67, 3.26)
    const lean = 0.089 + 0.035 * (reach - settle) + 0.007 * breath
    const local = sit(lean, 0, 0)
    const bite = t - (warm ? 1.04 : 0)
    const eating = !pack && !discard
    const lift = eating ? T.MathUtils.smoothstep(bite, 0.21, 1.033) : 0
    const chew = eating ? T.MathUtils.smoothstep(bite, 1.25, 1.62) : 0
    const gaze = warm ? 0.173 * reach - 0.342 * lift : pack ? -0.091 : -0.195
    head.rotation.set(0.165 + 0.007 * breath - 0.047 * lift - 0.073 * settle, gaze * (1 - settle), 0, 'YXZ')
    eyes.scale.y = (t + 1.27) % 4.25 < 0.12 ? 0.08 : 1
    mouth.scale.y = 1 - 0.86 * (lift - chew)
    if (pack) {
      left.set(0.118, 0.705, 0.36)
      const down = ease(0.92, 1.51),
        release = ease(1.48, 1.677)
      prop.set(
        -0.188 + 0.083 * reach,
        0.782 + 0.019 * Math.sin(Math.PI * reach) - 0.036 * down - 0.14 * release,
        0.421 + 0.021 * reach,
      )
      held.rotation.set(-0.114 * (1 - down), 0, 0.143 * (1 - reach))
      right.set(-0.145, 0.041, -0.045).applyQuaternion(held.quaternion).add(prop)
      right.y += 0.14 * release
    } else if (discard) {
      left.set(0.131, 0.646, 0.319)
      const lower = ease(0.77, 1.25),
        drop = ease(1.23, 1.48)
      prop.set(-0.188 + 0.011 * reach, 0.823 - 0.034 * lower - 0.201 * drop, 0.426 + 0.015 * reach)
      held.rotation.set(-0.1, 0, -0.046 - 0.267 * lower)
      held.visible = prop.y > top + 0.097
      right.set(-0.16, 0.007, -0.021).applyQuaternion(held.quaternion).add(prop)
      right.y += 0.201 * drop
    } else {
      if (warm) left.set(0.376, 0.633, 0.359)
      else if (stage === 'milk') left.set(0.374, 0.656, 0.333)
      else left.set(0.238, 0.653, 0.301)
      // Cross the rim, dip to the level of the soup, then turn the
      // wrist before lifting the corner past the chin.
      const dip = warm ? ease(0.34, 0.832) * (1 - ease(1.051, 1.45)) : 0
      const sweep = warm ? ease(0.09, 0.589) * (1 - lift) : 0
      const turn = warm ? ease(0.09, 0.589) * (1 - ease(1.098, 1.464)) : 0
      const arc = warm
        ? 0.021 * Math.sin(Math.PI * ease(0.03, 1.776)) + 0.012 * Math.sin(Math.PI * ease(0.06, 0.936))
        : 0
      const level = top - 0.011 + soupLevel(soup, true)
      prop.set(-0.091 + 0.169 * sweep, 0.745 + (level - 0.745) * dip, 0.394 + 0.032 * sweep + arc)
      lip.copy(mouth.position).applyQuaternion(head.quaternion).add(head.position).applyMatrix4(body.matrix)
      prop.lerp(lip, lift)
      held.rotation.set(-0.123, 0, -0.142 - 0.592 * turn + 0.603 * lift)
      held.scale.setScalar(1 - 0.642 * chew)
      held.visible = chew < 1
      if (crumbs) {
        const fall = T.MathUtils.clamp((bite - 1.218) / 0.311, 0, 1)
        crumbs.visible = fall > 0
        crumbs.position.set(-0.062 + 0.028 * fall, 0.858 - 0.311 * fall * fall, 0.423 + 0.088 * fall)
      }
      right
        .set(-0.159 + 0.041 * chew, -0.017 - 0.021 * chew, 0.024 * lift - 0.02 * sweep)
        .applyQuaternion(held.quaternion)
        .add(prop)
    }
    const retreat = pack
      ? ease(1.73, 2.478)
      : discard
        ? ease(1.53, 2.37)
        : T.MathUtils.smoothstep(bite, 1.624, 2.24)
    right.lerp(rest, retreat)
    if (pack || discard) right.y += 0.067 * Math.sin(Math.PI * retreat)
    arms[0](right.applyMatrix4(local))
    arms[1](left.applyMatrix4(local))
  }
  return { root, animate, tableLight }
}

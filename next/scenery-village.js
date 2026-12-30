import { Model, TAU } from './scenery-kit.js'

// The anchor of a destination is the walkable point in front of its facade.
// The footprint is also used by the navigation grid and camera cutaways.
export const sites = [
  { name: '住处', x: -4.9, z: -0.75, w: 3.1, d: 2.6, h: 3.5, door: [-4.9, 1.35] },
  { name: '工坊', x: -9.3, z: 0.42, w: 2.65, d: 2.3, h: 3.0, door: [-9.3, 2.52] },
  { name: '图书馆', x: -3.7, z: -5.8, w: 3.08, d: 2.36, h: 3.75, door: [-3.7, -3.8] },
  { name: '电台', x: -8.12, z: -4.7, w: 2.36, d: 1.86, h: 3.3, door: [-8.12, -3.0] },
  { name: '菜园', x: 0.75, z: -5.62, w: 3.12, d: 2.58, h: 1.45, door: [0.75, -3.65] },
  { name: '灯塔', x: 6.32, z: -4.84, w: 2.25, d: 2.25, h: 5.75, door: [6.32, -3.0] },
  { name: '面包店', x: 3.65, z: -0.68, w: 3.25, d: 2.65, h: 3.48, door: [3.65, 1.55] },
  { name: '潮汐站', x: 9.55, z: 0.44, w: 2.32, d: 2.1, h: 1.95, door: [9.55, 2.22] },
  { name: '海边', x: -5.58, z: 6.31, w: 1.42, d: 1.45, h: 1.75, door: [-4.0, 6.32] },
  { name: '码头', x: 0, z: 11.72, w: 0, d: 0, h: 0.85, door: [0, 11.72] },
]

const oak = 0xb57040,
  pine = 0xe1a760,
  bark = 0x744435,
  cream = 0xfff1ca
const teal = 0x347d81,
  iron = 0x38485a,
  coral = 0xe75539,
  gold = 0xffb63c
const glass = 0x72c0c6,
  moss = 0x659846,
  halfPi = Math.PI / 2

export function paletteFor(seed) {
  const choices = [
    { roof: 0xe26040, trim: 0x268889, radio: 0x578ba7, canopy: 0xf06b47, grass: '#a9cf68' },
    { roof: 0x357f9d, trim: 0x45769d, radio: 0xec8151, canopy: 0xf9a430, grass: '#91c973' },
    { roof: 0xaf5b64, trim: 0x649259, radio: 0x5d92ab, canopy: 0xe66360, grass: '#b3d776' },
    { roof: 0x31988a, trim: 0x529783, radio: 0xb5544a, canopy: 0xf58946, grass: '#9fcf74' },
  ]
  return choices[(seed >>> 0) % choices.length]
}

function windowPane(m, x, y, z, w, h, trim = cream) {
  m.box(bark, x, y, z, w + 0.12, h + 0.12, 0.075)
  m.glow = 1.15
  m.box(glass, x, y, z + 0.035, w, h, 0.06)
  m.glow = 0
  m.box(trim, x, y, z + 0.076, 0.05, h, 0.04)
  m.box(trim, x, y, z + 0.076, w, 0.045, 0.04)
  m.box(trim, x, y - h * 0.52, z + 0.045, w + 0.18, 0.08, 0.16)
  for (const side of [-1, 1]) m.box(trim, x + side * w * 0.51, y, z + 0.05, 0.055, h + 0.1, 0.05)
}

function flowerBox(m, x, y, z) {
  m.box(oak, x, y, z, 0.84, 0.18, 0.2)
  m.box(pine, x, y + 0.07, z, 0.89, 0.055, 0.24)
  for (let i = 0; i < 6; i++) {
    const px = x + (i - 2.5) * 0.132
    m.bud(moss, px, y + 0.15, z, 0.13, 0.14, 0.12)
    m.bud([0xff9550, 0xfffaf4, 0xed5372][i % 3], px, y + 0.21 + 0.045 * (i % 2), z + 0.05, 0.08)
  }
}

function gabledRoof(m, w, d, eaves, rise, roof, trim = cream) {
  const slope = Math.atan2(rise, w / 2)
  const length = Math.hypot(w / 2, rise)
  for (const sign of [-1, 1]) {
    const z = sign * (d / 2 - 0.02)
    m.triangle(trim, [-w / 2, eaves - 0.02, z], [w / 2, eaves - 0.02, z], [0, eaves + rise, z])
    m.box(bark, sign * w * 0.25, eaves + rise * 0.5, 0, length + 0.14, 0.135, d + 0.42, 0, 0, -sign * slope)
    m.box(
      roof,
      sign * w * 0.25,
      eaves + rise * 0.5 + 0.1,
      0,
      length + 0.22,
      0.12,
      d + 0.5,
      0,
      0,
      -sign * slope,
    )
    // Overlapping courses, timber verge boards and a ridge cap.
    for (let i = 0; i < 5; i++) {
      const t = (i + 0.6) / 5
      m.box(
        roof,
        sign * w * 0.5 * t,
        eaves + rise * (1 - t) + 0.17,
        0,
        0.095,
        0.085,
        d + 0.5,
        0,
        0,
        -sign * slope,
      )
    }
    for (const f of [-1, 1])
      m.box(
        cream,
        sign * w * 0.25,
        eaves + rise * 0.5 + 0.03,
        f * (d / 2 + 0.267),
        length + 0.24,
        0.205,
        0.08,
        0,
        0,
        -sign * slope,
      )
  }
  m.rod(roof, [0, eaves + rise + 0.15, -d * 0.5 - 0.3], [0, eaves + rise + 0.15, d * 0.5 + 0.3], 0.13, 10)
}

function door(m, x, z, trim) {
  m.box(bark, x, 0.81, z, 0.86, 1.61, 0.14)
  m.soft(trim, x, 0.8, z + 0.07, 0.72, 1.52, 0.1)
  m.post(bark, x, 1.14, z + 0.14, 0.225, 0.225, 0.04, 16, 0, halfPi)
  m.glow = 1
  m.post(glass, x, 1.14, z + 0.17, 0.165, 0.165, 0.035, 16, 0, halfPi)
  m.glow = 0
  m.ring(cream, x, 1.14, z + 0.19, 0.18, 0.025)
  for (const side of [-1, 1]) m.box(bark, x + side * 0.22, 0.39, z + 0.135, 0.025, 0.46, 0.025)
  m.orb(gold, x + 0.25, 0.71, z + 0.17, 0.061)
  m.soft(oak, x, 0.095, z + 0.19, 1.08, 0.16, 0.36)
}

function awning(m, w, y, z, stripe, span = 9) {
  const piece = w / span
  for (let i = 0; i < span; i++) {
    const x = (i - (span - 1) / 2) * piece,
      color = i % 2 ? cream : stripe
    m.box(color, x, y, z + 0.32, piece + 0.005, 0.075, 0.88, 0, 0.32)
    m.soft(color, x, y - 0.22, z + 0.72, piece, 0.24, 0.075)
  }
  for (const s of [-1, 1])
    m.rod(oak, [s * (w / 2 - 0.1), y - 0.6, z], [s * (w / 2 - 0.1), y - 0.15, z + 0.68], 0.04)
}

function cottage(m, site, palette) {
  const bakery = site.name === '面包店',
    library = site.name === '图书馆'
  const w = site.w - 0.23,
    d = site.d - (bakery ? 0.77 : 0.37),
    z = d / 2,
    h = library ? 2.35 : 2.03
  const roof = library ? 0x337e89 : bakery ? 0xb5523f : palette.roof
  const trim = library ? 0x447374 : bakery ? 0xa35439 : palette.trim
  m.soft(0xa58a76, 0, 0.15, 0, w + 0.1, 0.36, d + 0.1)
  m.box(library ? 0xf9cd89 : bakery ? 0xffe19d : 0xffefc1, 0, h / 2 + 0.11, 0, w, h - 0.1, d)
  for (const s of [-1, 1]) {
    for (const f of [-1, 1]) m.box(trim, s * (w / 2 - 0.025), h / 2, f * (z - 0.01), 0.115, h, 0.115)
    m.at((s * w) / 2, 0, 0, s * halfPi, () => {
      windowPane(m, 0, 1.22, 0, 0.82, 0.9)
      m.box(trim, 0, 0.28, 0, d, 0.11, 0.12)
      m.box(trim, 0, h - 0.07, 0, d, 0.11, 0.12)
    })
    m.box(trim, 0, h - 0.07, s * z, w, 0.11, 0.12)
  }
  windowPane(m, 0, 1.23, -z - 0.07, 1.03, 0.88)
  gabledRoof(m, w, d, h, library ? 1.1 : 1.0, roof)
  m.box(0xa85542, w * 0.27, h + 0.61, -d * 0.24, 0.39, 1.1, 0.42)
  m.box(cream, w * 0.27, h + 1.18, -d * 0.24, 0.49, 0.14, 0.52)
  m.box(bark, w * 0.27, h + 1.255, -d * 0.24, 0.33, 0.02, 0.33)
  if (library) {
    m.post(cream, 0, h + 0.41, z + 0.03, 0.315, 0.315, 0.11, 20, 0, halfPi)
    m.ring(trim, 0, h + 0.41, z + 0.091, 0.313, 0.04)
    m.rod(bark, [0, h + 0.41, z + 0.12], [0.15, h + 0.52, z + 0.12], 0.019)
    m.rod(bark, [0, h + 0.41, z + 0.12], [0, h + 0.63, z + 0.12], 0.023)
  } else {
    m.ring(trim, 0, h + 0.4, z, 0.23, 0.055)
    m.glow = 1
    m.post(glass, 0, h + 0.4, z, 0.22, 0.22, 0.065, 16, 0, halfPi)
    m.glow = 0
    m.box(cream, 0, h + 0.4, z + 0.045, 0.038, 0.43, 0.06)
    m.box(cream, 0, h + 0.4, z + 0.045, 0.43, 0.038, 0.06)
  }
  if (bakery) {
    door(m, -0.92, z, trim)
    windowPane(m, 0.38, 1.15, z, 1.56, 1.03)
    awning(m, w, 1.91, z, palette.canopy)
    m.box(oak, 0.41, 0.39, z + 0.36, 1.73, 0.72, 0.5)
    m.soft(pine, 0.41, 0.78, z + 0.37, 1.88, 0.12, 0.59)
    for (let i = 0; i < 7; i++) {
      const x = -0.33 + i * 0.245
      m.orb(i % 2 ? 0xffc067 : 0xd88338, x, 0.91, z + 0.35, 0.114, 0.105, 0.24, 0, 0.2)
      for (let j = 0; j < 2; j++) m.box(cream, x, 1.01, z + 0.28 + j * 0.11, 0.1, 0.02, 0.027, 0.35)
    }
    // A pair of oven-brown loaves on a hanging sign.
    m.box(bark, 1.32, 1.63, z + 0.53, 0.065, 0.065, 1.14)
    m.soft(0x85452e, 1.32, 1.39, z + 1.07, 0.7, 0.46, 0.08)
    m.orb(0xffc66b, 1.32, 1.39, z + 1.12, 0.26, 0.13, 0.055, 0, 0, 0.27)
  } else {
    door(m, 0, z, trim)
    for (const s of [-1, 1]) {
      windowPane(m, s * 0.94, 1.25, z, 0.65, 0.77)
      if (!library) flowerBox(m, s * 0.94, 0.73, z + 0.12)
      else {
        m.box(bark, s * 0.95, 0.56, z + 0.13, 0.78, 0.7, 0.22)
        for (let i = 0; i < 6; i++) {
          const height = 0.23 + 0.048 * (i % 3)
          m.box(
            [coral, teal, gold, cream, moss][i % 5],
            s * (0.655 + i * 0.116),
            0.56 + height / 2,
            z + 0.22,
            0.1,
            height,
            0.19,
          )
        }
        m.box(pine, s * 0.95, 0.55, z + 0.22, 0.81, 0.065, 0.3)
      }
    }
    m.box(roof, 0, 1.82, z + 0.19, 1.18, 0.14, 0.57, 0, 0.19)
    m.glow = 1.2
    m.orb(0xffcd69, 0, 1.69, z + 0.28, 0.09)
    m.glow = 0
  }
}

function workshop(m, site, palette) {
  const radio = site.name === '电台',
    w = site.w - 0.18,
    d = site.d - 0.49,
    z = d / 2
  const wall = radio ? palette.radio : 0x72a896,
    roof = radio ? 0xe68152 : 0x315d6e
  m.box(wall, 0, 1, 0, w, 2, d)
  m.box(oak, 0, 0.15, 0, w + 0.1, 0.26, d + 0.11)
  for (const side of [-1, 1]) {
    m.box(cream, (side * w) / 2, 1, z, 0.12, 2, 0.15)
    m.at((side * w) / 2, 0, 0, side * halfPi, () => windowPane(m, 0, 1.2, 0, 0.82, 0.67))
    m.box(roof, 0, 2.01, side * (d / 2 + 0.07), w + 0.32, 0.16, 0.19)
  }
  m.soft(roof, 0, 2.05, 0, w + 0.39, 0.19, d + 0.43)
  for (let i = -4; i <= 4; i++) m.box(roof, w * i * 0.126, 2.16, 0, 0.07, 0.05, d + 0.36)
  door(m, -0.49, z, radio ? 0x9c5042 : 0x5d6869)
  windowPane(m, 0.56, 1.2, z, 0.74, 0.73)
  if (radio) {
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3
      const x = 0.31 * Math.sin(a),
        dz = 0.31 * Math.cos(a)
      m.rod(cream, [0.43 + x, 2.1, dz], [0.43 + x * 0.19, 4.27, dz * 0.19], 0.042)
    }
    for (let i = 0; i < 5; i++) {
      const r = 0.29 - i * 0.055
      m.post(i % 2 ? cream : coral, 0.43, 2.4 + i * 0.43, 0, r, r, 0.112, 8)
    }
    m.glow = 1.5
    m.orb(coral, 0.43, 4.34, 0, 0.102)
    m.glow = 0
    m.post(cream, -0.57, 2.39, 0.11, 0.43, 0.16, 0.25, 16, 0, 0.76)
    m.rod(iron, [-0.57, 2.39, 0.11], [-0.57, 2.75, 0.46], 0.034)
    m.orb(iron, -0.57, 2.75, 0.46, 0.061)
  } else {
    m.box(bark, 0.68, 0.4, z + 0.27, 0.81, 0.75, 0.42)
    m.box(pine, 0.68, 0.78, z + 0.27, 1.02, 0.11, 0.5)
    for (let i = 0; i < 3; i++) m.box(oak, 0.7, 0.9 + i * 0.085, z + 0.3, 0.53, 0.07, 0.22, 0.2 * i)
    m.ring(pine, 0.56, 1.25, z + 0.11, 0.27, 0.044)
    for (let i = 0; i < 4; i++) m.box(pine, 0.56, 1.25, z + 0.11, 0.68, 0.052, 0.06, 0, 0, (i * TAU) / 8)
  }
}

function lightHouse(m) {
  m.post(0x9f8d77, 0, 0.18, 0, 1.08, 1.17, 0.4, 16)
  for (let i = 0; i < 4; i++)
    m.post(i === 2 ? coral : cream, 0, 0.88 + i, 0, 0.93 - (i + 1) * 0.087, 0.93 - i * 0.087, 1.01, 18)
  door(m, 0, 0.86, teal)
  for (const a of [0, halfPi, -halfPi, Math.PI])
    m.at(0, 0, 0, a, () => {
      windowPane(m, 0, 3.91, 0.625, 0.255, 0.4, iron)
      if (a) windowPane(m, 0, 1.64, 0.815, 0.25, 0.39, iron)
    })
  m.post(cream, 0, 4.37, 0, 1.02, 0.68, 0.25, 24)
  m.post(iron, 0, 4.54, 0, 1.06, 1.06, 0.13, 24)
  for (let i = 0; i < 16; i++) {
    const a = (TAU * i) / 16
    m.rod(iron, [Math.cos(a), 4.55, Math.sin(a)], [Math.cos(a), 4.98, Math.sin(a)], 0.022)
    if (i % 2 === 0) m.post(iron, Math.cos(a) * 0.59, 5.05, Math.sin(a) * 0.59, 0.038, 0.038, 1.02, 6)
  }
  m.ring(iron, 0, 4.98, 0, 1, 0.034, halfPi, 32)
  m.glow = 2
  m.post(0xffd474, 0, 5.03, 0, 0.55, 0.55, 0.89, 16)
  m.glow = 0
  m.post(iron, 0, 5.52, 0, 0.83, 0.83, 0.12, 20)
  m.post(coral, 0, 5.84, 0, 0.13, 0.84, 0.56, 20)
  m.orb(gold, 0, 6.19, 0, 0.105)
  m.rod(iron, [0, 6.1, 0], [0, 6.72, 0], 0.033)
  m.wind = 0.075
  m.triangle(coral, [0, 6.7, 0], [0, 6.35, 0], [0.74, 6.49, 0.04])
  m.wind = 0
}

function garden(m) {
  for (let i = -1; i <= 1; i++) {
    m.soft(oak, i, 0.13, 0, 0.91, 0.27, 2.43)
    m.box(0x7c5138, i, 0.27, 0, 0.78, 0.04, 2.29)
    for (let j = -2; j <= 2; j++) {
      const z = j * 0.438
      for (let k = 0; k < 4; k++) {
        const a = (TAU * k) / 4
        m.bud(
          k % 2 ? 0x81b447 : 0x52874c,
          i + 0.136 * Math.cos(a),
          0.415,
          z + 0.123 * Math.sin(a),
          0.15,
          0.21,
          0.114,
          -a,
          0,
          -0.73,
        )
      }
      m.orb([0xfc8736, 0xa4ca4c, 0xe94632][i + 1], i, 0.462, z, 0.13)
    }
  }
  for (let i = -4; i <= 4; i++) m.box(cream, i * 0.39, 0.46, -1.28, 0.14, 0.97, 0.09)
  for (const y of [0.31, 0.71]) m.box(pine, 0, y, -1.28, 3.37, 0.11, 0.09)
  m.rod(bark, [1.39, 0, -1], [1.39, 1.7, -1], 0.044)
  m.rod(bark, [0.87, 1.17, -1], [1.95, 1.17, -1], 0.05)
  m.post(teal, 1.39, 1.03, -1, 0.2, 0.31, 0.5, 8)
  m.orb(0xf7ba73, 1.39, 1.49, -1, 0.24)
  m.post(gold, 1.39, 1.63, -1, 0.39, 0.39, 0.062, 12)
  m.post(pine, 1.39, 1.74, -1, 0.195, 0.24, 0.18)
}

function tideStation(m) {
  for (let i = -4; i <= 4; i++) m.box(i % 2 ? oak : pine, i * 0.25, 0.12, 0, 0.242, 0.23, 1.74)
  for (const side of [-1, 1]) {
    m.post(oak, side * 1.03, 0.82, -0.8, 0.074, 0.074, 1.65)
    m.post(oak, side * 1.03, 0.82, 0.8, 0.074, 0.074, 1.65)
    m.box(pine, side * 1.03, 1.4, 0, 0.069, 0.09, 1.73)
  }
  m.box(teal, 0, 1.8, 0, 2.42, 0.13, 1.96, 0, 0.13)
  m.box(cream, 0, 1.65, 0.94, 2.43, 0.12, 0.1)
  m.box(0x456568, 0, 1, -0.68, 1.53, 1.1, 0.08)
  for (let i = 0; i < 4; i++) m.box(cream, 0, 0.71 + i * 0.155, -0.62, 1 - 0.14 * (i % 2), 0.056, 0.02)
  m.ring(coral, 0.72, 0.96, 0.83, 0.28, 0.088)
  for (let i = 0; i < 4; i++) {
    const a = i * halfPi
    m.box(cream, 0.72 + 0.28 * Math.sin(a), 0.96 + 0.28 * Math.cos(a), 0.83, 0.11, 0.19, 0.18, 0, 0, -a)
  }
  m.post(iron, -0.55, 0.78, 0.32, 0.048, 0.081, 1.16)
  m.post(gold, -0.51, 1.34, 0.32, 0.175, 0.11, 0.72, 12, 0, 0, -1.29)
  m.post(iron, -0.15, 1.45, 0.32, 0.19, 0.19, 0.11, 12, 0, 0, -1.29)
}

function beach(m, palette) {
  m.post(pine, 0, 0.94, 0, 0.043, 0.059, 1.96)
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12,
      b = (TAU * (i + 1)) / 12
    const pt = (t) => [Math.cos(t) * 1.09, 1.57, Math.sin(t) * 1.09]
    const color = i % 2 ? cream : palette.canopy
    m.triangle(color, [0, 2.03, 0], pt(a), pt(b))
    m.triangle(color, pt(b), pt(a), [Math.cos((a + b) / 2) * 1.06, 1.42, Math.sin((a + b) / 2) * 1.06])
  }
  m.orb(gold, 0, 2.03, 0, 0.08)
  for (const side of [-1, 1]) {
    m.at(side * 0.39, 0, 0.14, -side * 0.2, () => {
      m.box(teal, 0, 0.22, 0, 0.56, 0.065, 1.22)
      m.box(teal, 0, 0.45, -0.59, 0.56, 0.065, 0.65, 0, 0.93)
      for (const x of [-0.25, 0.25]) {
        m.box(oak, x, 0.15, 0, 0.06, 0.28, 1.18)
        m.box(cream, x, 0.45, -0.59, 0.05, 0.083, 0.67, 0, 0.93)
      }
    })
  }
}

export function villageModel(site, palette, material) {
  const m = new Model()
  if (site.name === '灯塔') lightHouse(m)
  else if (site.name === '工坊' || site.name === '电台') workshop(m, site, palette)
  else if (site.name === '菜园') garden(m)
  else if (site.name === '潮汐站') tideStation(m)
  else if (site.name === '海边') beach(m, palette)
  else cottage(m, site, palette)
  return m.mesh(material)
}

function rope(m, a, b, dip = 0.2) {
  let last = a
  for (let i = 1; i <= 7; i++) {
    const t = i / 7
    const next = a.map((v, j) => v + (b[j] - v) * t - (j === 1 ? 4 * dip * t * (1 - t) : 0))
    m.rod(0xffdc99, last, next, 0.025, 5)
    last = next
  }
}

export function pier(material) {
  const m = new Model()
  for (let i = 0; i < 24; i++) {
    const z = 7.35 + i * 0.264
    m.box([0xc98452, 0xe5a461, 0xd69055, 0xe4a568][i % 4], 0, 0.525, z, i < 17 ? 2.16 : 4.33, 0.162, 0.251)
    for (const s of [-1, 1]) m.post(bark, s * 0.85, 0.61, z, 0.022, 0.022, 0.017, 6)
  }
  for (const s of [-1, 1]) {
    m.box(bark, s * 0.85, 0.34, 10.37, 0.21, 0.22, 6.49)
    m.box(bark, 0, 0.32, 12.56 + s * 0.63, 4.19, 0.21, 0.2)
    for (let i = 0; i < 5; i++) {
      const z = 7.61 + i * 1.44,
        x = s * (i === 4 ? 2.02 : 1.02)
      m.post(bark, x, 0.41, z, 0.116, 0.144, 1.49)
      m.post(pine, x, 1.17, z, 0.128, 0.128, 0.07)
      for (const y of [0.95, 1, 1.05]) m.ring(cream, x, y, z, 0.121, 0.024, halfPi, 10)
      if (i > 0 && i < 4) rope(m, [x, 1.02, z - 1.44], [x, 1.02, z], 0.24)
    }
    m.post(oak, s * 2.02, 0.32, 11.99, 0.124, 0.14, 1.45)
  }
  return m.mesh(material)
}

export function boat(material, color, sail) {
  const m = new Model()
  // Build the keel, curved strakes and gunwales from matching cross sections.
  const strip = (a, b, c, d, tint) => {
    m.triangle(tint, a, b, c)
    m.triangle(tint, c, d, a)
  }
  function hull(t, s, w, y) {
    const bow = 1 - t * t
    return [s * (0.068 + 0.568 * bow) * w, y + 0.104 * t * t, t * 1.39]
  }
  for (let i = -8; i < 8; i++) {
    const t = i / 8,
      u = (i + 1) / 8
    for (const s of [-1, 1]) {
      const band = (w0, y0, w1, y1, tint) =>
        strip(hull(t, s, w0, y0), hull(u, s, w0, y0), hull(u, s, w1, y1), hull(t, s, w1, y1), tint)
      band(0.44, -0.15, 0.93, 0.27, color)
      band(0.93, 0.27, 0.96, 0.306, cream)
      band(0.96, 0.306, 1, 0.393, color)
      band(1, 0.393, 0.99, 0.441, cream)
      band(0.99, 0.441, 0.84, 0.441, cream)
      band(0.84, 0.441, 0.82, 0.197, oak)
    }
    strip(
      hull(t, -1, 0.84, 0.198),
      hull(t, 1, 0.84, 0.198),
      hull(u, 1, 0.84, 0.198),
      hull(u, -1, 0.84, 0.198),
      i % 2 === 0 ? 0xe5ad6a : 0xe2a15d,
    )
    if (i % 2 === 0) m.rod(oak, hull(t, -1, 0.84, 0.201), hull(t, 1, 0.84, 0.201), 0.008)
  }
  for (const side of [-1, 1]) {
    m.soft(cream, 0, 0.381, side * 1.375, 0.142, 0.337, 0.075)
    m.rod(bark, [0, 0.28, side * 1.42], [0, 0.604, side * 1.35], 0.036)
    m.soft(pine, 0, 0.383, side * 0.61, 0.972, 0.072, 0.193)
    m.box(oak, 0, 0.332, side * 0.61, 0.866, 0.047, 0.187)
  }
  if (sail) {
    const mast = [0, 2.95, -0.29]
    m.rod(bark, [0, 0.2, -0.29], mast, 0.037)
    m.rod(pine, [0, 0.742, -0.34], [0.54, 0.742, 1.08], 0.038)
    // Convex sail panels catch the wind instead of presenting a flat card.
    const reef = (u, v) => [
      u * (0.52 * v + 0.136 * Math.sin(Math.PI * v)),
      2.719 - u * 1.926,
      -0.21 + u * (1.21 * v + 0.069 * Math.sin(Math.PI * v)),
    ]
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const u = i / 4,
          v = j / 4
        const fill = i === 3 && j === 3 ? 0xf6b35f : 0xfff2d1
        strip(reef(u, v), reef(u + 0.25, v), reef(u + 0.25, v + 0.25), reef(u, v + 0.25), fill)
      }
    m.triangle(color, [0.024, 2.43, -0.38], [-0.17, 0.83, -1.16], [0.02, 0.83, -0.38])
    m.rod(cream, mast, [0, 0.531, -1.358], 0.011, 5)
    m.rod(cream, mast, [0, 0.531, 1.358], 0.011, 5)
    m.orb(gold, ...mast, 0.053)
    m.wind = 0.033
    m.triangle(coral, [0, 2.91, -0.27], [0, 2.61, -0.27], [0.25, 2.76, 0.24])
  } else {
    m.rod(pine, [-0.78, 0.49, -0.83], [0.74, 0.49, 0.92], 0.036)
    m.orb(oak, 0.76, 0.49, 0.94, 0.102, 0.036, 0.25, 0.72)
    m.ring(coral, 0, 0.47, -0.59, 0.212, 0.076, halfPi)
    for (let i = 0; i < 4; i++) {
      const a = i * halfPi
      m.box(cream, 0.212 * Math.sin(a), 0.47, -0.59 + 0.212 * Math.cos(a), 0.058, 0.159, 0.163, a)
    }
  }
  return m.mesh(material)
}

function crate(m, x, y, z) {
  m.box(oak, x, y + 0.224, z, 0.477, 0.443, 0.48)
  for (const s of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      m.box(pine, x + i * 0.164, y + 0.228, z + 0.245 * s, 0.149, 0.43, 0.029)
      m.box(pine, x + 0.245 * s, y + 0.228, z + i * 0.164, 0.029, 0.43, 0.149)
    }
    for (const t of [-1, 1]) {
      m.box(oak, x, y + 0.23 + t * 0.188, z + s * 0.269, 0.555, 0.069, 0.036)
      m.box(oak, x + s * 0.269, y + 0.23 + t * 0.188, z, 0.036, 0.069, 0.555)
    }
  }
  m.box(pine, x, y + 0.459, z, 0.478, 0.037, 0.479)
  m.box(cream, x, y + 0.231, z + 0.274, 0.203, 0.095, 0.026)
}

export function lamp(m, x, y, z) {
  m.post(oak, x, y + 0.868, z, 0.053, 0.08, 1.8, 8)
  m.post(iron, x, y + 0.16, z, 0.095, 0.116, 0.33, 8)
  m.post(iron, x, y + 1.74, z, 0.181, 0.109, 0.083, 8)
  m.glow = 2
  m.post(0xffcc67, x, y + 1.93, z, 0.158, 0.132, 0.325, 8)
  m.glow = 0
  m.post(iron, x, y + 2.16, z, 0.073, 0.247, 0.135, 8)
  m.orb(gold, x, y + 2.267, z, 0.049)
  for (let i = 0; i < 4; i++) {
    const a = i * halfPi
    m.post(iron, x + 0.14 * Math.cos(a), y + 1.933, z + 0.14 * Math.sin(a), 0.017, 0.017, 0.34, 5)
  }
}

export function quayDetails(m) {
  for (const s of [-1, 1]) {
    rope(m, [2.02 * s, 0.96, 11.99], [2.58 * s, 0.395, 11.54], 0.23)
    rope(m, [2.02 * s, 1.04, 13.35], [3.03 * s, 0.436, 12.94], 0.16)
  }
  // Tide gauge, spare line and a painted flotation ring.
  m.post(oak, 1.38, 0.72, 8.92, 0.082, 0.099, 1.91)
  m.box(cream, 1.38, 0.795, 9.023, 0.21, 1.49, 0.066)
  for (let i = 0; i < 9; i++)
    m.box(i % 2 ? coral : iron, 1.34, 0.31 + i * 0.131, 9.061, i % 2 ? 0.121 : 0.067, 0.041, 0.021)
  m.ring(coral, -1.058, 1.18, 7.604, 0.298, 0.074)
  for (const s of [-1, 1]) {
    m.box(cream, -1.058 + s * 0.295, 1.18, 7.604, 0.164, 0.096, 0.157)
    m.box(cream, -1.058, 1.18 + s * 0.295, 7.604, 0.098, 0.155, 0.158)
  }
  for (let i = 0; i < 3; i++)
    m.ring(0xf1c891, 1.642, 0.633 + i * 0.046, 13.04, 0.207 + i * 0.018, 0.034, halfPi)
  m.at(-1.658, 0.616, 13.002, 0.109, () => crate(m, 0, 0, 0), 0.78)
  m.at(-1.902, 0.58, 7.19, -0.19, () => {
    crate(m, 0, 0, 0)
    crate(m, 0.47, 0, 0.23)
    crate(m, 0.09, 0.469, 0.012)
  })
}

export function signpost(m, x, z) {
  m.at(x, 0.58, z, -0.31, () => {
    m.post(bark, 0, 0.664, 0, 0.055, 0.071, 1.37, 8)
    for (const side of [-1, 1]) {
      const y = 1.08 + side * 0.138
      const tint = side === 1 ? teal : coral
      m.soft(tint, side * 0.121, y, 0.058, 0.6, 0.207, 0.085)
      m.triangle(tint, [side * 0.41, y + 0.1, 0.091], [side * 0.41, y - 0.1, 0.091], [side * 0.57, y, 0.091])
      for (let i = 0; i < 3; i++) m.box(cream, side * (0.023 + i * 0.102), y, 0.105, 0.071, 0.039, 0.016)
    }
  })
}

export function flowerCart(m) {
  m.box(0x895234, 0, 0.416, 0, 1.365, 0.23, 0.64)
  m.box(0xe1a660, 0, 0.542, 0, 1.462, 0.078, 0.706)
  for (const s of [-1, 1]) {
    m.ring(bark, s * 0.696, 0.269, 0, 0.266, 0.043, 0, halfPi)
    m.ring(cream, s * 0.696, 0.269, 0, 0.222, 0.018, 0, halfPi)
    for (let i = 0; i < 4; i++) m.box(pine, s * 0.694, 0.269, 0, 0.028, 0.486, 0.024, 0, (i * TAU) / 8)
    m.post(oak, s * 0.628, 1.084, -0.228, 0.042, 0.041, 1.045)
  }
  awning(m, 1.645, 1.658, -0.405, 0xe87862, 7)
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.239
    m.post(0xa95234, x, 0.694, 0, 0.129, 0.087, 0.219, 8)
    m.stone(0x568741, x, 0.842, 0, 0.157, 0.141, 0.157)
    for (let j = 0; j < 4; j++) {
      const a = j * halfPi
      m.bud(
        [0xffbf43, 0xff8759, 0xfff7db, 0xe74159, 0xffbb53][i + 2],
        x + 0.066 * Math.cos(a),
        0.953 + 0.025 * (j % 2),
        0.072 * Math.sin(a),
        0.075,
      )
    }
  }
}

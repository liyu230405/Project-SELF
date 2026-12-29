import {
  group,
  Batch,
  halo,
  canvasTex,
  pool,
  panel,
  PI,
  tau,
  randomGen,
  modcolor,
  palette as P,
  sharedTex,
} from './shapes.js'
import { frame } from './decor.js'
import { flower } from './miniatures.js'

import { fitVenue } from './places.js'
import { enclose } from './enclosure.js'
import { wallArt, roomBench } from './landscape.js'
import { hiddenRoom, rafters } from './hidden.js'
const { wood, beam, iron, light, trim, bark, dark, gold } = P
const sky = {
  dawn: ['#526fab', '#ffb78c', '#ffc582', '#6987a7', '#304769'],
  day: ['#559bd2', '#c3e5e6', '#fff2c0', '#50879e', '#305983'],
  dusk: ['#191c4a', '#7a6fa2', '#ff9770', '#605e92', '#343759'],
  night: ['#080f2f', '#26376c', '#506192', '#324477', '#1b284f'],
}
const horizon = (key, weather = '晴') =>
  sharedTex('sky' + key + weather, () =>
    canvasTex(900, 550, (c, w, h) => {
      const overcast = weather !== '晴' && weather !== '多云'
      const palette =
          overcast && key === 'day' ? ['#4d6f86', '#91a8b8', '#cadad4', '#7792a3', '#35627e'] : sky[key],
        r = randomGen(782)
      const grad = c.createLinearGradient(0, 0, 0, 550)
      for (let j = 0; j < 5; j++) grad.addColorStop([0, 0.27, 0.495, 0.69, 1][j], palette[j])
      c.fillStyle = grad
      c.fillRect(0, 0, w, h)
      const box = (x, y, u, v, t) => {
        c.fillStyle = t
        c.fillRect(Math.floor(x), Math.floor(y), u, v)
      }
      for (let i = 0; i < 300; i++) box(r() * w, r() * 240, 1, 1, key === 'day' ? '#ffffff59' : '#fff3be')
      const sx = 565,
        sy = key === 'day' ? 118 : key === 'night' ? 114 : 205
      if (!overcast)
        for (let i = -24; i <= 24; i += 1) {
          const m = Math.round(Math.sqrt(576 - i * i))
          box(sx - m, sy + i, m * 2 + 1, 1, key === 'night' ? '#f6ecce' : '#fff4b4')
        }
      for (let j = 0; j < 29; j++) {
        let x = r() * w,
          py = 35 + r() * 190
        for (let i = 0; i < 14; i++)
          box(
            x + r() * 64 - 40,
            py - r() ** 3 * 13,
            r() * 60 + 8,
            1 + r() * 3,
            key === 'night' ? '#879fd250' : key === 'day' ? '#fffbef96' : '#ffbb8469',
          )
      }
      for (let j = 0; j < 3; j++) {
        for (let x = 0; x < w; x += 2) {
          const y =
            216 +
            16 * j +
            Math.sin(x / 47 + j * 9) * 16 +
            Math.sin(x / 125 - 7) * 22 +
            Math.sin(x / 11) * 3 +
            r() * 4
          box(x, y, 2, 292 - y, ['#717da3', '#42597d', '#123d56'][j])
        }
      }
      for (let i = 0; i < 660; i++) {
        let y = 294 + r() * 253
        const x = r() * w
        box(x, y, 2 + Math.floor(r() * 15), 1, r() < 0.5 ? '#c3def030' : '#191f5340')
        if (i < 205) {
          const spread = (r() - 0.5) * (y - 224) * 0.65,
            extent = 2 + Math.floor(r() * 25)
          if (!overcast) box(sx + spread, y, extent, 2, key === 'night' ? '#eaeef482' : '#ffca8380')
        }
      }
      function hill(x0, y0, width, height, obs) {
        for (let x = -width; x <= width; x += 2) {
          const t = x / width,
            py = y0 - height * (1 - t * t) + Math.sin(x * 0.112) * 3 + r() * 5
          box(x0 + x, py, 2, y0 - py + 1, '#164657')
          box(x0 + x, py, 2, 4, '#487574')
          if (r() < 0.32) box(x0 + x, y0 + 2 + r() * 15, 10, 1, '#8cb7ca78')
        }
        for (let j = 0; j < 76; j++) {
          const x = width * (r() - 0.5) * 1.72,
            py = y0 - height * (1 - (x / width) ** 2) * (0.28 + 0.66 * r())
          const top = py - 8 - r() * 13,
            xx = x0 + x
          box(xx, top, 13, py - top, '#355569')
          for (let i = 0; i < 7; i++)
            box(xx - 2 + i, top - i, 18 - 2 * i, 1, r() > 0.5 ? '#b55642' : '#913e3c')
          for (let k = 0; k < 2; k++)
            for (let z = 0; z < 2; z++)
              box(xx + 2 + k * 6, top + 3 + z * 6, 3, 3, r() < 0.6 ? '#ffd482' : '#cca177')
          if (r() < 0.46) box(xx, y0 + r() * 15, 2, 2 + r() * 22, '#ffb25e93')
        }
        if (obs) {
          box(x0 - 17, y0 - height - 24, 36, 26, '#f1bb7c')
          for (let i = -21; i < 22; i++) {
            const a = Math.sqrt(442 - i * i)
            box(x0 + i, y0 - height - 24 - a, 1, a, i % 6 === 0 ? '#39677e' : '#34798b')
          }
          box(x0 - 22, y0 - height - 25, 46, 3, '#153554')
          for (let i = 0; i < 5; i++) box(x0 - 14 + i * 7, y0 - height - 18, 4, 14, '#374974')
        }
      }
      hill(249, 308, 136, 43, false)
      hill(671, 331, 176, 74, true)
      hill(46, 349, 153, 58, true)
      for (let i = 0; i < 13; i++) {
        const x = 120 + r() * 700,
          y = 353 + r() * 150
        box(x, y, 17, 3, '#30405d')
        box(x + 3, y - 5, 9, 5, '#eee1b4')
        box(x + 6, y - 13, 1, 10, '#aaa581')
        box(x + 6, y - 13, 4, 3, '#e0572b')
        box(x + 2, y + 7, 12, 1, '#fab580')
      }
      if (weather !== '晴') {
        const mist = weather === '薄雾'
        const darkness = key === 'night'
        const veil = c.createLinearGradient(0, 0, 0, h)
        veil.addColorStop(
          0,
          darkness ? '#2a465eaf' : mist ? '#d9e1e7d1' : overcast ? '#4b708ae6' : '#afc7d32f',
        )
        veil.addColorStop(
          0.48,
          darkness ? '#2f44578a' : mist ? '#d6e3e2ce' : overcast ? '#9fb9c98a' : '#c3d1d92a',
        )
        veil.addColorStop(
          1,
          darkness ? '#1f31443b' : mist ? '#9fb1b638' : overcast ? '#43638069' : '#7794a71f',
        )
        c.fillStyle = veil
        c.fillRect(0, 0, w, h)
        for (let i = 0; i < 48; i++) {
          const x = r() * w,
            y = r() * 182,
            alpha = darkness ? '#72809a18' : overcast ? '#c0cfda25' : '#fffcec31'
          for (let j = 0; j < 6; j++) box(x + r() * 129 - 44, y - r() * 13, 24 + r() * 59, 3 + r() * 5, alpha)
        }
      }
    }),
  )
export function bayView(g, key, wide, high) {
  const mat = horizon(key)
  return panel(g, 0, (high + 0.78) / 2, -4.636, 2 * wide + 0.72, high - 0.18, mat)
}
export const skyTexture = horizon
export function loft(parent, scene, w, theme, stage) {
  const range = scene === 'tunnel' || scene === 'secret'
  enclose(parent, scene, stage)
  const front = group(parent, 0, 0, 4.559, PI),
    door = new Batch(front),
    shine = new Batch(front)
  stage.walls.push({ g: front, dir: [0, 1] })
  const edge = range ? iron : beam
  for (let i = 0; i < 17; i++)
    door.box(
      0,
      0.12 + i * 0.246,
      0,
      13.24,
      0.236,
      0.176,
      range ? 0x324251 : modcolor(wood, 0.856 + ((i * 5) % 7) * 0.031),
    )
  for (let x of [-6.38, -3.42, -1.48, 0.62, 2.41, 4.75, 6.38])
    door.box(x, 2.0, 0.061, 0.136, 4.12, 0.174, edge)
  for (let y of [0.17, 1.26, 3.85]) door.box(0, y, 0.102, 13.14, 0.125, 0.134, range ? iron : trim)
  for (let x of [-2.21, 1.36]) {
    door.box(x, 2.26, 0.229, 0.412, 0.552, 0.28, edge)
    shine.box(x, 2.26, 0.361, 0.267, 0.371, 0.085, range ? 0x70d7e5 : 0xffcc79)
    halo(front, x, 2.262, 0.449, 1.31, range ? 0x55bfee : 0xffa55c, 0.47)
  }
  if (['home', 'neighbor', 'other'].includes(scene)) {
    // A rack beside the door. Its scarf takes the occupant's coat colour.
    door.box(-4.62, 2.84, 0.199, 2.67, 0.263, 0.16, trim)
    for (let k = 0; k < 4; k++) {
      const x = -5.62 + k * 0.67
      door.rod(x, 2.805, 0.355, 0.101, 0.24, 0.101, gold, PI / 2)
      if (k === 1 || k === 2) {
        const tint = k === 1 ? stage.config.coat : 0x537689
        door.box(x, 2.01, 0.303, 0.436, 1.386, 0.162, tint).box(x, 2.695, 0.324, 0.289, 0.273, 0.174, tint)
        for (const d of [-1, 1])
          door.box(x + d * 0.248, 2.148, 0.285, 0.119, 0.85, 0.146, modcolor(tint, 0.72), 0, 0, 0.137 * d)
        door.box(x, 2.041, 0.395, 0.027, 1.145, 0.02, light)
        door.box(x - 0.117, 1.71, 0.398, 0.134, 0.151, 0.021, modcolor(tint, 0.76))
      }
    }
    door.rod(-5.625, 2.682, 0.428, 0.85, 0.085, 0.85, 0xdca257, PI / 2)
    door.rod(-5.625, 2.682, 0.573, 0.54, 0.27, 0.54, 0xc5843d, PI / 2)
    frame(door, front, 3.96, 2.58, 0.192, 1.846, 1.272, stage.config.wallPrint)
    door.box(4.23, 1.51, 0.241, 3.21, 0.093, 0.38, trim)
    for (let i = 0; i < 4; i++) flower(door, 3.15 + i * 0.67, 1.56, 0.294, 0.958, i)
  }
  door.finish()
  shine.finish({ flat: true })
  if (range) {
    hiddenRoom(parent, scene, w, stage)
    return
  }
  const g = group(parent),
    rnd = randomGen(211 + theme),
    b = new Batch(g)
  const wallGroup = []
  const mat = theme % 3 === 1 ? 0x9b5a3c : theme % 3 === 2 ? 0xac7143 : 0x94502a
  // Individual boards, grain and exposed cutaway edge.
  b.box(0, -0.41, 0, 13.35, 0.72, 9.27, 0x442b27)
  b.box(0, -0.33, 0, 13.48, 0.233, 9.36, wood)
  b.box(0, -0.66, 0, 13.297, 0.17, 9.25, 0x61372e)
  for (let row = 0; row < 21; row++) {
    const z = -4.4 + (row + 0.5) * 0.422
    let x = -6.5
    while (x < 6.49) {
      const length = Math.min(x === -6.5 ? 0.92 + rnd() * 2.93 : 2.08 + rnd() * 2.27, 6.5 - x)
      const co = modcolor(mat, 0.89 + rnd() * 0.28)
      b.box(x + length / 2, -0.045, z, Math.max(0.02, length - 0.016), 0.093, 0.409, co)
      for (let j = 0; j < 4; j++) {
        const l = length * (0.12 + 0.31 * rnd())
        b.box(
          x + 0.5 * l + (length - l) * rnd(),
          0.005,
          z + 0.33 * (rnd() - 0.5),
          l,
          0.004,
          0.012,
          modcolor(co, 0.71 + rnd() * 0.52),
        )
      }
      if (length > 1.5) b.box(x + 0.064, 0.008, z + 0.116, 0.024, 0.006, 0.023, trim)
      x += length
    }
  }
  for (const side of [-1, 1]) {
    b.box(0, 0.019, 4.487 * side, 13.36, 0.135, 0.156, bark)
    b.box(6.51 * side, 0.018, 0, 0.15, 0.142, 9.14, wood)
    for (let i = -6; i <= 6; i += 1.5) b.box(i, -0.362, side * 4.69, 0.135, 0.697, 0.113, trim)
  }
  // Back wall is an elevated open sash with a panorama.
  const main = group(g)
  wallGroup.push({ g: main, dir: [0, -1] })
  const walls = new Batch(main)
  const wide = range ? 2 : 3.57
  const high = scene === 'attic' ? 3.08 : 3.59
  for (let j = 0; j < 18; j++) {
    const y = 0.13 + j * 0.237
    if (y > 0.81 && y < high) {
      for (const i of [-1, 1])
        walls.box(
          (i * (6.53 + wide)) / 2,
          y,
          -4.515,
          6.53 - wide,
          0.227,
          0.216,
          modcolor(wood, 0.76 + rnd() * 0.38),
        )
    } else walls.box(0, y, -4.515, 13.12, 0.227, 0.216, modcolor(wood, 0.75 + rnd() * 0.37))
  }
  walls.box(0, 0.86, -4.31, 2 * wide + 0.35, 0.126, 0.62, light)
  for (const x of [-6.45, -wide, wide, 6.45]) walls.box(x, 2.13, -4.42, 0.174, 4.26, 0.28, trim)
  for (const x of [-wide * 0.61, -wide * 0.31, wide * 0.31, wide * 0.61])
    walls.box(x, high * 0.5 + 0.44, -4.398, 0.075, high - 0.74, 0.14, trim)
  walls
    .box(0, high - 0.58, -4.382, wide * 2, 0.079, 0.146, bark)
    .box(0, high, -4.26, wide * 2 + 0.269, 0.137, 0.347, light)
  walls.box(0, 4.15, -4.445, 13.4, 0.239, 0.39, dark)
  walls.box(0, 3.922, -4.354, 13.32, 0.107, 0.19, light)
  // Overhead track, plants and small glass bulbs.
  for (let i = 0; i < 19; i++) {
    const x = -5.92 + i * 0.657,
      y = 3.987 - Math.abs(Math.sin((i / 9) * PI)) * 0.35
    if (i)
      walls.stick(
        [x - 0.657, 3.987 - Math.abs(Math.sin(((i - 1) / 9) * PI)) * 0.35, -4.01],
        [x, y, -4.01],
        0.023,
        0x302334,
      )
    const lamp = new Batch(main)
    lamp.orb(x, y - 0.072, -4.01, 0.095, 0.153, 0.097, 0xffda84)
    lamp.finish({ flat: true })
    if (i % 2 === 1) halo(main, x, y - 0.137, -4.008, 0.54, 0xff9f42, 0.54)
  }
  for (const x of [-5.58, -3.03, 1.5, 5.53]) {
    const z = -3.88
    walls.stick([x, 4.22, z], [x, 3.375, z], 0.022, iron)
    walls.rod(x, 3.32, z, 0.47, 0.274, 0.47, 0x9f5331)
    for (let i = 0; i < 24; i++) {
      const a = rnd() * tau,
        rad = 0.29 * rnd(),
        py = 3.53 - (i % 3 === 0 ? rnd() * 0.879 : rnd() * 0.33)
      walls.ball(
        x + Math.cos(a) * rad,
        py,
        z + Math.sin(a) * rad,
        0.19,
        0.269,
        0.11,
        [0x30734a, 0x699634, 0x95bd3f][i % 3],
        0.1,
        a,
        rnd(),
      )
    }
  }
  for (const j of [-1, 1]) {
    const side = group(g, 6.51 * j, 0, 0, (-j * PI) / 2)
    wallGroup.push({ g: side, dir: [j, 0] })
    const a = new Batch(side)
    for (let k = 0; k < 12; k++)
      a.box(0, 0.168 + k * 0.32, -0.016, 9.07, 0.309, 0.21, modcolor(wood, 0.71 + 0.38 * rnd()))
    for (let k = 0; k < 5; k++) a.box(-4.38 + k * 2.19, 1.994, 0.116, 0.134, 4.03, 0.193, beam)
    for (const y of [0.16, 3.75, 3.95]) a.box(0, y, 0.04, 9.2, 0.158, 0.264, y === 3.75 ? light : trim)
    if (!['museum', 'library'].includes(scene)) {
      const shift = stage.config.display
      frame(a, side, -2.38, 2.52, 0.174, 1.775, 1.22, (shift + (j < 0 ? 2 : 1)) % 8)
      frame(a, side, 0.256, 2.57, 0.174, 1.54, 1.096, (shift + (j < 0 ? 5 : 7)) % 8)
      a.box(2.36, 2.976, 0.116, 1.31, 0.079, 0.093, trim)
      for (let k = 0; k < 7; k++) {
        const len = 0.89 + Math.abs(k - 3) * 0.136
        a.box(
          2.36 + (k - 3) * 0.147,
          2.96 - len / 2,
          0.157,
          0.148,
          len,
          0.047,
          k === 3 ? light : stage.config.accent,
        )
      }
    }
    a.box(0, 1.34, 0.18, 8.96, 0.091, 0.18, trim)
    for (let k = 0; k < 3; k++) flower(a, 3.76 - k * 0.64, 1.38, 0.24, 0.91, k)
    a.finish()
    pool(g, 6.26 * j, 0, 1.22, 12, 0.28)
  }
  walls.finish()
  stage.windows.push(bayView(main, stage.key, wide, high))
  if (['home', 'attic', 'neighbor', 'other'].includes(scene)) wallArt(main, theme, w, stage)
  else fitVenue(main, stage)
  if (scene === 'attic') rafters(main, stage)
  roomBench(g, scene, w, stage)
  if (stage.config.lit) {
    pool(g, -1.8, -3.11, 6, 5, 0.14, 0.014, 0xe69838, true)
    pool(g, 2.84, -3.02, 5, 5, 0.2, 0.014, 0xf8a133, true)
  }
  b.finish()
  stage.walls.push(...wallGroup)
}
export function setBayWindow(stage, key, weather) {
  for (const p of stage.windows) {
    p.material.map = horizon(key, weather)
    p.material.needsUpdate = true
  }
}

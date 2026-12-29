import { printTexture } from './prints.js'
import { flower, miniBoat } from './miniatures.js'
import { specimen } from './collection.js'
import {
  group,
  Batch,
  halo,
  lampLight,
  canvasTex,
  sharedTex,
  pool,
  panel,
  PI,
  tau,
  randomGen,
  modcolor,
  paintBoat,
  palette as P,
} from './shapes.js'

const { wood, plank, trim, light, dark, gold, bark, white, teal, iron } = P
const spines = [
  0x85433a, 0xdb8c34, 0x257582, 0x436070, 0x2e4e63, 0x8f4a46, 0x6d8e63, 0xd7ae79, 0x943749, 0xa7d5ca,
]
function shelf(b, y0, y1, x, z, w, d) {
  b.box(x, y0, z, w, 0.095, d, trim).box(x, y1, z, w + 0.1, 0.12, d + 0.06, wood)
  for (const i of [-1, 1]) b.box(x + i * w * 0.475, (y0 + y1) / 2, z, 0.12, y1 - y0, d, wood)
}
function books(b, x, y, z, n = 6, scale = 1, seed = 7) {
  const r = randomGen(seed)
  for (let i = 0; i < n; i++) {
    const h = (0.27 + r() * 0.19) * scale,
      w = (0.076 + r() * 0.082) * scale
    b.box(x + w / 2, y + h / 2, z, w - 0.007, h, 0.23 * scale, spines[Math.floor(r() * spines.length)])
    if (i % 4 !== 2) b.box(x + w / 2, y + h * 0.75, z + 0.117 * scale, w * 0.86, 0.022, 0.009, light)
    if (i % 3 === 1) b.box(x + w / 2, y + h * 0.26, z + 0.117 * scale, w * 0.86, 0.023, 0.009, white)
    x += w
  }
}
function drawer(b, x, y, z, w, h, d, brown = plank) {
  b.box(x, y, z, w, h, d, brown)
  b.box(x, y, z + d * 0.5 + 0.019, w - 0.05, h - 0.06, 0.045, modcolor(brown, 1.26))
  b.box(x, y, z + d * 0.5 + 0.059, 0.148, 0.053, 0.05, gold)
}
function table(b, x, y, z, w, d) {
  const wide = w > 2
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      b.box(x + i * (w * 0.5 - 0.16), y * 0.5, z + j * (d * 0.5 - 0.11), 0.115, y, 0.115, trim)
      b.box(x + i * (w * 0.5 - 0.16), 0.111, z + j * (d * 0.5 - 0.11), 0.129, 0.185, 0.129, dark)
    }
  b.box(x, y - 0.115, z, w - 0.09, 0.19, d - 0.17, wood)
  b.box(x, y, z, w, 0.1, d, light).box(x, y + 0.047, z, w + 0.022, 0.046, d + 0.024, plank)
  for (let i = 0; i < 3; i++) b.box(x, y + 0.075, z + d * (i - 1) * 0.235, w, 0.007, 0.009, trim)
  if (wide) for (let i = 0; i < 2; i++) drawer(b, x + 0.93, 0.29 + i * 0.34, z, 0.69, 0.31, 0.89, wood)
}
function shadeLamp(b, f, g, x, y, z, r = 0.85) {
  b.rod(x, y + 0.03 * r, z, 0.34 * r, 0.074 * r, 0.34 * r, iron)
  b.stick([x, y, z], [x - 0.153 * r, y + 0.45 * r, z], 0.06 * r, gold)
  b.stick([x - 0.153 * r, y + 0.45 * r, z], [x + 0.12 * r, y + 0.82 * r, z], 0.051 * r, gold)
  b.cone(x + 0.16 * r, y + 0.729 * r, z, 0.52 * r, 0.336 * r, 0.52 * r, teal, 0, 0, 0.32)
  f.rod(x + 0.2 * r, y + 0.586 * r, z, 0.388 * r, 0.04 * r, 0.388 * r, 0xffdf83, 0, 0, 0.32)
  halo(g, x + 0.2 * r, y + 0.49 * r, z, 0.91 * r, 0xffae4a, 0.45)
}
export function frame(b, g, x, y, z, width = 0.75, h = 0.65, type = 0) {
  b.box(x, y, z, width + 0.1, h + 0.1, 0.07, trim).box(x, y, z + 0.04, width + 0.05, h + 0.05, 0.023, light)
  const map = printTexture(type)
  panel(g, x, y, z + 0.058, width, h, map)
}
export function devicePicture(id, issue) {
  const tv = id === 'tv',
    book = id === 'tablet',
    game = id === 'game'
  const icon = tv ? (issue?.stories?.[0]?.icon ?? 0) : 0
  const channel = ['港口快讯', '群岛早间', '岛屿晚报'].includes(issue?.title) ? issue.title : '岛屿放送'
  return sharedTex('content' + id + (tv ? channel + icon : ''), () =>
    canvasTex(144, 84, (c, w, h) => {
      const rect = (x, y, w, h, color) => {
        c.fillStyle = color
        c.fillRect(x, y, w, h)
      }
      rect(0, 0, w, h, game ? '#25374c' : book ? '#365d5b' : '#15304c')
      if (tv) {
        rect(0, 0, 144, 12, '#d6793e')
        rect(0, 12, 144, 52, '#215681')
        c.drawImage(printTexture(icon).image, 76, 15, 59, 45)
        rect(16, 49, 47, 18, '#244155')
        rect(24, 21, 30, 26, '#ffbf83')
        rect(21, 16, 34, 12, '#30243a')
        rect(18, 21, 8, 21, '#312538')
        rect(24, 43, 27, 5, '#f8b377')
        for (const x of [30, 45]) rect(x, 32, 3, 5, '#182739')
        rect(34, 41, 7, 2, '#9b3d28')
        rect(5, 56, 63, 8, '#bd8550')
        rect(0, 64, 39, 20, '#ce422a')
        c.font = 'bold 12px sans-serif'
        c.fillStyle = '#fff7e7'
        c.fillText('SELF', 4, 79)
        c.fillText(channel, 49, 79)
      } else if (game) {
        for (let k = 0; k < 9; k++)
          rect(
            40 + (k % 3) * 23,
            9 + Math.floor(k / 3) * 23,
            19,
            19,
            [0, 3, 6, 8].includes(k) ? '#ffd275' : '#41778c',
          )
        for (const x of [23, 115])
          for (let k = 0; k < 4; k++) rect(x, 28 + k * 9, 5, 4, k % 2 ? '#ff9060' : '#68bebc')
      } else if (book) {
        for (let p = 0; p < 2; p++) {
          const x = 12 + p * 60
          rect(x, 7, 57, 70, '#fff3cd')
          for (let n = 0; n < 7; n++) rect(x + 6, 18 + n * 7, n % 3 ? 44 : 36, 2, n ? '#967052' : '#ce7249')
        }
      } else {
        rect(6, 7, 37, 69, '#196271')
        rect(46, 7, 91, 69, '#ebd7aa')
        for (let n = 0; n < 5; n++) {
          rect(12, 13 + n * 12, 7, 7, n % 2 ? '#e4984a' : '#94d4be')
          rect(22, 15 + n * 12, 14, 3, '#fffce3')
          rect(55, 21 + n * 10, n % 2 ? 62 : 50, 3, n === 0 ? '#754736' : '#627685')
        }
      }
    }),
  )
}
function computerScreen(b, f, g, id, config) {
  const desk = id === 'desk',
    tv = id === 'tv'
  const x = desk ? 0.08 : 0,
    y = desk ? 1.496 : tv ? 1.18 : 1.22,
    z = desk ? -0.076 : tv ? 0.35 : 0.03
  const w = tv ? 1.69 : desk ? 1.46 : 1.22,
    h = tv ? 0.94 : desk ? 0.844 : 0.71
  const width = tv ? 0.4 : 0.13
  b.box(x, y, z - width * 0.5, w + 0.14, h + 0.16, width, desk ? 0xf0d29f : iron)
  b.box(x, y, z + 0.012, w + 0.056, h + 0.078, 0.036, 0x142135)
  b.box(x, y - h / 2 - 0.2, z - 0.12, 0.126, 0.28, 0.126, 0x564447)
  b.box(x, y - h / 2 - 0.285, z - 0.06, w * 0.59, 0.07, 0.41, iron)
  const map = !desk
    ? devicePicture(id, config?.issue)
    : sharedTex('screen' + id, () =>
        canvasTex(144, 84, (c, a, k) => {
          c.fillStyle = '#134b63'
          c.fillRect(0, 0, a, k)
          for (let j = 0; j < 54; j += 6) {
            c.fillStyle = [
              '#76c3d6',
              '#62b1cf',
              '#3d90ad',
              '#225178',
              '#264967',
              '#835e65',
              '#c28867',
              '#d5996f',
              '#f1bd75',
            ][j / 6]
            c.fillRect(0, j, a, 6)
          }
          c.fillStyle = '#ffe5ad'
          c.fillRect(101, 25, 16, 16)
          for (let i = 0; i < 144; i++) {
            c.fillStyle = '#2e6274'
            c.fillRect(i, 46 + Math.cos(i / 6) * 4, 1, 13)
          }
          c.fillStyle = '#3a8da2'
          c.fillRect(0, 58, 144, 25)
          for (let j = 0; j < 34; j++) {
            c.fillStyle = j % 3 ? '#7dd2c5' : '#f5c885'
            c.fillRect((13 * j) % 140, 60 + ((j * 2) % 22), 7, 1)
          }
          paintBoat(c, 69, 46, 1)
          c.fillStyle = '#ffecc1'
          for (let j = 0; j < 4; j++) c.fillRect(7, j * 10 + 7, 6, 5)
        }),
      )
  const screen = panel(g, x, y, z + 0.036, w, h, map)
  f.box(x + w / 2 - 0.1, y - h / 2 - 0.046, z + 0.037, 0.052, 0.02, 0.011, 0x63ebc6)
  halo(g, x, y, z + 0.12, w * 1.44, 0x59adff, 0.17)
  return screen
}
export function decorate(parent, o, config) {
  const g = group(parent, o.x, 0, o.z, ((o.rot || 0) * PI) / 2)
  const b = new Batch(g),
    f = new Batch(g)
  let height = 1.05,
    screen = null
  let drop = true
  switch (o.id) {
    case 'mailbox': {
      height = 1.43
      b.box(0, 0.113, 0, 0.342, 0.224, 0.351, trim).box(0, 0.546, 0, 0.118, 0.883, 0.126, wood)
      b.box(0, 1.096, 0, 0.641, 0.486, 0.557, 0xbb3722).box(0, 1.358, 0, 0.73, 0.118, 0.652, 0x953321)
      b.box(0, 1.149, 0.29, 0.576, 0.187, 0.026, 0xd55731)
      b.box(0, 1.169, 0.31, 0.412, 0.044, 0.016, 0x4f2121)
      b.box(-0.344, 1.407, 0, 0.042, 0.638, 0.044, gold)
      if (config.hasMail) {
        f.box(-0.251, 1.687, 0, 0.222, 0.122, 0.052, 0xffb637)
        b.box(0, 1.241, 0.34, 0.32, 0.163, 0.081, white, -0.21, 0.19, 0.03)
      }
      break
    }
    case 'wardrobe':
    case 'wallclock':
    case 'artwork':
      height = o.high
      drop = false
      break
    case 'wallBooks':
      height = 3.07
      drop = false
      break
    case 'desk':
      table(b, 0, 0.83, 0, 3.05, 1.24)
      computerScreen(b, f, g, 'desk')
      shadeLamp(b, f, g, -1.16, 0.917, -0.17, 1.23)
      books(b, 0.965, 0.9, -0.27, 3, 0.8)
      b.box(-0.01, 0.937, 0.387, 1.03, 0.068, 0.3, iron)
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 12; i++)
          b.box(
            i * 0.079 - 0.451,
            0.975,
            0.3 + j * 0.088,
            0.067,
            0.021,
            0.079,
            j === 1 && i === 11 ? 0xc66132 : 0xf3deb4,
          )
      b.ball(0.688, 0.971, 0.406, 0.183, 0.104, 0.23, white)
      b.rod(-0.84, 1.041, 0.414, 0.2, 0.25, 0.2, teal)
      b.rod(-0.84, 1.171, 0.414, 0.18, 0.012, 0.18, dark)
      b.box(-1.03, 0.927, 0.26, 0.47, 0.044, 0.31, 0xfbeaca, 0, 0.32, 0)
      b.rod(1.18, 0.973, 0.3, 0.212, 0.15, 0.212, white)
      for (let i = 0; i < 4; i++)
        b.box(1.14 + i * 0.031, 1.13, 0.28, 0.016, 0.33, 0.02, i % 2 ? 0xb44231 : teal, 0, 0, i * 0.12)
      b.rod(0.1, 0.49, 0.97, 0.62, 0.13, 0.62, trim).rod(0.1, 0.57, 0.97, 0.61, 0.08, 0.61, teal)
      for (const j of [-1, 1])
        for (const i of [-1, 1]) b.box(0.1 + i * 0.171, 0.26, 0.97 + j * 0.171, 0.074, 0.46, 0.074, trim)
      b.box(0.1, 0.924, 1.26, 0.69, 0.34, 0.076, 0x366b68)
      b.box(-0.17, 0.65, 1.26, 0.058, 0.48, 0.063, trim).box(0.37, 0.65, 1.26, 0.058, 0.48, 0.063, trim)
      height = 2.1
      lampLight(g, -0.9, 1.67, 0.17, 0xffb650, 2.9, 3.7)
      break
    case 'bed':
      b.box(0, 0.35, 0, 2.09, 0.56, 3.09, trim).box(0, 0.45, 0, 2.12, 0.25, 3.16, plank)
      b.box(0, 0.79, -1.5, 2.14, 1.57, 0.15, bark).box(0, 1.45, -1.5, 2.23, 0.124, 0.22, light)
      b.box(0, 0.68, 0, 2.01, 0.27, 3, white)
      for (const j of [-1, 1]) {
        b.box(j * 0.466, 0.892, -1.07, 0.87, 0.2, 0.58, 0xffeacb)
        for (const i of [-1, 1])
          b.box(i * 0.99, j < 0 ? 0.83 : 0.42, j * 1.46, 0.129, j < 0 ? 1.68 : 0.9, 0.12, trim)
      }
      b.box(0, 0.82, 0.496, 2.095, 0.31, 2.16, config.accent).box(0, 0.953, -0.44, 2.14, 0.21, 0.41, 0x81bfb5)
      for (let j = 0; j < 9; j++)
        b.box(0, 0.981, 0.02 + j * 0.17, 2.1, 0.019, 0.026, j % 3 === 0 ? 0xf5db97 : 0x6da3a5)
      for (let j = 0; j < 7; j++)
        b.box(-0.9 + j * 0.3, 0.983, 0.59, 0.052, 0.017, 1.75, modcolor(config.accent, 1.38))
      b.box(0, 0.47, 1.55, 2.15, 0.32, 0.11, wood).box(0, 0.24, 1.56, 0.84, 0.26, 0.05, 0x241d24)
      f.box(0, 0.11, 1.585, 0.51, 0.028, 0.02, 0xffb151)
      height = 1.2
      break
    case 'shelf':
      b.box(0, 1.458, -0.31, 2.66, 2.91, 0.19, 0x392327)
      shelf(b, 0.12, 2.865, 0, 0, 2.67, 0.792)
      b.box(-0.26, 1.4, 0.13, 0.105, 2.7, 0.64, wood)
      for (let i = 0; i < 4; i++) {
        const y = 0.69 + i * 0.53
        b.box(0, y, 0, 2.63, 0.07, 0.86, plank)
        books(b, -1.17, y + 0.04, 0.15, 5, 0.95, 171 * i + 32)
        if (i === 2) {
          miniBoat(b, 0.32, y + 0.038, 0.166, 0.4)
          books(b, 0.76, y + 0.03, 0.18, 3, 0.941, 12)
        } else books(b, -0.152, y + 0.04, 0.14, i % 2 ? 8 : 10, 1, 75 * i)
      }
      for (const i of [-0.79, 0, 0.79]) drawer(b, i, 0.39, 0.07, 0.73, 0.39, 0.663)
      b.box(0, 2.95, 0, 2.83, 0.13, 0.88, trim).box(0, 2.85, 0, 2.735, 0.067, 0.91, light)
      flower(b, -0.84, 3.017, 0.029, 1.072, 1)
      books(b, 0.304, 3.017, 0.052, 5, 0.976, 22)
      if (!['library'].includes(config.scene)) {
        f.box(0.33, 0.076, 0.41, 1.6, 0.036, 0.039, 0xffc35e)
        pool(g, 0.32, 0.64, 2.32, 0.81, 0.48, 0.021, 0xffba4a, true)
      }
      height = 3.1
      break
    case 'tv':
      for (const i of [-1, 1]) b.box(0.74 * i, 0.24, 0, 0.11, 0.46, 0.543, trim)
      drawer(b, 0, 0.41, 0, 1.95, 0.34, 0.815, plank)
      b.box(0, 0.572, 0.02, 2.04, 0.078, 0.94, light)
      screen = computerScreen(b, f, g, 'tv', config)
      height = 1.84
      break
    case 'lamp':
      b.rod(0, 0.065, 0, 0.56, 0.13, 0.56, iron)
      b.rod(0, 0.938, 0, 0.057, 1.75, 0.057, gold)
      b.cone(0, 1.947, 0, 0.97, 0.64, 0.97, 0xc96926)
      if (config.lit) {
        f.rod(0, 1.65, 0, 0.815, 0.19, 0.815, 0xffda83)
        f.orb(0, 1.59, 0, 0.345, 0.33, 0.345, 0xffdf8b)
        halo(g, 0, 1.49, 0, 2.4, 0xff9c3c, 0.55)
        pool(g, 0, 0, 3.8, 3.8, 0.43, 0.021, 0xff9a35, true)
        lampLight(g, 0, 1.54, 0, 0xffaf54, 6.3, 4.9)
      } else b.rod(0, 1.65, 0, 0.815, 0.19, 0.815, 0x945333)
      height = 2.3
      break
    case 'radio':
      table(b, 0, 0.638, 0, 1.28, 0.66)
      b.box(0, 1, 0, 1.15, 0.572, 0.56, trim).box(0, 1, 0.269, 1.064, 0.478, 0.052, 0xe3b468)
      b.box(-0.185, 1, 0.309, 0.603, 0.36, 0.055, dark)
      for (let j = 0; j < 6; j++) b.box(-0.182, 0.84 + j * 0.06, 0.34, 0.587, 0.021, 0.01, light)
      for (const x of [0.21, 0.397]) b.rod(x, 0.89, 0.308, 0.135, 0.105, 0.135, iron, PI / 2)
      f.box(0.315, 1.124, 0.301, 0.34, 0.108, 0.042, 0xffb13c)
      b.stick([0.37, 1.3, 0], [-0.31, 1.733, 0], 0.024, iron)
      height = 1.62
      break
    case 'seat':
      b.box(0, 0.26, 0, 1.34, 0.31, 1.15, trim).box(0, 0.57, 0, 1.2, 0.337, 1, 0xd9973b)
      for (const i of [-1, 1]) b.box(0.57 * i, 0.641, 0, 0.262, 0.68, 1.25, 0xb86632)
      b.box(0, 0.984, -0.465, 1.32, 0.952, 0.258, 0xca7339, -0.113)
      b.box(0.069, 1.018, -0.215, 0.72, 0.51, 0.249, 0xffdda6, -0.22, 0.1, -0.15)
      height = 1.42
      break
    case 'attic':
      for (let i = 0; i < 12; i++) b.box(0, 0.16 + i * 0.294, 0.255 - i * 0.054, 1, 0.095, 0.144, plank)
      for (const i of [-1, 1]) b.box(0.514 * i, 1.839, -0.052, 0.104, 3.776, 0.13, wood, -0.17)
      b.box(0, 3.69, -0.1, 1.43, 0.144, 1.11, dark)
      b.box(0, 3.761, -0.1, 1.51, 0.077, 1.124, light)
      height = 3.2
      break
    case 'chest':
      drawer(b, 0, 0.376, 0, 1.39, 0.59, 0.69, wood)
      b.box(0, 0.733, 0, 1.44, 0.17, 0.762, trim).box(0, 0.826, 0, 1.413, 0.048, 0.69, wood)
      for (const j of [-1, 1]) b.box(j * 0.48, 0.488, 0, 0.092, 0.72, 0.791, iron)
      b.box(0, 0.599, 0.394, 0.229, 0.216, 0.036, gold)
      height = 0.88
      break
    case 'plant':
      if (o.action === 'garden') {
        b.rod(0, 0.272, 0, 0.81, 0.544, 0.81, 0xb95536)
        b.rod(0, 0.54, 0, 0.914, 0.163, 0.914, 0xd57b42)
        b.rod(0, 0.635, 0, 0.76, 0.036, 0.76, o.watered ? 0x43291e : 0x806043)
        if (o.planted) flower(b, 0, o.grown ? 0.09 : 0.492, 0, o.grown ? 2.42 : 0.729, 2)
      } else flower(b, 0, 0, 0, 2.23, 2)
      height = 1.85
      break
    case 'rug': {
      const col = ['#893d39', '#225c6c', '#d4a455'][config.theme % 3]
      const rug = sharedTex('rug' + col, () =>
        canvasTex(150, 93, (c, w, h) => {
          c.fillStyle = col
          c.fillRect(0, 0, w, h)
          for (let j = 0; j < 4; j++) {
            c.strokeStyle = ['#e2a150', '#783631', '#edd7a0', '#ac5f32'][j]
            c.lineWidth = j === 3 ? 2 : 1
            c.strokeRect(3 + j * 2, 3 + j * 2, w - 6 - j * 4, h - 6 - j * 4)
          }
          for (let x = 16; x < 142; x += 13)
            for (let y = 15; y < 88; y += 12) {
              c.fillStyle = y % 5 === 0 ? '#f2ac61' : '#df914b'
              c.fillRect(x - 2, y, 5, 1)
              c.fillRect(x, y - 2, 1, 5)
            }
          for (let j = 0; j < 4; j++) {
            c.beginPath()
            c.moveTo(75, 13 + j * 5)
            c.lineTo(119 - j * 7, 46)
            c.lineTo(75, 79 - j * 5)
            c.lineTo(31 + j * 7, 46)
            c.closePath()
            c.fillStyle = ['#ecae60', '#314762', '#e0a65d', '#344e54'][j]
            c.fill()
          }
          c.fillStyle = '#fda64a'
          c.fillRect(70, 43, 10, 6)
          c.fillStyle = '#f8da82'
          c.fillRect(73, 40, 4, 12)
        }),
      )
      panel(g, 0, 0.024, 0, 3.7, 2.3, rug, 0, -PI / 2, true)
      for (let i = 0; i < 19; i++)
        for (let j of [-1, 1]) b.box(1.9 * j, 0.018, -1.1 + i * 0.12, 0.13, 0.014, 0.05, 0xffda9b)
      drop = false
      height = 0.02
      break
    }
    case 'passage':
    case 'back':
    case 'exit': {
      if (o.z < 0) {
        b.box(0, 1.38, -0.1, 1.8, 2.76, 0.14, bark)
          .box(0, 1.3, 0, 1.62, 2.59, 0.1, wood)
          .box(0.521, 1.178, 0.082, 0.121, 0.12, 0.14, gold)
        height = 2.64
      } else {
        if (o.id === 'passage') {
          b.box(0, 0.047, -0.24, 1.62, 0.074, 0.998, bark)
          for (let i = 0; i < 6; i++) b.box((i - 2.5) * 0.25, 0.096, -0.24, 0.231, 0.055, 0.931, plank)
          b.box(0, 0.141, -0.37, 0.35, 0.074, 0.13, gold)
          height = 0.18
        } else {
          b.box(0, 0.054, 0.062, 1.997, 0.097, 0.337, trim)
          b.box(0, 0.108, 0.06, 1.861, 0.022, 0.189, light)
          height = 2.91
        }
      }
      break
    }
    case 'window':
      height = 2.7
      drop = false
      break
    case 'journal':
    case 'tablet':
    case 'laptop':
    case 'game':
    case 'box':
    case 'coffee':
    case 'case': {
      table(b, 0, 0.86, 0, o.w, o.d)
      if (o.id === 'case') {
        specimen(b, 0, 0.94, 0.012, config.display, 1.034)
        for (let i of [-1, 1])
          for (let j of [-1, 1]) b.box(0.843 * i, 1.424, 0.38 * j, 0.043, 1.07, 0.043, gold)
        b.box(0, 1.95, 0, 1.78, 0.064, 0.81, trim)
      } else if (['tablet', 'laptop', 'game'].includes(o.id)) {
        screen = computerScreen(b, f, g, o.id, config)
        b.box(0, 0.953, 0.318, 1.22, 0.044, 0.243, iron)
        for (const i of [-1, 1]) b.rod(i * 0.32, 0.998, 0.362, 0.094, 0.079, 0.094, 0xe55631)
      } else if (o.id === 'box') {
        miniBoat(b, 0.38, 0.939, 0.049, 0.93)
        shadeLamp(b, f, g, -1.087, 0.958, 0.028, 1.34)
        b.box(-0.636, 0.954, 0.239, 0.63, 0.042, 0.472, white, 0, -0.22)
        books(b, 0.926, 0.934, -0.222, 3, 0.79)
      } else if (o.id === 'coffee') {
        b.rod(-0.28, 1.016, 0.02, 0.24, 0.2, 0.24, teal)
        b.rod(0.22, 0.955, 0.12, 0.45, 0.052, 0.45, white)
        b.ball(0.235, 1.04, 0.13, 0.38, 0.17, 0.27, 0xe59434)
      } else {
        b.box(0, 0.967, 0, 0.88, 0.086, 0.61, 0x984131).box(0, 1.017, 0, 0.783, 0.052, 0.538, white)
        b.box(0.02, 1.055, 0.01, 0.025, 0.05, 0.52, bark)
        books(b, 0.44, 0.935, -0.186, 2, 0.91)
      }
      height = 1.6
      break
    }
    case 'photo':
      frame(b, g, 0, 1.92, 0, 1.387, 1.06, config.display)
      height = 2.5
      drop = false
      break
    case 'binoculars':
      for (let i = 0; i < 3; i++) {
        const a = (i * tau) / 3
        b.stick([Math.cos(a) * 0.54, 0, Math.sin(a) * 0.54], [0, 1.34, 0], 0.07, wood)
      }
      b.rod(0, 1.58, 0, 0.39, 1.71, 0.39, iron, 0, 0.0, 1.1)
      b.rod(-0.68, 1.931, 0, 0.45, 0.16, 0.45, gold, 0, 0, 1.1)
      b.rod(0.74, 1.202, 0, 0.234, 0.304, 0.234, bark, 0, 0, 1.1)
      height = 2.09
      break
    case 'drawing':
      b.box(0, 0.983, 0, 0.085, 1.96, 0.227, trim)
      frame(b, g, 0, 1.519, 0.094, 1.257, 0.993, config.display)
      height = 2.05
      break
    case 'server':
      b.box(0, 1.1, 0, 1.297, 2.2, 0.9, iron)
      for (let i = 0; i < 7; i++) {
        b.box(0, 0.245 + i * 0.28, 0.462, 1.161, 0.227, 0.04, 0x42647b)
        for (let j = 0; j < 5; j++)
          f.box(
            -0.395 + j * 0.137,
            0.24 + i * 0.28,
            0.502,
            0.052,
            0.062,
            0.019,
            (i + j) % 3 ? 0xffbd62 : 0x52edba,
          )
      }
      height = 2.24
      break
    case 'gift':
      b.box(0, 0.31, 0, 0.732, 0.62, 0.632, 0x42808f)
      b.box(0, 0.338, 0, 0.167, 0.692, 0.643, 0xffc65c)
      height = 0.7
      break
  }
  if (o.id === 'chest' && config.stored > 0) {
    if (config.stored >= 1) specimen(b, -0.34, 0.88, 0, config.chestType, 0.51)
    if (config.stored >= 2) specimen(b, 0.34, 0.88, 0, 4, 0.52)
  }
  if (drop) pool(g, 0, 0, o.w * 1.56, o.d * 1.74, 0.42, 0.028)
  b.finish()
  f.finish({ flat: true })
  return { g, o, height, screen }
}

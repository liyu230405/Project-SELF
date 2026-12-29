// A subtidal workshop, a service tunnel, and the rafters of the island house.
import {
  PI,
  tau,
  group,
  Batch,
  sharedTex,
  canvasTex,
  panel,
  halo,
  pool,
  lampLight,
  randomGen,
  modcolor,
  palette as P,
} from './shapes.js'

const { iron, light, wood, trim, gold } = P
function fan(x, y, z, b, r, co) {
  for (let k = 0; k < 20; k++) {
    const a = (tau * k) / 20
    b.box(x + r * Math.cos(a), y + r * Math.sin(a), z, 0.125 * r, 0.34 * r, 0.13, co, 0, 0, a)
  }
  for (let k = 0; k < 7; k++) {
    const a = (tau * k) / 7
    b.stick([x, y, z], [x + r * Math.cos(a), y + r * Math.sin(a), z], 0.047, co)
  }
  b.rod(x, y, z, 0.31 * r, 0.3, 0.31 * r, gold, PI / 2)
}
function bubbleTex() {
  return sharedTex('waterglass', () =>
    canvasTex(330, 102, (c, w, h) => {
      const r = randomGen(918)
      const sky = c.createLinearGradient(0, 0, 0, h)
      ;['#8ee6d6', '#32adaf', '#196a85', '#07354d'].forEach((s, i) => sky.addColorStop(i / 3, s))
      c.fillStyle = sky
      c.fillRect(0, 0, w, h)
      for (let j = 0; j < 60; j++) {
        const ax = Math.floor(r() * 380)
        c.fillStyle = 'rgba(198,249,236,.068)'
        const thick = 2 + r() * 7
        for (let i = 0; i < 67; i++) c.fillRect(Math.floor(ax - i * 0.625), i, thick, 1)
      }
      for (let i = 0; i < 280; i++) {
        const x = r() * 330,
          y = r() * 100
        c.fillStyle = i % 3 ? '#8beda757' : '#9dd9f6b3'
        c.fillRect(x, y, 1.5, 1.256)
      }
      for (let i = 0; i < 84; i++) {
        const x = r() * w,
          d = r() * 26
        for (let j = 0; j < d; j++) {
          const u = x + Math.sin(j * 0.21 + i * 4) * 2.1
          c.fillStyle = ['#0b4958', '#13898b', '#43a693', '#0f5264'][i % 4]
          c.fillRect(u, 101 - j, 1.5, 2)
          if (j % 4 === 0) c.fillRect(u + ((j % 3) - 1) * 3, 101 - j, 4, 1)
        }
      }
      for (let i = 0; i < 33; i++) {
        const x = r() * w,
          y = 53 + Math.sin(x / 60) * 16 + r() * 23
        c.fillStyle = i % 4 === 0 ? '#92cdbe' : '#166377'
        c.fillRect(x, y, 6, 2)
        c.fillRect(x - 2, y - 1, 1, 4)
      }
    }),
  )
}
function lamp(b, f, g, x, y, z, kind) {
  b.box(x, y, z, 0.27, 0.65, 0.22, iron)
  f.box(x, y, z + 0.13, 0.192, 0.47, 0.139, kind ? 0x71ffee : 0xffbd45)
  for (let i of [-1, 1]) b.box(x, y + i * 0.27, z + 0.1, 0.369, 0.065, 0.353, 0xa06f46)
  halo(g, x, y, z + 0.14, 1.08, kind ? 0x00d5ff : 0xff9031, 0.57)
}
export function hiddenRoom(parent, scene, w, stage) {
  const pipe = 0xad6c4d,
    g = group(parent),
    b = new Batch(g),
    f = new Batch(g),
    r = randomGen(280)
  const sec = scene === 'secret'
  stage.submerged = sec
  // A cut through the rock below the island, with a narrow lighted trail.
  b.box(0, -0.56, 0, 13.36, 1.045, 9.4, 0x102235)
  for (let i = -12; i <= 12; i++)
    for (let j = -9; j <= 9; j++) {
      const x = i * 0.53,
        z = 0.477 * j
      b.box(x, -0.039, z, 0.522, 0.075, 0.468, modcolor(sec ? 0x324556 : 0x493933, 0.65 + r() * 0.41))
      if (!sec && Math.abs(i) < 3)
        b.box(x, 0.005, z, 0.501, 0.021, 0.451, modcolor(0x855136, 0.65 + r() * 0.47))
      if (!sec && i % 6 === 0 && j % 2 === 1) f.box(x, 0.011, z, 0.08, 0.021, 0.34, 0xce772c)
    }
  for (const j of [-1, 1]) {
    for (let k = 0; k < 36; k++) {
      const z = -4.57 + k * 0.258,
        x = j * (6.8 + r() * 0.76)
      b.ball(x, -0.94 + r() * 0.7, z, 1.96, 1 + r(), 1.29, k % 2 ? 0x2c3c4f : 0x465062, 0.1, r(), 0.36)
      if (k % 4 === 2) {
        for (let i = 0; i < 3; i++) {
          const c = sec ? [0x45c9dd, 0x2171a0, 0x37a88f] : [0xc17834, 0xb85d35, 0x80522d]
          b.cone(x + i * 0.157, 0.149, z, 0.176, 0.79, 0.18, c[i], i * 0.36, 0.049, (i - 1) * 0.37)
        }
      }
    }
    for (let k = 0; k < 9; k++)
      b.ball((1.8 + 0.57 * k) * j, -0.92 + r() * 0.349, 4.75, 1.41, 1.3, 1.38, 0x28394b, r(), r(), r())
  }
  for (let i = -3; i <= 3; i++) b.box(i * 0.6, -0.53, 5.26, 0.48, 0.43, 2.92, 0x344657)
  const wall = group(g),
    u = new Batch(wall),
    emit = new Batch(wall)
  stage.walls.push({ g: wall, dir: [0, -1] })
  for (let i = 0; i < 12; i++) {
    for (let j = -6; j <= 6; j++)
      u.box(j + 0.228 * (i % 2), i * 0.335, -4.578, 0.986, 0.313, 0.36, modcolor(0x384858, r() * 0.62 + 0.64))
  }
  for (let j of [-1, 1]) {
    const l = group(g, j * 6.52, 0, 0, (-j * PI) / 2),
      a = new Batch(l),
      e = new Batch(l)
    stage.walls.push({ g: l, dir: [j, 0] })
    for (let i = 0; i < 10; i++) {
      a.box(0, 0.18 + i * 0.325, 0, 9.17, 0.313, 0.22, i % 2 ? 0x243244 : 0x2b3c4a)
    }
    for (let k of [-4.24, -2.11, 0, 2.11, 4.24]) {
      a.box(k, 1.69, 0.13, 0.17, 3.42, 0.215, iron)
      a.stick([k, 2.83, 0.1], [k, 3.51, 0.57], 0.19, 0x465b6c)
      if (k === 2.11 || k === -2.11) lamp(a, e, l, k, 2.19, 0.27, sec)
    }
    for (const y of [1.27, 3.31]) {
      a.rod(0, y, 0.201, y > 2 ? 0.188 : 0.077, 9.2, y > 2 ? 0.188 : 0.077, pipe, 0, 0, PI / 2)
      for (let k = -3; k <= 3; k += 1.5)
        a.rod(k, y, 0.203, y > 2 ? 0.234 : 0.112, 0.075, y > 2 ? 0.234 : 0.112, light, 0, 0, PI / 2)
    }
    a.finish()
    e.finish({ flat: true })
  }
  if (sec) {
    // Aquarium is assembled from a hand-drawn texture and a separate school of swimming fish.
    const x = -0.292
    u.box(x, 2.578, -4.25, 7.69, 2.696, 0.241, iron)
    for (let j of [-1, 1]) u.box(x, 2.523 + 1.29 * j, -4.09, 7.85, 0.144, 0.17, pipe)
    panel(wall, x, 2.546, -4.091, 7.418, 2.399, bubbleTex())
    for (const k of [-3.72, -1.96, 1.96, 3.72]) {
      u.box(k + x, 2.56, -4.013, 0.065, 2.431, 0.07, 0x1b3c49)
      for (let j of [-1, 1]) u.box(k + x, 2.535 + j * 1.16, -3.984, 0.17, 0.152, 0.054, gold)
    }
    stage.fish = []
    for (let i = 0; i < 7; i++) {
      const fish = group(wall),
        b = new Batch(fish)
      const tint = [0xff8456, 0xffcc71, 0xffd790, 0x83ffe2][i % 4]
      b.ball(0, 0, 0, 0.242, 0.118, 0.063, tint)
      b.cone(-0.132, 0, 0, 0.136, 0.119, 0.087, tint, 0, 0, -PI / 2)
      b.box(0.07, 0.018, 0.032, 0.026, 0.023, 0.012, iron)
      b.finish({ flat: true })
      stage.fish.push([fish, r() * 6, 1.949 + r() * 1.43, 0.28 + r() * 0.53])
    }
    fan(4.469, 2.36, -4.25, u, 0.773, 0xe9a759)
    fan(5.52, 2.9, -4.249, u, 0.39, pipe)
    for (let i of [-1, 1]) {
      lamp(u, emit, wall, 5.93 * i, 2.22, -4.108, true)
      u.rod(5.654 * i, 1.63, -4.141, 0.125, 3.28, 0.122, pipe)
      pool(g, 3 * i, 0.786, 6, 5, 0.25, 0.03, 0x2aa0b0, true)
    }
    lampLight(g, -1, 2.2, -3.34, 0x37d7f9, 8, 6.52)
  } else {
    for (const j of [-1, 1]) {
      u.box(1.04 * j, 1.42, -3.95, 0.206, 2.86, 0.361, trim)
      u.rod(3.98 * j, 1.86, -4.077, 0.183, 3.738, 0.181, pipe)
      lamp(u, emit, wall, 1.33 * j, 1.888, -4.121, false)
      for (let k = 0; k < 13; k++) {
        const x = (1.55 + r() * 4.74) * j
        u.ball(x, 2.98 + r() * 0.939, -4.211, 1.55, r() + 0.79, 1.238, 0x37485c, r(), r(), r())
      }
      for (let j = 0; j < 4; j++) {
        const x = -2.8 + j * 1.7
        u.rod(x, 3.57, -4.127, 0.07, 1.4, 0.089, gold)
      }
    }
    u.box(0, 2.9, -3.97, 2.42, 0.254, 0.329, wood)
    u.box(0, 3.56, -4.047, 13.1, 0.183, 0.205, pipe)
    lampLight(g, 0, 2, -3.37, 0xff923f, 4.91, 6)
  }
  b.finish()
  f.finish({ flat: true })
  u.finish()
  emit.finish({ flat: true })
}
export function rafters(main, stage) {
  const b = new Batch(main),
    f = new Batch(main)
  for (const side of [-1, 1]) {
    for (let j = 0; j < 12; j++)
      b.box(
        side * (3.24 - j * 0.272),
        4.221 + j * 0.114,
        -4.49,
        6.46 - j * 0.539,
        0.132,
        0.25,
        modcolor(wood, j % 2 ? 0.83 : 0.91),
      )
    b.stick([0, 5.66, -4.419], [side * 6.6, 4.209, -4.409], 0.19, trim)
    b.stick([side * 4.94, 3.51, -4.008], [0, 5.51, -4.008], 0.145, light)
    for (const j of [0, 1, 2]) {
      const x = (1.31 + j * 0.899) * side
      b.stick([x, 5.352 - j * 0.317, -4.03], [x, 4.419, -4.03], 0.025, iron)
      f.ball(x, 4.38, -4.03, 0.138, 0.138, 0.138, j % 2 ? 0xffdf7b : 0xffad42)
      halo(main, x, 4.379, -4.043, 0.956, 0xffb049, 0.43)
    }
  }
  b.rod(0, 4.893, -4.202, 0.93, 0.136, 0.93, iron, PI / 2)
  f.rod(0, 4.895, -4.104, 0.719, 0.125, 0.719, 0x7aede1, PI / 2)
  b.box(0, 4.882, -4.035, 0.804, 0.053, 0.111, wood)
  b.box(0, 4.882, -4.035, 0.064, 0.801, 0.111, wood)
  b.finish()
  f.finish({ flat: true })
}

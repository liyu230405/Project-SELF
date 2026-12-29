import * as T from 'three'
import { canvasTex, group, sharedTex, pool } from './shapes.js'
import { colors } from './catalog.js'

const hides = [
  ['#ffca96', '#e89263', '#bb6348'],
  ['#ffe0bb', '#ecae89', '#c5806a'],
  ['#d39266', '#b46c48', '#7c4938'],
  ['#966545', '#804a35', '#502e2b'],
]
const locks = [
  ['#302135', '#4b3443', '#72464a'],
  ['#4e3027', '#804531', '#b16341'],
  ['#372b38', '#654753', '#986967'],
  ['#99633e', '#bd8857', '#ecc463'],
  ['#2b2c44', '#3d4359', '#5a6980'],
]
function shade(hex, n) {
  return '#' + new T.Color(hex).multiplyScalar(n).getHexString()
}
function pixelHair(r, profile, back, head, y) {
  const [c, b, l] = locks[profile.hair] || locks[0],
    ink = '#231d2a'
  if (profile.hair === 2) {
    r(6, 5 + y, 21, 16, ink)
    r(4, 10 + y, 4, 17, c)
    r(24, 8 + y, 5, 20, c)
    r(5, 18 + y, 2, 11, b)
  }
  if (profile.hair === 4) {
    r(11, 1 + y, 10, 5, c)
    r(12, y, 7, 5, b)
    r(13, y, 4, 1, l)
  }
  r(10, 3 + y, 13, 3, ink)
  r(8, y + 5, 18, 4, ink)
  r(7, 7 + y, 20, 7, ink)
  r(6, 10 + y, 3, 8, ink)
  r(24, 9 + y, 3, 9, ink)
  r(10, 4 + y, 12, 4, c)
  r(8, 7 + y, 17, 5, c)
  r(7, 10 + y, 2, 6, c)
  r(24, 10 + y, 2, 6, c)
  r(12, 5 + y, 7, 1, b)
  r(9, 7 + y, 6, 2, b)
  r(8, 9 + y, 3, 1, b)
  r(14, 5 + y, 4, 1, l)
  r(10, 7 + y, 3, 1, l)
  if (profile.hair === 0 || profile.hair === 1) {
    r(8, 4 + y, 5, 3, c)
    r(13, y + 2, 5, 3, c)
    r(18, y + 1, 3, 5, c)
    r(21, 3 + y, 3, 3, c)
    r(23, y + 2, 2, 2, c)
    r(24, 6 + y, 4, 2, c)
    r(5, 8 + y, 3, 2, c)
    r(11, y + 4, 4, 1, b)
    r(16, 3 + y, 3, 1, b)
    r(6, y + 12, 1, 4, b)
  }
  if (back) {
    r(7, y + 11, 19, 8, c)
    r(9, y + 18, 15, 3, c)
    r(12, y + 21, 9, 1, c)
    r(7, 14 + y, 2, 3, b)
    if (profile.hair === 2) {
      r(7, 17 + y, 19, 9, c)
      r(8, 25 + y, 16, 3, c)
      r(9, 11 + y, 3, 14, b)
      r(12, 21 + y, 2, 6, b)
    }
    for (let i = 0; i < 3; i++) r(10 + i * 5, y + 17, 2, 5 - (i % 2), c)
  } else {
    for (const [x, w, h] of [
      [8, 3, 6],
      [11, 2, 3],
      [13, 2, 2],
      [15, 3, 5],
      [19, 2, 3],
      [21, 2, 2],
      [23, 2, 5],
    ])
      r(x, y + 9, w, h, c)
    if (profile.hair === 3) {
      r(9, y + 8, 14, 4, b)
      r(10, y + 9, 4, 4, b)
    }
  }
  if (profile.hair === 4) {
    r(7, 8 + y, 19, 4, '#21334c')
    r(8, 7 + y, 14, 3, '#406389')
    r(10, y + 6, 12, 1, '#537da4')
    r(17, y + 8, 4, 2, '#f6b454')
    if (!back) r(12, y + 11, 15, 2, '#1d2c40')
  }
}
function characterCanvas(p, face, frame, blink, pose) {
  const id = [p.coat, p.hair, p.skin, face, frame, blink, pose, p.i % 3 === 1].join(':')
  return sharedTex('c' + id, () =>
    canvasTex(34, 56, (c) => {
      const back = face === 2,
        side = face === 1
      const r = (x, y, w, h, f) => {
        c.fillStyle = f
        c.fillRect(x, y, w, h)
      }
      const ink = '#231d2a',
        [skin, s1, s2] = hides[p.skin] || hides[0],
        coat = colors[p.coat],
        co1 = shade(coat, 0.65),
        co2 = shade(coat, 0.36),
        high = shade(coat, 1.55)
      const bob = frame ? 1 : 0,
        y = 2 - bob + (pose === 'sit' ? 6 : 0)
      let swing = frame === 1 ? 2 : frame === 2 ? -2 : 0
      if (pose === 'sit') swing = 0
      for (const dir of [-1, 1]) {
        const left = dir === -1,
          x = (left ? 10 : 17) + (side ? 1 : 0) + dir * swing,
          y0 = dir * swing > 0 ? -2 : 0
        r(x, 37, 7, 13 + y0, ink)
        r(x + 1, 38, 5, 10 + y0, '#36415b')
        r(x + 1, 40, 4, 7 + y0, '#4d5b74')
        r(x + 1, 47 + y0, 5, 2, '#d3b294')
        const foot = x + (left && !side ? -2 : 0)
        r(foot, 49 + y0, 9, 4, ink)
        r(foot + 1, 49 + y0, 6, 2, '#885338')
        r(foot + 1, 51 + y0, 7, 1, '#ffcb82')
      }
      r(10, y + 22, 13, 17, ink)
      r(8, y + 26, 17, 12, ink)
      r(9, y + 25, 15, 12, co1)
      r(13, y + 24, 10, 11, coat)
      r(16, y + 25, 6, 6, high)
      r(10, y + 36, 14, 1, co2)
      r(14, y + 37, 7, 1, coat)
      for (const dir of [-1, 1]) {
        const left = dir === -1,
          x = left ? 6 : 22,
          pitch = pose === 'wave' && !left ? -10 : dir * swing
        r(x, y + 26 + pitch, 5, 11, ink)
        r(x, y + 34 + pitch, 5, 5, ink)
        r(x + 1, y + 35 + pitch, 3, 3, skin)
        r(x + 1, y + 37 + pitch, 2, 1, s1)
        r(x + 1, y + 25 + pitch, 4, 10, co2)
        r(x + 1, y + 26 + pitch, 3, 7, coat)
        r(x + 1, y + 26 + pitch, 2, 4, high)
        if (pose === 'wave' && !left) {
          r(x + 2, y + 14, 5, 9, ink)
          r(x + 3, y + 15, 3, 7, skin)
          r(x + 2, y + 21, 4, 8, coat)
        }
      }
      if (!back) {
        r(15, y + 23, 5, 5, '#ffd997')
        r(16, y + 26, 3, 11, '#f7ece0')
        r(19, y + 26, 1, 10, co2)
        r(11, y + 30, 3, 2, '#5b3830')
        r(12, y + 30, 1, 1, '#ebbf78')
        r(10, y + 23, 14, 2, co2)
        r(12, y + 24, 9, 2, coat)
      } else {
        r(9, y + 22, 15, 7, co2)
        r(10, y + 22, 12, 5, coat)
        r(10, y + 28, 13, 9, '#352638')
        r(11, y + 28, 11, 8, '#935436')
        r(12, y + 29, 9, 6, '#bd7541')
        r(11, y + 32, 11, 1, '#5a3231')
        r(16, y + 31, 2, 3, '#ffdd89')
      }
      // layered silhouette, shadow under hair, ears, light in eyes
      const ex = side ? 1 : 0
      r(10 + ex, y + 6, 13, 17, ink)
      r(8 + ex, y + 9, 17, 12, ink)
      r(11 + ex, y + 21, 12, 3, ink)
      r(6, y + 14, 21, 5, ink)
      r(7, y + 15, 19, 3, s1)
      r(9 + ex, y + 9, 15, 11, s1)
      r(10 + ex, y + 12, 14, 8, skin)
      r(11 + ex, y + 19, 12, 3, skin)
      r(13 + ex, y + 22, 8, 1, s1)
      r(11 + ex, y + 13, 2, 5, s1)
      if (!back) {
        const eyes = side ? [21] : [13, 21]
        for (const xx of eyes) {
          r(xx - 1, y + 13, 3, 1, '#774237')
          r(xx, y + 15, 2, blink ? 1 : 3, ink)
          if (!blink) r(xx, y + 15, 1, 1, '#fff7d6')
          r(xx - 1, y + 18, 3, 1, '#ec9478')
        }
        r(side ? 23 : 17, y + 20, 2, 1, s2)
        if (side) {
          r(24, y + 16, 3, 3, s1)
          r(13, y + 15, 3, 4, s1)
        }
        if (p.i % 3 === 1 && !side) {
          r(11, y + 14, 13, 1, '#453337')
          r(11, y + 17, 5, 1, ink)
          r(19, y + 17, 5, 1, ink)
          for (const x of [11, 16, 19, 24]) r(x, 14 + y, 1, 4, ink)
        }
      }
      pixelHair(r, p, back, side, y)
      if (side) {
        r(7, y + 11, 7, 10, locks[p.hair][0])
        r(10, y + 18, 5, 4, locks[p.hair][0])
      }
    }),
  )
}
export function avatarData(p) {
  return characterCanvas(p, 0, 0, false, '').image.toDataURL()
}
export function makePerson(parent, p, scale = 1) {
  const g = group(parent)
  const mat = new T.SpriteMaterial({
    map: characterCanvas(p, 0, 0, false, ''),
    transparent: true,
    alphaTest: 0.5,
  })
  const s = new T.Sprite(mat)
  g.add(s)
  const height = 1.96 * scale
  s.scale.set((height * 34) / 56, height, 1)
  s.center.set(0.5, 0.055)
  const ground = pool(g, 0, 0, 1.14 * scale, 0.64 * scale, 0.64, 0.036)
  const a = {
    g,
    p,
    s,
    ground,
    target: [],
    dir: Math.PI * 0.06,
    walking: false,
    pose: '',
    scale,
    tf: -1,
    step: 0,
  }
  return a
}
export function animatePerson(a, time, delta, yaw) {
  if (a.walking) a.step += delta
  const rel = a.dir - yaw,
    f = Math.cos(rel),
    l = Math.sin(rel)
  const facing = f < -0.62 ? 2 : f < 0.64 ? 1 : 0
  const frame = a.walking ? [0, 1, 0, 2][Math.floor(a.step / 114) % 4] : 0
  const blink = (time + (a.p.i + 2) * 373) % 4120 < 115 || a.pose === 'sleep'
  const tf = [a.p.coat, a.p.hair, a.p.skin, facing, frame, blink, a.pose, l < 0].join()
  if (tf !== a.tf) {
    const original = characterCanvas(a.p, facing, frame, blink, a.pose)
    a.s.material.map =
      l < 0
        ? sharedTex('mirror' + original.uuid, () => {
            const t = original.clone()
            t.offset.set(1, 0)
            t.repeat.set(-1, 1)
            t.needsUpdate = true
            return t
          })
        : original
    a.tf = tf
  }
  a.s.scale.x = Math.abs(a.s.scale.x)
  a.s.material.rotation = a.pose === 'sleep' ? -Math.PI / 2 : 0
  a.s.position.y = a.pose === 'sleep' ? 0.58 : a.pose === 'sit' ? 0.1 : Math.sin(time * 0.003 + a.p.i) * 0.014
  a.g.rotation.y = 0
}
export function kitty(parent) {
  const tex = sharedTex('cat', () =>
    canvasTex(28, 22, (c) => {
      const r = (x, y, w, h, k) => {
        c.fillStyle = k
        c.fillRect(x, y, w, h)
      }
      r(2, 9, 24, 11, '#512e25')
      r(3, 7, 16, 12, '#b15227')
      r(5, 7, 12, 9, '#ee8d37')
      r(12, 5, 13, 13, '#592d26')
      for (let i = 0; i < 5; i++) {
        r(12, 1 + i, i + 1, 1, '#733527')
        r(25 - i, 1 + i, i + 1, 1, '#733527')
      }
      r(13, 6, 11, 9, '#ffae4b')
      r(18, 6, 2, 5, '#ffda92')
      r(15, 11, 2, 2, '#301b22')
      r(21, 11, 2, 2, '#301b22')
      r(16, 14, 6, 3, '#ffefcc')
      r(18, 14, 2, 1, '#914c3b')
      r(0, 3, 3, 10, '#864125')
      r(0, 3, 3, 3, '#e88b35')
      r(5, 17, 4, 3, '#ffd69d')
      r(17, 17, 5, 3, '#ffd69d')
    }),
  )
  const a = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.5 }))
  a.scale.set(1.06, 0.82, 1)
  a.center.set(0.5, 0.1)
  parent.add(a)
  return a
}

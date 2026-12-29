import * as T from 'three'
import { mix } from './sim.js'
export const PI = Math.PI,
  tau = 2 * PI
export const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const randomGen = (s) => {
  let i = 0
  return () => mix(s, ++i) / 4294967296
}
export const modcolor = (s, k) => new T.Color(s).multiplyScalar(k)
const colors = new Map()
function color(v) {
  if (v?.isColor) return v
  if (!colors.has(v)) colors.set(v, new T.Color(v))
  return colors.get(v)
}
export const palette = {
  bark: 0x542e2b,
  beam: 0x824527,
  wood: 0xaf6436,
  light: 0xe0a858,
  dark: 0x3a2424,
  trim: 0x673a2a,
  plank: 0xbc7648,
  white: 0xf7e7c3,
  wall: 0xf1c689,
  teal: 0x267775,
  blue: 0x2a485d,
  iron: 0x2b3040,
  leaf: 0x5c9363,
  rose: 0xe47872,
  gold: 0xeba852,
  aqua: 0x88c3b2,
}
const basic = {
  box: new T.BoxGeometry(1, 1, 1),
  drum: new T.CylinderGeometry(0.5, 0.5, 1, 12),
  cone: new T.ConeGeometry(0.5, 1, 9),
  ball: new T.DodecahedronGeometry(0.53, 0),
  cap: new T.SphereGeometry(0.5, 18, 8, 0, tau, 0, PI / 2),
  orb: new T.SphereGeometry(0.5, 12, 7),
}
const pos = new T.Vector3(),
  nor = new T.Vector3(),
  matrix = new T.Matrix4(),
  nmat = new T.Matrix3(),
  qt = new T.Quaternion(),
  rot = new T.Euler()
export const Y = new T.Vector3(0, 1, 0)
export function group(parent, x = 0, y = 0, z = 0, angle = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  g.rotation.y = angle
  parent.add(g)
  return g
}
export class Batch {
  constructor(g) {
    this.g = g
    this.p = []
    this.n = []
    this.c = []
    this.q = []
  }
  shape(geo, x, y, z, w, h, d, tint, rx = 0, ry = 0, rz = 0) {
    const c = color(tint),
      base = this.p.length / 3
    if (rx?.isQuaternion) qt.copy(rx)
    else qt.setFromEuler(rot.set(rx, ry, rz, 'YXZ'))
    matrix.compose(pos.set(x, y, z), qt, nor.set(w, h, d))
    nmat.getNormalMatrix(matrix)
    const pp = geo.getAttribute('position'),
      nn = geo.getAttribute('normal')
    for (let i = 0; i < pp.count; i++) {
      pos.fromBufferAttribute(pp, i).applyMatrix4(matrix)
      nor.fromBufferAttribute(nn, i).applyNormalMatrix(nmat)
      this.p.push(pos.x, pos.y, pos.z)
      this.n.push(nor.x, nor.y, nor.z)
      this.c.push(c.r, c.g, c.b)
    }
    if (geo.index) {
      for (const a of geo.index.array) this.q.push(a + base)
    } else for (let i = 0; i < pp.count; i++) this.q.push(base + i)
    return this
  }
  box(...args) {
    return this.shape(basic.box, ...args)
  }
  rod(...args) {
    return this.shape(basic.drum, ...args)
  }
  dome(...args) {
    return this.shape(basic.cap, ...args)
  }
  ball(...args) {
    return this.shape(basic.ball, ...args)
  }
  orb(...args) {
    return this.shape(basic.orb, ...args)
  }
  cone(...args) {
    return this.shape(basic.cone, ...args)
  }
  stick(from, to, width, col, round = false) {
    const p = v3(...from),
      v = v3(...to).sub(p),
      len = v.length()
    if (!len) return this
    p.addScaledVector(v, 0.5)
    return this.shape(
      round ? basic.drum : basic.box,
      p.x,
      p.y,
      p.z,
      width,
      len,
      width,
      col,
      new T.Quaternion().setFromUnitVectors(Y, v.normalize()),
    )
  }
  finish(opts = {}) {
    if (!this.p.length) return null
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    geo.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    geo.setIndex(this.q)
    const args = { vertexColors: true }
    const mat = opts.flat ? new T.MeshBasicMaterial(args) : new T.MeshLambertMaterial(args)
    const m = new T.Mesh(geo, mat)
    m.castShadow = !opts.flat && opts.cast !== false
    m.receiveShadow = !opts.flat
    this.g.add(m)
    this.p = this.n = this.c = this.q = null
    return m
  }
}
export function canvasTex(w, h, paint, smooth = false) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  paint(ctx, w, h)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  if (!smooth) {
    t.magFilter = T.NearestFilter
    t.minFilter = T.NearestMipmapLinearFilter
  }
  return t
}
export function panel(g, x, y, z, w, h, map, ry = 0, rx = 0, lit = false) {
  const plane = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new (lit ? T.MeshLambertMaterial : T.MeshBasicMaterial)({
      map,
      side: T.DoubleSide,
      transparent: true,
      alphaTest: 0.09,
      depthWrite: true,
    }),
  )
  plane.position.set(x, y, z)
  plane.rotation.order = 'YXZ'
  plane.rotation.set(rx, ry, 0)
  g.add(plane)
  return plane
}
const shared = new Map()
export function sharedTex(name, fn) {
  if (!shared.has(name)) {
    const t = fn()
    t.userData.shared = true
    shared.set(name, t)
  }
  return shared.get(name)
}
export function softTex() {
  return sharedTex('soft', () =>
    canvasTex(
      64,
      64,
      (c) => {
        const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
        g.addColorStop(0, '#fff')
        g.addColorStop(0.37, 'rgba(255,255,255,.68)')
        g.addColorStop(1, 'rgba(255,255,255,0)')
        c.fillStyle = g
        c.fillRect(0, 0, 64, 64)
      },
      true,
    ),
  )
}
export function halo(g, x, y, z, size, tint = 0xff9135, intensity = 0.35) {
  const m = new T.Sprite(
    new T.SpriteMaterial({
      map: softTex(),
      color: tint,
      opacity: intensity,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  m.position.set(x, y, z)
  m.scale.setScalar(size)
  g.add(m)
  return m
}
export function pool(g, x, z, w, d, alpha = 0.4, y = 0.017, col = 0x211128, gold = false) {
  const mat = new T.MeshBasicMaterial({
    color: col,
    map: softTex(),
    opacity: alpha,
    transparent: true,
    depthWrite: false,
    blending: gold ? T.AdditiveBlending : T.NormalBlending,
  })
  const p = new T.Mesh(new T.PlaneGeometry(w, d), mat)
  p.rotation.x = -PI / 2
  p.position.set(x, y, z)
  g.add(p)
  return p
}
export function lampLight(g, x, y, z, co, power, radius) {
  const l = new T.PointLight(co, power, radius, 1.65)
  l.position.set(x, y, z)
  g.add(l)
  return l
}
export function sign(g, x, y, z, label, w = 1.8, h = 0.5, bg = '#153e47', fg = '#ffebc7') {
  const map = canvasTex(256, 72, (c, a, b) => {
    c.fillStyle = bg
    c.fillRect(0, 0, a, b)
    c.strokeStyle = fg
    c.lineWidth = 2
    c.strokeRect(4, 4, a - 8, b - 8)
    c.font = 'bold 41px sans-serif'
    c.fillStyle = fg
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(label, a / 2, b / 2 + 2, a - 20)
  })
  return panel(g, x, y, z, w, h, map)
}
export function dispose(g) {
  const used = new Set()
  const del = (x) => {
    if (!x || used.has(x) || x.userData?.shared) return
    used.add(x)
    x.dispose?.()
  }
  g.traverse((m) => {
    if (!m.isSprite) del(m.geometry)
    const materials = Array.isArray(m.material) ? m.material : [m.material]
    for (const ma of materials)
      if (ma) {
        del(ma.map)
        del(ma.alphaMap)
        del(ma)
      }
    if (m.shadow) del(m.shadow)
  })
  g.parent?.remove(g)
}
export function glowWindow(g, x, y, z, dx, dy, tint = 0xffdd95) {
  const a = halo(g, x, y, z, dx * 1.8, tint, 0.17)
  a.scale.y = dy * 1.6
  return a
}
export function paintBoat(ctx, x, y, k = 1) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(k, k)
  const r = (x, y, w, h, c) => {
    ctx.fillStyle = c
    ctx.fillRect(x, y, w, h)
  }
  r(-23, 9, 46, 3, '#212947')
  r(-19, 12, 38, 4, '#c53f24')
  r(-16, 16, 31, 2, '#662333')
  r(-1, -18, 2, 27, '#dda564')
  for (let j = 1; j <= 7; j++) {
    r(-j * 2 - 2, -17 + j * 3, j * 2, 3, j % 3 ? '#e05533' : '#fff3cc')
    r(2, -15 + j * 3, j * 2, 3, j % 3 ? '#fff1c9' : '#ef6c37')
  }
  r(1, -18, 9, 2, '#d63427')
  r(-14, 10, 1, 1, '#ffdd8d')
  ctx.restore()
}

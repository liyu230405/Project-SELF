import { Stage } from './stage.js'
import { size } from './layout.js'

const toFlat = (s, x, z) => [s.ox + x * s.cs, s.oz + z * s.cs]
Stage.prototype.flatCoord = function (x, y) {
  return [(x - this.ox) / this.cs, (y - this.oz) / this.cs]
}
Stage.prototype.flatPick = function (x, y, point) {
  for (const a of this.actors) {
    const [ax, ay] = toFlat(this, a.g.position.x, a.g.position.z)
    if (Math.hypot(x - ax, y - ay + 14) < 19) return { o: this.forPerson(a), point }
  }
  for (const { o } of this.objects) {
    if (o.hanging) continue
    const [w, d] = size(o)
    if (
      o.id !== 'rug' &&
      Math.abs(point[0] - o.x) < w * 0.55 + 0.26 &&
      Math.abs(point[1] - o.z) < d * 0.55 + 0.27
    )
      return { o, point }
  }
  return { o: null, point }
}
Stage.prototype.drawFlat = function (t) {
  const c = this.ctx,
    W = this.vw,
    H = this.vh,
    w = this.open ? 34 : 15,
    h = this.open ? 19 : 12
  this.cs = Math.min(W / w, (H - 70) / h) * this.zoom
  this.ox = W / 2 - (this.open ? this.cs : 0)
  this.oz = H / 2
  const a = this.cs
  c.fillStyle = this.open ? '#255d74' : '#2f3742'
  c.fillRect(0, 0, W, H)
  if (this.open)
    for (let i = 0; i < 130; i++) {
      c.fillStyle = '#347a88'
      c.fillRect((139 * i + t * 0.009) % W, (157 * i) % H, 18, 2)
    }
  const box = (x, z, w, d, fill) => {
    c.fillStyle = fill
    const [left, top] = toFlat(this, x - w / 2, z - d / 2)
    c.fillRect(left, top, w * a, d * a)
  }
  if (this.open) {
    for (const [x, z, w, h] of [
      [-6.13, -0.24, 15.88, 16.21],
      [11.09, 0.05, 10.16, 14.77],
    ]) {
      box(x, z, w + 0.23, h + 0.23, '#e8c896')
      box(x, z, w, h, '#89a073')
    }
    box(3.6, 1.52, 6, 1.92, '#a67d47')
  } else {
    box(0, 0, 13.5, 9.36, '#704637')
    for (let i = 0; i < 20; i++) box(0, -4.19 + i * 0.441, 13, 0.432, i % 2 ? '#be845a' : '#b78150')
  }
  for (const { o } of this.objects
    .slice()
    .sort((a, b) => Number(b.o.id === 'rug') - Number(a.o.id === 'rug'))) {
    if (o.hanging) continue
    const [w, d] = size(o)
    box(o.x, o.z, w + 0.09, d + 0.11, '#482e2c')
    box(o.x, o.z, w, d, o.id === 'rug' ? '#803629' : this.open ? '#843a2d' : '#345262')
    if (o.id === 'rug') continue
    const [x, z] = toFlat(this, o.x, o.z)
    c.font = 'bold ' + Math.max(10, Math.min(a * 0.61, 16)) + 'px sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#fff4db'
    c.fillText(o.label, x, z, Math.max(32, w * a - 1))
  }
  if (this.placement) {
    const { item, valid } = this.placement
    const [w, d] = size(item),
      [x, y] = toFlat(this, item.x - w / 2, item.z - d / 2)
    c.strokeStyle = valid ? '#9ff6c6' : '#ff7358'
    c.lineWidth = 3
    c.strokeRect(x - 3, y - 3, w * a + 6, d * a + 6)
  }
  c.imageSmoothingEnabled = false
  for (const act of [...this.actors, this.me]) {
    const [x, y] = toFlat(this, act.g.position.x, act.g.position.z)
    const h = Math.max(32, a * 1.74)
    c.drawImage(act.s.material.map.image, x - h * 0.3, y - h, h * 0.6, h)
  }
}

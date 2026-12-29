import { PI, tau, group, Batch, palette as P, halo } from './shapes.js'
import { miniBoat, flower } from './miniatures.js'
const { bark, trim, wood, gold, white, teal, iron, light, plank } = P
export function specimen(b, x, y, z, t, scale = 1) {
  const r = scale
  switch (t) {
    case 1:
      for (let j = 0; j < 3; j++) {
        const a = (tau * j) / 3
        b.stick(
          [x + 0.24 * r * Math.cos(a), y, z + 0.24 * r * Math.sin(a)],
          [x, y + 0.43 * r, z],
          0.046 * r,
          wood,
        )
      }
      b.rod(x, y + 0.571 * r, z, 0.213 * r, 0.91 * r, 0.213 * r, teal, 0, 0, 1.177)
      b.rod(x - 0.4 * r, y + 0.744 * r, z, 0.27 * r, 0.13 * r, 0.27 * r, gold, 0, 0, 1.177)
      break
    case 2:
      flower(b, x, y, z, r * 1.12, 3)
      break
    case 3:
      b.box(x, y + 0.251 * r, z, 0.826 * r, 0.51 * r, 0.347 * r, teal)
      b.box(x - 0.137 * r, y + 0.246 * r, z + 0.185 * r, 0.445 * r, 0.35 * r, 0.072 * r, iron)
      for (let i = 0; i < 4; i++)
        b.box(x - 0.127 * r, y + (0.125 + 0.076 * i) * r, z + 0.231 * r, 0.382 * r, 0.02 * r, 0.02 * r, light)
      b.rod(x + 0.232 * r, y + 0.302 * r, z + 0.201 * r, 0.169 * r, 0.074 * r, 0.169 * r, gold, PI / 2)
      b.stick([x - 0.342 * r, y + 0.509 * r, z], [x + 0.223 * r, y + 0.947 * r, z], 0.022 * r, iron)
      break
    case 4:
      for (let i = 0; i < 4; i++) {
        const color = [0x844234, teal, gold, 0x804352][i]
        b.box(x, y + (0.082 + i * 0.15) * r, z, 0.783 * r, 0.153 * r, 0.503 * r, color, 0, i * 0.097)
        b.box(
          x,
          y + (0.094 + i * 0.15) * r,
          z + 0.02 * r,
          0.752 * r,
          0.101 * r,
          0.494 * r,
          white,
          0,
          i * 0.097,
        )
      }
      break
    case 5:
      b.box(x, y + 0.082 * r, z, 0.789 * r, 0.172 * r, 0.423 * r, trim)
      b.rod(x, y + 0.453 * r, z, 0.699 * r, 0.298 * r, 0.698 * r, teal, PI / 2)
      b.rod(x, y + 0.453 * r, z + 0.158 * r, 0.546 * r, 0.057 * r, 0.546 * r, white, PI / 2)
      b.stick(
        [x, y + 0.466 * r, z + 0.201 * r],
        [x + 0.083 * r, y + 0.653 * r, z + 0.201 * r],
        0.031 * r,
        iron,
      )
      b.stick(
        [x, y + 0.466 * r, z + 0.201 * r],
        [x - 0.145 * r, y + 0.471 * r, z + 0.201 * r],
        0.03 * r,
        iron,
      )
      break
    case 6:
      b.rod(x, y + 0.048 * r, z, 0.803 * r, 0.098 * r, 0.803 * r, white)
      b.ball(x, y + 0.235 * r, z, 0.79 * r, 0.38 * r, 0.43 * r, 0xd78233)
      for (let i = -1; i < 2; i++)
        b.box(x + i * 0.159 * r, y + 0.396 * r, z, 0.026 * r, 0.035 * r, 0.158 * r, 0xffd78e, 0, -0.2)
      break
    case 7:
      b.box(x, y + 0.04 * r, z, 0.973 * r, 0.08 * r, 0.57 * r, light)
      b.rod(x, y + 0.286 * r, z, 0.096 * r, 0.491 * r, 0.096 * r, trim)
      b.rod(x, y + 0.5 * r, z, 0.667 * r, 0.103 * r, 0.667 * r, gold, PI / 2)
      b.rod(x, y + 0.5 * r, z + 0.055 * r, 0.536 * r, 0.041 * r, 0.536 * r, teal, PI / 2)
      b.cone(x, y + 0.55 * r, z + 0.124 * r, 0.135 * r, 0.342 * r, 0.133 * r, white, 0, 0, -0.61)
      break
    default:
      miniBoat(b, x, y, z, r * 0.82)
  }
}
export function bakery(parent, stage) {
  const g = group(parent),
    b = new Batch(g),
    f = new Batch(g)
  const cake = (x, y, z, o) => {
    specimen(b, x, y, z, 6, 0.653 + o * 0.059)
  }
  b.box(4.863, 0.512, 0.51, 1.79, 1, 5.37, 0xa46339)
  b.box(4.85, 1.085, 0.529, 1.86, 0.176, 5.49, 0xeabb7c)
  b.box(4.83, 1.189, 0.558, 1.62, 0.016, 5.242, 0x773826)
  for (let i = 0; i < 7; i++) for (let j of [-1, 1]) cake(4.83 + 0.381 * j, 1.237, -1.77 + i * 0.77, i % 3)
  for (let i = 0; i < 3; i++) {
    b.rod(4.84, 2.834, -1.34 + i * 1.73, 0.023, 2.5, 0.032, bark)
    f.orb(4.84, 2.312, -1.34 + i * 1.73, 0.44, 0.471, 0.434, 0xffd074)
    halo(g, 4.82, 2.206, -1.34 + i * 1.73, 1.34, 0xfd8739, 0.46)
  }
  for (const x of [-4.068, -2.139]) {
    b.rod(x, 0.456, -2.138, 0.53, 0.672, 0.53, wood)
    b.rod(x, 0.848, -2.138, 0.724, 0.172, 0.724, 0x46716d)
  }
  b.rod(-3.157, 0.52, -1.617, 0.124, 1.004, 0.125, iron).rod(-3.157, 0.077, -1.617, 0.654, 0.128, 0.654, trim)
  b.rod(-3.157, 0.946, -1.617, 1.233, 0.116, 1.233, plank)
  cake(-3.202, 1.005, -1.62, 1)
  for (let d of [-1, 1]) b.rod(-3.151 + d * 0.366, 1.117, -1.514, 0.169, 0.224, 0.169, white)
  b.finish()
  f.finish({ flat: true })
}

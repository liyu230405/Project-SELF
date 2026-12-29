import { Batch, group, PI, tau, randomGen, modcolor, sign, panel, palette as P } from './shapes.js'
import { flower } from './miniatures.js'
import { printTexture } from './prints.js'
import { specimen } from './collection.js'
const { light, trim, gold, iron, white, teal, plank } = P

// Keep the wall fixtures behind the walkable part of the room. The room
// name and its physical equipment still make sense when the HUD is hidden.
export function fitVenue(parent, stage) {
  const venue = stage.zone
  const g = group(parent),
    b = new Batch(g),
    f = new Batch(g),
    r = randomGen(538)
  if (venue === 'park') {
    const fern = [0x486637, 0x4b8849, 0x60994d, 0x9eb958],
      timber = 0x68452c
    for (const j of [-1, 1]) {
      const x = 4.99 * j
      for (const d of [-1, 1]) b.box(x + 1.091 * d, 1.53, -4.101, 0.069, 3.06, 0.097, timber)
      for (let i = 0; i < 4; i++) {
        b.box(x, 0.426 + i * 0.741, -4.104, 2.355, 0.082, 0.631, timber)
        for (let z = 0; z < 4; z++)
          flower(b, x - 0.863 + z * 0.563, 0.469 + i * 0.741, -4.06, 0.783 + r() * 0.281, (i * 4 + z) % 4)
      }
      for (const h of [0.553, 1.6, 2.71]) {
        b.box(6.112 * j, h, 0, 0.468, 0.105, 7.46, timber)
        for (let n = 0; n < 9; n++)
          flower(b, 6.08 * j, h + 0.058, -3.38 + n * 0.79, 0.88 + r() * 0.391, n % 4)
      }
    }
    for (let i = 0; i < 47; i++) {
      const x = -6.01 + r() * 12.02,
        y = 3.812,
        z = -3.628 + r() * 0.122
      const n = Math.floor(r() * 6 + 2)
      b.stick([x, y, z], [x, y - 0.102 * n, z], 0.02, fern[0])
      for (let k = 0; k < n; k++) {
        b.ball(
          x + (k % 2 ? 1 : -1) * 0.052,
          y - 0.108 * k,
          z,
          0.204 + r() * 0.084,
          0.16,
          0.177,
          fern[k % 4],
          r(),
          r(),
        )
      }
    }
    for (let i = -5; i <= 5; i++)
      if (Math.abs(i) !== 4) flower(b, i * 0.565, 0.938, -4.16, 0.62 + r() * 0.63, i % 2 === 0 ? 1 : 3)
  } else if (venue === 'hill') {
    panel(g, -4.89, 2.42, -4.087, 2.34, 1.754, printTexture(1))
    for (const x of [-6.095, -3.676]) b.box(x, 2.403, -4.066, 0.089, 1.898, 0.079, gold)
    for (const y of [1.486, 3.352]) b.box(-4.883, y, -4.069, 2.44, 0.1, 0.078, gold)
    for (let i = 0; i < 24; i++) {
      const a = (tau * i) / 24
      b.box(
        4.946 + Math.cos(a) * 0.868,
        2.455 + Math.sin(a) * 0.868,
        -4.096,
        0.226,
        0.054,
        0.033,
        light,
        0,
        0,
        a + PI / 2,
      )
    }
    for (let i = 0; i < 13; i++)
      f.orb(4.334 + r() * 1.2, 1.852 + r() * 1.194, -4.053, 0.056, 0.056, 0.056, white)
  } else if (venue === 'radio') {
    for (let j of [-1, 1])
      for (let y = 0; y < 7; y++)
        for (let k = 0; k < 5; k++) {
          b.box(
            j * (3.94 + k * 0.49),
            0.97 + y * 0.427,
            -4.165,
            0.474,
            0.388,
            0.26,
            (y + k) % 2 ? 0x263442 : 0x303c4c,
          )
        }
    sign(g, -4.885, 2.679, -3.958, 'SELF  FM', 2.14, 0.581, '#9a3926', '#fff2cb')
    for (let k = 0; k < 11; k++) {
      const count = 2 + Math.floor(r() * 6)
      for (let t = 0; t < count; t++)
        f.box(4.02 + 0.167 * k, 1.987 + t * 0.147, -4.021, 0.134, 0.112, 0.04, t < 5 ? 0x69c7a4 : 0xffb04e)
    }
  } else if (venue === 'workshop') {
    b.box(-5, 2.261, -4.2, 2.45, 1.83, 0.206, trim)
    for (let i = 0; i < 14; i++)
      for (let j = 0; j < 9; j++)
        b.box(-6.11 + i * 0.17, 1.574 + j * 0.177, -4.087, 0.029, 0.029, 0.044, iron)
    for (let i = 0; i < 5; i++) {
      const x = -5.896 + i * 0.451
      b.box(x, 2.16, -4.014, 0.091, 0.843, 0.098, light)
      b.box(x, 2.582, -4.013, 0.353, 0.172 + i * 0.026, 0.156, i % 2 ? iron : gold)
    }
    panel(g, 4.92, 2.435, -4.031, 2.34, 1.81, printTexture(5))
  } else if (venue === 'library' || venue === 'museum') {
    for (const side of [-1, 1]) {
      const x = 4.977 * side
      for (let i = 0; i < 3; i++) {
        b.box(x, 1.155 + i * 0.818, -4.091, 2.47, 0.088, 0.487, trim)
        if (venue === 'library')
          for (let k = 0; k < 17; k++) {
            const h = 0.27 + r() * 0.34
            b.box(
              x - 1.12 + k * 0.14,
              1.199 + i * 0.818 + h * 0.5,
              -4.048,
              0.118,
              h,
              0.288,
              modcolor([teal, plank, gold, 0x95483e][k % 4], 0.59 + r() * 0.65),
            )
          }
        else
          for (let k = -1; k <= 1; k++)
            specimen(b, x + 0.766 * k, 1.218 + i * 0.818, -4.046, ((side < 0 ? 2 : 5) + k + i) % 8, 0.576)
      }
    }
  } else if (venue === 'cafe') {
    const x = -4.96
    b.box(x, 2.52, -4.179, 2.38, 1.904, 0.123, trim)
    b.box(x, 2.52, -4.073, 2.204, 1.71, 0.105, 0x20443e)
    for (let i = 0; i < 3; i++) {
      b.box(x - 0.377, 2.239 + i * 0.273, -3.992, 0.78 + r() * 0.342, 0.047, 0.026, white)
      b.box(x + 0.653, 2.239 + i * 0.273, -3.992, 0.242, 0.047, 0.026, gold)
    }
    sign(g, x, 2.996, -3.99, '今日出炉', 1.597, 0.362, '#20443e', '#f6d6a3')
    for (let j = 0; j < 3; j++) {
      b.box(5.014, 1.338 + j * 0.706, -4.087, 2.232, 0.073, 0.549, trim)
      for (let i = -1; i < 2; i++) specimen(b, 5.014 + i * 0.725, 1.383 + j * 0.706, -4.09, 6, 0.737)
    }
  }
  b.finish({ cast: false })
  f.finish({ flat: true })
}

import { PI, tau, randomGen, group, Batch, modcolor, palette as P } from './shapes.js'
import { miniBoat, flower } from './miniatures.js'

const { beam, plank, light, white, gold, iron, trim, dark } = P
function clump(b, x, y, z, c, row, r, petals = 0, scale = 1) {
  const s = scale * (0.58 + 0.44 * r())
  for (let i = 0; i < row; i++) {
    let k = i * 2.4,
      px = x + Math.cos(k) * s * 0.158,
      pz = z + Math.sin(k) * s * 0.168
    b.ball(px, y + 0.17 * s, pz, 0.4 * s, (0.4 + r() * 0.38) * s, 0.35 * s, c[i % 3], r(), k)
    if (petals && i % 2 === 0) {
      b.box(px, y + 0.438 * s, pz, 0.106 * s, 0.089 * s, 0.107 * s, petals, 0, r())
      b.box(px + 0.032 * s, y + 0.489 * s, pz, 0.042 * s, 0.019 * s, 0.046 * s, 0xffc855)
    }
  }
}
export function wallArt(g, theme, w, stage) {
  const b = new Batch(g),
    f = new Batch(g)
  // brass clock, pine beams, wall pegs and a ship's pennant
  const x = 4.76,
    z = -4.303
  b.rod(x, 2.784, z, 1.208, 0.179, 1.208, trim, PI / 2)
  b.rod(x, 2.784, z + 0.11, 1.055, 0.056, 1.055, light, PI / 2)
  f.rod(x, 2.784, z + 0.146, 0.902, 0.041, 0.902, 0xffe6b7, PI / 2)
  for (let j = 0; j < 12; j++) {
    const a = (tau * j) / 12
    b.box(
      x + 0.37 * Math.sin(a),
      2.784 + 0.37 * Math.cos(a),
      z + 0.187,
      0.032,
      j % 3 ? 0.06 : 0.111,
      0.022,
      dark,
      0,
      0,
      -a,
    )
  }
  const clock = group(g, x, 2.784, z + 0.202)
  stage.hourHand = group(clock)
  stage.minuteHand = group(clock)
  new Batch(stage.hourHand).box(0, 0.103, 0.012, 0.045, 0.284, 0.023, 0x18374c).finish()
  new Batch(stage.minuteHand).box(0, 0.148, 0.046, 0.027, 0.391, 0.026, 0xa3492f).finish()
  b.rod(x, 2.784, z + 0.296, 0.091, 0.06, 0.091, gold, PI / 2)
  for (const j of [-1, 1]) {
    b.stick([j * 6.4, 2.75, -4.201], [j * 5.26, 4.05, -4.201], 0.109, beam)
    for (let k = 0; k < 3; k++)
      b.box(
        j * (3.49 + k * 0.069),
        2.234,
        -4.125,
        0.082,
        2.79 - k * 0.125,
        0.116,
        k % 2 ? 0x639391 : 0x477b82,
        0,
        0,
        -j * 0.036 * k,
      )
  }
  // Folded letters and a rail of sketches above the furniture
  if (!['attic', 'secret', 'tunnel'].includes(stage.zone))
    for (let i = 0; i < 4; i++) {
      const a = 3.98 + i * 0.524
      b.box(
        a,
        1.881 + (i % 2) * 0.057,
        -4.196,
        0.37,
        0.387,
        0.019,
        i % 3 ? 0xf3d9a3 : 0xb4c99b,
        0,
        0,
        i % 2 ? 0.144 : -0.116,
      )
      b.box(a, 2.044, -4.17, 0.067, 0.071, 0.03, 0xb43c28)
      b.box(a, 1.94, -4.17, 0.224, 0.029, 0.018, 0x477574)
      for (let j = 0; j < 2; j++)
        b.box(a, 1.854 - j * 0.068, -4.17, 0.141 + 0.057 * j, 0.022, 0.014, 0xb68562)
    }
  b.finish()
  f.finish({ flat: true })
}
export function roomBench(g, zone, w, stage) {
  const b = new Batch(g),
    f = new Batch(g),
    rng = randomGen(117)
  const home = ['home', 'neighbor', 'other'].includes(zone)
  if (home) {
    // Front edge pool of warm light and the entry mat. Door remains walkable.
    b.box(0.38, 0.022, 3.733, 1.582, 0.036, 0.62, 0x415c61)
    for (let j = 0; j < 5; j++) b.box(0.38, 0.047, 3.503 + j * 0.116, 1.535, 0.008, 0.026, 0xc39761)
    b.box(5.803, 1.4, -4.193, 0.296, 0.753, 0.064, 0x815630)
    f.box(5.803, 1.611, -4.14, 0.184, 0.03, 0.036, 0xf4bf74)
  }
  for (let x of [-5.86, -4.711, -3.5, 3.56, 5.27]) {
    if (x < 0 || x > 4.88) flower(b, x, 0.019, 3.986, 0.678 + rng() * 0.346, 3)
  }
  // The resident decorates their sill as they finish work.
  if (['neighbor', 'other'].includes(zone)) {
    const who = w.people[stage.host]
    const list = who.decor.slice(0, 4)
    if (!list.length) list.push(who.interest)
    list.forEach((k, j) => {
      const x = 1.47 - j * 0.72,
        z = -3.998
      if (k === 0) miniBoat(b, x, 0.95, z, 0.42)
      else if (k === 2) flower(b, x, 0.93, z, 0.98, 3)
      else if (k === 1 || k === 5) {
        b.box(x, 1.131, z, 0.421, 0.36, 0.256, iron)
        f.box(x, 1.15, z + 0.133, 0.323, 0.234, 0.017, 0x38c5b4)
      } else
        for (let s = 0; s < 4; s++)
          b.box(
            x,
            0.982 + s * 0.078,
            z,
            0.514,
            0.076,
            0.312,
            [0x935341, 0x488080, 0x8a713f, 0xc48041][s],
            0,
            -0.1 + s * 0.045,
          )
    })
  }
  if (zone === 'attic' || zone === 'secret' || zone === 'tunnel') {
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const x = sign * (5.24 + rng() * 0.39),
          z = (rng() - 0.5) * 6
        b.box(x, 0.179, z, 0.68, 0.347, 0.573, modcolor(plank, rng() + 0.5))
        b.box(x, 0.361, z, 0.71, 0.044, 0.603, trim)
        b.box(x, 0.191, z + 0.287, 0.252, 0.142, 0.032, white)
      }
    }
    if (zone === 'secret') {
      for (let i = 0; i < 6; i++)
        for (const sign of [-1, 1]) {
          const k = sign * (2.68 + i * 0.561)
          f.box(k, 0.235, -4.37, 0.48, 0.021, 0.03, i % 2 ? 0xffcb82 : 0x7bf8db)
          b.box(k, 0.186, -4.392, 0.51, 0.162, 0.044, iron)
        }
    }
  }
  if (zone === 'library' || zone === 'museum') {
    for (const side of [-1, 1]) {
      b.box(side * 5.98, 1.51, -0.25, 0.55, 3.02, 5.19, trim)
      for (let n = 0; n < 6; n++) {
        b.box(side * 5.78, 0.352 + n * 0.462, -0.25, 0.47, 0.092, 5.43, light)
        for (let j = 0; j < 30; j++) {
          const h = rng() * 0.19 + 0.186
          b.box(
            side * 5.75,
            0.405 + h * 0.5 + n * 0.462,
            -2.7 + j * 0.167,
            0.347,
            h,
            0.144,
            [0x3c7079, 0x715643, 0xa45335, 0xefcd89, 0x355670][(n * 11 + j) % 5],
          )
        }
      }
    }
  }
  b.finish()
  f.finish({ flat: true })
}
export function edgeGarden(g, b, f, stage) {
  const rnd = randomGen(52232),
    moss = [0x21574c, 0x37764f, 0x549655],
    leaves = [0x507841, 0x628738, 0x839c49]
  for (const [x, z, sx, sz] of [
    [-6.13, -0.24, 15.88, 16.21],
    [11.09, 0.05, 10.16, 14.77],
  ]) {
    for (let j = 0; j < 146; j++) {
      const side = j % 2 === 0 ? -1 : 1,
        m = Math.floor(j / 2) % 2 === 1
      let xx = x + (m ? side * (sx * 0.5 + 0.117) : (rnd() - 0.5) * sx),
        zz = z + (!m ? side * (sz * 0.5 + 0.021) : (rnd() - 0.5) * sz)
      if (xx > -0.1 && xx < 8 && zz > -0.76 && zz < 3.72) continue
      const r = rnd() * 0.9 + 0.32
      b.ball(xx, -0.477, zz, 1.7 * r, 0.59 * r + 0.34, 1.73 * r, j % 2 ? 0x636569 : 0x826253, 0.16, rnd(), 0)
      if (j % 3 !== 2) b.ball(xx, -0.153, zz, 1.6 * r, 0.473 * r, 1.43 * r, moss[j % 3], 0, rnd())
      if (j % 4 === 1)
        clump(b, xx, -0.017, zz, j % 3 ? leaves : moss, 4, rnd, j % 7 <= 2 ? 0xffb16e : 0xff95a0, 0.94)
      if (rnd() < 0.56)
        f.box(
          xx + (m ? side * (r + 0.21) : 0),
          -0.526,
          zz + (!m ? side * (r + 0.21) : 0),
          0.194 + rnd() * 0.45,
          0.016,
          0.075,
          0x91d6ce,
        )
    }
  }
  for (const [x, z, len] of [
    [-13.76, 1.19, 2.3],
    [-11.68, -2.82, 2.636],
    [-5.175, -2.961, 3.041],
    [-4.5, 6.99, 3.36],
    [8.4, -1.73, 1.76],
    [14.23, 5.15, 1.7],
  ]) {
    for (let j = 0; j < len / 0.27; j++) {
      const p = x + j * 0.27 - len / 2
      b.box(p, 0.283, z, 0.127, 0.56, 0.117, white)
      b.cone(p, 0.606, z, 0.173, 0.135, 0.149, white)
      if (j % 2 === 1) clump(b, p, 0, z + 0.248, j % 3 ? moss : leaves, 3, rnd, 0xec9585, 0.95)
    }
    for (let y of [0.176, 0.44]) b.box(x, y, z - 0.045, len, 0.084, 0.063, 0xe2cca8)
  }
  for (let i = 0; i < 17; i++) {
    b.box(-1.08 + i * 0.166, 0.174, 4.28, 0.141, 0.241, 1.52, modcolor(plank, rnd() * 0.6 + 0.6))
  }
}

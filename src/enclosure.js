import { Batch, group, halo, palette as P, randomGen, modcolor, PI } from './shapes.js'
import { roomBounds } from './room-camera.js'
const { wood, bark, beam, iron, light, teal, gold, trim } = P

// The six structural faces remain continuous behind plank joints, props,
// and glazed window recesses. Apertures in the finish meet a separate pane.
// The ceiling alone is lifted for the explicit floor-plan camera.
export function enclose(g, scene, stage) {
  const deep = scene === 'secret' || scene === 'tunnel',
    attic = scene === 'attic'
  const joint = deep ? 0x192b36 : 0x40272a
  const shell = group(g),
    roof = group(g)
  shell.name = 'Room lining'
  roof.name = 'Ceiling'
  stage.ceiling = roof
  const { halfX, halfZ, top } = roomBounds
  const sx = halfX + 0.32,
    sz = halfZ + 0.38
  const base = new Batch(shell)
  base.box(0, -0.119, 0, sx * 2 + 0.1, 0.185, sz * 2 + 0.15, joint)
  for (const j of [-1, 1]) {
    base.box(0, top / 2, j * sz, sx * 2 + 0.2, top + 0.44, 0.13, joint)
    base.box(j * sx, top / 2, 0, 0.14, top + 0.44, sz * 2 + 0.24, joint)
    // Frame the entire fourth wall, including the junction with the side walls.
    base.box(6.352 * j, 2.038, 4.367, 0.217, 4.16, 0.216, deep ? iron : beam)
    base.box(0, 0.115, j * 4.394, 13.06, 0.216, 0.127, deep ? 0x333f43 : trim)
    base.box(6.36 * j, 0.112, 0, 0.17, 0.223, 8.86, deep ? iron : trim)
    if (attic) {
      for (let i = 0; i < 13; i++)
        base.box(
          0,
          4.193 + 0.119 * i,
          j * 4.599,
          13.5 - 1.013 * i,
          0.178,
          0.163,
          modcolor(wood, 0.86 + 0.15 * (i % 2)),
        )
    }
  }
  base.finish({ cast: false })
  const b = new Batch(roof),
    f = new Batch(roof),
    r = randomGen(946)
  if (attic) {
    // Both pitched faces close the triangular attic ends.
    for (const j of [-1, 1]) {
      b.box(3.36 * j, 4.913, 0, 6.975, 0.147, 9.9, bark, 0, 0, -j * 0.229)
      for (let i = 0; i < 16; i++)
        b.box(
          (0.212 + 0.42 * i) * j,
          5.591 - i * 0.098,
          0,
          0.427,
          0.068,
          9.6,
          modcolor(wood, 0.77 + r() * 0.34),
          0,
          0,
          -j * 0.229,
        )
      for (let z = -4.4; z < 4.6; z += 2.2)
        b.box(j * 3.28, 4.727, z, 6.794, 0.189, 0.19, trim, 0, 0, -j * 0.229)
    }
    b.box(0, 5.372, 0, 0.26, 0.3, 9.72, trim)
  } else {
    b.box(0, 4.177, 0, 13.75, 0.167, 9.92, joint)
    for (let i = 0; i < 24; i++) {
      const x = (i - 11.5) * 0.564
      b.box(x, 4.093, 0, 0.554, 0.054, 9.701, modcolor(deep ? 0x354855 : 0xad7047, 0.87 + r() * 0.21))
      if (deep) for (const z of [-3.28, -0.31, 3.28]) b.box(x, 4.057, z, 0.044, 0.022, 0.044, 0x69818a)
    }
    for (const x of [-6.34, -3.451, 0, 3.451, 6.34]) {
      b.box(x, 3.998, 0, 0.194, 0.212, 9.362, deep ? 0x202e3d : trim)
      b.box(x, 3.89, 0, 0.218, 0.034, 9.302, deep ? 0x916040 : beam)
      for (const j of [-1, 1]) {
        b.box(x, 3.89, 3.978 * j, 0.255, 0.16, 0.73, deep ? 0x945d38 : beam)
        b.box(x, 3.8, 3.818 * j, 0.281, 0.038, 0.051, deep ? gold : light)
      }
    }
    for (const z of [-4.34, 4.34]) b.box(0, 3.976, z, 13.21, 0.216, 0.182, deep ? iron : trim)
    if (deep) {
      for (const x of [-5.6, 5.65])
        for (const dx of [-0.132, 0.132]) {
          b.rod(x + dx, 3.76, 0, 0.132, 9.15, 0.132, 0xa36339, PI / 2)
          for (const z of [-3, 0, 3]) b.rod(x + dx, 3.76, z, 0.209, 0.102, 0.209, iron, PI / 2)
        }
    }
  }
  const y = attic ? 5.09 : 3.799
  for (const x of attic ? [0] : [-2.12, 2.12]) {
    const z = attic ? 0 : -0.72
    b.rod(x, y + 0.116, z, 0.486, 0.182, 0.486, deep ? iron : bark)
    b.rod(x, y + 0.004, z, 0.554, 0.064, 0.554, gold)
    f.rod(x, y - 0.066, z, 0.442, 0.074, 0.442, deep ? 0x95f7ff : 0xffe4a5)
    halo(roof, x, y - 0.09, z, 1.23, deep ? 0x6ad9ed : 0xfbc463, 0.35)
  }
  if (['other', 'home', 'neighbor'].includes(scene)) {
    const x = 2.23,
      z = -3.77
    b.box(x, 3.897, z, 1.424, 0.142, 1.15, trim)
    for (let j = 0; j < 6; j++) b.box(x - 0.543 + j * 0.217, 3.803, z, 0.207, 0.061, 1.04, wood)
    for (let j of [-1, 1]) b.box(x + j * 0.491, 3.753, z, 0.067, 0.053, 1.082, iron)
    b.box(x, 3.71, z + 0.392, 0.359, 0.063, 0.074, gold)
  }
  b.finish({ cast: false })
  f.finish({ flat: true })
  // Gentle locator light and hooks on the entrance wall. Independent of the
  // world map: hitting the actual door runs the same action as the HUD.
  const front = group(g, 0.43, 0, 4.306, PI)
  const latch = new Batch(front),
    glow = new Batch(front)
  const timber = deep ? iron : beam
  for (const j of [-1, 1]) latch.box(0.991 * j, 1.459, 0, 0.142, 2.91, 0.103, timber)
  for (let i = 0; i < 3; i++) latch.box(-0.891, 0.41 + i * 1.11, 0.076, 0.089, 0.156, 0.046, gold)
  latch.box(0, 2.963, 0, 2.326, 0.193, 0.205, timber)
  latch.box(0, 3.041, 0.034, 2.42, 0.054, 0.25, deep ? gold : light)
  latch.box(0, 1.431, -0.103, 1.93, 2.83, 0.173, deep ? 0x365568 : teal)
  for (let i = -3; i <= 3; i++)
    latch.box(
      i * 0.254,
      1.428,
      0.008,
      0.247,
      2.74,
      0.041,
      deep ? 0x3a555e : modcolor(teal, 0.91 + 0.12 * r()),
    )
  latch.box(0, 0.151, 0.064, 1.86, 0.178, 0.079, deep ? iron : trim)
  latch.rod(0, 1.98, 0.059, 0.932, 0.133, 0.932, gold, PI / 2)
  latch.rod(0, 1.98, 0.118, 0.789, 0.052, 0.789, iron, PI / 2)
  glow.rod(0, 1.98, 0.153, 0.666, 0.023, 0.666, deep ? 0x80c3c0 : 0xffd47f, PI / 2)
  latch.box(0.647, 1.119, 0.073, 0.154, 0.329, 0.05, iron)
  latch.ball(0.647, 1.142, 0.152, 0.187, 0.184, 0.165, gold)
  for (const off of [-1, 1]) latch.box(0.18 * off, 1.98, 0.177, 0.032, 0.572, 0.039, iron)
  latch.box(0, 1.98, 0.177, 0.663, 0.031, 0.037, iron)
  latch.finish({ cast: false })
  glow.finish({ flat: true })
  return shell
}

import { randomGen, tau, modcolor, palette } from './shapes.js'
const { bark, white } = palette
export function flower(b, x, y, z, r = 1, variant = 0) {
  const rand = randomGen(183 + Math.floor(x * 4 + y * 69))
  const clay = [0x982f1f, 0x1f6672, 0xd88b3e, 0xe3c88f][variant % 4]
  b.rod(x, y + 0.11 * r, z, 0.28 * r, 0.22 * r, 0.28 * r, clay)
  b.rod(x, y + 0.21 * r, z, 0.32 * r, 0.05 * r, 0.32 * r, modcolor(clay, 1.35)).rod(
    x,
    y + 0.242 * r,
    z,
    0.26 * r,
    0.018 * r,
    0.26 * r,
    0x382917,
  )
  for (let i = 0; i < 7; i++) {
    const a = (tau * i) / 7,
      ht = (0.23 + rand() * 0.27) * r,
      rx = 0.18 * r,
      px = x + Math.sin(a) * rx,
      pz = z + Math.cos(a) * rx
    b.stick([x, y + 0.24 * r, z], [px, y + 0.24 * r + ht, pz], 0.019 * r, 0x467441)
    b.ball(
      px,
      y + 0.24 * r + ht,
      pz,
      0.129 * r,
      0.077 * r,
      0.38 * r,
      i % 3 ? 0x5b9c4b : 0x92b848,
      0.28 + rand(),
      a,
      0,
    )
    if (variant === 3 && i % 2) b.ball(px, y + 0.29 * r + ht, pz, 0.105 * r, 0.13 * r, 0.105 * r, 0xff6476)
  }
}
export function miniBoat(b, x, y, z, r = 1) {
  const paint = 0xc53729
  b.box(x, y + 0.12 * r, z, 0.87 * r, 0.19 * r, 0.36 * r, paint).box(
    x,
    y + 0.06 * r,
    z,
    0.71 * r,
    0.1 * r,
    0.32 * r,
    0x453027,
  )
  b.box(x, y + 0.25 * r, z, 0.99 * r, 0.06 * r, 0.38 * r, white)
  for (const j of [-1, 1])
    b.box(x + j * 0.44 * r, y + 0.18 * r, z, 0.113 * r, 0.16 * r, 0.35 * r, paint, 0, 0, -j * 0.32)
  b.box(x, y + 0.63 * r, z, 0.04 * r, 0.94 * r, 0.04 * r, bark)
  for (let j = 0; j < 7; j++) {
    const a = (7 - j) * 0.059 * r
    b.box(
      x - a * 0.5 - 0.03 * r,
      y + (0.36 + j * 0.094) * r,
      z,
      a,
      0.094 * r,
      0.032 * r,
      j === 2 || j === 4 ? paint : white,
    )
    b.box(
      x + a * 0.43 + 0.03 * r,
      y + (0.36 + j * 0.076) * r,
      z,
      a * 0.86,
      0.076 * r,
      0.03 * r,
      j === 2 ? white : paint,
    )
  }
  b.box(x + 0.11 * r, y + 1.06 * r, z, 0.25 * r, 0.091 * r, 0.033 * r, paint)
}
export function tree(b, x, y, z, h = 2.5, type = 0, seed = 7, epoch = '春') {
  const r = randomGen(seed)
  const colors =
    type !== 1 && epoch === '春' && seed % 6 === 0
      ? [0xdc6865, 0xfeacab, 0xffdac6, 0xe57e7e]
      : epoch === '秋'
        ? [0x974328, 0xd36f25, 0xf3b942, 0xb7521c]
        : epoch === '冬'
          ? [0x31525c, 0x4e837b, 0xaacabf, 0x688e84]
          : type === 1
            ? [0x135045, 0x1c6a56, 0x538e68, 0x2e7861]
            : [0x245653, 0x427b4a, 0x93b44d, 0x649a50]
  b.rod(x, y + h * 0.29, z, 0.089 * h, 0.58 * h, 0.089 * h, bark)
  if (type === 1)
    for (let i = 0; i < 3; i++) {
      b.cone(
        x,
        y + h * (0.41 + i * 0.215),
        z,
        h * (0.52 - i * 0.109),
        h * 0.56,
        h * (0.52 - i * 0.109),
        colors[i],
        0,
        r(),
        0,
      )
      if (epoch === '冬')
        b.cone(
          x,
          y + h * (0.52 + i * 0.215),
          z,
          h * (0.35 - i * 0.077),
          h * 0.372,
          h * (0.35 - i * 0.077),
          0xe2ebe6,
        )
    }
  else {
    b.ball(x, y + h * 0.704, z, h * 0.609, h * 0.55, h * 0.549, colors[1], r(), r(), 0)
    for (let j = 0; j < 8; j++) {
      const a = j * 2.4,
        px = x + Math.cos(a) * h * 0.178,
        pz = z + Math.sin(a) * h * 0.178
      const high = h * (0.59 + r() * 0.26)
      b.ball(px, y + high, pz, h * 0.352, h * 0.367, h * 0.39, colors[(j + 1) % 4], r(), a, 0.1)
      if (j % 3 === 1) b.stick([x, y + h * 0.31, z], [px, y + high, pz], h * 0.049, bark)
    }
    b.ball(x, y + h * 0.9, z, h * 0.37, h * 0.36, h * 0.41, epoch === '冬' ? 0xdceaeb : colors[2])
  }
}

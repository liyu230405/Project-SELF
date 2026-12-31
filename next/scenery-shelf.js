import * as T from 'three'

// A close view, looking along the maker's line of sight. The viewer
// can see the same face of the board the pencil actually touches.
export const benchLayout = {
  angle: 0,
  elevation: 0.455,
  width: 0.883,
  height: 0.505,
  minimum: 0.646,
  y: 0.102,
  z: 0,
}
export const benchStill = { look: 1.21, note: 1.54, paper: 1.54, cut: 1.78, check: 1.25, show: 0 }
export const benchRest = 2.8

// The loose card rises above the binder. An exhibit has neither hands
// nor draft to frame. Move the camera, never the evidence in the shot.
export function benchWindow({ kind, piece, beat, mark }) {
  const sail = kind === 'wood' && piece === 2
  if (beat === 'show')
    return { ...benchLayout, width: 0.728, height: sail ? 0.482 : 0.391, y: sail ? 0.134 : 0.081 }
  if (beat === 'look' && kind === 'cards' && !mark) return { ...benchLayout, y: 0.167 }
  if (!sail) return { ...benchLayout, y: beat === 'note' ? 0.043 : 0.064, height: 0.438 }
  return benchLayout
}

const umber = 0x743d2b,
  cedar = 0xb76834,
  birch = 0xf9af58,
  gold = 0xffce6d,
  ivory = 0xfff2cc,
  teal = 0x13867f,
  navy = 0x214956,
  red = 0xdf4e2a,
  ink = 0x282031
const tabs = [0xc64931, 0x198175, 0xe89d2d, 0x335674]
const sides = [-1, 1],
  halfPi = Math.PI / 2
const smooth = T.MathUtils.smoothstep
const axis = new T.Vector3(0, 1, 0)

// A soft footprint on the tabletop. The hand's shade follows the
// wrist, not the object. Do not rebuild a shadow map on every stroke.
function shadow(root, width, depth, opacity) {
  const size = 48
  const pixels = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2)
      pixels.set([255, 255, 255, Math.round(255 * (1 - smooth(d, 0.46, 0.97)))], 4 * (y * size + x))
    }
  const map = new T.DataTexture(pixels, size, size)
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  const shade = new T.Mesh(
    new T.PlaneGeometry(width, depth),
    new T.MeshBasicMaterial({ map, color: 0x211827, transparent: true, opacity, depthWrite: false }),
  )
  shade.rotation.x = -halfPi
  shade.position.set(0.012, 0.003, -0.017)
  root.add(shade)
  return shade.position
}

function tabletop(m, beat) {
  const show = beat === 'show',
    home = beat === 'look' || beat === 'note'
  m.glow = 0.022
  m.box(0x9d5932, 0, -0.04, 0, 12, 0.06, 12)
  for (let i = -11; i <= 11; i++) {
    const z = i * 0.179
    m.box(i % 2 ? 0xb36a39 : 0xbf7743, 0, -0.012, z, 12, 0.01, 0.176)
    m.box(0xdc9356, 0, -0.007, z + 0.084, 12, 0.001, 0.005)
    for (const s of sides) {
      const x = s * (0.52 + 0.114 * Math.sin(i * 1.71))
      for (let j = 0; j < 5; j++) {
        const k = z - 0.057 + j * 0.027
        const u = x + 0.264 * Math.sin(j * 2.56 + i)
        m.orb(
          j % 2 ? 0xd3894e : 0xa75e32,
          u,
          -0.006,
          k,
          0.09 + j * 0.011,
          0.001,
          0.0017,
          Math.sin(j + i) * 0.032,
        )
      }
    }
  }
  if (home) {
    m.box(0xc58245, 0, -0.003, 0, 0.847, 0.004, 3.1)
    for (let k = -7; k <= 7; k++) {
      const z = k * 0.207
      m.box(0x8c4a2b, 0, -0.001, z - 0.099, 0.845, 0.002, 0.004)
      m.box(0xe1a062, 0, 0, z - 0.095, 0.845, 0.002, 0.003)
      for (const s of sides) {
        const x = s * (0.297 + 0.049 * Math.sin(k * 2.91))
        m.orb(0xb96936, x, 0, z, 0.12, 0.001, 0.003, 0.076)
        m.orb(0xdf9956, x, 0.001, z + 0.013, 0.09, 0.001, 0.002, 0.048)
        if (!(k % 2)) continue
        m.post(umber, s * 0.381, 0, z, 0.019, 0.018, 0.005)
        m.post(gold, s * 0.381, 0.003, z, 0.015, 0.018, 0.006)
        m.box(cedar, s * 0.381, 0.007, z, 0.022, 0.002, 0.003, s * 0.37)
      }
    }
    return
  }
  const w = show ? 0.437 : 0.402
  m.box(show ? 0x164455 : 0x226662, 0, -0.003, 0, 2 * w, 0.006, 3.7)
  for (const s of sides) {
    for (const x of [w - 0.014, w - 0.021])
      m.box(show ? 0xd7ad6a : 0x78a889, s * x, 0.001, 0, 0.0026, 0.002, 3.7)
    if (show) {
      for (const z of [0.271, 0.28]) m.box(0xbe924f, 0, 0.001, s * z, 2 * w - 0.028, 0.002, 0.0027)
      for (const other of sides)
        m.ring(0xe7b260, other * (w - 0.022), 0.003, s * 0.274, 0.022, 0.0029, halfPi)
    }
  }
  if (!show)
    for (let k = -15; k <= 15; k++) {
      m.box(0x377a6e, 0, 0.0005, k * 0.067, 0.76, 0.001, 0.0028)
      if (Math.abs(k) < 6) m.box(0x377a6e, k * 0.067, 0.0006, 0, 0.0026, 0.001, 2.3)
      for (const s of sides) {
        m.box(0x8db493, s * 0.37, 0.001, k * 0.067, 0.019, 0.001, 0.004)
        m.box(0x688f77, s * 0.375, 0.001, k * 0.067 + 0.033, 0.009, 0.001, 0.003)
      }
    }
}

function panel(m, tint, a, b, c, d) {
  m.triangle(tint, a, b, c)
  m.triangle(tint, c, d, a)
}

function sail(m) {
  m.post(cedar, 0, 0.207, 0, 0.007, 0.011, 0.274)
  m.rod(0xffce7e, [-0.002, 0.143, 0.01], [-0.002, 0.334, 0.008], 0.002)
  m.orb(gold, 0, 0.343, 0, 0.009)
  m.triangle(red, [0, 0.34, 0], [-0.094, 0.319, 0.018], [0, 0.309, 0.003])
  for (const side of sides) {
    const leeward = side === 1
    const a = [side * 0.012, 0.311, 0],
      b = [side * 0.012, 0.16, 0.006]
    const c = [side * (leeward ? 0.217 : 0.18), 0.169, 0]
    const d = [side * (leeward ? 0.081 : 0.05), 0.21, 0.047]
    const stripe = [side * 0.016, 0.281, 0.009]
    m.triangle(0xfff2ca, a, b, d)
    m.triangle(0xf4cd89, b, c, d)
    m.triangle(0xfff8df, stripe, c, d)
    m.triangle(red, a, stripe, c)
    m.rod(cedar, b, c, 0.0038)
    m.rod(umber, [side * 0.257, 0.157, 0], [side * 0.005, 0.321, 0], 0.002)
  }
}

// The graphite and the brass pins sit on the two planks, with the curve
// and flare computed from the very same stations as the hull.
function hull(flat, u, v, side = 1) {
  const tip = flat ? Math.max(0, u) : Math.abs(u)
  const beam = (flat ? 0.111 : 0.121) * (1 - tip ** 2.66) * (0.79 + v * 0.21)
  return [
    u * (flat ? 0.287 : 0.298) * (0.785 + v * 0.215),
    0.004 + v * 0.139 + tip ** 2 * (flat ? 0.008 : 0.028),
    side * beam,
  ]
}

function skiff(m, index) {
  const flat = index === 1
  const rail = flat ? red : teal
  const at = (u, v, s = 1) => hull(flat, u, v, s)
  const layers = [
    [0, umber],
    [0.077, cedar],
    [0.119, 0xe99843],
    [0.438, umber],
    [0.465, gold],
    [0.495, birch],
    [0.828, umber],
    [0.853, rail],
    [0.976, ivory],
  ]
  for (let i = -8; i < 8; i++) {
    const a = i / 8,
      b = (i + 1) / 8
    for (const s of sides) {
      for (const [k, [v, tint]] of layers.entries()) {
        const end = layers[k + 1]?.[0] ?? 1
        panel(m, tint, at(a, v, s), at(a, end, s), at(b, end, s), at(b, v, s))
      }
      const inside = (u, t) => at(u, t, s).map((n, i) => (i === 2 ? n * 0.848 : n))
      const lip = (u) => inside(u, 1)
      panel(m, rail, at(a, 1, s), lip(a), lip(b), at(b, 1, s))
      panel(m, 0xb45a2b, lip(a), inside(a, 0.779), inside(b, 0.779), lip(b))
      panel(m, 0xde8b42, inside(a, 0.779), inside(a, 0.742), inside(b, 0.742), inside(b, 0.779))
      panel(m, 0x9d4f2f, inside(a, 0.742), at(a, 0.212, s), at(b, 0.212, s), inside(b, 0.742))
    }
    panel(m, cedar, at(a, 0.225), at(a, 0.225, -1), at(b, 0.225, -1), at(b, 0.225))
  }
  if (flat) {
    panel(m, cedar, at(-1, 0), at(-1, 0, -1), at(-1, 0.856, -1), at(-1, 0.856))
    panel(m, red, at(-1, 0.856), at(-1, 0.856, -1), at(-1, 1, -1), at(-1, 1))
  }
  for (const s of sides) {
    const x = s * 0.133
    m.box(umber, x, 0.108, 0, 0.047, 0.021, 0.159)
    m.box(birch, x, 0.119, 0, 0.044, 0.007, 0.165)
    m.box(gold, x - 0.01, 0.123, 0, 0.004, 0.001, 0.161)
    for (const edge of sides) m.post(umber, x, 0.124, edge * 0.062, 0.003, 0.004, 0.002)
    const pin = at(s * 0.614, 0.614)
    m.orb(cedar, ...pin, 0.011)
    m.orb(gold, pin[0], pin[1] + 0.002, pin[2] + 0.004, 0.0085)
  }
  for (const [u, v, dv] of [
    [-0.49, 0.692, -0.018],
    [-0.357, 0.309, 0.023],
    [-0.241, 0.76, 0.007],
    [0.387, 0.292, -0.031],
  ]) {
    const grain = (t, k) => {
      const point = at(t, k)
      point[2] += 0.002
      return point
    }
    m.rod(0xd5803a, grain(u, v), grain(u + 0.151, v + dv), 0.0016)
    m.rod(gold, grain(u + 0.042, v - 0.023), grain(u + 0.157, v + dv - 0.028), 0.0015)
  }
  m.orb(gold, ...at(0, 0.925), 0.008)
  if (index === 2) sail(m)
}

function toolbox(m) {
  m.soft(teal, 0, 0.017, 0, 0.477, 0.026, 0.244)
  m.box(0xe49140, 0, 0.048, 0, 0.468, 0.042, 0.239)
  m.box(umber, 0, 0.071, 0, 0.468, 0.006, 0.24)
  m.box(birch, 0, 0.095, 0, 0.468, 0.044, 0.239)
  m.box(navy, 0, 0.127, 0, 0.49, 0.024, 0.25)
  m.box(teal, 0, 0.131, 0, 0.491, 0.021, 0.251)
  m.soft(0xf9b459, 0, 0.153, 0, 0.489, 0.028, 0.25)
  m.box(0xffc571, 0, 0.168, 0.093, 0.437, 0.002, 0.004)
  m.box(gold, -0.089, 0.084, 0.121, 0.128, 0.003, 0.002, 0, 0, -0.049)
  m.box(0xbb662c, 0.136, 0.056, 0.121, 0.105, 0.003, 0.002, 0, 0, 0.051)
  m.soft(umber, 0, 0.238, 0, 0.201, 0.026, 0.031)
  m.box(teal, 0, 0.232, 0.016, 0.17, 0.012, 0.003)
  for (const s of sides) {
    m.box(gold, s * 0.22, 0.071, 0.12, 0.026, 0.094, 0.01)
    for (const y of [0.037, 0.104]) m.orb(cedar, s * 0.22, y, 0.126, 0.005)
    m.box(umber, s * 0.128, 0.122, 0.13, 0.047, 0.056, 0.01)
    m.box(gold, s * 0.128, 0.124, 0.137, 0.033, 0.044, 0.007)
    m.box(cedar, s * 0.128, 0.13, 0.144, 0.018, 0.021, 0.007)
    m.box(gold, s * 0.087, 0.173, 0, 0.059, 0.014, 0.057)
    m.soft(umber, s * 0.087, 0.205, 0, 0.025, 0.076, 0.032)
    m.box(teal, s * 0.082, 0.207, 0.016, 0.012, 0.06, 0.003)
  }
}

function indexCards(m, piece) {
  const tint = tabs[piece]
  for (let i = 0; i < 12; i++) {
    const y = 0.01 + i * 0.009
    const w = 0.423 + (i % 3) * 0.001
    m.box(i % 3 ? 0xbc7340 : 0x8a522e, 0, y - 0.004, 0, w, 0.002, 0.238)
    m.box(i % 2 ? 0xffe3a9 : 0xe9c381, 0, y, 0, w, 0.007, 0.238)
  }
  m.soft(ivory, 0, 0.115, 0, 0.431, 0.007, 0.244)
  for (const s of sides) {
    m.box(birch, s * 0.202, 0.119, 0, 0.003, 0.001, 0.216)
    m.box(birch, 0, 0.119, s * 0.107, 0.406, 0.001, 0.003)
  }
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.098
    m.soft(tabs[(i + piece) % 4], x, 0.111, -0.14, 0.088, 0.013, 0.054)
    m.box(ivory, x, 0.118, -0.154, 0.071, 0.001, 0.003)
  }
  m.box(tint, -0.138, 0.121, 0, 0.049, 0.004, 0.245)
  m.box(ivory, -0.152, 0.124, 0, 0.003, 0.001, 0.218)
  m.post(0xcc8f4a, 0.041, 0.12, 0, 0.069, 0.071, 0.002, 22)
  m.post(tint, 0.041, 0.122, 0, 0.057, 0.061, 0.003, 22)
  for (const s of sides)
    for (let i = 0; i < 6; i++) {
      const pt = (k) => [0.009 + k * 0.011, 0.124, Math.sin(k * 1.047) * 0.009 + s * 0.013]
      m.rod(ivory, pt(i), pt(i + 1), 0.003)
    }
}

// An edge line belongs to the original. A paper line is on another mesh.
// The rim flares out, so the foot of a mark is closer to the keel.
function contact({ kind, piece, mark }, i, amount) {
  const x = 0.047 + (i - (mark - 1) / 2) * 0.029 + 0.004 * (amount - 0.5)
  const y = 0.099 - 0.066 * amount
  let z = 0.122
  if (kind === 'wood' && piece !== 3) {
    const h = (y - 0.004) / 0.139
    const u = x / ((piece === 1 ? 0.287 : 0.298) * (0.785 + 0.215 * h))
    z = hull(piece === 1, u, h)[2] + 0.004
  }
  return new T.Vector3(x, y, z)
}

function line(part, original, f, i) {
  const a = contact(f, i, 0),
    b = contact(f, i, 1),
    d = b.clone().sub(a)
  const length = d.length()
  const mark = part(original, ...a, (m) => {
    m.box(ivory, 0, -length / 2, 0, 0.018, length, 0.002)
    m.box(ink, 0, -length / 2, 0.0018, 0.011, length, 0.002)
  })
  mark.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), d.normalize())
  return mark
}

function paper(m, f) {
  m.box(0x77a69c, 0, 0, 0, 0.25, 0.14, 0.005)
  m.box(0xfff3cf, 0.005, -0.002, 0.003, 0.242, 0.136, 0.003)
  m.box(0x72a598, 0.004, 0.052, 0.005, 0.218, 0.002, 0.001)
  m.triangle(0x67a594, [-0.121, 0.07, 0.006], [-0.102, 0.057, 0.006], [-0.121, 0.022, 0.006])
  if (f.beat === 'note') return
  // A side elevation with its direction or three overlapping index
  // cards. Neither the text nor the contents of a draft are copied.
  if (f.kind === 'wood') {
    const ends = f.piece === 3 ? 0.026 : 0.041
    const stern = f.piece === 3 || f.piece === 1 ? -0.088 : -0.07
    const outline = [
      [-0.091, ends],
      [-0.023, 0.018],
      [0.044, ends],
      [0.03, -0.031],
      [stern, -0.035],
    ]
    outline.forEach(([x, y], i) =>
      m.rod(0x606270, [x, y, 0.006], [...outline[(i + 1) % outline.length], 0.006], 0.0029),
    )
    for (const s of sides) m.rod(ink, [0.02, -0.004, 0.007], [0.003, -0.004 + s * 0.014, 0.007], 0.0039)
  } else {
    for (let i = 0; i < 3; i++) {
      const x = -0.069 + i * 0.046
      m.box(0x635464, x, -0.009, 0.006 + i * 0.001, 0.061, 0.066, 0.001)
      m.box(0xfff0cc, x, -0.009, 0.0066 + i * 0.001, 0.053, 0.059, 0.001)
      m.box(tabs[(f.piece + i) % 4], x - 0.012, 0.029, 0.006 + i * 0.001, 0.019, 0.013, 0.001)
    }
  }
}

function topCard(m) {
  m.box(0xffedc7, 0, 0, 0.116, 0.412, 0.004, 0.232)
  for (const s of sides) {
    m.box(birch, 0.188 * s, 0.002, 0.116, 0.002, 0.001, 0.202)
    m.box(birch, 0, 0.002, 0.116 + s * 0.101, 0.379, 0.001, 0.002)
    m.box(birch, 0.188 * s, -0.002, 0.116, 0.002, 0.001, 0.202)
    m.box(birch, 0, -0.002, 0.116 + s * 0.101, 0.379, 0.001, 0.002)
  }
}

function pencil(m) {
  // Tip at the origin. One constant shaft and one grip travel together.
  const point = (t) => [t * 0.29, t * 0.21, t * 0.039]
  m.rod(ink, point(0), point(0.045), 0.0035)
  m.post(
    0xffd08b,
    ...point(0.062),
    0.013,
    0.0036,
    0.023,
    8,
    -Math.atan(0.039 / 0.29),
    0,
    -Math.atan(Math.hypot(0.29, 0.039) / 0.21),
  )
  m.rod(0xcc511f, point(0.084), point(0.887), 0.014, 6)
  m.rod(0xffae44, [0.019, 0.026, 0.007], [0.249, 0.193, 0.039], 0.003)
  m.rod(0x658092, point(0.887), point(0.957), 0.015, 8)
  m.rod(0xff7e62, point(0.96), point(1), 0.013)
}

// A continuous capsule avoids a visible join where a fingertip bends.
function finger(m, skin, a, b, r) {
  const center = new T.Vector3(...a),
    direction = new T.Vector3(...b).sub(center)
  center.addScaledVector(direction, 0.5)
  const shape = new T.CapsuleGeometry(r, direction.length(), 3, 9)
  const rotation = new T.Quaternion().setFromUnitVectors(axis, direction.normalize())
  m.add(shape, skin, new T.Matrix4().makeRotationFromQuaternion(rotation).setPosition(center))
}
const nail = (skin) => new T.Color(skin).lerp(new T.Color(0xffdfbf), 0.14)
function hand(m, skin, drawing, hold) {
  // Thumb and forefinger form a pinch around the shaft. A verifying
  // finger is extended and does not carry a writing tool.
  m.orb(skin, 0.166, 0.061, 0.078, 0.082, 0.06, 0.061)
  const digit = (a, b, r = 0.022) => finger(m, skin, a, b, r)
  if (drawing) {
    pencil(m)
    digit([0.155, 0.087, 0.066], [0.105, 0.115, 0.026])
    digit([0.105, 0.115, 0.026], [0.056, 0.08, 0.013])
    for (let i = 0; i < 3; i++) {
      const x = 0.114 + 0.026 * i
      digit([x + 0.023, 0.064, 0.051], [x, 0.039, 0.012 + 0.006 * i], 0.021)
    }
    digit([0.148, 0.048, 0.077], [0.081, 0.048, 0.041], 0.027)
    m.orb(nail(skin), 0.081, 0.06, 0.065, 0.016, 0.011, 0.004, 0, -0.456)
  } else {
    digit([0.148, 0.072, 0.054], [0.082, 0.032, 0.034])
    digit([0.082, 0.032, 0.034], [0.019, 0.01, 0.019], 0.021)
    m.orb(nail(skin), 0.024, 0.02, 0.038, 0.015, 0.011, 0.004, -0.17, -0.53, 0.12)
    if (hold) {
      digit([0.152, 0.02, 0.08], [0.08, -0.012, 0.016], 0.021)
      digit([0.08, -0.012, 0.016], [0.029, -0.02, -0.016], 0.019)
    } else digit([0.152, 0.02, 0.08], [0.105, 0.012, 0.036], 0.023)
    for (let i = 0; i < 3; i++) {
      const x = 0.115 + 0.032 * i,
        y = 0.071 - 0.003 * i
      digit([x + 0.018, y, 0.047], [x, 0.051, 0.021], 0.021)
    }
  }
}

function grip(m, skin) {
  m.orb(skin, 0, 0, 0, 0.061, 0.063, 0.072, 0.256)
  for (let i = 0; i < 3; i++)
    finger(
      m,
      skin,
      [-0.014, 0.025 - i * 0.019, -0.031],
      [0.062 - i * 0.004, 0.032 - i * 0.026, -0.079],
      0.019,
    )
  finger(m, skin, [0.009, -0.003, 0.044], [0.101, 0.018, 0.081], 0.026)
  m.orb(nail(skin), 0.101, 0.03, 0.104, 0.017, 0.012, 0.004, 0, -0.46, 0.137)
}

function sleeve(m, coat) {
  // Local y is along the forearm, starting at the wrist.
  m.glow = 0.018
  m.post(coat, 0, 1.85, 0, 0.19, 0.066, 3.7, 16)
  m.post(ivory, 0, 0.028, 0, 0.072, 0.071, 0.046, 16)
  m.post(coat, 0, 0.039, 0, 0.073, 0.073, 0.007, 16)
  m.post(coat, 0, 0.014, 0, 0.073, 0.073, 0.008, 16)
}

function handRig(part, root, coat, side, draw) {
  const palm = part(root, 0, 0, 0, draw)
  const cuff = part(root, 0, 0, 0, (m) => sleeve(m, coat))
  const shade = shadow(root, 0.327, 0.249, 0.38)
  const wrist = side === -1 ? new T.Vector3(-0.043, 0.012, 0.069) : new T.Vector3(0.215, 0.082, 0.126)
  const arm = new T.Vector3()
  return (target, roll) => {
    palm.position.copy(target)
    palm.rotation.z = roll
    cuff.position.copy(wrist).applyQuaternion(palm.quaternion).add(target)
    arm.set(side * 0.552 - cuff.position.x, Math.max(0.057, 0.145 - cuff.position.y), 0.824 - cuff.position.z)
    cuff.quaternion.setFromUnitVectors(axis, arm.normalize())
    shade.x = cuff.position.x - 0.026 * side
    shade.z = cuff.position.z - 0.023
  }
}

function drawingOnPaper(part, slip, frame) {
  const note = frame.beat === 'note'
  const a = note ? -0.051 : frame.kind === 'wood' ? -0.06 : 0.006
  const b = note ? 0.008 : frame.kind === 'wood' ? 0.02 : 0.04
  const stroke = part(slip, a, -0.005, 0.01, (m) => m.box(ink, (b - a) / 2, 0, 0, b - a, 0.006, 0.002))
  if (note) stroke.rotation.z = 0.41
  return (p, point) => {
    stroke.scale.x = Math.max(0.0001, p)
    stroke.visible = p > 0
    point
      .set((b - a) * p, 0, 0.002)
      .applyQuaternion(stroke.quaternion)
      .add(stroke.position)
  }
}

function drawnEdge(marks, frame) {
  const line = marks.map((mesh, i) => ({ mesh, start: contact(frame, i, 0), end: contact(frame, i, 1) }))
  return (t, point) => {
    for (const [i, { mesh, start, end }] of line.entries()) {
      const first = line.length === 2 && i === 0
      const travel = first ? smooth(t, 0.516, 0.986) : smooth(t, i === 1 ? 1.287 : 0.516, 1.78)
      mesh.scale.y = Math.max(0.0001, travel)
      mesh.visible = travel > 0
      if (i === 0 || t >= 1.287) point.lerpVectors(start, end, travel)
      else if (t >= 0.986) {
        const change = smooth(t, 0.986, 1.287)
        point.lerpVectors(line[0].end, start, change)
        point.z += 0.032 * Math.sin(Math.PI * change)
      }
    }
  }
}

export function atBench(frame, { root, part, coat, skin }) {
  const { kind, piece, beat, mark, touch } = frame
  const wood = kind === 'wood',
    box = wood && piece === 3,
    boat = wood && !box
  const show = beat === 'show',
    write = beat === 'note' || beat === 'paper' || beat === 'cut'
  const flip = beat === 'look' && !wood && !mark
  part(root, 0, 0, 0, (m) => tabletop(m, beat))
  shadow(root, 0.808, 0.398, 0.62)
  const item = part(root, show ? 0 : -0.022, 0, 0, (m) => {
    m.glow = 0.061
    if (box) toolbox(m)
    else if (boat) skiff(m, piece)
    else indexCards(m, piece)
  })
  item.rotation.y = boat ? 0.063 : 0.185
  const marks = Array.from({ length: mark }, (_, i) => line(part, item, frame, i))
  const cut = beat === 'cut' && drawnEdge(marks, frame)
  const card = flip && part(item, 0, 0.126, -0.116, topCard)
  const loose = beat === 'note'
  const slip =
    touch === 1 && part(root, 0.056, loose ? 0.008 : 0.056, loose ? 0.229 : 0.195, (m) => paper(m, frame))
  if (slip) slip.rotation.set(loose ? -halfPi : -0.862, -0.077, 0, 'YXZ')
  const draw = slip && drawingOnPaper(part, slip, frame)
  const left = !show && handRig(part, root, coat, -1, (m) => grip(m, skin))
  const right =
    !show &&
    handRig(part, root, coat, 1, (m) => hand(m, skin, write, (beat === 'check' && touch === 1) || flip))
  const tableLight = new T.PointLight(0xffefce, 0, 2.8)
  tableLight.position.set(-0.263, 0.72, 0.611)
  root.add(tableLight)
  root.traverse((m) => {
    if (m.isMesh) m.receiveShadow = false
  })
  const target = new T.Vector3()
  const localToTable = (mesh) => target.applyQuaternion(mesh.quaternion).add(mesh.position)
  const start = contact(frame, mark - 1, 0),
    end = contact(frame, mark - 1, 1)
  function animate(t) {
    if (show) return
    const reach = smooth(t, 0.07, 0.516),
      finish = smooth(t, 2.1, benchRest)
    const lift = 1 - reach + finish
    // Brace the dry side while the other hand traces or tests the edge.
    const stern = boat && piece === 1
    const x = boat ? (stern ? -0.371 : -0.313) : box ? -0.341 : -0.312
    left(target.set(x, 0.066, boat ? (stern ? 0.069 : 0.022) : box ? 0.103 : 0.1), 0.018)
    if (write) {
      if (cut) {
        cut(t, target)
        target.z += 0.0028
        localToTable(item)
      } else {
        draw(smooth(t, 0.516, 1.54), target)
        localToTable(slip)
      }
      target.x += 0.017 * finish
      target.z += 0.063 * lift
      target.y += 0.038 * lift
    } else if (flip) {
      const turn = smooth(t, 0.388, 1.35) - smooth(t, 1.728, 2.523)
      card.rotation.x = -0.954 * turn
      target.set(0.141, 0.004, 0.226)
      localToTable(card)
      localToTable(item)
      target.z += 0.036 * lift
    } else if (touch === 1) {
      slip.rotation.x = -1.168 + 0.399 * (reach - finish)
      slip.position.y = 0.041 + 0.017 * (reach - finish)
      target.set(0.076, -0.016, 0.006)
      localToTable(slip)
    } else {
      target.lerpVectors(start, end, smooth(t, 0.619, 1.637))
      if (!mark) target.x = -0.046 + 0.122 * smooth(t, 0.612, 1.729)
      localToTable(item)
      target.z += 0.073 * lift
      target.y += 0.016 * lift
      target.x += 0.031 * lift
    }
    right(target, write ? 0.081 * (finish - reach) : 0.103)
  }
  return { root, animate, tableLight }
}

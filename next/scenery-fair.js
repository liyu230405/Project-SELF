import * as T from 'three'
import { fairArt, fairPeaks } from './fair-art.js'
import { TAU } from './scenery-kit.js'

const dark = 0x50302b,
  oak = 0x99562d,
  honey = 0xeaa657,
  gold = 0xffca65,
  ivory = 0xfff2ce,
  red = 0xbd482e,
  tide = 0x267c7c,
  navy = 0x234056,
  green = 0x629249
const sides = [-1, 1]

// Each historical shot owns one small local texture. Keep it attached to
// the actor's disposable scene graph even before the browser decodes it.
// Neither the live desk nor the actor's current album is a fallback.
function notebook(parent, page) {
  const image = new Image()
  const texture = new T.Texture(image)
  texture.colorSpace = T.SRGBColorSpace
  const paper = new T.Mesh(new T.PlaneGeometry(0.91, 0.4095), new T.MeshBasicMaterial({ map: texture }))
  paper.position.z = 0.029
  paper.visible = false
  parent.add(paper)
  image.onload = () => {
    texture.needsUpdate = true
    paper.visible = true
  }
  texture.addEventListener('dispose', () => {
    image.onload = null
    image.removeAttribute('src')
  })
  const svg = fairArt(page, { id: 'notebook', label: '' }).replace('<svg ', '<svg width="480" height="216" ')
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
}

function worktop(m) {
  for (const side of sides) {
    for (const z of [0.275, 0.573]) m.box(oak, side * 0.44, 0.263, z, 0.083, 0.526, 0.079)
    m.box(honey, side * 0.44, 0.167, 0.431, 0.078, 0.057, 0.39)
    m.rod(oak, [side * 0.41, 0.486, 0.39], [side * 0.41, 0.289, 0.906], 0.035)
  }
  m.box(oak, 0, 0.513, 0.411, 1.06, 0.118, 0.381)
  m.soft(honey, 0, 0.557, 0.411, 1.115, 0.068, 0.424)
  m.box(tide, 0, 0.596, 0.421, 0.892, 0.01, 0.368)
  for (const side of sides) {
    m.box(gold, side * 0.413, 0.603, 0.418, 0.013, 0.004, 0.333)
    m.post(oak, side * 0.509, 0.592, 0.552, 0.019, 0.019, 0.008, 8)
  }
}

// A faceted half-shell with a hollow interior. The two halves close about
// the chosen end of the split. They never become an undamaged bowl.
function half(m, side) {
  const profile = [
    [0, -0.115],
    [0.088, -0.115],
    [0.088, -0.097],
    [0.117, -0.084],
    [0.171, -0.019],
    [0.195, 0.052],
    [0.2, 0.092],
    [0.179, 0.092],
    [0.171, 0.05],
    [0.149, -0.015],
    [0.099, -0.069],
    [0, -0.076],
  ]
  const point = (i, [r, h]) => [side * r * Math.sin((i * Math.PI) / 12), h, r * Math.cos((i * Math.PI) / 12)]
  for (let j = 1; j < profile.length; j++) {
    const color = [
      dark,
      oak,
      dark,
      oak,
      0xc67134,
      0xe0964a,
      0xfbba62,
      0xffdd93,
      oak,
      0x8e4429,
      0x713120,
      0x6d352b,
    ][j]
    for (let i = 0; i < 12; i++) {
      const a = point(i, profile[j - 1]),
        b = point(i, profile[j])
      const c = point(i + 1, profile[j]),
        d = point(i + 1, profile[j - 1])
      if (profile[j][0]) m.triangle(color, a, b, c)
      if (profile[j - 1][0]) m.triangle(color, a, c, d)
    }
  }
}

function repair(add, { kind, mode }) {
  const pieces = sides.map((s) => add(0, 0.722, 0.415, (m) => half(m, s)))
  const ties = add(0, mode ? 0.675 : 0.759, mode ? 0.576 : 0.609, (m) => {
    if (kind) {
      for (const i of sides) m.box(honey, 0, i * 0.014, 0, 0.224, 0.023, 0.017)
      for (let i = -5; i <= 5; i++) m.box(oak, i * 0.019, 0, 0.011, 0.005, 0.046, 0.004, 0, 0, -0.17)
    } else {
      for (const side of sides)
        for (const h of sides) {
          m.rod(ivory, [side * 0.044, 0, 0], [-side * 0.044, h * 0.029, h * 0.004], 0.006, 6)
          m.orb(dark, -side * 0.044, h * 0.029, -0.003, 0.009)
        }
    }
  })
  return (u, left, right) => {
    for (const [i, s] of sides.entries()) {
      const dx = 0.036 - 0.024 * u
      pieces[i].position.x = s * dx
      pieces[i].rotation.z = s * (mode ? -1 : 1) * 0.112 * u
      const grip = mode ? 0.201 : 0.245
      const hand = i ? right : left
      hand.set(s * (grip + 0.042 * (1 - u)), mode ? 0.689 : 0.777, 0.336)
    }
    ties.scale.x = 1 + 0.46 * (1 - u)
  }
}

// The card slides behind a stationary pocket. Its two ends carry different
// signs, so moving it the other way reveals the actual lower bookplate.
function filing(add, { kind, mode }) {
  const ink = kind ? tide : red
  function emblem(m, y, z) {
    if (kind) {
      for (const side of sides)
        m.triangle(tide, [-0.053, y, z], [0.051, y + side * 0.036, z], [0.012, y - side * 0.007, z])
    } else {
      m.orb(green, 0, y, z, 0.044, 0.023, 0.005, 0, 0, 0.67)
      m.rod(ivory, [-0.036, y - 0.026, z + 0.005], [0.025, y + 0.021, z + 0.005], 0.003, 4)
    }
  }
  add(0, 0.774, 0.402, (m) => {
    m.box(oak, 0, 0, 0, 0.324, 0.168, 0.023)
    m.box(honey, 0, 0, 0.021, 0.297, 0.143, 0.021)
    m.box(ivory, 0, 0, 0.033, 0.275, 0.091, 0.009)
    for (const s of sides) m.orb(dark, s * 0.115, 0, 0.038, 0.008)
    emblem(m, 0, 0.04)
  })
  const card = add(0, 0.774, 0.383, (m) => {
    m.box(kind ? 0xb7d7c8 : ivory, 0, 0, 0, 0.226, 0.263, 0.014)
    emblem(m, 0.089, 0.011)
    m.box(ink, 0, -0.087, 0.012, 0.104, 0.063, 0.01)
    for (const s of sides) m.box(ivory, s * 0.021, -0.086, 0.018, 0.036, 0.034, 0.006, 0, 0, s * 0.11)
    for (let i = 0; i < 4; i++) m.box(ink, 0, 0.038 - i * 0.025, 0.013, 0.16 - (i % 2) * 0.035, 0.004, 0.002)
  })
  return (u, left, right) => {
    const dy = (mode ? -1 : 1) * (0.047 * u - 0.013 * (1 - u))
    card.position.y = 0.774 + dy
    left.set(-0.19, 0.766, 0.363)
    right.set(0.121, 0.774 + dy + (mode ? -0.059 : 0.059), 0.326)
  }
}

function folding(add, { kind, mode }) {
  const side = mode ? 1 : -1
  const half = kind ? 0.151 : 0.122
  const deep = kind ? 0.091 : 0.134
  const base = add(0, 0.642, 0.389, (m) => {
    m.orb(0xf3bc7c, 0, 0, 0, half, 0.051, deep)
    m.orb(ivory, 0, 0.013, 0, half, 0.045, deep)
    for (let i = 0; i < 14; i++)
      m.orb(
        ivory,
        0.212 * Math.cos(2.06 * i),
        -0.036,
        0.139 * Math.sin(i * 1.4),
        i % 2 ? 0.006 : 0.011,
        0.004,
        0.008,
      )
  })
  const flap = add(side * 0.039, 0.651, 0.389, (m) => {
    m.orb(0xd28b56, side * 0.073, -0.01, 0, 0.111, 0.028, deep * 0.82)
    m.orb(0xffedc5, side * 0.076, 0.005, 0, 0.112, 0.026, deep * 0.82)
    for (let i = 0; i < 3; i++)
      m.orb(ivory, side * (0.061 + i * 0.028), -0.035, -0.02 + i * 0.014, 0.012, 0.005, 0.017)
  })
  return (u, left, right) => {
    const a = u * 2.92
    const press = Math.sin(Math.PI * Math.min(1, u * 2.35))
    base.scale.y = 1 - 0.24 * press
    base.scale.x = 1 + 0.1 * press
    flap.rotation.z = side * a
    flap.position.y = 0.641 + 0.055 * u - 0.017 * press
    const active = mode ? right : left
    active.set(side * (0.039 + 0.105 * Math.cos(a)), flap.position.y + 0.064 + 0.105 * Math.sin(a), 0.322)
    const steady = mode ? left : right
    steady.set(-side * (half + 0.062), 0.679 - 0.012 * press, 0.369)
  }
}

// A wrist turns the shell or feather; the printed comparison stays still.
function shore(add, { kind, mode }) {
  const piece = add(0, 0.763, 0.402, (m) => {
    if (kind) {
      for (const s of sides) {
        const dx = s < 0 ? 0.066 : 0.044
        for (let i = 0; i < 12; i++) {
          const h = i * 0.019 - 0.118
          if ((i === 3 && s === -1) || (i === 5 && s === 1)) continue
          const x = s * dx * Math.sqrt(1 - (h / 0.126) ** 2)
          const next = s * dx * Math.sqrt(1 - ((h + 0.019) / 0.126) ** 2)
          for (const face of sides) {
            const ink = face < 0 ? 0xabaea4 : 0x193648
            const a = [0, h, face * 0.006],
              b = [x, h + 0.035, 0]
            const c = [next, h + 0.054, 0],
              d = [0, h + 0.019, face * 0.006]
            m.triangle(ink, a, b, c)
            m.triangle(ink, a, c, d)
            m.rod(face < 0 ? ivory : 0x6e918c, a, b, 0.002, 4)
          }
        }
      }
      m.rod(ivory, [0, -0.154, 0], [0, 0.145, 0], 0.008)
    } else {
      for (let i = -4; i <= 4; i++) {
        if (i === -3) continue
        const a = i * 0.225
        m.rod(
          i % 2 ? ivory : 0xffcb9e,
          [0, -0.087, 0],
          [0.154 * Math.sin(a), -0.087 + 0.184 * Math.cos(a), 0],
          0.027,
          7,
        )
      }
      m.orb(0xf3d9da, 0, -0.004, -0.022, 0.121, 0.099, 0.027)
      m.orb(0xe2ece7, -0.024, 0.014, -0.047, 0.079, 0.057, 0.011)
      m.orb(0xe99c71, 0, -0.095, 0, 0.043, 0.022, 0.025)
    }
  })
  return (u, left, right) => {
    const rise = Math.sin(Math.PI * u)
    piece.rotation.y = mode ? Math.PI * u : 0.9 * (1 - u)
    piece.rotation.z = kind ? -0.61 * u : 0.14
    piece.position.y = 0.774 + 0.067 * rise
    right.set(0.05, piece.position.y - 0.089, 0.347)
    left.set(-0.158 - 0.034 * rise, piece.position.y + 0.004, 0.347)
  }
}

function specimen(add, { kind, mode }) {
  const seed = add(-0.071, 0.806, 0.394, (m) => {
    if (kind) {
      m.orb(0xb8752f, 0, 0, 0, 0.083, 0.083, 0.064)
      for (let i = 0; i < 14; i++) {
        const a = (i * TAU) / 14,
          c = Math.cos(a),
          s = Math.sin(a)
        m.rod(gold, [c * 0.074, s * 0.074, 0], [c * 0.109, s * 0.109, 0], 0.007)
        m.orb(honey, c * 0.109 - s * 0.004, s * 0.109 + c * 0.004, 0, 0.01)
      }
    } else {
      m.orb(0xbaca58, 0.008, 0.026, 0, 0.068, 0.121, 0.02, 0, 0, -0.42)
      for (let i = -2; i <= 2; i++)
        m.rod(oak, [-0.04, -0.076, 0.018], [0.033 + i * 0.018, 0.11 - i * 0.01, 0.018], 0.0035)
      m.orb(0x955522, -0.037, -0.062, 0.01, 0.039, 0.042, 0.026)
    }
  })
  const label = add(0.114, 0.728, 0.435, (m) => {
    m.box(oak, 0, 0, 0, 0.187, 0.083, 0.018)
    m.box(ivory, 0, 0, 0.011, 0.176, 0.072, 0.009)
    m.orb(gold, -0.066, 0, 0.017, 0.012)
    for (const s of sides) m.box(green, -0.001, s * 0.009, 0.018, 0.07 - s * 0.012, 0.007, 0.005)
  })
  const inset =
    mode &&
    add(0.115, 0.73, 0.419, (m) => {
      m.post(gold, 0, 0, 0, 0.072, 0.072, 0.011, 14, 0, Math.PI / 2)
      if (kind) {
        m.rod(oak, [-0.018, -0.046, 0.009], [-0.018, 0.034, 0.009], 0.009)
        m.rod(oak, [-0.018, 0.034, 0.009], [0.021, 0.031, 0.009], 0.009)
        m.rod(oak, [0.021, 0.031, 0.009], [0.018, 0.006, 0.009], 0.009)
      } else
        for (let i = -2; i <= 2; i++)
          m.rod(green, [i * 0.018, -0.04, 0.009], [i * 0.018 + 0.009, 0.04, 0.009], 0.004)
    })
  return (u, left, right) => {
    const lift = mode ? u : 0
    if (inset) inset.scale.setScalar(0.48 + 0.52 * lift)
    const tilt = mode ? 0.25 : 0.56 * (1 - u)
    seed.rotation.z = -tilt
    seed.position.y = 0.797 + 0.024 * Math.sin(Math.PI * u)
    label.position.y = 0.728 + 0.146 * lift
    label.rotation.z = lift * 0.23
    left.set(-0.171, seed.position.y - 0.059, 0.334)
    right.set(0.208, label.position.y + 0.016 * lift, 0.373)
  }
}

// The lamp's frame moves across a stationary image. The other two
// instruments pull a printed tape past a stationary reading window.
function frame(m, x, w, h, color) {
  for (const s of sides) {
    m.box(color, x + (s * w) / 2, 0, 0, 0.012, h + 0.01, 0.012)
    m.box(color, x, (s * h) / 2, 0, w, 0.012, 0.012)
  }
}
function negative(m, square) {
  m.box(0xe3b580, 0, 0, 0, 0.371, 0.203, 0.012)
  m.box(0x34828e, 0, -0.071, 0.009, 0.373, 0.06, 0.009)
  m.orb(ivory, 0.091, 0.059, 0.009, 0.033, 0.033, 0.004)
  m.rod(navy, [0, -0.031, 0.016], [0, 0.11, 0.016], 0.005, 5)
  m.box(navy, -0.01, -0.039, 0.018, 0.21, 0.035, 0.01)
  m.triangle(navy, [0.085, -0.059, 0.024], [0.163, -0.013, 0.024], [0.067, -0.028, 0.024])
  m.triangle(gold, [0.008, -0.013, 0.027], [0.123, -0.011, 0.027], [0.007, 0.092, 0.027])
  if (square) m.box(ivory, -0.067, 0.04, 0.019, 0.112, 0.091, 0.008)
  else m.triangle(ivory, [-0.111, -0.007, 0.022], [-0.011, -0.007, 0.022], [-0.011, 0.091, 0.022])
}

function paperTrace(m, radio, kind) {
  m.box(ivory, 0, 0, 0, 0.374, 0.164, 0.015)
  if (radio) {
    for (const [i, h] of fairPeaks(kind).entries()) {
      m.box(kind ? red : navy, (i - 14.5) * 0.0118, 0, 0.011, 0.007, h * 0.0044, 0.005)
    }
  } else {
    const points = kind
      ? [
          [-0.173, -0.045],
          [-0.116, 0],
          [-0.082, 0.052],
          [-0.046, 0.038],
          [-0.021, -0.013],
          [0.015, -0.052],
          [0.046, -0.012],
          [0.089, 0.048],
          [0.126, 0.033],
          [0.168, -0.042],
        ]
      : [
          [-0.174, -0.046],
          [-0.103, -0.04],
          [-0.046, -0.01],
          [0.046, 0.035],
          [0.097, 0.054],
          [0.179, 0.061],
        ]
    for (let i = -8; i <= 8; i++) m.box(0xb0d1b8, i * 0.021, 0, 0.009, 0.002, 0.15, 0.003)
    for (let i = 1; i < points.length; i++)
      m.rod(tide, [...points[i - 1], 0.017], [...points[i], 0.017], 0.006, 5)
    for (const [x, y] of points) if (Math.abs(x) === 0.046) m.orb(navy, x, y, 0.019, 0.013)
  }
}

function align(add, { kind, mode, place }) {
  const photo = place === '灯塔',
    radio = place === '电台'
  add(0, 0.766, 0.392, (m) => {
    m.box(navy, 0, 0, 0, 0.435, 0.284, 0.027)
    for (const s of sides)
      for (let i = -5; i <= 5; i++) m.box(gold, i * 0.036, s * 0.122, 0.016, 0.017, 0.012, 0.008)
    if (photo) m.at(0, 0, 0.022, 0, () => negative(m, kind))
    else
      m.at(0, 0, 0.063, 0, () => {
        if (radio) frame(m, 0, 0.176, 0.211, red)
        else {
          m.box(red, 0, 0, 0, 0.009, 0.244, 0.012)
          m.triangle(red, [-0.023, 0.132, 0.01], [0.023, 0.132, 0.01], [0, 0.093, 0.01])
        }
      })
  })
  const slider = add(0, 0.766, photo ? 0.456 : 0.422, (m) => {
    if (photo) frame(m, 0, 0.184, 0.213, gold)
    else paperTrace(m, radio, kind)
    m.box(honey, photo ? 0.107 : 0.203, 0, 0, 0.044, 0.075, 0.018)
    m.box(oak, photo ? 0.116 : 0.206, 0, 0.011, 0.007, 0.053, 0.014)
  })
  return (u, left, right) => {
    const stop = (mode ? -1 : 1) * (photo ? 0.063 : radio ? 0.085 : 0.046)
    slider.position.x = stop * (1.65 * u - 0.65)
    left.set(-0.24, 0.727, 0.348)
    right.set(slider.position.x + (photo ? 0.143 : 0.232), 0.767, 0.372)
  }
}

const rigs = {
  工坊: repair,
  图书馆: filing,
  面包店: folding,
  海边: shore,
  菜园: specimen,
  电台: align,
  潮汐站: align,
  灯塔: align,
}
export function fairRig(root, part, page) {
  const add = (x, y, z, draw) =>
    part(root, x, y, z, (m) => {
      m.glow = 0.064
      draw(m)
    })
  add(0, 0, 0, worktop)
  const album = add(0, 0.482, 0.774, (m) => {
    m.soft(0x76362b, 0, 0, -0.011, 0.978, 0.459, 0.04)
    m.box(ivory, 0, 0, 0.016, 0.92, 0.421, 0.021)
    m.box(red, -0.239, -0.225, 0.008, 0.039, 0.081, 0.013)
    m.box(oak, 0, -0.23, 0.004, 1.074, 0.035, 0.066)
  })
  album.rotation.x = -0.93
  if (typeof Image !== 'undefined') notebook(album, page)
  const gesture = rigs[page.place](add, page.right)
  return (t, running, left, right, head) => {
    const u = T.MathUtils.smoothstep(t, 0.27, 1.95)
    const inspect = T.MathUtils.smoothstep(t, 2.04, 3.1)
    gesture(u, left, right)
    head.rotation.set(
      0.035 + 0.095 * inspect + 0.046 * Math.sin(3.3 * t),
      0.16 * (u - 0.5) + 0.092 * Math.sin(t * 2.08),
      -0.049 * Math.cos(t * 1.7),
    )
  }
}

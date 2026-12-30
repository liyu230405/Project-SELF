// Measurements are in the character's local coordinates. Tool pivots and hand
// targets share a coordinate system, so the grip stays on the moving object.
import * as T from 'three'

const walnut = 0x805035,
  wood = 0xe0a25b,
  linen = 0xfff1cc,
  ink = 0x364454
const teal = 0x287676,
  brass = 0xefac43,
  red = 0xc84d39

function bench(m) {
  for (const x of [-0.48, 0.48]) {
    for (const z of [0.28, 0.69]) m.box(walnut, x, 0.25, z, 0.088, 0.5, 0.087)
    m.box(wood, x, 0.196, 0.49, 0.078, 0.069, 0.46)
  }
  m.box(walnut, 0, 0.454, 0.487, 1.065, 0.104, 0.484)
  m.soft(wood, 0, 0.53, 0.48, 1.21, 0.086, 0.594)
  for (const x of [-0.54, 0.54])
    for (const z of [0.244, 0.684]) m.post(walnut, x, 0.575, z, 0.014, 0.014, 0.006, 6)
}

function writing(desk, part, paint, postcard = false) {
  part(desk, 0, 0, 0, (m) => {
    bench(m)
    m.soft(teal, 0, 0.589, 0.424, 0.63, 0.045, 0.412)
    m.box(linen, 0, 0.617, 0.424, 0.591, 0.024, 0.383)
    if (!postcard) m.box(walnut, 0, 0.63, 0.424, 0.009, 0.006, 0.38)
    if (postcard) {
      // The original is private. Show the act of drawing and the palette,
      // never a made-up sketch or marks borrowed from a different edition.
      m.soft(linen, 0.413, 0.59, 0.505, 0.159, 0.031, 0.335)
      for (let i = 0; i < 4; i++)
        m.post([red, brass, teal, ink][i], 0.41, 0.611, 0.388 + i * 0.079, 0.029, 0.029, 0.022, 10)
    } else if (paint) {
      for (let i = 0; i < 6; i++)
        m.orb(
          i % 2 ? teal : 0x83b2b9,
          -0.201 + i * 0.075,
          0.636,
          0.423 + 0.04 * Math.sin(i * 1.6),
          0.054,
          0.004,
          0.049,
        )
      m.orb(brass, -0.158, 0.635, 0.526, 0.038, 0.006, 0.038)
    } else {
      for (let i = 0; i < 5; i++)
        m.box(0x7b8894, -0.15, 0.632, 0.326 + i * 0.048, 0.205 - i * 0.014, 0.006, 0.009)
      m.box(red, -0.158, 0.632, 0.556, 0.162, 0.006, 0.016)
      for (let i = 0; i < 3; i++)
        m.box(0x7b8894, 0.144, 0.632, 0.355 + i * 0.048, 0.187 - i * 0.024, 0.005, 0.009)
    }
    m.post(red, -0.44, 0.661, 0.56, 0.083, 0.067, 0.179)
    for (let i = -1; i <= 1; i++)
      m.post(i ? brass : teal, -0.434 + i * 0.041, 0.788, 0.56, 0.012, 0.012, 0.21, 6, 0, 0.09, -i * 0.19)
    if (!postcard) {
      m.box(walnut, 0.421, 0.59, 0.54, 0.07, 0.023, 0.34, 0.29)
      for (let i = 0; i < 4; i++)
        m.box(linen, 0.39 + i * 0.018, 0.604, 0.444 + i * 0.051, 0.028, 0.004, 0.008, 0.29)
    }
  })
  const pencil = part(desk, 0, 0, 0, (m) => {
    m.post(paint ? teal : brass, 0, 0.158, 0, 0.015, 0.015, 0.241, 7)
    m.post(ink, 0, 0.022, 0, 0.016, 0.003, 0.046, 7)
    m.post(red, 0, 0.296, 0, 0.016, 0.016, 0.038, 7)
  })
  pencil.rotation.z = -0.47
  return (t, left, right, head) => {
    const stroke = Math.sin(7.94 * t) * 0.023
    const x = postcard ? 0.044 + 0.119 * Math.sin(t * 2.04) : 0.08 + 0.048 * Math.sin(2.9 * t) + stroke
    pencil.position.set(x, 0.634, 0.343 + 0.029 * Math.cos(2.8 * t) + stroke * 0.52)
    pencil.rotation.x = -0.137 + 0.105 * Math.sin(t * 3.91)
    right.set(x + 0.047, 0.703, pencil.position.z - 0.015)
    left.set(-0.203, 0.681, 0.302)
    head.rotation.set(0.224 + 0.032 * Math.sin(3 * t), 0.127 * Math.sin(t * 1.7), -0.087)
  }
}

function holdCard(group, part, pose) {
  const clip = pose === 'pinCard'
  const pull = pose === 'pullCard'
  // Only the paper back is seen here. A posted impression belongs to the
  // board and is managed separately from the animated hands.
  const card =
    !clip &&
    part(group, 0, 0.68, 0.35, (m) => {
      m.box(linen, 0, 0, 0, 0.369, 0.231, 0.017)
      m.box(walnut, 0, -0.112, 0, 0.369, 0.008, 0.018)
    })
  return (t, left, right, head) => {
    if (clip || pull) {
      const press = T.MathUtils.smoothstep(t, 0.1, 0.73)
      const grip = pull ? 1 - press : press * (1 - T.MathUtils.smoothstep(t, 1.53, 2.33))
      left.set(-0.17 - 0.023 * grip, 0.629 + grip * 0.371, 0.313 + grip * 0.083)
      right.set(0.144, 0.652 + 0.043 * grip, 0.321)
      head.rotation.set(0.078 - 0.178 * grip, -0.168 + 0.036 * Math.sin(t * 2.4), -0.076 * grip)
      if (pull) {
        card.position.set(-0.06 * grip, 0.68 + 0.199 * grip, 0.359 + 0.032 * grip)
        card.rotation.set(0.267, 0.179 * grip, 0.162 * grip)
      }
      return
    }
    const tilt = 0.194 * Math.sin(t * 2.13)
    card.position.y = 0.706 + 0.027 * Math.sin(t * 2.71)
    card.rotation.set(0.379, tilt, tilt * 0.57)
    left.set(-0.166, card.position.y - 0.043 - tilt * 0.1, 0.319 + tilt * 0.15)
    right.set(0.162, card.position.y - 0.043 + tilt * 0.1, 0.319 - tilt * 0.15)
    head.rotation.set(0.143 + 0.038 * Math.sin(t * 2.8), tilt * 0.54, -0.044)
  }
}

function reading(group, part) {
  const cover = part(group, 0, 0.665, 0.343, (m) => {
    for (const s of [-1, 1]) {
      m.box(teal, s * 0.124, 0, 0, 0.259, 0.039, 0.307, 0, 0, s * 0.18)
      m.box(linen, s * 0.118, 0.03, 0, 0.229, 0.044, 0.281, 0, 0, s * 0.18)
      for (let i = 0; i < 4; i++)
        m.box(0x82644b, s * 0.12, 0.054, 0.082 - i * 0.047, 0.168 - 0.014 * i, 0.005, 0.011, 0, 0, s * 0.18)
    }
    m.box(red, 0, 0.045, 0.097, 0.018, 0.015, 0.151)
  })
  const page = part(cover, 0, 0.043, 0, (m) => {
    m.box(0xfff6e3, 0.113, 0, 0, 0.224, 0.009, 0.264)
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++)
        m.box(0xa69e88, 0.115, side * 0.005, 0.073 - i * 0.045, 0.161 - i * 0.01, 0.004, 0.011)
  })
  return (t, left, right, head) => {
    const flip = T.MathUtils.smoothstep((t + 1.2) % 3.7, 1.45, 2.34)
    page.rotation.z = 0.188 + flip * (Math.PI - 0.376)
    cover.rotation.x = 0.476 + 0.057 * Math.sin(t * 1.73)
    cover.position.y = 0.677 + 0.014 * Math.sin(t * 2.13)
    left.set(-0.214, cover.position.y + 0.012, 0.301)
    const turning = Math.sin(Math.PI * flip)
    right.set(0.214 - 0.171 * turning, cover.position.y + 0.012 + 0.153 * turning, 0.301 + 0.069 * turning)
    head.rotation.set(0.171 + 0.053 * Math.cos(t * 2.9), 0.118 * Math.cos(page.rotation.z), 0.058)
  }
}

function carpentry(group, part, hammer) {
  part(group, 0, 0, 0, (m) => {
    bench(m)
    m.soft(0xf1bf79, 0, 0.63, 0.405, 0.853, 0.115, 0.279)
    m.box(walnut, 0, 0.626, 0.544, 0.727, 0.009, 0.005)
    for (let i = 0; i < 3; i++) {
      m.box(walnut, -0.15 + i * 0.08, 0.691, 0.429, 0.09, 0.004, 0.007, 0.1 * i)
      m.ring(0xffdb89, -0.304 + i * 0.105, 0.603, 0.678, 0.031, 0.008, 0, 0.55, 12)
    }
    if (hammer) {
      for (let i = 0; i < 3; i++) m.post(ink, -0.053 + i * 0.132, 0.696, 0.44, 0.021, 0.021, 0.024, 8)
    }
  })
  const tool = part(group, 0, 0, 0, (m) => {
    if (hammer) {
      m.rod(walnut, [0, -0.065, 0], [0, 0.196, 0], 0.026)
      m.soft(ink, 0, 0.181, 0, 0.092, 0.105, 0.216)
      m.box(0x9eabb0, 0, 0.181, 0.109, 0.091, 0.089, 0.021)
    } else {
      m.soft(ink, 0, 0.033, 0, 0.218, 0.067, 0.123)
      m.soft(red, -0.04, 0.083, 0, 0.081, 0.066, 0.081)
      m.orb(walnut, 0.067, 0.086, 0, 0.045)
      m.box(0xa4bac1, 0.014, 0.083, 0, 0.022, 0.105, 0.07, 0, 0, 0.32)
    }
  })
  return (t, left, right, head) => {
    if (hammer) {
      const lift = (1 + Math.cos(t * 4.6)) * 0.5
      tool.position.set(0.207, 0.813 + lift * 0.148, 0.279)
      tool.rotation.x = 1.541 - 1.35 * lift
      right.copy(tool.position)
      left.set(-0.215, 0.746, 0.352)
      head.rotation.x = 0.154 - lift * 0.133
      head.rotation.y = 0.259
    } else {
      const travel = Math.sin(t * 3.89)
      const height = 0.688 + 0.017 * Math.max(0, -Math.cos(t * 3.89))
      tool.position.set(0.118 + 0.134 * travel, height, 0.362)
      right.set(tool.position.x + 0.026, height + 0.111, 0.361)
      left.set(-0.257, 0.745, 0.354)
      head.rotation.set(0.173, 0.26 * travel + 0.12, 0.048 * travel)
    }
  }
}

function eating(group, part) {
  const bowl = part(group, -0.067, 0.637, 0.33, (m) => {
    m.post(teal, 0, 0, 0, 0.147, 0.073, 0.119, 16)
    m.post(linen, 0, 0.052, 0, 0.146, 0.145, 0.021, 16)
    m.post(0xf7d093, 0, 0.064, 0, 0.126, 0.11, 0.016, 16)
    m.ring(red, 0, 0.062, 0, 0.141, 0.012, Math.PI / 2)
  })
  const spoon = part(group, 0, 0, 0, (m) => {
    m.rod(walnut, [0.037, 0.018, 0], [-0.126, -0.033, 0.015], 0.013)
    m.orb(0xc5d3cf, -0.125, -0.024, 0.014, 0.051, 0.016, 0.038)
  })
  return (t, left, right, head) => {
    const lift = T.MathUtils.smoothstep(Math.sin(t * 2.7), -0.42, 0.72)
    bowl.position.y = 0.637 + lift * 0.016
    left.set(-0.182, 0.629, 0.313)
    right.set(0.113 + 0.021 * lift, 0.756 + 0.221 * lift, 0.346 + 0.017 * lift)
    spoon.position.copy(right)
    head.rotation.x = 0.138 - lift * 0.114
    head.rotation.y = 0.074 * lift
  }
}

function horticulture(group, part, knead) {
  part(group, 0, 0, 0, (m) => {
    bench(m)
    if (knead) {
      m.soft(linen, 0, 0.593, 0.476, 0.81, 0.03, 0.386)
      m.rod(walnut, [-0.337, 0.611, 0.716], [0.337, 0.611, 0.716], 0.019)
      m.rod(wood, [-0.243, 0.611, 0.716], [0.243, 0.611, 0.716], 0.044)
    } else {
      m.post(0xb35837, 0, 0.692, 0.392, 0.158, 0.112, 0.237, 12)
      m.post(walnut, 0, 0.812, 0.392, 0.143, 0.142, 0.015, 12)
      m.ring(0xdd884b, 0, 0.783, 0.392, 0.146, 0.023, Math.PI / 2)
      for (let i = 0; i < 5; i++) m.orb(0xdcb365, 0.248 + 0.047 * i, 0.583, 0.528 + (i % 2) * 0.054, 0.017)
    }
  })
  const subject = part(group, 0, 0.651, 0.383, (m) => {
    if (knead) m.orb(0xfed998, 0, 0, 0, 0.234, 0.089, 0.123)
    else {
      m.rod(0x417b55, [0, 0, 0], [0, 0.227, 0], 0.013)
      for (let i = 0; i < 3; i++)
        m.bud(
          i === 1 ? 0x438456 : 0x83bf4f,
          i === 1 ? 0.066 : -0.066,
          0.087 + i * 0.062,
          0,
          0.114,
          0.059,
          0.053,
          0,
          0,
          i === 1 ? 0.52 : -0.42,
        )
    }
  })
  return (t, left, right, head) => {
    const c = Math.sin(t * 3.72)
    head.rotation.x = 0.189
    if (knead) {
      const press = (1 + c) / 2
      subject.scale.set(1 + 0.17 * press, 1 - 0.4 * press, 1 + 0.084 * press)
      subject.position.y = 0.682 - 0.029 * press
      left.set(-0.104, 0.815 - 0.083 * press, 0.324 + 0.05 * press)
      right.set(0.106, 0.811 - 0.083 * press, 0.324 + 0.05 * press)
    } else {
      subject.position.y = 0.808 + 0.04 * c
      subject.rotation.z = 0.092 * c
      left.set(-0.158, 0.803, 0.33)
      right.set(0.131, 0.889 + 0.069 * c, 0.318)
    }
  }
}

function optics(group, part, telescope) {
  const item = part(group, 0, 0, 0, (m) => {
    if (telescope) {
      m.post(brass, 0, 0, 0.127, 0.073, 0.048, 0.31, 14, 0, Math.PI / 2)
      m.post(ink, 0, 0, 0.302, 0.089, 0.089, 0.064, 14, 0, Math.PI / 2)
      m.post(0x619faa, 0, 0, 0.332, 0.062, 0.062, 0.008, 14, 0, Math.PI / 2)
    } else {
      m.soft(ink, 0, 0, 0.005, 0.387, 0.211, 0.144)
      m.box(0xadb4ae, 0, 0.071, 0.005, 0.396, 0.05, 0.15)
      m.box(ink, 0, 0.116, 0.005, 0.104, 0.052, 0.107)
      m.post(walnut, 0, 0, 0.105, 0.103, 0.096, 0.132, 16, 0, Math.PI / 2)
      m.post(0x375c70, 0, 0, 0.175, 0.073, 0.084, 0.019, 16, 0, Math.PI / 2)
      m.ring(brass, 0, 0, 0.184, 0.092, 0.011)
      m.orb(0xc3eaf1, -0.032, 0.035, 0.19, 0.021)
    }
  })
  return (t, left, right, head) => {
    const lift = T.MathUtils.smoothstep(Math.sin(t * 1.45), -0.31, 0.4)
    item.position.set(0, 0.733 + lift * 0.338, 0.334 + lift * 0.064)
    item.rotation.x = -0.17 * lift
    head.rotation.x = 0.041 - 0.139 * lift
    left.set(-0.168, item.position.y - 0.059, 0.33)
    right.set(0.16, item.position.y - 0.016, 0.324)
  }
}

function laptop(group, part) {
  part(group, 0, 0, 0, (m) => {
    bench(m)
    m.soft(ink, 0, 0.594, 0.497, 0.584, 0.036, 0.37)
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 3; j++)
        m.box(0x93afaf, (i - 3.5) * 0.059, 0.617, 0.37 + j * 0.059, 0.047, 0.012, 0.046)
    m.soft(0x46747b, 0, 0.794, 0.667, 0.582, 0.378, 0.04, 0, 0.227)
    m.box(ink, 0, 0.792, 0.64, 0.528, 0.333, 0.023, 0, 0.227)
    m.ring(linen, 0, 0.79, 0.694, 0.054, 0.009, 0.227)
  })
  return (t, left, right, head) => {
    left.set(-0.123, 0.68 + 0.025 * Math.sin(t * 12.3), 0.351)
    right.set(0.124, 0.68 + 0.025 * Math.sin(t * 13.6 + 1), 0.354)
    head.rotation.x = 0.13 + 0.035 * Math.sin(3.9 * t)
  }
}

// Small objects are turned in the hands. With wood shavings the player
// actually brings them to their nose, as described by the recorded action.
function inspect(group, part, pose) {
  const item = part(group, 0, 0.693, 0.358, (m) => {
    if (pose === 'cards') {
      for (let i = -1; i <= 1; i++) {
        m.soft(i === 1 ? linen : 0xdecfac, 0.053 * i, 0, 0.03 * i, 0.232, 0.25, 0.024, 0, 0.18, -i * 0.23)
      }
    } else if (pose === 'seeds') {
      m.soft(linen, -0.092, 0, 0, 0.193, 0.235, 0.06, 0, 0.16, 0.11)
      m.box(0xb6894f, -0.092, 0.076, 0.035, 0.166, 0.052, 0.017, 0, 0.17, 0.11)
      m.rod(0x478347, [-0.09, -0.072, 0.033], [-0.09, 0.026, 0.04], 0.009)
      for (const s of [-1, 1])
        m.bud(0x6ab345, -0.09 + s * 0.029, -0.021, 0.039, 0.041, 0.021, 0.013, 0, 0, s * 0.46)
      for (let i = 0; i < 4; i++) m.orb(0xcc8834, 0.048 + i * 0.024, -0.039, 0.011 + 0.031 * (i % 2), 0.019)
    } else if (pose === 'carving') {
      m.orb(wood, 0, 0, 0, 0.137, 0.069, 0.078)
      m.orb(wood, -0.089, 0.054, 0, 0.062)
      m.orb(walnut, -0.104, 0.066, 0.057, 0.011)
      m.orb(walnut, -0.156, 0.048, 0, 0.039, 0.016, 0.023)
      m.soft(wood, 0.132, 0.023, 0, 0.117, 0.027, 0.057, 0, 0, 0.24)
      m.orb(0xfaca80, 0.025, 0, 0.058, 0.091, 0.037, 0.03)
    } else {
      for (let i = -2; i <= 2; i++) {
        m.ring(
          i % 2 ? wood : 0xf7d885,
          i * 0.038,
          0.029 * Math.cos(i * 2),
          0,
          0.046,
          0.015,
          0.24 * i,
          0.47 * i,
          10,
        )
      }
    }
  })
  return (t, left, right, head) => {
    const lift = pose === 'shavings' ? T.MathUtils.smoothstep(Math.sin(t * 1.73), -0.54, 0.52) : 0
    const turn = 0.14 * Math.sin(t * 2.71)
    item.rotation.set(0.11 + 0.073 * Math.sin(t * 2), turn * 2, turn)
    item.position.y = 0.703 + 0.263 * lift + 0.019 * Math.sin(t * 1.8)
    left.set(-0.133, item.position.y - 0.062 - 0.13 * turn, 0.313 + 0.23 * turn)
    right.set(0.111, item.position.y - 0.062 + 0.13 * turn, 0.313 - 0.23 * turn)
    head.rotation.set(0.133 - 0.094 * lift, 0.129 * Math.sin(t * 1.53), 0.044)
  }
}

export function actionRig(pose, root, part) {
  const props = new T.Group()
  root.add(props)
  const make = {
    write: () => writing(props, part, false),
    paint: () => writing(props, part, true),
    drawCard: () => writing(props, part, true, true),
    plane: () => carpentry(props, part, false),
    hammer: () => carpentry(props, part, true),
    read: () => reading(props, part),
    eat: () => eating(props, part),
    plant: () => horticulture(props, part, false),
    knead: () => horticulture(props, part, true),
    camera: () => optics(props, part, false),
    telescope: () => optics(props, part, true),
    type: () => laptop(props, part),
  }
  let perform = make[pose]?.()
  if (['pinCard', 'pullCard', 'viewCard'].includes(pose)) perform = holdCard(props, part, pose)
  if (['seeds', 'cards', 'carving', 'shavings'].includes(pose)) perform = inspect(props, part, pose)
  if (pose === 'timber') {
    const piece = part(props, 0, 0.638, 0.331, (m) => {
      m.soft(wood, 0, 0, 0, 0.63, 0.134, 0.126)
      m.box(walnut, -0.03, 0, 0.064, 0.43, 0.011, 0.004)
    })
    perform = (t, left, right, head) => {
      piece.rotation.z = 0.084 * Math.sin(t * 2.9)
      left.set(-0.216, 0.633 - 0.216 * piece.rotation.z, 0.301)
      right.set(0.216, 0.633 + 0.216 * piece.rotation.z, 0.301)
      head.rotation.x = 0.106
    }
  }
  if (pose === 'listen') {
    part(props, 0, 1.137, 0, (m) => {
      for (const s of [-1, 1]) {
        m.orb(ink, s * 0.393, 0, 0.034, 0.095, 0.142, 0.126)
        m.orb(teal, s * 0.451, 0, 0.034, 0.054, 0.128, 0.118)
      }
      for (let i = 0; i < 10; i++) {
        const at = (j) => [0.404 * Math.cos((j * Math.PI) / 10), 0.474 * Math.sin((j * Math.PI) / 10), 0.028]
        m.rod(ink, at(i), at(i + 1), 0.023)
      }
    })
    perform = (t, left, right, head) => {
      head.rotation.set(-0.109, 0.052 * Math.sin(t * 2.3), 0.067 * Math.sin(t * 3.7))
      right.set(0.413, 1.014, 0.122)
    }
  }
  return (t, running, left, right, head, mouth) => {
    props.visible = !running
    if (running) return
    perform?.(t, left, right, head)
    if (pose === 'wave') {
      right.set(0.502 + 0.074 * Math.sin(t * 6.55), 0.979 + 0.029 * Math.cos(t * 6.55), 0.121)
      head.rotation.z = 0.087 * Math.sin(t * 3)
    }
    if (pose === 'stretch') {
      const up = 0.52 + 0.72 * Math.sin(t * 1.6)
      const reach = 0.19 + 0.412 * Math.cos(up)
      left.set(-reach, 0.739 + 0.412 * Math.sin(up), 0.082)
      right.set(reach, left.y, 0.082)
      head.rotation.x = -0.179 - 0.172 * up
    }
    if (pose === 'hear') {
      right.set(0.414, 1.023, 0.077)
      head.rotation.set(-0.21, 0.179 * Math.sin(t * 1.5), -0.127)
    }
    if (pose === 'talk' || pose === 'reply') {
      const speaking = pose === 'talk' ? Math.sin(t * 2) > 0 : Math.sin(t * 2) <= 0
      head.rotation.x = -0.129 + Math.sin(t * 5.5) * (speaking ? 0.052 : 0.113)
      if (speaking) {
        right.set(0.286 + 0.067 * Math.sin(t * 4.82), 0.661 + 0.088 * Math.sin(t * 6.02), 0.298)
        mouth.scale.y = 1.55 + 0.52 * Math.sin(t * 13)
      } else left.set(-0.209, 0.513, 0.225)
    }
    if (pose === 'think' || pose === 'wait') {
      head.rotation.set(-0.159, 0.35 * Math.sin(t * 1.3), -0.082)
      if (pose === 'think') right.set(0.116, 0.938, 0.328)
    }
  }
}

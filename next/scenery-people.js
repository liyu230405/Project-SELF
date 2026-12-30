import * as T from 'three'
import { Model } from './scenery-kit.js'

const ink = 0x392c37,
  ivory = 0xfff6d8,
  denim = 0x375275
const color = (value, fallback) =>
  typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value) ? value : fallback
function shadow() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const c = canvas.getContext('2d')
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(67,37,26,.63)')
  g.addColorStop(0.6, 'rgba(75,49,37,.31)')
  g.addColorStop(1, 'rgba(89,57,36,0)')
  c.fillStyle = g
  c.fillRect(0, 0, 64, 64)
  const mesh = new T.Mesh(
    new T.PlaneGeometry(1.08, 0.83),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false }),
  )
  mesh.position.y = 0.029
  mesh.rotation.x = -Math.PI / 2
  return mesh
}

function face(m, skin, hair, style) {
  m.orb(skin, 0, 0, 0.026, 0.34, 0.331, 0.335)
  for (const side of [-1, 1]) {
    m.orb(skin, side * 0.325, -0.042, 0, 0.066, 0.085, 0.057)
    m.orb(0xe58a72, side * 0.187, -0.081, 0.301, 0.052, 0.024, 0.019, side * 0.4)
    m.orb(hair, side * 0.139, 0.088, 0.331, 0.048, 0.012, 0.009, side * 0.4, 0, -side * 0.09)
  }
  m.rod(ink, [-0.043, -0.096, 0.346], [0, -0.108, 0.339], 0.009)
  m.rod(ink, [0.043, -0.096, 0.346], [0, -0.108, 0.339], 0.009)
  m.orb(hair, 0, 0.106, -0.069, 0.385, 0.349, 0.369)
  m.orb(hair, 0, 0.216, 0.061, 0.37, 0.243, 0.314)
  for (let i = -2; i <= 2; i++) {
    const side = i * 0.128
    const height = style === 1 ? 0.137 : style === 2 ? 0.096 : 0.098 + 0.027 * Math.cos(i + style)
    m.orb(
      hair,
      side,
      0.234 - 0.027 * Math.abs(i),
      0.31 - 0.03 * i * i,
      0.129,
      height,
      0.089,
      i * 0.26,
      0,
      0.28 * (style % 2 ? 1 : -1),
    )
  }
  for (const s of [-1, 1]) {
    m.orb(hair, s * 0.322, 0.091, 0.095, 0.061, 0.13, 0.13)
    if (style === 2 || style === 3) m.orb(hair, s * 0.308, -0.042, -0.04, 0.084, 0.263, 0.215)
    if (style === 1) {
      m.orb(hair, s * 0.315, 0.191, 0.033, 0.131, 0.143, 0.143)
      m.orb(hair, s * 0.23, 0.335, -0.045, 0.146, 0.136, 0.142)
    }
    if (style === 5) m.orb(hair, s * 0.298, 0.159, 0.125, 0.127, 0.113, 0.134)
  }
  if (style === 2) m.orb(hair, 0, -0.126, -0.179, 0.332, 0.212, 0.18)
  if (style === 3) m.orb(hair, 0, -0.224, -0.223, 0.359, 0.448, 0.192)
  if (style === 4) m.orb(hair, 0.052, 0.418, -0.125, 0.184, 0.174, 0.184)
  if (style === 5) m.orb(hair, -0.094, 0.253, 0.282, 0.198, 0.133, 0.112, 0, 0, 0.29)
}

function prop(m, place) {
  if (place === '图书馆' || place === '电台') {
    for (const s of [-1, 1]) {
      m.box(0x8a4137, s * 0.105, 0, 0, 0.22, 0.04, 0.237, -s * 0.19, 0.6, s * 0.25)
      m.box(ivory, s * 0.105, 0.025, 0, 0.18, 0.021, 0.224, -s * 0.19, 0.6, s * 0.25)
    }
  } else if (place === '面包店') {
    m.orb(0xf4a74d, 0, 0.02, 0, 0.26, 0.11, 0.104)
    for (let i = -1; i <= 1; i++) m.box(ivory, i * 0.089, 0.108, 0, 0.041, 0.015, 0.116, 0.33)
  } else if (place === '菜园') {
    m.post(0x509f83, 0, 0, 0, 0.126, 0.15, 0.22)
    m.ring(0x449578, 0.106, 0.015, 0, 0.121, 0.024)
    m.rod(0x509f83, [-0.08, -0.085, 0], [-0.32, 0.094, 0], 0.033)
    m.post(0xffad40, -0.32, 0.094, 0, 0.076, 0.024, 0.078, 8, 0, 0, 0.9)
  } else if (place === '工坊') {
    m.rod(0x975c3b, [0, -0.1, 0], [0.119, 0.223, 0], 0.032)
    m.soft(0x486274, 0.117, 0.225, 0, 0.247, 0.088, 0.093, 0, 0, -0.35)
  } else if (place === '灯塔' || place === '潮汐站') {
    for (const s of [-1, 1]) {
      m.post(0x304c57, s * 0.092, 0, 0, 0.084, 0.064, 0.216, 12, 0, Math.PI / 2)
      m.ring(0xffac3d, s * 0.092, 0, 0.107, 0.081, 0.013)
    }
  } else {
    m.post(0xffe9ba, 0, 0.015, 0, 0.104, 0.079, 0.172)
    m.ring(0xffe9ba, 0.105, 0.016, 0, 0.049, 0.013)
    m.post(0x633c2b, 0, 0.102, 0, 0.092, 0.092, 0.01)
  }
}

export function makePerson(material, look = {}, place, player = false, activity = '') {
  const asleep = /睡觉|小睡|打盹/.test(activity)
  const greeting = /见面|打招呼|靠岸|渡海/.test(activity)
  const task = /吃早|吃午|吃晚|吃饭/.test(activity)
    ? '面包店'
    : /日历|笔记|读书|草稿|写信|翻书/.test(activity)
      ? '图书馆'
      : place
  const skin = color(look.skin, 0xf4b48a),
    hair = color(look.hair, 0x492f2a)
  const coat = color(look.coat, 0x248b89)
  const root = new T.Group(),
    body = new T.Group()
  root.add(body, shadow())
  function part(parent, x, y, z, draw) {
    const m = new Model()
    draw(m)
    const mesh = m.mesh(material)
    mesh.castShadow = false
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const head = part(body, 0, 1.116, 0, (m) => face(m, skin, hair, Number(look.style) || 0))
  const eyes = part(head, 0, 0, 0, (m) => {
    for (const s of [-1, 1]) {
      m.orb(ink, s * 0.124, 0.002, 0.337, 0.029, 0.051, 0.027, s * 0.3)
      m.orb(0xffffff, s * 0.124 - 0.006, 0.017, 0.361, 0.009)
    }
  })
  part(body, 0, 0, 0, (m) => {
    m.orb(denim, 0, 0.381, 0, 0.19, 0.141, 0.152)
    m.post(coat, 0, 0.602, 0, 0.164, 0.214, 0.392, 16)
    m.orb(coat, 0, 0.732, 0, 0.218, 0.138, 0.167)
    m.post(skin, 0, 0.846, 0, 0.103, 0.096, 0.17)
    m.ring(ivory, 0, 0.796, 0, 0.149, 0.038, Math.PI / 2)
    m.box(ivory, 0, 0.628, 0.192, 0.027, 0.281, 0.026, 0, -0.12)
    for (const y of [0.526, 0.624, 0.722]) m.orb(0xffbc49, 0.036, y, 0.2, 0.017)
    m.soft(0x8a5039, 0, 0.613, -0.191, 0.285, 0.33, 0.142)
    m.soft(0xd7924e, 0, 0.664, -0.259, 0.29, 0.149, 0.042)
    m.soft(0xffda81, 0, 0.61, -0.285, 0.053, 0.065, 0.026)
  })
  const arms = [],
    legs = []
  for (const s of [-1, 1]) {
    arms.push(
      part(body, s * 0.194, 0.733, 0, (m) => {
        m.post(coat, 0, -0.117, 0, 0.083, 0.076, 0.24, 9)
        m.orb(coat, 0, 0, 0, 0.082)
        m.post(ivory, 0, -0.238, 0, 0.078, 0.076, 0.046)
        m.orb(skin, 0, -0.3, 0.016, 0.078, 0.09, 0.074)
      }),
    )
    legs.push(
      part(body, s * 0.096, 0.401, 0, (m) => {
        m.post(denim, 0, -0.155, 0, 0.085, 0.073, 0.302, 9)
        m.orb(0x7d4534, 0, -0.316, 0.039, 0.094, 0.085, 0.142)
        m.orb(ivory, 0, -0.366, 0.038, 0.094, 0.034, 0.139)
      }),
    )
  }
  const item = player || asleep || greeting ? null : part(body, 0, 0.606, 0.348, (m) => prop(m, task))
  let stride = 0,
    blend = 0
  function animate(t, dt, moving) {
    blend += (Number(moving) - blend) * (1 - Math.exp(-dt * 18))
    if (moving) stride += dt * 11.1
    const idle = Math.sin(t * 2.7)
    const wave = Math.cos(stride) * blend
    const hold = item ? 1 - blend : 0
    body.position.y = Math.abs(wave) * 0.047 + idle * 0.012
    body.rotation.z = wave * 0.033
    head.rotation.x = -0.245 + 0.042 * idle + 0.079 * blend + hold * 0.125
    head.rotation.y = 0.151 * Math.sin(t * 1.15) * (1 - blend)
    if (asleep && !moving) {
      head.rotation.x = 0.191 + idle * 0.032
      head.rotation.z = -0.184
    }
    eyes.scale.y = asleep || Math.abs(t % 4.17) < 0.138 ? 0.081 : 1
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1
      legs[i].rotation.x = s * wave * 0.62
      arms[i].rotation.x = -s * wave * 0.64 - 0.112 - 0.058 * idle - hold * (1.04 + 0.177 * idle)
      arms[i].rotation.z = s * (0.13 - 0.155 * hold)
      if (greeting && i === 1 && !moving) arms[i].rotation.z = 2.06 + 0.31 * Math.sin(t * 5.1)
    }
    if (item) {
      item.visible = blend < 0.3
      item.position.y = 0.621 + idle * 0.065
      item.rotation.x = 0.18 * idle
      if (task === '菜园') item.rotation.z = 0.26 + 0.235 * idle
      if (task === '工坊') item.rotation.x += 0.42 * Math.sin(t * 4.6)
    }
  }
  return { root, animate }
}

export function removePerson(root) {
  root.traverse((m) => {
    if (m.geometry) m.geometry.dispose()
    if (m.material?.map) {
      m.material.map.dispose()
      m.material.dispose()
    }
  })
  root.removeFromParent()
}

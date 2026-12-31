import * as T from 'three'
import { Model } from './scenery-kit.js'
import { actionRig } from './scenery-actions.js'
import { tendWindow } from './scenery-sill.js'
import { fairRig } from './scenery-fair.js'
import { seatedBreak } from './scenery-break.js'
import { seatedMeal } from './scenery-bread.js'
import { atBench } from './scenery-shelf.js'
import { meetingRig } from './scenery-meet.js'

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

function face(m, skin, hair, style, closeUp) {
  m.orb(skin, 0, 0, 0.026, 0.34, 0.331, 0.335)
  for (const side of [-1, 1]) {
    // At this angle a sliver of ear would poke through the long hair.
    if (!closeUp || (style !== 2 && style !== 3)) m.orb(skin, side * 0.325, -0.042, 0, 0.066, 0.085, 0.057)
    m.orb(0xe58a72, side * 0.187, -0.081, 0.301, 0.052, 0.024, 0.019, side * 0.4)
    m.orb(hair, side * 0.139, 0.088, 0.331, 0.048, 0.012, 0.009, side * 0.4, 0, -side * 0.09)
  }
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

// Solve each elbow from its shoulder, wrist, and the preferred bend plane.
// This keeps tools attached to a hand through the full motion.
function arm(body, part, side, coat, skin) {
  const length = 0.213
  const upper = part(body, side * 0.198, 0.739, 0, (m) => {
    m.orb(coat, 0, 0, 0, 0.083)
    m.post(coat, 0, -length / 2, 0, 0.084, 0.074, length, 9)
  })
  const lower = part(body, 0, 0, 0, (m) => {
    m.orb(coat, 0, 0, 0, 0.075)
    m.post(coat, 0, -0.071, 0, 0.075, 0.069, 0.143, 9)
    m.post(ivory, 0, -0.143, 0, 0.074, 0.072, 0.041)
    m.orb(skin, 0, -length, 0, 0.074, 0.078, 0.07)
  })
  const shoulder = upper.position,
    axis = new T.Vector3(),
    bend = new T.Vector3()
  const down = new T.Vector3(0, -1, 0),
    delta = new T.Vector3()
  function orient(link, point) {
    delta.subVectors(point, link.position)
    link.scale.y = delta.length() / length
    link.quaternion.setFromUnitVectors(down, delta.normalize())
  }
  return (target) => {
    axis.subVectors(target, shoulder)
    const d = axis.length()
    axis.normalize()
    bend.set(side * 0.81, -1, -0.32)
    bend.addScaledVector(axis, -bend.dot(axis)).normalize()
    const offset = Math.sqrt(Math.max(0, length * length - d * d * 0.25))
    lower.position.copy(shoulder).lerp(target, 0.5).addScaledVector(bend, offset)
    orient(upper, lower.position)
    orient(lower, target)
  }
}

// A small inset over the front window of the cottage. Keep the camera
// outdoors, with the same face and coat as the person in the street.
function morningWindow(root, body, head, eyes, skin, coat, part) {
  body.scale.setScalar(0.597)
  body.position.z = 0.111
  head.position.y = 0.033
  part(body, 0, -0.458, 0, (m) => {
    m.orb(coat, 0, 0, 0, 0.287, 0.279, 0.205)
    m.ring(ivory, 0, 0.164, 0.021, 0.154, 0.034, Math.PI / 2)
    for (const y of [-0.05, 0.039]) m.orb(0xffbf56, 0.024, y, 0.204, 0.018)
  })
  part(root, 0, 0, 0, (m) => {
    m.box(0x473333, 0, 0, 0, 0.74, 0.858, 0.041)
    m.box(0x64473e, 0, 0, 0.024, 0.65, 0.767, 0.014)
    m.box(0x64473e, 0, -0.307, 0.143, 0.63, 0.169, 0.026)
    for (const side of [-1, 1]) {
      m.box(0x975430, side * 0.34, 0, 0.177, 0.069, 0.81, 0.293)
      m.box(ivory, side * 0.343, 0, 0.33, 0.074, 0.806, 0.054)
      m.box(ivory, 0, side * 0.405, 0.18, 0.832, 0.069, 0.389)
    }
    m.box(0xb97044, 0, -0.37, 0.279, 0.848, 0.039, 0.233)
    m.rod(0x734438, [-0.395, 0.354, 0.344], [0.395, 0.354, 0.344], 0.019)
    for (const s of [-1, 1]) m.orb(0xefb954, s * 0.392, 0.354, 0.344, 0.036)
  })
  const drapes = [-1, 1].map((side) => {
    const curtain = part(root, side * 0.321, 0, 0.342, (m) => {
      for (let i = 0; i < 6; i++) {
        const x = -side * (i + 0.5) * 0.054
        m.soft(i % 2 ? 0xdf733d : 0xf99b47, x, 0.012, 0, 0.057, 0.68, 0.038)
        m.box(ivory, x, -0.269, 0.019, 0.056, 0.032, 0.011)
      }
    })
    const hand = part(root, 0, 0, 0.357, (m) => m.orb(skin, 0, 0, 0, 0.05, 0.049, 0.052))
    const sleeve = part(root, side * 0.113, -0.235, 0.129, (m) => {
      m.orb(coat, 0, 0, 0, 0.063)
      m.post(coat, 0, 0.09, 0, 0.048, 0.062, 0.181)
      m.post(ivory, 0, 0.173, 0, 0.051, 0.052, 0.025)
    })
    return { side, curtain, hand, sleeve }
  })
  const up = new T.Vector3(0, 1, 0),
    arm = new T.Vector3()
  function animate(t) {
    const pull = T.MathUtils.smoothstep(t, 0.08, 1.64)
    const lower = T.MathUtils.smoothstep(t, 1.6, 2.51)
    eyes.scale.y = t < 0.58 || (t + 0.96) % 4.73 < 0.11 ? 0.09 : 1
    head.rotation.set(-0.11 - 0.16 * pull, 0.17 * Math.sin(t * 1.43), 0.07 * Math.cos(t * 2.1))
    body.position.y = -0.081 * (1 - pull) + 0.008 * Math.sin(t * 3)
    for (const { side, curtain, hand, sleeve } of drapes) {
      curtain.scale.x = 1 - 0.812 * pull
      hand.position.x = side * (0.052 + 0.224 * pull - 0.148 * lower)
      hand.position.y = -0.112 + 0.076 * Math.sin(pull * Math.PI) - 0.211 * lower
      hand.position.z = 0.38 - 0.088 * lower
      sleeve.position.y = -0.232 + body.position.y
      arm.subVectors(hand.position, sleeve.position)
      sleeve.scale.y = arm.length() / 0.207
      sleeve.quaternion.setFromUnitVectors(up, arm.normalize())
    }
  }
  return { root, animate }
}

export function makePerson(material, look = {}, pose = 'idle', shot) {
  const meeting = shot?.action === 'meet' && (pose === 'meet' || pose === 'myMeet' || pose === 'receive')
  const meal = pose === 'bread' && shot?.action === 'bread' && !!shot.bread
  const seated = pose === 'break' || meal
  const skin = color(look.skin, 0xf4b48a),
    hair = color(look.hair, 0x492f2a)
  const coat = color(look.coat, 0x248b89)
  const root = new T.Group(),
    body = new T.Group()
  function part(parent, x, y, z, draw) {
    const m = new Model()
    draw(m)
    // Close-ups at the window or worktable catch warm lamplight after
    // dark. The street and other performers keep their ambient light.
    if (pose === 'sill' || pose === 'fair' || seated || meeting)
      for (const p of m.parts) {
        if (p.color === skin) p.glow = meal ? 0.036 : seated || meeting ? 0.326 : 0.19
        else if (p.color === coat) p.glow = meal ? 0.034 : seated ? 0.185 : 0.107
      }
    const mesh = m.mesh(material)
    mesh.castShadow = false
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  if (pose === 'bench' && shot?.action === 'bench' && shot.bench) {
    return atBench(shot.bench, { root, part, coat, skin })
  }
  root.add(body)
  const head = part(body, 0, 1.116, 0, (m) => face(m, skin, hair, Number(look.style) || 0, meeting || meal))
  const eyes = part(head, 0, 0, 0, (m) => {
    for (const s of [-1, 1]) {
      m.orb(ink, s * 0.124, 0.002, 0.337, 0.029, 0.051, 0.027, s * 0.3)
      m.orb(0xffffff, s * 0.124 - 0.006, 0.017, 0.361, 0.009)
    }
  })
  const mouth = part(head, 0, -0.098, 0.34, (m) => {
    m.rod(ink, [-0.043, 0.006, 0.006], [0, -0.007, 0], 0.009)
    m.rod(ink, [0.043, 0.006, 0.006], [0, -0.007, 0], 0.009)
  })
  if (meal || (pose === 'break' && shot?.breakPose)) {
    const arms = [-1, 1].map((side) => arm(body, part, side, coat, skin))
    const rig = { root, body, head, eyes, mouth, skin, coat, part, arms }
    return meal ? seatedMeal(shot, rig) : seatedBreak(shot.breakPose, rig)
  }
  if (pose === 'wake') return morningWindow(root, body, head, eyes, skin, coat, part)
  if (pose === 'sill' && shot?.sill) {
    const arms = [-1, 1].map((side) => arm(body, part, side, coat, skin))
    return tendWindow(shot, root, body, head, eyes, coat, skin, part, arms)
  }
  if (typeof document !== 'undefined') root.add(shadow())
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
  const arms = [-1, 1].map((side) => arm(body, part, side, coat, skin))
  const legs = []
  for (const s of [-1, 1]) {
    legs.push(
      part(body, s * 0.096, 0.401, 0, (m) => {
        m.post(denim, 0, -0.155, 0, 0.085, 0.073, 0.302, 9)
        m.orb(0x7d4534, 0, -0.316, 0.039, 0.094, 0.085, 0.142)
        m.orb(ivory, 0, -0.366, 0.038, 0.094, 0.034, 0.139)
      }),
    )
  }
  if (meeting) return meetingRig(shot.meetingPose, pose !== 'meet', { root, body, part, head, eyes, mouth, arms, skin })
  const hands = [new T.Vector3(), new T.Vector3()]
  const perform =
    pose === 'fair' && shot?.fairPage ? fairRig(root, part, shot.fairPage) : actionRig(pose, root, part)
  let stride = 0,
    blend = 0
  function animate(t, dt, moving) {
    blend += (Number(moving) - blend) * (1 - Math.exp(-dt * 18))
    if (moving) stride += dt * (pose === 'walk' ? 7.35 : 11.1)
    const idle = Math.sin(t * 2.7),
      wave = Math.cos(stride) * blend
    body.position.y = Math.abs(wave) * 0.047 + idle * 0.009
    body.rotation.z = wave * 0.033
    head.rotation.set(-0.223 + 0.042 * idle + 0.079 * blend, 0.151 * Math.sin(t * 1.15) * (1 - blend), 0)
    eyes.scale.y = Math.abs((t + 1.37) % 4.17) < 0.138 ? 0.081 : 1
    mouth.scale.y = 1
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1
      legs[i].rotation.x = s * wave * (pose === 'walk' ? 0.42 : 0.62)
      hands[i].set(s * 0.25, 0.329 + 0.077 * Math.abs(wave), 0.051 + 0.024 * idle + s * wave * 0.212)
    }
    perform(t, blend > 0.12 || moving, hands[0], hands[1], head, mouth)
    for (let i = 0; i < 2; i++) arms[i](hands[i])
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

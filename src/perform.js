import { Batch, group, palette as P } from './shapes.js'
import { pointNear, pathTo } from './layout.js'
import { isSleeping } from './sim.js'
const { white, teal, wood, iron } = P
export function goalFor(p, scene) {
  const v = p.activity
  if (isSleeping(p)) return ['bed', 'sleep']
  if (/喝茶/.test(v)) return ['friends', 'sit']
  if (scene === 'museum') return ['journal', 'read']
  if (/面包|配方|麦粉|烤箱|烤/.test(v)) return [scene === 'cafe' ? 'coffee' : 'seat', 'eat']
  if (/闲聊|聊一会|散步/.test(v)) return [null, 'talk']
  if (/日记|图|地图|手记|读|书|来信/.test(v))
    return [scene === 'library' ? 'shelf' : scene === 'museum' ? 'journal' : 'desk', 'read']
  if (/修理|船|打磨|刨|齿轮|钟|焊/.test(v)) return [scene === 'workshop' ? 'box' : 'desk', 'build']
  if (/花|叶|植物|芽|种子/.test(v)) return ['plant', 'water']
  if (scene === 'hill') return ['binoculars', 'read']
  if (scene === 'workshop') return ['box', 'build']
  if (scene === 'cafe') return ['coffee', 'eat']
  if (scene === 'radio') return ['desk', 'read']
  if (scene === 'park') return ['plant', 'water']
  return ['desk', 'read']
}
function prop(root, kind) {
  const arm = group(root, 0.278, 0.86, 0.18)
  const b = new Batch(arm)
  if (kind === 'read') {
    b.box(-0.244, 0, 0.14, 0.056, 0.368, 0.073, 0x72422e)
    for (const d of [-1, 1]) {
      b.box(-0.249 + d * 0.189, 0.008, 0.071, 0.38, 0.399, 0.062, d < 0 ? 0x28485d : 0x396577, 0.23, d * 0.29)
      b.box(-0.245 + d * 0.18, 0.052, 0.04, 0.334, 0.378, 0.06, white, 0.23, d * 0.3)
      b.box(-0.255 + d * 0.24, 0.013, 0.146, 0.084, 0.085, 0.045, 0xf5aa6a)
    }
  } else if (kind === 'build') {
    b.box(0, 0.294, 0, 0.077, 0.61, 0.063, wood)
    b.box(0, 0.622, 0, 0.35, 0.139, 0.136, iron)
    b.box(-0.147, 0.629, 0, 0.11, 0.186, 0.146, 0x738b97)
    b.box(0, 0.04, 0, 0.137, 0.142, 0.145, 0xffc085)
  } else if (kind === 'eat') {
    b.rod(0, 0.17, 0, 0.252, 0.261, 0.254, 0xf5d599)
    b.rod(0, 0.306, 0, 0.222, 0.016, 0.222, 0x663323)
    b.box(0.152, 0.163, 0.008, 0.1, 0.101, 0.078, 0xf3a355)
  } else if (kind === 'water') {
    b.rod(0.096, 0.132, 0.004, 0.348, 0.27, 0.32, teal)
    b.stick([0.23, 0.12, 0.031], [0.53, 0.23, 0.04], 0.048, teal)
    b.rod(0.526, 0.234, 0.048, 0.097, 0.086, 0.089, 0xc59247, 0, 0, -1.13)
  } else if (kind === 'sleep') {
    arm.position.set(0.41, 1.1, 0.1)
    for (const z of [0, 0.2, 0.4]) {
      b.box(z, z, 0, 0.129, 0.034, 0.029, white)
        .box(z, z + 0.142, 0, 0.129, 0.034, 0.029, white)
        .box(z, z + 0.066, 0, 0.028, 0.18, 0.028, white, 0, 0, -0.64)
    }
  } else return null
  b.finish()
  return arm
}
export function takeSeat(a, kind) {
  a.kind = kind
  a.tool = prop(a.g, kind)
}
export function prepareActivity(stage, a, k) {
  const p = a.p,
    location = stage.zone
  if (stage.open || !p || a.pose === 'sleep' || a.pose === 'sit') return
  const [key, task] = goalFor(p, location),
    o =
      stage.layout.find((r) => r.id === key) ||
      stage.layout.find((r) => ['journal', 'tablet', 'desk', 'box', 'seat', 'coffee'].includes(r.id))
  if (!o || task === 'talk') return
  const origin = [a.g.position.x, a.g.position.z]
  const dest = pointNear(stage.layout, false, origin, o, 0.58 + k * 0.15)
  if (!dest) return
  const path = pathTo(stage.layout, false, origin, dest)
  if (!path) return
  a.aim = [o.x, o.z]
  a.task = task
  a.walkOrigin = dest
  a.target = path
  a.schedule = Infinity
  if (stage.hooks.reduced()) {
    a.g.position.set(dest[0], 0.056, dest[1])
    a.target = []
  }
}
export function perform(a, t, yaw, reduced) {
  if (a.task && a.aim && !a.target.length) {
    if (!a.kind) takeSeat(a, a.task)
    a.dir = Math.atan2(a.aim[0] - a.g.position.x, a.aim[1] - a.g.position.z)
  }
  if (!a.tool) return
  const arm = a.tool
  // Tools live on the billboard plane, so a turn cannot put them inside a face.
  const right = Math.sin(a.dir - yaw) < 0 ? -1 : 1
  const v = reduced ? 0.38 : 0.5 + 0.5 * Math.sin(t * 0.0027 + a.p.i)
  let height = 0.92,
    gap = 0.245,
    across = 0.43
  switch (a.kind) {
    case 'read':
      height = 0.92 + v * 0.046
      gap = 0.276
      across = 0.267
      arm.rotation.y = yaw
      break
    case 'eat':
      height = 0.803 + v * 0.472
      gap = 0.326
      across = 0.21
      arm.rotation.z = v * right * 0.21
      break
    case 'build': {
      const pulse = reduced ? 0.2 : Math.pow(0.5 + 0.5 * Math.cos(t * 0.0046 + a.p.i), 2)
      height = 0.97 - 0.14 * pulse
      arm.rotation.z = right * (-1.53 * pulse + 0.073)
      break
    }
    case 'water':
      height = 0.81
      arm.rotation.z = -v * right * 0.632
      break
    case 'sleep':
      height = 1.06 + v * 0.213
      across = 0.188
      break
  }
  arm.position.set(
    Math.cos(yaw) * across * right + Math.sin(yaw) * gap,
    height,
    Math.cos(yaw) * gap - Math.sin(yaw) * across * right,
  )
  arm.rotation.y = yaw
  arm.scale.x = right
  arm.visible = !a.walking
}

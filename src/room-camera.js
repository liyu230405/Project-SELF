// Indoor poses share one convex volume, so easing from one position to the
// next cannot pass through the outside of the house. Only the plan sits above it.
export const roomBounds = Object.freeze({ halfX: 6.4, halfZ: 4.4, bottom: 0, top: 4.08 })
export const clampTo = (n, a, b) => Math.max(a, Math.min(n, b))
const halfTurn = Math.PI
const abs = Math.abs,
  sin = Math.sin,
  cos = Math.cos
const maxX = 5.98,
  maxZ = 4.07
export function interiorPoint(x, y, z) {
  return [clampTo(x, -maxX, maxX), clampTo(y, 0.35, 3.52), clampTo(z, -maxZ, maxZ)]
}
export function roomPlan(aspect, yaw, zoom) {
  const across = 6.83 * abs(cos(yaw)) + 4.96 * abs(sin(yaw))
  const deep = 4.96 * abs(cos(yaw)) + 6.83 * abs(sin(yaw))
  const rise = 2.0 + Math.max((across + 0.36) / aspect, deep + 1.08) / Math.tan(Math.PI / 12)
  return { eye: [sin(yaw) * 0.004, rise / zoom, cos(yaw) * 0.004], look: [0, 0.12, 0], fov: 30 }
}
export function roomPose({ target, yaw, pitch, zoom, aspect, mode, items = [], turn = 1 }) {
  const [x, y, z] = target
  if (mode === 'above') return roomPlan(aspect, yaw, zoom)
  if (mode === 'eyes') {
    const eye = [clampTo(x, -6.16, 6.16), clampTo(y + 1.5, 0.8, 3.5), clampTo(z, -4.15, 4.14)]
    return {
      eye,
      look: [eye[0] - sin(yaw) * cos(pitch), eye[1] - sin(pitch), eye[2] - cos(yaw) * cos(pitch)],
      fov: clampTo((aspect < 1 ? 78 : 69) / zoom, 42, 92),
    }
  }
  const close = mode === 'trail',
    portrait = aspect < 0.95
  const boom = (close ? 2.73 : 4.77) / Math.pow(zoom, 0.27)
  const shortest = close ? 1.92 : 2.64
  const height = close ? 2.04 : 2.81
  const angle = pitch - (close ? 0.17 : 0.334)
  const eyeY = clampTo(height + angle * 2.33, 1.08, 3.52)
  // Hunt for an unobstructed shoulder when backing into a corner. Prefer a
  // little side movement over backing through a door or through the ceiling.
  let chosen,
    score = Infinity
  for (let i = 0; i <= 32; i++) {
    const off = (turn * (i % 2 ? 1 : -1) * Math.ceil(i / 2) * halfTurn) / 16
    const a = yaw + off
    const dx = sin(a),
      dz = cos(a)
    const ex = clampTo(x + dx * boom, -maxX, maxX),
      ez = clampTo(z + dz * boom, -maxZ, maxZ)
    const vx = ex - x,
      vz = ez - z,
      dist = Math.hypot(vx, vz)
    if (dist < 0.6) continue
    const alignment = clampTo((vx * dx + vz * dz) / dist, -1, 1)
    const cost = abs(off) * 0.6 + Math.acos(alignment) * 0.36 + Math.max(0, shortest - dist) * 1.37
    if (cost >= score) continue
    let penalty = 0
    for (const { x: cx, z: cz, h, halfX, halfZ } of items) {
      if (h < 1.35) continue
      const depth = clampTo(((cx - x) * vx + (cz - z) * vz) / (dist * dist), 0.08, 1)
      if (1.25 + (eyeY - 1.25) * depth > h + 0.22) continue
      if (abs(cx - x - depth * vx) < halfX + 0.12 && abs(cz - z - depth * vz) < halfZ + 0.12) penalty += 1.5
    }
    if (cost + penalty < score) {
      score = cost + penalty
      chosen = { ex, ez, dist, side: off === 0 ? turn : Math.sign(off) }
    }
    if (score < 0.002) break
  }
  const { ex, ez, dist, side } = chosen
  const at = close ? 1.45 : 1.678
  const extra = clampTo((dist - 2.87) * 0.18, -0.17, 0.34)
  const aimY = clampTo(at - extra - angle * 1.02, 0.54, 2.46)
  const wide = portrait ? 10 : 0
  const frame = (close ? 60 : 65) + wide + Math.max(0, 2.87 - dist) * 6
  return {
    eye: [ex, eyeY, ez],
    look: [x, aimY, z],
    fov: clampTo(frame / Math.pow(zoom, 0.51), 34, 87),
    turn: side,
  }
}
export function interiorPitch(mode, pitch) {
  if (mode === 'eyes') return clampTo(pitch, -1.32, 1.33)
  if (mode === 'above') return 1.3
  return clampTo(pitch, -0.36, 0.86)
}

import { BufferGeometry, BufferAttribute, LineBasicMaterial, LineSegments } from 'three'
import { randomGen } from './shapes.js'

// This is a thin layer on the far side of the wooden sash, not particles
// in the player's room. It is never installed in the underground gallery.
export function windowWeather(parent, window) {
  const count = 112,
    r = randomGen(12941)
  const raindrops = Array.from({ length: count }, () => [r(), r(), r()])
  const positions = new BufferAttribute(new Float32Array(count * 6), 3)
  const geom = new BufferGeometry()
  geom.setAttribute('position', positions)
  const material = new LineBasicMaterial({
    color: 0xd4eaff,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  })
  const layer = new LineSegments(geom, material)
  layer.frustumCulled = false
  layer.renderOrder = 2
  layer.position.set(0, window.position.y, -4.531)
  parent.add(layer)
  const height = window.geometry.parameters.height - 0.66
  return (t, climate) => {
    const snow = climate === '飘雪'
    layer.visible = snow || climate === '微雨'
    if (!layer.visible) return
    material.opacity = snow ? 0.92 : 0.62
    for (let i = 0; i < count; i++) {
      const [dx, dy, speed] = raindrops[i]
      const progress = (dy + t * (snow ? 0.00013 : 0.00068) * (0.69 + 0.75 * speed)) % 1
      const cx = dx * 6.61 - 3.305 + (snow ? 0.139 * Math.sin(progress * 4 + i) : -0.132 * progress)
      const cy = height * (0.5 - progress)
      positions.setXYZ(i * 2, cx, cy, 0)
      positions.setXYZ(i * 2 + 1, cx + (snow ? 0.011 : 0.021), cy + (snow ? 0.023 : 0.06 + speed * 0.082), 0)
    }
    positions.needsUpdate = true
  }
}

// Original geometry for the island. Bake the many small parts of each prop into a
// single indexed mesh. Keep separate meshes for moving parts and camera cutaways.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const TAU = Math.PI * 2
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
export function randomSource(seed) {
  let s = seed | 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0
    return (s >>> 0) / 4294967296
  }
}

const shapes = new Map()
function cached(key, make) {
  if (!shapes.has(key)) shapes.set(key, make())
  return shapes.get(key)
}

const box = new T.BoxGeometry()
const round = new RoundedBoxGeometry(1, 1, 1, 1, 0.12)
const pebble = new T.DodecahedronGeometry(1)
const leaf = new T.IcosahedronGeometry(1)
const bubble = new T.SphereGeometry(1, 10, 7)
const pip = new T.SphereGeometry(1, 7, 4)
const up = new T.Vector3(0, 1, 0)
const position = new T.Vector3(),
  dimension = new T.Vector3(),
  angle = new T.Euler()
const rotation = new T.Quaternion(),
  local = new T.Matrix4(),
  normalMatrix = new T.Matrix3()
const tmp = new T.Vector3(),
  tint = new T.Color()

function transform(x, y, z, w, h, d, yaw = 0, pitch = 0, roll = 0) {
  rotation.setFromEuler(angle.set(pitch, yaw, roll, 'YXZ'))
  return local.compose(position.set(x, y, z), rotation, dimension.set(w, h, d))
}

export class Model {
  constructor() {
    this.frame = new T.Matrix4()
    this.parts = []
    this.wind = 0
    this.glow = 0
  }
  at(x, y, z, yaw, draw, scale = 1) {
    const parent = this.frame
    this.frame = new T.Matrix4().multiplyMatrices(parent, transform(x, y, z, scale, scale, scale, yaw))
    draw(this)
    this.frame = parent
  }
  add(shape, color, matrix) {
    this.parts.push({
      shape,
      color,
      matrix: new T.Matrix4().multiplyMatrices(this.frame, matrix),
      wind: this.wind,
      glow: this.glow,
    })
  }
  box(color, x, y, z, w, h, d, yaw, pitch, roll) {
    this.add(box, color, transform(x, y, z, w, h, d, yaw, pitch, roll))
  }
  soft(color, x, y, z, w, h, d, yaw, pitch, roll) {
    this.add(round, color, transform(x, y, z, w, h, d, yaw, pitch, roll))
  }
  orb(color, x, y, z, w, h = w, d = w, yaw, pitch, roll) {
    this.add(Math.max(w, h, d) < 0.14 ? pip : bubble, color, transform(x, y, z, w, h, d, yaw, pitch, roll))
  }
  stone(color, x, y, z, w, h = w, d = w, yaw, pitch, roll) {
    this.add(pebble, color, transform(x, y, z, w, h, d, yaw, pitch, roll))
  }
  bud(color, x, y, z, w, h = w, d = w, yaw, pitch, roll) {
    this.add(leaf, color, transform(x, y, z, w, h, d, yaw, pitch, roll))
  }
  post(color, x, y, z, top, bottom, h, sides = 10, yaw, pitch, roll) {
    const ratio = Math.round((100 * top) / bottom) / 100
    const shape = cached('p' + sides + ',' + ratio, () => new T.CylinderGeometry(ratio, 1, 1, sides))
    this.add(shape, color, transform(x, y, z, bottom, h, bottom, yaw, pitch, roll))
  }
  rod(color, from, to, r, sides = 7) {
    const vec = tmp.fromArray(to).sub(position.fromArray(from))
    const length = vec.length()
    if (length < 0.00001) return
    position.addScaledVector(vec, 0.5)
    rotation.setFromUnitVectors(up, vec.normalize())
    const shape = cached('p' + sides + ',1', () => new T.CylinderGeometry(1, 1, 1, sides))
    this.add(shape, color, local.compose(position, rotation, dimension.set(r, length, r)))
  }
  ring(color, x, y, z, radius, tube, pitch = 0, yaw = 0, sides = 20) {
    const ratio = Math.round((100 * tube) / radius) / 100
    const shape = cached('r' + sides + ',' + ratio, () => new T.TorusGeometry(1, ratio, 6, sides))
    this.add(shape, color, transform(x, y, z, radius, radius, radius, yaw, pitch))
  }
  triangle(color, a, b, c) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...c, ...b, ...a], 3))
    g.computeVertexNormals()
    this.add(g, color, new T.Matrix4())
  }
  mesh(material) {
    let n = 0,
      count = 0
    for (const { shape } of this.parts) {
      n += shape.attributes.position.count
      count += shape.index?.count ?? shape.attributes.position.count
    }
    const positions = new Float32Array(n * 3),
      normals = new Float32Array(n * 3)
    const colors = new Uint8Array(n * 3),
      surface = new Float32Array(n * 2)
    const indices = n > 65535 ? new Uint32Array(count) : new Uint16Array(count)
    let start = 0,
      offset = 0
    for (const { shape, matrix, color, wind, glow } of this.parts) {
      const p = shape.attributes.position,
        normal = shape.attributes.normal
      normalMatrix.getNormalMatrix(matrix)
      tint.set(color).multiplyScalar(255)
      for (let i = 0; i < p.count; i++) {
        const ix = (start + i) * 3
        tmp.fromBufferAttribute(p, i).applyMatrix4(matrix).toArray(positions, ix)
        tmp.fromBufferAttribute(normal, i).applyNormalMatrix(normalMatrix).toArray(normals, ix)
        colors[ix] = Math.round(tint.r)
        colors[ix + 1] = Math.round(tint.g)
        colors[ix + 2] = Math.round(tint.b)
        surface[(start + i) * 2] = wind
        surface[(start + i) * 2 + 1] = glow
      }
      const index = shape.index?.array
      for (let i = 0; i < (index?.length ?? p.count); i++) indices[offset++] = start + (index ? index[i] : i)
      start += p.count
    }
    this.parts.length = 0
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.BufferAttribute(positions, 3))
    geometry.setAttribute('normal', new T.BufferAttribute(normals, 3))
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3, true))
    geometry.setAttribute('surface', new T.BufferAttribute(surface, 2))
    geometry.setIndex(new T.BufferAttribute(indices, 1))
    const mesh = new T.Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}

// Keep moving foliage and warm window lights in the same draw calls as the
// architecture. No animated shadow passes are required for the gentle breeze.
export function paintedMaterial(time, night, breeze = { value: 1 }, darkWindows = false) {
  const material = new T.MeshLambertMaterial({ vertexColors: true })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time
    shader.uniforms.uNight = night
    shader.uniforms.uClosed = { value: darkWindows ? 1 : 0 }
    shader.uniforms.uBreeze = breeze
    shader.vertexShader =
      'attribute vec2 surface; uniform float uTime, uBreeze; varying float glow;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      glow = surface.y;
      transformed.x += surface.x * uBreeze * sin(position.x*1.9 + position.z*0.85 + uTime*1.65*uBreeze);
      `,
      )
    shader.fragmentShader =
      'varying float glow; uniform float uNight, uClosed;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      outgoingLight += vec3(1.0,0.49,0.09) * uNight * glow;
      if (uClosed > 0.5 && glow > 0.) outgoingLight = vec3(.015,.038,.06);
      #include <opaque_fragment>`,
      )
  }
  return material
}

export function disposeScene(root) {
  const dispose = new Set()
  root.traverse((node) => {
    if (node.geometry) dispose.add(node.geometry)
    if (node.material) {
      dispose.add(node.material)
      if (node.material.map) dispose.add(node.material.map)
      for (const u of Object.values(node.material.uniforms ?? {})) {
        if (u.value?.isTexture) dispose.add(u.value)
      }
    }
    if (node.shadow) dispose.add(node.shadow)
  })
  for (const item of dispose) item.dispose()
  root.removeFromParent()
}

import * as T from 'three'
import { Model, TAU, clamp, randomSource } from './scenery-kit.js'
import { pierPost } from './scenery-post.js'
import {
  sites,
  paletteFor,
  villageModel,
  pier,
  boat,
  lamp,
  signpost,
  quayDetails,
  flowerCart,
} from './scenery-village.js'

const shore = (a) =>
  1 +
  0.048 * Math.sin(3 * a + 0.87) +
  0.042 * Math.sin(5 * a - 0.4) +
  0.023 * Math.sin(8 * a + 0.7) -
  0.181 * Math.exp(-((a - 1.56) ** 2) / 0.154)
export function radius(x, z) {
  const a = x / 13.5,
    b = z / 10.65
  return Math.sqrt(a * a + b * b) / shore(Math.atan2(b, a))
}
const heightAt = (r) => (r < 0.82 ? 0.58 : r < 0.92 ? 0.58 - (r - 0.82) * 2 : 0.38 - (r - 0.92) * 4.75)
export const onPier = (x, z) => z >= 7.3 && z <= 13.47 && Math.abs(x) < (z > 11.83 ? 2.1 : 1.05)
export const floorY = (x, z) => (onPier(x, z) ? 0.62 : heightAt(radius(x, z)))

// Paint the footpaths, patches of grass and soft contact shadows in world units
// once per island. A matching radial mesh slopes into the sea along the beach.
function meadow(palette, random) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const c = canvas.getContext('2d')
  c.translate(512, 512)
  c.scale(32, 32)
  function band(r, color, wobble = 0) {
    c.beginPath()
    for (let i = 0; i <= 192; i++) {
      const a = (i * TAU) / 192,
        t = shore(a) * (r + wobble * Math.sin(11 * a) + wobble * 0.7 * Math.cos(6 * a))
      c.lineTo(Math.cos(a) * t * 13.5, Math.sin(a) * t * 10.65)
    }
    c.fillStyle = color
    c.fill()
  }
  function oval(x, z, w, d, color) {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, z, w, d, 0, 0, TAU)
    c.fill()
  }
  function shade(x, z, w, d, alpha = 0.4) {
    c.save()
    c.translate(x, z)
    c.scale(w, d)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, 'rgba(54,51,34,' + alpha + ')')
    g.addColorStop(0.57, 'rgba(61,45,32,' + alpha * 0.66 + ')')
    g.addColorStop(1, 'rgba(78,54,40,0)')
    oval(0, 0, 1, 1, g)
    c.restore()
  }
  c.fillStyle = '#ddb477'
  c.fillRect(-16, -16, 32, 32)
  band(0.976, '#eecc8d', 0.005)
  band(0.944, '#ffe2a4', 0.007)
  // A wide, gently scooped sandy cove on the south-west shore.
  band(0.838, '#c9d879', 0.022)
  band(0.806, palette.grass, 0.022)
  oval(-5.8, 7.33, 3.43, 2.18, '#ffe2a4')
  for (let i = 0; i < 860; i++) {
    const x = random() * 25 - 12.5,
      z = random() * 19 - 9.5
    if (radius(x, z) < 0.765 && !(x < -2.5 && z > 5))
      oval(
        x,
        z,
        0.16 + random() * 0.64,
        0.11 + random() * 0.33,
        random() < 0.5 ? 'rgba(248,237,104,.14)' : 'rgba(66,147,70,.095)',
      )
  }

  const roads = [
    [
      [-9.3, 2.52],
      [-7.24, 3.03],
      [-4.9, 1.35],
      [-2.5, 1.47],
      [0, 2.17],
      [3.65, 1.55],
      [6.45, 2.46],
      [9.55, 2.22],
    ],
    [
      [-9.3, 2.52],
      [-7.18, 1.81],
      [-7.06, -1.46],
      [-8.12, -3],
      [-6.11, -3.24],
      [-3.7, -3.8],
      [0.75, -3.65],
      [3.95, -3.33],
      [6.32, -3],
      [8.05, -1.82],
      [7.76, 0.83],
      [8.42, 2.31],
    ],
    [
      [0.75, -3.65],
      [0.04, -2.17],
      [-0.48, -0.43],
      [0, 2.17],
      [-0.55, 4.4],
      [0, 6.49],
      [0, 7.91],
    ],
    [
      [-4.9, 1.35],
      [-3.23, 3.2],
      [-3.55, 4.9],
      [-4, 6.32],
    ],
    [
      [-3.15, 3.53],
      [-1.89, 4.3],
      [-0.54, 4.28],
    ],
  ]
  c.lineCap = c.lineJoin = 'round'
  const points = []
  c.beginPath()
  for (const controls of roads) {
    const path = new T.CatmullRomCurve3(controls.map(([x, z]) => new T.Vector3(x, 0, z)))
    const line = path.getPoints(Math.ceil(path.getLength() * 5))
    points.push(...line)
    c.moveTo(line[0].x, line[0].z)
    for (const p of line) c.lineTo(p.x, p.z)
  }
  for (const [width, color] of [
    [1.35, '#c1cd77'],
    [1.168, '#daa86a'],
    [1.08, '#f4d299'],
  ]) {
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke()
  }
  for (const [x, z] of [
    [0, 2.17],
    [-4.9, 1.35],
    [3.65, 1.55],
  ])
    oval(x, z, 1.14, 0.93, '#f4d299')
  for (const p of points) {
    const size = 0.025 + random() * 0.082
    oval(p.x + random() - 0.5, p.z + random() - 0.5, size, size * 0.7, random() < 0.5 ? '#ffe2af' : '#dfb57b')
  }
  for (let i = 0; i < 6500; i++) {
    const x = random() * 27 - 13.5,
      z = random() * 21 - 10.5
    const size = 0.009 + random() * 0.043
    oval(x, z, size * 1.3, size, random() < 0.5 ? 'rgba(255,248,182,.45)' : 'rgba(100,85,40,.105)')
  }
  for (const s of sites) if (s.w) shade(s.x, s.z, s.w * 0.86, s.d * 0.86, 0.65)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 2
  const parts = 144,
    positions = [],
    uv = [],
    indices = []
  const rings = [0.001, 0.38, 0.65, 0.82, 0.92, 0.97, 1, 1.14, 1.4]
  for (const [j, r] of rings.entries()) {
    for (let i = 0; i < parts; i++) {
      const a = (i * TAU) / parts,
        t = shore(a) * r
      const x = Math.cos(a) * t * 13.5,
        z = Math.sin(a) * t * 10.65
      positions.push(x, heightAt(r), z)
      uv.push(0.5 + x / 32, 0.5 - z / 32)
      if (!j) continue
      const prev = (j - 1) * parts + i,
        next = (j - 1) * parts + ((i + 1) % parts)
      indices.push(prev, next, prev + parts, next, next + parts, prev + parts)
    }
  }
  for (let i = 1; i < parts - 1; i++) indices.push(0, i + 1, i)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const ground = new T.Mesh(geo, new T.MeshLambertMaterial({ map: texture }))
  ground.receiveShadow = true
  return { ground, shade, points }
}

// A tiny tileable noise map provides variation for wave crests, glints and
// submerged caustics. The shoreline texture matches the actual island contours.
function ocean(time, night, dusk, random, weather) {
  const n = 256,
    data = new Uint8Array(n * n * 4)
  const field = new Uint8Array(n * n)
  const centers = Array.from({ length: 144 }, () => [random(), random()])
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (i / n) * 12,
        z = (j / n) * 12
      let nearest = 20,
        next = 20
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++) {
          const u = Math.floor(x) + a,
            v = Math.floor(z) + b
          const p = centers[((v + 12) % 12) * 12 + ((u + 12) % 12)]
          const d = (u + p[0] - x) ** 2 + (v + p[1] - z) ** 2
          if (d < nearest) {
            next = nearest
            nearest = d
          } else if (d < next) next = d
        }
      const k = (j * n + i) * 4
      data[k] = Math.floor(random() * 256)
      data[k + 1] = 255 * Math.max(0, 1 - (Math.sqrt(next) - Math.sqrt(nearest)) * 7)
      data[k + 2] = Math.floor(random() * 256)
      data[k + 3] = 255
      field[j * n + i] = clamp(Math.round((radius((i / n) * 44 - 22, (j / n) * 44 - 22) - 0.9) * 255), 0, 255)
    }
  const noise = new T.DataTexture(data, n, n)
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  noise.magFilter = T.LinearFilter
  noise.minFilter = T.LinearMipmapLinearFilter
  noise.generateMipmaps = true
  noise.needsUpdate = true
  const contour = new T.DataTexture(field, n, n, T.RedFormat)
  contour.magFilter = contour.minFilter = T.LinearFilter
  contour.needsUpdate = true
  const material = new T.ShaderMaterial({
    uniforms: { time, night, dusk, ...weather, noiseMap: { value: noise }, contour: { value: contour } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
    varying vec2 p;
    void main() {
      vec4 w=modelMatrix*vec4(position,1.);
      p=w.xz;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,
    fragmentShader: `
    uniform float time,night,dusk,cloud,mist,breeze;
    uniform sampler2D noiseMap,contour;
    varying vec2 p;
    float ripple(vec2 local, vec2 size) {
      float r=length(local/size);
      return 1.-smoothstep(.006,.036,abs(r-1.));
    }
    void main() {
      float t=time*.09*breeze;
      vec2 uv=vec2(p.x*.56,p.y)*.018;
      vec3 a=texture2D(noiseMap,uv+vec2(t*.021,t*.066)).rgb;
      vec3 b=texture2D(noiseMap,uv*2.15-vec2(t*.06,t*.09)).rgb;
      float rip=(a.r-.5)*.59+(b.b-.5)*.27;
      float d=texture2D(contour,(p+vec2(.086))/44.+.5).r-.1;
      float wave=d+.012*sin(p.x*2.7+p.y*3.+t*10.)+.035*rip;
      vec3 sea=mix(vec3(.45,.90,.78),vec3(.12,.77,.77),smoothstep(.02,.29,d+rip*.05));
      sea=mix(sea,vec3(.055,.59,.76),smoothstep(.24,.88,d+rip*.12));
      sea+=rip*vec3(.068,.071,.082);
      float caustic=texture2D(noiseMap,p*.088+vec2(rip*.021,t*.045)).g;
      sea+=vec3(.16,.14,.12)*caustic*(1.-smoothstep(.01,.4,d));
      float line=abs(wave-.058-.025*sin(8.*t));
      float foam=1.-smoothstep(.005,.021,wave);
      foam+=.69*(1.-smoothstep(.002,.011,line))*smoothstep(-.28,.02,rip);
      // The pier pylons and moored boats cast a tint into the lagoon.
      vec2 q=vec2(abs(p.x),p.y)+vec2(.016*rip,.036*rip);
      vec2 hull=q-vec2(3.1,11.64);
      float wake=length(hull/vec2(.69,1.36));
      float boatShadow=1.-smoothstep(.72,1.6,wake+.15*rip);
      float pierShadow=(1.-smoothstep(.44,1.6,q.x))*(1.-smoothstep(2.3,3.46,abs(q.y-10.56)));
      float pierEnd=(1.-smoothstep(1.75,2.56,q.x))*(1.-smoothstep(.61,1.47,abs(q.y-12.61)));
      sea*=1.-.29*max(max(pierShadow,pierEnd),boatShadow);
      float swell=sin(t*15.+q.y)*.047+rip*.2;
      foam+=.62*(1.-smoothstep(.01,.086,abs(wake-1.06-swell)));
      foam+=.42*ripple(q-vec2(2.02,13.35),vec2(.4+swell,.33+swell));
      foam+=.42*ripple(q-vec2(1.02,10.49),vec2(.3+swell,.25+swell));
      float glint=smoothstep(.257,.355,rip);
      sea=mix(sea,vec3(.99,.995,.95),min(1.,max(foam,glint*.92)));
      sea=mix(sea,vec3(.34,.58,.66)+sea*.17,cloud*.59);
      sea=mix(sea,vec3(.79,.9,.91),mist*(.235+.51*smoothstep(0.,.85,d)));
      sea=mix(sea,sea*vec3(1.22,.83,.84)+vec3(.125,.018,.045),dusk);
      sea=mix(sea,sea*vec3(.19,.33,.52)+vec3(.018,.036,.114),night);
      float alpha=mix(.55,1.,smoothstep(.005,.255,d));
      gl_FragColor=vec4(sea,max(alpha,min(1.,foam*.96)));
    }`,
  })
  const water = new T.Mesh(new T.PlaneGeometry(260, 260), material)
  water.rotation.x = -Math.PI / 2
  water.renderOrder = 1
  return water
}

function tree(m, random, pine, petals) {
  m.post(0x875337, 0, 0.84, 0, 0.097, 0.19, 1.85, 9)
  if (pine) {
    m.wind = 0.037
    for (let i = 0; i < 3; i++) {
      const w = 0.93 - i * 0.174
      m.post([0x387d59, 0x4d9963, 0x74b258][i], 0, 1.64 + 0.6 * i, 0, 0.045, w, 1.35, 10)
    }
  } else {
    for (const s of [-1, 1]) m.rod(0x8b5234, [0, 0.88, 0], [s * 0.56, 1.91, 0.05], 0.096)
    m.wind = 0.071
    const shades = petals
      ? [0xc96271, 0xf4979d, 0xffb4ad, 0xffc7b8]
      : [0x418954, 0x61a646, 0x83ba47, 0xa4cb53]
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5
      m.stone(
        shades[i % 3],
        Math.cos(a) * 0.59,
        1.92 + 0.23 * random(),
        Math.sin(a) * 0.56,
        0.79,
        0.68,
        0.77,
        a,
      )
    }
    m.stone(shades[2], 0.1, 2.47, 0, 1.01, 0.88, 0.94, 0, 0.4)
    m.stone(shades[3], -0.22, 2.7, 0.12, 0.74, 0.66, 0.71)
    for (let i = 0; i < 7; i++) {
      const a = (i * TAU) / 7
      m.bud(
        petals ? 0xffebcd : i % 3 ? 0xf69e35 : 0xe8522b,
        Math.cos(a) * 1.16,
        1.92 + random() * 0.32,
        Math.sin(a) * 1.15,
        0.112,
      )
    }
  }
  m.wind = 0
}

function plant(m, random, flower) {
  m.wind = 0.026
  for (let k = 0; k < 4; k++) {
    const a = (k * TAU) / 4
    m.bud(
      k % 2 ? 0x5fa44a : 0x88b840,
      0.076 * Math.cos(a),
      0.111,
      0.073 * Math.sin(a),
      0.068,
      0.163,
      0.059,
      -a,
      0,
      -0.51,
    )
  }
  if (flower) {
    const tint = [0xfff8de, 0xe56863, 0xffaa34, 0xfff9bd, 0xc583e9][Math.floor(random() * 5)]
    for (let k = 0; k < 4; k++) {
      const a = (k * TAU) / 4
      m.bud(tint, 0.059 * Math.cos(a), 0.263, 0.057 * Math.sin(a), 0.066, 0.051, 0.065)
    }
    m.bud(0xffb63e, 0, 0.298, 0, 0.053)
  }
  m.wind = 0
}

function gull(material) {
  const m = new Model()
  m.orb(0xfff9e4, 0, 0, 0, 0.082, 0.092, 0.22)
  m.orb(0xfff9e4, 0, 0.04, 0.14, 0.091)
  m.bud(0xe69132, 0, 0.026, 0.246, 0.045, 0.032, 0.073)
  for (const s of [-1, 1]) {
    m.triangle(0xfffdf4, [0, 0, 0.09], [0, 0, -0.13], [s * 0.37, 0.16, -0.056])
    m.triangle(0xfffdf4, [0, 0, -0.13], [s * 0.43, 0.135, -0.146], [s * 0.37, 0.16, -0.056])
    m.triangle(0x405164, [s * 0.37, 0.16, -0.056], [s * 0.43, 0.135, -0.146], [s * 0.64, 0.015, -0.24])
  }
  const mesh = m.mesh(material)
  mesh.castShadow = false
  return mesh
}

// Warm pools on the path, candle halos and the sweeping lighthouse beacon.
// These translucent accents cost nothing in daylight.
function evening(group, night, lamps) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const c = canvas.getContext('2d')
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,223,137,1)')
  g.addColorStop(0.23, 'rgba(255,192,79,.62)')
  g.addColorStop(0.5, 'rgba(255,153,67,.22)')
  g.addColorStop(1, 'rgba(255,132,32,0)')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  const map = new T.CanvasTexture(canvas)
  const lights = new T.Group()
  group.add(lights)
  const params = { map, transparent: true, depthWrite: false, blending: T.AdditiveBlending }
  const halo = new T.SpriteMaterial(params),
    pool = new T.MeshBasicMaterial(params)
  const plane = new T.PlaneGeometry(1, 1)
  const windows = []
  function glow(x, y, z, scale) {
    const lampGlow = new T.Sprite(halo)
    lampGlow.position.set(x, y, z)
    lampGlow.scale.set(scale, scale, 1)
    lampGlow.renderOrder = 3
    lights.add(lampGlow)
    return lampGlow
  }
  function lightPool(x, z, scale) {
    const lit = new T.Mesh(plane, pool)
    lit.rotation.x = -Math.PI / 2
    lit.position.set(x, floorY(x, z) + 0.028, z)
    lit.scale.set(scale, scale, 1)
    lit.renderOrder = 2
    lights.add(lit)
    return lit
  }
  for (const [x, z] of lamps) {
    glow(x, floorY(x, z) + 1.923, z, 2.63)
    lightPool(x, z, 4.5)
  }
  for (const s of sites) {
    if (!['住处', '工坊', '图书馆', '面包店', '电台', '灯塔'].includes(s.name)) continue
    windows.push({
      place: s.name,
      path: lightPool(s.door[0], s.door[1] - 0.28, 3.98),
      halo: glow(s.x, 1.76, s.z + s.d * 0.5, 2.31),
    })
  }
  const source = new T.Vector3(6.32, 5.57, -4.84)
  glow(source.x, source.y, source.z, 5.49)
  const beam = new T.Mesh(
    new T.CylinderGeometry(0.1, 1.62, 12, 24, 1, true),
    new T.ShaderMaterial({
      uniforms: { night },
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `varying float strength;
      void main() {
        strength=uv.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `uniform float night; varying float strength;
      void main() {
        gl_FragColor=vec4(1.,.88,.5,night*.215*strength*strength);
      }`,
    }),
  )
  beam.renderOrder = 3
  lights.add(beam)
  const down = new T.Vector3(0, -1, 0),
    aim = new T.Vector3()
  return (time, darkPlace, seated) => {
    lights.visible = night.value > 0.01
    if (!lights.visible) return
    for (const w of windows) w.path.visible = w.halo.visible = w.place !== darkPlace
    // The lamps down the path project over an empty chair in a low shot.
    const strength = night.value * (seated ? 0.28 : 1)
    pool.opacity = strength * 0.46
    halo.opacity = strength * (0.77 + 0.044 * Math.sin(time * 2.64))
    aim.set(Math.sin(time * 0.37), -0.425, Math.cos(time * 0.37)).normalize()
    beam.position.copy(source).addScaledVector(aim, 6)
    beam.quaternion.setFromUnitVectors(down, aim)
  }
}

// On a software GPU, project the static casters onto the ground texture once.
// The light vector here matches the directional light in the main renderer.
function bakeGroundShadows(group, ground) {
  const dst = ground.material.map.image
  const layer = document.createElement('canvas')
  layer.width = layer.height = dst.width
  const c = layer.getContext('2d'),
    p = new T.Vector3()
  c.translate(512, 512)
  c.scale(32, 32)
  c.fillStyle = '#302b43'
  group.updateMatrixWorld()
  for (const mesh of group.children) {
    if (!mesh.castShadow) continue
    const v = mesh.geometry.attributes.position,
      ix = mesh.geometry.index.array
    const xy = new Float32Array(v.count * 2)
    for (let i = 0; i < v.count; i++) {
      p.fromBufferAttribute(v, i).applyMatrix4(mesh.matrixWorld)
      const y = Math.max(0, p.y - 0.58)
      xy[2 * i] = p.x + (y * 14) / 23
      xy[2 * i + 1] = p.z - (y * 10) / 23
    }
    c.beginPath()
    for (let k = 0; k < ix.length; k += 3) {
      const a = 2 * ix[k],
        b = 2 * ix[k + 1],
        d = 2 * ix[k + 2]
      const x = xy[a],
        z = xy[a + 1]
      if ((xy[b] - x) * (xy[d + 1] - z) > (xy[b + 1] - z) * (xy[d] - x)) continue
      c.moveTo(x, z)
      c.lineTo(xy[b], xy[b + 1])
      c.lineTo(xy[d], xy[d + 1])
      c.closePath()
      if (k % 1536 === 0) {
        c.fill()
        c.beginPath()
      }
    }
    c.fill()
  }
  const out = dst.getContext('2d')
  out.save()
  out.resetTransform()
  out.filter = 'blur(1.6px)'
  out.globalAlpha = 0.255
  out.drawImage(layer, 0, 0)
  out.restore()
  ground.material.map.needsUpdate = true
}

function drizzle(time) {
  const vertices = [],
    ends = [],
    random = randomSource(824751)
  for (let i = 0; i < 2100; i++) {
    const x = random() * 44 - 22,
      y = random() * 10,
      z = random() * 40 - 20
    vertices.push(x, y, z, x, y, z)
    ends.push(0, 0.083 + random() * 0.113)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('tip', new T.Float32BufferAttribute(ends, 1))
  const rain = new T.LineSegments(
    geometry,
    new T.ShaderMaterial({
      uniforms: { time, shelter: { value: 20 } },
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float time, shelter; attribute float tip;
      void main() {
        vec3 p=position;
        p.y=mod(p.y-time*6.62,10.)+tip;
        p.x-=p.y*.24;
        gl_Position=p.z>shelter ? vec4(2.,2.,2.,1.) : projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `void main(){ gl_FragColor=vec4(.89,.97,1.,.34); }`,
    }),
  )
  rain.renderOrder = 4
  return rain
}

export function islandScene(seed, material, time, night, dusk, software = false, weather = {}) {
  const group = new T.Group(),
    random = randomSource(seed),
    palette = paletteFor(seed)
  const { ground, shade, points } = meadow(palette, random)
  const buildings = [],
    trees = [],
    obstacles = [],
    fleet = [],
    birds = [],
    props = []
  const furniture = new Model(),
    rocks = new Model()
  const rain = drizzle(time)
  const post = pierPost(material)
  rain.visible = false
  group.add(ground, ocean(time, night, dusk, random, weather), pier(material), post.frame, rain)
  for (const s of sites) {
    if (!s.w) continue
    const mesh = villageModel(s, palette, material)
    mesh.position.set(s.x, floorY(s.x, s.z) - 0.04, s.z)
    mesh.userData.place = s.name
    group.add(mesh)
    obstacles.push([s.x, s.z, s.w / 2 + 0.155, s.d / 2 + 0.155])
    buildings.push(mesh)
  }
  const lamps = [
    [-7.68, 1.12],
    [-2, -2.37],
    [1.48, 1.05],
    [5.92, -1.67],
    [6.67, 3.64],
    [1.04, 5.94],
    [-1.03, 9.04],
    [1.02, 9.04],
    [-4.87, 4.49],
  ]
  for (const [x, z] of lamps) {
    const fixture = new Model()
    lamp(fixture, x, floorY(x, z), z)
    props.push(fixture.mesh(material))
    if (z < 7) obstacles.push([x, z, 0.22, 0.22])
  }
  const glow = evening(group, night, lamps)
  quayDetails(furniture)
  const sign = new Model(),
    cart = new Model()
  signpost(sign, -1.36, 2.69)
  obstacles.push([-1.36, 2.69, 0.19, 0.19], [-1.88, 7.21, 0.51, 0.39])
  cart.at(2.87, 0.58, 4.36, -0.53, () => flowerCart(cart))
  props.push(sign.mesh(material), cart.mesh(material))
  group.add(...props)
  shade(2.87, 4.36, 1.24, 0.92, 0.62)
  obstacles.push([2.87, 4.36, 0.95, 0.73])
  const treeSites = [
    [-11.05, -1.89, 0.81],
    [-10.18, -3.02, 0.72],
    [-9.28, -5.96, 0.7],
    [-6.23, -6.8, 0.83],
    [-5.57, -7.53, 0.71],
    [-2.65, -7.9, 0.81],
    [-1.32, -7.55, 0.87],
    [1.72, -7.86, 0.8],
    [2.84, -6.92, 0.87],
    [3.64, -5.83, 0.93],
    [5.36, -7.12, 0.8],
    [8.42, -4.25, 0.64],
    [9.85, -2.6, 0.95],
    [11.33, -1.3, 0.88],
    [7.13, 0.26, 0.85],
    [-7.13, 4.55, 0.86],
    [-8.55, 4.86, 0.7],
    [-2.33, -1.02, 0.85],
    [5.97, 4.79, 1.02],
    [7.34, 5.21, 0.67],
    [8.38, 4.26, 0.86],
    [4.72, 5.59, 0.69],
    [-2.16, 6.2, 0.69],
  ]
  for (const [i, [x, z, s]] of treeSites.entries()) {
    const m = new Model()
    tree(m, random, i % 5 < 2, i === 17 || i === 9 || i === 18)
    const mesh = m.mesh(material)
    mesh.position.set(x, floorY(x, z) - 0.06, z)
    mesh.scale.setScalar(s)
    shade(x, z, s * 1.27, s * 1.19, 0.57)
    trees.push(mesh)
    group.add(mesh)
    obstacles.push([x, z, s * 0.37, s * 0.37])
  }
  for (let i = 0; i < 720; i++) {
    const x = random() * 25 - 12.5,
      z = random() * 18 - 9,
      r = radius(x, z)
    if (
      r > 0.815 ||
      onPier(x, z) ||
      (x < -2.4 && z > 5.19) ||
      obstacles.some(([a, b, w, d]) => Math.abs(x - a) < w && Math.abs(z - b) < d)
    )
      continue
    if (points.some((p) => Math.abs(p.x - x) < 0.77 && Math.abs(p.z - z) < 0.77)) continue
    const patch = i % 10 < 2
    if (patch) {
      const size = 0.19 + random() * 0.265
      shade(x, z, size * 1.53, size * 1.43, 0.45)
      furniture.stone(i % 2 ? 0x548b4c : 0x84b548, x, 0.58 + size * 0.33, z, size * 1.2, size, size, 0.45)
      for (let k = 0; k < 3; k++)
        furniture.bud(
          0xffe2ad,
          x + size * (random() - 0.5),
          0.58 + size * 1.24,
          z + size * (random() - 0.5),
          0.047,
        )
    } else {
      furniture.at(
        x,
        0.58,
        z,
        random() * TAU,
        () => plant(furniture, random, i % 3 === 0),
        0.52 + random() * 0.53,
      )
    }
  }
  for (let i = 0; i < 270; i++) {
    const a = random() * TAU,
      r = 0.846 + random() * 0.391,
      t = r * shore(a)
    const x = Math.cos(a) * t * 13.5,
      z = Math.sin(a) * t * 10.65
    if (onPier(x, z) || (Math.abs(x) < 3.9 && z > 8.7)) continue
    const size = 0.052 + random() ** 3 * (r < 0.97 ? 0.19 : 0.62)
    const stone = [0x849394, 0xb6a999, 0x6f827f, 0xcebc9f, 0xffefe2][i % 5]
    const y = Math.max(-0.38, heightAt(r))
    rocks.stone(stone, x, y + size * 0.1, z, size * 1.25, size * 0.94, size, random() * TAU, 0.21)
    if (r < 0.98) shade(x, z, size * 1.53, size * 1.1, 0.34)
  }
  for (const [x, z] of [
    [-10.7, 6.4],
    [9.2, 6.3],
    [11.4, -4.9],
    [1.15, -9.8],
    [-7.51, -7.4],
  ]) {
    const y = floorY(x, z)
    for (let i = -1; i <= 1; i++) {
      const size = i === 0 ? 1.18 : 0.77
      rocks.stone(0x879190, x + i * 0.92, y, z + 0.23 * i, size, size * 1.39, size * 1.09, random(), 0.17)
    }
    obstacles.push([x, z, 1.83, 1.04])
  }
  // Distant skerries keep the bay framed on wide displays.
  for (const [x, z] of [
    [-20, -11],
    [17, -14],
    [24, 3],
    [-23, 5],
    [17, 16],
    [-18, 15],
    [3, -19],
  ]) {
    rocks.stone(0x97a79a, x, 0.17, z, 2.14, 1.47, 2.09)
    rocks.stone(0x78918b, x + 1.27, 0.17, z + 0.34, 1.16, 1.21, 1.01)
    rocks.stone(0x9fc166, x, 1.03, z, 1.73, 0.71, 1.57)
    rocks.at(x, 1.37, z, 0, () => tree(rocks, random, true, false), 0.73)
  }
  for (const [x, z, color, sail, yaw] of [
    [3.11, 11.63, 0x209197, true, 0.07],
    [-3.08, 11.65, 0xe76841, false, -0.16],
    [14.4, 5.35, 0xf39b39, true, 0.58],
  ]) {
    const mesh = boat(material, color, sail)
    mesh.position.set(x, 0.041, z)
    mesh.rotation.y = yaw
    mesh.castShadow = false
    fleet.push(mesh)
    group.add(mesh)
  }
  for (let i = 0; i < 5; i++) {
    const bird = gull(material)
    birds.push(bird)
    group.add(bird)
  }
  const groundDetails = furniture.mesh(material)
  group.add(groundDetails, rocks.mesh(material))
  if (software) bakeGroundShadows(group, ground)
  function animate(t, darkPlace, action) {
    const closeUp = !!action,
      seated = action === 'break' || action === 'meet' || action === 'bread'
    // The low plants are one decorative batch. A random bush near a
    // doorway can poke through a reading ledge or the long table.
    groundDetails.visible = action !== 'fair' && !seated
    // Leave the rain outside the cutaway, visible behind the back window.
    const room = seated && darkPlace && sites.find((s) => s.name === darkPlace)
    rain.material.uniforms.shelter.value = room ? room.z - room.d / 2 : 20
    glow(t, darkPlace, seated)
    for (const [i, mesh] of fleet.entries()) {
      mesh.position.y = 0.031 + 0.052 * (weather.breeze?.value ?? 1) * Math.sin(i + t * 1.42)
      mesh.rotation.z = 0.048 * Math.sin(i + t * 1.49)
      mesh.rotation.x = 0.035 * Math.sin(i + t * 0.98)
    }
    for (const [i, mesh] of birds.entries()) {
      // In a close-up an overhead gull could entirely cover a face or tool.
      mesh.visible = !closeUp
      if (closeUp) continue
      const a = t * (0.114 + i * 0.004) + i * 0.39 + (i > 2 ? 2 : 0)
      mesh.position.set(
        Math.cos(a) * (12 + i * 0.66),
        3.4 + 0.45 * i + 0.32 * Math.sin(a * 6),
        Math.sin(a) * 10.3,
      )
      mesh.rotation.y = -a
      mesh.rotation.z = 0.23 * Math.sin(a * 3)
    }
  }
  return {
    group,
    rain,
    post,
    buildings,
    occluders: [...buildings, ...trees, ...props, post.frame],
    obstacles,
    animate,
  }
}

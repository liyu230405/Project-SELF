import * as T from 'three'
import { PI, tau, Batch, group, palette as P, pool, halo, sign, randomGen, modcolor } from './shapes.js'
import { miniBoat, flower, tree } from './miniatures.js'
import { season } from './sim.js'
import { edgeGarden } from './landscape.js'
const { light, plank, bark, trim, wood, white, teal, iron, gold } = P
function marketRoof(b, x, y, z, w, d, red = 0xcf4731) {
  for (let i = 0; i < 14; i++) {
    const t = w / 14,
      m = x - w / 2 + (i + 0.5) * t
    b.box(m, y, z, t, 0.11, d, i % 2 ? white : red, 0.19)
    b.box(m, y - 0.22, z + d * 0.49, t, 0.25, 0.064, i % 2 ? white : red)
  }
}
function observatory(g, b, f, w, d) {
  b.rod(0, 1.51, 0, w * 0.91, 3, d, 0xf6d9a3)
  for (const y of [0.22, 2, 3.09]) b.rod(0, y, 0, w * 0.96, 0.24, d * 1.068, y === 2 ? plank : trim)
  b.dome(0, 3.19, 0, w * 0.97, w * 0.89, d * 1.05, 0x2c7785)
  const rad = w * 0.481
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16
    b.box(Math.sin(a) * rad, 2.62, Math.cos(a) * rad, 0.44, 0.737, 0.088, iron, 0, a)
    f.box(Math.sin(a) * (rad + 0.032), 2.62, Math.cos(a) * (rad + 0.032), 0.267, 0.607, 0.054, 0xffdf80, 0, a)
    for (let k = 0; k < 6; k++) {
      const xx = Math.sin(a),
        zz = Math.cos(a)
      const d1 = (k * PI) / 12,
        d2 = ((k + 1) * PI) / 12
      b.stick(
        [xx * rad * Math.cos(d1), 3.22 + rad * Math.sin(d1), zz * rad * Math.cos(d1)],
        [xx * rad * Math.cos(d2), 3.22 + rad * Math.sin(d2), zz * rad * Math.cos(d2)],
        0.069,
        0x1f5260,
      )
    }
  }
  b.rod(1.325, 4.59, 0.4, 0.692, 3.47, 0.69, 0x18445a, 0, 0, -1.04)
  b.rod(2.756, 5.432, 0.4, 0.849, 0.169, 0.82, 0xffc159, 0, 0, -1.04)
  b.rod(2.889, 5.515, 0.4, 0.668, 0.172, 0.667, 0x152031, 0, 0, -1.04)
}
function frontDoor(b, f, w, d) {
  b.box(0, 1.071, d / 2 + 0.016, 1.031, 2.027, 0.161, trim)
  b.box(0, 0.994, d / 2 + 0.108, 0.815, 1.88, 0.061, teal)
  b.rod(0, 1.39, d / 2 + 0.148, 0.481, 0.065, 0.481, gold, PI / 2)
  f.rod(0, 1.39, d / 2 + 0.192, 0.382, 0.042, 0.382, 0xffdf97, PI / 2)
  b.box(0, 1.39, d / 2 + 0.222, 0.379, 0.024, 0.011, iron)
  b.box(0, 1.39, d / 2 + 0.222, 0.026, 0.382, 0.011, iron)
  b.box(-0.285, 0.872, d / 2 + 0.182, 0.107, 0.108, 0.136, gold).box(
    0,
    0.113,
    d / 2 + 0.223,
    1.403,
    0.158,
    0.531,
    0xddbc8f,
  )
  for (const j of [-1, 1]) {
    const x = j * w * 0.305
    b.box(x, 1.314, d / 2 + 0.034, 0.846, 1.096, 0.194, trim)
    f.box(x, 1.34, d / 2 + 0.121, 0.714, 0.902, 0.055, 0xffd185)
    b.box(x, 1.34, d / 2 + 0.162, 0.054, 0.966, 0.045, bark).box(
      x,
      1.43,
      d / 2 + 0.162,
      0.714,
      0.065,
      0.044,
      bark,
    )
    b.box(x, 0.812, d / 2 + 0.221, 0.954, 0.094, 0.374, light)
  }
}
export function house(parent, o, stage, idx) {
  const g = group(parent, o.x, 0, o.z)
  const b = new Batch(g),
    f = new Batch(g)
  const { w, d } = o
  let height = 2.9
  const hue = [0xb54230, 0x2d818a, 0x923643, 0xbd612f, 0x237263, 0xd89a2d, 0x3b6289, 0x964a32, 0x347c90][
    idx % 9
  ]
  if (o.id === 'hill') {
    observatory(g, b, f, w, d)
    height = 5.1
    frontDoor(b, f, w, d)
  } else if (['bay', 'pier'].includes(o.id)) {
    const a = o.id === 'bay' ? 1 : -1
    for (let j of [-1, 1]) {
      b.rod(0.47 * a, 0.5, 0.77 * j, 0.138, 1, 0.138, trim)
      b.rod(0.47 * a, 0.933, 0.77 * j, 0.148, 0.147, 0.148, white)
      f.rod(0.47 * a, 1.113, 0.77 * j, 0.165, 0.26, 0.165, 0xffd575)
      b.rod(0.47 * a, 1.28, 0.77 * j, 0.246, 0.088, 0.246, iron)
      halo(g, 0.47 * a, 1.1, 0.77 * j, 0.855, 0xff9947, 0.5)
    }
    height = 1.4
  } else if (o.id === 'harbor') {
    for (let i of [-1, 1]) b.box(0.875 * i, 0.82, 0, 0.089, 1.742, 0.089, bark)
    b.box(0, 0.453, 0.04, 2, 0.85, 0.819, wood)
    marketRoof(b, 0, 1.773, 0, 2.28, 1.25)
    for (let i = 0; i < 14; i++)
      b.ball(0.14 * i - 0.921, 0.95, 0.11, 0.196, 0.213, 0.234, i % 2 ? 0xe37a29 : 0x9bb349)
    height = 2
  } else if (o.id === 'park') {
    tree(b, 0, 0, 0, 3.38, 0, 54, season(stage.w))
    flower(b, 0.842, 0, 0.45, 0.92, 3)
    height = 3.58
  } else {
    const high = o.id === 'museum' ? 3.8 : o.id === 'radio' ? 3.45 : 2.86
    const tint = [0xf7d299, 0xedbc84, 0x87b7b9, 0xffc485, 0xe2d7c6, 0xe9b577, 0xf2be86, 0xd5ac82][idx % 8]
    b.box(0, high / 2, 0, w, high, d, tint)
    b.box(0, 0.237, 0, w + 0.13, 0.494, d + 0.13, 0x7c6865)
    for (let i of [-1, 1])
      for (let j of [-1, 1]) b.box(i * (w / 2 - 0.079), high / 2, j * (d / 2 - 0.07), 0.18, high, 0.19, wood)
    for (const y of [0.58, high - 0.264]) b.box(0, y, 0, w + 0.121, 0.134, d + 0.121, trim)
    frontDoor(b, f, w, d)
    for (const i of [-1, 1])
      for (let j = 0; j < 3; j++) {
        const z = j * d * 0.285 - d * 0.28
        b.box(i * (w / 2 + 0.026), 1.455, z, 0.107, 1.272, 0.82, trim)
        f.box(i * (w / 2 + 0.083), 1.455, z, 0.028, 1.06, 0.662, 0xffd988)
        b.box(i * (w / 2 + 0.113), 1.6, z, 0.04, 0.058, 0.73, wood).box(
          i * (w / 2 + 0.113),
          1.52,
          z,
          0.04,
          1.072,
          0.045,
          wood,
        )
      }
    const roof = group(g, 0, high, 0)
    stage.roofs.push({ x: o.x, z: o.z, g: roof })
    const rb = new Batch(roof)
    for (let j of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const dx = (d + 0.75) / 20
        rb.box(
          0,
          (9 - i) * 0.139,
          j * (i + 0.45) * dx,
          w + 0.44,
          0.215,
          dx + 0.076,
          modcolor(hue, (i % 2 ? 0.91 : 1.06) - j * 0.06),
        )
        if (i > 1 && i % 3 === 1)
          for (let n = -3; n <= 3; n++)
            rb.box(
              n * 0.55,
              0.117 + (9 - i) * 0.139,
              j * (i + 0.38) * dx,
              0.314,
              0.015,
              dx * 0.78,
              modcolor(hue, 1.27),
            )
      }
      rb.box(0, -0.059, j * (d / 2 + 0.387), w + 0.59, 0.194, 0.125, bark)
      for (let i = 0; i < 8; i++)
        rb.box(j * w * 0.479, 0.072 + i * 0.128, 0, 0.13, 0.135, d * (0.96 - 0.12 * i), tint)
      rb.stick([j * (w * 0.5 + 0.18), 1.404, 0], [j * (w * 0.5 + 0.18), -0.025, d * 0.5 + 0.43], 0.145, wood)
    }
    rb.box(0, 1.408, 0, w + 0.645, 0.177, 0.296, trim)
    rb.box(-w * 0.26, 1.17, -0.49, 0.443, 1.614, 0.57, 0x90544b).box(
      -w * 0.26,
      1.982,
      -0.49,
      0.565,
      0.158,
      0.675,
      bark,
    )
    rb.finish()
    height = high + 1.54
    if (o.id === 'radio') {
      b.rod(0, high + 1.782, 0, 0.104, 3.65, 0.115, iron)
      for (let j = 0; j < 4; j++) b.box(0, high + 2.38 + j * 0.32, 0, 1.23 - j * 0.187, 0.043, 0.052, white)
      f.orb(0, high + 3.64, 0, 0.184, 0.184, 0.184, 0xfe6653)
      height += 2.1
    }
    if (['cafe', 'workshop'].includes(o.id))
      marketRoof(b, 0, 2.43, d / 2 + 0.511, w + 0.056, 1.065, o.id === 'workshop' ? 0x29828b : 0xe1593a)
    else
      sign(g, 0, high - 0.511, d / 2 + 0.192, o.label, Math.min(2.76, 0.354 * o.label.length + 0.72), 0.544)
    flower(b, w * 0.373, 0, d / 2 + 0.425, 1.14, idx % 4)
    flower(b, -w * 0.355, 0, d / 2 + 0.402, 1.05, 3)
    pool(g, 0, 0, w * 1.61, d * 1.49, 0.51)
    for (const j of [-1, 1]) halo(g, w * 0.308 * j, 1.34, d / 2 + 0.31, 1.32, 0xff9643, 0.23)
  }
  b.finish()
  f.finish({ flat: true })
  return { g, height, o }
}
const rock = 0x6b6461
export function harbor(parent, w, stage) {
  const land = group(parent),
    b = new Batch(land),
    f = new Batch(land)
  const r = randomGen(1835),
    ep = season(w)
  for (const [x, z, sx, sz] of [
    [-6.13, -0.24, 15.88, 16.21],
    [11.09, 0.05, 10.16, 14.77],
  ]) {
    b.box(x, -0.562, z, sx, 1.042, sz, rock)
    b.box(x, -0.136, z, sx + 0.04, 0.267, sz + 0.036, ep === '冬' ? 0xe6e4d0 : 0x80a456)
    for (const a of [-1, 1]) {
      for (let i = 0; i < sx; i += 0.43) {
        const px = x - sx * 0.5 + i
        b.box(px, -0.58, z + a * sz * 0.501, 0.53, 1.03, r() * 0.26 + 0.32, r() > 0.55 ? 0x8b7462 : rock)
        b.box(px, -0.017, z + a * sz * 0.502, 0.48, 0.149, 0.365, 0xcbad77)
      }
      for (let i = 0; i < sz; i += 0.45) {
        const pz = z - sz * 0.5 + i
        b.box(x + a * sx * 0.497, -0.549, pz, r() * 0.26 + 0.34, 1, 0.537, 0x665955)
        b.box(x + a * sx * 0.498, -0.03, pz, 0.341, 0.17, 0.5, 0xb1a079)
      }
    }
    for (let j = 0; j < 88; j++) {
      let xx = x + (r() - 0.5) * (sx - 0.5),
        zz = z + (r() - 0.5) * (sz - 0.6)
      b.box(xx, 0.007, zz, 0.139, 0.016, 0.127, [0xa7bb51, 0x779743, 0x86ac49, 0x4d8440][j % 4])
      if (j % 3 === 1) b.ball(xx, 0.088, zz, 0.101, 0.121, 0.107, j % 2 ? 0xfcd04a : 0xfffbdb)
    }
  }
  for (const [x, z, a, c] of [
    [-6.2, -0.94, 14.8, 1.43],
    [-2.29, 2.64, 1.63, 8.7],
    [-8.24, 2.8, 1.62, 7.95],
    [-0.12, 1.46, 4.6, 1.55],
    [10.82, -0.624, 9.55, 1.53],
    [10.616, 3, 1.52, 6.57],
    [8.32, 1.48, 4.5, 1.53],
  ]) {
    b.box(x, 0.013, z, a, 0.028, c, 0xc49e6c)
    for (let iy = 0; iy < Math.floor(c / 0.45); iy++)
      for (let ix = 0; ix < Math.floor(a / 0.576); ix++)
        b.box(
          x + ix * 0.572 - a * 0.5 + 0.31 + 0.067 * (iy % 2),
          0.034 + r() * 0.01,
          z + 0.228 + iy * 0.443 - c * 0.5,
          0.535,
          0.026,
          0.413,
          modcolor(0xe2c797, 0.87 + r() * 0.17),
        )
  }
  for (let j of [-1, 1]) {
    for (let k = 0; k < 8; k++) {
      b.box(
        (j === -1 ? 1.18 : 6.88) - j * 0.237 * k,
        0.042,
        1.46,
        0.212,
        0.131,
        2.84,
        k % 2 ? 0xb46d3c : plank,
      )
    }
  }
  for (const [x, z] of [
    [-13.6, -6.9],
    [-13.4, 5.62],
    [-11.74, 5.51],
    [-9.65, 5.33],
    [-6.91, -7.47],
    [-1.98, -7.51],
    [0.71, -2.58],
    [0.32, 5.29],
    [-2.92, 6.5],
    [6.61, -5.72],
    [14.54, -5.92],
    [15.21, -4],
    [15.39, 5.64],
    [12.54, 5.1],
    [8.51, 6.57],
  ]) {
    tree(b, x, 0.02, z, 3.13 + r() * 1.41, r() < 0.45 ? 0 : 1, Math.floor(r() * 1000), ep)
    pool(land, x, z, 2.1, 1.48, 0.46)
  }
  edgeGarden(land, b, f, stage)
  // Background silhouettes beyond the navigable quay.
  for (let i = 0; i < 39; i++) {
    let x = -37 + r() * 75,
      z = -23 - r() * 29,
      h = r() * 5 + 1
    b.ball(x, -0.6, z, 4 + r() * 10, h + 2, 5 + r() * 6, 0x446477)
    b.ball(x, -0.3, z, 4 + r() * 10, h + 2.46, 5 + r() * 6, i % 2 ? 0x397572 : 0x466353)
    if (i % 2) {
      b.box(x, h * 0.55 + 0.304, z, 1.8, 1.4, 1.6, 0xf9c385)
      b.cone(x, h * 0.55 + 1.48, z, 2.36, 1.2, 2.1, 0x994038)
      for (const a of [-1, 1]) f.box(x + 0.408 * a, h * 0.55 + 0.423, z + 0.807, 0.27, 0.4, 0.1, 0xffcc66)
    }
  }
  for (const [x, z] of [
    [1, -1.64],
    [-7.78, 0.35],
    [-9.3, -2],
    [-2.35, 1.11],
    [7.52, 0.18],
    [13.37, -1.6],
    [10.36, 1.7],
  ]) {
    b.rod(x, 1.122, z, 0.091, 2.25, 0.091, iron)
    b.rod(x, 0.19, z, 0.209, 0.35, 0.21, iron)
    b.box(x, 2.245, z, 0.396, 0.094, 0.4, iron)
    b.cone(x, 2.741, z, 0.64, 0.291, 0.64, iron)
    f.box(x, 2.45, z, 0.279, 0.395, 0.276, 0xffdb7d)
    halo(land, x, 2.428, z, 1.59, 0xffb43d, 0.63)
    pool(land, x, z, 2.93, 2.737, 0.23, 0.079, 0xffad4a, true)
  }
  for (let i = 0; i < 19; i++) {
    const x = -12.97 + i * 0.765,
      py = 3.42 - Math.abs(Math.sin((i * PI) / 6)) * 0.54
    if (i) {
      const last = 3.42 - Math.abs(Math.sin(((i - 1) * PI) / 6)) * 0.54
      b.stick([x - 0.765, last, -2.82], [x, py, -2.82], 0.022, 0x252536)
    }
    f.rod(x, py - 0.187, -2.82, 0.216, 0.29, 0.21, i % 3 ? 0xffac4d : 0xffdb82)
    halo(land, x, py - 0.187, -2.82, 0.88, 0xff8848, 0.43)
  }
  b.finish()
  f.finish({ flat: true })
  const ride = group(parent, 3.99, -0.366, 1.453)
  const boat = new Batch(ride)
  boat.box(0, 0.117, 0, 1.632, 0.418, 1.353, 0xb0362a).box(0, 0.309, 0, 1.898, 0.157, 1.462, 0xf4c690)
  for (let i = -1; i <= 1; i += 2) boat.box(0.795 * i, 0.617, 0, 0.091, 0.685, 1.39, white)
  boat.box(0, 0.93, -0.452, 1.323, 1.096, 0.381, white).box(0, 0.997, -0.252, 1.18, 0.756, 0.058, 0x1d4858)
  boat.box(0, 1.49, -0.472, 1.89, 0.19, 0.751, 0xf55b33)
  boat.finish()
  stage.ride = ride
  if (['friend', 'self'].includes(w.boat.state)) {
    const m = group(parent, 3.84, -0.545, -1.348, 0.36)
    const e = new Batch(m)
    miniBoat(e, 0, 0, 0, 1.48)
    e.finish()
    stage.mini = m
  }
}
export function sea(parent, stage) {
  // A low frequency swell carries the high frequency glints. All water is local.
  const m = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, light: { value: 0 }, evening: { value: 0 } },
    vertexShader: `varying vec3 world;
 void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `varying vec3 world;uniform float light;uniform float time;uniform float evening;
 float hash(vec2 p){return fract(sin(dot(p,vec2(23.437,75.339)))*45573.364);}
 void main(){
 vec2 p=world.xz;vec2 sp=floor(vec2(p.x*4.,p.y*10.));float swell=.5+.5*sin(p.y*2.6+.37*p.x+time*.78);
 float stars=hash(sp+floor(time*1.6));
 vec3 deep=mix(vec3(.021,.052,.124),vec3(.042,.318,.49),light);
 vec3 turq=mix(vec3(.049,.136,.246),vec3(.082,.511,.604),light);
 float tide=clamp((swell+hash(floor(sp/vec2(4.,1.)))*.5)*.5,0.,1.);
 vec3 col=mix(deep,turq,tide);
 float streak=sin(p.x*1.53+p.y*.2+sin(time+p.y*7.)*.37);
 float glow=smoothstep(.88,1.,streak)*.36*smoothstep(.6,.95,stars);
 col+=vec3(.72,.383,.13)*glow*evening;
 col+=smoothstep(.97,.996,stars)*(.09+swell*.16)*vec3(.68,.87,.87);
 float mist=smoothstep(20.,74.,length(p));gl_FragColor=vec4(mix(col,vec3(.14,.23,.385),mist),1.);
 #include <colorspace_fragment>
 }`,
  })
  const water = new T.Mesh(new T.PlaneGeometry(170, 170), m)
  water.rotation.x = -PI / 2
  water.position.y = stage.open ? -0.57 : -1.42
  parent.add(water)
  stage.water = m
}

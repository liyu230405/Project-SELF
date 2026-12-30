import * as T from 'three'
import { Model } from './scenery-kit.js'
import { INK_COLORS, validateInk } from './ink.js'

// The live pier and historical screening have different sources of authority.
// Never fall back to the current island's print inside a recorded shot.
export function publicPrint(state, near) {
  if (state.place !== '码头') return null
  if (state.mode === 'play') {
    if (near !== '码头' || state.away) return null
  } else if (state.mode === 'watch') {
    if (state.direction?.kind !== 'postcard' || state.direction.activity !== '夹好明信片') return null
  } else return null
  const { edition, ink } = state.print ?? {}
  if (!Number.isSafeInteger(edition) || edition < 1 || !validateInk(ink, 32) || !ink.length) return null
  return { edition, ink }
}

// Match the 480 × 300 paper, quadratic joins, dry pigment and isolated dots
// from ink.js. Paint synchronously so a late image decode cannot resurrect
// a withdrawn print or cross a cut between two different times.
function impress(canvas, ink) {
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff9e9'
  ctx.fillRect(0, 0, 480, 300)
  ctx.lineJoin = ctx.lineCap = 'round'
  for (const { color, points } of ink) {
    ctx.save()
    ctx.fillStyle = ctx.strokeStyle = INK_COLORS[color]
    if (points.length === 1) {
      for (const [r, opacity] of [
        [5.1, 0.18],
        [3.7, 0.92],
      ]) {
        ctx.beginPath()
        ctx.arc(...points[0], r, 0, Math.PI * 2)
        ctx.globalAlpha = opacity
        ctx.fill()
      }
    } else {
      const trace = () => {
        ctx.beginPath()
        ctx.moveTo(...points[0])
        for (let i = 1; i < points.length - 1; i++) {
          const [x, y] = points[i],
            [u, v] = points[i + 1]
          ctx.quadraticCurveTo(x, y, (x + u) * 0.5, (y + v) * 0.5)
        }
        ctx.lineTo(...points.at(-1))
      }
      trace()
      for (const [w, opacity] of [
        [8, 0.16],
        [5.6, 0.81],
      ]) {
        ctx.lineWidth = w
        ctx.globalAlpha = opacity
        ctx.stroke()
      }
      ctx.setLineDash([3, 4, 10, 3, 1, 4, 6, 4])
      ctx.lineWidth = 2.7
      ctx.globalAlpha = 0.42
      ctx.translate(0.45, -0.75)
      trace()
      ctx.stroke()
    }
    ctx.restore()
  }
}

const pitch = -0.295
const face = (x, y, z) => [
  x,
  1.119 + y * Math.cos(pitch) - z * Math.sin(pitch),
  y * Math.sin(pitch) + z * Math.cos(pitch),
]
const cedar = 0xb7683e,
  teak = 0x78402b,
  brass = 0xf0ac42,
  green = 0x297876,
  ivory = 0xffe2b7

export function pierPost(material) {
  const m = new Model()
  // A separate stand on piles outside the walkable deck, clear of both the
  // rope rail and the two boarding spots on the T-shaped landing.
  for (const s of [-1, 1]) {
    m.post(teak, s * 0.566, 0.404, -0.161, 0.079, 0.124, 2.37, 9)
    m.box(cedar, s * 0.566, 0.216, -0.025, 0.13, 0.74, 0.118)
    m.rod(cedar, [s * 0.566, 0.094, -0.101], [s * 0.566, 0.494, 0.284], 0.047)
    for (let i = 0; i < 3; i++)
      m.ring(ivory, s * 0.566, 0.203 + i * 0.051, -0.161, 0.119, 0.024, Math.PI / 2, 0, 12)
  }
  m.box(teak, ...face(0, 0, -0.046), 1.62, 1.12, 0.153, 0, pitch)
  for (let i = -2; i <= 2; i++) {
    m.box(i % 2 ? 0xc78351 : 0xd99a60, ...face(0, 0.203 * i, 0.039), 1.526, 0.196, 0.053, 0, pitch)
    for (const s of [-1, 1]) m.orb(teak, ...face(s * 0.72, 0.203 * i, 0.071), 0.016)
  }
  for (const s of [-1, 1]) {
    m.soft(green, ...face(s * 0.792, 0, 0.013), 0.095, 1.145, 0.167, 0, pitch)
    m.box(ivory, ...face(0, s * 0.533, 0.017), 1.66, 0.065, 0.147, 0, pitch)
  }
  // A rain cap, shallow shelf and a pair of wooden pegs on a clothesline.
  m.soft(green, 0, 1.781, -0.156, 1.825, 0.112, 0.387, 0, 0.14)
  m.box(0x174b51, 0, 1.721, 0.012, 1.753, 0.052, 0.05)
  m.soft(cedar, 0, 0.526, 0.165, 1.743, 0.1, 0.414)
  m.box(teak, 0, 0.504, 0.365, 1.661, 0.07, 0.046)
  m.rod(ivory, face(-0.74, 0.443, 0.091), face(0.74, 0.443, 0.091), 0.013)
  for (const s of [-1, 1]) {
    m.soft(0xf7bf67, ...face(s * 0.434, 0.411, 0.119), 0.082, 0.182, 0.081, 0, pitch, s * 0.077)
    m.orb(teak, ...face(s * 0.434, 0.423, 0.163), 0.021)
  }
  // The side clip keeps the free corner down in a sea breeze.
  m.soft(0xc34c30, ...face(0.681, -0.155, 0.112), 0.162, 0.088, 0.068, 0, pitch)
  m.orb(brass, ...face(0.699, -0.155, 0.151), 0.025)
  const frame = m.mesh(material)
  frame.position.set(-1.785, 0.62, 10.828)
  frame.rotation.y = -0.127
  const paper = new T.Mesh(new T.PlaneGeometry(1.344, 0.84), new T.MeshBasicMaterial({ toneMapped: false }))
  paper.position.set(...face(0, 0, 0.078))
  paper.rotation.x = pitch
  paper.visible = false
  frame.add(paper)
  let signature = ''
  function clear() {
    signature = ''
    paper.visible = false
    const texture = paper.material.map
    if (!texture) return
    texture.dispose()
    texture.image.width = texture.image.height = 1
    paper.material.map = null
  }
  function show(print) {
    if (!print) return clear()
    const key = JSON.stringify([print.edition, print.ink])
    if (key === signature) return
    let texture = paper.material.map
    if (!texture) {
      const canvas = document.createElement('canvas')
      canvas.width = 480
      canvas.height = 300
      texture = new T.CanvasTexture(canvas)
      texture.colorSpace = T.SRGBColorSpace
      paper.material.map = texture
    }
    impress(texture.image, print.ink)
    texture.needsUpdate = true
    signature = key
    paper.visible = true
  }
  return { frame, paper, show, clear }
}

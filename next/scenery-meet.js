import * as T from 'three'

// Staging is relative to the lens. Keep Myself on the right, even across
// consecutive cuts where the person who acted changes. Both feet stay put.
const halfGap = 0.534
const facing = 1.36
const up = new T.Vector3(0, 1, 0)
const ease = T.MathUtils.smoothstep

export const meetingLayout = {
  // A lower, wider two-shot has to clear the rocks and lamps in front
  // of the doors. At the two shore locations look out to sea.
  angles: {
    工坊: 0.536,
    图书馆: 0.295,
    电台: -0.198,
    菜园: -0.235,
    灯塔: 0.53,
    面包店: 0.084,
    潮汐站: 0.549,
    海边: 2.85,
    码头: 3.067,
  },
  elevation: 0.302,
  y: 0.804,
  width: 2.31,
  height: 1.85,
  // Per person, including the hand raised between them, the package,
  // and both sides of the silhouette at the cheek and shoulder.
  samples: [
    [0, 1.48],
    [-0.29, 1.12],
    [0.29, 1.12],
    [0, 1.1],
    [-0.45, 0.94, 0.23],
    [0.45, 0.94, 0.23],
    [-halfGap, 0.68, 0.19],
    [halfGap, 0.68, 0.19],
    [0, 0.63],
    [-0.29, 0.38],
    [0.29, 0.38],
    [0, 0.11],
  ],
}

// Both marks stay in reach of the door. On the beach take half a step
// inland so the edge of the parasol clears even the tallest hairstyle.
export function meetingCenter({ name, door }) {
  return name === '海边' ? [door[0] + 0.225, door[1] - 0.355] : door
}

export function meetingMark([x, z], angle, mine) {
  const side = mine ? 1 : -1
  return [x + side * halfGap * Math.cos(angle), z - side * halfGap * Math.sin(angle), angle - side * facing]
}

// A still should show the relevant moment, including the outcome of a
// choice. Freezing every shot on its first frame would show the same offer.
const conversation = { ask: 1.12, quote: 1.38, tell: 1.64, pass: 0.92, quiet: 1.2 }
export const meetingStill = { nod: 0.735, offer: 1.48, take: 2.13, decline: 1.61, bye: 1.04, ...conversation }

// The record identifies the work but not its appearance. Show only a
// closed paper parcel. The same knot and folds turn up in each cut.
function parcel(m) {
  const paper = 0xffecb7,
    fold = 0xda9f62,
    cord = 0xc93c2c
  m.glow = 0.24
  m.soft(paper, 0, 0, 0, 0.344, 0.181, 0.312)
  for (const side of [-1, 1]) {
    m.rod(fold, [side * 0.162, 0.077, 0.156], [side * 0.072, 0.012, 0.156], 0.005)
    m.rod(fold, [side * 0.162, -0.08, 0.156], [side * 0.065, -0.009, 0.156], 0.005)
  }
  m.glow = 0.071
  m.soft(cord, 0, 0, 0, 0.036, 0.194, 0.325)
  m.soft(cord, 0, 0, 0, 0.357, 0.192, 0.033)
  for (const s of [-1, 1]) {
    m.at(0, 0.103, 0, s * 0.22, () => {
      m.rod(cord, [0, 0, 0], [s * 0.119, -0.005, 0.081], 0.011)
      m.rod(cord, [0, 0, 0], [s * 0.064, 0.051, 0], 0.013)
      m.rod(cord, [s * 0.064, 0.051, 0], [s * 0.099, 0.034, 0], 0.013)
      m.rod(cord, [s * 0.099, 0.034, 0], [s * 0.071, 0.004, 0], 0.013)
      m.rod(cord, [s * 0.071, 0.004, 0], [0, 0, 0], 0.013)
    })
  }
  m.orb(0xeb5b33, 0, 0.113, 0, 0.03, 0.024, 0.026)
}

// A folded line in my own notebook. No legible writing, new copy of
// someone's work or implication that it passed into the other hands.
function clipping(m) {
  m.glow = 0.22
  m.box(0xeaa866, 0, 0, 0, 0.382, 0.226, 0.012)
  m.box(0xfff2c3, 0, 0, -0.005, 0.378, 0.222, 0.008)
  m.box(0xc24d30, 0, 0.091, -0.01, 0.364, 0.018, 0.004)
  m.box(0xc24d30, -0.148, 0.02, -0.01, 0.009, 0.142, 0.004)
  for (let i = 0; i < 3; i++) {
    m.box(0x486069, -0.022, 0.042 - 0.046 * i, -0.011, 0.196, 0.013, 0.004)
    if (i !== 2) m.box(0x486069, 0.122, 0.042 - 0.046 * i, -0.011, 0.058, 0.013, 0.004)
  }
  m.triangle(0xf1bb65, [0.115, -0.11, -0.017], [0.19, -0.11, -0.017], [0.19, -0.044, -0.017])
}

// A finite gesture and a few beats of speech, never a loop. The listener
// doesn't mime an answer. In particular, quiet has no speech on either side.
function talking(gesture, mine, { root, body, part, head, eyes, mouth, arms, skin }) {
  const ask = mine && gesture === 'ask'
  const read = mine && gesture === 'quote'
  const tell = !mine && gesture === 'tell'
  const pass = !mine && gesture === 'pass'
  const near = mine ? 1 : -1
  // When reading, tuck the chin without leaning past the short arms.
  const pivot = read ? 0.072 : 0.224
  const paper = read && part(body, 0, 0, 0, clipping)
  const lips =
    (ask || read || tell || pass) &&
    part(head, 0, -0.099, 0.347, (m) => {
      m.orb(0x46252b, 0, 0, 0, 0.041, 0.034, 0.012)
      m.orb(0xd36a65, 0, -0.015, 0.009, 0.023, 0.011, 0.005)
    })
  const palm =
    (ask || tell || pass) &&
    part(body, 0, 0, 0, (m) => {
      m.orb(skin, 0, 0.044, 0, 0.066, 0.06, 0.038)
      m.orb(skin, near * 0.065, 0.054, -0.016, 0.024, 0.041, 0.023, 0, -0.32, -near * 0.61)
      for (const d of [-1.5, -0.5, 0.5, 1.5])
        m.orb(skin, d * 0.031, 0.101 - Math.abs(d) * 0.008, 0, 0.019, 0.046, 0.024, 0, -0.1, -d * 0.065)
    })
  const hand = new T.Vector3(),
    grip = new T.Vector3()
  function animate(t) {
    const breath = Math.sin(t * 2.32 - near * 1.09)
    const rise = ease(t, 0.15, 0.83) - ease(t, tell || read ? 2.37 : 1.82, tell || read ? 3.12 : 2.52)
    const accent = Math.sin((t - 0.84) * 7.6)
    const look = read ? ease(t, 0.2, 0.96) - ease(t, 2.05, 2.8) : 0
    const shake = pass ? 0.206 * Math.sin((t - 0.61) * 7.8) * (ease(t, 0.2, 0.57) - ease(t, 1.28, 1.79)) : 0
    const tilt = ask ? -0.132 * rise : tell ? 0.026 * accent * rise : 0
    head.rotation.set(
      -0.05 + 0.434 * look + 0.011 * breath,
      near * (0.437 - 0.211 * look) + shake,
      tilt,
      'YXZ',
    )
    head.position.set(0, pivot, 0).applyQuaternion(head.quaternion)
    head.position.y += 1.116 - pivot
    eyes.scale.y = (t + (mine ? 1.01 : 0.21)) % 4.61 > 4.49 ? 0.08 : 1
    if (gesture === 'quiet') mouth.scale.y = 0.32
    if (lips) {
      const phase = t - conversation[gesture]
      const beat = 0.57 + 0.31 * Math.cos(phase * 13) + 0.12 * Math.cos(phase * 23)
      const speak = read ? look : rise
      lips.visible = speak * beat > 0.24
      lips.scale.y = Math.max(0.01, speak * beat)
      mouth.visible = !lips.visible
    }
    if (paper) {
      paper.position.set(0.02, 0.527 + 0.114 * rise, 0.329 + 0.027 * rise)
      paper.rotation.set(0.876 + 0.108 * rise, -0.21 - 0.147 * rise, 0, 'YXZ')
    }
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1
      hand.set(s * 0.277, 0.336 + 0.004 * breath, 0.051 + 0.01 * breath)
      if (paper) {
        // Grip opposite ends of the same moving slip, including while
        // lowering it. Neither the fingers nor the paper cross the gap.
        hand
          .set(s * 0.228, -0.049, 0.002)
          .applyQuaternion(paper.quaternion)
          .add(paper.position)
      } else if (palm && s === near) {
        const y = pass ? 0.75 : ask ? 0.626 : 0.742 + 0.034 * accent
        hand.lerp(grip.set(near * 0.232, y, pass ? 0.383 : 0.36), rise)
        palm.position.copy(hand)
        palm.visible = rise > 0
        palm.scale.setScalar(Math.max(0.001, rise))
        const pitch = pass ? 0.266 : ask ? 1.433 : 1.378 - 0.088 * accent
        palm.rotation.set(pitch, near * (pass ? 0.758 : 0.172), -near * 0.087, 'YXZ')
      } else if (tell) {
        hand.lerp(grip.set(0.134, 0.521, 0.273), rise)
        hand.x += Math.sin(rise * Math.PI) * 0.059
      }
      arms[i](hand)
    }
  }
  return { root, animate }
}

export function meetingRig(gesture, mine, rig) {
  if (Object.hasOwn(conversation, gesture)) return talking(gesture, mine, rig)
  const { root, body, part, head, eyes, arms, skin } = rig
  const sign = mine ? -1 : 1
  const local = new T.Quaternion().setFromAxisAngle(up, -sign * facing)
  // One package in the pair. In a take, both people reach the same parcel
  // before the maker lets go. In a refusal only the maker ever holds it.
  const give = gesture === 'offer',
    take = gesture === 'take',
    keep = gesture === 'decline'
  const packageInShot = mine ? take : give || keep
  const gift = packageInShot && part(root, 0, 0, 0, parcel)
  if (gift) gift.quaternion.copy(local)
  // Open the near hand only for the chosen farewell. The wrist is also
  // the arm solver's target so the fingers follow the cuff as it turns.
  const palm =
    mine &&
    gesture === 'bye' &&
    part(body, 0, 0, 0, (m) => {
      m.orb(skin, 0, 0.057, 0, 0.067, 0.075, 0.047)
      m.orb(skin, -0.063, 0.057, 0.006, 0.024, 0.044, 0.032, 0, 0, 0.586)
      for (const d of [-1.5, -0.5, 0.5, 1.5])
        m.orb(skin, d * 0.029, 0.104 - Math.abs(d) * 0.009, 0, 0.022, 0.043, 0.029, 0, 0, d * -0.063)
    })
  const hand = new T.Vector3(),
    grip = new T.Vector3()
  function animate(t) {
    const breath = Math.sin(2.32 * t + sign * 1.09)
    const nod = !mine && gesture === 'nod' ? ease(t, 0.24, 0.72) - ease(t, 0.86, 1.49) : 0
    const thank = mine && keep ? ease(t, 0.21, 0.79) - ease(t, 1.84, 2.55) : 0
    const wave = palm ? ease(t, 0.14, 0.74) - ease(t, 1.91, 2.67) : 0
    const reach = ease(t, 0.18, 0.89)
    const hold = take ? (mine ? reach : 1 - ease(t, 1, 1.64)) : !mine && (give || keep) ? 1 : 0
    const draw = give ? 1 - ease(t, 0.22, 1.26) : take ? ease(t, 1.17, 2.09) : keep ? ease(t, 0.8, 1.75) : 0
    const look = take ? reach - ease(t, 2.03, 2.75) : give && !mine ? 1 - ease(t, 0.57, 1.17) : 0
    const dip = nod * 0.36 + look * 0.235 + thank * 0.195
    // Pivot at the neck rather than spinning the head about its centre.
    head.rotation.set(-0.062 + dip + 0.012 * breath, -sign * 0.503, 0.136 * sign * wave, 'YXZ')
    head.position.set(0, 0.224, 0).applyQuaternion(head.quaternion)
    head.position.y += 0.892
    const blink = (t + (mine ? 1.06 : 0.17)) % 4.61 > 4.49
    eyes.scale.y = blink ? 0.08 : 1 - nod * 0.915

    // All contacts are measured from the same origin between the two
    // people, then rotated back to each person's own shoulder coordinates.
    const x = sign * halfGap + (take ? 1 : -1) * draw * 0.159
    const y = 0.706 - 0.064 * draw + 0.032 * Math.sin(draw * Math.PI)
    const z = 0.057 + 0.074 * draw
    if (gift) gift.position.set(x, y, z).applyQuaternion(local)
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1
      hand.set(s * 0.277, 0.336 + 0.004 * breath, 0.051 + 0.01 * breath)
      if (hold) {
        grip
          .set(x - sign * (0.204 - 0.102 * draw), y - 0.117 - 0.006 * draw, z - sign * s * (0.19 + 0.008 * draw))
          .applyQuaternion(local)
        hand.lerp(grip, hold)
      } else if (thank && i) {
        // Curve around the coat hem on the way to the chest.
        hand.lerp(grip.set(0.088, 0.717, 0.239), thank)
        const arc = Math.sin(Math.PI * thank)
        hand.x += 0.049 * arc
        hand.z += 0.052 * arc
      } else if (palm && i) {
        const swing = Math.sin((t - 0.74) * 9)
        hand.lerp(grip.set(0.234, 0.909 - 0.008 * swing, 0.378 + 0.008 * swing), wave)
        palm.position.copy(hand)
        palm.visible = wave > 0
        palm.scale.setScalar(0.4 + 0.6 * wave)
        palm.rotation.set(0, -sign * facing, Math.PI * (1 - wave) + (0.501 + 0.344 * swing) * wave, 'YXZ')
      }
      arms[i](hand)
    }
  }
  return { root, animate }
}

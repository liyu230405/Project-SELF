import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { blank, COATS, freezeTree, HAIR, SKINS, STYLES } from '../next/origin.js'
import { baseWorld, startRecord } from '../next/vault.js'
import { PLACES } from '../next/world.js'
import { watchState } from '../next/scenes.js'
import { paletteFor } from '../next/scenery-village.js'
import { meetArt } from '../next/meet-art.js'

const epoch = Date.UTC(2024, 5, 1, 12)
const w = baseWorld(
  startRecord({ ...blank(epoch), name: '秋桐', date: '2024-06-01', startMinute: 600 }, epoch, 125),
)
const gestures = {
  nod: ['meeting', '如约相见', 0],
  offer: ['item', '递出一份回礼', 0],
  take: ['item', '收下回礼', -1],
  decline: ['item', '谢过心意', -1],
  bye: ['meeting', '挥手道别', -1],
}
const options = { id: 'same-page' }
function frame(pose, place = '码头', changes = {}) {
  const [kind, verb, actor] = gestures[pose]
  const target = actor === -1 ? 0 : -1
  const island = w.islands[1]
  return watchState(w, {
    id: pose === 'nod' ? 11 : 12,
    at: 3260,
    appointment: 11,
    meetingPose: pose,
    actor,
    target,
    kind,
    verb,
    island,
    place,
    ...(kind === 'item' && { item: 24 }),
    shot: { people: [actor, target], activity: verb, island, place },
    ...changes,
  })
}

function checkSVG(svg, seen = new Set()) {
  assert.match(svg, /^<svg class="meet-art".*viewBox="0 0 500 316".*<\/svg>$/s)
  assert.doesNotMatch(svg, /\b(?:NaN|undefined|Infinity)\b|<script|<image|<foreignObject|\shref=|\son\w+=/i)
  const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
  for (const key of ids) {
    assert.match(key, /^ma-[a-z0-9-]+$/)
    assert.ok(!seen.has(key))
    seen.add(key)
  }
  for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(ref))
  // Detect incomplete path commands without depending on a browser's
  // partial rendering of the valid prefix.
  const arity = { M: 2, L: 2, H: 1, V: 1, C: 6, Q: 4, T: 2, S: 4, A: 7, Z: 0 }
  for (const [, d] of svg.matchAll(/<path d="([^"]+)"/g)) {
    for (const [, cmd, numbers] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
      const count = arity[cmd.toUpperCase()]
      const args = numbers.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []
      if (count === 0) assert.equal(args.length, 0, d)
      else assert.ok(args.length && args.length % count === 0, d)
    }
  }
}

test('五个动作按在场者分左右。点头时不拿纸包，递出和谢绝时由左边的人拿着，收下才换边，道别只举本人的手', () => {
  const modes = new Set()
  for (const pose of Object.keys(gestures)) {
    const state = freezeTree(frame(pose))
    const svg = meetArt(state, options)
    checkSVG(svg)
    assert.ok(svg.includes(`data-pose="${pose}"`))
    const [left, right] = svg.slice(svg.indexOf('class="meet-other"')).split('class="meet-myself"')
    assert.match(right, /translate\(500 0\) scale\(-1 1\)/)
    assert.equal(left.includes('meet-nod'), pose === 'nod')
    assert.doesNotMatch(left, /meet-wave|meet-thanks/)
    assert.doesNotMatch(right, /meet-nod/)
    assert.equal(right.includes('meet-wave'), pose === 'bye')
    assert.equal(right.includes('meet-thanks'), pose === 'decline')
    assert.equal(left.includes('meet-parcel'), ['offer', 'decline'].includes(pose))
    assert.equal(right.includes('meet-parcel'), pose === 'take')
    const present = state.direction.kind === 'item'
    assert.equal((svg.match(/class="meet-parcel"/g) ?? []).length, +present)
    for (const color of ['#ffecb7', '#c93c2c']) assert.equal(svg.includes(color), present)
    modes.add(svg.slice(svg.indexOf('class="meet-other"')))
    assert.equal(
      meetArt(
        {
          ...state,
          look: null,
          people: state.people.map((p) => ({ ...p, name: '挥手道别' })),
          text: '旧信',
          bag: ['未送出的物品'],
          now: 940,
        },
        options,
      ),
      svg,
    )
  }
  assert.equal(modes.size, 5)
})

test('寄件、邀请、静默离开和不完整镜头不补画成赴约。次序、姿势、地点和外观都要核对', () => {
  const view = frame('offer')
  const [a, b] = view.people
  for (const input of [
    null,
    {},
    frame('nod', '住处'),
    frame('nod', '快艇'),
    frame('offer', '码头', { item: null }),
    frame('nod', '工坊', { verb: '商量见面' }),
    frame('bye', '海边', { verb: '这一面结束了' }),
    ...[
      { mode: 'play' },
      { meetingPose: null },
      { meetingPose: 'take' },
      { meetingPose: 'constructor' },
      { direction: { ...view.direction, kind: 'letter' } },
      { direction: { ...view.direction, actor: -1 } },
      { people: [b, a] },
      { people: [a, a] },
      { people: [a] },
      { people: [a, b, b] },
      { people: [null, b] },
      { people: [a, { ...b, place: '海边' }] },
      { people: [a, { ...b, activity: '写信' }] },
      { people: [a, { ...b, look: null }] },
      { people: [{ ...a, look: { ...a.look, hair: 'url(#ink)' } }, b] },
      { people: [{ ...a, look: { ...a.look, style: 6 } }, b] },
      { seed: NaN },
      { seed: 0x100000000 },
      { minute: 0.5 },
      { minute: 1440 },
      { minute: -1 },
      { island: '' },
      { weather: '未知' },
    ].map((change) => ({ ...view, ...change })),
  ])
    assert.equal(meetArt(input), '')
})

test('同一份发型、头发和肤色，分别穿各自的衣服。九处街景和当时的光线、天气、岛色可区分', () => {
  const view = frame('take')
  const prints = new Set()
  for (const [i, coat] of COATS.entries()) {
    const style = i % STYLES.length,
      hair = HAIR[i % HAIR.length],
      skin = SKINS[i % SKINS.length]
    const people = view.people.map((p) => ({
      ...p,
      look: { ...p.look, style, hair, skin, ...(p.id === -1 && { coat }) },
    }))
    const svg = meetArt({ ...view, people }, options)
    checkSVG(svg)
    for (const color of [skin, hair, coat, view.people[1].look.coat]) assert.ok(svg.includes(color))
    const isolated = meetArt(
      { ...view, people: view.people.map((p) => ({ ...p, look: { ...p.look, style } })) },
      options,
    )
    prints.add(isolated)
  }
  assert.equal(prints.size, STYLES.length)
  const still = (place, changes = {}) =>
    meetArt({ ...frame('nod', place), ...changes }, { ...options, label: '' })
  const places = PLACES.slice(1).map((place) => still(place))
  places.forEach((svg) => checkSVG(svg))
  assert.equal(new Set(places).size, PLACES.length - 1)
  for (const seed of [0, 1, 2, 3, 0xffffffff]) {
    const tint = '#' + paletteFor(seed).canopy.toString(16)
    for (const place of ['面包店', '海边']) assert.ok(still(place, { seed }).includes(tint))
  }
  const sky = new Set()
  for (const weather of ['晴朗', '海风', '小雨', '浓雾', '多云']) {
    const hours = [0, 359, 722, 1080, 1439].map((minute) => still('码头', { weather, minute }))
    assert.ok(new Set(hours).size >= 3)
    for (const svg of hours) assert.equal(svg.includes('meet-rain'), weather === '小雨')
    sky.add(hours[2])
  }
  assert.equal(sky.size, 5)
})

test('多幅手记的标签与渐变各自独立。减弱动态时无需等候，普通模式也仅水光和雨线在动', () => {
  const seen = new Set()
  const view = frame('offer')
  for (const id of [null, undefined, ' ', '_', 12, '🌊', '约 1', '约 2'])
    checkSVG(meetArt(view, { id }), seen)
  const payload = '"><script>alert(1)</script>&'
  const svg = meetArt(view, { id: payload, label: payload })
  checkSVG(svg, seen)
  assert.match(svg, /aria-label="&quot;&gt;&lt;script&gt;alert\(1\)&lt;\/script&gt;&amp;"/)
  assert.match(meetArt(view, { label: '' }), /aria-hidden="true"/)
  assert.match(meetArt(frame('decline')), /回礼留在对方手里/)
  const css = readFileSync(new URL('../next/meet-art.css', import.meta.url), 'utf8')
  assert.doesNotMatch(css.split('@media')[0], /animation:|transition:/)
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*no-preference\)/)
  assert.doesNotMatch(css, /meet-(?:other|myself|nod|wave|thanks|parcel)/)
})

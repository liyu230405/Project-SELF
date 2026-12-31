import test from 'node:test'
import assert from 'node:assert/strict'
import { shelfArt, shelfDetail, shelfItem } from '../next/shelf-art.js'
import { validBenchShot } from '../next/shelf-frame.js'
import { COATS, SKINS } from '../next/origin.js'

const look = Object.freeze({ skin: SKINS[4], coat: COATS[1] })
const still = Object.freeze({ kind: 'wood', piece: 2, mark: 1, touch: 2, beat: 'look' })
const normalize = (svg) => svg.replaceAll(/sh-\d+-/g, 'sh-')
const count = (svg, layer) => svg.split(`class="shelf-${layer}"`).length - 1
const kinds = ['wood', 'cards']
const beats = {
  look: [2, 2, 2],
  note: [1, 1, 1],
  paper: [1, null, null],
  cut: [null, 2, 2],
  check: [1, 2, 2],
  show: [0, 0, 0],
}
const pages = ['没有短线', '有一道短线', '有两道短线']
const forms = ['skiff', 'punt', 'cutter', 'toolbox']

// Strip other layers when comparing the same object across the shelf,
// a later inspection, an exhibit, and a visit by someone else.
function object(svg) {
  const start = svg.indexOf('<g class="shelf-object">')
  assert.notEqual(start, -1)
  const part = svg.slice(start)
  let depth = 0
  for (const tag of part.matchAll(/<g[ >]|<\/g>/g)) {
    depth += tag[0] === '</g>' ? -1 : 1
    if (!depth) return normalize(part.slice(0, tag.index + 4))
  }
  assert.fail('unterminated object')
}

function checkSVG(svg, used) {
  assert.match(svg, /^<svg [^>]*role="img" aria-label="[^<>"]+"[^>]*>.*<\/svg>$/s)
  assert.doesNotMatch(
    svg,
    /\b(?:NaN|Infinity|undefined)\b|<(?:text|image|use|script|title|foreignObject)|\shref=|\son\w+=/i,
  )
  const urls = [...svg.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1])
  const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
  assert.deepEqual(new Set(ids), new Set(urls))
  for (const id of ids) {
    assert.match(id, /^sh-\d+-[a-z]+$/)
    assert.ok(!used.has(id), id)
    used.add(id)
  }
  // A short path can silently drop the last finger or the pencil tip.
  const arity = { M: 2, L: 2, Q: 4, T: 2, C: 6, S: 4, A: 7, V: 1, H: 1, Z: 0 }
  for (const [, d] of svg.matchAll(/<path d="([^"]+)"/g)) {
    for (const [, verb, coords] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
      const n = arity[verb.toUpperCase()]
      const cn = coords.match(/-?(?:\d+\.?\d*|\.\d+)/g)?.length ?? 0
      assert.ok(n === 0 ? cn === 0 : cn > 0 && cn % n === 0, d)
    }
  }
}

test('两种手艺、四种实物与六个动作的 432 种组合只画 120 幅。手势、纸笔和实物短线各归其处', () => {
  const ids = new Set()
  let valid = 0
  for (const kind of kinds)
    for (let piece = 0; piece < 4; piece++) {
      const originals = [0, 1, 2].map((mark) => object(shelfItem({ kind, piece, mark })))
      for (const [beat, allowed] of Object.entries(beats))
        for (let mark = 0; mark < 3; mark++)
          for (let touch = 0; touch < 3; touch++) {
            const frame = Object.freeze({ kind, piece, beat, mark, touch })
            const svg = shelfArt(frame, look)
            const closer = shelfDetail(frame, look)
            const accepted = touch === allowed[mark]
            assert.equal(validBenchShot(frame), accepted)
            if (!accepted) {
              assert.equal(svg, '')
              assert.equal(closer, '')
              continue
            }
            valid++
            checkSVG(svg, ids)
            checkSVG(closer, ids)
            assert.match(
              svg,
              /^<svg class="shelf-art" data-beat="[a-z]+" width="520" height="260" viewBox="0 0 520 260"/,
            )
            // Moving in changes only the view, including when a later
            // check shows a different surface from an earlier decision.
            const top = kind === 'wood' && piece === 2 && beat !== 'show' ? 0 : 18
            const tighter = `width="376" height="224" viewBox="68 ${top} 376 224"`
            assert.equal(
              normalize(closer),
              normalize(svg).replace('width="520" height="260" viewBox="0 0 520 260"', tighter),
            )
            assert.equal(count(svg, 'object'), 1)
            assert.equal(object(svg), originals[mark])
            assert.equal(count(svg, 'table'), 1)
            assert.equal(count(svg, 'stroke'), mark)
            assert.ok(svg.includes(pages[mark]))
            assert.equal(count(svg, 'grip'), Number(beat !== 'show'))
            assert.equal(count(svg, 'thumb'), Number(beat !== 'show'))
            const lifting = kind === 'cards' && beat === 'look' && !mark
            assert.equal(count(svg, 'lift'), Number(lifting))
            assert.equal(count(svg, 'flip'), Number(lifting))
            assert.equal(
              count(svg, 'finger'),
              Number((beat === 'look' && !lifting) || (beat === 'check' && touch === 2)),
            )
            assert.equal(count(svg, 'compare'), Number(beat === 'check' && touch === 1))
            assert.equal(count(svg, 'slip'), Number(touch === 1))
            const hasPlan = beat === 'paper' || (beat === 'check' && touch === 1)
            assert.equal(count(svg, 'tick'), Number(beat === 'note'))
            assert.equal(count(svg, 'side-plan'), Number(hasPlan && kind === 'wood'))
            assert.equal(count(svg, 'tab-plan'), Number(hasPlan && kind === 'cards'))
            assert.equal(svg.includes(kind === 'wood' ? '侧板的朝向' : '索引卡的次序'), hasPlan)
            assert.equal(count(svg, 'pencil'), Number(['paper', 'cut', 'note'].includes(beat)))
            assert.equal(count(svg, 'joint'), Number(kind === 'wood'))
            assert.equal(count(svg, 'sail'), Number(kind === 'wood' && piece === 2))
            assert.equal(count(svg, kind === 'cards' ? 'cards' : forms[piece]), 1)
          }
    }
  assert.equal(valid, 120)
})

test('展出的实物和手里的同一件，完整图与木箱小图只画可见的边缘。木舟和工具箱不混', () => {
  const used = new Set()
  for (const compact of [false, true]) {
    const all = new Set()
    for (const kind of kinds)
      for (let piece = 0; piece < 4; piece++)
        for (let mark = 0; mark < 3; mark++) {
          const svg = shelfItem({ kind, piece, mark }, compact)
          checkSVG(svg, used)
          if (compact)
            assert.match(
              svg,
              /^<svg class="shelf-item pocket-art" width="96" height="96" viewBox="0 0 96 96"/,
            )
          else assert.match(svg, /^<svg class="shelf-item" width="384" height="200" viewBox="0 0 384 200"/)
          assert.doesNotMatch(
            svg,
            /shelf-(?:grip|thumb|pencil|hand|slip|finger|table|lift|tick|side-plan|tab-plan)|展台|纸上|翻看|对照/,
          )
          assert.equal(count(svg, 'stroke'), mark)
          assert.ok(svg.includes(pages[mark]))
          if (kind === 'wood' && piece === 3) {
            assert.match(svg, /会漂的工具箱/)
            assert.doesNotMatch(svg, /木舟|shelf-sail|shelf-cutter/)
          }
          all.add(normalize(svg))
        }
    assert.equal(all.size, 24)
  }
})

test('看见的两色来自当时手和袖口，取不到就用中性手套。展品不读取人物', () => {
  const render = (look) => normalize(shelfArt(still, look))
  const gloves = render()
  const portraits = new Set()
  for (const skin of SKINS)
    for (const coat of COATS) {
      const svg = render({ skin, coat })
      assert.ok(svg.includes(skin) && svg.includes(coat))
      portraits.add(svg)
    }
  assert.equal(portraits.size, SKINS.length * COATS.length)
  for (const bad of [
    '#ABC',
    '#222222" onload="bad',
    '#22446699',
    'red',
    'url(#hidden)',
    {
      toString() {
        throw Error('no')
      },
    },
  ]) {
    assert.equal(render({ ...look, skin: bad }), gloves)
    assert.equal(render({ ...look, coat: bad }), gloves)
  }
  const blocked = new Proxy(
    {},
    {
      getOwnPropertyDescriptor() {
        throw Error('public view read an artist')
      },
    },
  )
  const exhibit = { ...still, beat: 'show', touch: 0 }
  assert.equal(normalize(shelfArt(exhibit, blocked)), normalize(shelfArt(exhibit, look)))
  assert.equal(normalize(shelfDetail(exhibit, blocked)), normalize(shelfDetail(exhibit, look)))
})

test('镜头不读档案、住址或私纸。拒绝来自缺项、取值器或传错对象的假手势', () => {
  const paper = Object.freeze({ ...still, beat: 'note', touch: 1 })
  const partial = {
    ...paper,
    get address() {
      throw Error('private')
    },
    caption: 'private',
    note: '<script>',
    title: 'wrong',
  }
  assert.equal(normalize(shelfArt(partial, look)), normalize(shelfArt(paper, look)))
  assert.equal(normalize(shelfItem(partial)), normalize(shelfItem(paper)))
  for (const bad of [
    null,
    [],
    1,
    {},
    Object.create(paper),
    Object.assign([], paper),
    { ...paper, kind: 'constructor' },
    { ...paper, piece: -0 },
    { ...paper, piece: 1.1 },
    { ...paper, mark: '1' },
    {
      ...paper,
      get mark() {
        throw Error('no')
      },
    },
  ]) {
    assert.equal(shelfArt(bad, look), '')
    assert.equal(shelfDetail(bad, look), '')
    assert.equal(shelfItem(bad), '')
  }
  for (const bad of ['show', NaN, -0, false, null, undefined])
    assert.equal(shelfArt({ ...paper, touch: bad }, look), '')
  for (const bad of ['__proto__', 'look <script>', '', NaN, 1])
    assert.equal(shelfArt({ ...still, beat: bad }, look), '')
  assert.equal(shelfItem(paper, 'compact'), '')
})

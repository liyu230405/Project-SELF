import assert from 'node:assert/strict'
import { test } from 'node:test'
import { breadArt } from '../next/bread-art.js'
import { COATS, SKINS } from '../next/origin.js'

const look = Object.freeze({ skin: SKINS[2], coat: COATS[1] })
const still = Object.freeze({
  stage: 'serve',
  soup: 'broth',
  minute: 1101,
  place: '面包店',
  weather: '晴朗',
  look,
})
const render = (change, options = { id: 'table' }) => breadArt({ ...still, ...change }, options)
const parts = {
  serve: 'soup broth spoon steam plate piece paper thread rest rest',
  save: 'soup broth spoon steam plate hold rest tote parcel tie',
  warm: 'soup broth last spoon steam plate hold rest piece dip',
  packed: 'hold hold parcel tie',
  toast: 'unfolded thread plate piece steam rest rest',
  milk: 'unfolded thread plate piece hold milk rest',
  other: 'unfolded thread breakfast hold compost lid rest',
  late: 'unfolded thread rest compost hold piece',
}

function checkSVG(svg, seen = new Set()) {
  assert.match(
    svg,
    /^<svg class="bread-art" data-stage="[a-z]+" width="500" height="316" viewBox="0 0 500 316".*<\/svg>$/s,
  )
  assert.doesNotMatch(
    svg,
    /\b(?:NaN|Infinity|undefined)\b|<(?:text|image|script|foreignObject)|\shref=|\son\w+=/i,
  )
  const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
  for (const id of ids) {
    assert.match(id, /^br-[a-z0-9-]+$/)
    assert.ok(!seen.has(id), id)
    seen.add(id)
  }
  for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(id), id)
  // An incomplete Bézier can silently render just the start of a hand.
  const arity = { M: 2, L: 2, Q: 4, T: 2, C: 6, S: 4, A: 7, V: 1, H: 1, Z: 0 }
  for (const [, d] of svg.matchAll(/<path d="([^"]+)"/g)) {
    for (const [, command, coords] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
      const n = arity[command.toUpperCase()]
      const count = coords.match(/-?(?:\d+\.?\d*|\.\d+)/g)?.length ?? 0
      assert.ok(n === 0 ? count === 0 : count > 0 && count % n === 0, d)
    }
  }
}

test('晚饭、未开包、早饭和收拾各有两只手，最后一角只出现一次', () => {
  for (const [stage, wanted] of Object.entries(parts)) {
    const svg = render({ stage })
    checkSVG(svg)
    assert.ok(svg.includes(`data-stage="${stage}"`))
    const layers = [...svg.matchAll(/class="bread-([a-z]+)"/g)].map((m) => m[1]).sort()
    assert.deepEqual(layers, ['art', 'coast', 'boards', ...wanted.split(' ')].sort(), stage)
    if (wanted.includes('broth')) {
      const potato = render({ stage, soup: 'potato' })
      checkSVG(potato)
      assert.match(potato, /烤土豆浓汤/)
      assert.match(potato, /class="bread-potato"/)
      assert.doesNotMatch(potato, /bread-broth/)
      assert.notEqual(
        render({ stage }, { id: 0, label: '' }),
        render({ stage, soup: 'potato' }, { id: 0, label: '' }),
      )
    }
  }
})

test('晚饭不预告明早，拿着纸包也看不见里面和后来的选择', () => {
  assert.doesNotMatch(render({}), /明早|牛奶|烤脆|厨余|装进|蘸进/)
  assert.match(render({ stage: 'packed' }), /绳结还没解开/)
  const deny = () => assert.fail('read outside this exposure')
  for (const stage of Object.keys(parts)) {
    const dinner = parts[stage].includes('soup')
    const state = Object.freeze({
      ...still,
      stage,
      get soup() {
        return dinner ? 'broth' : deny()
      },
      get actor() {
        return deny()
      },
      get bag() {
        return deny()
      },
      get reason() {
        return deny()
      },
      get outcome() {
        return deny()
      },
      get detail() {
        return deny()
      },
      get people() {
        return deny()
      },
      look: Object.freeze({
        ...look,
        get hair() {
          return deny()
        },
        get name() {
          return deny()
        },
      }),
    })
    const svg = breadArt(state, { id: 'table' })
    assert.equal(svg, render({ stage }))
    if (!dinner) {
      assert.doesNotMatch(svg, /蔬菜清汤|烤土豆浓汤/)
      assert.equal(svg, render({ stage, soup: 'potato' }))
    }
  }
})

test('空标签仍画实际地点、天气、昼夜和在场者的肤色与衣袖', () => {
  const paint = (change) => render({ stage: 'milk', ...change }, { id: 'meal', label: '' })
  const places = ['住处', '面包店', '海边', '菜园', '码头']
  const weather = ['晴朗', '海风', '多云', '小雨', '浓雾']
  const minutes = [125, 360, 480, 719, 810, 1080, 1160]
  assert.equal(new Set(places.map((place) => paint({ place }))).size, places.length)
  assert.equal(new Set(weather.map((weather) => paint({ weather }))).size, weather.length)
  assert.equal(new Set(minutes.map((minute) => paint({ minute }))).size, minutes.length)
  for (const [i, coat] of COATS.entries()) {
    const skin = SKINS[i % SKINS.length]
    const svg = paint({ weather: '小雨', look: { skin, coat } })
    assert.match(svg, /class="bread-rain"/)
    assert.match(svg, /aria-hidden="true"/)
    assert.doesNotMatch(svg, /aria-label=|role=/)
    assert.ok(svg.includes(skin) && svg.includes(coat))
  }
})

test('地点、阶段、汤种和时地资料缺失时不给空白处补画', () => {
  for (const stage of ['serve', 'warm', 'save', 'toast', 'late']) {
    for (const place of ['菜园', '码头', '海边']) {
      assert.equal(render({ stage, place }), '')
    }
  }
  for (const stage of ['serve', 'warm', 'save']) {
    for (const soup of [null, undefined, 'pumpkin', 'toString', ['broth']])
      assert.equal(render({ stage, soup }), '')
  }
  for (const bad of [
    null,
    {},
    undefined,
    { ...still, stage: 'constructor' },
    { ...still, stage: ['serve'] },
  ]) {
    assert.equal(breadArt(bad), '')
  }
  for (const delta of [
    { stage: 'eat' },
    { minute: -1 },
    { minute: 1440 },
    { minute: 10.5 },
    { minute: NaN },
    { place: '岛外' },
    { weather: '雪' },
    { look: null },
    { look: { ...look, skin: ['#ffeccc'] } },
    { look: { ...look, coat: '#abccba" onload="alert(1)' } },
  ]) {
    assert.equal(render(delta), '')
  }
})

test('同页多张回看各用独立的纹理，固定 id 可重复绘制，标签不会变成节点', () => {
  const seen = new Set()
  for (const id of [undefined, undefined, '', 'auto-1', '🍞', '手', '/', '<script>alert(1)</script>']) {
    checkSVG(breadArt(still, { id }), seen)
  }
  const options = { id: '昨夜', label: `"一角" & <纸包> '` }
  const svg = breadArt(still, options)
  assert.equal(svg, breadArt(still, options))
  assert.match(svg, /role="img" aria-label="&quot;一角&quot; &amp; &lt;纸包&gt; &#39;"/)
  assert.doesNotMatch(svg, /昨夜|<纸包>/)
})

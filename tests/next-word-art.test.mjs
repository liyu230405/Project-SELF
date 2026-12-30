import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { INTERESTS } from '../next/life.js'
import { wordArt } from '../next/word-art.js'

const invite = Object.freeze({ theme: '写作', source: 137, open: false, quoted: false })
const print = (state) => wordArt(state, { id: 'the-same-print' })
const stamp = (svg) => svg.slice(svg.indexOf('class="word-stamp"'), svg.indexOf('class="word-postmark"'))

function checkSVG(svg, seen = new Set()) {
  assert.match(svg, /^<svg class="word-art".*viewBox="0 0 480 144".*<\/svg>$/s)
  assert.doesNotMatch(
    svg,
    /\b(?:NaN|Infinity|undefined)\b|<(?:script|image|text|a\b|foreignObject|button)|\s(?:href|on\w+|tabindex|data-a)=/i,
  )
  const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
  for (const id of ids) {
    assert.match(id, /^wa-[a-z0-9-]+$/)
    assert.ok(!seen.has(id), id)
    seen.add(id)
  }
  for (const [, ref] of svg.matchAll(/url\(([^)]+)\)/g))
    assert.ok(ids.includes(ref.slice(1)) && ref[0] === '#')
  // A browser can silently draw only the valid prefix of a malformed path.
  const arity = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 }
  for (const [, path] of svg.matchAll(/<path d="([^"]+)"/g)) {
    for (const [, command, values] of path.matchAll(/([a-z])([^a-z]*)/gi)) {
      const n = arity[command.toUpperCase()]
      const count = values.match(/-?(?:\d+\.?\d*|\.\d+)/g)?.length ?? 0
      assert.ok(n === 0 ? count === 0 : count > 0 && count % n === 0, path)
    }
  }
}

test('每一门兴趣各有一枚题签。只有主题与原信也能画，不看私下进展、背包、人在何处或笔记内容', () => {
  const gallery = new Set()
  for (const theme of INTERESTS) {
    const state = Object.freeze({ theme, source: 71 })
    const svg = print(state)
    checkSVG(svg)
    assert.ok(svg.includes(`data-theme="${theme}"`))
    assert.doesNotMatch(svg, /word-slip|摘句|原话|说了|送出|寄出|已读/)
    const isolated = new Proxy(
      { ...state, open: false, quoted: false },
      {
        get(target, key) {
          assert.ok(Object.hasOwn(target, key), String(key))
          return target[key]
        },
      },
    )
    assert.equal(print(isolated), svg)
    gallery.add(stamp(svg))
  }
  assert.equal(gallery.size, INTERESTS.length)
})

test('只有明确选了摘句才夹纸条。同一封信的港印、题签和折痕始终一致', () => {
  const original = print(invite)
  const crease = original.match(/<clipPath[^>]+><path d="([^"]+)L241 6Z"/)[1]
  const seal = (svg) => svg.match(/class="word-postmark" transform="([^"]+)"/)[1]
  for (const open of [false, true])
    for (const quoted of [false, true]) {
      const state = Object.freeze({ ...invite, open, quoted })
      const svg = print(state)
      checkSVG(svg)
      assert.equal(svg.includes('class="word-open"'), open)
      assert.equal(svg.includes('class="word-flap"'), !open)
      assert.equal(svg.includes('class="word-slip"'), quoted)
      assert.equal(svg.includes('夹着摘句'), quoted)
      assert.equal(svg.includes(`d="${crease}"`), true)
      assert.equal(stamp(svg), stamp(original))
      assert.equal(seal(svg), seal(original))
      assert.equal(
        print({ ...state, author: '私名', text: '私话', work: { done: true }, bag: [1], answer: '同意' }),
        svg,
      )
    }
  const another = print({ ...invite, source: invite.source + 1, open: true })
  assert.notEqual(seal(another), seal(original))
  assert.ok(!another.includes(crease))
  checkSVG(print({ ...invite, source: Number.MAX_SAFE_INTEGER }))
})

test('没有有效原信、主题或开合状态时不补画，不将字符串当成已摘录', () => {
  for (const state of [
    null,
    undefined,
    {},
    { theme: '写作' },
    { source: 1 },
    ...['', null, '装订', 'constructor', '__proto__', [], ['写作']].map((theme) => ({ ...invite, theme })),
    ...[0, -1, 1.5, NaN, Infinity, '1', null, true, 2 ** 53].map((source) => ({ ...invite, source })),
    ...[0, 1, 'true', 'false', null].flatMap((v) => [
      { ...invite, open: v },
      { ...invite, quoted: v },
    ]),
  ])
    assert.equal(wordArt(state), '')
})

test('约纸可作装饰，标签转义，多个图案的渐变、折边和纸纹只引用各自的定义。动画只在允许时短暂播放', () => {
  const seen = new Set()
  for (const id of [undefined, undefined, null, '', '🌊', '约一', '约二', 1, '1 2'])
    checkSVG(wordArt(invite, { id }), seen)
  const payload = '"><script>1</script>&'
  const svg = wordArt(invite, { label: payload, id: payload })
  checkSVG(svg, seen)
  assert.match(svg, /aria-label="&quot;&gt;&lt;script&gt;1&lt;\/script&gt;&amp;"/)
  const decorative = wordArt(invite, { label: '' })
  assert.match(decorative, /aria-hidden="true"/)
  assert.doesNotMatch(decorative, /aria-label|role="img"/)
  const css = readFileSync(new URL('../next/word-art.css', import.meta.url), 'utf8')
  assert.doesNotMatch(css.split('@media')[0], /animation:|transition:/)
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*no-preference\)/)
  assert.doesNotMatch(css, /url\(|@import|infinite/)
})

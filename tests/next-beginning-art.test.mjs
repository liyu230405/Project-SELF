import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blank, freezeTree, HAIR, SKINS, STYLES } from '../next/origin.js'
import { baseWorld, startRecord } from '../next/vault.js'
import { advance, INTERESTS } from '../next/world.js'
import { opportunityTheme } from '../next/life.js'
import { watchState } from '../next/scenes.js'
import { beginningArt } from '../next/beginning-art.js'
import { poseFor } from '../next/poses.js'

const epoch = Date.UTC(2024, 5, 1, 12)
const options = { id: 'replay' }
function start(startMinute, theme = '绘画') {
  const draft = {
    ...blank(epoch),
    name: '秋桐',
    count: 8,
    date: '2024-06-01',
    startMinute,
    interests: [theme],
  }
  return baseWorld(startRecord(draft, epoch, 1))
}
function first(w, id = 0) {
  return w.events.find((e) => e.kind === 'opportunity' && e.actor === id)
}

function checkSVG(svg, seen = new Set()) {
  assert.match(svg, /^<svg class="beginning-art".*viewBox="0 0 500 316".*<\/svg>$/s)
  assert.doesNotMatch(
    svg,
    /\b(?:NaN|undefined|Infinity)\b|<(?:text|script|foreignObject|image)|\shref=|\son\w+=/i,
  )
  for (const name of ['face', 'notebook', 'pencil', 'doodle']) {
    assert.equal(svg.split(`class="beginning-${name}"`).length, 2)
  }
  const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
  for (const id of ids) {
    assert.match(id, /^bg-[a-z0-9-]+$/)
    assert.ok(!seen.has(id))
    seen.add(id)
  }
  for (const [, key] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(key))
  // Chromium can silently display just the prefix of an unfinished path.
  const arity = { M: 2, L: 2, H: 1, V: 1, Q: 4, T: 2, C: 6, S: 4, A: 7, Z: 0 }
  for (const [, d] of svg.matchAll(/<path d="([^"]+)"/g)) {
    for (const [, cmd, coords] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
      const n = arity[cmd.toUpperCase()]
      const count = coords.match(/-?(?:\d+\.?\d*|\.\d+)/g)?.length ?? 0
      assert.ok(n === 0 ? count === 0 : count > 0 && count % n === 0, d)
    }
  }
}

test('纸上的十二种笔迹来自实际决定，和岛上给的机遇不同也照实画', () => {
  const drawings = new Set()
  for (const theme of INTERESTS) {
    const w = start(690, theme)
    const event = w.events.find(
      (e) => e.kind === 'opportunity' && e.shot.activity === '记下' + theme + '计划',
    )
    assert.ok(event, theme)
    const state = freezeTree(watchState(w, event))
    assert.equal(poseFor(state.direction.activity, state.place, state.direction.verb), 'write')
    const svg = beginningArt(state, options)
    checkSVG(svg)
    assert.ok(svg.includes(`data-theme="${theme}"`))
    assert.ok(svg.includes(`aria-label="码头，${state.weather}，另一个我低头记下${theme}计划"`))
    assert.match(svg, /class="beginning-pier"/)
    assert.doesNotMatch(svg, /class="beginning-house"/)
    assert.ok(!svg.includes(w.people[event.actor].project.title))
    const [, sketch] = svg.match(/class="beginning-doodle".*?<path d="([^"]+)"/s)
    drawings.add(sketch)
    if (theme === '绘画') assert.notEqual(opportunityTheme(w.people[event.actor]), theme)
  }
  assert.equal(drawings.size, INTERESTS.length)
})

test('住处先记下打算再熄灯。重看时不读今天的经历、姓名、原因或物品', () => {
  const w = start(120)
  const event = first(w)
  const rest = w.events.find((e) => e.actor === 0 && e.kind === 'rest')
  assert.equal(rest.at, event.at)
  assert.ok(rest.id > event.id && w.people[0].sleeping)
  const view = freezeTree(watchState(w, event))
  const svg = beginningArt(view, options)
  checkSVG(svg)
  assert.match(svg, /class="beginning-house"/)
  assert.doesNotMatch(svg, /class="beginning-pier"/)
  assert.equal(beginningArt(watchState(w, rest)), '')
  advance(w, 2 * 1440)
  assert.equal(beginningArt(watchState(w, event), options), svg)
  assert.equal(
    beginningArt(
      {
        ...view,
        look: null,
        reason: '曾经的经历',
        bag: ['手里的一件物品'],
        island: '换了名字的岛',
        people: [{ ...view.people[0], name: '别处的人', project: { theme: '编程' }, memory: ['未分享'] }],
      },
      options,
    ),
    svg,
  )
})

test('按在场者的六种发型、肤色、头发和衣服绘制。空标签下也能看出原来的时段与天气', () => {
  const w = start(690)
  const frame = watchState(w, first(w))
  const person = frame.people[0]
  const styles = new Set()
  for (const [style] of STYLES.entries()) {
    const withLook = (look) => beginningArt({ ...frame, people: [{ ...person, look }] }, options)
    const look = { ...person.look, style, skin: SKINS[style], hair: HAIR[style] }
    const svg = withLook(look)
    checkSVG(svg)
    for (const color of [look.skin, look.coat, look.hair]) assert.ok(svg.includes(color))
    assert.ok(!svg.includes(w.checkpoint.look.coat))
    styles.add(withLook({ ...person.look, style }))
  }
  assert.equal(styles.size, STYLES.length)
  const paint = (changes) =>
    beginningArt({ ...frame, weather: '晴朗', ...changes }, { ...options, label: '' })
  const skies = ['晴朗', '海风', '多云', '小雨', '浓雾'].map((weather) => paint({ weather }))
  assert.equal(new Set(skies).size, skies.length)
  assert.match(skies[3], /class="beginning-rain"/)
  assert.doesNotMatch(skies[0], /class="beginning-rain"/)
  const times = [480, 710, 1080, 1180].map((minute) => paint({ minute }))
  assert.equal(new Set(times).size, times.length)
})

test('其他事件、Myself、多人、错位、未知计划和不完整的画面均不补成第一次落笔', () => {
  const w = start(690)
  const view = watchState(w, first(w))
  const person = view.people[0]
  const change = (d) => ({ ...view, direction: { ...view.direction, ...d } })
  const changeLook = (delta) => ({ ...view, people: [{ ...person, look: { ...person.look, ...delta } }] })
  for (const bad of [
    null,
    {},
    { ...view, mode: 'play' },
    { ...view, direction: null },
    change({ kind: 'project' }),
    change({ verb: '立了新计划' }),
    change({ actor: 1 }),
    change({ activity: '睡觉' }),
    ...[-1, 8, 0.5, '0'].map((actor) => ({ ...change({ actor }), people: [{ ...person, id: actor }] })),
    ...[
      '记下绘画计划。',
      '记下constructor计划',
      '记下计划',
      '记下阅读计划\n',
      '记下木工计划"><script>',
      null,
    ].map((activity) => ({ ...change({ activity }), people: [{ ...person, activity }] })),
    ...[
      [],
      null,
      [person, person],
      [null],
      [{ ...person, place: '住处' }],
      [{ ...person, activity: '正在写信' }],
      [{ ...person, look: null }],
    ].map((people) => ({ ...view, people })),
    ...[
      { hair: 'url(#ink)' },
      { skin: '<script>' },
      { coat: '#fff" onclick="' },
      { style: -1 },
      { style: 1.5 },
      { style: STYLES.length },
    ].map(changeLook),
    { ...view, place: '海边', people: [{ ...person, place: '海边' }] },
    { ...view, weather: '<script>' },
    { ...view, island: '' },
    { ...view, seed: NaN },
    { ...view, seed: 0x100000000 },
    ...[-1, 0.5, 1440].map((minute) => ({ ...view, minute })),
  ])
    assert.equal(beginningArt(bad), '')
})

test('同页多份的渐变互不串色，显式标注转义，空标签只作装饰', () => {
  const w = start(690)
  const view = watchState(w, first(w))
  const ids = new Set()
  for (const id of [undefined, undefined, 'auto-1', '甲乙', '甲 乙', '"></svg><script>']) {
    const svg = beginningArt(view, { id, label: '"甲" <乙> & \'丙\'' })
    checkSVG(svg, ids)
    assert.match(
      svg,
      /focusable="false" role="img" aria-label="&quot;甲&quot; &lt;乙&gt; &amp; &#39;丙&#39;"/,
    )
  }
  const decoration = beginningArt(view, { label: '' })
  assert.match(decoration, /aria-hidden="true"/)
  assert.doesNotMatch(decoration, /aria-label|role="img"/)
})

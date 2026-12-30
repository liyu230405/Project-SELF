import assert from 'node:assert/strict'
import { test } from 'node:test'
import { INTERESTS, practice } from '../next/life.js'
import { blank } from '../next/origin.js'
import { pocketArt } from '../next/pocket-art.js'
import { baseWorld, startRecord } from '../next/vault.js'
import { act } from '../next/world.js'

const epoch = Date.UTC(2024, 5, 1, 8)

function print(item) {
  // A mark on a ruler, the maker's private story or today's island must
  // never change the illustration. Only the paper label gives provenance.
  const svg = pocketArt(
    new Proxy(item, {
      get(target, key) {
        assert.ok(['kind', 'theme', 'name', 'maker'].includes(key), 'unexpected field ' + String(key))
        return target[key]
      },
    }),
  )
  assert.equal(svg, pocketArt(item))
  assert.match(svg, /^<svg class="pocket-art" width="96" height="96" viewBox="0 0 96 96" .*<path .*<\/svg>$/s)
  assert.match(svg, /aria-hidden="true" focusable="false"/)
  assert.doesNotMatch(
    svg,
    /[\u4e00-\u9fff]|NaN|Infinity|undefined|url\(|\s(?:id|role|href|on\w+)=|<(?!\/?(?:svg|g|path|ellipse)\b)/i,
  )

  // Browsers can quietly render the valid prefix of a broken curve.
  const arity = { M: 2, L: 2, H: 1, V: 1, Q: 4, T: 2, C: 6, S: 4, A: 7, Z: 0 }
  for (const [, path] of svg.matchAll(/<path d="([^"]+)"/g)) {
    for (const [, cmd, args] of path.matchAll(/([a-z])([^a-z]*)/gi)) {
      const count = args.match(/-?(?:\d+\.?\d*|\.\d+)/g)?.length ?? 0
      const size = arity[cmd.toUpperCase()]
      assert.ok(size === 0 ? !count : count && count % size === 0, path)
    }
  }
  return svg
}

test('从开局到实地拾取、制作，九种材料有九幅图，同料的三对小作品各有自己的轮廓', () => {
  const materials = new Map()
  const finished = new Set()
  for (const theme of INTERESTS) {
    const draft = { ...blank(epoch), name: '初禾', startMinute: 480, interests: [theme] }
    const w = baseWorld(startRecord(draft, epoch, 1))
    const play = (type, options = {}) => {
      const result = act(w, { type, ...options })
      assert.ok(result.ok, result.message)
    }
    finished.add(print(w.me.bag[0]))
    const { place, material, small } = practice(theme)
    if (place !== w.me.place) play('travel', { place })
    play('collect')
    const input = w.me.bag[0]
    assert.equal(input.name, material)
    const before = print(input)
    if (materials.has(material)) assert.equal(before, materials.get(material))
    materials.set(material, before)
    play('make', { item: input.id })
    const work = w.me.bag[0]
    assert.equal(work.source, input.id)
    assert.equal(work.name, small)
    finished.add(print(work))
  }
  assert.equal(materials.size, 9)
  assert.equal(finished.size, 13)
  assert.equal(new Set([...materials.values(), ...finished]).size, 22)
})

test('不同人送的不同作品，连同后来的辑数，都只见到当面递来的同一份绸带纸包', () => {
  const parcel = print({ kind: 'work', theme: '木工', name: '浅滩小艇', maker: 0 })
  assert.match(parcel, /#ffecb7/)
  assert.match(parcel, /#c93c2c/)
  for (const theme of INTERESTS) {
    const { small, titles } = practice(theme)
    const gift = (name) => pocketArt({ kind: 'work', theme, name, maker: 7 })
    assert.equal(gift(small), parcel)
    for (const title of titles) {
      assert.equal(gift(title), parcel)
      assert.equal(gift(title + '·第12辑'), parcel)
    }
    assert.notEqual(pocketArt({ kind: 'work', theme, name: small, maker: -1 }), parcel)
  }
})

test('材料不署名，作品核对作者、主题和题名。矛盾或不完整的数据留空', () => {
  const own = { kind: 'work', theme: '航海', name: '双环绳结', maker: -1 }
  const other = { ...own, maker: 0 }
  for (const item of [
    null,
    {},
    { ...own, name: '夜渡手册' },
    { ...own, name: '一段旧缆绳', kind: 'material' },
    { ...own, name: '印着港口风景的书签' },
    { ...other, kind: 'material', name: '一段旧缆绳' },
    { ...other, name: '夜渡手册·第1辑' },
    { ...other, name: '夜渡手册·第02辑' },
    { ...other, name: '夜渡手册·第2辑<script>' },
    { ...other, name: '夜航面包' },
    ...[null, undefined, 8, -2, 1.5, '0', NaN].map((maker) => ({ ...own, maker })),
    ...['绘画', 'constructor', '__proto__', ['航海']].map((theme) => ({ ...own, theme })),
    ...['', '鲸尾书签', '双环绳结"', ['双环绳结']].map((name) => ({ ...own, name })),
  ])
    assert.equal(pocketArt(item), '')
})

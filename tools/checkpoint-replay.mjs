// Compare an actual older checkout with this simulator. Only synthetic
// data and public actions. No browser, account, save path or private input.
// Usage: node tools/checkpoint-replay.mjs PATH_TO_PREVIOUS_CHECKOUT
import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { continueRecord, pack, parseRecord, restore } from '../next/vault.js'
import { advance } from '../next/world.js'

const root = fileURLToPath(new URL('../', import.meta.url))
if (!process.argv[2] || resolve(process.argv[2]) === resolve(root))
  throw Error('请指定上一版代码所在的目录。')
const prior = (module) => import(pathToFileURL(join(resolve(process.argv[2]), 'next', module + '.js')).href)
const old = await prior('vault')
const life = await prior('world')
const { blank, sample } = await prior('origin')
const at = Date.UTC(2026, 11, 30, 8)
const later = (t) => at + 60000 * t
let runs = 0,
  days = 0,
  scenes = 0
for (const seed of [3, 10, 167, 222, 307, 4201781]) {
  for (const date of [1, 7, 91]) {
    const draft =
      seed === 10
        ? {
            ...blank(at),
            count: 2,
            name: '禾雨',
            date: '2024-06-01',
            startMinute: 480,
            interests: ['木工'],
            answers: { unwind: 0 },
          }
        : {
            ...sample(),
            name: '南枝',
            date: '2024-06-01',
            count: 2 + (seed % 3),
            startMinute: seed % 2 ? 500 : 1160,
          }
    if (seed === 167)
      Object.assign(draft, { answers: { reading: 0, unwind: 0 }, bread: 'save', marking: 'paper' })
    if (seed === 307) Object.assign(draft, { answers: { reading: 4, unwind: 4 }, bread: 'warm' })
    const book = old.startRecord(draft, at, seed)
    const first = old.baseWorld(book)
    const doIt = (action) => {
      const result = old.intervene(book, first, action)
      assert.ok(result.ok, result.message)
    }
    doIt({ type: 'collect' })
    doIt({ type: 'make', item: first.me.bag.find((x) => x.kind === 'material').id })
    old.noteScreening(book, 0, first)
    life.advance(first, date * 1440 - 480)
    const text = old.pack(book, first, later(first.min))
    const wall = later(date * 1440)
    const expected = await old.restore(old.parseRecord(text, wall), wall)
    const { world: actual, record, passed } = await continueRecord(text, wall)
    const label = `${book.rules} seed=${seed}, day=${date}`
    assert.equal(passed, 480, label)
    assert.ok(isDeepStrictEqual(expected, actual), 'different past after opening ' + label)
    assert.ok(isDeepStrictEqual(book.log, record.log), 'changed actions ' + label)
    assert.ok(isDeepStrictEqual(book.draft, record.draft), 'changed shared history ' + label)
    scenes += actual.seq
    advance(actual, 1440)
    const next = later(actual.min)
    const loaded = await restore(parseRecord(pack(record, actual, next), next), next)
    assert.ok(isDeepStrictEqual(loaded, actual), 'different future on repeat ' + label)
    runs++
    days += date
    console.log('✓', label)
  }
}
console.log({ runs, days, scenes })

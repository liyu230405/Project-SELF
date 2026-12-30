import test from 'node:test'
import assert from 'node:assert/strict'
import { sample, checkDraft, blank } from '../next/origin.js'
import { turnInk } from '../next/ink.js'
import { DEMO_INK } from '../next/sketches.js'
import {
  startRecord,
  baseWorld,
  intervene,
  parseRecord,
  pack,
  restore,
  holdPencil,
  markFrame,
  vault,
  PREFIX,
  DRAFT,
} from '../next/vault.js'
import { playState, watchState, reels } from '../next/scenes.js'
import { programme } from '../next/cinema.js'
import { advance, visibleEvents } from '../next/world.js'
import { pinPrint, pullPrint, addLines } from '../next/postcards.js'
import { DAY } from '../next/events.js'

const date = '2023-01-01'
const epoch = Date.UTC(2026, 10, 1)
const at = (min) => epoch + min * 60000
const stroke = () => [
  {
    color: 4,
    points: [
      [300, 100],
      [240, 25],
      [100, 30],
    ],
  },
]
const draw = (version = 0) => ({ type: 'drawCard', version, turn: true, strokes: stroke() })
const setup = () => {
  const r = startRecord({ ...sample(), date }, epoch, 4201781)
  const w = baseWorld(r)
  return { r, w }
}

test('出发画纸可空可画，旧草稿不会冒出默认笔迹，示例不能改变下一次新建的底稿', () => {
  const d = blank(epoch)
  assert.deepEqual(d.ink, [])
  const old = { ...d, date, name: '未留画' }
  delete old.ink
  const record = startRecord(old, epoch, 1)
  assert.deepEqual(baseWorld(record).me.card.ink, [])
  const a = sample()
  a.ink[0].points[0][1] = 270
  assert.deepEqual(sample().ink, DEMO_INK)
  for (const ink of [null, '', {}, Array(9).fill(stroke()[0]), [{ color: 2, points: [[481, 0]] }]]) {
    assert.throws(() => checkDraft({ ...d, ink }))
  }
})

test('铅笔草稿经历八小时离线与恢复，原件不变，主动收好后才写进时间线', async () => {
  const { r, w } = setup()
  const before = structuredClone(w)
  const lines = stroke()
  holdPencil(r, w, true, lines)
  lines[0].points[0][0] = 66
  assert.deepEqual(r.pencil, draw())
  assert.equal(r.log.length, 0)
  assert.deepEqual(w, before)
  const b = parseRecord(pack(r, w, epoch), at(480))
  const waiting = await restore(b, at(480))
  assert.deepEqual(waiting, advance(before, 480))
  assert.deepEqual(waiting.me.card.ink, DEMO_INK)
  assert.ok(!intervene(b, waiting, draw(1)).ok)
  assert.deepEqual(b.pencil, draw())
  assert.ok(intervene(b, waiting, b.pencil).ok)
  assert.ok(!('pencil' in b))
  assert.equal(b.log.length, 1)
  assert.deepEqual(waiting.me.card.ink, [...turnInk(DEMO_INK), ...stroke()])
  const loaded = parseRecord(pack(b, waiting, at(480)), at(480))
  assert.deepEqual(await restore(loaded, at(480)), waiting)
  holdPencil(b, waiting, false, stroke())
  holdPencil(b, waiting, false, [])
  assert.equal(b.pencil, undefined)
})

test('拒收越权、超长、越界、跨版或挂在其他动作上的笔迹，不会改变档案或世界', () => {
  const { r, w } = setup()
  const before = structuredClone(w)
  const invalid = [
    { ...draw(), turn: 'yes' },
    { ...draw(), target: 0 },
    { ...draw(), actor: 1 },
    { ...draw(), strokes: [{ color: 1, points: [[1, 301]] }] },
    { ...draw(), strokes: [{ color: 2, points: Array(65).fill([1, 1]) }] },
    { ...draw(), strokes: [] },
    { ...draw(), strokes: Array(25).fill(stroke()[0]) },
    { ...draw(), strokes: [{ ...stroke()[0], path: 'fake' }] },
    { type: 'issueCard', title: '字'.repeat(25), version: 0 },
    { type: 'issueCard', title: '换\n行', version: 0 },
    { type: 'issueCard', target: 1, title: '画', version: 0 },
    { type: 'issueCard', title: '画', version: -1 },
    { type: 'copyCard', edition: 0 },
    { type: 'copyCard', edition: '1' },
    { type: 'pullCard', edition: 1, version: 1 },
    { type: 'collect', strokes: stroke() },
  ]
  for (const action of invalid) {
    assert.throws(() => intervene(r, w, action), action.type)
    assert.throws(() => parseRecord(JSON.stringify({ ...r, log: [{ min: 0, action }] }), epoch), action.type)
  }
  for (const pencil of [null, draw(1), { type: 'collect' }, { ...draw(), version: '0' }]) {
    assert.throws(() => parseRecord(JSON.stringify({ ...r, pencil }), epoch))
  }
  const log = Array.from({ length: 25 }, (_, i) => ({ min: 0, action: draw(i) }))
  assert.throws(() => parseRecord(JSON.stringify({ ...r, log }), epoch))
  assert.equal(r.log.length, 0)
  assert.deepEqual(w, before)
})

test('历史画面只呈现事件里夹出的那版。看过、放书签和试图改返回值都不带来摹本或通信地址', () => {
  const { r, w } = setup()
  const p = w.people[0]
  const hidden = addLines(w, p, true, stroke(), '在纸上添几笔。')
  const issue = pinPrint(w, p, '第一次')
  const first = structuredClone(p.card.board)
  const privateWork = addLines(w, p, true, stroke(), '第二次落笔。')
  const another = pinPrint(w, p, '第二次')
  pullPrint(w, p)
  const before = structuredClone(w)
  const frames = programme(w, p.id).paper
  const view = (id) =>
    watchState(
      w,
      frames.find((f) => f.id === id),
    )
  assert.equal(view(hidden.id).print, null)
  assert.equal(view(privateWork.id).print, null)
  assert.equal(view(issue.id).print.edition, issue.id)
  assert.deepEqual(view(issue.id).print.ink, first.ink)
  assert.notDeepEqual(view(another.id).print.ink, first.ink)
  assert.deepEqual(Object.keys(view(issue.id).print).sort(), ['edition', 'ink'])
  assert.equal(playState(w, false).print, null)
  const own = visibleEvents(w)
  assert.ok(!own.some((e) => e.kind === 'postcard'))
  const clip = frames.find((f) => f.id === issue.id)
  markFrame(r, 0, clip.id)
  clip.print.ink[0].color = 4
  assert.deepEqual(w, before)
  assert.deepEqual(w.me.card.prints, [])
  assert.deepEqual(w.me.known, [])
  assert.deepEqual(r.log, [])
})

test('九十天后可追回故事的第一张公开画，打开观片目录不修改存档或当事人记忆', async () => {
  const { r, w } = setup()
  advance(w, DAY)
  const frame = w.people.flatMap((p) => reels(w, p.id)).find((e) => e.print)
  assert.ok(frame)
  advance(w, 89 * DAY)
  const before = pack(r, w, at(90 * DAY))
  const later = programme(w, frame.actor).paper.find((s) => s.id === frame.id)
  assert.deepEqual(later, frame)
  assert.equal(pack(r, w, at(90 * DAY)), before)
  const restored = await restore(parseRecord(before, at(90 * DAY)), at(90 * DAY))
  assert.deepEqual(restored, w)
})

test('增加候船草图后使用独立草稿键，早期 v2 草稿仍然能只读取回', () => {
  const previous = PREFIX + 'draft'
  assert.notEqual(previous, DRAFT)
  const d = sample()
  delete d.ink
  const text = JSON.stringify({ at: epoch, revision: 'd'.repeat(24), data: d })
  const map = new Map([[previous, text]])
  const db = vault({
    get length() {
      return map.size
    },
    key: (i) => [...map.keys()][i],
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value),
    removeItem: (key) => map.delete(key),
  })
  assert.equal(db.list()[0].id, 'v2.draft')
  assert.equal(db.readDraft(), null)
  assert.deepEqual(db.oldDraft('v2.draft').data, d)
  assert.throws(() => db.discardBad('v2.draft', text))
  db.saveDraft({ ...d, ink: stroke() }, null)
  assert.deepEqual(db.readDraft().data.ink, stroke())
  assert.equal(map.get(previous), text)
})

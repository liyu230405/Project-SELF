import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DAY } from '../next/events.js'
import { turnInk, validateInk } from '../next/ink.js'
import { blank, seal } from '../next/origin.js'
import { EXTRA_INK, localPrint, myAlbum, takePrint } from '../next/postcards.js'
import { baseWorld, intervene, pack, parseRecord, restore, startRecord } from '../next/vault.js'
import { act, advance, createWorld, sceneAt, visibleEvents, who } from '../next/world.js'

const epoch = Date.UTC(2025, 2, 1)
const stroke = (color = 3) => ({ color, points: [[96, 150], [208, 69], [386, 146]] })
const draw = (color, version = 0) => ({ type: 'drawCard', version, turn: false, strokes: [stroke(color)] })
const issue = (version = 1) => ({ type: 'issueCard', version, title: '一片云' })
const pull = edition => ({ type: 'pullCard', edition })
const copy = edition => ({ type: 'copyCard', edition })
const travel = (island, place = '码头') => ({ type: 'travel', island, place })

function draft(count = 2) {
  return {
    ...blank(epoch), name: '阿望', date: '2024-09-12', startMinute: 600, count,
    interests: ['绘画', '阅读'], values: ['创造', '好奇'], overrides: { risk: 70, novelty: 80, social: 85 },
  }
}

function fresh(seed = 1, changes = {}) {
  const { checkpoint, starts } = seal({ ...draft(), ...changes }, seed)
  return createWorld(checkpoint, starts, seed)
}

function perform(w, action) {
  const result = act(w, action)
  assert.ok(result.ok, action.type + ' / ' + result.message)
  return result.outcome
}

function reject(w, ...actions) {
  const before = structuredClone(w)
  for (const action of actions) {
    assert.equal(act(w, action).ok, false, JSON.stringify(action))
    assert.deepEqual(w, before)
  }
}

function posted(seed, color = 4) {
  const w = fresh(seed)
  perform(w, draw(color))
  perform(w, issue())
  return w
}

test('同一底稿分给每个人，翻转和续画只改自己的原件，不能透过相册或笔迹引用改图', () => {
  const ink = [stroke()]
  const w = fresh(1, { ink, count: 8 })
  const cards = [w.me, ...w.people].map(p => {
    assert.equal(p.card.owner, p.id)
    assert.equal(p.card.version, 0)
    assert.deepEqual(p.card.ink, ink)
    return p.card
  })
  const points = [ink, w.checkpoint.ink, ...cards.map(c => c.ink)].map(lines => lines[0].points[0])
  assert.equal(new Set(points).size, points.length)
  const next = { ...draw(1), turn: true }
  perform(w, next)
  next.strokes[0].points[0][0] = 0
  const album = myAlbum(w)
  album.first.pop()
  album.ink.at(-1).color = 0
  assert.deepEqual(w.me.card.ink, [...turnInk(ink), stroke(1)])
  assert.ok(w.me.card.turned)
  assert.deepEqual(w.checkpoint.ink, ink)
  for (const p of w.people) assert.deepEqual(p.card.ink, ink)
  reject(w, next, issue(0), { ...draw(3, 1), target: 1 }, { ...issue(), actor: 0 })
  perform(w, { ...draw(0, 1), strokes: Array.from({ length: EXTRA_INK - 1 }, () => stroke()) })
  assert.equal(w.me.card.left, 0)
  reject(w, { ...draw(1, 2), turn: true })
})

test('允许大家都留白。没有人的画纸必须被画满或公开', () => {
  const w = fresh(12, { overrides: {}, interests: [], values: [] })
  reject(w, issue(0))
  advance(w, 3 * DAY)
  for (const p of [w.me, ...w.people]) {
    assert.deepEqual(p.card.ink, [])
    assert.equal(p.card.version, 0)
    assert.equal(p.card.board, null)
    if (p !== w.me) assert.equal(p.card.phase, 'settled')
  }
})

test('只能在自己码头夹画和撤画。续画不覆盖旧摹本，过时的操作不能撤下新版', () => {
  const w = posted(1)
  const first = localPrint(w)
  const initial = structuredClone(w.me.card.board)
  first.ink[0].points.length = 0
  assert.deepEqual(w.me.card.board, initial)
  reject(w, issue(), copy(first.edition), { ...pull(first.edition), target: 0 })
  perform(w, draw(0, 1))
  assert.deepEqual(w.me.card.board, initial)
  perform(w, { type: 'stepAway', x: 3, z: 1 })
  assert.equal(localPrint(w), null)
  reject(w, issue(2), pull(first.edition), draw(0, 2))
  perform(w, travel(w.people[0].island))
  reject(w, issue(2), pull(first.edition))
  perform(w, travel(w.me.home))
  perform(w, issue(2))
  const second = localPrint(w)
  assert.notEqual(second.edition, first.edition)
  assert.equal(second.version, 2)
  assert.deepEqual(second.ink, w.me.card.ink)
  reject(w, pull(first.edition))
  perform(w, pull(second.edition))
  assert.equal(localPrint(w), null)
  assert.deepEqual(w.me.card.ink, second.ink)
})

test('只能在当地带走在版摹本。换版后可再取一次，带走两张也没有通信地址', () => {
  const w = advance(fresh(), DAY)
  const host = w.people[1]
  const first = structuredClone(host.card.board)
  const bag = structuredClone(w.me.bag)
  reject(w, copy(first.edition))
  perform(w, travel(host.island, '海边'))
  assert.equal(localPrint(w), null)
  reject(w, copy(first.edition))
  perform(w, travel(host.island))
  assert.equal(localPrint(w).held, false)
  reject(w, { ...copy(first.edition), actor: 0 }, { ...copy(first.edition), target: 1 })
  perform(w, { type: 'stepAway', x: 1, z: 4 })
  reject(w, copy(first.edition))
  perform(w, travel(host.island))
  perform(w, copy(first.edition))
  assert.equal(localPrint(w).held, true)
  const kept = structuredClone(w.me.card.prints[0])
  assert.equal(sceneAt(w, kept.source).cause, null)
  assert.equal(sceneAt(w, first.edition), null)
  reject(w, copy(first.edition), pull(first.edition))
  advance(w, DAY)
  const second = localPrint(w)
  assert.ok(second.version > first.version)
  assert.equal(second.held, false)
  reject(w, copy(first.edition))
  perform(w, copy(second.edition))
  myAlbum(w).prints[1].ink.length = 0
  assert.equal(w.me.card.prints.length, 2)
  assert.deepEqual(w.me.card.prints[1], kept)
  assert.deepEqual(kept.ink, first.ink)
  assert.deepEqual(w.me.bag, bag)
  assert.deepEqual(w.me.known, [])
  assert.equal(who(w, host.id), null)
  reject(w, { type: 'write', target: host.id, text: '画很好看。' })
})

test('画纸独立于普通物品。出示版号不能赠送原件，书签仍可被拒收', () => {
  const w = fresh(1, { interests: [], values: [], overrides: { autonomy: 99 }, ink: [stroke()] })
  perform(w, issue(0))
  const paper = structuredClone(w.me.card)
  const bag = structuredClone(w.me.bag)
  const other = w.people[0]
  perform(w, travel(other.island))
  perform(w, { type: 'greet', target: other.id })
  const give = item => ({ type: 'give', target: other.id, item })
  reject(w, give(paper.board.edition), { type: 'make', item: paper.board.edition })
  assert.equal(perform(w, give(bag[0].id)), 'declined')
  assert.deepEqual(w.me.bag, bag)
  assert.deepEqual(w.me.card, paper)
  assert.deepEqual(other.bag, [])
})

test('无人到访时，夹画、换颜色或留在信封都不影响别人的决定', () => {
  const quiet = fresh()
  const red = posted(1, 1)
  const blue = posted(1, 3)
  for (const w of [quiet, red, blue]) {
    advance(w, 2 * DAY)
    assert.ok(w.people.every(p => !p.visited.includes(w.me.home)))
  }
  // Posting two extra events shifts later event numbers, not anyone's actions.
  const choices = w => visibleEvents(w, 'all').filter(e => e.actor !== -1)
    .map(({ at, actor, island, place, kind, verb, detail }) => ({ at, actor, island, place, kind, verb, detail }))
  assert.deepEqual(choices(quiet), choices(red))
  assert.deepEqual(red.people, blue.people)
})

test('同一趟开放日，两位访客都路过码头，一人放下，另一人带走。重挂同版不重抽决定', () => {
  const w = posted(8)
  const [passerby, reader] = w.people
  const edition = w.me.card.board.edition
  const lastLanding = Math.max(...w.people.map(p => p.routine.outing.at))
  const departure = reader.routine.outing.end
  advance(w, lastLanding)
  for (const p of w.people) {
    assert.equal(p.location, w.me.home)
    assert.equal(p.card.seen[-1], 1)
  }
  assert.deepEqual(passerby.card.prints, [])
  const kept = structuredClone(reader.card.prints[0])
  assert.equal(kept.edition, edition)
  perform(w, pull(edition))
  perform(w, { ...issue(), title: '改了题名' })
  const reissue = localPrint(w)
  assert.notEqual(reissue.edition, edition)
  assert.equal(reissue.version, kept.version)
  advance(w, departure - w.min)
  assert.equal(reader.place, '码头')
  assert.equal(takePrint(w, reader, reissue.edition), null)
  assert.deepEqual(reader.card.prints, [kept])
  assert.deepEqual(passerby.card.prints, [])
  assert.ok(!passerby.card.prompt && !passerby.card.borrowed)
  assert.deepEqual(w.me.known, [])
})

test('借色来自亲手带回的那一版。撤下后换色，不会隔海改写旧画和后续选择', () => {
  const red = posted(4, 1)
  const blue = posted(4, 3)
  for (const w of [red, blue]) advance(w, w.people[1].routine.outing.at - 1)
  assert.deepEqual(red.people, blue.people)
  const before = structuredClone(red.people[1].card.ink)
  assert.ok(before.length > 0)
  for (const [w, color] of [[red, 1], [blue, 3]]) {
    advance(w, 1)
    const visitor = w.people[1]
    const held = structuredClone(visitor.card.prints[0])
    const pickup = sceneAt(w, held.source, visitor.id)
    assert.equal(pickup.place, '码头')
    assert.equal(pickup.island, w.me.home)
    assert.equal(held.takenAt, w.min)
    assert.equal(held.owner, -1)
    assert.deepEqual(held.ink, [stroke(color)])
    assert.equal(sceneAt(w, held.source), null)
    perform(w, pull(held.edition))
    perform(w, draw(5, 1))
    perform(w, issue(2))
    advance(w, DAY)
    const card = visitor.card
    assert.deepEqual(card.prints.find(p => p.source === held.source), held)
    assert.equal(card.borrowed, held.source)
    const drawing = sceneAt(w, card.source, visitor.id)
    assert.equal(drawing.cause, held.source)
    assert.equal(drawing.island, visitor.island)
    assert.ok(drawing.at > held.takenAt)
    assert.deepEqual(card.ink.slice(0, before.length), before)
    const additions = card.ink.slice(before.length)
    assert.ok(additions.length && additions.every(line => line.color === color))
    assert.deepEqual(w.me.known, [])
  }
  assert.deepEqual(red.people[0], blue.people[0])
  assert.deepEqual(red.people[1].card.ink.map(s => s.points), blue.people[1].card.ink.map(s => s.points))
})

for (const count of [2, 8]) {
  test(count + ' 位自己经过九十天，原件、摹本与借色来历仍在，分段读档与整段推进一致', async () => {
    const record = startRecord(draft(count), epoch, 1)
    const w = baseWorld(record)
    const play = action => {
      const result = intervene(record, w, action)
      assert.ok(result.ok, result.message)
    }
    play(draw(4))
    play(issue())
    const original = structuredClone(w.me.card.board)
    advance(w, DAY)
    play(travel(w.people[0].island))
    play(copy(localPrint(w).edition))
    play(travel(w.me.home))
    // Wait through at most one rotation of the public open days. Nobody is
    // required to visit our pier on the same day in both populations.
    const taken = () => w.people.some(p => p.card.prints.some(x => x.edition === original.edition))
    while (!taken() && w.min < w.islands.length * DAY) advance(w, DAY)
    assert.ok(taken())
    play(pull(original.edition))
    const everyone = [w.me, ...w.people]
    const early = structuredClone(everyone.map(p => p.card))
    const milestones = w.events.filter(e => e.kind === 'postcard' && e.milestone && e.actor !== -1)
    assert.ok(early[0].prints.length && early.some(c => c.borrowed))
    const now = epoch + w.min * 60000
    const saved = parseRecord(pack(record, w, now), now)
    advance(w, 90 * DAY - w.min)
    assert.deepEqual(await restore(saved, epoch + 90 * DAY * 60000), w)
    assert.equal(w.me.card.board, null)
    assert.deepEqual(w.me.known, [])
    assert.ok(w.events.every(e => e.at > saved.min))
    for (const e of milestones) assert.ok(sceneAt(w, e.id, 'all'), '找不到明信片事件 ' + e.id)
    const editions = new Map([[original.edition, original]])
    for (const p of w.people) {
      for (const print of p.card.issued ?? []) {
        assert.equal(print.owner, p.id)
        assert.ok(!editions.has(print.edition))
        editions.set(print.edition, print)
      }
    }
    for (const [i, p] of everyone.entries()) {
      const c = p.card
      assert.equal(c.owner, p.id)
      assert.ok(validateInk(c.ink, 32))
      assert.equal(c.left + c.ink.length, EXTRA_INK + w.checkpoint.ink.length)
      const before = early[i]
      assert.ok(c.version >= before.version)
      assert.deepEqual(c.ink.slice(0, before.ink.length),
        c.turned === before.turned ? before.ink : turnInk(before.ink))
      for (const old of before.prints) assert.deepEqual(c.prints.find(x => x.source === old.source), old)
      for (const old of before.issued ?? []) assert.deepEqual(editions.get(old.edition), old)
      if (c.board) assert.deepEqual(c.board, editions.get(c.board.edition))
      assert.equal(new Set(c.prints.map(x => [x.owner, x.version].join('/'))).size, c.prints.length)
      for (const { takenAt, source, ...print } of c.prints) {
        assert.notEqual(print.owner, p.id)
        assert.ok(takenAt >= print.at && source > print.edition)
        assert.deepEqual(print, editions.get(print.edition))
      }
      if (before.borrowed) {
        assert.equal(c.borrowed, before.borrowed)
        assert.equal(sceneAt(w, c.borrowed, p.id)?.actor, p.id)
        assert.equal(sceneAt(w, before.source, p.id)?.cause, c.borrowed)
      }
    }
  })
}

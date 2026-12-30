import test from 'node:test'
import assert from 'node:assert/strict'
import { localPages, myPages, references, rereadPage, savedLine, validClipping } from '../next/bulletin.js'
import { MEETING } from '../next/editions.js'
import { DAY, sceneAt, visibleEvents } from '../next/events.js'
import { programme } from '../next/cinema.js'
import { blank } from '../next/origin.js'
import { currentVisit } from '../next/reunion.js'
import {
  baseWorld,
  startRecord,
  restore,
  continueRecord,
  pack,
  intervene,
  parseRecord,
} from '../next/vault.js'
import { advance, act } from '../next/world.js'

const epoch = Date.UTC(2024, 5, 1, 9)
const now = (w) => epoch + w.min * 60000
function state(w, r) {
  const play = (type, values = {}) => {
    const result = intervene(r, w, { type, ...values })
    assert.ok(result.ok, result.message)
    return result
  }
  const refuse = (type, values = {}) => {
    const old = structuredClone(w)
    const n = r.log.length
    const result = intervene(r, w, { type, ...values })
    assert.equal(result.ok, false)
    assert.equal(r.log.length, n)
    assert.deepEqual(w, old)
  }
  const check = async () => {
    const raw = pack(r, w, now(w))
    const copy = await restore(parseRecord(raw, now(w)), now(w))
    assert.deepEqual(copy, w)
    assert.ok(!raw.includes('excerpt') && !raw.includes('clipping'))
  }
  return { r, w, play, refuse, check }
}

function start(seed = 1, wood = false, visit = true) {
  const d = { ...blank(epoch), name: '初冬', date: '2024-06-01', startMinute: 540, count: 2 }
  if (wood) {
    Object.assign(d, {
      interests: ['木工'],
      values: ['安稳', '亲密', '助人'],
      count: 4,
      custom: true,
      answers: { receiver: 1 },
      overrides: { social: 95, empathy: 94, autonomy: 15, novelty: 0, risk: 90, persistence: 50 },
    })
    for (const b of d.branches) b.opportunity = d.branches[0].opportunity
  }
  const r = startRecord(d, epoch, seed)
  const w = baseWorld(r)
  const story = state(w, r)
  if (visit) {
    for (const p of w.people) {
      story.play('travel', { island: p.island, place: '码头' })
      story.play('seek')
      story.play('write', { target: p.id, text: '我是初冬，写来问个好。' })
      advance(w, 3)
    }
    story.play('travel', { island: w.me.home, place: '码头' })
  }
  return story
}

test('来信只给书名和去处，翻页和摘句都要在原岛，过了半年仍是当初写的字', async () => {
  const { w, play, refuse, check } = start()
  advance(w, 7 * DAY)
  const [ref] = references(w, 1)
  assert.equal(ref.title, '涨潮提醒器')
  const page = structuredClone(w.notices.find((p) => p.id === ref.id))
  const published = sceneAt(w, ref.id, 'all')
  assert.equal(page.author, 1)
  assert.equal(ref.message, sceneAt(w, ref.letter).detail)
  assert.equal(sceneAt(w, ref.letter).cause, null)
  assert.equal(sceneAt(w, ref.id), null)
  assert.equal(sceneAt(w, ref.letter, 'all').cause, published.id)
  assert.deepEqual(Object.keys(ref).sort(), [
    'at',
    'by',
    'id',
    'island',
    'letter',
    'message',
    'posted',
    'read',
    'target',
    'title',
  ])
  const read = { item: ref.id },
    copy = { target: 1, page: ref.id, line: 0, replace: 0 }
  const snapshot = structuredClone(w)
  programme(w, 1)
  assert.deepEqual(w, snapshot)
  assert.deepEqual(localPages(w), [])
  assert.equal(rereadPage(w, ref.id), null)
  refuse('readPage', read)
  refuse('copyLine', copy)
  advance(w, 176 * DAY)
  assert.equal(
    w.notices.some((n) => n.id === ref.id),
    false,
  )
  assert.deepEqual(references(w, 1), [ref])
  play('travel', { island: page.island, place: '面包店' })
  refuse('readPage', read)
  play('travel', { place: '图书馆' })
  const others = structuredClone(w.people)
  assert.deepEqual(localPages(w).filter((p) => p.id === ref.id).length, 1)
  refuse('copyLine', copy)
  play('readPage', read)
  refuse('readPage', read)
  const detail = rereadPage(w, ref.id)
  assert.equal(detail.excerpt, page.excerpt)
  assert.equal(detail.clip.lines.length, 2)
  assert.equal(detail.clip.lines.join(''), page.excerpt)
  assert.ok(!('serial' in detail) && !('serial' in detail.clip))
  const text = detail.clip.lines[0]
  detail.clip.lines[0] = '换一行字'
  play('stepAway', { x: 1, z: 1 })
  assert.equal(rereadPage(w, ref.id), null)
  refuse('copyLine', copy)
  play('travel', { place: '码头' })
  refuse('copyLine', { ...copy, target: 0 })
  assert.equal(rereadPage(w, ref.id).clip.lines[0], text)
  play('copyLine', copy)
  assert.deepEqual(w.people, others)
  const selected = savedLine(w, 1)
  assert.equal(selected.text, text)
  assert.equal(selected.posted, page.at)
  assert.equal(selected.at, w.min)
  assert.equal(selected.page, ref.id)
  assert.equal(w.me.relationships[1].clipping.serial, published.thread.serial)
  assert.equal('serial' in selected, false)
  assert.equal(sceneAt(w, selected.source, 1), null)
  assert.equal(sceneAt(w, selected.source).cause, null)
  assert.ok(visibleEvents(w, 1).every((e) => e.id !== selected.source))
  play('travel', { island: w.me.home })
  assert.equal(rereadPage(w, ref.id), null)
  assert.deepEqual(savedLine(w, 1), selected)
  refuse('copyLine', { ...copy, line: 1, replace: selected.source })
  const books = myPages(w)
  const shelf = books.find((b) => b.target === 1)
  shelf.line.text = '替别人改稿'
  shelf.letters[0].message = '重写'
  assert.deepEqual(savedLine(w, 1), selected)
  assert.equal(references(w, 1)[0].message, ref.message)
  await check()
  play('putLineBack', { target: 1, source: selected.source })
  assert.equal(savedLine(w, 1), null)
  assert.equal(references(w, 1)[0].read, true)
  refuse('putLineBack', { target: 1, source: selected.source })
  await check()
})

test('青禾两条浅滩小艇，逐字相同也要核对原作、发表时刻和手里的那一行', async () => {
  const { w, r, play, refuse, check } = start(3, true)
  advance(w, 15894 - w.min)
  play('accept', { target: 2 })
  advance(w, 16135 - w.min)
  play('travel', { island: '云角', place: '码头' })
  const [a, b] = w.notices.filter((n) => n.author === 2 && n.title === '浅滩小艇')
  assert.equal(a.excerpt, b.excerpt)
  assert.notEqual(a.at, b.at)
  assert.deepEqual([a.serial, b.serial], [3, 4])
  const one = { target: 2, page: a.id, line: 0, replace: 0 }
  const two = { ...one, page: b.id }
  play('readPage', { item: a.id })
  refuse('copyLine', two)
  play('copyLine', one)
  const first = savedLine(w, 2)
  refuse('copyLine', { ...one, replace: first.source })
  play('readPage', { item: b.id })
  refuse('copyLine', two)
  refuse('copyLine', { ...two, replace: first.source + 1 })
  play('copyLine', { ...two, replace: first.source })
  const last = savedLine(w, 2)
  assert.equal(last.text, first.text)
  assert.notEqual(last.posted, first.posted)
  assert.notEqual(last.page, first.page)
  assert.notEqual(last.source, first.source)
  refuse('putLineBack', { target: 2, source: first.source })
  refuse('putLineBack', { target: 1, source: last.source })
  refuse('copyLine', { ...one, replace: first.source })
  play('travel', { place: '工坊' })
  assert.equal(currentVisit(w, 2).subject.serial, a.serial)
  assert.equal(w.me.relationships[2].clipping.serial, b.serial)
  await check()
  const modified = JSON.parse(pack(r, w, now(w)))
  modified.log.findLast((step) => step.action.type === 'copyLine').action.replace = 0
  await assert.rejects(restore(parseRecord(JSON.stringify(modified), now(w)), now(w)))
})

test('不认识的人可以读公开页，无法抄下署名、把影片变成阅读回执或得到对方地址', async () => {
  const { w, play, refuse, check } = start(1, false, false)
  advance(w, 12 * DAY)
  const n = w.notices.find((n) => n.author >= 0)
  assert.ok(n)
  play('travel', { island: n.island, place: '图书馆' })
  play('readPage', { item: n.id })
  const page = rereadPage(w, n.id)
  assert.equal(page.by, '一位岛民')
  assert.ok(!page.clip && !('author' in page))
  refuse('copyLine', { target: n.author, page: n.id, line: 0, replace: 0 })
  assert.deepEqual(references(w, n.author), [])
  assert.equal(savedLine(w, n.author), null)
  assert.deepEqual(myPages(w), [])
  assert.deepEqual(w.me.known, [])
  await check()
})

test('接续点夹在发布和来信之间，原话仍是旧版的。早已寄到的信不追补', async () => {
  const first = start()
  const before = structuredClone(first.r)
  before.rules = MEETING
  for (const boundary of [4546, 4547, 4600, 5958, 5959, 5961]) {
    before.min = boundary
    before.last = epoch + boundary * 60000
    const text = JSON.stringify(before)
    const { record, world: w } = await continueRecord(text, before.last)
    const { play, refuse, check } = state(w, record)
    assert.notEqual(before.id, record.id)
    assert.deepEqual(references(w, 1), [])
    advance(w, 6000 - w.min)
    const page = w.notices.find((n) => n.author === 1 && n.at === 4547)
    const letter = w.events.find((e) => e.cause === page.id && e.target === -1)
    assert.equal(letter.at, 5959)
    assert.equal('serial' in page, boundary < 4547)
    assert.equal(page.excerpt.startsWith('开头我'), boundary >= 4547)
    const canKeep = boundary < letter.at
    assert.equal(references(w, 1).length, Number(canKeep))
    play('travel', { island: page.island })
    play('readPage', { item: page.id })
    const sheet = rereadPage(w, page.id)
    const selection = { target: 1, page: page.id, line: 0, replace: 0 }
    assert.equal(sheet.excerpt, page.excerpt)
    if (canKeep) {
      play('copyLine', selection)
      assert.equal(w.me.relationships[1].clipping.serial, 1)
      assert.equal(savedLine(w, 1).text, sheet.clip.lines[0])
    } else {
      refuse('copyLine', selection)
      assert.equal(sheet.readOnly, true)
    }
    assert.equal('serial' in page, boundary < 4547)
    assert.equal(JSON.stringify(before), text)
    await check()
  }
})

test('接续时若只剩同标题的字，允许凭新信重读原文。不能拼成另一件作品', async () => {
  const { r } = start()
  const last = epoch + 4600 * 60000
  const prior = JSON.stringify({ ...r, rules: MEETING, min: 4600, last })
  const { world: w } = await continueRecord(prior, last)
  const page = w.notices.find((n) => n.author === 1 && n.at === 4547)
  const original = w.events.find((e) => e.id === page.id)
  // Exercise lost and conflicting evidence, not a claim that these synthetic
  // deletions can be introduced by editing a save.
  for (const broken of [
    null,
    { ...original.thread, owner: 0 },
    { ...original.thread, stage: 'finish' },
    { ...original.thread, theme: '摄影' },
    { ...original.thread, title: '另一本' },
  ]) {
    const copy = structuredClone(w)
    copy.events.find((e) => e.id === page.id).thread = broken
    advance(copy, 6000 - copy.min)
    assert.equal(references(copy, 1)[0].id, page.id)
    assert.ok(act(copy, { type: 'travel', island: page.island }).ok)
    assert.ok(act(copy, { type: 'readPage', item: page.id }).ok)
    const sheet = rereadPage(copy, page.id)
    assert.equal(sheet.excerpt, page.excerpt)
    assert.equal(sheet.readOnly, true)
    assert.ok(!sheet.clip)
    assert.ok(!act(copy, { type: 'copyLine', target: 1, page: page.id, line: 0, replace: 0 }).ok)
  }
})

test('只给本次摘句的页和行编号，不能替别人改字、假装读过或删掉后来的一行', () => {
  const { w, r } = start()
  const copy = { type: 'copyLine', target: 1, page: 140, line: 0, replace: 0 }
  const remove = { type: 'putLineBack', target: 1, source: 17 }
  assert.ok(validClipping(copy) && validClipping(remove))
  for (const a of [
    { ...copy, text: '自己写的一行' },
    { ...copy, source: 2 },
    { ...copy, actor: 1 },
    { ...copy, target: -1 },
    { ...copy, line: 2 },
    { ...copy, line: '0' },
    { ...copy, page: 0 },
    { ...copy, page: 1.25 },
    { ...copy, replace: -3 },
    { ...copy, replace: 2 ** 54 },
    { ...copy, replace: null },
    { ...copy, serial: 2 },
    { ...remove, page: 140 },
    { ...remove, source: 0 },
    { ...remove, target: 8 },
    { ...remove, source: '17' },
    { type: 'putLineBack', target: 1 },
  ]) {
    assert.ok(!validClipping(a))
    assert.ok(!act(w, a).ok)
    assert.throws(() => intervene(r, w, a))
    assert.throws(() => parseRecord(JSON.stringify({ ...r, log: [{ min: 0, action: a }] }), epoch))
  }
  for (const a of [
    { ...copy, line: -0 },
    { ...copy, target: -0 },
    { ...copy, replace: -0 },
    { ...remove, [Symbol('actor')]: 1 },
    Object.assign(Object.create({ actor: 1 }), copy),
  ]) {
    assert.ok(!validClipping(a))
    assert.throws(() => intervene(r, w, a))
  }
  assert.throws(() => intervene(r, w, { ...copy, target: w.people.length }))
})

test('阅读过的旧留页不会被三十二张后出的回执冲掉，换页和删除不产生新读者', async () => {
  const { w, play, check } = start()
  advance(w, 10 * DAY)
  const [ref] = references(w, 1)
  play('travel', { island: ref.island })
  play('readPage', { item: ref.id })
  let total = 1
  for (let d = 0; d < 9; d++) {
    advance(w, 17 * DAY)
    for (const island of new Set(w.notices.filter((n) => n.author >= 0).map((n) => n.island))) {
      if (island !== w.me.island) play('travel', { island })
      for (const page of localPages(w))
        if (!page.read) {
          play('readPage', { item: page.id })
          total++
          assert.ok(w.me.readPages.length <= 32 + 2 * w.people.length)
        }
    }
  }
  assert.ok(total > 32)
  assert.ok(!w.notices.some((n) => n.id === ref.id))
  assert.ok(references(w, 1)[0].read)
  if (w.me.island !== ref.island) play('travel', { island: ref.island })
  const [a, b] = rereadPage(w, ref.id).clip.lines
  const others = structuredClone(w.people)
  const pages = w.me.readPages.slice()
  play('copyLine', { target: 1, page: ref.id, line: 1, replace: 0 })
  assert.equal(savedLine(w, 1).text, b)
  play('copyLine', { target: 1, page: ref.id, line: 0, replace: savedLine(w, 1).source })
  assert.equal(savedLine(w, 1).text, a)
  play('putLineBack', { target: 1, source: savedLine(w, 1).source })
  assert.deepEqual(w.me.readPages, pages)
  assert.deepEqual(w.people, others)
  await check()
})

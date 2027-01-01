import { test } from 'node:test'
import assert from 'node:assert/strict'
import { audit, draft, originalCards, sail } from '../tools/checkpoint-bench.mjs'
import { epoch, trip } from '../tools/checkpoint-folds.mjs'
import { DRAFT, RULES, baseWorld, markFrame, parseRecord, startRecord, vault } from '../next/vault.js'
import { DAY, record, sceneAt, visibleEvents } from '../next/events.js'
import { act, advance } from '../next/world.js'
import { transfer } from '../next/life.js'
import { clearDesk, oldPiece, visitShelf, sorting } from '../next/shelf.js'
import { liveNote, chooseMark, homeChoice, useAtFinish } from '../next/shelf-choices.js'
import { publicPiece, visibleLine } from '../next/shelf-item.js'
import { matches, setDown, putBack, putOnShelf } from '../next/shelf-place.js'
import { carriedArt, pocketArt } from '../next/pocket-art.js'
import { closeup, surface, useAdjustment } from '../next/shelf-work.js'
import { BENCH, FOLDS, hasRule } from '../next/editions.js'
import { programme } from '../next/cinema.js'
import { watchState } from '../next/scenes.js'
import { savedFilmMark } from '../next/film-marks.js'

test('木片试手可跳过。偏好属于封存起点，不改八维或能力，不成为行动指令', () => {
  const { r, w } = sail()
  assert.ok(hasRule(RULES, BENCH))
  assert.equal(r.draft.marking, 'edge')
  assert.equal(w.checkpoint.marking, 'edge')
  assert.throws(() => (r.draft.marking = 'paper'))
  const unmarked = baseWorld(startRecord(draft('white'), epoch, r.seed))
  assert.ok(!('marking' in unmarked.checkpoint))
  assert.deepEqual(unmarked.people, w.people)
  assert.deepEqual(unmarked.me, w.me)
  assert.deepEqual(unmarked.checkpoint.traits, w.checkpoint.traits)
  for (const value of ['edge ', 1, null, false, {}, ['paper'], '', undefined]) {
    const bad = { ...r.draft, marking: value }
    assert.throws(() => startRecord(bad, epoch))
  }
  const text = structuredClone(r)
  text.rules = FOLDS
  assert.throws(() => parseRecord(JSON.stringify(text), epoch))
  assert.throws(() => parseRecord(JSON.stringify({ ...r, workbook: {} }), epoch))
  assert.throws(() =>
    parseRecord(JSON.stringify({ ...r, log: [{ min: 0, action: { type: 'markPiece', target: 1 } }] }), epoch),
  )
  const before = structuredClone(w)
  assert.equal(act(w, { type: 'cut', target: 1 }).ok, false)
  assert.deepEqual(w, before)
})
test('旧草稿只读复制。第四版保留吃面包的习惯但不能编造试手，第三版两项都不能追加', () => {
  const data = new Map()
  const storage = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
    removeItem: (k) => data.delete(k),
  }
  const db = vault(storage)
  const a = { ...draft('white'), bread: 'warm' }
  db.saveDraft(a, null)
  const text = data.get(DRAFT)
  const old = 'self.checkpoint.v4.draft'
  data.set(old, text)
  data.delete(DRAFT)
  assert.deepEqual(db.oldDraft('v4.draft').data, a)
  data.set('self.checkpoint.v3.draft', text)
  assert.throws(() => db.oldDraft('v3.draft'))
  db.saveDraft({ ...a, marking: 'paper' }, null)
  assert.equal(db.readDraft().data.marking, 'paper')
  assert.equal(data.get(old), text)
  data.set(old, data.get(DRAFT))
  assert.throws(() => db.oldDraft('v4.draft'))
})

test('第一次选择能顺着或离开起点，也能不留线。拿掉借来的信息只改变有亲历依据的一小部分', () => {
  const counts = new Set()
  for (let seed = 0; seed < 128; seed++) {
    const w = { seed, min: 540 },
      p = { id: 0, energy: 65, mood: 50, project: { edge: { fixed: 1 }, id: 2 } }
    const before = structuredClone(p)
    const a = chooseMark(w, p, null, 'edge'),
      b = chooseMark(w, p, null, 'paper')
    counts.add(a?.method + '-' + b?.method)
    const fromEdge = { seen: 2, checked: 'edge' }
    const onlySaw = { seen: 2 }
    assert.deepEqual(chooseMark(w, p, onlySaw), chooseMark(w, p, null))
    assert.deepEqual(chooseMark(w, p, { ...onlySaw, checked: 'paper' }), chooseMark(w, p, null))
    assert.deepEqual(chooseMark(w, p, { seen: 0, checked: 'edge' }), chooseMark(w, p, null))
    const c = chooseMark(w, p, fromEdge)
    if (c?.repeat) assert.deepEqual([c.method, c.mark], ['edge', 2])
    counts.add(homeChoice(w, p, { fixed: 5 }))
    counts.add(useAtFinish(w, p))
    assert.deepEqual(p, before)
  }
  for (const key of [
    'paper-paper',
    'edge-edge',
    'edge-paper',
    'undefined-undefined',
    'look',
    'note',
    'tidy',
    true,
    false,
  ])
    assert.ok(counts.has(key), String(key))
})

test('只改同一位小屿的起点记号。二十五天后做的是同一件旧舟，四十六天后仍是同一块新料', async () => {
  const paper = sail('white', 211, 'paper'),
    edge = sail()
  for (const s of [edge, paper]) {
    const line = s === edge ? 1 : 0
    const { w, to } = s
    const p = w.people[1]
    to(34998)
    assert.deepEqual(
      [p.project.id, p.project.input, p.project.edge.worked, p.project.edge.fixed],
      [7, 111, 3536, 3745],
    )
    assert.equal(p.workbook?.first.wood, undefined)
    to(34999)
    assert.equal(p.project.joint.mark, line)
    assert.ok(!p.project.steps.includes(p.project.joint.spent))
    assert.equal(p.workbook.first.wood, true)
    assert.equal(sceneAt(w, 4014, 'all').bench.mark, line)
    to(35145)
    const t = p.bag.find((o) => o.id === 127)
    const entry = matches(p, t)
    assert.equal(entry.finish, 4037)
    assert.equal(entry.checked, s.r.draft.marking)
    assert.equal(entry.piece, 2)
    assert.equal(t.edgeMark ?? 0, line)
    assert.deepEqual(publicPiece(t), closeup('wood', 2, 'show', line))
    assert.equal(visibleLine(t).length > 0, !!line)
    assert.ok(!Object.hasOwn(t, 'checked'))
    const original = structuredClone(t)
    to(101028)
    assert.deepEqual([p.project.id, p.project.input, p.shelf.length], [23, 373, 12])
    assert.equal(oldPiece(w, p), t)
    const shelf = p.shelf.slice()
    to(101029)
    assert.equal(p.onDesk.item, t)
    assert.equal(p.onDesk.index, 6)
    assert.deepEqual(t, original)
    assert.equal(p.shelf.length, 11)
    assert.equal(p.shelf.includes(t), false)
    assert.equal(sceneAt(w, 11495, 'all').item, 127)
    assert.deepEqual([p.project.paper.old, p.project.paper.check, p.project.paper.seen], [127, 4037, line])
    assert.equal(sceneAt(w, 11495), null)
    audit(w)
    const parked = await s.reload()
    assert.equal(parked.w.people[1].onDesk.item.id, t.id)
    to(101065)
    assert.equal(p.onDesk.item, t)
    to(101066)
    assert.ok(!p.onDesk)
    assert.deepEqual(p.shelf, shelf)
    assert.equal(p.shelf[6], t)
    to(101605)
    const less = structuredClone(w)
    delete less.people[1].project.paper.checked
    delete less.people[1].project.paper.check
    const changedStart = structuredClone(w)
    changedStart.checkpoint.marking = line ? 'paper' : 'edge'
    advance(less, 1)
    advance(changedStart, 1)
    to(101606)
    assert.equal(p.project.joint.note, 11495)
    assert.equal(p.project.joint.mark, line)
    assert.equal(p.project.joint.input, 373)
    assert.equal(p.project.paper, undefined)
    assert.equal(matches(p, t).spent, true)
    assert.equal(sceneAt(w, 11582, 'all').cause, 11495)
    assert.match(sceneAt(w, 11582, 'all').detail, /从家里带来的纸/)
    assert.match(p.activity, /手边的纸/)
    assert.doesNotMatch(p.activity, /家里|旧作|第一次/)
    assert.deepEqual(p.project, changedStart.people[1].project)
    assert.equal(less.people[1].project.joint.mark, 0)
    assert.equal(less.people[1].project.joint.note, undefined)
    assert.equal(less.seq, w.seq)
    assert.equal(less.people[1].nextAt, p.nextAt)
    to(102359)
    assert.equal(sceneAt(w, 11628, 'all').item, 380)
    to(115737)
    const site = w.landmarks.find((x) => x.id === 380)
    assert.equal(site.source, 373)
    assert.equal(site.edgeMark ?? 0, line)
    assert.equal(site.sourceEvent, 13182)
    assert.deepEqual(sceneAt(w, 13182, 'all').bench, publicPiece(site))
    to(90 * DAY)
    audit(w)
    const shots = programme(w, 1).bench
    assert.deepEqual(
      shots.map((e) => e.id),
      [4014, 4037, 11495, 11582, 11628, 13182],
    )
    assert.deepEqual(
      shots.map((e) => e.bench.beat),
      [line ? 'cut' : 'paper', 'check', 'note', line ? 'cut' : 'paper', 'check', 'show'],
    )
    assert.ok(shots.every((e) => e.bench.mark === line))
    assert.ok(!visibleEvents(w).some((e) => e.bench))
    assert.deepEqual(w.me.known, [])
    assert.deepEqual(s.r.log, [])
    parked.to(90 * DAY)
    assert.deepEqual(parked.w, w)
    assert.equal(s.save(), parked.save())
  }
  assert.equal(edge.w.seq, paper.w.seq)
  assert.deepEqual(edge.w.me, paper.w.me)
  assert.deepEqual(
    edge.w.people.map((p) => [p.energy, p.nextAt, p.completed, p.displays]),
    paper.w.people.map((p) => [p.energy, p.nextAt, p.completed, p.displays]),
  )
})

test('看一件旧作需要两次真的动手。题名相同不能替代本人、原物、那块料或那次开工', () => {
  const s = sail()
  s.to(101028)
  const p = s.w.people[1],
    t = oldPiece(s.w, p)
  p.shelf = [t]
  assert.equal(oldPiece(s.w, p), t)
  for (const diff of [
    { owner: 2 },
    { maker: 2 },
    { id: 141 },
    { workId: 23 },
    { source: 373 },
    { name: t.name + ' ' },
    { theme: '阅读' },
    { at: t.at - 1 },
    { edgeMark: 2 },
    { craftShape: 3 },
  ]) {
    const impostor = { ...t, ...diff }
    p.shelf = [impostor]
    assert.ok(!matches(p, impostor))
    assert.ok(!oldPiece(s.w, p))
  }
  p.shelf = [t]
  const h = p.workbook.own[t.id],
    current = p.project.edge
  const none = { worked: null, fixed: null }
  const tryEdge = (note) => {
    p.project.edge = note
    return oldPiece(s.w, p)
  }
  assert.equal(tryEdge({ ...current, ...none }), null)
  assert.equal(tryEdge({ ...current, ...none, fixed: 999 }), t)
  assert.equal(tryEdge({ ...current, material: 111 }), null)
  assert.equal(tryEdge({ ...current, serial: 7 }), null)
  assert.equal(tryEdge({ ...current, owner: 0 }), null)
  assert.equal(tryEdge(current), t)
  p.workbook.own[t.id] = { ...h, ...none }
  assert.ok(!oldPiece(s.w, p))
  p.workbook.own[t.id] = h
  const known = h.at
  t.at = h.at = s.w.min - 14 * DAY + 1
  assert.equal(oldPiece(s.w, p), null)
  t.at = h.at = s.w.min - 14 * DAY
  assert.equal(oldPiece(s.w, p), t)
  t.at = h.at = known
})

test('自己保留的物件在架、桌、包或展台中独占一处。满架归还后再淘汰，不动另一人的私记', () => {
  const s = sail()
  s.to(101028)
  const p = s.w.people[1],
    t = oldPiece(s.w, p)
  const state = p.shelf.slice()
  const e = { at: s.w.min, id: s.w.seq }
  setDown(p, t, e)
  assert.throws(() => setDown(p, state[0], e))
  assert.equal(p.onDesk.item, t)
  assert.equal(p.shelf.length, 11)
  putBack(p)
  putBack(p)
  assert.deepEqual(p.shelf, state)
  assert.equal(p.shelf.indexOf(t), 6)
  // A visitor cannot really enter the private room. Check the separate
  // interruption path at the record boundary without adding a real visit.
  setDown(p, t, e)
  record(s.w, p.id, 'message', '停手', '停手')
  assert.deepEqual(p.shelf, state)
  assert.ok(!p.onDesk)
  setDown(p, t, e)
  const extra = p.bag.pop()
  putOnShelf(p, extra)
  assert.deepEqual(p.shelf, [extra, ...state.slice(0, -1)])
  assert.ok(!p.onDesk)
  for (let i = 0; i < 5; i++) putOnShelf(p, { id: 900 + i })
  assert.ok(!matches(p, t))
  assert.equal(p.shelf.includes(t), false)
  assert.ok(!p.workbook.own[t.id])
  assert.throws(() => setDown(p, t, e))
})

test('收到的舟只有实物短线。手稿、旧作、上一次核对的经历不随礼转交', () => {
  const s = sail()
  s.to(35145)
  const { w } = s,
    p = w.people[1],
    t = p.bag.find((t) => t.id === 127)
  const before = structuredClone(t)
  const wrapped = carriedArt(t)
  assert.equal(wrapped, pocketArt(t))
  assert.ok(matches(p, t).checked)
  transfer(p, w.me, t)
  assert.deepEqual(t, { ...before, owner: -1 })
  assert.ok(!p.workbook.own[127])
  assert.equal(w.me.bag[0], t)
  assert.ok(!w.me.workbook)
  const open = carriedArt(t)
  assert.match(open, /shelf-item/)
  assert.notEqual(wrapped, open)
  assert.doesNotMatch(open, /小屿|旧作|检查|草稿|woodbook/)
  assert.deepEqual(publicPiece(t), { kind: 'wood', piece: 2, beat: 'show', mark: 1, touch: 0 })
  transfer(w.me, w.people[0], t)
  assert.ok(!matches(w.people[0], t))
  transfer(w.people[0], p, t)
  assert.ok(!matches(p, t))
  assert.ok(visibleLine(t))
  audit(w)
  for (const value of [
    { maker: -1 },
    { maker: 8 },
    { craftShape: undefined },
    { edgeMark: 3 },
    { source: 0 },
    { workId: null },
    { theme: '航海' },
  ]) {
    const bad = { ...t, ...value }
    assert.equal(publicPiece(bad), null)
    assert.equal(visibleLine(bad), '')
  }
})
test('同一次家务只做一件事，急信、赴约、已经离开和另一件家务都有优先权', () => {
  const s = sail()
  s.to(101028)
  const initial = s.w
  function attempt(change) {
    const w = structuredClone(initial)
    const p = w.people[1]
    w.min++
    p.place = '住处'
    p.activity = sorting
    p.nextAt = w.min + 37
    const before = w.seq
    const e = record(w, p.id, 'activity', '打理住处', sorting, { activity: sorting })
    change?.(w, p, e)
    visitShelf(w, p, before, (a) => a.at)
    return { w, p, e }
  }
  const turn = attempt()
  assert.equal(turn.p.onDesk.item.id, 127)
  assert.equal(turn.p.project.edge.considered, true)
  assert.equal(turn.w.seq, initial.seq + 1)
  record(turn.w, 1, 'message', '拆信', '把信纸摊开。')
  assert.equal(turn.p.activity, '把旧作放回架上')
  assert.ok(!turn.p.onDesk)
  assert.equal(turn.p.shelf.length, 12)
  const started = attempt()
  started.p.activity = '把信纸摊开'
  record(started.w, 1, 'message', '拆信', '把信纸摊开。')
  assert.equal(started.p.activity, '把信纸摊开')
  assert.ok(!started.p.onDesk)
  const decline = attempt((w, p) => (p.project.edge.considered = true))
  assert.ok(!decline.p.onDesk)
  for (const change of [
    (w, p) => (p.nextAt = w.min + 11),
    (w, p) => (p.away = { x: 3, z: 2 }),
    (w, p) => (p.sleeping = true),
    (w, p) => (p.location = w.me.home),
    (w, p) => (p.mail = { due: w.min }),
    (w, p) => w.me.appointments.push({ target: p.id, at: w.min + 6 }),
    (w, p) => record(w, p.id, 'sill', '照顾盆栽', '浇水'),
    (w, p, e) => e.participants.push(3),
    (w, p) => (p.activity = '重做索引卡'),
    (w, p) => (p.project.status = '完成'),
    (w, p) => (p.project.status = '搁置'),
  ]) {
    const { p, e } = attempt(change)
    assert.ok(!p.onDesk)
    assert.ok(!p.project.edge.considered)
    assert.ok(!p.project.paper)
    assert.equal(e.verb, '打理住处')
  }
})

test('今天的纸只在本项目、同一块料和七日内有用。未到调整、修理中或已完工不会占去一个动作', () => {
  const s = sail()
  s.to(101029)
  const { w } = s,
    p = w.people[1]
  const n = p.project.paper
  assert.ok(n)
  assert.equal(liveNote(w, p), null)
  for (const [age, valid] of [
    [1, true],
    [7 * DAY, true],
    [7 * DAY + 1, false],
  ]) {
    const copy = structuredClone(p)
    const current = { min: n.at + age }
    clearDesk(current, copy)
    assert.equal(!!liveNote(current, copy), valid)
    assert.equal(!!copy.project.paper, valid)
  }
  const now = { min: n.at + 1 }
  for (const fields of [{ owner: 5 }, { serial: 7 }, { material: 111 }, { theme: '种植' }, { at: now.min }]) {
    const copy = structuredClone(p)
    Object.assign(copy.project.paper, fields)
    assert.equal(liveNote(now, copy), null)
  }
  for (const status of ['搁置', '完成']) {
    const copy = structuredClone(p)
    copy.project.status = status
    clearDesk(now, copy)
    assert.ok(!copy.project.paper)
  }
  s.to(101605)
  for (const delta of [
    { status: '卡住' },
    { obstacle: '拆板' },
    { attempted: false },
    { progress: p.project.target },
    { joint: { source: 3 } },
    { shape: 7 },
    { input: 111 },
  ]) {
    const copy = structuredClone(p)
    Object.assign(copy.project, delta)
    assert.ok(!useAdjustment(w, copy, '试一次', 7))
    assert.deepEqual(copy.project.paper, n)
  }
  assert.ok(surface(p))
  assert.ok(!useAdjustment(w, p, '试一次', 0))
  assert.deepEqual(p.project.paper, n)
})

test('亲眼看到的索引卡可以夹进手记。撤展、旁观别处和后来知道名字都不能重画那一夜', async () => {
  const s = originalCards()
  const { w, r } = s
  s.to(55 * DAY)
  const shots = programme(w, 6).bench
  assert.deepEqual(
    shots.map((e) => e.id),
    [1334, 1532, 7131, 7294, 7479, 7676, 9009],
  )
  assert.ok(shots.every((e) => e.bench.kind === 'cards'))
  const one = shots.find((x) => x.id === 7479)
  const show = shots.find((x) => x.id === 9009)
  assert.equal(sceneAt(w, 9009, 'all').item, 253)
  assert.deepEqual(show.bench, closeup('cards', 3, 'show', 1))
  assert.deepEqual(
    visibleEvents(w).map((e) => e.id),
    [1],
  )
  assert.ok(!s.pool().length)
  markFrame(r, 6, 7479, w)
  assert.throws(() => s.edit('keep', 7479))
  s.go('码头', '橙屿')
  s.go('图书馆')
  const page = s.pool()[0]
  assert.equal(page.kind, 'display')
  assert.equal(page.place, '图书馆')
  assert.match(page.text, /从一页到另一页.*索引卡.*一道短线/)
  assert.doesNotMatch(page.text, /初一|核对|留纸|家|旧作/)
  assert.deepEqual(page.exhibit, { kind: 'cards', piece: 3, mark: 1 })
  assert.equal(sceneAt(w, page.id).cause, null)
  sceneAt(w, page.id).exhibit.mark = 2
  assert.equal(sceneAt(w, page.id).exhibit.mark, 1)
  assert.equal(sceneAt(w, page.id).item, 253)
  s.edit('keep', page.id)
  s.go('码头')
  s.play('seek')
  s.go('图书馆')
  assert.match(s.pool()[0].text, /初一/)
  assert.deepEqual(s.pages()[0], { front: null, back: page })
  s.go('码头')
  s.go('码头', w.me.home)
  s.to(90 * DAY)
  assert.ok(!w.landmarks.some((x) => x.id === 253))
  assert.equal(sceneAt(w, 7479), null)
  s.to(180 * DAY)
  assert.ok(!sceneAt(w, 7479, 'all'))
  assert.deepEqual(savedFilmMark(w, 6, 7479), one)
  savedFilmMark(w, 6, 7479).bench.kind = 'wood'
  assert.deepEqual(savedFilmMark(w, 6, 7479), one)
  const c = await s.reload()
  assert.deepEqual(c.pages(), [{ front: null, back: page }])
  assert.deepEqual(programme(c.w, 6, 7479).bookmarked, one)
  const film = watchState(c.w, one)
  assert.deepEqual(film.bench, one.bench)
  assert.notEqual(film.bench, one.bench)
  assert.equal(film.direction.id, one.id)
  assert.doesNotMatch(JSON.stringify(film), /workbook|spent|sourceEvent|cause|material|owner|supplied|旧作/)
  assert.deepEqual(Object.keys(JSON.parse(c.save()).folds.leaves[0]).sort(), ['count', 'id', 'min'])
})
test('同一批天数逐段重演和一口气抵达没有区别。书签不能多印一个物件或编出一张私记', async () => {
  const a = sail('white', 211),
    b = trip(a.r)
  const stops = [34999, 35145, 101028, 101029, 101043, 101066, 101606, 102359, 115737, 180 * DAY]
  for (const m of stops) {
    a.to(m)
    audit(a.w)
  }
  b.to(stops.at(-1))
  assert.deepEqual(a.w, b.w)
  const untouched = structuredClone(a.w)
  const note = sceneAt(a.w, 11495, 'all')
  assert.equal(note.shot.people.length, 1)
  for (const viewer of [-1, 0, 2, 3, 4, 5, 6, 7]) assert.equal(sceneAt(a.w, note.id, viewer), null)
  assert.throws(() => markFrame(a.r, 0, note.id, a.w))
  markFrame(a.r, 1, note.id, a.w)
  const read = programme(a.w, 1, note.id)
  read.bookmarked.bench.touch = 0
  read.bookmarked.shot.people.push(-1)
  assert.deepEqual(a.w, untouched)
  const text = a.save()
  assert.doesNotMatch(text, /workbook|onDesk|edgeMark|benchArchive|从架上取下旧作/)
  const c = await a.reload()
  assert.deepEqual(c.w, untouched)
  assert.equal(c.r.log.length, 0)
  assert.equal(programme(c.w, 1, c.r.markers[1]).bookmarked.bench.touch, 1)
})

test('还没到的信不能改变眼前的家务，哪怕只差一分钟', async () => {
  const control = sail()
  control.to(101015)
  control.go('码头', '望潮岛')
  control.play('seek')
  control.go('码头', '白鹭屿')
  const posted = await control.reload()
  posted.to(101026)
  posted.play('write', { target: 1, text: '今天想和你说句话，收到不用回信。' })
  const p = posted.w.people[1]
  const { due, source } = p.mail
  assert.equal(due, 101030)
  const story = (s) =>
    programme(s.w, 1).bench.map(({ at, detail, bench, shot }) => ({ at, detail, bench, shot }))
  for (const s of [control, posted]) {
    s.to(due - 1)
    const person = s.w.people[1]
    assert.equal(person.onDesk.item.id, 127)
    assert.equal(person.project.paper.old, 127)
    assert.equal(person.shelf.length, 11)
  }
  assert.equal(sceneAt(posted.w, source, 1), null)
  assert.deepEqual(story(posted), story(control))
  const replay = await posted.reload()
  posted.to(due)
  assert.ok(sceneAt(posted.w, source, 1))
  assert.ok(!p.onDesk)
  assert.equal(p.shelf.length, 12)
  assert.equal(p.shelf[6].id, 127)
  for (const s of [control, posted, replay]) s.to(101606)
  assert.deepEqual(posted.w, replay.w)
  assert.deepEqual(story(posted), story(control))
  assert.match(story(posted).at(-1).detail, /翻开从家里带来的纸/)
})

test('我到对岸寄信时小屿正翻旧舟。只在他拆信的那一分钟归架，不回信时也一样', async () => {
  for (const quiet of [true, false]) {
    const s = sail()
    const { w } = s,
      p = w.people[1]
    s.to(101029)
    const item = p.onDesk.item
    const history = structuredClone(p.project.paper)
    const at = p.nextAt
    assert.equal(item.id, 127)
    s.go('码头', '望潮岛')
    s.play('seek')
    s.play('write', { target: 1, text: quiet ? '今天想和你说句话，收到不用回信。' : '最近过得怎么样？' })
    const { due, source } = p.mail
    assert.equal(p.mail.silent, quiet)
    s.to(due - 1)
    assert.equal(p.onDesk.item, item)
    assert.equal(p.shelf.length, 11)
    assert.equal(sceneAt(w, source, 1), null)
    s.to(due)
    assert.ok(!p.onDesk)
    assert.equal(p.shelf.length, 12)
    assert.equal(p.shelf[6], item)
    assert.equal(p.nextAt, at)
    assert.deepEqual(p.project.paper, history)
    assert.ok(sceneAt(w, source, 1))
    const contact = visibleEvents(w).filter((e) => e.actor === 1 && e.kind === 'message')
    assert.equal(contact.length, quiet ? 0 : 1)
    assert.doesNotMatch(JSON.stringify(contact), /木舟|带帆|架上|桌上|搬到|家里/)
    assert.equal(sceneAt(w, 11495), null)
    audit(w)
    const other = await s.reload()
    other.to(101606)
    s.to(101606)
    assert.deepEqual(other.w, w)
  }
})

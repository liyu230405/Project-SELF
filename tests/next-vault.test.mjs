import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AXES, ITEMS, PROBES, assess, predict, preferences } from '../next/identity.js'
import { seatQuestion } from '../next/habits.js'
import { blank, calendar, checkDraft, dateString, portrait, seal, validDate } from '../next/origin.js'
import {
  FORMAT, MAX_TEXT, PREFIX, DRAFT, RULES, archivedOrigin, baseWorld, intervene, minutesAt, noteScreening, pack, parseRecord, restore, startRecord, vault,
} from '../next/vault.js'
import { OPPORTUNITIES, advance } from '../next/world.js'
import { NOD } from '../next/editions.js'

// Fictional dates deliberately differ from the device clock and from the session epoch.
const epoch = Date.UTC(2024, 3, 17, 13, 28)
const seed = 0x5ea5
const at = minutes => epoch + minutes * 60000
const memory = (props = {}) => ({
  date: '2017-04-30', title: '潮纹纸上的小灯', meaning: '我在纸上写了一个只有我知道的名字。雨灯七号。',
  axis: 'abstraction', shift: 6, ...props,
})

function draft(count = 3) {
  const d = blank(epoch)
  Object.assign(d, {
    name: '霁言', island: '青瓦洲', date: '2024-02-28', startMinute: 9 * 60 + 11,
    count, memories: [memory()], interests: ['阅读', '绘画', '摄影'], values: ['诚实', '好奇'],
    answers: { walk: 0, unwind: 4, station: 0, thought: 4, poster: 0 },
  })
  const names = ['纸舟', '旧砚', '雪团', '云橱', '北灯', '灰猫', '微蓝', '岚岚']
  d.branches.forEach((b, i) => Object.assign(b, { name: names[i], island: names[i] + '屿' }))
  return d
}

const session = (count = 3) => startRecord(draft(count), epoch, seed)
const encoded = data => parseRecord(JSON.stringify(data), epoch)

// An isolated, string-only storage double. Never read the browser's real archive.
class MemoryStorage {
  data = new Map()
  get length() { return this.data.size }
  key(i) { return [...this.data.keys()][i] ?? null }
  getItem(key) { return this.data.get(key) ?? null }
  setItem(key, value) {
    if (this.full) throw Error('存储空间不足')
    this.data.set(key, String(value))
  }
  removeItem(key) { this.data.delete(key) }
}

test('本地出发时刻取到分钟，历史日期跨闰日、年界和夏令时仍按民用日历推进', () => {
  const instant = new Date(2024, 1, 29, 23, 59, 42).getTime()
  assert.equal(dateString(instant), '2024-02-29')
  assert.equal(blank(instant).startMinute, 1439)
  assert.ok(validDate('1900-01-01') && validDate('2000-02-29'))
  const future = new Date()
  future.setFullYear(future.getFullYear() + 1)
  for (const bad of ['1899-12-31', '1900-02-29', '2023-02-29', '2024-04-31', '2024-2-3', dateString(+future), null]) {
    assert.equal(validDate(bad), false)
  }
  const cp = { date: '2024-02-28', startMinute: 1439 }
  assert.deepEqual(calendar(cp, 0), { date: '2024-02-28', day: 1, minute: 1439, time: '23:59' })
  assert.deepEqual(calendar(cp, 1), { date: '2024-02-29', day: 2, minute: 0, time: '00:00' })
  assert.equal(calendar(cp, 1441).date, '2024-03-01')
  assert.equal(calendar({ ...cp, date: '2023-12-31' }, 1).date, '2024-01-01')
  assert.equal(calendar({ ...cp, date: '2024-03-10' }, 1440).time, '23:59')
})

test('从 UTC+14 到 UTC−10 后能重演相同起点，记忆修正不丢失，本机新建仍拒绝明天', async () => {
  const originalZone = process.env.TZ
  const instant = Date.now()
  try {
    process.env.TZ = 'Pacific/Kiritimati'
    const d = draft()
    d.date = dateString(instant)
    d.memories = [memory({ date: d.date, axis: 'social', shift: 15 })]
    const r = startRecord(d, instant, seed)
    const w = baseWorld(r)
    const text = pack(r, w, instant)
    process.env.TZ = 'Pacific/Honolulu'
    assert.ok(dateString(instant) < d.date)
    assert.throws(() => startRecord(d, instant, seed))
    const read = parseRecord(text, instant)
    assert.equal(portrait(read.draft).shifts.social, 15)
    assert.deepEqual(await restore(read, instant), w)
    const tomorrow = JSON.parse(text)
    tomorrow.draft.date = calendar(d, 1440).date
    assert.throws(() => parseRecord(JSON.stringify(tomorrow), instant))
  } finally {
    if (originalZone == null) delete process.env.TZ
    else process.env.TZ = originalZone
  }
})

test('草稿可未填完，但封存时拒绝空名、过期或晚于起点的经历、重名与重岛', () => {
  const d = blank(epoch)
  assert.doesNotThrow(() => checkDraft(d))
  assert.throws(() => seal(d, seed))
  for (const edit of [
    a => { a.name = '   ' },
    a => { a.date = '1899-12-31' },
    a => { a.date = '2024-02-30' },
    a => { a.memories[0].title = ' ' },
    a => { a.memories[0].date = '1899-12-31' },
    a => { a.memories[0].date = '2024-02-29' },
    a => { a.branches[0].island = ' ' + a.island },
    a => { a.branches[0].island = a.branches[1].island + ' ' },
    a => { a.branches[0].name = ' ' + a.branches[1].name },
    a => { a.branches[1].name = '  ' },
  ]) {
    const a = draft()
    edit(a)
    assert.throws(() => startRecord(a, epoch, seed), String(edit))
  }
  const sameDay = draft()
  sameDay.memories[0].date = sameDay.date
  assert.doesNotThrow(() => seal(sameDay, seed))
  assert.doesNotThrow(() => seal({ ...d, name: '虚构路人' }, seed))
})

test('输入范围、颜色、兴趣、题号和校准都在存储边界验证', () => {
  for (const invalid of [
    { name: '字'.repeat(17) }, { island: '山'.repeat(13) }, { count: 1 }, { count: 9 }, { count: 2.5 },
    { startMinute: -1 }, { startMinute: 1440 }, { startMinute: 5.5 }, { custom: '是' },
    { look: { ...draft().look, style: 6 } }, { look: { ...draft().look, hair: '#123456' } },
    { interests: ['阅读', '阅读'] }, { values: ['未列出的价值'] }, { branches: [] },
    { answers: new Map() }, { memories: Array(1) }, { interests: Array(1) },
    { look: { ...draft().look, world: {} } }, { memories: [memory({ later: '后来的事' })] },
    { memories: Array.from({ length: 21 }, () => memory()) },
    { memories: [memory({ shift: -16 })] }, { memories: [memory({ shift: 15.5 })] },
    { memories: [memory({ axis: 'made-up' })] }, { memories: [memory({ title: '题'.repeat(43) })] },
    { memories: [memory({ meaning: '句'.repeat(321) })] },
    { answers: { walk: '0' } }, { answers: { walk: 2 } }, { answers: { [PROBES[0].id]: 0 } },
    { probes: { [ITEMS[0].id]: 0 } }, { probes: { [PROBES[0].id]: -1 } },
    { overrides: { social: 101 } }, { overrides: { empathy: -1 } }, { overrides: { unknown: 40 } },
  ]) {
    assert.throws(() => checkDraft({ ...draft(), ...invalid }), Object.keys(invalid)[0])
  }
  const limit = {
    ...draft(8), name: '字'.repeat(16), island: '山'.repeat(12), startMinute: 1439,
    memories: Array.from({ length: 20 }, () => memory({ shift: 15, title: '题'.repeat(42), meaning: '句'.repeat(320) })),
    overrides: { social: 0, order: 100 },
  }
  assert.doesNotThrow(() => checkDraft(limit, true))
  assert.doesNotThrow(() => checkDraft({ ...limit, startMinute: 0 }, true))
})

test('文字保持私密，只有明确归因的有效记忆才改变偏好，校准优先且可撤回', () => {
  const d = draft()
  const { unwind, ...common } = d.answers
  assert.equal(unwind, 4)
  assert.deepEqual(portrait(d, NOD).base, assess(d.answers))
  const base = preferences(common, {}, seatQuestion)
  d.memories = [
    memory({ axis: 'risk', shift: 15 }), memory({ axis: 'risk', shift: 15 }),
    memory({ axis: 'order', shift: -15 }), memory({ axis: 'order', shift: -15 }),
    memory({ axis: 'social', shift: 15, date: '2024-02-29' }),
    memory({ axis: 'novelty', shift: 15, title: '  ' }),
    memory({ axis: 'empathy', shift: 15, date: '2023-02-29' }),
    memory({ axis: '', shift: 15, meaning: '朋友们都喜欢一起出游，我偏不喜欢跟朋友一起。' }),
  ]
  const adjusted = portrait(d)
  assert.deepEqual(adjusted.traits, { ...base.traits, risk: 75, order: 25 })
  assert.deepEqual(adjusted.base, base)
  assert.equal(adjusted.shifts.risk, 25)
  assert.equal(adjusted.shifts.order, -25)
  assert.match(adjusted.axes.find(x => x.id === 'risk').notes[0], /经历/)
  d.memories[0].meaning = '我喜欢跟朋友一起做项目。'
  assert.deepEqual(portrait(d), adjusted)
  d.overrides = { risk: 0, order: 100 }
  const corrected = portrait(d)
  assert.deepEqual(corrected.traits, { ...base.traits, risk: 0, order: 100 })
  assert.equal(portrait(d, NOD).type[3], 'J')
  assert.ok(!Object.hasOwn(corrected, 'type') && !Object.hasOwn(corrected.base, 'type'))
  d.overrides = {}
  assert.deepEqual(portrait(d), adjusted)
})

test('盲测作答不反哺偏好，明细、预测和封存使用同一组最终分数', () => {
  const d = draft()
  d.overrides = { order: 92, autonomy: 0 }
  const original = portrait(d)
  const sealed = seal(d, seed)
  assert.deepEqual(sealed.checkpoint.traits, original.traits)
  assert.ok(!Object.hasOwn(sealed.checkpoint,'type'))
  assert.ok(baseWorld(startRecord(d, epoch, seed)).people.every(p=>!Object.hasOwn(p,'type')))
  assert.equal(seal(d,seed,undefined,NOD).checkpoint.type, portrait(d,NOD).type)
  for (const a of original.axes) assert.equal(a.score, original.traits[a.id], a.id)
  for (const p of original.probes) {
    assert.equal(p.response, undefined)
    assert.equal(p.index, predict(original.traits, p.id).index)
    d.probes[p.id] = 1 - p.index
  }
  const reviewed = portrait(d)
  assert.equal(reviewed.probes.length, PROBES.length)
  assert.deepEqual(Object.keys(reviewed.traits), AXES.map(axis => axis.id))
  assert.ok(reviewed.probes.every(p => p.index !== p.response))
  assert.deepEqual(reviewed.traits, original.traits)
  assert.deepEqual(seal(d, seed), sealed)
  assert.deepEqual(baseWorld(startRecord(d, epoch, seed)), baseWorld(startRecord({ ...d, probes: {} }, epoch, seed)))
})

test('2 至 8 个自己共享同一过去，自动分配互异机会，手选允许相同机会', () => {
  const source = OPPORTUNITIES.slice()
  const full = seal(draft(8), seed)
  assert.deepEqual(new Set(full.starts.map(s => s.opportunity)), new Set(source))
  assert.notDeepEqual(full.starts, seal(draft(8), seed + 1).starts)
  for (let count = 2; count <= 8; count++) {
    const d = draft(count)
    const { checkpoint, starts } = seal(d, seed)
    assert.deepEqual(checkpoint, full.checkpoint)
    assert.deepEqual(starts, full.starts.slice(0, count))
    assert.equal(new Set(starts.map(s => s.opportunity)).size, count)
    const world = baseWorld(startRecord(d, epoch, seed))
    assert.equal(world.people.length, count)
    assert.equal(world.islands.length, count + 1)
    assert.equal(world.startMinute, d.startMinute)
    assert.deepEqual(world.me.known, [])
    for (const p of world.people) {
      assert.deepEqual(p.traits, checkpoint.traits)
      assert.equal(p.opportunity, starts[p.id].opportunity)
      assert.equal(p.island, starts[p.id].island)
    }
    assert.notEqual(world.people[0].traits, world.people[1].traits)
    assert.notEqual(world.people[0].memory, world.people[1].memory)
    d.custom = true
    d.branches[0].opportunity = d.branches[1].opportunity
    assert.deepEqual(seal(d, seed + 1).starts, d.branches.slice(0, count))
    d.branches[0].opportunity = '未知机会'
    assert.throws(() => seal(d, seed))
  }
  assert.deepEqual(OPPORTUNITIES, source)
})

test('封存会深拷贝并冻结选定的起点，修改原草稿或活动世界不会回写存档来源', () => {
  const d = draft()
  d.name = '  霁言  '
  const frozen = seal(d, seed)
  const r = startRecord(d, epoch, seed)
  const w = baseWorld(r)
  assert.equal(frozen.checkpoint.name, '霁言')
  for (const key of ['answers', 'probes', 'overrides', 'branches']) assert.ok(!(key in frozen.checkpoint))
  assert.throws(() => { frozen.checkpoint.memories[0].meaning = '后来写的' }, TypeError)
  assert.throws(() => { frozen.checkpoint.traits.social = 100 }, TypeError)
  assert.throws(() => { frozen.starts[0].opportunity = '别的机会' }, TypeError)
  assert.throws(() => frozen.starts.pop(), TypeError)
  d.memories[0].meaning = '后来写的'
  d.answers.walk = 1
  d.branches[0].name = '后来改的名'
  w.people[0].traits.social = 100
  w.people[0].memory.push({ note: '后来的经历' })
  assert.deepEqual(seal(r.draft, r.seed), frozen)
  assert.deepEqual(baseWorld(r).checkpoint, frozen.checkpoint)
  assert.ok(!pack(r, w, epoch).includes('后来'))
})

test('无效的种子和时钟不能写出再也读不回的会话，新建和导入都锁住重演来源', () => {
  for (const badSeed of [-1, 0.5, 0x100000000, NaN, null, '12']) {
    assert.throws(() => startRecord(draft(), epoch, badSeed))
  }
  for (const badTime of [Date.UTC(1999, 11, 31), -1, epoch + 0.5, Infinity, NaN, null]) {
    assert.throws(() => startRecord(draft(), badTime, seed))
  }
  const r = session()
  assert.throws(() => minutesAt(r, NaN))
  assert.throws(() => encoded({ ...r, world: { people: [] } }))
  for (const record of [r, encoded(r)]) {
    assert.throws(() => { record.draft.memories[0].shift = -5 }, TypeError)
    assert.throws(() => { record.draft.branches[1].island = '回放才出现的岛' }, TypeError)
    assert.throws(() => { record.draft.answers.walk = 1 }, TypeError)
    assert.throws(() => { record.draft = draft(4) }, TypeError)
    assert.throws(() => { record.seed = seed + 1 }, TypeError)
    assert.throws(() => { record.epoch = at(1) }, TypeError)
    const original = baseWorld(record)
    record.id = 'e'.repeat(24)
    record.revision = null
    assert.deepEqual(baseWorld(record), original)
  }
})

test('会话经过整分钟才向前走，设备时间倒退不会倒放历史，历史日期不触发额外补算', async () => {
  const d = draft(2)
  d.startMinute = 1439
  const r = startRecord(d, epoch, 0)
  assert.equal(minutesAt(r, at(-1)), 0)
  assert.equal(minutesAt(r, at(1) - 1), 0)
  assert.equal(minutesAt(r, at(1)), 1)
  const world = await restore(r, at(1))
  assert.equal(world.min, 1)
  assert.equal(calendar(world.checkpoint, world.min).time, '00:00')
  advance(world, 72)
  const saved = parseRecord(pack(r, world, at(21)), at(73))
  assert.equal(saved.last, at(73))
  assert.equal(saved.min, 73)
  assert.equal(minutesAt(saved, at(7)), 73)
  assert.deepEqual(await restore(saved, at(7)), world)
  assert.equal(minutesAt(saved, at(73) + 59999), 73)
  assert.equal(minutesAt(saved, at(74)), 74)
})

test('导入拒绝旧格式、非法标识、种子、时间、超长记录和乱序动作', () => {
  const r = session()
  const collect = { type: 'collect' }
  const entry = min => ({ min, action: collect })
  assert.equal(r.format, FORMAT)
  assert.deepEqual(encoded(r), r)
  assert.doesNotThrow(() => encoded({ ...r, seed: 0xffffffff }))
  assert.throws(() => parseRecord('{', epoch), /JSON/)
  assert.throws(() => parseRecord(' '.repeat(MAX_TEXT), epoch), /太大/)
  assert.throws(() => encoded({ format: 'self-islands/1', version: 4, lines: [] }), /旧版/)
  for (const invalid of [
    { format: FORMAT + '.future' }, { id: '../not-an-id' }, { revision: 'short' },
    { seed: 0x100000000 }, { seed: -1 }, { seed: 0.5 }, { seed: null },
    { epoch: Date.UTC(1999, 11, 31) }, { epoch: at(1) }, { last: at(1440) + 1 },
    { min: 1 }, { min: -1 }, { min: 0.5 }, { last: at(1) - 1, min: 1 },
    { draft: { ...r.draft, count: 9 } }, { log: {} }, { log: [entry(-1)] },
    { log: [entry(1)] }, { log: [entry(1), entry(0)], min: 1, last: at(1) },
    { log: Array(25001).fill(entry(0)) },
  ]) {
    assert.throws(() => encoded({ ...r, ...invalid }), Object.keys(invalid)[0])
  }
})

test('控制他人和伪造操作字段在执行与导入两处均被拒绝，不改变世界或历史', () => {
  const r = session()
  const w = baseWorld(r)
  const before = structuredClone(w)
  // structuredClone drops inherited properties. A prototype-only action must
  // not execute live while leaving a non-replayable {} entry in the archive.
  assert.throws(() => intervene(r, w, Object.create({ type: 'collect' })))
  for (const action of [
    { type: 'setGoal', target: 0 }, { type: 'travel', actor: 1, place: '电台' },
    { type: 'collect', mood: 100 }, { type: 'write', target: -1, text: '信' },
    { type: 'write', target: 0, text: '信'.repeat(501) }, { type: 'write', target: 0, text: [] },
    { type: 'greet', target: r.draft.count }, { type: 'invite', target: 1, at: -1 },
    { type: 'give', item: 1.5 }, { type: 'travel', place: '未开放地点' },
    { type: 'post', intent: 'memory', text: '广播' },
    { type: 'write', target: 0, text: '你好', intent: 'constructor' },
    { type: 'write', target: 0, text: '你好', intent: ['thanks'] },
  ]) {
    assert.throws(() => intervene(r, w, action))
    assert.throws(() => encoded({ ...r, log: [{ min: 0, action }] }))
  }
  for (const action of [
    { type: 'greet', target: 0 }, { type: 'write', target: 0, text: '对方还没有给我地址' },
    { type: 'give', target: 0, item: 1 }, { type: 'seek' }, { type: 'make' },
    { type: 'post', text: '没到电台就尝试广播' }, { type: 'travel', island: '不存在的岛' },
    { type: 'travel', island: w.people[0].island, place: '住处' },
  ]) {
    assert.equal(intervene(r, w, action).ok, false)
  }
  assert.deepEqual(w, before)
  assert.deepEqual(r.log, [])
})

test('信件明确的联络边界跨导出与离线时间保留，普通问候不替本人重启对方来信', async () => {
  const r = session()
  const w = baseWorld(r)
  function act(action) {
    const result = intervene(r,w,action)
    assert.ok(result.ok, result.message)
  }
  act({type:'travel', island:w.people[1].island})
  act({type:'seek'})
  act({type:'write', target:1, text:'下次换我来找你。', intent:'quiet'})
  advance(w,1440)
  act({type:'write', target:1, text:'捎个平安。'})
  advance(w,1440*7)
  const text=pack(r,w,at(w.min))
  const replayed=await restore(parseRecord(text,at(w.min)),at(w.min))
  assert.deepEqual(replayed,w)
  assert.equal(w.me.relationships[1].pause.intent,'quiet')
  assert.equal(w.events.some(ev=>ev.actor===1 && ev.target===-1 && ev.kind==='message'),false)
})

test('只重放成立的行动，保留同分钟顺序、信件、物品和约定。在线分步与九天离线补算一致', async () => {
  const r = session(8)
  const w = baseWorld(r)
  const apply = action => {
    const result = intervene(r, w, action)
    assert.ok(result.ok, action.type + ' ' + result.message)
  }
  const trip = { type: 'travel', island: w.people[0].island, place: '码头' }
  apply(trip)
  trip.place = '电台'
  assert.equal(r.log[0].action.place, '码头')
  apply({ type: 'greet', target: 0 })
  apply({ type: 'give', target: 0, item: w.me.bag[0].id })
  apply({ type: 'collect' })
  assert.equal(intervene(r, w, { type: 'collect' }).ok, false)
  apply({ type: 'make', item: w.me.bag.find(i => i.kind === 'material').id })
  assert.deepEqual(r.log.map(e => e.min), [0, 0, 0, 0, 0])
  advance(w, 7)
  apply({ type: 'travel', island: w.me.home, place: '电台' })
  apply({ type: 'post', text: '下雨时我在巷口收集屋檐的声音。' })
  apply({ type: 'write', target: 0, text: '记得那盏灯吗？' })
  apply({ type: 'invite', target: 0, place: '图书馆', at: 64 })
  const text = pack(r, w, at(7))
  const saved = parseRecord(text, at(7))
  assert.deepEqual(saved.log, r.log)
  assert.ok(!('people' in saved || 'events' in saved || 'world' in saved || 'me' in saved))
  assert.deepEqual(await restore(saved, at(7)), w)
  const end = 9 * 1440 + 23
  while (w.min < end) advance(w, Math.min(49, end - w.min))
  const offline = await restore(saved, at(end))
  assert.deepEqual(offline, w)
  assert.equal(JSON.stringify(saved), text)
  assert.deepEqual(await restore(parseRecord(pack(saved, offline, at(end)), at(end)), at(end)), w)
})

test('语法正确但情境不成立的历史不能静默略过，重放失败不改写来源', async () => {
  const r = session()
  const w = baseWorld(r)
  assert.ok(intervene(r, w, { type: 'collect' }).ok)
  const pristine = pack(r, w, epoch)
  const edited = parseRecord(pristine, epoch)
  edited.log.push(structuredClone(edited.log[0]))
  const duplicate = JSON.stringify(edited)
  const imported = parseRecord(duplicate, epoch)
  await assert.rejects(() => restore(imported, epoch), /行动记录与世界不一致/)
  assert.equal(JSON.stringify(imported), duplicate)
  assert.deepEqual(await restore(parseRecord(pristine, epoch), epoch), w)
})

test('长中文档可导入，容量用尽时先拒绝行动，最后一份完整记录仍可导出和重演', async () => {
  const r = session(2)
  const w = baseWorld(r)
  assert.ok(intervene(r, w, { type: 'travel', place: '电台' }).ok)
  const post = { type: 'post', text: '潮'.repeat(500) }
  // A 30-minute interval keeps every broadcast legal. At 2,400 posts the
  // exported UTF-8 file already exceeds the former 3.5 MB browser cutoff.
  const broadcast = () => {
    advance(w, 30)
    assert.ok(intervene(r, w, post).ok)
  }
  for (let i = 0; i < 2400; i++) broadcast()
  const large = pack(r, w, at(w.min))
  assert.ok(Buffer.byteLength(large) > 3500000)
  assert.ok(Buffer.byteLength(large) <= MAX_TEXT * 3)
  assert.equal(parseRecord(large, at(w.min)).log.length, r.log.length)
  let refused = false
  while (r.log.length < 6000) {
    advance(w, 30)
    const before = [w.seq, w.me.lastPost, r.log.length]
    try {
      assert.ok(intervene(r, w, post).ok)
    } catch (err) {
      assert.equal(err.code, 'LEDGER_FULL')
      assert.match(err.message, /记录已满|这次行动写不下/)
      assert.deepEqual([w.seq, w.me.lastPost, r.log.length], before)
      refused = true
      break
    }
  }
  assert.ok(refused)
  const encodedWorld = pack(r, w, at(w.min))
  assert.ok(encodedWorld.length < MAX_TEXT)
  assert.deepEqual(await restore(parseRecord(encodedWorld, at(w.min)), at(w.min)), w)
  // Fill a second draft of the same series to within one character of
  // the reserve. The last, shorter post is legal. A subsequent spectator
  // mark cannot displace the last action or make the backup unreadable.
  const full = parseRecord(encodedWorld, at(w.min))
  const entry = { min: w.min, action: { type: 'post', text: '' } }
  function remaining() {
    const size = JSON.stringify({ ...full, revision: full.id,
      min: Number.MAX_SAFE_INTEGER, last: Number.MAX_SAFE_INTEGER }).length
    return MAX_TEXT - 2 - size - JSON.stringify(entry).length
  }
  if (remaining() < 1) full.log.at(-1).action.text = '潮'.repeat(400)
  const n = remaining()
  assert.ok(n > 0 && n <= 500)
  const copy = await restore(full, at(w.min))
  assert.ok(intervene(full, copy, { type: 'post', text: '浪'.repeat(n) }).ok)
  const last = pack(full, copy, at(w.min))
  assert.throws(() => noteScreening(full, 0), /档案已满/)
  assert.equal(pack(full, copy, at(w.min)), last)
  assert.deepEqual(await restore(parseRecord(last, at(w.min)), at(w.min)), copy)
})

test('两个窗口共用草稿，过期的写入和清理都不能覆盖较新的版本', () => {
  const storage = new MemoryStorage()
  const a = vault(storage)
  const b = vault(storage)
  assert.equal(a.readDraft(), null)
  const partial = blank(epoch)
  const first = a.saveDraft(partial, null)
  const previous = b.readDraft()
  assert.equal(previous.revision, first)
  assert.deepEqual(previous.data, partial)
  previous.data.name = '旧窗口后来填的名字'
  assert.equal(a.readDraft().data.name, '')
  const current = a.saveDraft(draft(), first)
  assert.notEqual(current, first)
  assert.throws(() => b.saveDraft(previous.data, first), /另一窗口/)
  b.clearDraft(first)
  assert.equal(b.readDraft().revision, current)
  assert.deepEqual(b.readDraft().data, draft())
  assert.throws(() => a.saveDraft({ ...draft(), count: 0 }, current))
  assert.equal(a.readDraft().revision, current)
  b.clearDraft(current)
  assert.equal(a.readDraft(), null)
  assert.throws(() => a.saveDraft(draft(), current))
})

test('档案写入换修订号，旧窗口不能覆写、删除或复活已移除的同一份存档', async () => {
  const storage = new MemoryStorage()
  const writer = vault(storage)
  const reader = vault(storage)
  const r = session(2)
  const w = baseWorld(r)
  writer.write(r, w, epoch)
  const stale = reader.read(r.id)
  assert.deepEqual(stale, r)
  assert.notEqual(stale, r)
  const other = await restore(stale, at(9))
  assert.ok(intervene(stale, other, { type: 'collect' }).ok)
  advance(w, 13)
  assert.ok(intervene(r, w, { type: 'travel', place: '海边' }).ok)
  writer.write(r, w, at(13))
  assert.notEqual(r.revision, stale.revision)
  assert.throws(() => reader.write(stale, other, at(14)), /别处/)
  assert.throws(() => reader.remove(r.id, stale.revision), /更新/)
  const live = reader.read(r.id)
  assert.deepEqual(live, r)
  assert.deepEqual(await restore(live, at(13)), w)
  writer.remove(r.id, r.revision)
  assert.throws(() => reader.write(live, w, at(15)))
  assert.throws(() => reader.read(r.id))
  assert.deepEqual(reader.list(), [])
})

test('存储空间不足时旧内容和本地修订号不变，恢复空间后可继续保存', () => {
  const storage = new MemoryStorage()
  const db = vault(storage)
  const r = session()
  const w = baseWorld(r)
  const draftRev = db.saveDraft(draft(), null)
  db.write(r, w, epoch)
  const before = db.read(r.id)
  advance(w, 30)
  assert.ok(intervene(r, w, { type: 'collect' }).ok)
  storage.full = true
  assert.throws(() => db.write(r, w, at(30)), /空间不足/)
  assert.throws(() => db.saveDraft(draft(4), draftRev), /空间不足/)
  assert.deepEqual(db.read(r.id), before)
  assert.equal(db.readDraft().revision, draftRev)
  assert.equal(r.revision, before.revision)
  assert.equal(r.last, before.last)
  assert.equal(r.min, before.min)
  assert.equal(r.log.length, 1)
  storage.full = false
  db.write(r, w, at(30))
  assert.deepEqual(db.read(r.id), r)
  assert.equal(db.read(r.id).min, 30)
})

test('已有档写入前复核新记录，伪造字段、损坏历史或进度倒退不会覆盖成功版本', () => {
  const storage = new MemoryStorage()
  const db = vault(storage)
  const r = session()
  const w = baseWorld(r)
  advance(w, 10)
  db.write(r, w, at(10))
  const old = db.read(r.id)
  for (const change of [
    { seed: -1 }, { log: [{ min: 20, action: { type: 'collect' } }] },
    { log: [{ min: 1, action: { type: 'setGoal' } }] }, { events: [] },
  ]) {
    assert.throws(() => db.write({ ...r, ...change }, w, at(11)))
  }
  assert.throws(() => db.write(r, baseWorld(r), at(11)))
  assert.deepEqual(db.read(r.id), old)
  assert.equal(r.revision, old.revision)
})

test('仅能备份或清理当前仍损坏的条目。原文变化、窗口已修复、越界键名都会阻止清理', () => {
  const storage = new MemoryStorage()
  const db = vault(storage)
  const r = session()
  db.write(r, baseWorld(r), epoch)
  db.saveDraft(draft(), null)
  for (const [id, key] of [['draft', DRAFT], [r.id, PREFIX + 'voyage.' + r.id]]) {
    const valid = storage.getItem(key)
    assert.throws(() => db.backupBad(id))
    assert.throws(() => db.discardBad(id, valid))
    storage.setItem(key, '{"纸条":"未写完的原文')
    const damaged = db.backupBad(id)
    assert.equal(damaged, storage.getItem(key))
    storage.setItem(key, valid)
    assert.throws(() => db.discardBad(id, damaged))
    assert.equal(storage.getItem(key), valid)
    storage.setItem(key, '{')
    assert.throws(() => db.discardBad(id, damaged))
    assert.equal(storage.getItem(key), '{')
    storage.setItem(key, '')
    assert.equal(db.backupBad(id), '')
    db.discardBad(id, '')
    assert.equal(storage.getItem(key), null)
    assert.throws(() => db.backupBad(id))
  }
  const legacy = 'self.archipelago.v4.1.local'
  storage.setItem(legacy, '旧版')
  assert.throws(() => db.backupBad(legacy))
  assert.throws(() => db.discardBad(legacy, '旧版'))
  assert.equal(storage.getItem(legacy), '旧版')
  assert.equal(db.readDraft(), null)
  assert.deepEqual(db.list(), [])
})

test('设备时间倒退造成的暂时读档失败不等于档案损坏，不能走清理坏档的路径', () => {
  const storage = new MemoryStorage()
  const db = vault(storage)
  const future = Date.now() + 2 * 86400000
  const r = startRecord(draft(), future, seed)
  const text = pack(r, baseWorld(r), future)
  const key = PREFIX + 'voyage.' + r.id
  storage.setItem(key, text)
  assert.throws(() => db.read(r.id), /日期/)
  assert.throws(() => db.discardBad(r.id, text), /日期/)
  assert.equal(storage.getItem(key), text)
  assert.deepEqual(parseRecord(storage.getItem(key), future), r)
})

test('新库只列自己命名空间的有效键，旧档、坏档与错放的档案各自隔离', () => {
  const storage = new MemoryStorage()
  const db = vault(storage)
  const legacy = new Map([
    ['self.archipelago.v4.1.local', '{"format":"self-islands/1","lines":[{"name":"虚构旧线"}]}'],
    ['self.archipelago.v4.1.local.demo', '一份无效的旧示例'],
    [PREFIX + 'voyage.not-an-id', '无效键名'],
    ['other-app', '无关记录'],
  ])
  for (const [key, value] of legacy) storage.setItem(key, value)
  assert.deepEqual(db.list(), [])
  assert.equal(db.readDraft(), null)
  const rev = db.saveDraft(draft(), null)
  const older = session(2)
  const newer = session(5)
  db.write(older, baseWorld(older), epoch)
  db.write(newer, baseWorld(newer), at(40))
  const invalid = 'a'.repeat(24)
  const mismatch = 'b'.repeat(24)
  storage.setItem(PREFIX + 'voyage.' + invalid, '{')
  storage.setItem(PREFIX + 'voyage.' + mismatch, JSON.stringify(newer))
  const listed = db.list()
  assert.deepEqual(listed.slice(0, 2).map(row => [row.id, row.count]), [[newer.id, 5], [older.id, 2]])
  assert.deepEqual(new Set(listed.filter(row => row.broken).map(row => row.id)), new Set([invalid, mismatch]))
  assert.ok(!JSON.stringify(listed).includes('雨灯七号'))
  assert.throws(() => db.read(invalid))
  assert.throws(() => db.read(mismatch))
  assert.throws(() => db.read('self.archipelago.v4.1.local'))
  db.clearDraft(rev)
  db.remove(older.id, older.revision)
  assert.deepEqual(db.read(newer.id), newer)
  for (const [key, value] of legacy) assert.equal(storage.getItem(key), value)
})

test('生活规则与档案容器分开版本管理。旧约定不会被新规则重新解释或删除', async()=>{
  const storage=new MemoryStorage()
  const db=vault(storage)
  const r=session()
  assert.equal(r.rules,RULES)
  assert.throws(()=>{ r.rules='other-1' },TypeError)
  const w=baseWorld(r)
  assert.ok(intervene(r,w,{type:'travel',island:w.islands[1],place:'码头'}).ok)
  assert.ok(intervene(r,w,{type:'seek'}).ok)
  assert.ok(intervene(r,w,{type:'invite',target:0,place:'码头',at:15}).ok)
  advance(w,15)
  db.write(r,w,at(15))
  const key=PREFIX+'voyage.'+r.id
  const current=storage.getItem(key)
  assert.equal(archivedOrigin(current),null)
  for(const rules of [undefined,'pre-1','isles-future-999']){
    const historical={...r,rules}
    const raw=JSON.stringify(historical,null,2)
    storage.setItem(key,raw)
    const origin=archivedOrigin(raw)
    assert.equal(origin.id,r.id)
    assert.deepEqual(origin.draft,r.draft)
    assert.ok(!('log' in origin))
    assert.throws(()=>parseRecord(raw,at(15)),/生活规则/)
    assert.throws(()=>baseWorld(historical),/生活规则/)
    await assert.rejects(restore(historical,at(15)),/生活规则/)
    assert.throws(()=>intervene(historical,w,{type:'collect'}),/生活规则/)
    assert.throws(()=>db.read(r.id))
    assert.throws(()=>db.write(r,w,at(20)))
    assert.throws(()=>db.remove(r.id,r.revision))
    assert.throws(()=>db.discardBad(r.id,raw))
    assert.equal(db.archive(r.id).text,raw)
    assert.equal(db.list().find(s=>s.id===r.id).archived,true)
    assert.equal(storage.getItem(key),raw)
    const fresh=startRecord(origin.draft,at(20),origin.seed)
    db.write(fresh,baseWorld(fresh),at(20))
    assert.notEqual(fresh.id,r.id)
    assert.deepEqual(fresh.log,[])
    assert.equal(fresh.min,0)
    assert.equal(storage.getItem(key),raw)
  }
  storage.setItem(key,current)
  assert.throws(()=>db.archive(r.id))
  assert.equal(db.read(r.id).rules,RULES)
})

test('不能用其他规则标记绕过共同起点校验，也不能把 Alpha 2 档案当作新版起点',()=>{
  const r={...session(),rules:'pre-1'}
  assert.equal(archivedOrigin(JSON.stringify({...r,format:'self-islands/1'})),null)
  assert.throws(()=>archivedOrigin(JSON.stringify({...r,rules:'<bad>'})))
  assert.throws(()=>archivedOrigin(JSON.stringify({...r,draft:{...r.draft,answers:{fake:0}}})))
  assert.throws(()=>archivedOrigin(JSON.stringify({...r,id:'short'})))
  assert.throws(()=>archivedOrigin(JSON.stringify({...r,seed:-1})))
})

test('最早的 Checkpoint 连草稿都只读，两个同名档号可以并存，无法跨键覆盖或者清理',()=>{
  const dbStore=new MemoryStorage()
  const db=vault(dbStore)
  const r=session(3)
  const key='self.checkpoint.v1.voyage.'+r.id
  const raw=JSON.stringify({...r,rules:undefined},null,1)
  const draftKey='self.checkpoint.v1.draft'
  const oldDraft=JSON.stringify({at:epoch,revision:'a'.repeat(24),data:draft(2)})
  const damaged='self.checkpoint.v1.voyage.'+'d'.repeat(24)
  dbStore.setItem(key,raw)
  dbStore.setItem(draftKey,oldDraft)
  dbStore.setItem(damaged,'bad')
  assert.equal(db.readDraft(),null)
  assert.throws(()=>db.read(r.id))
  assert.equal(db.archive('v1.'+r.id).text,raw)
  assert.equal(db.oldDraft().data.count,2)
  assert.equal(db.list().filter(r=>r.archived).length,3)
  assert.equal(db.list().filter(r=>r.raw).length,1)
  assert.throws(()=>db.legacyText('v1....'))
  assert.throws(()=>db.legacyText('self.archipelago.v4.1.local'))
  assert.throws(()=>db.discardBad('v1.'+r.id,raw))
  db.write(r,baseWorld(r),epoch)
  const revision=db.saveDraft(db.oldDraft().data,null)
  assert.equal(db.list().filter(row=>row.id===r.id && !row.archived).length,1)
  db.remove(r.id,r.revision)
  db.clearDraft(revision)
  assert.equal(dbStore.getItem(key),raw)
  assert.equal(dbStore.getItem(draftKey),oldDraft)
  assert.equal(dbStore.getItem(damaged),'bad')
  assert.equal(dbStore.length,3)
})

test('即便未来规则的共同起点已经不兼容，也能原样备份，不能把未知档案当损坏档删除',()=>{
  const storage=new MemoryStorage()
  const db=vault(storage)
  const r=session()
  const raw=JSON.stringify({...r,rules:'future-3',draft:{futureField:true}})
  storage.setItem(PREFIX+'voyage.'+r.id,raw)
  assert.deepEqual(db.list(),[{id:r.id,archived:true,raw:true,last:0}])
  assert.throws(()=>db.archive(r.id))
  assert.throws(()=>db.backupBad(r.id))
  assert.throws(()=>db.discardBad(r.id,raw))
  assert.equal(db.legacyText(r.id),raw)
})

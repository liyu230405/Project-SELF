import { createWorld, advance, act, PLACES, validStep } from './world.js'
import { INTENTS } from './letters.js'
import { validContact } from './correspondence.js'
import { MEETING_ACTIONS, validMeeting } from './reunion.js'
import { CLIPPING_ACTIONS, validClipping } from './bulletin.js'
import { validSpeech } from './conversation.js'
import { beginFilmMarks, finishFilmMarks, setFilmMark } from './film-marks.js'
import { CARD_ACTIONS, EXTRA_INK, validCardAction } from './postcards.js'
import { SILL_ACTIONS, validSillAction } from './sill.js'
import { FAIR_ACTIONS, validFairAction } from './fair.js'
import { AFTER_ACTIONS, validAfterAction } from './afterwork.js'
import { BREAD_ACTIONS, validBreadAction } from './bread.js'
import { validChestAction } from './chest.js'
import { carryOverReplies } from './gift-memory.js'
import { captureLeaves, changeLeaves, checkFolds, finishLeaves } from './folds.js'
import { bindBook, sameBook } from './book-owner.js'
import {
  BREAD,
  BENCH,
  checkChapters,
  currentEdition,
  GLIMPSE,
  KEPT,
  SEATS,
  hasRule,
  since,
  supportsEdition,
  useEdition,
} from './editions.js'
import { checkDraft, dateString, freezeTree, requireThat, seal } from './origin.js'

// Only the confirmed origin, wall clock and successful interventions cross the
// persistence boundary. Nothing from a view, a DOM element or an avatar's
// mutable decision state is trusted as a saved world. Record changes to the
// rules version before publishing incompatible simulation changes.
export const FORMAT = 'self.checkpoint/session-1'
// The container and simulation evolve independently. Change this identifier
// when a new decision can reinterpret a previously successful intervention.
export const RULES = currentEdition
// The unversioned client would treat a new "rules" field as corruption.
// Keep every new write, including unfinished drafts, out of its namespace.
export const PREFIX = 'self.checkpoint.v2.'
const PREVIOUS = 'self.checkpoint.v1.'
const PREVIOUS_SLOT = PREVIOUS + 'voyage.'
const SLOT = PREFIX + 'voyage.'
const olderDrafts = new Map([
  ['v1.draft', PREVIOUS + 'draft'],
  ['v2.draft', PREFIX + 'draft'],
  ['v3.draft', 'self.checkpoint.v3.draft'],
  ['v4.draft', 'self.checkpoint.v4.draft'],
  ['v5.draft', 'self.checkpoint.v5.draft'],
])
export const DRAFT = 'self.checkpoint.v6.draft'
const MAX_LOG = 25000
// String.length counts UTF-16 code units. A JSON file written by this app
// needs at most three UTF-8 bytes per unit, even for non-BMP characters.
export const MAX_TEXT = 3000000
// An imported copy must have space for a rule boundary even when its
// source had only enough room to record a clock and save revision.
// Only validated chapter metadata can use this extra space.
const MAX_CHAPTER_TEXT = 2048
export const MAX_FILE = MAX_TEXT + MAX_CHAPTER_TEXT
const MINUTE = 60000
const DAY = 1440 * MINUTE
const EAST = 14 * 60 * MINUTE
const EARLIEST = Date.UTC(2000, 0, 1)
const LATEST = Date.UTC(10000, 0, 1) - EAST
export const nonce = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(16).padStart(8, '0')).join('')
const validId = (id) => typeof id === 'string' && /^[0-9a-f]{24}$/.test(id)
const safeTime = (t) => Number.isSafeInteger(t) && t >= 0 && t < LATEST
export function storageProblem(err) {
  if (err?.name === 'QuotaExceededError') return '本机空间不足。请先导出备份，再腾出空间重试。'
  if (err?.name === 'SecurityError') return '浏览器没有开放本机存储。离开前请导出备份。'
  return err?.message || '写入本机失败。离开前请导出备份。'
}
// UTC+14 is the latest possible civil day at the instant of departure.
const lastDepartureDay = (epoch) => new Date(epoch + EAST).toISOString().slice(0, 10)
const obj = (o) => o && typeof o === 'object' && !Array.isArray(o)
const allowed = new Set([
  'travel',
  'stepAway',
  'greet',
  'write',
  'invite',
  'accept',
  'decline',
  'collect',
  'give',
  'make',
  'post',
  'readPage',
  'seek',
])
const recordKeys = [
  'format',
  'rules',
  'id',
  'epoch',
  'last',
  'min',
  'revision',
  'seed',
  'draft',
  'log',
  'markers',
  'glimpses',
  'pencil',
  'folds',
  'chapters',
]
const actionKeys = ['type', 'text', 'target', 'place', 'island', 'item', 'at', 'intent', 'x', 'z', 'beacon']

export function minutesAt(record, now = Date.now()) {
  requireThat(safeTime(now), '请检查设备时间。')
  return Math.max(record.min, Math.floor((now - record.epoch) / MINUTE))
}

// The active clock, import id, revision and log must remain writable. Neither
// the choice history nor its seed can be replaced under a running simulation.
function lockOrigin(r) {
  freezeTree(r.draft)
  if (r.chapters) {
    freezeTree(r.chapters)
    Object.defineProperty(r, 'chapters', { writable: false, configurable: false })
  }
  for (const key of ['format', 'rules', 'epoch', 'seed', 'draft']) {
    Object.defineProperty(r, key, { writable: false, configurable: false })
  }
  return r
}

export function startRecord(draft, now = Date.now(), seed = crypto.getRandomValues(new Uint32Array(1))[0]) {
  const r = {
    format: FORMAT,
    rules: RULES,
    id: nonce(),
    epoch: now,
    last: now,
    min: 0,
    revision: null,
    seed,
    draft: structuredClone(draft),
    log: [],
  }
  checkRecord(r, now, true)
  return lockOrigin(r)
}

function checkAction(a, count) {
  if (a?.type === 'sortChest') {
    requireThat(validChestAction(a), '木箱清单里的物件或先后顺序不对。')
    return
  }
  if (BREAD_ACTIONS.includes(a?.type)) {
    requireThat(validBreadAction(a), '这顿饭没有相应的地点或纸包。')
    return
  }
  if (a?.type === 'speak') {
    requireThat(validSpeech(a) && a.target < count, '这句当面说的话没有对应的约纸或见面记录。')
    return
  }
  if (CLIPPING_ACTIONS.includes(a?.type)) {
    requireThat(validClipping(a) && a.target < count, '请核对留言册的页码和摘句。')
    return
  }
  if (MEETING_ACTIONS.includes(a?.type)) {
    requireThat(validMeeting(a) && a.target < count, '这次会面的记录不完整。')
    return
  }
  if (a?.type === 'setContact') {
    requireThat(validContact(a) && a.target < count, '这次收信安排不完整。')
    return
  }
  if (AFTER_ACTIONS.includes(a?.type)) {
    requireThat(validAfterAction(a) && (!('target' in a) || a.target < count), '这次歇息的记录不完整。')
    return
  }
  if (FAIR_ACTIONS.includes(a?.type)) {
    requireThat(validFairAction(a), '开放日手记里的动作或样式不对。')
    return
  }
  if (SILL_ACTIONS.includes(a?.type)) {
    requireThat(validSillAction(a), '窗台上的动作或育苗盆编号不对。')
    return
  }
  if (CARD_ACTIONS.includes(a?.type)) {
    requireThat(validCardAction(a), '明信片的笔迹或版次不完整。')
    return
  }
  requireThat(obj(a) && Object.hasOwn(a, 'type') && allowed.has(a.type), '存档中有不认识的操作。')
  requireThat(Object.keys(a).every((k) => actionKeys.includes(k)))
  if ('beacon' in a) requireThat(a.type === 'post' && typeof a.beacon === 'boolean')
  if (a.type === 'readPage')
    requireThat(Number.isSafeInteger(a.item) && a.item > 0 && Object.keys(a).length === 2)
  if (a.type === 'stepAway') requireThat(validStep(a) && Object.keys(a).length === 3)
  else requireThat(!('x' in a || 'z' in a))
  if ('target' in a) requireThat(Number.isInteger(a.target) && a.target >= 0 && a.target < count)
  if ('text' in a) requireThat(typeof a.text === 'string' && a.text.length <= 500)
  if ('intent' in a)
    requireThat(a.type === 'write' && typeof a.intent === 'string' && Object.hasOwn(INTENTS, a.intent))
  if ('island' in a) requireThat(typeof a.island === 'string' && a.island.length <= 12)
  if ('place' in a) requireThat(PLACES.includes(a.place))
  if ('item' in a)
    requireThat((typeof a.item === 'string' && a.item.length <= 64) || Number.isSafeInteger(a.item))
  if ('at' in a) requireThat(Number.isSafeInteger(a.at) && a.at >= 0)
}

function sameRules(r) {
  requireThat(r.rules === RULES, '这份档案使用另一版生活规则。请用启程时的游戏打开，或用共同起点重新出发。')
}

function checkRecord(r, now, creating = false, continuing = false) {
  requireThat(obj(r) && r.format === FORMAT, '只能读取新版 Checkpoint 档案。旧版存档请在 Alpha 2 打开。')
  if (!continuing) sameRules(r)
  else requireThat(canContinue(r.rules), '这份档案需要用启程时的版本打开。')
  requireThat(Object.keys(r).every((k) => recordKeys.includes(k)))
  requireThat(validId(r.id) && (validId(r.revision) || r.revision === null))
  requireThat(Number.isInteger(r.seed) && r.seed >= 0 && r.seed <= 0xffffffff)
  requireThat(safeTime(now) && safeTime(r.epoch) && safeTime(r.last) && r.last >= r.epoch && safeTime(r.min))
  requireThat(r.min <= Math.floor((r.last - r.epoch) / MINUTE), '时间记录不一致。')
  requireThat(r.epoch >= EARLIEST && r.last <= now + DAY, '请核对设备日期与存档时间。')
  requireThat(Array.isArray(r.log) && r.log.length <= MAX_LOG)
  checkChapters(r)
  checkFolds(r)
  checkDraft(r.draft, true, creating ? dateString(now) : lastDepartureDay(r.epoch))
  if ('bread' in r.draft)
    requireThat(hasRule(r.chapters?.[0].rules ?? r.rules, BREAD), '旧起点没有留下这项吃法。')
  if ('marking' in r.draft)
    requireThat(hasRule(r.chapters?.[0].rules ?? r.rules, BENCH), '旧起点没有留下做记号的习惯。')
  if ('tiredSeat' in r.draft)
    requireThat(hasRule(r.chapters?.[0].rules ?? r.rules, SEATS), '旧起点没记过累时会坐在哪儿。')
  if ('glimpses' in r) {
    const seen = r.glimpses
    requireThat(
      hasRule(r.rules, GLIMPSE) &&
        Array.isArray(seen) &&
        seen.length <= r.draft.count &&
        Object.keys(seen).length === seen.length &&
        new Set(seen).size === seen.length &&
        [...seen].every((n) => Number.isInteger(n) && n >= 0 && !Object.is(n, -0) && n < r.draft.count),
      '旁观记录与出发时的人数不符。',
    )
  }
  if ('markers' in r) {
    requireThat(
      Array.isArray(r.markers) &&
        r.markers.length === r.draft.count &&
        r.markers.every((id) => id === null || (Number.isSafeInteger(id) && id > 0)),
    )
  }
  let at = 0,
    version = 0,
    left = EXTRA_INK
  for (const entry of r.log) {
    requireThat(obj(entry) && Number.isSafeInteger(entry.min) && entry.min >= at && entry.min <= r.min)
    requireThat(Object.keys(entry).every((k) => k === 'min' || k === 'action'))
    checkAction(entry.action, r.draft.count)
    if (entry.action.type === 'drawCard') {
      requireThat(entry.action.version === version++, '原件的版次不符。')
      left -= entry.action.strokes.length
      requireThat(left >= 0, '原件的笔迹太多。')
    }
    at = entry.min
  }
  if ('pencil' in r)
    requireThat(
      r.pencil?.type === 'drawCard' &&
        validCardAction(r.pencil) &&
        r.pencil.version === version &&
        r.pencil.strokes.length <= left,
      '未落定的画稿与原件不符。',
    )
}

function fits(text, data) {
  if (text.length < MAX_TEXT) return true
  if (
    text.length >= MAX_FILE ||
    data?.format !== FORMAT ||
    !Array.isArray(data.chapters) ||
    !Array.isArray(data.log)
  )
    return false
  // Validate before stringifying anything supplied by an importer. The
  // chapter list is strictly increasing and bounded by the known editions.
  try {
    checkChapters(data)
  } catch {
    return false
  }
  const extra = JSON.stringify({ chapters: data.chapters }).length - 1
  return extra <= MAX_CHAPTER_TEXT && text.length - extra < MAX_TEXT
}
function decode(text) {
  requireThat(typeof text === 'string' && text.length < MAX_FILE, '档案太大，无法载入。')
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw Error(text.length >= MAX_TEXT ? '档案太大，无法载入。' : '文件不是有效的 JSON。')
  }
  requireThat(fits(text, data), '档案太大，无法载入。')
  return data
}

export function parseRecord(text, now = Date.now()) {
  const r = decode(text)
  checkRecord(r, now)
  return lockOrigin(r)
}

// Old development builds did not record rules. There is no reliable way
// to deduce them from dates, seeds or the action log. Inspect only the
// sealed origin. Never run an unknown log, including on import.
export function archivedOrigin(text) {
  const r = decode(text)
  if (!obj(r) || r.format !== FORMAT || r.rules === RULES) return null
  requireThat(
    !Object.hasOwn(r, 'rules') || (typeof r.rules === 'string' && /^[a-z0-9.-]{1,60}$/i.test(r.rules)),
  )
  requireThat(validId(r.id) && safeTime(r.epoch) && r.epoch >= EARLIEST)
  requireThat(Number.isInteger(r.seed) && r.seed >= 0 && r.seed <= 0xffffffff)
  requireThat(Array.isArray(r.log) && r.log.length <= MAX_LOG && safeTime(r.min))
  checkDraft(r.draft, true, lastDepartureDay(r.epoch))
  const last = canContinue(r.rules) && safeTime(r.last) ? r.last : 0
  return freezeTree({ id: r.id, rules: r.rules ?? '未标记的内测版', draft: r.draft, seed: r.seed, last })
}

export function baseWorld(record) {
  sameRules(record)
  return initialWorld(record)
}

function initialWorld(record) {
  checkChapters(record)
  const first = record.chapters?.[0].rules ?? record.rules
  const { checkpoint, starts } = seal(record.draft, record.seed, lastDepartureDay(record.epoch), first)
  const w = createWorld(checkpoint, starts, record.seed, first)
  bindBook(w, record)
  return w
}

// The log normally only grows by appending one action. Count its serialized
// length incrementally, reserving space for later clocks and a full revision.
// pack() checks the exact serialized snapshot again before it can be written.
const sizes = new WeakMap()
function reservedLength(record) {
  const { chapters, ...contents } = record
  return JSON.stringify({
    ...contents,
    revision: record.id,
    min: Number.MAX_SAFE_INTEGER,
    last: Number.MAX_SAFE_INTEGER,
  }).length
}

// A walk can be interrupted by a letter, opening an album or closing
// the browser. Keep one ordinary local arrival possible even then.
const LANDING =
  1 +
  Math.max(
    ...PLACES.map(
      (place) =>
        JSON.stringify({
          min: Number.MAX_SAFE_INTEGER,
          action: { type: 'travel', place },
        }).length,
    ),
  )
const landingRoom = (w) => (w?.me.away ? LANDING : 0)

// No intervention, clock tick, read receipt or extra text in the save.
// Taking a page out must still be possible at the very edge of capacity.
export function editFolds(record, w, edit) {
  sameRules(record)
  changeLeaves(w, record, edit, (folds) => {
    if (record.folds && JSON.stringify(folds).length <= JSON.stringify(record.folds).length) return
    requireThat(reservedLength({ ...record, folds }) + landingRoom(w) < MAX_TEXT, '记录空间不足，夹页未变。')
  })
  sizes.delete(record)
}

// An unconfirmed pencil draft survives a reload but never enters the
// intervention log or the world until its author explicitly commits it.
export function holdPencil(record, w, turn, strokes) {
  sameRules(record)
  requireThat(sameBook(w, record), '这份手记和当前世界不相符，草稿未变。')
  const c = w.me.card
  if (Array.isArray(strokes) && strokes.length === 0) {
    delete record.pencil
    sizes.delete(record)
    return
  }
  const pencil = { type: 'drawCard', version: c.version, turn, strokes: structuredClone(strokes) }
  requireThat(validCardAction(pencil) && strokes.length <= c.left, '原件放不下这份草图。')
  const length = reservedLength({ ...record, pencil })
  requireThat(length + landingRoom(w) < MAX_TEXT, '行动记录空间不足，未保存这笔草稿。')
  record.pencil = pencil
  sizes.delete(record)
}

// Deliberately outside the timeline of player actions. A bookmark can
// change the order of the viewer's choices, never a character's memory.
export function markFrame(record, owner, id, w) {
  sameRules(record)
  requireThat(!w || sameBook(w, record), '这份手记和当前世界不相符，书签未变。')
  requireThat(Number.isInteger(owner) && owner >= 0 && owner < record.draft.count)
  requireThat(id === null || (Number.isSafeInteger(id) && id > 0))
  const markers = record.markers?.slice() ?? Array(record.draft.count).fill(null)
  markers[owner] = id
  const length = reservedLength({ ...record, markers })
  requireThat(length + landingRoom(w) < MAX_TEXT, '记录空间不足，尚未放入书签。')
  requireThat(!w || setFilmMark(w, owner, id), '已无法回到这段片段。')
  record.markers = markers
  sizes.delete(record)
}
// Optional spectator metadata. The world, its rule log and its private
// film marks are never derived from this list. A maximum of eight numbers.
export function noteScreening(record, owner, w) {
  sameRules(record)
  requireThat(!w || sameBook(w, record), '这份手记和当前世界不相符，旁观记录未变。')
  requireThat(Number.isInteger(owner) && owner >= 0 && !Object.is(owner, -0) && owner < record.draft.count)
  if (record.glimpses?.includes(owner)) return false
  const glimpses = [...(record.glimpses ?? []), owner]
  requireThat(
    reservedLength({ ...record, glimpses }) + landingRoom(w) < MAX_TEXT,
    '档案已满，这次旁观无法记下。',
  )
  record.glimpses = glimpses
  sizes.delete(record)
  return true
}
function usage(record) {
  const old = sizes.get(record)
  if (old?.log === record.log && old.count === record.log.length) return old.length
  const length = reservedLength(record)
  sizes.set(record, { log: record.log, count: record.log.length, length })
  return length
}
function entryLength(record, entry) {
  return JSON.stringify(entry).length + Number(record.log.length > 0)
}
// This is the action ledger, separate from the browser's storage quota.
// Counting the shortest possible command gives a lower bound, not a
// promise that a particular trip or letter will fit.
export function recordSpace(record, minute = record.min) {
  const rows = Math.max(0, MAX_LOG - record.log.length)
  const units = Math.max(0, MAX_TEXT - 1 - usage(record))
  const at = Math.max(minute, record.log.at(-1)?.min ?? 0)
  const minimum = entryLength(record, { min: at, action: { type: 'seek' } })
  return {
    rows,
    units,
    near: rows <= MAX_LOG / 20 || units <= MAX_TEXT / 20,
    full: rows === 0 || units < minimum,
  }
}

// Evaluate a concrete list and, optionally, its reverse at this minute.
// This is a preview, not a reservation. It cannot predict another write.
export function fitsActions(record, minute, ...actions) {
  const { rows, units } = recordSpace(record, minute)
  if (rows < actions.length) return false
  let left = units
  for (let i = 0; i < actions.length; i++) {
    left -= entryLength(record, { min: minute, action: actions[i] })
    if (i && !record.log.length) left--
  }
  return left >= 0
}

// Leaving the edge of a site is a real command. Don't spend a player's
// last row on the first step when they meant to reach the next door.
export function canWalk(record, at, action) {
  const { rows, units } = recordSpace(record, at)
  const leaving = entryLength(record, { min: at, action })
  return rows >= 2 && units >= leaving + LANDING
}
function ledgerFull(message) {
  const err = Error(message)
  err.code = 'LEDGER_FULL'
  throw err
}

export function intervene(record, w, action) {
  sameRules(record)
  // structuredClone drops symbols, prototypes and non-enumerable fields.
  // Reject a decorated command before a copy can turn it into a valid one.
  requireThat(
    obj(action) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(action)) &&
      Reflect.ownKeys(action).every((key) => {
        const descriptor = Object.getOwnPropertyDescriptor(action, key)
        return typeof key === 'string' && descriptor.enumerable && Object.hasOwn(descriptor, 'value')
      }),
    '请核对这次操作。',
  )
  if (action.type === 'sortChest') checkAction(action, record.draft.count)
  const copy = structuredClone(action)
  checkAction(copy, record.draft.count)
  requireThat(
    safeTime(w.min) && w.min >= record.min && w.min >= (record.log.at(-1)?.min ?? 0),
    '行动时间早于已记录的历史。',
  )
  const entry = { min: w.min, action: copy }
  if (copy.type === 'stepAway' && !canWalk(record, w.min, copy))
    ledgerFull(
      recordSpace(record, w.min).full
        ? '行动记录已满。你还在原地，可以看手记或导出备份。'
        : '步行要记下离开和到达。你还在原地，可以切到平面地图，直接去下一处。',
    )
  const drawing = action.type === 'drawCard' && record.pencil
  const length = usage(drawing ? { ...record, pencil: undefined } : record) + entryLength(record, entry)
  if (record.log.length >= MAX_LOG || length >= MAX_TEXT)
    ledgerFull(
      recordSpace(record, w.min).full
        ? '行动记录已满。这次没有行动，仍可导出已有记录。'
        : '这次行动写不下，什么也没改。短一些的记录或许还放得下。',
    )
  if (
    w.me.away &&
    copy.type !== 'travel' &&
    (record.log.length + 2 > MAX_LOG || length + LANDING >= MAX_TEXT)
  )
    ledgerFull('得留一笔记下散步的终点。请先选个地方停下。')
  const result = act(w, copy)
  if (result.ok) {
    if (drawing) delete record.pencil
    record.log.push(entry)
    sizes.set(record, { log: record.log, count: record.log.length, length })
  }
  return result
}

export async function restore(record, now = Date.now(), yieldFrame = async () => {}) {
  sameRules(record)
  return replay(record, now, yieldFrame)
}

function changeEdition(w, rules, entries, count) {
  const carry = !since(w, KEPT) && hasRule(rules, KEPT)
  useEdition(w, rules)
  if (carry) carryOverReplies(w, entries, count)
}

async function replay(record, now, yieldFrame) {
  const w = initialWorld(record)
  checkFolds(record)
  const leaves = record.folds?.leaves ?? []
  if (record.markers) beginFilmMarks(w, record.markers, record.min)
  const target = minutesAt(record, now)
  let started = performance.now()
  const chapters = record.chapters ?? []
  let part = 0,
    leaf = 0,
    actions = 0
  async function report() {
    await yieldFrame(w.min, target, actions, record.log.length)
    started = performance.now()
  }
  async function runUntil(until) {
    requireThat(safeTime(until) && until >= w.min && until <= target, '行动时间与存档不一致。')
    while (w.min < until) {
      const before = w.min
      advance(w, Math.min(until - w.min, 1440))
      requireThat(w.min > before, '无法继续推进时间。')
      if (performance.now() - started > 50) await report()
    }
  }
  for (let i = 0; i <= record.log.length; i++) {
    // At equal count and minute a continuation takes effect first. A
    // later chapter with no intervening actions can still be days away.
    while (chapters[part]?.count === i || leaves[leaf]?.count === i) {
      if (
        chapters[part]?.count === i &&
        (leaves[leaf]?.count !== i || chapters[part].min <= leaves[leaf].min)
      ) {
        await runUntil(chapters[part].min)
        part++
        changeEdition(w, chapters[part]?.rules ?? record.rules, record.log, i)
      } else {
        await runUntil(leaves[leaf].min)
        const ids = []
        while (leaves[leaf]?.count === i && leaves[leaf].min === w.min) ids.push(leaves[leaf++].id)
        captureLeaves(w, ids)
      }
    }
    const entry = record.log[i]
    if (!entry || w.min !== entry.min) await runUntil(entry ? entry.min : target)
    if (entry) {
      const action = structuredClone(entry.action)
      checkAction(action, record.draft.count)
      requireThat(act(w, action).ok, '行动记录与世界不一致。已停止读取，原档未变。')
      // A crowded evening can contain many actions within one minute.
      // Give cancellation and progress a chance even if time stands still.
      actions++
      if (actions % 512 === 0 || (actions % 32 === 0 && performance.now() - started > 50)) await report()
    }
  }
  finishLeaves(w, record)
  if (record.markers) record.markers = finishFilmMarks(w)
  return w
}

export const canContinue = (rules) => supportsEdition(rules) && rules !== RULES

// Replay every elapsed minute with its original decisions first. Only the
// newly named copy can take a new action under today's rules. No storage is
// touched here, even when validation fails or the player cancels the replay.
export async function continueRecord(text, now = Date.now(), yieldFrame = async () => {}) {
  const source = decode(text)
  checkRecord(source, now, false, true)
  const w = await replay(source, now, yieldFrame)
  const boundary = { rules: source.rules, count: source.log.length, min: w.min }
  const next = {
    ...source,
    id: nonce(),
    revision: null,
    rules: RULES,
    chapters: [...(source.chapters ?? []), boundary],
    min: w.min,
    last: Math.max(source.last, now),
  }
  changeEdition(w, RULES, source.log, source.log.length)
  pack(next, w, now)
  return { record: lockOrigin(next), world: w, passed: w.min - source.min }
}

export function pack(record, world, now = Date.now()) {
  if (record.folds) finishLeaves(world, record)
  requireThat(
    safeTime(record.min) && world.min >= record.min && safeTime(record.last) && record.last >= record.epoch,
    '存档时间不能倒退。',
  )
  const updated = {
    ...record,
    min: world.min,
    last: Math.max(now, record.last, record.epoch + MINUTE * world.min),
  }
  checkRecord(updated, now)
  const text = JSON.stringify(updated)
  requireThat(fits(text, updated), '档案超过容量上限，未覆盖之前的记录。')
  return text
}

// A revision guards against sequential writes by an older tab. Browser
// localStorage has no transactional cross-tab compare-and-swap.
export function vault(storage) {
  function draftFrom(json) {
    const d = decode(json)
    requireThat(obj(d) && validId(d.revision) && safeTime(d.at))
    checkDraft(d.data)
    return d
  }
  function readDraft() {
    const json = storage.getItem(DRAFT)
    return json == null ? null : draftFrom(json)
  }
  function saveDraft(data, revision) {
    requireThat((readDraft()?.revision ?? null) === revision, '另一窗口更新了草稿。请刷新后重新打开。')
    const d = { data: structuredClone(data), revision: nonce(), at: Date.now() }
    checkDraft(d.data)
    storage.setItem(DRAFT, JSON.stringify(d))
    return d.revision
  }
  function clearDraft(revision) {
    if ((readDraft()?.revision ?? null) === revision) storage.removeItem(DRAFT)
  }
  function recordFrom(id, raw, now = Date.now()) {
    requireThat(raw != null, '找不到这份存档。')
    const r = parseRecord(raw, now)
    requireThat(r.id === id)
    return r
  }
  function read(id) {
    requireThat(validId(id))
    return recordFrom(id, storage.getItem(SLOT + id))
  }
  function archive(id) {
    const old = typeof id === 'string' && id.startsWith('v1.')
    const key = old ? id.slice(3) : id
    requireThat(validId(key))
    const text = storage.getItem((old ? PREVIOUS_SLOT : SLOT) + key)
    const origin = archivedOrigin(text)
    requireThat(origin?.id === key, '档案已更新，请重新打开。')
    return { text, origin }
  }
  function otherRules(id, raw) {
    if (!validId(id) || typeof raw !== 'string') return false
    if (raw.length >= MAX_FILE) return true
    try {
      const r = decode(raw)
      return (
        obj(r) &&
        r.id === id &&
        typeof r.format === 'string' &&
        r.format.startsWith('self.checkpoint/') &&
        (r.format !== FORMAT || r.rules !== RULES)
      )
    } catch {
      return raw.length >= MAX_TEXT
    }
  }
  function legacyText(ref) {
    if (validId(ref)) {
      const raw = storage.getItem(SLOT + ref)
      requireThat(otherRules(ref, raw), '档案已更新，请重新打开。')
      return raw
    }
    requireThat(olderDrafts.has(ref) || (typeof ref === 'string' && /^v1\.[a-f0-9]{24}$/.test(ref)))
    const key = olderDrafts.get(ref) ?? PREVIOUS_SLOT + ref.slice(3)
    const text = storage.getItem(key)
    requireThat(text !== null, '原档已移走。')
    return text
  }
  function oldDraft(id = 'v1.draft') {
    requireThat(olderDrafts.has(id))
    const d = draftFrom(legacyText(id))
    requireThat(!Object.hasOwn(d.data, 'tiredSeat'))
    requireThat(id === 'v5.draft' || !Object.hasOwn(d.data, 'marking'))
    requireThat(id === 'v5.draft' || id === 'v4.draft' || !Object.hasOwn(d.data, 'bread'))
    return d
  }
  function list() {
    const out = []
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i)
      const draftId = Array.from(olderDrafts).find(([, key]) => key === k)?.[0]
      if (draftId) {
        const row = { id: draftId, archived: true, last: 0 }
        try {
          row.draft = oldDraft(row.id).data.name || '未署名'
        } catch {
          row.raw = true
        }
        out.push(row)
        continue
      }
      if (k?.startsWith(PREVIOUS_SLOT)) {
        const key = k.slice(PREVIOUS_SLOT.length)
        if (!validId(key)) continue
        const id = 'v1.' + key
        try {
          const { origin } = archive(id)
          out.push({
            id,
            archived: true,
            last: origin.last,
            name: origin.draft.name,
            date: origin.draft.date,
            rules: origin.rules,
          })
        } catch {
          out.push({ id, archived: true, last: 0, raw: true })
        }
        continue
      }
      if (!k?.startsWith(SLOT)) continue
      const id = k.slice(SLOT.length)
      if (!validId(id)) continue
      try {
        const r = read(id)
        out.push({
          id,
          name: r.draft.name,
          count: r.draft.count,
          epoch: r.epoch,
          last: r.last,
          date: r.draft.date,
          revision: r.revision,
        })
      } catch {
        try {
          const { origin } = archive(id)
          out.push({
            id,
            archived: true,
            last: origin.last,
            name: origin.draft.name,
            date: origin.draft.date,
            rules: origin.rules,
          })
        } catch {
          if (otherRules(id, storage.getItem(k))) out.push({ id, archived: true, raw: true, last: 0 })
          else out.push({ id, broken: true, last: 0 })
        }
      }
    }
    return out.sort((a, b) => b.last - a.last)
  }
  function write(r, w, now = Date.now()) {
    requireThat(validId(r.id))
    const existing = storage.getItem(SLOT + r.id)
    requireThat(
      existing != null
        ? r.revision != null && recordFrom(r.id, existing, now).revision === r.revision
        : r.revision === null,
      '这个档案已在别处更新或移除。未覆盖，请导出当前进度并重新打开。',
    )
    const rev = nonce()
    const text = pack({ ...r, revision: rev }, w, now)
    storage.setItem(SLOT + r.id, text)
    r.revision = rev
    r.min = w.min
    r.last = Math.max(now, r.last, r.epoch + MINUTE * w.min)
  }
  function remove(id, revision) {
    requireThat(read(id).revision === revision, '存档已更新，请刷新后再试。')
    storage.removeItem(SLOT + id)
  }
  function recoveryKey(id) {
    requireThat(id === 'draft' || validId(id))
    return id === 'draft' ? DRAFT : SLOT + id
  }
  function backupBad(id) {
    const raw = storage.getItem(recoveryKey(id))
    requireThat(typeof raw === 'string', '这份记录已不存在。')
    requireThat(!otherRules(id, raw), '另一版的记录已保留，请在本机档案里导出。')
    // A device clock running behind can make an intact slot temporarily
    // unreadable. Never treat that, or a storage access error, as corruption.
    let record
    try {
      if (id === 'draft') draftFrom(raw)
      else {
        record = decode(raw)
        checkRecord(record, record.last)
        requireThat(record.id === id)
      }
    } catch {
      return raw
    }
    if (record) requireThat(record.last <= Date.now() + DAY, '存档时间晚于本机时间，请先检查设备日期。')
    throw Error('这份记录可以正常读取，请重新打开。')
  }
  function discardBad(id, previousText) {
    const key = recoveryKey(id)
    requireThat(
      backupBad(id) === previousText && storage.getItem(key) === previousText,
      '这份记录已在另一窗口更新，未移除。',
    )
    storage.removeItem(key)
  }
  return {
    readDraft,
    saveDraft,
    clearDraft,
    read,
    list,
    write,
    remove,
    backupBad,
    discardBad,
    archive,
    legacyText,
    oldDraft,
  }
}

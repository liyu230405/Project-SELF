import { visibleEvents, who } from './events.js'
import { diaryWindow, contactWindow } from './diary.js'
import { FOLDS, hasRule, since } from './editions.js'
import { breakPose } from './break-frame.js'
import { validBenchShot } from './shelf-frame.js'
import { makingTrail } from './item-trail.js'
import { sameBook } from './book-owner.js'

// These are private pieces of paper. They do not keep simulation events
// alive, become knowledge for anyone, or make an unanswered letter current.
export const LEAF_LIMIT = 32
const pages = new WeakMap()
const natural = (n) => Number.isSafeInteger(n) && n >= 0 && !Object.is(n, -0)
const positive = (n) => natural(n) && n > 0
const strict = (obj, names) =>
  obj &&
  typeof obj === 'object' &&
  !Array.isArray(obj) &&
  Object.keys(obj).length === names.length &&
  names.every((n) => Object.hasOwn(obj, n))
const list = (a) => Array.isArray(a) && Object.keys(a).length === a.length

function check(ok, message = '夹页记录不完整，原档未变。') {
  if (!ok) throw Error(message)
}

// Selection order is independent of reading order. A single leaf may
// stand alone, including one made before the very first letter arrives.
// A pair holds one letter and one moment. Nothing claims shared causality.
export function checkFolds(record, through = record.min) {
  if (!('folds' in record)) return
  check(hasRule(record.rules, FOLDS) && strict(record.folds, ['leaves', 'pairs']))
  const { leaves, pairs } = record.folds
  check(list(leaves) && leaves.length && leaves.length <= LEAF_LIMIT)
  check(list(pairs) && pairs.length * 2 <= leaves.length)
  const ids = new Set()
  let previous = record.chapters?.findLast((c) => !hasRule(c.rules, FOLDS)) ?? { count: 0, min: 0 }
  for (const leaf of leaves) {
    check(strict(leaf, ['id', 'min', 'count']))
    const { id, min, count } = leaf
    check(positive(id) && !ids.has(id) && natural(min) && natural(count))
    check(min >= previous.min && count >= previous.count && min <= through && count <= record.log.length)
    check(min >= (record.log[count - 1]?.min ?? 0) && min <= (record.log[count]?.min ?? through))
    ids.add(id)
    previous = leaf
  }
  for (const pair of pairs) {
    check(list(pair) && pair.length === 2 && ids.delete(pair[0]) && ids.delete(pair[1]))
  }
}

export function isLetter(w, e) {
  return (
    e.kind === 'message' &&
    e.verb === '寄出一封信' &&
    e.actor >= 0 &&
    e.target === -1 &&
    !e.withdrawn &&
    e.participants.includes(-1) &&
    !!who(w, e.actor)
  )
}

function moment(w, e) {
  if (e.actor !== -1 || e.withdrawn) return null
  const page = { id: e.id, at: e.at, verb: e.verb, island: e.island, place: e.place, text: e.detail }
  if (e.kind === 'rest') {
    const kind = breakPose(e)
    if (kind === 'table' || kind === 'window') return { ...page, kind }
  }
  if (!positive(e.item)) return null
  if (e.kind === 'discovery' && e.verb.startsWith('发现')) {
    // I can draw the side I saw. Today's exhibit may be another
    // original altogether, and the author may still be unknown.
    if (e.exhibit?.beat === 'show' && validBenchShot(e.exhibit)) {
      const { kind, piece, mark } = e.exhibit
      page.exhibit = { kind, piece, mark }
    }
    return { ...page, kind: 'display' }
  }
  if (e.kind === 'sill' && e.sill && ['placePot', 'markPot', 'turnPot', 'takePot'].includes(e.sillAction)) {
    const { face, side, marks } = e.sill
    const window = side === 1 ? '晨窗' : '晚窗'
    const dot = face === 1 ? '右' : '左'
    return {
      ...page,
      kind: 'sill',
      rim: `${window} · 盆沿的圆点在${dot}边${marks.length ? ' · ' + marks.length + ' 道刻痕' : ''}`,
    }
  }
  if (e.kind === 'item' && e.verb === '动手制作') {
    const trail = makingTrail(w, e.id)
    if (!trail || trail.at !== e.at || trail.island !== e.island) return null
    page.place = trail.place
    if (trail.found) page.material = trail.found
    return { ...page, kind: 'make' }
  }
  return null
}

// Use the same two projections as the actual journal and contact entries.
// No address, live location, reason, event link or unseen authorship on
// these pages. A later visit cannot fill in an earlier blank.
export function availableLeaves(w) {
  if (!since(w, FOLDS)) return []
  const events = visibleEvents(w)
  const diary = diaryWindow(events)
  const candidates = new Set(diary)
  for (const author of w.me.known) for (const e of contactWindow(events, author)) candidates.add(e)
  const result = []
  for (const e of candidates) {
    if (isLetter(w, e))
      result.push({ kind: 'letter', id: e.id, at: e.at, name: who(w, e.actor).name, text: e.detail })
  }
  for (const e of diary) {
    const page = moment(w, e)
    if (page) result.push(page)
  }
  return result.sort((a, b) => b.id - a.id)
}

const missing = '这一页已经不在最近的手记或来往里了。'
function select(w, ids) {
  const choices = new Map(availableLeaves(w).map((p) => [p.id, p]))
  const result = []
  for (const id of ids) {
    const page = choices.get(id)
    check(page && page.at <= w.min, missing)
    result.push(page)
  }
  return result
}

// Called only on the provisional world, at the exact replay cursor of
// each selection. Reading the current event pool at the end would lose
// old letters and make same-minute actions indistinguishable.
export function captureLeaves(w, ids) {
  const map = pages.get(w) ?? new Map()
  for (const page of select(w, ids)) map.set(page.id, page)
  pages.set(w, map)
}

const letter = (p) => p.kind === 'letter'
const partner = (folds, id) => folds.pairs.find((pair) => pair.includes(id))?.find((n) => n !== id) ?? null

function verifySides(folds, map) {
  check(folds.leaves.length === map.size && folds.leaves.every((l) => map.has(l.id)))
  for (const [a, b] of folds.pairs)
    check(letter(map.get(a)) && !letter(map.get(b)), '只能把一封来信和一幕亲历夹在一起。')
}

export function finishLeaves(w, record) {
  check(sameBook(w, record), '这份手记和当前世界不相符，夹页未变。')
  if (record.folds) verifySides(record.folds, pages.get(w) ?? new Map())
}

// Newest selection first. Looking at either face never reorders the stack.
export function foldedPages(w, record) {
  const { folds } = record
  if (!folds) return []
  finishLeaves(w, record)
  const map = pages.get(w)
  const result = []
  const seen = new Set()
  for (const { id } of [...folds.leaves].reverse()) {
    if (seen.has(id)) continue
    const other = partner(folds, id)
    seen.add(other)
    const a = map.get(id),
      b = map.get(other) ?? null
    result.push(letter(a) ? { front: a, back: b } : { front: b, back: a })
  }
  return structuredClone(result)
}

// Build and check the complete replacement before publishing anything.
// A swap leaves the previous page intact. Only "remove" takes a leaf out.
export function changeLeaves(w, record, edit, ensureRoom) {
  check(
    edit &&
      typeof edit === 'object' &&
      [Object.prototype, null].includes(Object.getPrototypeOf(edit)) &&
      Reflect.ownKeys(edit).every((k) => {
        const d = Object.getOwnPropertyDescriptor(edit, k)
        return ['type', 'id', 'prior', 'choice'].includes(k) && d.enumerable && Object.hasOwn(d, 'value')
      }) &&
      Object.hasOwn(edit, 'type') &&
      Object.hasOwn(edit, 'id') &&
      (edit.type === 'pair' ? positive(edit.choice) : edit.choice == null) &&
      (edit.type === 'keep' ? edit.prior == null : edit.prior == null || positive(edit.prior)),
    '请核对这次夹页操作。',
  )
  check(since(w, FOLDS) && natural(w.min) && w.min >= record.min && w.min >= (record.log.at(-1)?.min ?? 0))
  finishLeaves(w, record)
  const { type, id, prior = null, choice } = edit
  const next = structuredClone(record.folds ?? { leaves: [], pairs: [] })
  const map = new Map(pages.get(w))
  const keep = (n) => {
    check(positive(n) && !map.has(n))
    check(next.leaves.length < LEAF_LIMIT, '夹页已满。取下一页以后再夹新的，已经留下的可以重新搭配。')
    const [page] = select(w, [n])
    map.set(n, page)
    next.leaves.push({ id: n, min: w.min, count: record.log.length })
  }
  if (type === 'keep') keep(id)
  else {
    check(map.has(id) && prior === partner(next, id), '夹页已经变了，请重新翻开。')
    if (type === 'pair') {
      if (!map.has(choice)) keep(choice)
      check(!partner(next, choice), '这一页已经夹在别处，请先分开。')
      check(letter(map.get(id)) !== letter(map.get(choice)), '请选一封信和一幕亲历。')
    } else if (type === 'remove') {
      map.delete(id)
      next.leaves = next.leaves.filter((l) => l.id !== id)
    } else check(type === 'split' && prior !== null)
    next.pairs = next.pairs.filter((pair) => !pair.includes(id))
    if (type === 'pair') next.pairs.push(letter(map.get(id)) ? [id, choice] : [choice, id])
  }
  if (next.leaves.length) {
    checkFolds({ ...record, folds: next }, w.min)
    verifySides(next, map)
    ensureRoom(next)
    record.folds = next
    pages.set(w, map)
  } else {
    delete record.folds
    pages.delete(w)
  }
}

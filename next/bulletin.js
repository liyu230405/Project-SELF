import { prepend, record } from './events.js'
import { NOTES, since } from './editions.js'
import { reject, respond } from './social.js'

const desk = (me) => !me.away && ['码头', '图书馆'].includes(me.place)
const signed = (w, id) => Number.isInteger(id) && id >= 0 && !Object.is(id, -0) && w.me.known.includes(id)
const positive = (n) => Number.isSafeInteger(n) && n > 0
const canBind = (page) => positive(page.serial) && page.author >= 0

// An author may send the first letter after a rules change, referring to a
// page written earlier. Only the publication itself can identify that work.
// If it has aged out, keep the original words available for reading only.
function letterCopy(w, note) {
  if (canBind(note)) return { ...note }
  const event =
    w.events.find((e) => e.id === note.id) ??
    w.threadArchive
      ?.find((group) => group.owner === note.author && group.kind === 'work')
      ?.stories.flatMap((story) => story.steps)
      .find((e) => e.id === note.id)
  const beat = event?.thread
  if (
    event?.kind === 'public' &&
    event.visibility === 'public' &&
    event.actor === note.author &&
    event.at === note.at &&
    event.island === note.island &&
    beat?.kind === 'work' &&
    beat.stage === 'publish' &&
    beat.owner === note.author &&
    beat.title === note.title &&
    beat.theme === note.theme &&
    positive(beat.serial)
  )
    return { ...note, serial: beat.serial }
  return { ...note }
}

// Only a real author who has sent me the address of an actual publication
// can set aside the very copy they told me about. Never search by title.
export function keepLeaf(w, note, letter) {
  if (
    !signed(w, note.author) ||
    !w.notices.includes(note) ||
    letter.target !== -1 ||
    letter.kind !== 'message' ||
    letter.actor !== note.author ||
    letter.cause !== note.id ||
    letter.at < note.at ||
    !w.events.includes(letter)
  )
    return
  const store = (w.keptPages ??= {})
  const pair = (store[note.author] ??= [])
  if (pair.some((p) => p.id === note.id)) return
  pair.push({ ...letterCopy(w, note), letter: letter.id, posted: letter.at, message: letter.detail })
  if (pair.length > 2) pair.splice(1, 1)
}

// Addressed letters can be read at home. A letter names the work and its
// public notebook, but does not include the author's steps or serial number.
function kept(w, target) {
  return signed(w, target) ? (w.keptPages?.[target] ?? []) : []
}
function card(w, page) {
  return {
    id: page.id,
    at: page.at,
    title: page.title,
    by: signed(w, page.author) ? w.people[page.author].name : '一位岛民',
    read: !!w.me.readPages?.includes(page.id),
  }
}
export function references(w, target) {
  return kept(w, target).map((page) => ({
    ...card(w, page),
    target,
    letter: page.letter,
    posted: page.posted,
    island: page.island,
    message: page.message,
  }))
}
export function savedLine(w, target) {
  if (!signed(w, target)) return null
  const saved = w.me.relationships[target].clipping
  if (!saved) return null
  const { source, page, title, island, at, text, theme, posted } = saved
  return { source, page, title, island, at, text, theme, posted, target, by: w.people[target].name }
}
export function myPages(w) {
  return w.me.known.flatMap((target) => {
    const letters = references(w, target)
    const line = savedLine(w, target)
    return letters.length || line ? [{ target, by: w.people[target].name, letters, line }] : []
  })
}

// Pages in a public book are still open to strangers. The two reserved
// leaves are handed out at the same places. They never expand the public
// board or the set of notices that someone else can use for inspiration.
function available(w) {
  if (!desk(w.me)) return []
  const here = (n) => n.author >= 0 && n.island === w.me.island
  const list = w.notices.filter(here)
  for (const id of w.me.known)
    for (const page of kept(w, id)) {
      if (!here(page)) continue
      const index = list.findIndex((n) => n.id === page.id)
      if (index < 0) list.push(page)
      else list[index] = page
    }
  return list
}

export function localPages(w) {
  return available(w).map((n) => card(w, n))
}

export function readPage(w, id) {
  const notice = available(w).find((n) => n.id === id)
  if (!notice) return reject('这页不在手边的留言册里。')
  const page = card(w, notice)
  if (page.read) return reject('读过这一页了。')
  const message = page.by + '在《' + page.title + '》里写道，“' + notice.excerpt + '”'
  w.me.activity = '读到制作笔记'
  record(w, -1, 'discovery', w.me.activity, message, { cause: id })
  if (since(w, NOTES)) {
    // IDs can expire out of order. The public board (32) and up to two
    // kept pages per known author (16) bound all reachable receipts.
    const ids = new Set(w.notices.map((n) => n.id))
    for (const target of w.me.known) for (const leaf of kept(w, target)) ids.add(leaf.id)
    w.me.readPages = [id, ...(w.me.readPages ?? []).filter((ref) => ids.has(ref))]
  } else prepend((w.me.readPages ??= []), id, 32)
  return respond(message, 'read')
}

function lines(notice) {
  return notice.excerpt.match(/[^。]+。/gu) ?? []
}

export function rereadPage(w, id) {
  const notice = available(w).find((n) => n.id === id)
  if (!notice || !w.me.readPages?.includes(id)) return null
  const result = { ...card(w, notice), excerpt: notice.excerpt }
  if (!canBind(notice) && signed(w, notice.author)) result.readOnly = true
  if (canBind(notice) && signed(w, notice.author)) {
    result.clip = { target: notice.author, theme: notice.theme, lines: lines(notice) }
  }
  return result
}

const shape = {
  copyLine: ['type', 'target', 'page', 'line', 'replace'],
  putLineBack: ['type', 'target', 'source'],
}
export const CLIPPING_ACTIONS = Object.freeze(Object.keys(shape))
export function validClipping(a) {
  if (
    !a ||
    typeof a !== 'object' ||
    Array.isArray(a) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(a)) ||
    !CLIPPING_ACTIONS.includes(a.type)
  )
    return false
  const keys = shape[a.type]
  if (
    keys.length !== Reflect.ownKeys(a).length ||
    !keys.every((k) => Object.hasOwn(a, k)) ||
    !Number.isInteger(a.target) ||
    a.target < 0 ||
    a.target >= 8 ||
    Object.is(a.target, -0)
  )
    return false
  if (a.type === 'putLineBack') return positive(a.source)
  return (
    positive(a.page) &&
    (Object.is(a.line, 0) || a.line === 1) &&
    (Object.is(a.replace, 0) || positive(a.replace))
  )
}

export function clippingAction(w, a) {
  if (!validClipping(a) || !signed(w, a.target)) return reject('先核对本人的摘句。')
  const r = w.me.relationships[a.target]
  const old = r.clipping
  const name = w.people[a.target].name
  if (a.type === 'putLineBack') {
    if (old?.source !== a.source) return reject('这一行已经换过了。')
    const message = '取下了从' + name + '的《' + old.title + '》里摘的一行。原稿没有变化。'
    record(w, -1, 'note', '取下摘句', message, { cause: old.source })
    delete r.clipping
    return respond(message)
  }
  if ((old?.source ?? 0) !== a.replace) return reject('手记里那句已经变了。先看清楚再换吧。')
  const page = available(w).find((n) => n.id === a.page && n.author === a.target)
  if (!page || !canBind(page) || !w.me.readPages?.includes(page.id))
    return reject('要在原岛亲手翻过这一页，才能摘下这句话。')
  const text = lines(page)[a.line]
  if (!text || (old?.page === page.id && old.line === a.line)) return reject('这回没有新的摘句。')
  const detail =
    '从' + name + '的《' + page.title + '》里' + (old ? '换了' : '摘了') + '一行，夹在我的手记里。'
  const event = record(w, -1, 'note', old ? '换一句' : '摘了一行', detail, { cause: page.id })
  r.clipping = {
    source: event.id,
    at: event.at,
    owner: a.target,
    page: page.id,
    line: a.line,
    posted: page.at,
    title: page.title,
    serial: page.serial,
    island: page.island,
    theme: page.theme,
    text,
  }
  return respond(detail)
}

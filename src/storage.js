import { VERSION, checkpoint, recover, fork, createWorld } from './sim.js'
import { themes, places, colors, props } from './catalog.js'
export const slot = 'self.archipelago.v4.1'
export const MAX_LINES = 8
export function isolatedSlots(getStorage = () => globalThis.localStorage) {
  let backend = null
  // The initial access can be refused by file:// readers and restricted iframes.
  // Never pretend an existing save was cleared if an actual write later fails.
  try {
    backend = getStorage()
    backend.getItem(slot + '.local')
  } catch {
    backend = null
  }
  const memory = new Map()
  const store = backend || {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
    removeItem: (key) => memory.delete(key),
  }
  return {
    temporary: !backend,
    get(sample) {
      const name = slot + (sample ? '.demo' : '.local')
      return {
        getItem: () => store.getItem(name),
        setItem: (_, value) => store.setItem(name, value),
        removeItem: () => store.removeItem(name),
      }
    },
  }
}
const STORE_LIMIT = 3900000
const ok = (pass, msg = '这份档案有缺项或数据损坏。') => {
  if (!pass) throw new Error(msg)
}
const num = (n, a, b) => Number.isSafeInteger(n) && n >= a && n <= b
const arr = (a, limit) => Array.isArray(a) && a.length <= limit
const str = (s, limit = 500) => typeof s === 'string' && s.length <= limit
function safeTree(v, d = 0) {
  ok(d < 20)
  if (v === null || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)) || str(v, 150000))
    return
  if (Array.isArray(v)) {
    ok(v.length < 1100)
    for (const x of v) safeTree(x, d + 1)
    return
  }
  ok(typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype)
  for (const k of Object.keys(v)) {
    ok(!['__proto__', 'constructor', 'prototype'].includes(k) && k.length <= 54)
    safeTree(v[k], d + 1)
  }
}
const collections =
  'posts dms events track museum objects news read friends bag placed furniture demand shares plans papers cards study sketches likes visits schedule latest secrets notices'.split(
    ' ',
  )
function pieceOK(x, w) {
  return (
    x &&
    num(x.key, 1, w.seq) &&
    num(x.at, 0, w.min) &&
    num(x.author, 0, w.people.length - 1) &&
    num(x.theme, 0, 7) &&
    str(x.title, 100) &&
    str(x.letter) &&
    arr(x.steps, 3) &&
    x.steps.every((v) => num(v.at, 0, w.min) && str(v.text, 100))
  )
}
const storyOK = (s, m) => num(s.at, 0, m) && str(s.title) && str(s.body, 2500)
export function validateWorld(w) {
  ok(
    w?.version === VERSION &&
      num(w.min, 0, 120000000) &&
      num(w.seq, 0, 999999999) &&
      num(w.seed, 0, 4294967295) &&
      str(w.name, 32),
  )
  ok(
    typeof w.abundant === 'boolean' &&
      typeof w.locked === 'boolean' &&
      typeof w.lights === 'boolean' &&
      num(w.cash, 0, 100000000),
  )
  ok(w.stat && num(w.stat.visits, 0, 1000000) && num(w.stat.interactions, 0, 1000000))
  ok(
    w.cp &&
      Array.isArray(w.cp.answers) &&
      w.cp.answers.length === 10 &&
      w.cp.answers.every((s) => str(s, 270)) &&
      str(w.cp.name, 16) &&
      str(w.cp.date, 10) &&
      num(w.cp.coat, 0, 7) &&
      num(w.cp.skin, 0, 3) &&
      num(w.cp.hair, 0, 4) &&
      arr(w.cp.likes, 8),
  )
  w.cp = checkpoint(w.cp)
  ok(arr(w.people, 100) && w.people.length >= 50)
  const id = (x, allow = false) => num(x, allow ? -1 : 0, w.people.length - 1)
  for (const [j, p] of w.people.entries()) {
    ok(p.i === j && str(p.name, 24) && num(p.interest, 0, themes.length - 1) && places.includes(p.place))
    ok(
      num(p.coat, 0, colors.length - 1) &&
        num(p.hair, 0, 4) &&
        num(p.skin, 0, 3) &&
        str(p.activity) &&
        str(p.why),
    )
    for (const k of [
      'energy',
      'mood',
      'hunger',
      'social',
      'lonely',
      'curious',
      'trust',
      'work',
      'done',
      'active',
      'cash',
      'visits',
      'rest',
    ])
      ok(num(p[k], 0, 1e8))
    for (const k of ['memo', 'decor', 'bonds', 'diary', 'joins']) ok(arr(p[k], 36))
    if (p.corner)
      ok(
        num(p.corner.theme, 0, 7) &&
          num(p.corner.key, 1, w.seq) &&
          num(p.corner.at, 0, w.min) &&
          num(p.corner.side, 0, 2) &&
          str(p.corner.title, 100),
      )
    if (p.works) ok(arr(p.works, 18) && p.works.every((x) => pieceOK(x, w)))
    ok(
      p.memo.every((e) => str(e?.verb) && str(e.why) && id(e.actor, true)) &&
        p.decor.every((k) => num(k, 0, themes.length - 1)) &&
        p.bonds.every((b) => id(b?.id) && num(b.close, -40, 100)),
    )
    ok(
      p.diary.every((x) => str(x?.body)) &&
        p.joins.every((v) => str(v?.item)) &&
        (p.kin === null || id(p.kin)),
    )
  }
  if (w.library || w.collected)
    ok(
      arr(w.library, 24) &&
        arr(w.collected, 24) &&
        w.library.every((x) => pieceOK(x, w)) &&
        w.collected.every((x) => num(x, 1, w.seq)),
    )
  for (const a of collections) ok(arr(w[a], 260))
  ok(w.bag.every((x) => str(x, 70)) && w.demand.length === 6 && w.demand.every((x) => num(x, 0, 1e8)))
  ok(w.friends.every((n) => id(n)) && w.visits.every((n) => id(n)) && id(w.dest))
  ok(w.schedule.every((x) => id(x.id) && num(x.at, 0, 1.2e8)))
  ok(w.boat && ['wait', 'friend', 'self', 'absent'].includes(w.boat.state))
  if (w.reunions)
    ok(
      arr(w.reunions, 20) &&
        w.reunions.every((x) => str(x.from, 32) && num(x.at, 0, w.min) && str(x.subject)),
    )
  if (w.visitUntil) ok(num(w.visitUntil, w.min, w.min + 90))
  if (w.meeting) {
    const m = w.meeting,
      v = m.guest
    ok(
      num(m.at, 0, w.min) &&
        m.until === w.visitUntil &&
        num(v.coat, 0, 7) &&
        num(v.skin, 0, 3) &&
        num(v.hair, 0, 4),
    )
    ok(
      str(m.from, 32) &&
        str(m.own.title, 40) &&
        str(m.other.title, 40) &&
        arr(m.answers, 3) &&
        m.answers.length === 3 &&
        m.answers.every((x) => str(x.left) && str(x.right)),
    )
    ok(arr(m.topics, 3) && m.topics.every((t) => num(t, 0, 2)) && num(m.other.topic, 0, 7))
  }
  if (w.letters)
    ok(
      arr(w.letters, 52) &&
        w.letters.every(
          (l) =>
            num(l.key, 1, w.seq) &&
            ['self', 'island'].includes(l.owner) &&
            str(l.body, 750) &&
            str(l.title, 53) &&
            num(l.theme, 0, 7) &&
            num(l.at, 0, w.min) &&
            num(l.delivery, l.at, w.min + 43200) &&
            typeof l.read === 'boolean',
        ),
    )
  for (const [key, obj] of [
    ['lamps', w.lamps],
    ['pots', w.pots],
  ])
    if (obj != null) {
      ok(typeof obj === 'object' && !Array.isArray(obj))
      for (const [place, value] of Object.entries(obj))
        ok(places.includes(place) && (key === 'lamps' ? typeof value === 'boolean' : str(value, 10)))
    }
  if (w.garden != null) ok(num(w.garden.at, 0, w.min) && typeof w.garden.watered === 'boolean')
  if (w.print != null) ok(num(w.print, 0, 7))
  if (w.step) {
    const t = w.step
    ok(
      places.includes(t.zone) &&
        !['neighbor', 'other', 'boat', 'bay'].includes(t.zone) &&
        Number.isFinite(t.x) &&
        Number.isFinite(t.z) &&
        Math.abs(t.x) <= 17 &&
        Math.abs(t.z) <= 11,
    )
    ok(
      Number.isFinite(t.zoom) &&
        t.zoom >= 0.42 &&
        t.zoom <= 3.21 &&
        ['orbit', 'above', 'trail', 'eyes'].includes(t.mode),
    )
    ok(
      Number.isFinite(t.yaw) &&
        Math.abs(t.yaw) <= 3.142 &&
        Number.isFinite(t.pitch) &&
        Math.abs(t.pitch) <= 1.4,
    )
  }
  if (!w.look) w.look = { i: -1, hair: 0, coat: 0, skin: 0 }
  ok(w.look.i === -1 && num(w.look.hair, 0, 4) && num(w.look.coat, 0, 7) && num(w.look.skin, 0, 3))
  if (w.story)
    ok(
      ['skiff', 'craft'].includes(w.story.type) &&
        str(w.story.need, 52) &&
        num(w.story.theme, 0, 7) &&
        typeof w.story.offered === 'boolean',
    )
  ok(w.perm && typeof w.perm === 'object' && !Array.isArray(w.perm))
  for (const [i, t] of Object.entries(w.perm))
    ok(id(+i) && typeof t.house === 'boolean' && typeof t.secret === 'boolean')
  ok(w.secrets.every((x) => str(x, 24)) && w.objects.every((x) => str(x.item, 80) && str(x.verb, 100)))
  ok(w.study.every((x) => id(x.id, true) && num(x.mins, 1, 180) && num(x.at, 0, w.min)))
  for (const x of w.posts)
    ok(
      id(x.author, true) &&
        str(x.text) &&
        str(x.forum) &&
        arr(x.comments, 36) &&
        x.comments.every((y) => id(y.author, true) && str(y.body)) &&
        arr(x.likes, 101) &&
        x.likes.every((j) => id(j, true)) &&
        num(x.id, 0, w.seq) &&
        num(x.at, 0, w.min),
    )
  for (const x of w.dms)
    ok(
      id(x.id) &&
        id(x.role, true) &&
        str(x.body) &&
        num(x.at, 0, w.min) &&
        (x.read == null || typeof x.read === 'boolean'),
    )
  for (const a of ['track', 'events'])
    for (const x of w[a])
      ok(num(x.at, 0, w.min) && id(x.actor, true) && str(x.verb) && str(x.place) && str(x.why))
  for (const n of w.news)
    ok(
      num(n.seq, 1, w.seq) &&
        num(n.at, 0, w.min) &&
        str(n.title) &&
        arr(n.stories, 8) &&
        n.stories.length > 0 &&
        n.stories.every(
          (s) => str(s.text) && str(s.headline) && id(s.author) && (s.icon == null || num(s.icon, 0, 7)),
        ),
    )
  for (const x of w.museum) ok(storyOK(x, w.min))
  for (const x of w.furniture)
    ok(
      str(x.id, 32) &&
        Object.hasOwn(props, x.id) &&
        Number.isFinite(x.x) &&
        Number.isFinite(x.z) &&
        Math.abs(x.x) < 9 &&
        Math.abs(x.z) < 7 &&
        num(x.rot, 0, 3),
    )
  for (const x of w.papers) ok(str(x.title, 110) && str(x.body, 50000) && num(x.at, 0, w.min))
  for (const x of w.cards) ok(str(x.question, 420) && str(x.answer, 1000))
  for (const x of w.sketches)
    ok(
      str(x.name, 60) &&
        num(x.at, 0, w.min) &&
        str(x.url, 150000) &&
        /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x.url),
    )
  for (const x of w.plans) ok(str(x.label, 300) && typeof x.done === 'boolean')
  for (const x of w.placed) ok(str(x, 80))
  return w
}
export function parseSave(txt) {
  ok(typeof txt === 'string' && txt.length <= STORE_LIMIT, '存档太大，请使用单个世界的备份。')
  const r = JSON.parse(txt)
  safeTree(r)
  ok(
    r?.format === 'self-islands/1' && arr(r.lines, MAX_LINES) && num(r.index, 0, r.lines.length - 1),
    '需要 SELF 4.0 的群岛存档。原有 3.0 资料请留在原应用。',
  )
  for (const w of r.lines) validateWorld(w)
  ok(
    r.lines.every((w) => w.cp.sample === r.lines[0].cp.sample),
    '请勿混用个人与示例存档。',
  )
  for (const k of ['speed', 'gain']) ok(Number.isFinite(r[k]))
  ok([0, 1, 60, 360].includes(r.speed) && num(r.saved, 0, 1e15) && typeof r.away === 'boolean')
  ok(r.lines.every((w) => num(w.leftAt ?? r.saved, 0, 1e15)))
  return r
}
export function newSave(cp, options = {}, at = Date.now()) {
  return {
    format: 'self-islands/1',
    index: 0,
    lines: [createWorld(cp, options)],
    speed: 60,
    gain: 0,
    away: true,
    saved: at,
  }
}
export function readStore(storage = globalThis.localStorage) {
  const txt = storage.getItem(slot)
  return txt ? parseSave(txt) : null
}
export function serialize(r, at = Date.now(), single = false) {
  const record = {
    ...r,
    index: single ? 0 : r.index,
    lines: single ? [r.lines[r.index]] : r.lines,
    saved: at,
  }
  const txt = JSON.stringify(record)
  ok(txt.length <= STORE_LIMIT, '本机存档接近容量上限。先导出单个世界，再整理相册或笔记。')
  return txt
}
function sameRevision(r, storage) {
  const old = storage.getItem(slot)
  if (!old) ok(!r.revision, '另一个窗口已移除存档。请先导出本页。')
  if (old) {
    let stored
    try {
      stored = JSON.parse(old)
    } catch {
      throw Error('旧存档异常，已保护原文件。')
    }
    ok(stored.revision === r.revision, '另一个窗口已改动存档。先导出本页，再重新打开。')
  }
}
export function save(r, storage = globalThis.localStorage, at = Date.now(), force = false) {
  if (!force) sameRevision(r, storage)
  const rev = at + '-' + Math.random().toString(36).slice(2, 10)
  const val = serialize({ ...r, revision: rev }, at)
  if (!val) throw Error('无法保存空存档。')
  storage.setItem(slot, val)
  r.saved = at
  r.revision = rev
}
// First commit the smaller save, then let the caller switch the live scene.
// A stale tab cannot silently re-create a deleted archive.
export function removeCurrentLine(r, storage, at = Date.now()) {
  sameRevision(r, storage)
  if (r.lines.length === 1) {
    storage.removeItem(slot)
    return null
  }
  const lines = r.lines.filter((_, i) => i !== r.index)
  const next = { ...r, lines, index: Math.min(r.index, lines.length - 1) }
  next.saved = next.lines[next.index].leftAt ?? at
  const copy = parseSave(serialize(next, next.saved))
  openTime(copy, at)
  save(copy, storage, at)
  return copy
}
export function openTime(r, at = Date.now()) {
  const w = r.lines[r.index]
  const x = recover(w, r.saved, at, w.locked || (r.speed > 0 && r.away))
  r.saved = at
  w.leftAt = at
  return x
}
export function change(r, idx, at = Date.now()) {
  ok(num(idx, 0, r.lines.length - 1))
  const prev = r.lines[r.index]
  prev.leftAt = at
  r.index = idx
  const w = r.lines[idx]
  const t = recover(w, w.leftAt ?? at, at, w.locked || (r.speed > 0 && r.away))
  w.leftAt = at
  r.saved = at
  return t
}
export function branch(r, seed, at = Date.now(), cp = null, opts = {}) {
  ok(r.lines.length < MAX_LINES, '已到 8 条线的容量。请先导出，再在其他存档中创建。')
  const w = r.lines[r.index]
  ok(!w.locked || !!cp, '纯观察世界不能复制。')
  const fresh = cp ? createWorld(cp, opts) : fork(w, r.lines.length, seed)
  fresh.leftAt = at
  fresh.name = ['潮汐', '雨桥', '北灯', '落日', '夏屿', '初雪', '远礁', '风铃'].find(
    (s) => !r.lines.some((line) => line.name === s),
  )
  r.lines.push(fresh)
  change(r, r.lines.length - 1, at)
  return fresh
}

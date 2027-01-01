import { AXES, ITEMS, PROBES, assess, preferences, predict } from './identity.js'
import { deriveHabits, seatQuestion } from './habits.js'
import { currentEdition, hasRule, SEATS } from './editions.js'
import { tableOrigin } from './bread-choice.js'
import { validateInk } from './ink.js'
import { DEMO_INK } from './sketches.js'
import { INTERESTS, OPPORTUNITIES, VALUES } from './world.js'

export const COATS = ['#cf5528', '#458487', '#536797', '#f1ae38', '#8e687d', '#467053', '#d7cab3', '#373952']
export const SKINS = ['#f9dbc0', '#edbc95', '#d89b6a', '#b47a53', '#88593f', '#633e35']
export const HAIR = ['#372d31', '#6f4834', '#a35635', '#bd965e', '#b4b5ae', '#39546a']
export const STYLES = ['短发', '短卷', '齐耳', '长发', '丸子', '微卷']
export const ISLANDS = ['白鹭屿', '南栖', '望潮岛', '云角', '长夏岛', '青砚', '弦月湾', '橙屿', '栖星']
export const ALIASES = ['阿澜', '小屿', '青禾', '岩生', '阿岑', '远舟', '初一', '小苇']
const pad = (v) => String(v).padStart(2, '0')
export function dateString(ms = Date.now()) {
  const d = new Date(ms)
  return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
}
export const hm = (minute) => pad(Math.floor(minute / 60) % 24) + ':' + pad(minute % 60)
const civilDate = (s) =>
  typeof s === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  s >= '1900-01-01' &&
  !isNaN(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s
export const validDate = (s) => civilDate(s) && s <= dateString()
// Civil dates are independent of the device's time zone and DST.
export function calendar(cp, elapsed) {
  const total = cp.startMinute + elapsed
  const date = new Date(Date.parse(cp.date) + Math.floor(total / 1440) * 86400000).toISOString().slice(0, 10)
  return { date, day: Math.floor(total / 1440) + 1, minute: total % 1440, time: hm(total) }
}
export function blank(now = Date.now()) {
  const d = new Date(now)
  return {
    name: '',
    date: dateString(now),
    startMinute: d.getHours() * 60 + d.getMinutes(),
    island: ISLANDS[0],
    look: { skin: SKINS[1], coat: COATS[0], hair: HAIR[0], style: 2 },
    memories: [],
    interests: [],
    values: [],
    answers: {},
    overrides: {},
    probes: {},
    ink: [],
    count: 3,
    custom: false,
    branches: ALIASES.map((name, i) => ({ name, island: ISLANDS[i + 1], opportunity: OPPORTUNITIES[i] })),
  }
}

export function sample() {
  const a = blank()
  a.name = '小满'
  a.ink = structuredClone(DEMO_INK)
  a.startMinute = 8 * 60 + 20
  a.interests = ['绘画', '阅读', '航海']
  a.values = ['自由', '好奇', '亲密']
  a.memories = [
    {
      date: '2010-05-02',
      title: '老院子的蓝门',
      meaning: '画错了门把，奶奶指给我看，我们一起补上最后一笔。',
      axis: 'empathy',
      shift: 7,
    },
    {
      date: '2019-06-10',
      title: '一个人的短途旅行',
      meaning: '下错站，意外走到海边。后来我会给意外留一点时间。',
      axis: 'order',
      shift: -8,
    },
  ]
  const intended = {
    social: -1,
    abstraction: 1,
    empathy: 1,
    order: -1,
    risk: 1,
    persistence: 1,
    autonomy: 1,
    novelty: 1,
  }
  ITEMS.forEach((q, i) => {
    const v = intended[q.axis] * (i % 9 === 0 ? -1 : 1) * (q.choices.length === 5 && i % 3 ? 0.5 : 1)
    a.answers[q.id] = q.choices.findIndex((choice) => choice.value === v)
  })
  return a
}

export function requireThat(ok, message = '本机记录不完整，未写入任何内容。') {
  if (!ok) throw Error(message)
}
const isObj = (o) =>
  o !== null &&
  typeof o === 'object' &&
  (Object.getPrototypeOf(o) === Object.prototype || Object.getPrototypeOf(o) === null)
const fields = (o, keys) => isObj(o) && Object.keys(o).every((k) => keys.includes(k))
const line = (s, n = 80) => typeof s === 'string' && s.length <= n
const int = (x, l, r) => Number.isInteger(x) && x >= l && x <= r
function validAnswers(o, items) {
  return (
    isObj(o) &&
    Object.entries(o).every(([key, v]) => {
      const item = items.find((q) => q.id === key)
      return !!item && int(v, 0, item.choices.length - 1)
    })
  )
}
function selectable(values, choices) {
  return (
    Array.isArray(values) &&
    new Set(values).size === values.length &&
    [...values].every((v) => choices.includes(v))
  )
}

// New departures use the local calendar. A saved departure may have been made
// on the other side of the date line, so the archive supplies its own bound.
export function checkDraft(a, final = false, latest = dateString()) {
  requireThat(
    fields(a, [
      'name',
      'date',
      'startMinute',
      'island',
      'look',
      'memories',
      'interests',
      'values',
      'answers',
      'overrides',
      'probes',
      'ink',
      'bread',
      'marking',
      'tiredSeat',
      'count',
      'custom',
      'branches',
    ]),
  )
  requireThat(line(a.name, 16) && line(a.date, 10) && line(a.island, 12) && int(a.startMinute, 0, 1439))
  const l = a.look
  requireThat(
    fields(l, ['skin', 'coat', 'hair', 'style']) &&
      int(l.style, 0, 5) &&
      HAIR.includes(l.hair) &&
      SKINS.includes(l.skin) &&
      COATS.includes(l.coat),
  )
  requireThat(validAnswers(a.answers, ITEMS) && validAnswers(a.probes, PROBES))
  requireThat(
    !Object.hasOwn(a, 'bread') || ['warm', 'save'].includes(a.bread),
    '请核对晚饭时的吃法，也可以留空。',
  )
  requireThat(!Object.hasOwn(a, 'ink') || validateInk(a.ink), '请核对出发日的明信片，最多留八笔。')
  requireThat(
    !Object.hasOwn(a, 'marking') || ['paper', 'edge'].includes(a.marking),
    '请核对留下记号的习惯，也可以留空。',
  )
  requireThat(
    !Object.hasOwn(a, 'tiredSeat') || ['table', 'window', 'either'].includes(a.tiredSeat),
    '请核对有点累时的座位，也可以留空。',
  )
  requireThat(
    isObj(a.overrides) &&
      Object.entries(a.overrides).every(([k, v]) => AXES.some((x) => x.id === k) && int(v, 0, 100)),
  )
  requireThat(selectable(a.interests, INTERESTS) && selectable(a.values, VALUES))
  requireThat(
    Array.isArray(a.memories) &&
      a.memories.length <= 20 &&
      [...a.memories].every(
        (m) =>
          fields(m, ['date', 'title', 'meaning', 'axis', 'shift']) &&
          line(m.title, 42) &&
          line(m.meaning, 320) &&
          line(m.date, 10) &&
          (m.axis === '' || AXES.some((x) => x.id === m.axis)) &&
          int(m.shift, -15, 15),
      ),
  )
  requireThat(
    int(a.count, 2, 8) &&
      typeof a.custom === 'boolean' &&
      Array.isArray(a.branches) &&
      a.branches.length === 8 &&
      [...a.branches].every(
        (b) =>
          fields(b, ['name', 'island', 'opportunity']) &&
          line(b.name, 16) &&
          line(b.island, 12) &&
          OPPORTUNITIES.includes(b.opportunity),
      ),
  )
  if (!final) return a
  requireThat(a.name.trim(), '请先告诉我，怎么称呼那一天的你？')
  requireThat(civilDate(a.date) && a.date <= latest, '请检查出发日。可以选 1900 年至今天之间的日期。')
  for (const m of a.memories) {
    requireThat(m.title.trim(), '请给每段经历一个标题，或移去空白记录。')
    requireThat(civilDate(m.date) && m.date <= a.date, '经历日期不能晚于 Checkpoint。请回到「经历」核对。')
  }
  const issue = nameIssue(a)
  requireThat(
    !issue,
    issue?.field === 'island' ? '每座岛都需要一个不同的名字。' : '给每位自己留一个不同的称呼，方便区别。',
  )
  return a
}

// The editor and the final seal check the same, trimmed active rows. A duplicate is never
// permission to switch who chooses the opportunities on the islands.
export function nameIssue(d) {
  for (const field of ['island', 'name']) {
    const slots = d.branches.slice(0, d.count).map((b, i) => ({
      path: 'branches.' + i + '.' + field,
      label: '第 ' + (i + 1) + ' 位自己的' + (field === 'island' ? '落脚处' : '称呼'),
      value: b[field].trim(),
    }))
    if (field === 'island') slots.unshift({ path: 'island', label: '我的起点岛', value: d.island.trim() })
    const missing = slots.find((s) => !s.value)
    if (missing) return { field, paths: [missing.path], line: '请补上' + missing.label + '。' }
    for (let i = 0; i < slots.length; i++) {
      const a = slots[i],
        b = slots.find((s, j) => i < j && s.value === a.value)
      if (b)
        return {
          field,
          paths: [a.path, b.path],
          line: a.label + '和' + b.label + '都写了「' + a.value + '」。请区分这两处。',
        }
    }
  }
  return null
}

// Only a direction and intensity explicitly attributed to a memory may change the model.
// Notes are private prose. They are never tokenized into personality shortcuts.
export function pastMemories(a) {
  return civilDate(a.date)
    ? a.memories.filter((m) => m.title.trim() && civilDate(m.date) && m.date <= a.date)
    : []
}

export function portrait(a, edition = currentEdition) {
  const separateSeats = hasRule(edition, SEATS)
  const measure = separateSeats
    ? (overrides) => preferences(a.answers, overrides, seatQuestion)
    : (overrides) => assess(a.answers, overrides)
  const base = measure()
  const traits = { ...base.traits }
  const shifts = {}
  // A confirmed memory's influence cannot change when the device changes zones.
  const past = pastMemories(a)
  for (const axis of AXES) {
    const k = axis.id
    const sum = past.filter((m) => m.axis === k).reduce((s, m) => s + m.shift, 0)
    shifts[k] = Math.max(-25, Math.min(25, sum))
    traits[k] = Math.max(0, Math.min(100, Math.round(traits[k] + shifts[k])))
  }
  Object.assign(traits, a.overrides)
  const report = measure(a.overrides)
  if (!separateSeats) report.type = historicalType(a, traits, report, base, shifts)
  const probes = PROBES.map((q) => ({ id: q.id, response: a.probes[q.id], ...predict(traits, q) }))
  const axes = report.axes.map((x) => {
    const memoryOnly = !x.answered && !x.corrected && shifts[x.id]
    const notes = memoryOnly ? ['还没有答题证据，当前只采用你为经历指定的影响。'] : x.notes
    return { ...x, score: traits[x.id], notes }
  })
  const answered = separateSeats
    ? ITEMS.filter(
        (q) =>
          Object.hasOwn(a.answers, q.id) && Number.isInteger(a.answers[q.id]) && q.choices[a.answers[q.id]],
      ).length
    : report.answered
  return { ...report, separateSeats, answered, axes, traits, shifts, base, probes }
}

function historicalType(a, traits, report, base, shifts) {
  const letters = ['IE', 'SN', 'TF', 'PJ']
  return AXES.slice(0, 4)
    .map(({ id }, i) => {
      const x = traits[id]
      if (!shifts[id] || a.overrides[id] != null) return report.type[i]
      if (Math.abs(x - 50) < 8 || (report.type[i] === 'X' && !base.axes[i].confidence)) return 'X'
      return letters[i][Number(x > 50)]
    })
    .join('')
}

export function shuffled(items, seed) {
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const j = Math.floor((seed / 4294967296) * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
export function freezeTree(obj) {
  if (!obj || typeof obj !== 'object') return obj
  Object.values(obj).forEach(freezeTree)
  return Object.freeze(obj)
}

export function seal(draft, seed, latest = dateString(), edition = currentEdition) {
  const a = checkDraft(structuredClone(draft), true, latest)
  const report = portrait(a, edition)
  const { type, traits } = report
  const random = shuffled(OPPORTUNITIES, seed)
  const starts = a.branches.slice(0, a.count).map((b, i) => ({
    name: b.name.trim(),
    island: b.island.trim(),
    opportunity: a.custom ? b.opportunity : random[i],
  }))
  const checkpoint = {
    name: a.name.trim(),
    date: a.date,
    startMinute: a.startMinute,
    island: a.island.trim(),
    look: a.look,
    memories: a.memories,
    values: a.values,
    interests: a.interests,
    habits: deriveHabits(a, report),
    ink: a.ink ?? [],
    traits,
    ...(type == null ? {} : { type }),
  }
  if (Object.hasOwn(a, 'bread') || Object.hasOwn(a.answers, 'supper')) checkpoint.table = tableOrigin(a)
  if (Object.hasOwn(a, 'marking')) checkpoint.marking = a.marking
  return freezeTree({ checkpoint, starts })
}

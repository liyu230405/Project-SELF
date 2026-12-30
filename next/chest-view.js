import { description } from './pocket.js'
import { fitsActions, recordSpace } from './vault.js'

export const PAGE = 12
const recent = (a, b) => b.turn - a.turn || b.item.id - a.item.id
const compact = (text) => text.replace(/\s+/g, '').toLocaleLowerCase()

// A person can search what they actually knew about a piece when it
// reached their hands. A parcel's unobserved making is never indexed.
function label({ item, at }, stamp, audience) {
  const info = description(item, stamp, audience)
  const putAt = at === undefined ? '' : stamp(at)
  const words = [
    item.name,
    info.origin,
    info.label,
    ...info.lines.map((x) => x.label + x.place + x.time),
    putAt,
  ]
  return { item, info, putAt, search: compact(words.join('\n')) }
}
export const contents = (me) => Object.values(me.chest ?? {}).sort(recent)
export function cards(me, stamp, audience) {
  const rows = (bag) => bag.map((x) => label(x, stamp, audience))
  return { put: rows(me.bag.map((item) => ({ item }))), take: rows(contents(me)) }
}
export function pageOf(all, query, page = 0) {
  const terms = query
    .trim()
    .replace(/第\s*(\d+)\s*天/g, '第$1天')
    .split(/\s+/)
    .filter(Boolean)
    .map(compact)
  const matches = terms.length ? all.filter((x) => terms.every((t) => x.search.includes(t))) : all
  const pages = Math.ceil(matches.length / PAGE)
  const offset = Math.max(0, Math.min(page, pages - 1))
  return {
    page: offset,
    pages,
    count: matches.length,
    rows: matches.slice(offset * PAGE, (offset + 1) * PAGE),
  }
}

export function spaceFor(record, w, a) {
  const { near, rows, units, full } = recordSpace(record, w.min)
  if (!near) return { ok: true, note: '' }
  const remaining = `档案剩 ${rows} 笔，${units} 字符。`
  if (full) return { ok: false, note: '行动记录已满。物件还能查看。可以导出已有档案。' }
  if (!fitsActions(record, w.min, a)) return { ok: false, note: remaining + '这张清单放不下。' }
  if (rows === 1) return { ok: true, final: true, note: '最后一笔。确认后只能查看，无法再存取。' }
  const undo = { type: 'sortChest', turn: a.turn + 1, put: a.take, take: a.put }
  if (!fitsActions(record, w.min, a, undo))
    return { ok: true, final: true, note: '档案只剩 ' + units + ' 字符。确认后可能无法换回。' }
  return { ok: true, note: remaining + '这次整理会记一条。' }
}

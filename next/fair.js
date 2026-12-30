import { record, remember, roll } from './events.js'
import { fairKit } from './fair-kit.js'
import { habitScore, valueWeight } from './habits.js'
import { atOpenDay, openDay } from './visits.js'

export const FAIR_ACTIONS = Object.freeze(['fairPage', 'removeFairPrint'])
const pageKeys = ['type', 'day', 'source', 'ref', 'kind', 'mode', 'share']
const bit = n => Object.is(n, 0) || n === 1
const reject = message => ({ ok: false, message })
const done = message => ({ ok: true, message, outcome: 'done' })

// Only a choice of the two local objects, a gesture and a reference may
// cross the save boundary. No pre-built marks, author, target or event id.
export function validFairAction(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return false
  const proto = Object.getPrototypeOf(a)
  if (proto !== null && proto !== Object.prototype) return false
  if (!Object.hasOwn(a, 'type') || !FAIR_ACTIONS.includes(a.type) || !Object.hasOwn(a, 'day')) return false
  if (!Number.isSafeInteger(a.day) || a.day < 0) return false
  const size = Reflect.ownKeys(a).length
  if (a.type === 'removeFairPrint') return size === 2
  if (size !== pageKeys.length || !pageKeys.every(key => Object.hasOwn(a, key))) return false
  if (!bit(a.kind) || !bit(a.mode) || typeof a.share !== 'boolean') return false
  if (a.source === 'local') return bit(a.ref)
  if (a.source === 'mine') return Object.is(a.ref, 0)
  return a.source === 'table' && Number.isInteger(a.ref) && a.ref > 0 && a.ref <= 9
}

const right = ({ place, kind, mode }) => ({ place, side: 'right', kind, mode })
const copyPage = page => ({ ...page, left: { ...page.left }, right: { ...page.right } })
const current = (w, day) => w.fairTable?.day === day ? w.fairTable.entries : []
const live = (rows, owner) => rows.find(row => row.owner === owner && !row.withdrawn)
const offered = (rows, p) => rows.filter(row => !row.withdrawn && row.owner !== p.id)

// Read only the last two pages while the desk is open. Taking down an
// extra impression never rewrites the owner's page or anyone else's copy.
export function fairDesk(w) {
  if (!atOpenDay(w)) return null
  const { day, place, island } = openDay(w)
  const rows = current(w, day)
  const pages = w.me.fairPages
  const latest = pages?.at(-1)
  const page = latest?.day === day ? latest : null
  const prior = page ? pages.at(-2) : latest
  return {
    day, place, island, page: page && copyPage(page),
    previous: prior ? right(prior.right) : null,
    sharing: !!live(rows, w.me.id),
    table: offered(rows, w.me).map(row => ({ id: row.id, mark: right(row.mark) })),
  }
}

export function fairPages(w) {
  return (w.me.fairPages ?? []).map(copyPage).reverse()
}

function reference(w, p, fair, { source, ref }) {
  if (source === 'local') return { place: fair.place, side: 'left', kind: ref, mode: 0, from: source }
  const mark = source === 'mine'
    ? p.fairPages?.at(-1)?.right
    : offered(current(w, fair.day), p).find(row => row.id === ref)?.mark
  return mark ? { ...right(mark), from: source } : null
}

function caption(page) {
  const { left, right: mine, shared } = page
  const kit = fairKit(mine.place)
  const other = left.from === 'local'
    ? kit.reference[left.kind]
    : (left.from === 'mine' ? '自己上回的' : '桌上有人留下的') + fairKit(left.place).objects[left.kind] + '拓样'
  return '把' + kit.objects[mine.kind] + '和' + other + '放在同一页。' + kit.effect[mine.mode] +
    (shared ? '另拓了右边这一样，留在桌上。' : '这一页只收在自己的手记里。')
}

// The desk only accepts the fresh right impression. Keep no link from the
// borrowed half to an author's private page or identity. Session-local seat
// numbers survive withdrawals without being recycled until the next fair.
function finishPage(w, p, fair, a, cause = null) {
  const { day, place, island } = fair
  if (p.fairPages?.at(-1)?.day === day) return null
  const left = reference(w, p, fair, a)
  if (!left) return null
  const page = { day, place, island, left, right: right({ place, kind: a.kind, mode: a.mode }),
    shared: a.share, at: w.min }
  const pages = p.fairPages ??= []
  pages.push(page)
  if (p.id !== -1 && pages.length > 7) pages.splice(1, 1)
  if (a.share) {
    if (w.fairTable?.day !== day) w.fairTable = { day, entries: [] }
    const rows = w.fairTable.entries
    rows.push({ id: rows.length + 1, owner: p.id, mark: right(page.right) })
  }
  const verb = fairKit(place).activity
  const e = record(w, p.id, 'fair', verb, caption(page), { cause, activity: verb })
  e.fairPage = copyPage(page)
  if (p.id === -1) p.activity = verb
  else remember(p, e)
  return e
}

export function fairAction(w, a) {
  if (!validFairAction(a)) return reject('请在桌上选一件实物和一份对照。')
  if (!atOpenDay(w)) return reject('要在开放日的时间里亲自到场。')
  const fair = openDay(w)
  if (a.day !== fair.day) return reject('那一场已经收摊了。')
  const me = w.me
  if (a.type === 'removeFairPrint') {
    const row = live(current(w, fair.day), me.id)
    if (!row) return reject('桌上没有你留下的拓样。')
    row.withdrawn = true
    const note = '把自己的拓样从桌上收了回来。先前已经描下的影子仍留在各自的手记里。'
    record(w, me.id, 'fair', '收回桌上的拓样', note)
    return done(note)
  }
  if (me.fairPages?.at(-1)?.day === fair.day) return reject('这一场已经留过一页手记了。')
  const e = finishPage(w, me, fair, a)
  return e ? done(e.detail) : reject(a.source === 'mine' ? '还没有上回的拓样。' : '桌上找不到这份拓样了。')
}

// One small decision within an outing, after landing and before any talk.
// Existing activity and deadlines stay intact, including a long-table offer.
// Seeing an image can influence this comparison, never attendance or consent.
export function visitFair(w, p, entry) {
  if (!p || !Number.isInteger(p.id) || p.id < 0 || w.people[p.id] !== p || p.talkingUntil ||
      !entry || entry !== w.events[0] || entry.kind !== 'activity' || entry.verb !== '参加开放日' ||
      entry.at !== w.min || entry.actor !== p.id || entry.place !== p.place || entry.island !== p.location ||
      !entry.shot?.people?.includes(p.id) || !atOpenDay(w, p)) return null
  const fair = openDay(w)
  const { day, place, activity } = fair
  const prior = p.fairPages?.at(-1)
  if (p.activity !== activity || entry.shot.activity !== activity || prior?.day === day || p.energy < 20) return null
  const draw = channel => roll(w, p.id, channel, day)
  const affinity = p.project?.place === place ? 0.13 : 0
  const engagement = 0.34 + p.energy * 0.003 + p.traits.novelty * 0.002 +
    valueWeight(p, '创造') * 0.13 + affinity
  if (draw(963) >= engagement) return null

  const rows = offered(current(w, day), p)
  const repeat = prior && draw(966) < 0.49 - p.traits.novelty * 0.003 + valueWeight(p, '安稳') * 0.12
  const borrow = rows.length && draw(965) < 0.2 + p.traits.novelty * 0.003 + valueWeight(p, '好奇') * 0.12
  const source = borrow ? 'table' : repeat ? 'mine' : 'local'
  const ref = borrow ? rows[Math.floor(draw(967) * rows.length)].id : repeat ? 0 : Math.floor(draw(968) * 2)
  // A person who has done this before can return to a familiar technique.
  // A preference for privacy says nothing about liking a shell or a feather.
  const familiar = p.fairPages?.findLast(page => page.place === place)
  const again = familiar && draw(969) < 0.64 - p.traits.novelty * 0.005
  const kind = again ? familiar.right.kind : Math.floor(draw(970) * 2)
  const mode = again ? familiar.right.mode : Math.floor(draw(971) * 2)
  const share = draw(964) < 0.15 + habitScore(p, 'milestone') * 0.005 + valueWeight(p, '助人') * 0.16
  return finishPage(w, p, fair, { source, ref, kind, mode, share }, entry.id)
}

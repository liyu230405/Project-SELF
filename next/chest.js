import { record } from './events.js'

export const BUNDLE = 8
const fields = ['type', 'turn', 'put', 'take']

// A command names physical items, never a recipe, count or supplied object.
// Validate before cloning: sparse arrays, extra keys and getters must not
// acquire a different meaning when replayed from a JSON file.
function dataProperty(o, k) {
  const d = Object.getOwnPropertyDescriptor(o, k)
  return d?.enumerable && Object.hasOwn(d, 'value')
}
function list(a) {
  if (
    !Array.isArray(a) ||
    Object.getPrototypeOf(a) !== Array.prototype ||
    a.length > BUNDLE ||
    Reflect.ownKeys(a).length !== a.length + 1
  )
    return false
  for (let i = 0; i < a.length; i++) {
    if (!dataProperty(a, i) || !Number.isSafeInteger(a[i]) || a[i] < 1) return false
  }
  return true
}
export function validChestAction(a) {
  if (
    !a ||
    typeof a !== 'object' ||
    ![null, Object.prototype].includes(Object.getPrototypeOf(a)) ||
    Reflect.ownKeys(a).length !== fields.length ||
    !fields.every((k) => dataProperty(a, k)) ||
    a.type !== 'sortChest' ||
    !Number.isSafeInteger(a.turn) ||
    a.turn < 0 ||
    !list(a.put) ||
    !list(a.take)
  )
    return false
  const count = a.put.length + a.take.length
  return count > 0 && count <= BUNDLE && new Set([...a.put, ...a.take]).size === count
}

export const besideChest = (me) => me.id === -1 && !me.away && me.place === '住处' && me.island === me.home
// Leaving and returning in the same minute invalidates a list, as does
// putting an old item back after taking it out. No global event counter
// or knowledge of who else was awake is required.
export function nextTurn(me) {
  me.chestTurn = (me.chestTurn ?? 0) + 1
}

const owns = (item, id) => item?.id === id && item.owner === -1 && ['work', 'material'].includes(item.kind)
const reject = (message) => ({ ok: false, message })
function verify(me, a) {
  if (!validChestAction(a)) return reject('请重新选好要放下和带走的物件。')
  if (!besideChest(me)) return reject('到自己的住处才能打开木箱。')
  if ((me.chestTurn ?? 0) !== a.turn) return reject('这是上次的清单了。打开木箱，重新看看吧。')
  const bag = me.bag,
    box = me.chest
  for (const id of a.put) {
    if (box?.[id] || !bag.some((item) => owns(item, id))) return reject('有件东西已经不在背包里了。')
  }
  for (const id of a.take) {
    if (!owns(box?.[id]?.item, id) || bag.some((item) => item.id === id))
      return reject('木箱里已经没有这件东西了。')
  }
  const count = bag.length - a.put.length + a.take.length
  if (count > 32) return reject('背包还缺 ' + (count - 32) + ' 格。可以同时放下几件，或少带走几件。')
  return { ok: true, count }
}

// The comparison album for pots in the rucksack is small. File a stored
// plant's page with that plant, off the everyday diary path. An older
// measurement may still be moving through the ordinary diary (events.js).
function tuckAway(w, entry) {
  if (!entry.item.plant || !w.measurements?.length) return
  const id = entry.item.id
  const pages = w.measurements.filter((e) => e.item === id)
  if (!pages.length) return
  entry.album = pages
  w.measurements = w.measurements.filter((e) => e.item !== id)
}

export function sortChest(w, a) {
  const me = w.me
  const verified = verify(me, a)
  if (!verified.ok) return verified
  const { put, take } = a
  const box = (me.chest ??= {})
  const stored = put.map((id) => me.bag.find((item) => item.id === id))
  const returned = take.map((id) => box[id].item)
  nextTurn(me)
  for (const item of stored) {
    const entry = { item, at: w.min, turn: me.chestTurn }
    tuckAway(w, entry)
    box[item.id] = entry
  }
  for (const id of take) {
    const pages = box[id].album
    if (pages) (w.measurements ??= []).push(...pages)
    delete box[id]
  }
  me.bag = [...returned, ...me.bag.filter((x) => !put.includes(x.id))]
  const list = (action, items) => (items.length ? action + items.map((i) => i.name).join('、') + '。' : '')
  const detail = list('放进木箱的是', stored) + list('收进背包的是', returned)
  me.activity = '整理木箱'
  record(w, -1, 'item', me.activity, detail)
  return { ok: true, message: detail }
}

import { DIARY_LENGTH } from './diary.js'

// A paper label follows this physical object. The label is rebuilt from
// successful actions (including older editions), never from the name of a
// work, an island's current exhibit or the recipient's view of the maker.
// It cannot participate in decisions or change the saved world.
const labels = new WeakMap()
// While walking, place still points to the door we have left.
const here = (w) => ({ island: w.me.island, place: w.me.away ? '散步途中' : w.me.place, at: w.min })

export function tagArrival(item) {
  labels.set(item, { kind: 'arrival' })
}

export function tagMaterial(w, item) {
  labels.set(item, { kind: 'found', ...here(w), name: item.name })
}

// A finished piece may have left my pocket by the time I save *my*
// account of making it. Index these by the exact personal event, never by
// the title. Even 65 consecutive makes must fit. Earlier ones have already
// left the only diary window from which I can set them aside.
const workSites = new WeakMap()
export function tagHandwork(w, item, material, event) {
  const found = labels.get(material)
  const tag = { kind: 'made', ...here(w) }
  if (found?.kind === 'found' && material.id === item.source) tag.found = found
  labels.delete(material)
  labels.set(item, tag)
  const sites = workSites.get(w) ?? new Map()
  sites.set(event.id, tag)
  if (sites.size > DIARY_LENGTH) sites.delete(sites.keys().next().value)
  workSites.set(w, sites)
}

export function makingTrail(w, eventId) {
  const tag = workSites.get(w)?.get(eventId)
  return tag ? structuredClone(tag) : null
}

export function tagReceipt(w, item) {
  labels.set(item, { kind: 'received', ...here(w), from: item.maker })
}

export function releaseTag(item) {
  labels.delete(item)
}

export function itemTrail(item) {
  if (!item || item.owner !== -1) return null
  const tag = labels.get(item)
  return tag ? structuredClone(tag) : null
}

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

export function tagHandwork(w, item, material) {
  const found = labels.get(material)
  const tag = { kind: 'made', ...here(w) }
  if (found?.kind === 'found' && material.id === item.source) tag.found = found
  labels.delete(material)
  labels.set(item, tag)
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

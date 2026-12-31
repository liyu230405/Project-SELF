import { KEPT, since } from './editions.js'

// The owner can recognize a work on the shelf even after taking a
// different one along. A new edition with the same title is a new object.
function ownWorks(w, maker) {
  const items = [...maker.bag, ...maker.shelf, maker.sill, maker.onDesk?.item, maker.series?.item, ...w.landmarks]
  return new Set(
    items.filter((i) => i?.owner === maker.id && i.maker === maker.id && i.kind === 'work').map((i) => i.id),
  )
}
export function rememberRefusal(w, maker, recipient, item) {
  const b = maker.relationships[recipient]
  const here = ownWorks(w, maker)
  if (!here.has(item)) return
  b.keptWorks = [...(b.keptWorks ?? []).filter((id) => id !== item && here.has(id)), item]
}

// Pick what to bring before looking up the answer. If this is the very
// piece they said to keep, meet empty-handed. No stack of substitutes.
export function presentForMe(w, maker) {
  const piece = maker.bag.find((i) => i.kind === 'work' && i.maker === maker.id)
  if (
    since(w, KEPT) &&
    piece &&
    (piece.owner !== maker.id || maker.relationships[-1]?.keptWorks?.includes(piece.id))
  )
    return
  return piece
}

// Already-answered offers were recorded as individual successful actions.
// Consult them once when crossing the rule boundary, after the complete
// old history. This includes replies that have fallen outside the diary.
// Never cancel or reissue an offer already on the table.
export function carryOverReplies(w, entries, count) {
  for (let i = 0; i < count; i++) {
    const a = entries[i].action
    if (a.type === 'declineReturn') rememberRefusal(w, w.people[a.target], -1, a.item)
  }
}

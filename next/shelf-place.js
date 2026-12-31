// There is a single original on the table. No copy stays in a bag or on
// the shelf. This visit borrows one slot in the same room and never adds
// a thirteenth place. Other people cannot enter a private room.
export function setDown(p, item, event) {
  const index = p.shelf.indexOf(item)
  if (p.onDesk || index < 0 || p.bag.includes(item) || item.owner !== p.id || item.maker !== p.id)
    throw Error('这件旧作不在自己的架上。')
  p.shelf.splice(index, 1)
  p.onDesk = { item, index, at: event.at, event: event.id }
}

export function putBack(p) {
  if (!p?.onDesk) return
  const { item, index, activity } = p.onDesk
  if (
    p.shelf.length >= 12 ||
    index > p.shelf.length ||
    item.owner !== p.id ||
    p.shelf.includes(item) ||
    p.bag.includes(item)
  )
    throw Error('桌上这件旧作没有原来的位置了。')
  p.shelf.splice(index, 0, item)
  if (activity && p.activity === activity) p.activity = '把旧作放回架上'
  delete p.onDesk
}

// Keep private knowledge on the maker. No receipt or way of reusing it
// is printed on a gift or an exhibit. Displaying an original changes its
// JS object but preserves its material, serial and item number.
export function forgetPiece(p, item) {
  if (p.workbook?.own && item?.maker === p.id) delete p.workbook.own[item.id]
}
export function putOnShelf(p, item) {
  // A new arrival interrupts the visit first. When the twelfth old
  // position is displaced, the old memory goes with that position.
  putBack(p)
  p.shelf.unshift(item)
  if (p.shelf.length > 12) forgetPiece(p, p.shelf.pop())
}
export function matches(p, item) {
  const old = p.workbook?.own?.[item?.id]
  return old &&
    item.owner === p.id &&
    item.maker === p.id &&
    item.kind === 'work' &&
    old.owner === p.id &&
    old.item === item.id &&
    old.at === item.at &&
    old.work === item.workId &&
    old.title === item.name &&
    old.material === item.source &&
    old.theme === item.theme &&
    old.piece === item.craftShape &&
    old.mark === (item.edgeMark ?? 0)
    ? old
    : null
}

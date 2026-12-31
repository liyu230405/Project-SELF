import { validBenchShot } from './shelf-frame.js'

const positive = (n) => Number.isSafeInteger(n) && n > 0
export const lineName = (n) => (n === 1 ? '一道短线' : '两道短线')

// The visible side of an original. A note in the maker's pocket is
// never a property of the object. A title or a thematic resemblance
// cannot confer detail on a miniature or an earlier edition's exhibit.
export function publicPiece(item) {
  if (
    item?.kind !== 'work' ||
    !positive(item.id) ||
    !positive(item.source) ||
    !positive(item.workId) ||
    !Number.isInteger(item.maker) ||
    item.maker < 0 ||
    item.maker >= 8
  )
    return null
  const kind = item.theme === '木工' ? 'wood' : item.theme === '阅读' ? 'cards' : null
  const b = { kind, piece: item.craftShape, beat: 'show', mark: item.edgeMark ?? 0, touch: 0 }
  return validBenchShot(b) ? b : null
}
export function visibleLine(item) {
  const b = publicPiece(item)
  if (!b?.mark) return ''
  return (b.kind === 'wood' ? '侧板接缝处' : '索引卡的边上') + '有铅笔画的' + lineName(b.mark) + '。'
}

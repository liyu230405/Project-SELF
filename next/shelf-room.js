import { shelfDetail, shelfItem } from './shelf-art.js'
import { publicPiece, visibleLine } from './shelf-item.js'
import { benchFrame } from './shelf-frame.js'
import { e, ic } from './ui.js'

// No owner, film, remembered recipe or project required. This picture
// also works after the original has been given away, taken home or stored.
export function exhibit(item) {
  const b = publicPiece(item)
  if (!b) return ''
  const line = visibleLine(item)
  return `<div class="shelf-original">${shelfItem(b)}${line ? `<small>${e(line)}</small>` : ''}</div>`
}
const actions = {
  look: '把旧作搬到桌上',
  note: '对照旧作，在纸上做记号',
  cut: '在实物上留线',
  paper: '画在草稿边',
  check: '再核对一遍',
  show: '陈列在展台上',
}
export function benchRows(shots, stamp) {
  return shots
    .map((shot) => {
      const b = benchFrame(shot)
      if (!b) return ''
      const title = actions[b.beat]
      const label = stamp(shot.at) + ' · ' + shot.place
      return `<button type="button" class="list-row bench-row" data-a="benchFilm" data-v="${shot.id}">
      ${shelfItem(b, true)}<span><b>${title}</b><small>${e(label)}</small></span>${ic('play', 16)}</button>`
    })
    .join('')
}

export function deskView(shot, stamp, look) {
  const b = benchFrame(shot)
  if (!b) return ''
  return `<figure class="bench-detail">${shelfDetail(b, look)}
    <figcaption><small>${e(stamp(shot.at))} · ${e(shot.island)}，${e(shot.place)}</small>
    <p>${e(shot.detail)}</p></figcaption></figure>`
}

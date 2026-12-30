import { $, e, ic, link, row, btn, dialog } from './ui.js'
import { fairPages } from './fair.js'
import { fairKit } from './fair-kit.js'
import { fairArt, fairMarkArt } from './fair-art.js'
import { calendar } from './origin.js'

const by = { local: '现场的', mine: '上回留下的', table: '有人留在桌上的' }

function markName(mark) {
  const kit = fairKit(mark.place)
  return mark.side === 'left'
    ? kit.reference[mark.kind]
    : kit.objects[mark.kind] + ' · ' + kit.modes[mark.mode]
}

export function fairDescription(page) {
  const { left, right } = page
  return '左边是' + by[left.from] + markName(left) + '。右边是' + markName(right) + '。'
}

// This view never reads the current desk. A page describes what happened
// when it was made, even if the public impression has since been picked up.
export function fairPicture(w, page, id = 'my-page') {
  const { left, right, place, island, at } = page
  const kit = fairKit(place)
  const time = calendar(w.checkpoint, at)
  const origin = { local: '现场对照', mine: '上一次 · ' + left.place, table: '桌上的无名拓样' }[left.from]
  return `<figure class="fair-sheet">
    <figcaption><b>${e(island)} · ${e(place)}</b><time>${time.date}　${time.time}</time></figcaption>
    ${fairArt(page, { id, label: fairDescription(page) })}
    <div class="fair-pair">
      <div><small>${e(origin)}</small><b>${e(markName(left))}</b></div>
      <div><small>当时动手做的</small><b>${e(markName(right))}</b></div>
    </div>
    <p>${e(kit.effect[right.mode])}</p>
    <small>${ic(page.shared ? 'pen' : 'book', 15)}${page.shared ? '那时另拓了右边这一样，留给后来的人。' : '当时只夹进了手记。'}</small>
  </figure>`
}

export function createFairAlbum(w) {
  const perPage = 6
  let pages = []
  let filtered = []
  let place = ''
  const when = (p) => calendar(w.checkpoint, p.at)
  function entrance() {
    const n = w.me.fairPages?.length ?? 0
    return n
      ? row('fairAlbum', '开放日的手记', n + ' 页 · 上一回在' + w.me.fairPages[n - 1].place, 'pen')
      : ''
  }

  function album(offset = 0, focus = false) {
    const venues = [...new Set(pages.map((p) => p.place))]
    filtered = pages.filter((p) => !place || p.place === place)
    const lastPage = Math.max(0, Math.floor((filtered.length - 1) / perPage))
    const index = Math.min(lastPage, Math.max(0, Math.floor(offset / perPage)))
    const from = index * perPage
    const tabs =
      venues.length > 1
        ? `<label>按地点看<select id="fair-filter"><option value="">全部地点</option>
      ${venues.map((name) => `<option ${name === place ? 'selected' : ''}>${e(name)}</option>`).join('')}</select></label>`
        : ''
    dialog(
      '开放日的手记',
      `<div class="fair-picker"><small>共 ${filtered.length} 页</small>${tabs}</div>
      <div class="fair-cards">${filtered
        .slice(from, from + perPage)
        .map((page, i) => {
          const { date } = when(page)
          return `<button type="button" data-a="fairPast" data-v="${from + i}">
          ${fairMarkArt(page.right, { id: 'fair-index-' + i, label: '' })}
          <span><small>${date} · ${e(page.place)}</small>
          <b>${e(markName(page.right))}</b><small>和${e(by[page.left.from] + markName(page.left).split(' · ')[0])}</small></span></button>`
        })
        .join('')}</div>`,
      link('diary', '回手记', 'book') +
        (index > 0 ? link('fairIndex', '较近', 'prev', from - perPage) : '') +
        (index < lastPage ? btn('fairIndex', '更早', 'next', 'secondary', from + perPage) : ''),
      'fair-album',
    )
    const filter = $('#fair-filter')
    if (filter) {
      filter.onchange = () => {
        place = filter.value
        album(0, true)
      }
      if (focus) filter.focus({ preventScroll: true })
    }
  }

  function past(index) {
    const page = filtered[index]
    if (!page) return album()
    dialog(
      fairKit(page.place).title,
      fairPicture(w, page),
      link('fairIndex', '翻到目录', 'book', index) +
        (index > 0 ? link('fairPast', '较近', 'prev', index - 1) : '') +
        (index + 1 < filtered.length ? btn('fairPast', '更早', 'next', 'secondary', index + 1) : ''),
      'fair-album',
    )
  }

  function command(a, v) {
    if (a === 'fairAlbum') {
      place = ''
      pages = fairPages(w)
      album()
    } else if (a === 'fairIndex') album(+v)
    else if (a === 'fairPast') past(+v)
    else return false
    return true
  }
  return { entrance, command }
}

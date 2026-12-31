import { $, btn, dialog, e, ic, row } from './ui.js'
import { itemTrail } from './item-trail.js'
import { practice } from './life.js'
import { carriedArt } from './pocket-art.js'
import { exhibit } from './shelf-room.js'

const illustration = (item) => carriedArt(item) || ic(item.kind === 'material' ? 'shell' : 'star', 36)
const where = (event) => event.island + ' · ' + event.place

// Describe an object by the events that actually put it in my hands.
// A gift is a shared moment. Its creation may never have been public.
export function description(item, stamp, audience) {
  const trace = itemTrail(item)
  const part = (label, event) => ({ label, place: where(event), time: stamp(event.at) })
  const tag = (label, origin, lines = []) => ({
    label,
    origin,
    lines,
    summary: lines.length ? label + ' · ' + lines[0].time : label,
  })
  if (trace?.kind === 'arrival') return tag('出发时随身带来的书签', '出发时')
  if (trace?.kind === 'received') {
    const from = audience(trace.from)
    return tag(from + '的回礼', '收到的回礼', [part('从' + from + '手里接过', trace)])
  }
  if (trace?.kind === 'found')
    return tag('拾于' + where(trace), '取材于' + trace.island, [part('拾到材料', trace)])
  if (trace?.kind === 'made') {
    const done = part('亲手做好', trace)
    const found = trace.found
    if (!found) return tag('做于' + where(trace), '亲手制作', [done])
    return tag('取材于' + where(found), '取材于' + found.island, [part('拾到' + found.name, found), done])
  }
  const summary =
    item.maker >= 0 && item.kind === 'work'
      ? audience(item.maker) + '的回礼'
      : item.kind === 'material'
        ? '随身的材料'
        : '亲手做的作品'
  return tag(summary, '其他物件')
}

export function pocketRow(item, info, action = 'item', value = item.id) {
  const time = info.lines[0]?.time
  const origin = info.label
  const note = time ? `${e(origin)}<span class="pocket-time">${e(time)}</span>` : e(origin)
  const use = item.kind === 'material' ? '<span class="raw-material">材料</span>' : ''
  return `<button type="button" class="list-row pocket-row" data-a="${e(action)}" data-v="${e(value)}">
    ${illustration(item)}<span><b>${e(item.name)}</b>${use}<small>${note}</small></span>${ic('next', 16)}</button>`
}

export function paperTag(item, info) {
  const trail = info.lines
    .map(
      ({ label, place, time }) =>
        `<div><b>${e(label)}</b><span>${e(place)}</span><small>${e(time)}</small></div>`,
    )
    .join('')
  return `<article class="item-tag">${illustration(item)}<div class="tag-trail">${trail || `<b>${e(info.summary)}</b>`}</div></article>`
}

export function createPocket(w, { stamp, audience, here, windows, office, table, chest, knots }) {
  const me = w.me
  const describe = (item) => description(item, stamp, audience)
  let from = ''
  function bag(back = null) {
    const items = me.bag.map((item) => ({ item, info: describe(item) }))
    const origins = [...new Set(items.map((o) => o.info.origin))]
    const filter = items.length > 5 && origins.length > 1
    if (back == null || !filter || !origins.includes(from)) from = ''
    const select = filter
      ? `<select aria-label="按来处找物件" id="pocket-from">
    <option value="">全部来处</option>
    ${origins.map((o, i) => `<option value="${i}" ${o === from ? 'selected' : ''}>${e(o)}</option>`).join('')}</select>`
      : ''
    function rows() {
      return (
        items
          .filter(({ info }) => !from || info.origin === from)
          .map(({ item, info }) => pocketRow(item, info))
          .join('') ||
        `<p class="empty">${me.supper?.packet ? '没有能用来制作或赠送的东西。' : '背包空了，去各个地点走走。'}</p>`
      )
    }
    dialog(
      '我的背包',
      `${chest.bagLink()}${table.bagLink()}${office.bagLink()}
      <div class="pocket-top"><span>${items.length} / 32 件</span>${select}</div>
      <div id="pocket-list">${rows()}</div>`,
      btn('here', '看看周围', 'pin', 'secondary'),
      'pocket',
    )
    if (filter)
      $('#pocket-from').onchange = (event) => {
        from = event.target.value === '' ? '' : origins[Number(event.target.value)]
        $('#pocket-list').innerHTML = rows()
      }
    if (back != null) {
      const source = $(`#pocket-list [data-v="${back}"]`)
      source?.focus({ preventScroll: true })
      source?.scrollIntoView({ block: 'nearest' })
    }
  }
  function item(id) {
    const x = me.bag.find((t) => t.id === id)
    if (!x) return bag()
    const options = here().filter(
      (p) => me.known.includes(p.id) && !p.talkingUntil && !(p.withFriendUntil > w.min),
    )
    dialog(
      x.name,
      paperTag(x, describe(x)) +
        exhibit(x) +
        (x.kind === 'material'
          ? row('make', '制作' + practice(x.theme).small, '会用掉这份材料', 'pen', x.id)
          : '') +
        windows.itemLink(x) +
        knots.itemLink(x) +
        (options
          .map((p) => row('give', '送给' + p.name, '他可以接受，也可以拒绝', 'heart', p.id + ':' + id))
          .join('') || '<p class="empty">见面时，可以把它送给身边有空的朋友。</p>'),
      btn('bagBack', '返回背包', 'left', 'subtle', x.id),
      'pocket',
    )
  }
  return { bag, item }
}

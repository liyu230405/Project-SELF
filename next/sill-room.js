import { $, e, ic, btn, link, row, dialog, notify } from './ui.js'
import { visibleEvents } from './events.js'
import { isPot, previewPot, sillView, MAX_MARKS } from './sill.js'
import { sillArt } from './sill-art.js'
import { description } from './pocket.js'

const sideTitle = (side) => (side === 1 ? '晨窗' : '晚窗')
const sideLight = (v) =>
  v.light === 'night' ? '入夜' : (v.side === 1) === (v.light === 'morning') ? '迎光' : '斜照'

export function windowCaption(v) {
  const [x] = v.points.at(-1)
  const tip = Math.abs(x) < 5 ? '嫩梢直直向上' : x > 0 ? '嫩梢向右探出' : '嫩梢向左探出'
  const where = v.face === 1 ? '太阳在右' : '月牙在左'
  return sideTitle(v.side) + ' · ' + tip + '，盆上的' + where + '。'
}

export function windowPicture(w, v, stamp, id = 'sill-main') {
  const caption = windowCaption(v)
  const seed = (w.seed + w.islands.indexOf(v.island) * 37) >>> 0
  return `<figure class="sill-picture">
    ${sillArt(v, { id, label: caption, seed })}
    <figcaption>
      <span>${e(stamp(v.at))}</span>
      ${v.marks.length ? `<span class="sill-count">刻痕 ${v.marks.length} / ${MAX_MARKS}</span>` : ''}
      <span>${ic(v.light === 'night' ? 'moon' : 'sun', 15)} ${e(v.weather)} · ${sideLight(v)}</span>
    </figcaption></figure>`
}

function growthNote(v, stamp) {
  const last = v.marks.at(-1)
  if (last) {
    const title = stamp(last.at) + ' 的刻痕'
    const diff = v.height - last.height
    if (diff >= 1) return '最顶上的叶子已经高过了' + title + '。'
    if (diff > 0) return '只比' + title + '高了一点点。'
    if (v.mature) return '这一盆已经长成。最后一道刻痕留在了' + stamp(last.at) + '。'
    return '还停在' + title + '上。'
  }
  return v.mature
    ? '这棵苗已经长成了。可以在木尺上记下它的高度。'
    : v.light === 'night'
      ? '天亮后才会接着长。趁现在，在木尺上留一道记号吧。'
      : '窗外的光会带着嫩芽慢慢转弯。量量它，下次再来比一比。'
}

// A window can only be touched in the owner's home. Old pictures below
// come from real measurements and turns, not an extrapolation of today's plant.
export function createSillRoom(w, { perform, stamp, atSite, tick }) {
  const me = w.me
  const bagPots = () => me.bag.filter(isPot)
  const seeds = () => me.bag.find((x) => x.kind === 'material' && x.theme === '种植')
  const home = () => me.island === me.home && me.place === '住处' && atSite()
  const show = (title, body, buttons) => dialog(title, body, buttons, 'sill-room')
  const hand = () =>
    me.island === me.home
      ? btn('go', '带回住处', 'home', 'primary', '住处')
      : btn('sail', '乘船回' + me.home, 'boat', 'primary', w.islands.indexOf(me.home))
  const picture = (v) => windowPicture(w, v, stamp)
  const back = () => link('here', '回到住处', 'left')
  function entrance() {
    if (me.place !== '住处' || !home()) return ''
    const plant = sillView(w, me)
    return plant
      ? row('window', '窗台上的一盆苗', growthNote(plant, stamp), 'sprout')
      : row(
          'window',
          '看看空窗台',
          bagPots().length
            ? '试试把背包里的小盆摆上来'
            : seeds()
              ? '带回来的种子里有一颗已经露白'
              : '晨光和晚霞，会落在不同的窗前',
          'sprout',
        )
  }

  function itemLink(item) {
    if (!isPot(item)) return ''
    if (home())
      return me.sill
        ? row('window', '看看窗台', '取下原来那一盆，就能换这一盆。', 'sprout')
        : row('tryPot', '试摆在窗边', '见到天光才会开始生长', 'sprout', item.id + ':1')
    return me.island === me.home
      ? row('go', '带回住处', '摆在窗边，留一道身高', 'home', '住处')
      : row('sail', '乘船回' + me.home, '把这盆苗带回住处', 'boat', w.islands.indexOf(me.home))
  }

  function gathered() {
    const seed = seeds()
    if (!seed) return
    show(
      '种子露白了',
      `<p>打开纸袋，看见一颗种子探出了白白的小尖。要给它找个小盆吗？</p>
      <p class="quiet">有了育苗盆，就能带回住处试试两扇窗的光。</p>`,
      link('here', '先收进背包', 'bag') + btn('make', '做一只育苗盆', 'sprout', 'primary', seed.id),
    )
  }

  function crafted(item) {
    if (home() && !me.sill) return preview(item.id, 1)
    show(
      '掌心育苗盆',
      '<p>用拇指压出一处小坑，放进种子，拢上薄薄的一层土。盆里刚好露出一截短芽。</p>' +
        (home()
          ? '<p class="quiet">窗台上已经有一盆苗。新做的这一盆先放在背包里。</p>'
          : '<p class="quiet">带回家，摆到窗台上才会接着长。放在背包里不会枯萎。</p>'),
      link('bag', '收好', 'bag') + (home() ? btn('window', '看看窗台', 'sprout', 'primary') : hand()),
    )
  }

  function empty() {
    const pots = bagPots()
    const seed = seeds()
    const list = pots
      .map((item) =>
        row('tryPot', item.name, description(item, stamp, () => '朋友').summary, 'sprout', item.id + ':1'),
      )
      .join('')
    show(
      '我的窗台',
      `<p>两边都有窗。右边先迎来晨光，左边看得见日落。</p>
      ${
        list ||
        (seed
          ? '<p>袋里有几颗种子。用它做一只掌心大的育苗盆，也许明早起来就长高了。</p>'
          : '<p>这里正好能摆下一只花盆。去菜园走走，也许能带回几颗种子。</p>')
      }`,
      back() +
        (pots.length
          ? ''
          : seed
            ? btn('make', '做一只育苗盆', 'sprout', 'primary', seed.id)
            : btn('go', '去菜园', 'pin', 'primary', '菜园')),
    )
  }

  function preview(itemId, side) {
    if (!home()) return notify('先回到自己的住处吧。')
    if (me.sill) return live()
    const item = bagPots().find((x) => x.id === itemId)
    const view = previewPot(w, item, side)
    if (!view) return empty()
    const choose = (n) =>
      btn(
        'tryPot',
        n === 1 ? '晨窗' : '晚窗',
        n === 1 ? 'sun' : 'moon',
        'sill-tab',
        item.id + ':' + n,
        `aria-pressed="${n === side}"`,
      )
    show(
      '摆在哪扇窗前？',
      `<div class="sill-tabs">${choose(-1)}${choose(1)}</div>
       ${picture(view)}
       <p class="sill-info">${side === 1 ? '上午的光从右边照进来。' : '下午的光从左边照进来。'}${view.mature ? '这株已经长成，弯曲的地方也会保留下来。' : '天黑后小苗会停下来。你离岛时，它仍会跟着白天的光慢慢长。'}</p>`,
      link('window', '先不放', 'left') +
        btn('placePot', '放到' + sideTitle(side), 'check', 'primary', item.id + ':' + side),
    )
  }

  const memories = (item) => visibleEvents(w).filter((e) => e.actor === -1 && e.sill && e.item === item)
  function compare(id, pos) {
    const latest = sillView(w, me)
    if (!latest || latest.item.id !== id) return live()
    const entries = memories(id).reverse()
    if (!entries.length) return live()
    const selected = entries[Math.min(entries.length - 1, Math.max(0, pos))]
    const options = entries
      .map(
        (event, i) =>
          `<option value="${i}" ${selected === event ? 'selected' : ''}>${stamp(event.at)} · ${e(event.verb)}</option>`,
      )
      .join('')
    show(
      '两次站在窗前',
      `<label class="field"><b>选一个留在手记里的时刻</b><select id="sill-past">${options}</select></label>
       <div class="sill-comparison">
         <section><h3>那时 · ${sideTitle(selected.sill.side)}</h3>${windowPicture(w, selected.sill, stamp, 'before')}</section>
         <section><h3>此刻 · ${sideTitle(latest.side)}</h3>${windowPicture(w, latest, stamp, 'after')}</section>
       </div>
       <p class="sill-info">${e(selected.detail)}</p>`,
      link('window', '回到此刻', 'left'),
    )
    $('#sill-past').onchange = (ev) => compare(id, +ev.target.value)
  }

  function live(status = '') {
    if (!home()) return notify('先回到自己的住处吧。')
    const v = sillView(w, me)
    if (!v) return empty()
    const id = v.item.id
    const mayMark = v.marks.at(-1)?.height !== v.height && v.marks.length < MAX_MARKS
    const previous = memories(id)
    const canCompare = previous.some((x) => x.at !== v.at || x.sill.face !== v.face || x.sill.side !== v.side)
    const feedback = status || growthNote(v, stamp)
    show(
      sideTitle(v.side) + '上的小苗',
      `<div id="sill-view">${picture(v)}</div>
       <p class="sill-info" role="status">${e(feedback)}</p>
       <div class="sill-tools">
       ${canCompare ? link('comparePot', '和以前比一比', 'book', id) : ''}
       ${link('takePot', '收回背包', 'bag', id)}
       </div>`,
      btn('turnPot', '转半圈', 'reset', 'secondary', id) +
        btn(
          'markPot',
          mayMark
            ? v.marks.length
              ? '再刻一道'
              : '刻下身高'
            : v.marks.length >= MAX_MARKS
              ? '木尺已满'
              : '已经刻好',
          'pen',
          'primary',
          id,
          mayMark ? '' : 'disabled',
        ),
    )
  }

  function command(a, value) {
    if (!['window', 'tryPot', 'placePot', 'turnPot', 'markPot', 'takePot', 'comparePot'].includes(a))
      return false
    tick()
    if (!home()) {
      notify('到家里再看吧。')
      return true
    }
    const [item, side] = String(value).split(':').map(Number)
    if (a === 'window') live()
    else if (a === 'tryPot') {
      preview(item, side)
      $('[data-a="tryPot"][aria-pressed="true"]')?.focus()
    } else if (a === 'comparePot') compare(item, 0)
    else {
      const result = perform({ type: a, item, ...(a === 'placePot' ? { side } : {}) }, true)
      if (!result.ok) notify(result.message)
      else if (a === 'takePot')
        show(
          '收进背包',
          '<p>把小苗连同木尺收好了。等你想重新摆出来时，原来的刻痕和弯曲还会在。</p>',
          back() + btn('window', '重新摆放', 'sprout', 'secondary'),
        )
      else {
        live(
          a === 'placePot' && !me.sill.plant.marks.length
            ? '小盆稳稳落在窗台上了。可以在木尺上比着嫩梢刻一道线。'
            : result.message,
        )
        $('#paper [data-a="turnPot"]')?.focus({ preventScroll: true })
      }
    }
    return true
  }

  function update() {
    if (!$('#sill-view') || !home()) return
    const active = document.activeElement?.dataset.a
    live()
    if (active) {
      const target = [...$('#paper').querySelectorAll('button')].find(
        (b) => b.dataset.a === active && !b.disabled,
      )
      target?.focus({ preventScroll: true })
    }
  }
  return { entrance, gathered, crafted, itemLink, update, command }
}

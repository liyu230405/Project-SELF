import { $, btn, dialog, e, ic, link, notify, row } from './ui.js'
import { calendar } from './origin.js'
import { visibleEvents, weatherAt } from './world.js'
import { breadArt } from './bread-art.js'
import { mealPages, meals, soups, indoors, breakfastPlace } from './bread-frame.js'
import { myTable } from './bread.js'

const flap = {
  save: ['包好，留给明早', '用纸包好', '明早再决定吃不吃。', 'fold'],
  warm: ['趁热蘸汤', '蘸着汤吃完', '这一角就吃完了。', 'bread'],
  toast: ['重新烤脆', '烤热吃掉', '纸摊开，接住掉下来的面包屑。', 'sun'],
  milk: ['配一杯牛奶', '就着牛奶吃', '掰成小块，慢慢吃。', 'bread'],
  other: ['今天想吃粥', '丢掉面包，吃粥', '面包放进厨余盒，另吃一碗热粥。', 'reset'],
  late: ['面包放进厨余桶', '收拾纸包', '这回只收拾纸包，还没有吃饭。', 'fold'],
}
const title = '最后一角面包'
const atTable = 'breadTable'
const bagTitle = { morning: '昨晚留下的那一角', waiting: '留给早饭的一角面包', late: '错过早饭的纸包' }

// Keep a whole supper and only its own second act. In a spectator's
// catalogue we can see the bowl and date before finding out their choice.
export function mealRows(pages, stamp, mine = false) {
  return pages
    .map(({ source, ordinal, frames }, i) => {
      const start = frames[0]
      const gap = ordinal - (pages[i + 1]?.ordinal ?? 0) - 1
      const desc = soups[start.bread.soup] + '　·　' + start.place
      const line = mine ? meals[frames.at(-1).bread.stage] : desc
      const when = stamp(start.at) + (mine ? '　' + desc : '　' + start.island)
      const cut = gap > 0 ? `<div class="pause-cut">中间略去 ${gap} 顿</div>` : ''
      return row(mine ? 'myBreadFilm' : 'breadFilm', line, when, 'play', source) + cut
    })
    .join('')
}

export function createBreadRoom(w, { stamp, tick, atSite, applyNow }) {
  const me = w.me
  const pages = () => mealPages(visibleEvents(w), -1)
  const here = () => !me.away && breakfastPlace(me.place) && atSite()
  const inside = () => here() && indoors(me.place)
  let proposal = null,
    shown = ''

  function picture(stage, place, island, at, soup) {
    const { minute } = calendar(w.checkpoint, at)
    return breadArt(
      { stage, soup, minute, place, look: w.checkpoint.look, weather: weatherAt(w, island, at) },
      { id: 'my-table' },
    )
  }
  function stampLine(shot) {
    return `<small class="bread-time">${stamp(shot.at)}　·　${e(shot.island)}，${e(shot.place)}</small>`
  }
  function siteRow(t) {
    if (!t || !here()) return ''
    if (t.packet && (inside() || t.phase === 'morning')) return bagRow(t)
    if (!inside()) return ''
    if (t.phase === 'evening') return row(atTable, '坐下来吃晚饭', soups[t.soup] + '和一只小餐包', 'bread')
    if (t.phase === 'later') return '<small class="bread-hours">傍晚五点以后，有热汤和小餐包。</small>'
    return row('breadDiary', '刚才那顿晚饭', '翻一翻我的手记', 'book')
  }
  function siteLink() {
    const t = myTable(w)
    return `<div data-bread-site data-meal="${t?.phase ?? ''}">${siteRow(t)}</div>`
  }
  function bagRow(t) {
    if (!t?.packet) return ''
    const from = stamp(t.packet.at) + ' 包好'
    const line =
      t.phase === 'morning' ? '中午前还可以吃' : t.phase === 'late' ? '留在提袋里，等你收拾' : '还没有拆开'
    return row(atTable, bagTitle[t.phase], from + '　·　' + line, 'bread')
  }
  function bagLink() {
    const t = myTable(w)
    return `<div data-bread-bag data-meal="${t?.phase ?? ''}">${bagRow(t)}</div>`
  }
  function diaryLink() {
    return me.supper ? row('breadDiary', title, '翻看我吃过的几顿饭', 'bread') : ''
  }
  function destination(place) {
    const home = place === '住处'
    return row('go', home ? '回住处' : '去面包店', '走到桌边再决定', home ? 'home' : 'bread', place)
  }
  function whereabouts() {
    return (me.island === me.home ? destination('住处') : '') + destination('面包店')
  }
  function note(t) {
    if (t.phase === 'evening')
      return here() && t.options.length
        ? '我这碗是' + soups[t.soup] + '。餐包还剩最后一角。'
        : '家里和面包店都有热汤配餐包。'
    if (t.phase === 'waiting')
      return '纸包还在提袋里。第 ' + (t.packet.day + 2) + ' 天，清晨四点起到中午十二点前，可以拆开当早饭。'
    if (t.phase === 'morning')
      return t.options.length && here()
        ? '昨晚给自己留了一角。中午以前，想怎么吃？' + (inside() ? '' : '想烤一烤，可以去面包店。')
        : '早饭要在中午十二点前吃。可以去面包店、码头、菜园、海边，或回自己家。'
    if (t.phase === 'late')
      return (
        '纸包还在，面包已经硬了。' +
        (inside() ? '收拾好这一包，下一顿才能再拿餐包。' : '回家或去面包店，可以亲手收拾。')
      )
    return t.phase === 'later' ? '傍晚五点开始有热汤和餐包。' : '今天的那只餐包已经吃过了。'
  }
  function key(t) {
    return JSON.stringify([t, here(), me.island, me.place])
  }
  function view(t = myTable(w)) {
    if (!t) return
    proposal = null
    shown = key(t)
    const card = t.packet && pages().find((x) => x.source === t.packet.source)?.frames[0]
    const supper = t.phase === 'evening'
    const ready = t.options.length > 0 && here()
    const table = ready ? picture(supper ? 'serve' : 'packed', me.place, me.island, w.min, t.soup) : ''
    const last = card && !ready ? picture('save', card.place, card.island, card.at, card.bread.soup) : ''
    const panel = table || last
    const caption = card
      ? last
        ? stampLine(card)
        : `<small class="bread-time">${e(card.island)}，${e(card.place)}　·　${stamp(card.at)} 包好</small>`
      : ''
    const pick = ready
      ? `<div role="group" class="meal-options" aria-label="想怎么做">
      ${t.options
        .map(({ choice: c }) =>
          btn('breadPick', flap[c][0], flap[c][3], 'meal-pick', c, 'aria-pressed="false"'),
        )
        .join('')}
      </div><small id="meal-intent" role="status">选好后还可以改主意。</small>`
      : ''
    const go = !ready && ['evening', 'morning', 'late'].includes(t.phase)
    const commit = ready ? btn('breadDo', '选好再动手', 'check', 'primary', '', 'disabled') : ''
    dialog(
      bagTitle[t.phase] ?? title,
      `
      ${panel ? `<figure>${panel}${caption}</figure>` : ''}
      <p>${e(note(t))}</p>
      ${pick}
      ${go ? whereabouts() : ''}
      ${!ready && card ? link('myBreadFilm', '看看包好那一刻', 'film', card.id) : ''}`,
      link('close', ready ? '先放一放' : '合上', 'left') + commit,
      'bread-room bread-table',
    )
  }
  function pick(choice, t) {
    const action = t.options.find((a) => a.choice === choice)
    if (!action || !here()) return
    proposal = action
    for (const b of document.querySelectorAll('#paper .meal-pick'))
      b.setAttribute('aria-pressed', String(b.dataset.v === choice))
    const button = $('#paper [data-a="breadDo"]')
    button.disabled = false
    button.innerHTML = ic('check') + e(flap[choice][1])
    const intent = $('#meal-intent')
    intent.textContent = flap[choice][2]
    intent.scrollIntoView({ block: 'nearest' })
  }
  function commit() {
    const a = proposal
    if (!a || !here()) return
    proposal = null
    const result = applyNow(a, true)
    if (!result.ok) {
      view()
      return notify(result.message)
    }
    const shot = w.events[0]
    const { stage, soup, source } = shot.bread
    const next = myTable(w)
    const pic = picture(stage, shot.place, shot.island, shot.at, soup)
    const reminder = stage === 'save' ? `<small>${e(note(next))}</small>` : ''
    const now = stage === 'late' && next.phase === 'evening'
    dialog(
      meals[stage],
      `
        <figure>${pic}${stampLine(shot)}</figure>
        <p>${e(shot.detail)}</p>${reminder}
        ${now ? siteRow(next) : ''}`,
      link(
        'myBreadFilm',
        stage === 'warm' || stage === 'save' ? '回看这一刻' : '从晚饭看起',
        'film',
        source,
      ) + btn('close', '合上', 'check', 'primary'),
      'bread-room bread-result',
    )
  }
  function diary(source) {
    const list = pages()
    const recent = list[0]?.frames.at(-1)
    if (!recent) return
    const lead = picture(recent.bread.stage, recent.place, recent.island, recent.at, recent.bread.soup)
    dialog(
      title,
      `
      <figure>${lead}${stampLine(recent)}</figure>
      <p>${e(recent.detail)}</p>
      ${bagLink()}<h3>从晚饭看起</h3>${mealRows(list, stamp, true)}`,
      link('diary', '回到手记', 'left'),
      'bread-room bread-diary',
    )
    if (source) $(`#paper [data-a="myBreadFilm"][data-v="${source}"]`)?.focus()
  }
  function update() {
    if (!$('#paper').open) return
    const place = $('[data-bread-site]'),
      bag = $('[data-bread-bag]'),
      table = $('#paper.bread-table')
    if (!place && !bag && !table) return
    const t = myTable(w)
    if (!t) return
    for (const [host, render] of [
      [place, siteRow],
      [bag, bagRow],
    ]) {
      if (!host || host.dataset.meal === t.phase) continue
      const before = host.contains(document.activeElement)
      host.dataset.meal = t.phase
      host.innerHTML = render(t)
      if (before) ($('button', host) ?? $('#paperTitle')).focus({ preventScroll: true })
    }
    if (table && shown !== key(t)) view(t)
    else if (table && t.options.length && here()) {
      // This parcel or hot bowl is in front of me now. Change the light
      // without moving my focus or discarding an unconfirmed choice.
      const live = $('figure .bread-art', table)
      if (live)
        live.outerHTML = picture(
          t.phase === 'evening' ? 'serve' : 'packed',
          me.place,
          me.island,
          w.min,
          t.soup,
        )
    }
  }
  function command(a, v) {
    if (![atTable, 'breadDiary', 'breadPick', 'breadDo'].includes(a)) return false
    const before = $('#paper.bread-table #paperTitle')
    tick()
    const t = myTable(w)
    if (!t) return true
    if (!$('#first-steps [data-landing]')) $('#first-steps').replaceChildren()
    if (a === atTable) view(t)
    else if (a === 'breadDiary') diary()
    else if (
      !before ||
      !$('#paper').open ||
      before !== $('#paper.bread-table #paperTitle') ||
      shown !== key(t)
    ) {
      if ($('#paper.bread-table') && $('#paper').open) view(t)
      notify('桌上的东西变了。刚才没有动手。')
    } else if (a === 'breadPick') pick(v, t)
    else commit()
    return true
  }
  return { command, update, siteLink, bagLink, diaryLink, diary }
}

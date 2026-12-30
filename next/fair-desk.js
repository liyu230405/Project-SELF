import { $, btn, dialog, e, link, notify } from './ui.js'
import { fairDesk } from './fair.js'
import { fairKit } from './fair-kit.js'
import { fairArt, fairMarkArt } from './fair-art.js'
import { openDay } from './visits.js'

const actions = new Set([
  'fair',
  'fairKind',
  'fairMode',
  'fairLeft',
  'fairSave',
  'fairRemove',
  'fairKeep',
  'fairConfirmRemove',
  'fairTap',
])
const sourceName = { local: '现场', mine: '上回', table: '桌上' }
const back = () => link('here', '回到现场', 'left')
const album = () => btn('fairAlbum', '翻看手记', 'book', 'primary')
const idOf = (source, ref) => source + ':' + ref

function title(mark) {
  const kit = fairKit(mark.place)
  return mark.side === 'left' ? kit.reference[mark.kind] : kit.objects[mark.kind]
}

function describe(mark) {
  if (!mark) return '还没放上'
  const origin = mark.from ? sourceName[mark.from] + ' · ' : ''
  const place = mark.from === 'mine' ? mark.place + ' · ' : ''
  const mode = mark.side === 'right' ? ' · ' + fairKit(mark.place).modes[mark.mode] : ''
  return origin + place + title(mark) + mode
}

function picture(page, controls = '') {
  const label = '左边，' + describe(page.left) + '。右边，' + describe(page.right)
  return `<div class="fair-picture">${fairArt(page, { id: 'desk-page', label })}${controls}</div>`
}

function references(desk) {
  const all = [0, 1].map((kind) => ({
    source: 'local',
    ref: kind,
    mark: { place: desk.place, side: 'left', kind, mode: 0, from: 'local' },
  }))
  if (desk.previous) all.push({ source: 'mine', ref: 0, mark: { ...desk.previous, from: 'mine' } })
  for (const { id, mark } of desk.table)
    all.push({ source: 'table', ref: id, mark: { ...mark, from: 'table' } })
  return all
}

function swatch(mark, action, value, selected) {
  const borrowed = mark.from && mark.from !== 'local'
  const text = title(mark)
  const pose = borrowed
    ? `<small>${sourceName[mark.from]}·${e(fairKit(mark.place).modes[mark.mode])}</small>`
    : ''
  const detail = describe(mark)
  const thumb = fairMarkArt(mark, { id: 'desk-' + action + '-' + value.replace(':', '-'), label: '' })
  return `<button type="button" data-a="${action}" data-v="${value}" class="fair-choice"
    aria-label="${e(detail)}" title="${e(detail)}" aria-pressed="${selected}">${thumb}<span>${e(text)}${pose}</span></button>`
}

function savedTable(desk) {
  if (!desk.table.length) return ''
  const entries = desk.table.map(
    ({ id, mark }) =>
      `<li>${fairMarkArt(mark, { id: 'desk-table-' + id, label: '' })}<span>${e(describe(mark))}</span></li>`,
  )
  return `<h3>桌上还有这些留样</h3><ul class="fair-table">${entries.join('')}</ul>`
}

// The draft only lives inside this visit. In particular, seeing the other
// half of a print in a film can never add it to the options on this desk.
export function createFairDesk(w, { perform, stamp, tick, atSite }) {
  let day = null
  let choice = null
  let kind = null
  let mode = 0
  let share = false
  let tableKey = ''
  const active = () => !!$('#paper[open].fair-desk #fair-live')
  const here = () => (atSite() ? fairDesk(w) : null)
  const current = (desk) => desk && desk.day === day
  const signature = (desk) => desk.table.map(({ id }) => id).join(',')
  const show = (heading, html, controls) => dialog(heading, html, controls, 'fair-desk')
  const focusTitle = () => {
    const heading = $('#paperTitle')
    heading.tabIndex = -1
    heading.focus({ preventScroll: true })
  }
  function expired() {
    const done = !!$('#fair-live[data-done]')
    const fair = openDay(w)
    const ended = fair.day !== day || w.min >= fair.end
    show(
      ended ? '这场开放日结束了' : '工作台在' + fair.place,
      !ended
        ? '<p>要在开放日当天亲自走到桌边，才能摆弄这些物件。</p>'
        : done
          ? '<p>桌上的留样都已收起。手记里的那一页还在。</p>'
          : '<p>这张工作台只在活动期间开放。这次没有保存或留下新东西。</p>',
      back() + (done ? album() : btn('openDays', ended ? '看看下一场' : '看看日程', 'calendar', 'secondary')),
    )
    focusTitle()
  }

  function saved(desk) {
    const { page, sharing } = desk
    const status = sharing
      ? '右边的摹本还留在桌上，收摊时会收起。'
      : page.shared
        ? '已经撤下了桌上的摹本。'
        : '这一页只收在自己的手记里。'
    show(
      '这页已夹进手记',
      `<div id="fair-live" data-done>
        <small>${e(stamp(page.at))}　·　${e(page.island)}　${page.place}</small>
        ${picture(page)}
        <p>左边　${e(describe(page.left))}<br>右边　${e(describe(page.right))}</p>
        <p class="fair-note">${e(fairKit(page.place).effect[page.right.mode])}</p>
        <div class="fair-saved"><small>${status}</small>${sharing ? link('fairRemove', '撤下留样', 'fold') : ''}</div>
        ${savedTable(desk)}</div>`,
      back() + album(),
    )
  }

  function removePrompt() {
    show(
      '撤下右边的摹本？',
      `<p id="fair-live" data-done data-remove>撤下之后，这一场就不能再留样了。你和别人已经夹好的手记不会改变。</p>`,
      btn('fairKeep', '先留着', '', 'secondary') + btn('fairConfirmRemove', '撤下', 'fold', 'primary'),
    )
    focusTitle()
  }

  function compose(desk, options) {
    const { place, island } = desk
    const kit = fairKit(place)
    const left = options.find(({ source, ref }) => choice === idOf(source, ref))?.mark ?? null
    const rightFor = (n) => ({ place, kind: n, side: 'right', mode: kind === n ? mode : 0 })
    const right = kind === null ? null : rightFor(kind)
    const ready = !!(left && right)
    const next = options[(options.findIndex(({ mark }) => mark === left) + 1) % options.length]
    const tap = (action, value, text) =>
      btn(action, '', '', 'fair-tap', value, `aria-label="${e(text)}" title="${e(text)}"`)
    const hands =
      tap('fairTap', 'left', '左边放上' + describe(next.mark)) +
      tap('fairTap', 'right', right ? kit.modes[1 - mode] : '拿起' + kit.objects[0])
    const picks = [0, 1].map((n) => swatch(rightFor(n), 'fairKind', String(n), n === kind)).join('')
    const gestures = kit.modes
      .map((label, i) =>
        btn(
          'fairMode',
          label,
          '',
          'fair-gesture',
          i,
          `aria-pressed="${!!right && i === mode}" ${right ? '' : 'disabled'}`,
        ),
      )
      .join('')
    const refs = options
      .map(({ source, ref, mark }) => swatch(mark, 'fairLeft', idOf(source, ref), mark === left))
      .join('')
    const description = right ? kit.effect[mode] : kit.instruction
    const leftText = left ? describe(left) : '选一枚放在左边'
    const saveText = share ? '留样并收好' : '夹进手记'
    show(
      kit.title,
      `<div id="fair-live" class="fair-lab">
        <div class="fair-result">
          ${picture({ place, island, day, left, right }, hands)}
          <p class="fair-note" role="status">${e(description)}</p>
        </div>
        <div class="fair-hands">
          <fieldset><legend>右边 · 我来动手</legend>
            <div class="fair-choices">${picks}</div>
            <div class="fair-choices">${gestures}</div>
          </fieldset>
          <fieldset><legend>左边 · 拿来对照</legend>
            <div class="fair-choices">${refs}</div>
            <small class="fair-origin">${e(leftText)}</small>
          </fieldset>
          <label class="fair-share">
            <input type="checkbox" id="fair-share" ${share ? 'checked' : ''} ${ready ? '' : 'disabled'}>
            <span>在桌上另留一份右边的摹本<small>不署名，收摊前来的人能拿去对照。</small></span>
          </label>
        </div></div>`,
      link('here', '放回去', 'left') + btn('fairSave', saveText, '', 'primary', day, ready ? '' : 'disabled'),
    )
    $('#fair-share').onchange = (ev) => {
      share = ready && ev.target.checked
      $('#paper [data-a="fairSave"]').textContent = share ? '留样并收好' : '夹进手记'
    }
  }

  // A visitor adding an impression must not switch a selection to a
  // different piece or steal focus from the person at the desk.
  function render(desk, fresh = false) {
    if (!current(desk)) return expired()
    const focus = fresh ? null : document.activeElement
    const { a, v } = focus?.dataset ?? {}
    const scroll = fresh ? 0 : ($('#paper .paper-body')?.scrollTop ?? 0)
    tableKey = signature(desk)
    if (desk.page) saved(desk)
    else {
      const options = references(desk)
      const missing = choice && !options.some(({ source, ref }) => choice === idOf(source, ref))
      if (missing) {
        choice = null
        share = false
      }
      compose(desk, options)
      if (missing) notify('那份摹本已经收起，换一枚对照吧。')
    }
    $('#paper .paper-body').scrollTop = scroll
    const target =
      focus?.id === 'fair-share'
        ? $('#fair-share')
        : a && [...$('#paper').querySelectorAll('button')].find((b) => b.dataset.a === a && b.dataset.v === v)
    if (target && !target.disabled) target.focus({ preventScroll: true })
    else focusTitle()
  }

  function update() {
    if (!active()) return
    const desk = here()
    if (!current(desk)) return expired()
    if (!$('#fair-live[data-remove]') && signature(desk) !== tableKey) render(desk)
  }

  function command(a, value) {
    if (!actions.has(a)) return false
    tick()
    if (a === 'fair') {
      day = Number(value)
      kind = choice = null
      mode = 0
      share = false
      const desk = here()
      if (current(desk)) render(desk, true)
      else expired()
      return true
    }
    if (!active()) return true
    const desk = here()
    if (!current(desk)) {
      expired()
      return true
    }
    if (desk.page) {
      if (a === 'fairRemove' && desk.sharing) removePrompt()
      else if (a === 'fairKeep') render(desk, true)
      else if (a === 'fairConfirmRemove' && desk.sharing && $('#fair-live[data-remove]')) {
        const result = perform({ type: 'removeFairPrint', day }, true)
        if (result.ok) render(here(), true)
        else notify(result.message)
      }
      return true
    }
    if (a === 'fairSave') {
      if (+value !== day || !choice || kind === null) return true
      const [source, ref] = choice.split(':')
      const result = perform({ type: 'fairPage', day, source, ref: +ref, kind, mode, share }, true)
      if (result.ok) render(here(), true)
      else notify(result.message)
      return true
    }
    if (a === 'fairTap') {
      if (value === 'left') {
        const options = references(desk)
        const active = options.findIndex(({ source, ref }) => choice === idOf(source, ref))
        const next = options[(active + 1) % options.length]
        choice = idOf(next.source, next.ref)
      } else if (kind === null) kind = 0
      else mode = 1 - mode
    } else if (a === 'fairLeft') {
      if (!references(desk).some(({ source, ref }) => idOf(source, ref) === value)) return true
      if (choice === value) return true
      choice = value
    } else if (a === 'fairKind' && [0, 1].includes(+value)) {
      if (kind === +value) return true
      kind = +value
      mode = 0
    } else if (a === 'fairMode' && kind !== null && [0, 1].includes(+value)) {
      if (mode === +value) return true
      mode = +value
    } else return true
    share = false
    render(desk)
    return true
  }

  return { command, update }
}

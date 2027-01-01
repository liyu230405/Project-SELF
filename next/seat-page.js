import { $, avatar, btn, dialog, closeDialog, e, ic, link } from './ui.js'
import { seatArt, seatToken } from './seat-art.js'
import { seatGestures } from './seat-gesture.js'
import { seatPhrase, placed, placeSeat, studySeat, seatShort, tokenAt, compareTired } from './seat-study.js'
import { breakArt } from './break-art.js'

const topics = ['unwind', 'reading']
const caption = { unwind: '忙完一阵', reading: '读完一本书' }
const where = { window: '窗边', table: '长桌边', either: '都可以' }
const active = (pressed) => `aria-pressed="${!!pressed}"`
const other = (t) => (t === 'unwind' ? 'reading' : 'unwind')
const trialLook = (look, id) => ({ ...look, coat: id ? '#467a86' : '#ca613f' })
const badge = (look, id) => `<span class="seat-face" aria-hidden="true">${avatar(trialLook(look, id))}</span>`

function object(d, current, id) {
  const item = tokenAt(id)
  const name = id === 'unwind' ? '杯子' : '书'
  const label = caption[id] + (placed(d, id) ? ' · ' + seatShort(d, id) : '')
  return `<button type="button" data-a="seatTopic" data-v="${id}" ${active(current === id)} aria-label="${label}（${name}）">
    ${seatToken(item)}<b>${label}</b>
  </button>`
}
function chairButton(d, topic, chair) {
  const shared = chair === 'table'
  const reading = topic === 'reading'
  const place = !shared ? 'home' : reading ? 'library' : 'bakery'
  const action = shared
    ? reading
      ? '去图书馆聊聊结尾'
      : '去面包店找人聊聊'
    : reading
      ? '在窗边重读几页'
      : '回家坐窗边'
  const picked = placed(d, topic) === chair
  const objects = topics.filter((id) => placed(d, id) === chair && (!shared || topic === id)).map(tokenAt)
  return `<button type="button" data-a="seatChair" data-v="${chair}" ${active(picked)}>
    ${seatArt(place, objects, { id: 'before-' + place })}
    <span><b>${action}</b>${picked ? ic('check', 16) : ''}</span>
  </button>`
}
function actionLine(s) {
  if (s.verb === '独自重读几页') return '回家重读了几页'
  if (s.verb === '找人聊聊这本书') return '去图书馆找人聊书'
  if (s.where === 'table') return '在面包店找了个座位'
  if (s.where === 'sleep') return '找地方小睡了一会儿'
  return '回家坐在窗边'
}
function twoLives(d, topic, swapped) {
  const chosen = topics.filter((t) => placed(d, t))
  const both = chosen.length === 2
  function one(t, i) {
    const s = studySeat(d, t, i)
    const who = (i ? '青衣' : '红衣') + '的我'
    return `<div class="seat-act" data-as="${t}" data-side="${s.where}">
      ${badge(d.look, i)}
      <span><b>${who}</b>${t === 'reading' ? '读完书' : '忙完后'}，${e(actionLine(s))}。</span>
    </div>`
  }
  const initial = both ? (swapped ? other(topic) : topic) : chosen[0]
  const empty = `<div class="seat-intro"><div>${badge(d.look, 0)}${badge(d.look, 1)}</div></div>`
  return `<div class="seat-play">
    <div class="spread"><h2>${initial ? '出发前的试演' : '他们会去哪儿？'}</h2></div>
    <div class="seat-pair" aria-live="polite" aria-atomic="true">
      ${initial ? one(initial, 0) + one(both ? other(initial) : initial, 1) : empty}
    </div>
    ${both ? link('seatSwitch', '两人换个情境', 'swap') : ''}
    ${placed(d, 'unwind') || d.tiredSeat ? onlySometimes(d) : ''}
  </div>`
}
function onlySometimes(d) {
  const invitation = d.tiredSeat ? e(seatPhrase(d, 'tiredSeat')) : '要是忙完有点累呢？'
  return `<button type="button" class="seat-when" data-a="seatWhen" aria-haspopup="dialog">
    <b>${invitation}${ic(d.tiredSeat ? 'pen' : 'next', 15)}</b>
  </button>`
}
function painting(d, topic, swapped) {
  const reading = topic === 'reading'
  const filled = placed(d, topic)
  return `<div class="seat-table"><h1 id="chair-prompt">我想坐在哪儿？</h1>
    <div class="seat-tools" role="group" aria-label="换个时候">
      ${topics.map((t) => object(d, topic, t)).join('')}
    </div>
    <div class="seat-places" role="group" aria-labelledby="chair-prompt">
      ${chairButton(d, topic, 'window') + chairButton(d, topic, 'table')}
    </div>
    <div class="seat-edit">
      ${btn('seatChair', '两边都行', filled === 'either' ? 'check' : '', 'link', 'either', active(filled === 'either'))}
      ${filled ? link('seatClear', '拿回' + (reading ? '书' : '杯子'), 'reset') : ''}
    </div>
    </div>
    ${twoLives(d, topic, swapped)}`
}

function preview(where, label) {
  return `<button type="button" data-a="seatTest" data-v="${where}">
    ${seatArt(where === 'window' ? 'home' : 'bakery', [], { id: 'chair-check-' + where })}
    <span><b>${label}</b></span>
  </button>`
}
function guess(d) {
  const current = d.tiredSeat
  dialog(
    '忙完有点累，去哪儿坐坐？',
    `<div class="seat-places">${preview('window', '回家坐窗边') + preview('table', '去长桌边聊聊')}</div>
     <div class="seat-edit">
       ${link('seatTest', '都可以', '', 'either')}
       ${link('seatSleep', '累得睁不开眼呢？', 'moon')}
     </div>
     ${current ? `<p class="seat-was">${e(seatPhrase(d, 'tiredSeat'))}</p>` : ''}`,
    (current ? link('seatRemove', '只拿掉累时的习惯', 'reset') : '') +
      btn('close', '先放下', '', 'secondary'),
    'seat-dialog',
  )
}

function result(d, chair, who = 0) {
  const { tiredSeat, ...ordinary } = d
  const { before, after, moved } = compareTired(ordinary, chair, who)
  const subject = who ? '青衣的我' : '红衣的我'
  const depict = (s, label, i) => {
    const art = breakArt(
      { pose: s.pose, minute: 900, seed: 11, look: trialLook(d.look, who), weather: '海风' },
      { id: 'chair-case-' + i, label: '' },
    )
    return `<div data-side="${s.where}"><small>${label}</small>${art}<b>${e(actionLine(s))}</b></div>`
  }
  const first = subject + (moved ? '换了个位置。' : '还是坐在' + where[after.where] + '。')
  const habit = { window: '我想回家坐窗边', table: '我想去长桌边', either: '我坐哪儿都行' }[chair]
  const status = chair === tiredSeat ? '已经记下' : '记作累时的习惯'
  const approve = btn('seatKeep', status, 'check', 'primary', chair, chair === tiredSeat ? 'disabled' : '')
  dialog(
    '有点累时，' + habit,
    `<p class="seat-said" aria-live="polite">${badge(d.look, who)}<b>${first}</b></p>
      <div class="seat-result">
        ${depict(before, '照平常的习惯', 0)}
        ${depict(after, '加上累时的习惯', 1)}
      </div>
      <div class="spread">
        ${link('seatAgain', '重选座位', 'reset')}
        ${link('seatOther', '看看' + (who ? '红' : '青') + '衣的我', 'swap', chair + ':' + (1 - who))}
      </div>`,
    btn('close', tiredSeat ? '保留原来的习惯' : '只试这一次', '', 'secondary') + approve,
    'seat-dialog',
  )
}

function tooTired(d) {
  const s = studySeat(d, 'sleepy')
  dialog(
    '实在太困了',
    `<p class="seat-said">${badge(d.look, 0)}<b>${e(s.verb)}</b></p>`,
    btn('seatAgain', '回到刚才', 'left', 'secondary') + btn('close', '合上', '', 'primary'),
    'seat-dialog',
  )
}

export function seatBoard(root, d, save, signal) {
  let topic = 'unwind'
  let swapped = false
  let previous
  const target = () => $('.seat-study', root)
  const paint = (selector) => {
    const box = target()
    if (!box) return
    box.innerHTML = painting(d, topic, swapped)
    if (selector) {
      const el = $(selector, box)
      el?.focus({ preventScroll: true })
      el?.scrollIntoView({ block: 'nearest' })
    }
  }
  function edit(chair, focus) {
    if (placeSeat(d, topic, chair)) save()
    swapped = false
    paint(focus)
  }
  const clear = seatGestures(root, {
    signal,
    icon: (t) => seatToken(tokenAt(t)),
    begin(t) {
      previous = topic
      topic = t
      paint()
    },
    cancel() {
      topic = previous
      paint('[data-a="seatTopic"][aria-pressed="true"]')
    },
    drop(chair) {
      edit(chair, `[data-a="seatChair"][data-v="${chair}"]`)
    },
  })
  function pick(t, focus) {
    if (!topics.includes(t)) return
    topic = t
    swapped = false
    paint(focus ? `[data-a="seatTopic"][data-v="${t}"]` : null)
  }
  function open() {
    guess(d)
    $('#paper').addEventListener(
      'close',
      () => {
        if ($('#paper').open || !target()) return
        const button = $('[data-a="seatWhen"]', root) || $('[data-a="seatTopic"]', root)
        button?.focus({ preventScroll: true })
        button?.scrollIntoView({ block: 'nearest' })
      },
      { once: true, signal },
    )
  }
  function command(a, v) {
    if (!target()) return false
    switch (a) {
      case 'seatTopic':
        pick(v, true)
        break
      case 'seatChair':
        edit(v, `[data-a="seatChair"][data-v="${v}"]`)
        break
      case 'seatClear':
        edit('clear', '[data-a="seatTopic"][aria-pressed="true"]')
        break
      case 'seatSwitch':
        swapped = !swapped
        paint('[data-a="seatSwitch"]')
        break
      case 'seatWhen':
        open()
        break
      case 'seatAgain':
        guess(d)
        break
      case 'seatSleep':
        tooTired(d)
        break
      case 'seatTest':
        if (Object.hasOwn(where, v)) result(d, v)
        break
      case 'seatOther': {
        const [chair, id] = v.split(':')
        if (Object.hasOwn(where, chair) && (id === '0' || id === '1')) result(d, chair, Number(id))
        break
      }
      case 'seatKeep':
      case 'seatRemove':
        if (placeSeat(d, 'tiredSeat', a === 'seatRemove' ? 'clear' : v)) save()
        closeDialog()
        paint()
        break
      default:
        return false
    }
    return true
  }
  return { paint, command, pick, clear }
}

import { $, e, btn, ic, row, link, tool, dialog, closeDialog, notify } from './ui.js'
import { inkArt, INK_COLORS } from './ink.js'
import { knotArt } from './knot-art.js'
import { knotInk } from './knot-course.js'
import { inkName, outcome, boardMarkup, playBoard } from './knot-play.js'
import { layCord, myCords, isCord, lastLine } from './knot-table.js'
import { itemTrail } from './item-trail.js'

const straight = () => ({ left: 135, right: 135, anchor: 240, color: 1 })
const back = () => link('knotBack', '回到桌边', 'left')
const main = (cmd, label, icon = 'check', value = '') => btn(cmd, label, icon, 'primary', value)
const paperName = (p) => {
  switch (p.kind) {
    case 'line':
      return '上次的试线'
    case 'origin':
      return '出发日的纸'
    case 'copy':
      return p.island + ' · ' + (p.title ? '《' + p.title + '》' : '未题名的画')
    default:
      return p.current ? '我的原件' : '我的第 ' + p.version + ' 版'
  }
}
const facing = (p) => paperName(p) + (p.reverse ? ' · 已转半圈' : '')
const status = (pose) =>
  `左桩 ${pose.left} · 右桩 ${pose.right} · ${pose.anchor === null ? '不留锚' : '锚在 ' + pose.anchor}`

export function createKnotRoom(w, record, { tick, atSite, stamp, office, save }) {
  const here = () => atSite() && w.me.place === '码头'
  const root = $('#paper')
  let table, control, selected, pose, route, withAnchor, anchorAt, paused
  const lineOrigin = (t) => {
    if (t?.found) return `${stamp(t.found.at)} · ${t.found.island}拾的旧缆绳`
    if (t?.kind === 'received') return `${stamp(t.at)} · ${t.island}收下的绳结`
    return t ? `${stamp(t.at)} · ${t.island}做的绳结` : '随身带来的双环绳结'
  }
  function siteLink() {
    const all = myCords(w)
    if (!all.length) return ''
    return row(
      'knotStart',
      '纸上摆渡',
      lastLine(w) ? '再摆摆刚才那道线，或换一张画' : '拿双环绳结，在明信片上放只小船',
      'boat',
    )
  }
  function itemLink(item) {
    if (!isCord(item)) return ''
    return here()
      ? row('knotStart', '拿这根绳试船', '在明信片上挪动两根桩，试完收回', 'boat', item.id)
      : row('go', '去码头试船', '把绳铺在自己的明信片上', 'boat', '码头')
  }
  function crafted(item) {
    const spot = $('#first-steps')
    if (!here()) return notify('双环绳结收好了。带到码头，能在明信片上试船。')
    const rest = $('[data-a="breakPick"]', spot)
    spot.innerHTML = `<article><div class="spread"><b>打好了一对绳环</b>${tool('dismiss', '收起', 'close')}</div>
      <p>铺在明信片上，试试小船能走多远。玩完绳结还在。</p>
      <div class="inline">${link('knotStart', '拿去试船', 'boat', item.id)}
      ${rest ? link('breakPick', '去歇一会', 'sun') : ''}</div></article>`
  }

  function cleanup() {
    control?.destroy()
    control = null
  }
  function onClose() {
    if (!root.open) {
      cleanup()
      table = route = selected = null
    }
  }
  root.addEventListener('close', onClose)
  function show(title, body, footer, cls = '') {
    cleanup()
    dialog(title, body, footer, 'knot-room ' + cls)
  }
  function start(id, edition = null) {
    if (!here()) return notify('到码头再铺开绳子吧。')
    const all = myCords(w)
    if (!id && all.length > 1) {
      show(
        '用哪一根试船？',
        '<small>试完就把绳结收回来。</small>' +
          all
            .map((item, i) =>
              row(
                edition === null ? 'knotStart' : 'knotPrint',
                '双环绳结 · 第 ' + (i + 1) + ' 根',
                lineOrigin(itemTrail(item)),
                'anchor',
                edition === null ? item.id : edition + ':' + item.id,
              ),
            )
            .join(''),
        link('close', '先收着', 'left'),
      )
      return
    }
    table = layCord(record, w, id || all[0]?.id)
    if ($('#first-steps [data-a="knotStart"]')) $('#first-steps').replaceChildren()
    pose = straight()
    selected = edition === null ? table.select() : table.selectPrint(edition)
    anchorAt = pose.anchor
    board()
  }
  function pause() {
    paused = control?.stage === 'arrived'
    anchorAt = control?.anchor ?? anchorAt
  }
  function board(ran = false) {
    const last = lastLine(w)
    show(
      '纸上摆渡',
      boardMarkup(selected, facing(selected), last),
      link('close', '收绳', 'left') + `<span class="knot-actions"></span>`,
      'knot-desk',
    )
    $('#paperTitle', root).insertAdjacentHTML('afterend', link('knotHelp', '怎么玩', 'info'))
    const actions = $('.knot-actions', root)
    const changeButtons = (html) => {
      const focused = actions.contains(document.activeElement)
      actions.innerHTML = html
      if (focused) $('button.primary', actions)?.focus({ preventScroll: true })
    }
    control = playBoard(root, {
      table,
      pose,
      paper: selected,
      ran,
      rememberAnchor: anchorAt,
      onReady(result) {
        route = result
        if (!$('[data-a="knotRun"]', actions) || $('[data-a="knotSkip"]', actions))
          changeButtons(main('knotRun', '放小船', 'boat'))
        $('[data-a="knotRun"]', actions).disabled = result.tooLong
      },
      onRun() {
        changeButtons(main('knotSkip', '看结果', 'next'))
      },
      onDone(result) {
        route = result
        changeButtons(btn('knotKeep', '留试线', 'bookmark', 'subtle') + main('knotProof', '看印样', 'pen'))
      },
    })
  }
  function help() {
    pause()
    show(
      '摆一条自己的航路',
      `<div class="knot-mini">${knotArt({ ink: selected.ink, pose, route })}</div>
      <h3>先摸摸两根木桩</h3>
      <p>上下拖左桩和右桩。也能用滑杆，按上下方向键慢慢调。绳拉得太紧，往中间收一点。</p>
      <p>小船从左往右走。遇到一片连着的墨，需要一个绳环搭桥。留锚就只剩一座桥。把锚解开，两座桥都能用。</p>
      <p>拖动锚，给想停留的地方做记号。挪锚不会多出桥来。想留下这趟航路，可以连锚一起画。</p>
      <p>点纸名可以换画。转半圈只转底下的纸。船停下的线也能留下。</p>
      <small>${e(lineOrigin(table.origin))}。试完收绳，不用消耗材料。</small>`,
      back(),
    )
  }
  function sheets() {
    pause()
    show(
      '垫在哪张纸上？',
      `<p class="quiet">只换底纸，先把两根桩留在原处。</p>
      <div class="knot-list">${table.papers
        .map((paper, i) => {
          const p = i === selected.index ? selected : paper
          const note =
            p.kind === 'line'
              ? '上次留下的笔迹，不含底下的画'
              : p.kind === 'copy'
                ? `${stamp(p.at)} 取回${p.aligned ? ' · 已对齐底稿' : ''}`
                : p.kind === 'origin'
                  ? w.checkpoint.date
                  : stamp(p.at)
          return `<button type="button" data-a="knotSheet" data-v="${i}" aria-pressed="${i === selected.index}">
          ${inkArt(p.ink)}<span><b>${e(facing(p))}</b><small>${e(note)}</small></span>${ic(i === selected.index ? 'check' : 'next', 16)}</button>`
        })
        .join('')}</div>`,
      back(),
    )
  }
  function keep() {
    if (control?.stage !== 'arrived') return
    pause()
    const old = lastLine(w)
    show(
      old ? '换一条试线？' : '留一条试线？',
      `<div class="knot-mini">${knotArt({ ink: selected.ink, pose, route, x: route.stop, done: true })}</div>
      <p>${e(outcome(route))}　${e(status(pose))}</p>
      ${old ? `<div class="knot-old">${inkArt(knotInk(old.pose))}<div><small>将换下这条试线${selected.kind === 'line' ? '，桌上的底纸也会跟着换' : ''}</small><p>${e(status(old.pose))}</p></div></div>` : ''}
      <p class="note">只在这次登岛时留着。换张画可以照着摆，也可以把试线垫在下面。回到扉页或刷新后就收起，不会画到原件上。</p>`,
      back() + main('knotReplace', old ? '换掉旧线' : '留下这条', 'bookmark'),
    )
  }

  function proof(reset = true) {
    if (reset) {
      if (control?.stage !== 'arrived') return
      pause()
      withAnchor = pose.anchor != null
    }
    const next = table.proofOfLine(withAnchor)
    const scroll = reset ? 0 : $('.paper-body', root).scrollTop
    const repeated = (next.fits ? next.repeated : [])
      .map((match, i) =>
        !match
          ? ''
          : (i ? '锚' : '航路') + (match === 'same' ? '和旧笔重合，颜色会加深。' : '沿着旧笔换了颜色。'),
      )
      .filter(Boolean)
    const message = next.fits
      ? next.left === next.add.length
        ? next.left === 1
          ? '这是最后一笔。'
          : '这是最后两笔。'
        : `再添 ${next.add.length} 笔，留 ${next.left - next.add.length} 笔以后画。`
      : next.left
        ? '只剩一笔，选「只画航路」看看。'
        : next.prior
          ? '草稿把纸占满了。回纸袋撤一笔，就能腾出位置。'
          : '原件已经画满了。'
    const tip = next.fits
      ? '先放进铅笔草稿。还可以撤掉，不会公开。'
      : '回到桌边，还能接着试船或留一条临时试线。'
    const note = next.prior ? `原有 ${next.prior} 笔草稿还在。` : ''
    const ink = INK_COLORS.map(
      (color, i) => `<button data-a="knotColor" data-v="${i}" style="--paint:${color}"
      aria-label="${inkName(i)}" aria-pressed="${pose.color === i}" title="${inkName(i)}">${pose.color === i ? ic('check', 17) : ''}</button>`,
    ).join('')
    show(
      '抽走底纸，看我的画',
      `<div class="knot-transfer">
      <div class="knot-mine">
        <div class="knot-proof" role="img" aria-label="我的原件和已有草稿${next.fits ? '，预览新笔迹' : '，未添加新笔迹'}">${inkArt(next.image)}</div>
        ${next.fits ? `<div class="knot-palette" role="group" aria-label="新线的颜色">${ink}</div>` : ''}
        ${next.left && pose.anchor !== null ? btn('knotTrim', withAnchor ? '只画航路' : '把锚也画上', 'anchor', 'link') : ''}
      </div>
      <div class="knot-story">
        <div class="knot-mini">${knotArt({ ink: selected.ink, pose, route, x: route.stop, done: true })}</div>
        <small>试船时 · ${e(facing(selected))}</small>
        <p>${next.fits ? (next.turned ? '航路跟着转了半圈，和画稿对齐。' : '') : '未添新笔。'}${selected.kind === 'copy' ? '摹本不会印进来。' : ''}${e(note)}${e(message)}</p>
        ${repeated.map((m) => `<p class="knot-warn">${e(m)}</p>`).join('')}
        <small>${tip}</small>
      </div>
    </div>`,
      back() +
        (next.left
          ? btn('knotSave', '放进草稿', 'pen', 'primary', '', next.fits ? '' : 'disabled')
          : next.prior
            ? btn('knotEdit', '收绳改草稿', 'pen', 'subtle')
            : ''),
      reset ? 'knot-review knot-lift' : 'knot-review',
    )
    $('.paper-body', root).scrollTop = scroll
  }

  function command(action, value) {
    if (!action.startsWith('knot')) return false
    tick()
    if (!here()) {
      closeDialog()
      notify('到码头再摆开绳结吧。')
      return true
    }
    try {
      switch (action) {
        case 'knotStart':
          start(+value)
          break
        case 'knotPrint': {
          const [edition, id] = value.split(':').map(Number)
          start(id, edition)
          break
        }
        case 'knotBack':
          board(paused)
          break
        case 'knotHelp':
          help()
          break
        case 'knotSheets':
          sheets()
          break
        case 'knotSheet':
          if (selected.index === +value) board(paused)
          else {
            selected = table.select(+value)
            board()
          }
          break
        case 'knotTurn':
          pause()
          selected = table.select(selected.index, !selected.reverse)
          board()
          break
        case 'knotReset':
          pause()
          pose = { ...pose, left: 135, right: 135 }
          board()
          break
        case 'knotRecall': {
          const old = lastLine(w)
          if (old) {
            pose = old.pose
            anchorAt = pose.anchor ?? 240
            board()
          }
          break
        }
        case 'knotRun':
        case 'knotSkip':
          control?.run()
          break
        case 'knotKeep':
          keep()
          break
        case 'knotReplace':
          table.storeLine()
          selected = table.sheet
          board(selected.kind !== 'line')
          $('.knot-status', root).textContent =
            selected.kind === 'line' ? '换好试线了。再放一次船吧。' : '暂留好了。点纸名，换张画试试。'
          break
        case 'knotProof':
          proof()
          break
        case 'knotTrim':
          withAnchor = !withAnchor
          proof(false)
          $('[data-a="knotTrim"]', root)?.focus({ preventScroll: true })
          break
        case 'knotColor':
          pose.color = +value
          route = table.run(pose).route
          proof(false)
          $('[data-a="knotColor"][aria-pressed="true"]', root)?.focus({ preventScroll: true })
          break
        case 'knotSave':
          table.saveToSketch()
          cleanup()
          table = null
          const stored = save()
          office.editor()
          if (!stored) notify('草稿还没保存，请从菜单导出备份。')
          break
        case 'knotEdit':
          cleanup()
          table = null
          office.editor()
          break
        default:
          return false
      }
    } catch (error) {
      notify(error.message)
    }
    return true
  }

  return {
    crafted,
    siteLink,
    itemLink,
    command,
    destroy() {
      cleanup()
      root.removeEventListener('close', onClose)
    },
  }
}

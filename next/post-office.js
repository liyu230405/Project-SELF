import { $, e, btn, link, row, ic, dialog, notify } from './ui.js'
import { inkArt, mountInk, mountCompare, turnInk } from './ink.js'
import { localPrint, myAlbum } from './postcards.js'
import { fitsActions, holdPencil } from './vault.js'
import { myCords } from './knot-table.js'

const name = (item) => (item.title ? '《' + item.title + '》' : '未题名的画')
const sheet = (ink, label = '明信片') =>
  `<div class="paper-sheet" role="img" aria-label="${e(label)}">${inkArt(ink)}</div>`
const returnLink = () => link('cardDesk', '回到纸袋', 'left')
const issueLabel = (c) => (c.board ? '换上新画' : '夹到码头')
const label = (book) =>
  book.ink.length ? (book.version ? '我续过的画' : '候船室里的笔迹') : '出发日的空白明信片'

export function createPostOffice(w, record, { perform, save, stamp, atSite }) {
  const me = w.me
  const here = () => atSite() && me.place === '码头'
  const home = () => here() && me.island === me.home
  let control = null
  const cleanup = () => {
    control?.destroy()
    control = null
  }
  const paper = $('#paper')
  const onClose = () => {
    if (!paper.open) cleanup()
  }
  paper.addEventListener('close', onClose)
  function show(title, body, footer = '', style = '') {
    cleanup()
    dialog(title, body, footer, 'post-office ' + style)
  }

  function boardLink() {
    if (!here()) return ''
    const pinned = localPrint(w)
    if (!pinned)
      return row(
        'pierBoard',
        '码头的小画板',
        home() ? '把自己的画印一份，留给路过的人' : '木夹上还没有画',
        'pen',
      )
    const note = home() ? '我夹在码头的画' : pinned.held ? '这版摹本我已经带走了' : '可以带走一份摹本'
    return `<button data-a="pierBoard" class="print-link">
      ${sheet(pinned.ink)}<span><b>${e(name(pinned))}</b><small>${note}</small></span>${ic('next', 16)}</button>`
  }
  function bagLink() {
    return row(
      'cardDesk',
      '装明信片的纸袋',
      record.pencil
        ? '有一份没画完的草图'
        : me.card.prints.length
          ? '看看从别的岛带回的画'
          : '翻开出发日的原件',
      'pen',
    )
  }

  function trial(item) {
    return here() && item && myCords(w).length
      ? row('knotPrint', '用这张画试船', item.island + ' · ' + name(item), 'boat', item.edition)
      : ''
  }
  function desk(message = '', taken = false) {
    const c = myAlbum(w)
    const next = home()
      ? c.board?.version === c.version || !c.ink.length
        ? ''
        : btn('cardPublish', issueLabel(c), 'anchor', 'secondary')
      : me.island === me.home
        ? btn('go', '走到码头', 'anchor', 'secondary', '码头')
        : btn('cross', '看看海图', 'compass', 'secondary')
    const pencil = !c.left
      ? '<small>画纸已经填满了。</small>'
      : !atSite()
        ? '<small>停下来就能画画。</small>'
        : btn('cardPencil', record.pencil ? '接着画' : c.ink.length ? '添几笔' : '开始画', 'pen', 'primary')
    const hints = c.board
      ? c.board.version === c.version
        ? '码头上夹着这一版的摹本。'
        : '码头上还是上一次的画，想换时再换。'
      : '原件随身带着。想给路过的人看，可以去自己岛的码头夹一份摹本。'
    show(
      '装明信片的纸袋',
      `
      ${message ? `<p class="paper-success" role="status">${e(message)}</p>` : ''}
      ${taken ? trial(c.prints[0]) : ''}
      <div class="spread paper-meta"><b>${label(c)}</b><small>${c.version ? stamp(c.at) : e(w.checkpoint.date)}</small></div>
      ${sheet(c.ink)}
      <p class="quiet">${hints}</p>
      ${home() && c.board ? row('pierBoard', '看看夹在码头的画', name(c.board), 'anchor') : ''}
      ${c.version || c.prints.length ? row('cardCompare', '把两张画放到光下', '拖动看原画，叠起来找共同的笔迹', 'sun') : ''}
      ${
        c.prints.length
          ? `<h3>从别的岛带回来的</h3>
        ${c.prints
          .map(
            (item, i) => `<button data-a="myPrint" data-v="${i}" class="print-link">
          ${sheet(item.ink)}<span><b>${e(name(item))}</b><small>${e(item.island)} · ${stamp(item.takenAt)}</small></span>${ic('next', 16)}</button>`,
          )
          .join('')}`
          : ''
      }
    `,
      next + pencil,
    )
  }

  function printAt(i) {
    const item = myAlbum(w).prints[i]
    if (!item) return desk()
    show(
      name(item),
      `<p>${e(item.island)} · ${stamp(item.at)} 夹上</p>
      ${sheet(item.ink)}<p class="quiet">${stamp(item.takenAt)}，我带回了这一张。以后那边换了画，这里也还会留着它。</p>${trial(item)}`,
      returnLink() + btn('cardCompare', '对光', 'sun', 'primary', i),
    )
  }

  function pier() {
    if (!here()) return notify('走到码头再看看吧。')
    const c = myAlbum(w)
    const pinned = localPrint(w)
    if (!pinned) {
      show(
        '码头的小画板',
        `<div class="paper-empty">${ic('anchor', 34)}
        <h3>空空的木夹</h3>
        <p>${home() ? '我可以夹一张画，也可以让它空着。想看的人会自己来。' : '板上还没有夹画。风吹过来，两只小木夹轻轻碰了一下。'}</p></div>`,
        link('here', '看看周围', 'left') +
          (home() && c.ink.length
            ? btn('cardPublish', '夹一张画', 'pen', 'primary')
            : btn('cardDesk', '翻开纸袋', 'book', 'primary')),
      )
      return
    }
    const copy = home()
      ? '原件在我这里。收走木夹上的画，已经被人带走的摹本还会留在他们手里。'
      : pinned.held
        ? '这张画，我的纸袋里也有一份。'
        : '可以拿一份摹本。画上没有通信地址，想联络的话可以另翻码头留言册。'
    const tools = home()
      ? btn('cardWithdraw', '取下这张', 'fold', 'secondary', pinned.edition) +
        (pinned.version === c.version ? '' : btn('cardPublish', '换上新画', 'pen', 'primary'))
      : pinned.held
        ? btn(
            'cardCompare',
            '和我的对光',
            'sun',
            'primary',
            c.prints.findIndex((item) => item.version === pinned.version && item.owner === pinned.owner),
          )
        : btn('cardTake', '带走一份摹本', 'book', 'primary', pinned.edition)
    show(
      name(pinned),
      `<small>${e(pinned.island)}码头 · ${stamp(pinned.at)} 夹上</small>
      ${sheet(pinned.ink)}<p>${copy}</p>`,
      returnLink() + tools,
    )
  }

  function publish() {
    if (!home()) return notify('在自己岛的码头才能夹画。')
    const c = myAlbum(w)
    if (!c.ink.length || c.board?.version === c.version) return pier()
    show(
      '给路过的人留一张画',
      `${sheet(c.ink)}
      <label class="field"><b>题个名字，也可以不写</b><input id="print-title" maxlength="24" placeholder="未题名"></label>
      <p class="quiet">只在游戏里可见。其他自己碰巧经过，可能会带走一份。${c.board ? '上一次的摹本会被取下。' : ''}原件仍由我保管。</p>`,
      returnLink() + btn('cardIssue', issueLabel(c), 'anchor', 'primary', c.version),
    )
  }

  function keepDraft(turn, ink) {
    const status = $('#pencil-status')
    try {
      holdPencil(record, w, turn, ink)
      const saved = save()
      if (status)
        status.textContent = saved
          ? ink.length
            ? '草图已暂存，原件没变。'
            : '原件的笔迹不能擦掉。'
          : '尚未写入本机，记得导出。'
    } catch (err) {
      notify(err.message)
    }
  }

  function editor(turn = record.pencil?.turn ?? false, strokes = record.pencil?.strokes ?? []) {
    const c = myAlbum(w)
    if (!c.left || !atSite()) return desk()
    const base = turn ? turnInk(c.ink) : c.ink
    show(
      '在原件上续画',
      `<div class="spread pencil-top">
        <small id="pencil-status">${strokes.length ? '回到上一次的草图。' : '原件的笔迹不能擦掉。'}</small>
        ${btn('cardTurn', '转半圈', 'reset', 'link', Number(turn))}
      </div>
      <div id="card-draw"></div>`,
      returnLink() +
        btn('cardProof', '画好了', 'check', 'primary', Number(turn), strokes.length ? '' : 'disabled'),
    )
    control = mountInk($('#card-draw'), {
      base,
      draft: strokes,
      max: c.left,
      onChange: (ink) => {
        $('[data-a="cardProof"]', paper).disabled = !ink.length
        keepDraft(turn, ink)
      },
    })
  }

  let proof = null
  function confirmDrawing(turn) {
    const c = myAlbum(w)
    const strokes = control?.value?.() ?? []
    if (!strokes.length) return
    proof = { type: 'drawCard', version: c.version, turn, strokes }
    const image = (turn ? turnInk(c.ink) : c.ink).concat(strokes)
    const left = c.left - strokes.length
    // Committing replaces the saved sketch. Count it exactly once, just
    // as intervene does. A full diary still permits undo and export.
    if (!fitsActions({ ...record, pencil: undefined }, w.min, proof)) {
      return show(
        '先留在铅笔草稿里',
        `${sheet(image)}
        <p>行动记录放不下这次落笔，原件还没变。你可以回去改草稿，或从菜单导出备份。</p>`,
        link('cardRevise', '再改改', 'pen') + btn('cardDesk', '回到纸袋', 'left', 'primary'),
      )
    }
    show(
      '把新画收进纸袋？',
      `${sheet(image)}
      <p>这 ${strokes.length} 笔会留在原件上，收好后不能擦掉。${left ? '以后还可以再画 ' + left + ' 笔。' : '纸画满了。'}</p>
      ${c.board ? '<small>码头那一张不会跟着换。</small>' : ''}`,
      link('cardRevise', '再改改', 'pen') + btn('cardCommit', '收好原件', 'check', 'primary'),
    )
  }

  function compare(i = 0, a = null, b = null, align = true) {
    const c = myAlbum(w)
    const papers = [
      { name: '候船室那天', ink: c.first, turned: false, label: '底稿' },
      { name: '我手里的原件', ink: c.ink, turned: c.turned, label: '我的' },
      ...c.prints.map((x) => ({
        name: x.island + ' · ' + name(x) + ' · ' + stamp(x.takenAt),
        ink: x.ink,
        turned: x.turned,
        label: x.island,
      })),
    ]
    if (a == null) a = c.prints.length && c.version ? 1 : 0
    if (b == null) b = c.prints[i] ? i + 2 : 1
    if (!papers[a] || !papers[b]) return desk()
    const first = papers[a],
      second = papers[b]
    const opposite = first.turned !== second.turned
    const picker = (
      position,
      index,
    ) => `<label><small>${position === 0 ? '左边' : '右边'}</small><select data-paper="${position}">
      ${papers.map((x, k) => `<option value="${k}" ${k === index ? 'selected' : ''}>${e(x.name)}</option>`).join('')}</select></label>`
    show(
      '把画放到光下',
      `<div class="paper-pair">${picker(0, a)}${picker(1, b)}</div>
      <div id="card-light"></div>
      ${opposite ? `<div class="spread pencil-top"><small>${align ? '两张纸原本方向相反。右边转了半圈，让底稿对齐。' : '这是它们本来的方向。'}</small><button id="rotate-light" class="secondary">${align ? '看原方向' : '对齐底稿'}</button></div>` : ''}`,
      returnLink() + btn('close', '收好', 'check', 'primary'),
    )
    control = mountCompare($('#card-light'), {
      first: first.ink,
      second: opposite && align ? turnInk(second.ink) : second.ink,
      firstLabel: first.label,
      secondLabel: second.label,
    })
    for (const select of paper.querySelectorAll('[data-paper]')) {
      select.onchange = () => {
        const left = +$('[data-paper="0"]').value,
          right = +$('[data-paper="1"]').value
        if (left === right) compare(i, b, a, align)
        else compare(i, left, right, align)
      }
    }
    if (opposite) $('#rotate-light').onclick = () => compare(i, a, b, !align)
  }

  function execute(action, next) {
    const result = perform(action, true)
    if (result.ok) next(result.message)
    else notify(result.message)
  }

  function command(action, value) {
    const n = Number(value)
    switch (action) {
      case 'cardDesk':
        desk()
        break
      case 'cardPencil':
        editor()
        break
      case 'cardTurn': {
        const strokes = turnInk(control.value())
        keepDraft(!n, strokes)
        editor(!n, strokes)
        break
      }
      case 'cardProof':
        confirmDrawing(!!n)
        break
      case 'cardRevise':
        if (proof) editor(proof.turn, proof.strokes)
        break
      case 'cardCommit':
        if (proof)
          execute(proof, () => {
            proof = null
            desk()
          })
        break
      case 'myPrint':
        printAt(n)
        break
      case 'cardCompare':
        compare(n)
        break
      case 'pierBoard':
        pier()
        break
      case 'cardPublish':
        publish()
        break
      case 'cardIssue':
        execute({ type: 'issueCard', version: n, title: $('#print-title').value.trim() }, () => pier())
        break
      case 'cardWithdraw':
        execute({ type: 'pullCard', edition: n }, desk)
        break
      case 'cardTake':
        execute({ type: 'copyCard', edition: n }, (message) => desk(message, true))
        break
      default:
        return false
    }
    return true
  }
  return {
    desk,
    editor,
    pier,
    bagLink,
    boardLink,
    command,
    destroy() {
      cleanup()
      paper.removeEventListener('close', onClose)
    },
  }
}

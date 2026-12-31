import { $, e, btn, link, row, ic, dialog, notify } from './ui.js'
import { availableLeaves, foldedPages, LEAF_LIMIT } from './folds.js'
import { editFolds } from './vault.js'
import { foldArt } from './fold-art.js'
import { shelfItem } from './shelf-art.js'

const letter = (page) => page.kind === 'letter'
const title = (page) => (letter(page) ? page.name + '的来信' : page.verb)
const head = (page) => (letter(page) ? '来信' : '我的一刻')
const faceOf = (stack, id) => {
  for (const { front, back } of stack) {
    if (front?.id === id) return { page: front, other: back }
    if (back?.id === id) return { page: back, other: front }
  }
  return null
}

export function createFoldRoom(w, record, { stamp, tick, save, diary, person }) {
  const stack = () => foldedPages(w, record)
  const count = () => record.folds?.leaves.length ?? 0
  const own = (id) => faceOf(stack(), id)
  const recently = (id) => availableLeaves(w).find((p) => p.id === id)
  const where = (p) => (letter(p) ? '' : ` · ${p.island} · ${p.place}`)
  const label = (p) => `${stamp(p.at)}${where(p)}`
  const caption = (p) => {
    const { material: m, rim } = p
    if (!m && !rim) return ''
    return `<small class="fold-material">${e(rim ?? `${m.name} · ${stamp(m.at)} 在${m.island}的${m.place}找到`)}</small>`
  }
  const held = (id) => record.folds?.leaves.some((l) => l.id === id)
  let pending = null

  function indexLink() {
    const n = count()
    if (!n && !availableLeaves(w).length) return ''
    return row(
      'foldBox',
      '私人夹页',
      n ? `留了 ${n} 页 · 只有我能翻看` : '留下一幕亲历，也可以夹住来信',
      'bookmark',
    )
  }

  // In both reading windows the button points to that exact page, even
  // when several letters arrived at the same minute with the same words.
  function entryButtons(contact = -1) {
    const candidates = new Map(availableLeaves(w).map((p) => [p.id, p]))
    return (event) => {
      const page = candidates.get(event.id)
      if (!page) return ''
      return btn(
        'foldFrom',
        held(event.id) ? '翻夹页' : letter(page) ? '夹信' : '留一页',
        held(event.id) ? 'marked' : 'bookmark',
        'fold-pin',
        event.id + ',' + contact,
      )
    }
  }
  const paper = (heading, body, footer, extra = '') => dialog(heading, body, footer, 'fold-room ' + extra)
  const back = () => link('foldBox', '夹页', 'left')
  const undo = (id) => link('foldRead', '取消', 'left', id)
  const primary = (cmd, text, id, icon = 'check') => btn(cmd, text, icon, 'primary', id)
  const privateLine = '<small class="fold-private">' + ic('lock', 16) + '只留给自己，不寄出。</small>'

  function face(p, illustrated = true) {
    return `<article class="fold-sheet ${letter(p) ? 'fold-mail' : 'fold-own'}" data-face="${p.kind}">
      ${illustrated ? (p.exhibit ? shelfItem(p.exhibit) : foldArt(p.kind)) : ''}
      <div class="fold-ink">
      <small>${e(label(p))}</small>
      <h3>${e(letter(p) ? p.name + ' 写给我' : p.verb)}</h3>
      <p>${e(p.text)}</p>
      ${caption(p)}
      </div>
    </article>`
  }
  const summary = (p) =>
    `<span><b>${e(title(p))}</b><small>${e(label(p))}</small><span class="fold-excerpt">${e(p.text)}</span>${caption(p)}</span>`
  function option(p, cmd, other = null, note = '') {
    return `<button type="button" data-a="${cmd}" data-v="${p.id}" class="fold-option ${letter(p) ? 'side-mail' : 'side-own'}">
      ${ic(letter(p) ? 'mail' : 'book', 19)}<span>${note ? `<small class="fold-kept">${note}</small>` : ''}${summary(p)}
      ${other ? `<small class="fold-paired">${ic('reset', 15)}<span>${e(title(other))} · ${e(stamp(other.at))}</span></small>` : ''}
      </span>${ic('next', 16)}</button>`
  }

  function filterable(list) {
    if (list.length <= 6) return list.join('')
    return `<label class="fold-search">查找<input type="search" enterkeyhint="search" autocomplete="off" placeholder="人名、地点或字句"></label>
      <small role="status" class="fold-count"></small>${list.join('')}`
  }
  function wireSearch() {
    const input = $('.fold-search input')
    if (!input) return
    const entries = Array.from(document.querySelectorAll('.fold-room .fold-option'))
    input.addEventListener('input', () => {
      const text = input.value.trim().toLowerCase()
      let matches = 0
      for (const item of entries) {
        item.hidden = !item.textContent.toLowerCase().includes(text)
        if (!item.hidden) matches++
      }
      $('.fold-count').textContent = !text ? '' : matches ? `找到 ${matches} 张` : '没找到。换个字试试。'
    })
  }

  function box() {
    const n = count()
    const leaves = stack().map(({ front, back }) => option(front ?? back, 'foldRead', front ? back : null))
    const full = n === LEAF_LIMIT
    const actions = full
      ? ''
      : `<div class="fold-start">
      ${btn('foldBrowse', '夹一封信', 'mail', 'secondary', 'mail')}
      ${btn('foldBrowse', '留一幕', 'book', 'secondary', 'own')}</div>`
    paper(
      '私人夹页',
      `<div class="fold-note"><span>${ic('lock', 16)}只有我能翻看</span><small>${n} / ${LEAF_LIMIT} 页</small></div>
      ${actions}
      ${full ? '<small>夹页已满。仍能给两张单页配对，取下一页后再添新的。</small>' : ''}
      ${
        leaves.length
          ? filterable(leaves)
          : `<div class="fold-intro">${foldArt('blank')}
      <h3>有哪一刻想留下？</h3>
      <p>一件刚做好的东西，或是忙完后坐下来的那一会儿。单独留着也好，以后还可以在另一面夹封信。</p></div>`
      }`,
      link('diary', '我的手记', 'left'),
    )
    wireSearch()
  }
  function read(id, turn = false) {
    const pair = own(id)
    if (!pair) return box()
    const { page, other } = pair
    const flip = other
      ? primary('foldFlip', letter(page) ? '翻到我的一面' : '翻看来信', other.id, 'reset')
      : primary('foldBlank', '翻到空白面', id, 'reset')
    const manage = `<details class="fold-manage"><summary>整理夹页${ic('down', 17)}</summary>
      ${
        other
          ? row('foldPick', letter(page) ? '换一幕亲历' : '换一封信', '原来那一页会单独留下', 'reset', id) +
            row('foldPart', '分开这两页', '两页都还在夹页里', 'book', id)
          : ''
      }
      ${row('foldRemove', letter(page) ? '取下这封信' : '取下这一幕', '取下前再看一遍', 'minus', id)}
      </details>`
    paper(
      head(page),
      face(page) +
        (other
          ? `<p class="fold-tab">另一面 · ${e(title(other))}　${e(stamp(other.at))}</p>`
          : `<div class="fold-alone">${link('foldPick', letter(page) ? '在背面留一幕' : '一起夹封信', 'plus', id)}</div>`) +
        manage,
      back() + flip,
      turn ? 'fold-turned' : '',
    )
  }
  function blank(id) {
    const pair = own(id)
    if (!pair || pair.other) return read(id)
    const mail = letter(pair.page)
    paper(
      '空白的一面',
      `<article class="fold-sheet fold-plain${mail ? '' : ' fold-vacant-front'}">${foldArt('blank')}<div class="fold-ink">
    <h3>这一面还空着。</h3>
    <p>${mail ? '我可以从手记里挑一刻，留在这封信背后。' : '要是想起谁写过的一句话，就把那封信夹在这里。'}</p>
    <small>也可以始终留白。</small></div></article>${privateLine}`,
      link('foldFlip', '翻回去', 'reset', id) + primary('foldPick', mail ? '挑一幕' : '挑封信', id, 'plus'),
      'fold-turned',
    )
  }

  // Picking a side and looking at it are provisional. A different letter
  // arriving while the paper is open cannot change the one being chosen.
  function pick(mail, id = null) {
    const current = id ? own(id) : null
    if (id && !current) return box()
    if (current) mail = !letter(current.page)
    const fits = (p) => p && letter(p) === mail
    const single = current
      ? stack()
          .flatMap(({ front, back }) => (front && back ? [] : [front ?? back]))
          .filter(fits)
      : []
    const full = count() === LEAF_LIMIT
    const recent = full ? [] : availableLeaves(w).filter((p) => fits(p) && !held(p.id))
    const heading = mail ? '挑一封来信' : '挑一幕亲历'
    const empty = mail
      ? '还没有可选的来信。已经夹成一对的，可以先分开。'
      : '做点东西、坐下歇一会儿、照料窗台，或去看看岛上的陈列。'
    const options = [
      ...single.map((p) => option(p, 'foldChoose', null, '单独夹着')),
      ...recent.map((p) => option(p, 'foldChoose')),
    ]
    pending = { browse: true, id }
    paper(
      heading,
      `${current ? `<p class="fold-fixed">和「${e(title(current.page))}」放在一起</p>` : ''}
      <small>${full ? '夹页已满，只能挑单独夹着的一页。' : (mail ? '从最近收到的信里挑。' : '从最近的手记里挑。') + (current ? '也可以选单独夹着的一页。' : '')}</small>
      ${options.length ? filterable(options) : `<p class="note">${full ? '没有合适的单页。可以先分开两页，或取下一页。' : empty}</p>`}`,
      current ? undo(id) : back(),
    )
    wireSearch()
  }
  function keep(id, from = null) {
    if (held(id)) return read(id)
    if (count() === LEAF_LIMIT) return box()
    const p = recently(id)
    if (!p) return gone()
    pending = { edit: { type: 'keep', id }, from }
    const cancel =
      from !== null
        ? link('foldCancel', from < 0 ? '手记' : '来往', 'left')
        : link('foldBrowse', '重选', 'left', letter(p) ? 'mail' : 'own')
    paper('夹下这一页？', face(p) + privateLine, cancel + primary('foldConfirm', '夹进手记', id, 'bookmark'))
  }
  function match(id, choice) {
    const pair = own(id)
    if (!pair) return box()
    const { page, other } = pair
    const p = own(choice)?.page ?? recently(choice)
    if (!p || letter(page) === letter(p)) return gone()
    pending = { edit: { type: 'pair', id, prior: other?.id ?? null, choice } }
    paper(
      '把这两页夹在一起？',
      `${face(page, false)}<div class="fold-between">另一面</div>${face(p, false)}
      ${other ? `<p class="fold-replace">原来这页会单独留下</p>${face(other, false)}` : ''}
      ${privateLine}`,
      link('foldPick', '重选', 'left', id) + primary('foldConfirm', '夹在一起', id),
    )
  }
  function remove(id) {
    const pair = own(id)
    if (!pair) return box()
    const { page, other } = pair
    const old = !recently(id)
    pending = { edit: { type: 'remove', id, prior: other?.id ?? null } }
    paper(
      '取下这一页？',
      face(page) +
        `<p class="note">${
          old
            ? letter(page)
              ? '最近的手记和来往里都找不到这封信了。取下后无法重新夹起。'
              : '这一幕已不在最近的手记里。取下后没法再夹回来。物件和歇脚记录不受影响。'
            : '它还在最近的记录里。等记录翻过去，可能就夹不回来了。'
        }</p>` +
        (other ? `<p class="fold-replace">这一页还会单独留下</p>${face(other, false)}` : ''),
      undo(id) + btn('foldConfirm', '确认取下', 'minus', 'danger', id),
    )
  }
  function gone() {
    box()
    notify('这一页已经翻过去了。原来的夹页没变。')
  }
  function commit(edit) {
    try {
      editFolds(record, w, edit)
    } catch (err) {
      notify(err.message)
      return
    }
    pending = null
    const { type, id, choice, prior } = edit
    const ok = save()
    const view = type === 'remove' ? prior : type === 'pair' ? choice : id
    if (view) read(view, type === 'pair')
    else box()
    if (!ok) notify('这次整理还没保存，请从菜单导出备份。')
    else if (type === 'split') notify('两页都还在，已经分开。')
  }
  function command(a, v) {
    if (!a.startsWith('fold')) return false
    tick()
    const id = Number(v)
    switch (a) {
      case 'foldBox':
        box()
        break
      case 'foldFrom': {
        const [page, where] = v.split(',').map(Number)
        keep(page, where)
        break
      }
      case 'foldRead':
        read(id)
        break
      case 'foldFlip':
        read(id, true)
        break
      case 'foldBlank':
        blank(id)
        break
      case 'foldBrowse':
        pick(v === 'mail')
        break
      case 'foldPick':
        pick(false, id)
        break
      case 'foldChoose': {
        if (!pending?.browse) box()
        else if (pending.id) match(pending.id, id)
        else keep(id)
        break
      }
      case 'foldCancel': {
        const from = pending?.from,
          page = pending?.edit?.id
        if (from >= 0 && from != null) person(from)
        else diary()
        const target = $('.fold-pin[data-v="' + page + ',' + from + '"]')
        if (target) {
          target.focus({ preventScroll: true })
          target.scrollIntoView({ block: 'center' })
        }
        break
      }
      case 'foldRemove':
        remove(id)
        break
      case 'foldPart': {
        const pair = own(id)
        if (pair?.other) commit({ type: 'split', id, prior: pair.other.id })
        break
      }
      case 'foldConfirm':
        if (pending?.edit?.id === id) commit(pending.edit)
        else box()
        break
      default:
        return false
    }
    return true
  }
  return { command, indexLink, entryButtons }
}

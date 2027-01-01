import { $, btn, dialog, e, ic, notify, row } from './ui.js'
import { besideChest, BUNDLE } from './chest.js'
import { chestArt } from './chest-art.js'
import { cards, contents, pageOf, spaceFor } from './chest-view.js'
import { carriedArt } from './pocket-art.js'
import { recordSpace } from './vault.js'
import { isPot } from './sill.js'

const movement = (side) => (side === 'put' ? '留在家里' : '带出门')
function piece(card, chosen, review = false) {
  const { item, info, putAt } = card
  const mark = (line) => `<small>${e(line.label)} · ${e(line.place)}<time>${e(line.time)}</time></small>`
  const note = info.lines.length ? info.lines.map(mark).join('') : `<small>${e(info.label)}</small>`
  return `<button type="button" data-a="chestPick" data-v="${item.id}" class="chest-piece"
 ${review ? 'aria-label="' + e('移出清单 · ' + item.name + ' · ' + info.summary) + '"' : 'aria-pressed="' + chosen + '"'}>
 ${carriedArt(item) || ic('shell', 30)}
 <span><b>${e(item.name)}</b>${note}${putAt ? `<small class="put-date">入箱 · ${e(putAt)}</small>` : ''}</span>
 <i>${ic(review ? 'minus' : 'check', 17)}</i></button>`
}

export function createChestRoom(w, record, { atSite, stamp, audience, tick, applyNow, unsaved }) {
  const me = w.me
  const nearby = () => besideChest(me) && atSite()
  let current
  const prompt = () => Object.keys(me.chest ?? {}).length + ' 件在家 · 背包 ' + me.bag.length + '/32'
  function entrance() {
    if (!nearby()) return ''
    return `<button data-a="chest" class="list-row chest-link">${chestArt(contents(me))}<span class="row-content"><b>门后的木箱</b>
      <span class="row-fact">${prompt()}</span></span>${ic('next', 16)}</button>`
  }
  function bagLink() {
    if (nearby()) return row('chest', '整理木箱', prompt(), 'home')
    if (me.bag.length < 32) return ''
    return me.island === me.home
      ? row('go', '背包满了 · 回住处整理', '', 'home', '住处')
      : row('cross', '背包满了 · 看海图', me.home, 'boat')
  }
  const start = (side = me.bag.length ? 'put' : 'take', message = '') => {
    current = {
      side,
      turn: me.chestTurn ?? 0,
      all: cards(me, stamp, audience),
      review: false,
      chosen: { put: new Set(), take: new Set() },
      query: { put: '', take: '' },
      page: { put: 0, take: 0 },
    }
    show(message)
  }
  const action = () => ({
    type: 'sortChest',
    turn: current.turn,
    put: [...current.chosen.put],
    take: [...current.chosen.take],
  })
  const count = () => current.chosen.put.size + current.chosen.take.size
  function balance() {
    const free = 32 - me.bag.length + current.chosen.put.size - current.chosen.take.size
    return free < 0
      ? `<strong class="chest-short">背包还差 ${-free} 格 · 可同时放下几件</strong>`
      : `整理后背包 ${32 - free}/32　·　在家 ${current.all.take.length + me.bag.length - 32 + free} 件`
  }
  function summary() {
    const { put, take } = current.chosen
    const words = [
      put.size ? '放下 ' + put.size + ' 件' : '',
      take.size ? '带走 ' + take.size + ' 件' : '',
    ].filter(Boolean)
    return words.join('，')
  }
  function show(message = '') {
    current.review = false
    const { side, all } = current
    function tab(key, text) {
      return btn('chestTab', text, '', 'chest-tab', key, `aria-pressed="${key === side}"`)
    }
    const alreadyFull = recordSpace(record, w.min).full
    const warning = (alreadyFull ? '行动记录已满。' : '') + (unsaved() ? '尚未保存 · 离开前请导出备份。' : '')
    dialog(
      '门后的木箱',
      `<div class="chest-head">${chestArt(all.take)}
     <div role="status"><b>${e(message || (side === 'put' ? '想把哪件留在家里？' : '今天想带哪件出门？'))}</b>
     ${warning ? `<span class="chest-short">${warning}</span>` : ''}</div></div>
     <div class="chest-tabs">${tab('put', '背包 ' + me.bag.length + '/32') + tab('take', '在家 ' + all.take.length + ' 件')}</div>
     <div class="chest-search">
       <input id="chest-search" type="search" maxlength="80" autocomplete="off"
         placeholder="找物件、来处或第几天" aria-label="找物件、来处或第几天" value="${e(current.query[side])}">
       ${btn('chestClear', '清除', '', 'subtle')}</div>
     <div id="chest-page"></div>`,
      `<div id="chest-summary" role="status"></div>
    <div class="chest-actions">${btn('bag', '回背包', '', 'subtle') + btn('chestReview', '核对清单', '', 'primary')}</div>`,
      'chest-room',
    )
    $('#chest-search').oninput = (ev) => {
      current.query[side] = ev.currentTarget.value
      current.page[side] = 0
      fill()
    }
    fill()
    status()
  }
  function status(warning = '') {
    const n = count()
    const confirm = $('[data-a="chestReview"]')
    confirm.textContent = `核对清单 · ${n}/${BUNDLE}`
    confirm.disabled = !n
    $('#chest-summary').innerHTML = warning
      ? `<strong class="chest-short">${e(warning)}</strong>`
      : n
        ? `<span>${summary()}</span><small>${balance()}</small>`
        : summary()
  }
  function fill() {
    const { side, all, page, chosen, query } = current
    const { rows, pages, page: offset, count: n } = pageOf(all[side], query[side], page[side])
    page[side] = offset
    const nav = (step, icon, disabled) =>
      btn(
        'chestPage',
        '',
        icon,
        'round',
        step,
        `aria-label="${step === 1 ? '下一页' : '上一页'}" ${disabled ? 'disabled' : ''}`,
      )
    const indexes = Array.from(
      { length: pages },
      (_, i) => `<option value="${i}" ${i === offset ? 'selected' : ''}>第 ${i + 1} 页</option>`,
    )
    const browse =
      pages > 1
        ? `<div class="chest-pages">${nav(-1, 'left', !offset)}
       <select id="chest-jump" aria-label="跳到哪一页">${indexes.join('')}</select>
       / ${pages}${nav(1, 'next', offset + 1 === pages)}</div>`
        : ''
    const empty = all[side].length
      ? '没找到这件。'
      : side === 'put'
        ? '背包里没有可以收起来的东西。'
        : '木箱还是空的。'
    const cards = rows.map((x) => piece(x, chosen[side].has(x.item.id))).join('')
    $('#chest-page').innerHTML =
      `<div class="chest-nav"><b aria-live="polite">${movement(side)} · ${n}</b>${browse}</div>
      ${cards ? `<div class="chest-grid">${cards}</div>` : `<p class="empty">${e(empty)}</p>`}`
    if (pages > 1) $('#chest-jump').onchange = (ev) => setPage(+ev.currentTarget.value)
  }
  function setPage(number) {
    current.page[current.side] = number
    fill()
    $('#chest-jump').focus({ preventScroll: true })
    $('.chest-nav').scrollIntoView({ block: 'start' })
  }
  function review() {
    if (!count()) return show()
    current.review = true
    const a = action(),
      { ok, final, note } = spaceFor(record, w, a)
    const enough = me.bag.length - a.put.length + a.take.length <= 32
    const sections = ['put', 'take']
      .map((side) => {
        if (!a[side].length) return ''
        const rows = a[side].map((id) => current.all[side].find((x) => x.item.id === id))
        return `<section class="chest-group"><h3>${movement(side)} · ${rows.length}</h3>
        <div class="chest-grid">${rows.map((x) => piece(x, true, true)).join('')}</div></section>`
      })
      .join('')
    const confirm = final
      ? '仍然确认'
      : a.put.length && a.take.length
        ? '确认交换'
        : a.put.length
          ? '放进木箱'
          : '放进背包'
    const storesPot = me.bag.some((item) => a.put.includes(item.id) && isPot(item))
    dialog(
      '核对清单',
      sections + (storesPot ? '<p>育苗盆放进木箱后暂停生长。</p>' : ''),
      `<div class="chest-review-note" role="status">${balance()}${note ? `<small class="chest-short">${e(note)}</small>` : ''}</div>
      <div class="chest-actions">${btn('chestBack', '再挑挑', '', 'subtle') + btn('chestApply', confirm, '', 'primary', '', ok && enough ? '' : 'disabled')}</div>`,
      'chest-room chest-review',
    )
  }
  function select(id) {
    const side = current.review ? ['put', 'take'].find((k) => current.chosen[k].has(id)) : current.side
    if (!side || !current.all[side].some((x) => x.item.id === id)) return
    const group = current.chosen[side]
    if (group.has(id)) group.delete(id)
    else if (count() >= BUNDLE) return status('已经选了 ' + BUNDLE + ' 件。先划掉一件或核对这批。')
    else group.add(id)
    if (current.review) return review()
    $('#chest-page [data-v="' + id + '"].chest-piece')?.setAttribute('aria-pressed', String(group.has(id)))
    status()
  }
  function command(k, v) {
    if (!k.startsWith('chest')) return false
    tick()
    if (!nearby()) {
      notify('请先回到自己的住处。')
      return true
    }
    if (k === 'chest') start()
    else if (current && $('dialog.chest-room[open]')) {
      if (current.turn !== (me.chestTurn ?? 0)) start(undefined, '上次的清单已收好。')
      else if (k === 'chestPick') select(+v)
      else if (k === 'chestBack') show()
      else if (k === 'chestApply' && current.review) {
        const message = summary()
        const result = applyNow(action(), true)
        if (result.ok) start(current.side, message + '。')
        else notify(result.message)
      } else if (!current.review) {
        if (k === 'chestTab' && ['put', 'take'].includes(v)) {
          current.side = v
          show()
          $('[data-a="chestTab"][data-v="' + v + '"]').focus()
        }
        if (k === 'chestClear') {
          current.query[current.side] = ''
          current.page[current.side] = 0
          $('#chest-search').value = ''
          fill()
          $('#chest-search').focus()
        }
        if (k === 'chestPage') setPage(current.page[current.side] + Number(v))
        if (k === 'chestReview') review()
      }
    }
    return true
  }
  return { entrance, bagLink, command }
}

import { $, btn, dialog, e, ic, link, notify, row, tool } from './ui.js'
import { calendar } from './origin.js'
import { mailPause } from './letters.js'
import { weatherAt, who } from './world.js'
import { breakStatus, recentBreak, declined } from './afterwork.js'
import { breakArt } from './break-art.js'
import { pauseGap } from './break-frame.js'

const seat = { window: '窗边', table: '长桌边' }
const room = { window: '住处', table: '面包店' }
const title = { window: '窗前安静一会儿', table: '坐到长桌边' }
const artLabel = { window: '坐在自己家的窗前', table: '坐在面包店靠门的长桌边' }
const icon = (where) => (where === 'window' ? 'home' : 'heart')
const to = (action, label, pic, value = '') => btn(action, label, pic, 'secondary', value)

export function createBreakRoom(w, { perform, stamp, atSite, tick }) {
  const me = w.me
  const tabs = () => recentBreak(w)
  const sender = (id) => (id === -1 ? '我' : (who(w, id)?.name ?? ''))
  const back = (id) => link('person', '回到来往', 'left', id)
  const here = () => tabs().at && atSite()
  const until = (at) => stamp(at + 1440)
  let proposal = null

  // Work, a seat, an outgoing question and an answer are four separate
  // decisions. A route, preview or closed envelope is never an intervention.
  function picture(where, at, island, resting, enter = false) {
    const { minute } = calendar(w.checkpoint, at)
    const view = {
      pose: where,
      minute,
      weather: weatherAt(w, island, at),
      seed: (w.seed + w.islands.indexOf(island) * 37) >>> 0,
      look: w.checkpoint.look,
      resting,
    }
    return breakArt(view, { id: 'seat-' + where, label: artLabel[where], enter })
  }
  function siteLink() {
    const { work, at } = tabs()
    if (!work || !at || !atSite()) return ''
    return row('breakPreview', title[at], work.text + '，歇一会儿', icon(at), work.source)
  }
  function diaryLink() {
    const { work, last } = tabs()
    if (!work && !last) return ''
    return row(
      'breakDiary',
      '忙了一阵以后',
      work ? '还有一会儿留给自己' : stamp(last.at) + '　' + seat[last.where],
      'sun',
    )
  }
  function tip() {
    const { work } = tabs()
    if (!work || me.breaks?.length) return
    $('#first-steps').innerHTML =
      `<article><div class="spread"><b>接下来，想歇一会儿吗？</b>${tool('dismiss', '收起', 'close')}</div>
      <p>窗边能看见海，面包店有张长桌。手记里也能找到。</p>
      <div class="inline">${link('breakPick', '选个地方', 'sun')}</div></article>`
  }
  function choose() {
    const { work } = tabs()
    if (!work) return diary()
    const home = me.home === me.island
    const options = ['window', 'table']
      .map((where) => {
        const local = where === 'table' || home
        const same = local && me.place === room[where] && atSite()
        const island = local ? me.island : me.home
        let button
        if (same) button = to('breakPreview', '在这里看看', 'eye', work.source)
        else if (local) button = to('go', '走到' + room[where], icon(where), room[where])
        else button = to('sail', '先乘船回' + me.home, 'boat', w.islands.indexOf(me.home))
        return `<article>${picture(where, w.min, island, false)}
       <h3>${e(island)} · ${seat[where]}</h3>
       <small>${where === 'window' ? '回自己家，安静一下。' : '坐在门边，看看人来人往。'}</small>${button}</article>`
      })
      .join('')
    dialog(
      '想在哪儿歇一会儿？',
      `<p>${e(work.text)}，把接下来的一刻留给自己。</p>
       <div class="seat-options">${options}</div>
       <small>到场后再决定是否坐下。这一回可以留到${until(work.at)}，做了新东西就记新的一回。</small>`,
      link('close', '继续手头的事', 'right'),
      'break-room',
    )
  }
  function preview(id) {
    const { work, at } = tabs()
    if (!work || id !== work.source || !here()) return choose()
    dialog(
      title[at],
      `<div data-seat="${work.source}">${picture(at, w.min, me.island, false)}</div>
      <p class="seat-line">${e(work.text)}，${at === 'window' ? '这扇窗前正好空着。' : '门边的长桌还有位子。'}</p>
      <small>只写进自己的手记。想告诉谁，可以之后再决定。</small>`,
      link('breakPick', '换个地方', 'left') +
        btn('sitDown', '合上手记，坐一会儿', 'book', 'primary', work.source),
      'break-room',
    )
  }
  function settle(id) {
    if (!here()) return choose()
    const answer = perform({ type: 'sitDown', work: id }, true)
    if (!answer.ok) {
      diary()
      return notify(answer.message)
    }
    past(tabs().last.id, true)
  }
  function separation(earlier, later) {
    const count = pauseGap(earlier, later)
    return count === 0 ? '' : count === null ? '早期手记，间隔未记' : '中间略去 ' + count + ' 回'
  }
  function diary() {
    const { work, notes } = tabs()
    const kept = notes.every((x) => x.pauseNo)
      ? '这里能留十一页。头三回、第一次换座和最近七回都会留着。'
      : '这里能留十一页，最近七回都在。旧手记漏掉的页没法补回。'
    const entries = notes
      .map((x, i) => {
        const label = separation(notes[i + 1], x)
        return (
          row('breakPast', seat[x.where], stamp(x.at) + '　' + x.text, icon(x.where), x.id) +
          (label ? `<div class="pause-cut">${e(label)}</div>` : '')
        )
      })
      .join('')
    const letters = me.known.filter((id) => breakStatus(w, id)?.latest)
    dialog(
      '忙了一阵以后',
      (work ? row('breakPick', '选个地方歇一会儿', work.text, 'sun') : '') +
        (letters.length ? row('breakThreads', '那几封短笺', '只留两个人说出口的事', 'mail') : '') +
        (entries
          ? '<h3>坐过的地方</h3>' + entries
          : '<p>做好一件东西、安顿一盆苗、给原来的明信片添几笔，或在开放日做一页手记。想歇的时候，可以回自己家，也可以去面包店。</p>') +
        (notes.length === 11 ? `<small>${kept}</small>` : ''),
      link('diary', '回到手记', 'book'),
      'break-room',
    )
  }
  function past(id, enter = false) {
    const { notes, last } = tabs()
    const index = notes.findIndex((x) => x.id === id)
    if (index === -1) return diary()
    const s = notes[index]
    const previous = notes[index + 1]
    const gap = separation(previous, s)
    const compare = previous
      ? `<small>${gap ? e(gap) + '。更早的一页　' : ''}${stamp(previous.at)}　${previous.where === s.where ? '也在' : '那一回在'}${seat[previous.where]}。</small>`
      : ''
    const mail = me.known.some((i) => {
      const state = breakStatus(w, i)
      return state?.seat === s.id
    })
    const shared = me.known.find((i) =>
      breakStatus(w, i)?.history.some((q) => s.used && (q.source === s.used || q.answer?.id === s.used)),
    )
    const arrow =
      typeof shared === 'number'
        ? row('breakThread', '写给' + sender(shared) + '的短笺', '翻看两个人说过的话', 'mail', shared)
        : s.used
          ? '<small>那时也写信说起过这一刻。</small>'
          : mail
            ? row('breakRecipients', '想告诉谁', '可选 · 只寄给一个人，寄出前还能改主意', 'mail', s.id)
            : s.id === last?.id && !me.known.length
              ? '<small>这回先留给自己。以后记下别人的通信地址，也可以问问他们。</small>'
              : ''
    dialog(
      seat[s.where] + '的片刻',
      `<div class="seat-illustration">${picture(s.where, s.at, s.island, true, enter)}</div>
      <div class="seat-stamp"><small>${stamp(s.at)}　·　${e(s.island)}</small>${link('myBreakFilm', '回看这一刻', 'film', s.id)}</div>
      <p class="seat-line">${e(s.text)}</p>${compare}${arrow}`,
      link('breakDiary', '翻手记', 'book') + btn('close', mail ? '只留给自己' : '合上', 'check', 'primary'),
      'break-room',
    )
  }

  function clue(q) {
    if (q.answer) return q.answer.where ? '两个人都说过的那一回' : '这次先不聊了'
    if (q.closed)
      return {
        withdraw: '我已经取消了这次问答。',
        putAway: '我收好了这一回的问句。',
        pause: '联络暂停，这一回已经收好了。',
      }[q.closed]
    if (q.expires <= w.min) return q.from === -1 ? '那一回没有收到答复。' : '那一回我没有回信。'
    return q.from === -1 ? '我寄出了一句「你呢？」' : '对方也想听听我的这一回。'
  }
  function itemLink(id) {
    const b = breakStatus(w, id)
    if (!b) return ''
    const q = b.latest
    if (!q && !b.canAsk) return ''
    return row(
      'breakThread',
      q ? '忙了一阵以后的短笺' : '也想问一句「你呢？」',
      q ? clue(q) : '把歇息时的一句话写给对方',
      'mail',
      id,
    )
  }
  function threads() {
    const list = me.known.map((id) => [id, breakStatus(w, id)?.latest]).filter(([, q]) => q)
    list.sort(([, a], [, b]) => (b.answer?.at ?? b.opened) - (a.answer?.at ?? a.opened))
    dialog(
      '那几封短笺',
      list
        .map(([id, q]) =>
          row('breakThread', sender(id), stamp(q.answer?.at ?? q.opened) + '　' + clue(q), 'mail', id),
        )
        .join(''),
      link('breakDiary', '回手记', 'book'),
      'break-room',
    )
  }
  function recipients(id) {
    const options = me.known
      .map((i) => {
        const b = breakStatus(w, i)
        if (b.seat !== id) return ''
        const name = sender(i)
        return row('breakDraft', name, b.canAnswer ? '答复对方的问句' : '问一句「你呢？」', 'mail', i)
      })
      .join('')
    dialog(
      '把一句话写给谁',
      `<p>这一刻只写给一个人。下一步先看看信。</p>${options || '<p>这回先留在手记里。</p>'}`,
      link('breakPast', '先放一放', 'left', id),
      'break-room',
    )
  }
  function line(id, at, text) {
    return `<div class="break-line ${id === -1 ? 'mine' : ''}"><small><b>${e(sender(id))}</b>　${stamp(at)}</small><p>${e(text)}</p></div>`
  }
  function pair(id, q) {
    const answerId = q.from === id ? -1 : id
    const a = q.answer
    const ending = a ? line(answerId, a.at, a.text) : `<small class="break-end">${e(clue(q))}</small>`
    return `<article class="break-pair">${line(q.from, q.opened, q.text)}${ending}</article>`
  }
  function nextAction(id, info) {
    const q = info.latest
    if (info.pending && q.from === id) {
      const work = tabs().work
      const answer = info.canAnswer
        ? to('breakDraft', '写下我的这一回', 'pen', id)
        : work
          ? to('breakPick', '先去坐一会儿', 'sun')
          : '<small>下回亲手做完一件事，在家或面包店歇过脚，就能告诉对方。也可以自己留着。</small>'
      return `<small>${stamp(q.expires)} 前都能答复。</small>
      <div class="break-choices">${answer}${link('breakDecline', '告诉对方这次不聊', 'mail', id)}
      ${link('breakClose', '先收好，不回信', 'fold', id)}</div>`
    }
    if (info.pending)
      return `<p class="quiet">到${stamp(q.expires)} 就把这回收好。对方可以不答。</p>
      ${link('breakClose', '不用等这次回信了', 'fold', id)}`
    if (info.canAsk) return row('breakDraft', '想再问问吗', '先看看这次要写的那句话', 'pen', id)
    if (mailPause(w, id)) return '<small>已经暂停来信。往来的短笺仍在这里。</small>'
    if (q && info.nextAt > w.min) return '<small>同一个人，七天里只问这一回。还可以照常写信。</small>'
    return ''
  }
  function thread(id) {
    const state = breakStatus(w, id)
    if (!state) return diary()
    if (!state.latest && state.canAsk) return draft(id)
    const pairs = state.history.map((q) => pair(id, q))
    const head = pairs.shift() ?? ''
    const kept =
      state.history.length === 8
        ? '<small>最多留八回。头一回和第一次彼此都说起歇息的那回会留下，其他只留近几回。</small>'
        : ''
    dialog(
      '和' + sender(id) + '的短笺',
      head + nextAction(id, state) + (pairs.length ? '<h3>以前聊过</h3>' + kept + pairs.join('') : ''),
      back(id) + link('breakDiary', '我的手记', 'book'),
      'break-room',
    )
  }
  function draft(target, mode = 'note') {
    const b = breakStatus(w, target)
    if (!b) return diary()
    const { latest: q, seat } = b
    let action, note, detail, label
    if (mode === 'close' && b.pending) {
      const mine = q.from === -1
      action = { type: 'closeBreak', target, question: q.source }
      note = mine ? '不用等这次回信了' : '先收好，不回信'
      detail = mine
        ? '寄出去的话还在。取消以后，这次的问题就不再有答复了。'
        : '不会替你回信，也不会告诉对方你把它收起来了。'
      label = mine ? '取消这次问答' : '收好这一回'
    } else if (mode === 'decline' && b.pending && q.from === target) {
      action = { type: 'declineBreak', target, question: q.source }
      note = declined
      detail = '只寄这句。你歇过脚的地方留在自己的手记里。'
      label = '寄出'
    } else if (mode === 'note' && b.canAnswer) {
      action = { type: 'answerBreak', target, seat, question: q.source }
      note = b.text
      detail = '只寄这句话。这一刻就不再写给别人。'
      label = '寄出回信'
    } else if (mode === 'note' && b.canAsk) {
      action = { type: 'askBreak', target, seat }
      note = b.text
      detail = '只寄这句话。对方下回歇过后，愿意说才会写来。两天后收好这一回，七天里只问一次。'
      label = '寄出'
    } else return thread(target)
    proposal = action
    const close = action.type === 'closeBreak'
    const cancel =
      action.type === 'askBreak'
        ? link('breakPast', '还没想好', 'left', seat)
        : link('breakThread', '再想想', 'left', target)
    dialog(
      close ? '和' + sender(target) + '的短笺' : '写给' + sender(target),
      `<div class="letter-proof">${ic(close ? 'fold' : 'mail', 22)}<p>${e(note)}</p></div>
      <small>${e(detail)}</small>`,
      cancel + btn('breakSend', label, close ? 'fold' : 'mail', 'primary', target),
      'break-room',
    )
  }
  function submit(target) {
    const action = proposal
    proposal = null
    if (!action || target !== action.target) return thread(target)
    const result = perform(action, true)
    thread(target)
    if (!result.ok) notify(result.message)
  }
  const commands = {
    breakPick: choose,
    breakPreview: preview,
    sitDown: settle,
    breakDiary: diary,
    breakPast: past,
    breakThreads: threads,
    breakThread: thread,
    breakRecipients: recipients,
    breakDraft: draft,
    breakDecline: (id) => draft(id, 'decline'),
    breakClose: (id) => draft(id, 'close'),
    breakSend: submit,
  }
  function command(a, v) {
    if (!Object.hasOwn(commands, a)) return false
    tick()
    if (a !== 'breakSend') proposal = null
    if (!$('#first-steps [data-landing]')) $('#first-steps').replaceChildren()
    commands[a](Number(v))
    return true
  }
  return { command, siteLink, itemLink, diaryLink, tip, past }
}

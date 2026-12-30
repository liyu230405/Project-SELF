import { $, btn, closeDialog, dialog, e, ic, link, notify, row } from './ui.js'
import { DAY, dayOf, midnight, visibleEvents, who } from './events.js'
import { calendar } from './origin.js'
import { PLACES } from './life.js'
import { visitPause } from './letters.js'
import { currentVisit } from './reunion.js'
import { meetingPages } from './meet-frame.js'
import { watchState } from './scenes.js'
import { meetArt } from './meet-art.js'
import { dateStatus } from './returning.js'
import { cancellation, conflict, myCalendar, reference, reserved } from './schedule.js'

// Every paper control is bound to the identity of its original offer,
// promise, visit or object. A new invitation by the same writer or another
// gift of the same name cannot reuse it, even in a suspended tab.
const key = (a) => [a.status, a.target, reference(a)].join(':')
const pick = (id, list, value) =>
  `<select id="${id}">${list.map((x) => `<option ${x === value ? 'selected' : ''}>${e(x)}</option>`).join('')}</select>`

export function createAgenda(w, { tick, applyNow, atSite, stamp, changeSite, person, talk }) {
  const me = w.me
  const name = (id) => who(w, id)?.name ?? ''
  const cards = () => myCalendar(w)
  const first = (id) => cards().find((c) => c.target === id)
  const now = (id) => (atSite() ? currentVisit(w, id) : null)
  const day = (min) => calendar(w.checkpoint, min)
  const route = (card) => e(card.island) + ' · ' + e(card.place)
  const moment = (card) => stamp(card.at) + ' — ' + day(card.at + reserved).time
  const topic = (card) =>
    card.subject ? `<p class="date-subject">约纸上写的是《${e(card.subject.title)}》</p>` : ''
  function conflictLine(at, except = -1) {
    const other = conflict(w, at, except)
    if (!other) return ''
    const state =
      other.status === 'asked'
        ? '已经向' + name(other.target) + '发出邀约'
        : '已经留给了' + name(other.target)
    return moment(other) + ' ' + state + '。'
  }
  function overlapNote(card, here) {
    if (!card.overlap) return ''
    const note =
      '<small class="date-clash">旧约的时间有重叠。到了以后由你选先见谁，没见上也不算失约。</small>'
    if (!here || card.at > w.min) return note
    if (me.known.some((id) => now(id))) return note + '<small>可以先和眼前的人道别。</small>'
    return note + btn('joinVisit', '和' + name(card.target) + '见面', 'user', 'primary', key(card))
  }
  function cardView(card) {
    if (!card) return ''
    const id = key(card)
    const here = atSite() && me.place === card.place && me.island === card.island
    const clash = card.status === 'pending' ? conflictLine(card.at, card.target) : ''
    const controls =
      card.status === 'pending'
        ? `${clash ? `<small class="date-clash">${e(clash)}时间重叠，可以先不答。</small>` : ''}
          <div class="inline">${
            btn('accept', '我会去', 'check', 'primary', id, clash ? 'disabled' : '') +
            btn('decline', '这次不了', '', 'secondary', id)
          }</div>`
        : card.status === 'asked'
          ? `<small>寄出时留了半小时，答应后再动身。</small>${link('cancelPlan', '收回邀请', 'left', id)}`
          : `${here ? '<small>我已经在这里了。离开后要自己再过来。</small>' : ''}
           <div class="inline">${here ? '' : link('toDate', '自己前往', 'compass', id)}
             ${link('cancelPlan', '告诉对方去不了', 'pen', id)}</div>`
    return `<article class="appointment date-slip" data-slip="${e(id)}">
       <header>${ic('calendar', 17)}<b>${e(name(card.target))}</b><span>${dateStatus(w, card)}</span></header>
       <p>${moment(card)}<br>${route(card)}</p>${topic(card)}
       ${card.overlap ? '<div class="overlap-note">' + overlapNote(card, here) + '</div>' : ''}${controls}
    </article>`
  }

  function changed(what) {
    dialog(
      '约定有了变化',
      `<p>刚才看的那一约已经过去或有了变化。${e(what)}</p>`,
      btn('contacts', '重新查看来往', 'mail', 'secondary'),
    )
  }

  function actOnCard(action, token) {
    tick()
    const card = cards().find((a) => key(a) === token)
    if (!card)
      return changed(
        action === 'toDate'
          ? '这次没有动身。'
          : action === 'joinVisit'
            ? '没有替你选择见面的人。'
            : action.startsWith('cancel')
              ? '没有收回或取消别的约定。'
              : '这次没有寄出回复。',
      )
    const target = card.target
    if (action === 'joinVisit') {
      if (!card.overlap || !atSite()) return changed('没有替你选择见面的人。')
      const result = applyNow({ type: 'joinVisit', target, reference: reference(card) }, true)
      if (!result.ok) return changed(result.message)
      return person(target)
    }
    if (action === 'cancelPlan' && card.status !== 'pending') {
      const asked = card.status === 'asked'
      return dialog(
        asked ? '收回这次邀请' : '取消这次约定',
        `<p>${e(name(target))}　·　${moment(card)}<br>${route(card)}</p>${topic(card)}
        ${
          asked
            ? '<p>收回后不再等这次的答复。不会另寄一封信。</p>'
            : `<p>会寄出这句话</p><blockquote>${e(cancellation)}</blockquote>
             <small>取消这一回，留出的时间就空出来了。不会替你另约。</small>`
        }`,
        link('contacts', '先不改', 'left') +
          btn('cancelDate', asked ? '确认收回' : '寄出并取消', asked ? 'check' : 'mail', 'primary', token),
        'agenda-room',
      )
    }
    if (action === 'cancelDate' && card.status !== 'pending') {
      const result = applyNow({ type: 'callOff', target, reference: reference(card) }, true)
      if (!result.ok) return changed(result.message)
      person(target)
      return notify(result.message)
    }
    if (action === 'toDate' && card.status === 'agreed') {
      closeDialog()
      if (me.island !== card.island && !applyNow({ type: 'travel', island: card.island, place: '码头' }).ok)
        return
      return changeSite(card.place)
    }
    if (card.status !== 'pending' || !['accept', 'decline'].includes(action))
      return changed('没有更改这张约纸。')
    const result = applyNow({ type: action, target }, true)
    if (!result.ok) return changed(result.message)
    closeDialog()
    notify(result.message)
  }

  function chosenTime() {
    if ($('#a-time').value !== 'custom') return Number($('#a-time').value)
    const clock = $('#a-clock').value
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)) return null
    const [h, m] = clock.split(':').map(Number)
    return midnight(w, Number($('#a-day').value)) + 60 * h + m
  }

  function checkTime() {
    const box = $('#a-time')
    if (!box) return false
    $('#a-custom').hidden = box.value !== 'custom'
    const at = chosenTime()
    const issue =
      at === null
        ? '选一个时刻。'
        : at <= w.min
          ? '刚才选的时间已经过了。请重新选择。'
          : at > w.min + 7 * DAY
            ? '可以约接下来七天内的时刻。'
            : conflictLine(at)
    const node = $('#a-check')
    node.classList.toggle('date-clash', !!issue)
    node.textContent = issue || '留出 ' + moment({ at }) + '，约好后记得自己过去。'
    return !issue
  }
  function invite(id) {
    tick()
    if (!name(id)) return
    if (first(id)) return person(id)
    const chosen = w.min + 15
    const dateOptions = Array.from({ length: 8 }, (_, n) => {
      const index = dayOf(w) + n
      const d = day(n === 0 ? w.min : midnight(w, index))
      const word = n === 0 ? '今天' : n === 1 ? '明天' : '第 ' + d.day + ' 天'
      return `<option value="${index}" ${index === dayOf(w, chosen) ? 'selected' : ''}>${word} · ${d.date.slice(5)}</option>`
    }).join('')
    dialog(
      '约' + name(id) + '见面',
      `
      ${visitPause(w, id) ? '<p class="note">你已停收邀约。主动约这一次，会收到这次的同意或婉拒，不会恢复邀约。</p>' : ''}
      <div class="form">
        <label class="field"><b>去哪里</b>${pick('a-island', w.islands, me.island)}</label>
        <label class="field"><b>见面地点</b>${pick('a-place', PLACES.slice(1), me.place)}</label>
        <label class="field"><b>什么时候</b><select id="a-time">
        ${[5, 15, 30, 60, 180, 480, 720, 1440, 2880].map((n) => `<option value="${w.min + n}" ${n === 15 ? 'selected' : ''}>${stamp(w.min + n)}</option>`).join('')}
        <option value="custom">另选日期和时刻…</option></select></label>
        <div id="a-custom" hidden>
          <label class="field"><b>哪一天</b><select id="a-day">${dateOptions}</select></label>
          <label class="field"><b>几点</b><input type="time" id="a-clock" value="${day(chosen).time}" step="60"></label>
        </div>
        <small>现在是 <span id="a-now">${stamp(w.min)}</span>。寄出时保留选定的时刻。</small>
        <p id="a-check" tabindex="-1" role="status"></p>
      </div>`,
      link('person', '返回', 'left', id) + btn('offer', '发出邀请', 'calendar', 'primary', id),
      'agenda-room',
    )
    for (const el of ['a-time', 'a-day', 'a-clock']) $('#' + el).addEventListener('input', checkTime)
    $('#a-time').addEventListener('change', () => {
      if ($('#a-time').value === 'custom') $('#a-custom').scrollIntoView({ block: 'center' })
    })
    checkTime()
  }
  function offer(id) {
    tick()
    if (!$('#a-time') || !checkTime()) {
      $('#a-check')?.focus()
      return
    }
    const result = applyNow(
      {
        type: 'invite',
        target: id,
        island: $('#a-island').value,
        place: $('#a-place').value,
        at: chosenTime(),
      },
      true,
    )
    if (result.ok) closeDialog()
    notify(result.message)
  }

  function printVisit(group, live = false) {
    if (!group) return ''
    const frame =
      (live ? group.frames.at(-1) : null) ??
      group.frames.find((f) => f.kind === 'conversation' && f.actor !== -1) ??
      group.frames.find((f) => ['take', 'decline'].includes(f.meetingPose)) ??
      group.frames.find((f) => f.meetingPose === 'offer') ??
      group.frames[0]
    return meetArt(watchState(w, frame), { id: 'handbook-' + frame.id })
  }
  function currentPaper(id) {
    const visit = now(id)
    if (!visit) return ''
    const target = name(id)
    const key = [id, visit.id].join(':')
    const { offer } = visit
    const page = past().find((g) => g.id === visit.id)
    const heard = page?.frames.find((f) => f.actor === id && f.kind === 'conversation')
    const pending = offer && !offer.result
    const giftKey = pending ? key + ':' + offer.item : ''
    const full = me.bag.length >= 32
    const gift = !offer
      ? ''
      : pending
        ? `<section class="return-gift">
       <small>${e(target)}递来</small><h3>《${e(offer.name)}》</h3>
       <p>“上回收了你的礼物，这件是我做的。愿意收下吗？”</p>
       ${full ? '<small>背包已满。可以先腾出一格。</small>' : ''}
       <div class="inline">
       ${
         btn('takeReturn', '收下', 'bag', 'primary', giftKey, full ? 'disabled' : '') +
         btn('declineReturn', '道谢，不收下', '', 'secondary', giftKey)
       }
       </div>
       <small>谢绝后，对方会记住，不再主动递这件。也可以先不答，分开后东西仍归对方。</small>
      </section>`
        : `<p role="status" class="gift-receipt">${offer.result === 'taken' ? '我收下了《' + e(offer.name) + '》。' : '我道过谢，请' + e(target) + '留着《' + e(offer.name) + '》。'}</p>`
    return `<article class="appointment date-slip current-paper" data-visit="${key}">
      <header>${ic('sun', 18)}<b>见到了${e(target)}</b></header>
      <small>${route(visit)}　·　可以留到 ${day(visit.until).time}</small>
      ${printVisit(page, true)}
      ${pending ? '' : gift}
      ${topic(visit)}
      <p>${e(heard?.detail ?? target + '朝我点了点头。')}</p>${pending ? gift : ''}${talk.entrance(id)}
      <div class="inline">
        ${link('myMeetingFilm', '看这一面', 'play', visit.id)}
        ${link('goodbye', pending ? '挥手道别，留下礼物' : '挥手道别', 'right', key)}
      </div>
    </article>`
  }
  function currentLink(id) {
    const v = now(id)
    return v
      ? row(
          'seeVisit',
          '和' + name(id) + '见面',
          v.offer && !v.offer.result
            ? '对方递来了《' + v.offer.name + '》'
            : v.subject
              ? '约纸上写的是《' + v.subject.title + '》'
              : '刚打过招呼，可以留到 ' + day(v.until).time,
          'calendar',
          id + ':' + v.id,
        )
      : ''
  }
  function visitAction(action, token) {
    tick()
    const [target, visit, item] = token.split(':').map(Number)
    const live = now(target)
    if (!live || live.id !== visit) return changed('这一面已经结束了。')
    if (action === 'seeVisit') return person(target)
    const result = applyNow({ type: action, target, visit, ...(action === 'goodbye' ? {} : { item }) }, true)
    if (!result.ok) return changed(result.message)
    if (action === 'goodbye') {
      closeDialog()
      return notify(result.message)
    }
    person(target)
  }

  const past = () => meetingPages(visibleEvents(w))
  function diaryLink() {
    const latest = past()[0]
    return latest
      ? row('meetings', '见面的日子', name(latest.owner) + ' · ' + stamp(latest.at), 'calendar')
      : ''
  }
  function pages(previous) {
    tick()
    const events = visibleEvents(w)
    const lookup = new Map(events.map((e) => [e.id, e]))
    const groups = meetingPages(events)
    const focus = groups.find((g) => g.id === previous) ?? groups[0]
    const list = groups
      .map((group) => {
        const { id, owner, at, place, island, frames } = group
        const notes = []
        let card = lookup.get(frames[0].cause)
        while (
          notes.length < 3 &&
          card?.kind === 'meeting' &&
          card.verb === '商量见面' &&
          card.participants.includes(owner)
        ) {
          notes.unshift(`<section><small>${stamp(card.at)} · ${card.actor === -1 ? '我' : e(name(owner))}</small>
          <p>${e(card.detail)}</p></section>`)
          card = lookup.get(card.cause)
        }
        return `<article class="appointment date-slip" data-memory="${id}">
        <small>${stamp(at)}　·　${e(island)} · ${e(place)}</small>
        ${group === focus ? printVisit(group) : ''}
        <b>${e(name(owner))}${frames[0].kind === 'conversation' ? ' · 又遇见了' : ''}</b>
        ${frames.map((frame) => `<p>${e(frame.detail)}</p>`).join('')}
        ${notes.length ? `<details class="meeting-letters"><summary>翻看当时的约纸</summary>${notes.join('')}</details>` : ''}
        ${link('myMeetingFilm', frames.length > 1 ? '看这 ' + frames.length + ' 幕' : '看这一面', 'play', id)}
      </article>`
      })
      .join('')
    dialog(
      '见面的日子',
      '<p class="quiet">赴约和偶遇时重提的旧话，各留第一回和最近三回。</p>' + list,
      link('diary', '我的手记', 'left'),
      'agenda-room',
    )
    if (Number.isSafeInteger(previous)) {
      const button = $('[data-memory="' + previous + '"] [data-a="myMeetingFilm"]')
      if (button) {
        button.focus({ preventScroll: true })
        button.scrollIntoView({ block: 'nearest' })
      }
    }
  }

  function update() {
    if (!$('#paper').open) return
    const clock = $('#a-now')
    if (clock) {
      clock.textContent = stamp(w.min)
      checkTime()
    }
    for (const entry of document.querySelectorAll('#paper [data-a="seeVisit"]')) {
      const [id, visit] = entry.dataset.v.split(':').map(Number)
      if (now(id)?.id === visit || entry.dataset.expired) continue
      entry.dataset.expired = 'true'
      $('b', entry).textContent = '和' + name(id) + '的这一面结束了'
      $('small', entry).textContent = '查看约定变化'
    }
    for (const sheet of document.querySelectorAll('#paper [data-visit]')) {
      const [id, visit] = sheet.dataset.visit.split(':').map(Number)
      if (now(id)?.id !== visit) {
        const held = sheet.contains(document.activeElement)
        sheet.innerHTML = '<p role="status">这一面结束了。</p>' + link('meetings', '翻翻手记', 'book')
        if (held) {
          sheet.tabIndex = -1
          sheet.focus({ preventScroll: true })
        }
        delete sheet.dataset.visit
      }
    }
    for (const slip of document.querySelectorAll('#paper [data-slip]')) {
      const token = slip.dataset.slip
      const same = cards().find((c) => key(c) === token)
      if (same) {
        const span = $('header span', slip)
        const status = dateStatus(w, same)
        if (span && span.textContent !== status) span.textContent = status
        const overlap = $('.overlap-note', slip)
        if (overlap && !same.overlap) overlap.remove()
        if (
          overlap &&
          same.overlap &&
          same.at <= w.min &&
          atSite() &&
          me.island === same.island &&
          me.place === same.place &&
          !$('[data-a="joinVisit"]', overlap) &&
          !me.known.some((id) => now(id))
        ) {
          overlap.innerHTML = overlapNote(same, true)
        }
      } else if (!$('.changed-slip', slip)) {
        // Keep a settled action in its original location. Never replace a
        // focused button by a new active one for a different invitation.
        const change = document.createElement('small')
        change.className = 'changed-slip'
        change.setAttribute('role', 'status')
        change.textContent = '这一约已经有变化，点开来往可看现在的情况。'
        slip.append(change)
        for (const b of slip.querySelectorAll('button')) {
          b.dataset.changed = 'true'
          b.setAttribute('aria-label', '查看约定变化')
        }
      }
    }
  }
  function command(a, v) {
    if (['accept', 'decline', 'toDate', 'cancelPlan', 'cancelDate', 'joinVisit'].includes(a)) actOnCard(a, v)
    else if (['seeVisit', 'takeReturn', 'declineReturn', 'goodbye'].includes(a)) visitAction(a, v)
    else if (a === 'meetings') pages()
    else if (a === 'invite') invite(Number(v))
    else if (a === 'offer') offer(Number(v))
    else return false
    return true
  }
  return {
    command,
    update,
    diaryLink,
    pages,
    currentPaper,
    currentLink,
    first,
    calendar: () => me.known.map(currentLink).join('') + cards().map(cardView).join(''),
    personal: (id) => cardView(first(id)),
  }
}

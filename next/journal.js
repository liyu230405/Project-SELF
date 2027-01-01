import { flagNameIssue, clearNameIssue, myChanges } from './port-names.js'
import { sailings, editTicket, updateNames } from './tickets.js'
import { AXES, ITEMS, PROBES } from './identity.js'
import { keepsake, review } from './self-portrait.js'
import { seatBoard } from './seat-page.js'
import { dailyQuestion } from './habits.js'
import { inkArt, mountInk } from './ink.js'
import { breadNote } from './bread-note.js'
import { markNote, tryMark } from './mark-note.js'
import { INTERESTS, VALUES } from './world.js'
import { COATS, SKINS, HAIR, STYLES, hm, dateString, validDate, checkDraft } from './origin.js'
import { $, e, ic, avatar, btn, tool, link, brand, dialog, notify, closeDialog } from './ui.js'

export { review }

const steps = [0, 1, 4, 5, 6]
const chapters = ['样子', '生活', '更多选择', '换个场景', '看看我', '选岛', '候船']
const groups = [...new Set(ITEMS.map((q) => q.group))]
const num = (n) => String(n).padStart(2, '0')
const title = (name) => `<h1 class="section-name">${e(name)}</h1>`
const field = (label, id, value, extra = '', type = 'text') =>
  `<label class="field"><b>${e(label)}</b><input data-field="${e(id)}" type="${type}" value="${e(value)}" ${extra}></label>`
const selectable = (id, choices, value) =>
  `<select data-field="${e(id)}">${choices
    .map(([k, v]) => `<option value="${e(k)}" ${k === value ? 'selected' : ''}>${e(v)}</option>`)
    .join('')}</select>`
const card = (d, face = '') => `<div class="id-card">
  <div class="portrait">${avatar(d.look, face)}</div>
  <em data-name>${e(d.name || '未署名')}</em><small data-day>${e(d.date || '出发日')}</small></div>`

function picker(d, name, key, options) {
  return `<fieldset class="swatches"><legend>${name}</legend>${options
    .map(
      (color, i) =>
        `<button aria-label="${name} ${i + 1}" type="button" data-a="color" data-v="${key}:${i}" aria-pressed="${color === d.look[key]}" style="--swatch:${color}">${color === d.look[key] ? ic('check', 16) : ''}</button>`,
    )
    .join('')}</fieldset>`
}
function first(d) {
  return (
    title('那一天的我') +
    `<div class="portrait-page">
      <div>${card(d, 'smile')}<div class="center">${link('randomLook', '换个样子', 'reset')}</div></div>
      <div class="form">
        ${field('昵称', 'name', d.name, 'maxlength="16" autocomplete="off"')}
        <div class="two dates">
          ${field('出发日期', 'date', d.date, `min="1900-01-01" max="${dateString()}"`, 'date')}
          ${field('出发时间', 'startMinute', hm(d.startMinute), '', 'time')}
        </div>
        <div><b>发型</b><div class="chips">${STYLES.map((s, i) => btn('style', s, '', 'chip', i, `aria-pressed="${i === d.look.style}"`)).join('')}</div></div>
        ${picker(d, '肤色', 'skin', SKINS) + picker(d, '发色', 'hair', HAIR) + picker(d, '上衣', 'coat', COATS)}
      </div>
    </div>`
  )
}

const lifeParts = [
  ['歇脚', '.seat-study', '[data-a="seatTopic"][aria-pressed="true"]'],
  ['爱好与取舍', '.past-hobbies', '[data-a="interests"]'],
  ['晚饭', '.bread-note', '[data-a="breadHabit"]'],
  ['做记号', '.mark-note', '[data-a="markTry"]'],
  ['往事', '.past-story', '[data-a="addMemory"]'],
]
function lifeIndex() {
  return `<nav class="life-contents" aria-label="那时的生活">${lifeParts
    .map(([name], i) => btn('lifePart', name, '', '', i))
    .join('')}</nav>`
}
function past(d) {
  const chips = (k, items) =>
    `<div class="chips">${items
      .map((s) => {
        const i = d[k].indexOf(s)
        const ranked = k === 'values' && i >= 0
        return btn(
          k,
          ranked ? i + 1 + ' · ' + s : s,
          i >= 0 && !ranked ? 'check' : '',
          'chip',
          s,
          `aria-pressed="${i >= 0}"`,
        )
      })
      .join('')}</div>`
  return (
    '<section class="seat-study" aria-label="出发前的习惯"></section>' +
    `<h3 class="past-hobbies">我的爱好</h3>${chips('interests', INTERESTS)}
    <h3>我最看重什么？</h3>${chips('values', VALUES)}
    ${breadNote(d, true)}
    ${markNote(d.marking, true)}
    <div class="spread past-story"><h3>往事　<small>${d.memories.length} / 20</small></h3>${btn('addMemory', '记一件事', 'plus', 'secondary', '', d.memories.length >= 20 ? 'disabled' : '')}</div>
    <div class="memories">${d.memories
      .map(
        (m, i) => `<article class="memory">
      <div class="spread"><b>往事 ${num(i + 1)}</b>${i === 0 ? '<span class="memory-privacy">' + ic('lock', 15) + '本机明文保存</span>' : ''}${tool('dropMemory', '移去这段经历', 'trash', i)}</div>
      <div class="two">${field('发生在', 'memories.' + i + '.date', m.date, `min="1900-01-01" max="${e(d.date)}"`, 'date')}
        ${field('题名', 'memories.' + i + '.title', m.title, 'maxlength="42"')}</div>
      <label class="field"><b>当时发生了什么？</b><textarea maxlength="320" rows="3" data-field="memories.${i}.meaning">${e(m.meaning)}</textarea></label>
      <label class="field"><b>这件事改变了什么？</b>${selectable('memories.' + i + '.axis', [['', '只作为回忆，不改变偏好'], ...AXES.map((x) => [x.id, x.name + ' · ' + x.low + ' / ' + x.high])], m.axis)}</label>
      ${m.axis ? bias(m, i) : ''}
    </article>`,
      )
      .join('')}</div>`
  )
}

function bias(m, i) {
  const axis = AXES.find((x) => x.id === m.axis)
  return `<div class="bias"><span>${axis.low}</span><input type="range" aria-label="经历影响" min="-15" max="15" value="${m.shift}" data-field="memories.${i}.shift"><span>${axis.high}</span>
    <output>${m.shift > 0 ? '+' : ''}${m.shift}</output></div>`
}
function test(d, n, blind, editing = false) {
  const items = blind ? PROBES : ITEMS,
    k = blind ? 'probes' : 'answers',
    q = dailyQuestion(items[n])
  const done = Object.keys(d[k]).length
  const list = items.filter((item) => item.group === q.group)
  const group = groups.indexOf(q.group)
  const picker = `<div class="test-head spread"><b>${blind ? '我会怎么选' : e(q.group)}</b><small>已答 ${done} / ${items.length}</small></div>
    <progress value="${done}" max="${items.length}" aria-label="${blind ? '已试过的场景' : '已回答的情境'}"></progress>
    ${
      blind
        ? ''
        : `<nav class="groups">${groups
            .map((name, i) => {
              const entries = ITEMS.filter((item) => item.group === name),
                complete = entries.every((item) => d.answers[item.id] != null)
              return btn('group', name, complete ? 'check' : '', i === group ? 'current' : '', i)
            })
            .join('')}</nav>`
    }
  `
  return `${editing ? '' : picker}<article class="question" aria-live="polite" aria-atomic="true">
      <small>${blind ? '换个场景' : e(q.context)} · ${num(n + 1)} / ${num(items.length)}</small>
      <h2>${e(q.prompt)}</h2>
      <div class="answers">${q.choices
        .map((c, j) =>
          btn(
            'answer',
            c.label,
            d[k][q.id] === j ? 'check' : '',
            'answer',
            j,
            `aria-pressed="${d[k][q.id] === j}" data-number="${j + 1}" aria-keyshortcuts="${j + 1}"`,
          ),
        )
        .join('')}</div>
      ${
        editing
          ? ''
          : `<nav class="spread jump">
        ${tool('backQ', '上一题', 'prev')}
        <div class="dots">${list.map((t) => btn('jumpQ', '', '', t.id === q.id ? 'current' : d[k][t.id] != null ? 'done' : '', items.indexOf(t), `aria-label="第 ${items.indexOf(t) + 1} 题${d[k][t.id] != null ? '，已答' : ''}" ${t.id === q.id ? 'aria-current="true"' : ''}`)).join('')}</div>
        ${link('skipQ', d[k][q.id] != null ? '下一题' : '跳过', 'next')}
      </nav>`
      }
    </article>
    ${!editing && d[k][q.id] != null ? link('clearQ', '清空此题', 'reset') : ''}`
}
function branches(d, unfold) {
  return (
    title('我们各去一座岛') +
    `<div class="split-intro">
    <div><b>同行的分身</b><div class="chips">${[2, 3, 4, 5, 6, 7, 8].map((n) => btn('count', n, '', 'chip count', n, `aria-pressed="${n === d.count}"`)).join('')}</div></div>
    ${field('我住的岛', 'island', d.island, 'maxlength="12"')}</div>
    <div class="chips">${btn('auto', '随机分配不同际遇', 'wave', 'chip', '', `aria-pressed="${!d.custom}"`) + btn('custom', '我来选际遇', 'pen', 'chip', '', `aria-pressed="${d.custom}"`)}</div>
    ${sailings(d, field, unfold)}`
  )
}

function waitingRoom(d) {
  return `<article class="waiting-room">
    <h1>给每个我画张明信片</h1>
    <div id="departure-paper"></div>
  </article>`
}

export function openJournal(app, d, api) {
  d.ink ??= []
  let drawing, markTrial, editing
  let lastWarning,
    unfold = false
  let chapter = 0,
    normal = 0,
    probe = 0,
    dirty = true,
    saved = false,
    error = '',
    checking = false
  const controller = new AbortController()
  const root = document.createElement('section')
  root.className = 'journal'
  app.replaceChildren(root)
  const seats = seatBoard(
    root,
    d,
    () => {
      dirty = true
      flush()
    },
    controller.signal,
  )
  function status() {
    for (const target of root.querySelectorAll('[data-state]'))
      target.textContent = error ? '保存失败' : saved ? '草稿已存本机' : '仅本次有效'
  }
  function flush() {
    if (!dirty) return
    try {
      saved = api.save(d)
      dirty = false
      error = ''
    } catch (err) {
      error = err.message
      saved = false
      notify('草稿未保存。' + error)
    }
    status()
  }
  function view() {
    switch (chapter) {
      case 0:
        return first(d)
      case 1:
        return past(d)
      case 2:
        return test(d, normal, false, editing)
      case 3:
        return test(d, probe, true, editing)
      case 4:
        return review(d, true)
      case 5:
        return branches(d, unfold)
      case 6:
        return waitingRoom(d)
    }
  }
  function draw(stay = false) {
    seats.clear()
    if (chapter === 5 && $('.trip-names', root)?.open) unfold = true
    drawing?.destroy()
    drawing = null
    const y = stay ? $('.chapter', root)?.scrollTop : 0
    const open = stay ? expanded() : []
    const actions = ['那时的生活', '看看我', '回到手记', '回到手记', '选落脚处', '去候船室', '准备启程']
    const optional = chapter === 2 || chapter === 3
    const index = steps.indexOf(optional ? 4 : chapter)
    const back = editing
      ? link('backToMe', '取消', 'left')
      : optional
        ? ''
        : chapter === 0
          ? link('why', '关于捏人', 'info')
          : link('chapter', '上一步', 'left', steps[index - 1])
    const forward = editing
      ? link('clearQ', '清空选择', 'reset')
      : btn('forward', actions[chapter], chapter === 6 ? 'boat' : 'right', 'primary')
    root.innerHTML = `<div class="journal-box">
      <aside><header>${brand}</header>
        <h2>捏人手记</h2>
        <nav aria-label="捏人步骤">${steps
          .map(
            (i, n) =>
              `<button data-a="chapter" data-v="${i}" ${n === index ? 'aria-current="step"' : ''}>
        <span>${num(n + 1)}</span>${chapters[i]}</button>`,
          )
          .join('')}</nav>
        <div class="spacer"></div>
        <div class="save-indicator">${ic('lock', 14)}<span data-state></span></div>
      </aside>
      <div class="journal-main">
        <header class="spread">
          ${link('exitDraft', '返回扉页', 'left')}
          ${chapter === 1 ? lifeIndex() : ''}
          <small>${optional ? chapters[chapter] + '　·　可选' : `<span class="save-mobile" data-state></span><span class="step-number">${num(index + 1)} / ${num(steps.length)}</span>`}</small>
          ${tool('help', '了解玩法与隐私', 'info')}
        </header>
        <div class="chapter" tabindex="-1">${view()}</div>
        <footer class="spread">
          <div>${back}</div><div class="inline">${forward}</div>
        </footer>
      </div>
    </div>`
    if (chapter === 1) {
      seats.paint()
      $('.chapter', root).addEventListener('scroll', updatePart)
      $('.chapter', root).addEventListener('focusin', updatePart)
      updatePart()
    }
    expand(open)
    $('.chapter', root).scrollTop = y || 0
    const current = $('[aria-current="step"]', root)
    if (current) current.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    if (chapter === 6) {
      drawing = mountInk($('#departure-paper'), {
        draft: d.ink,
        onChange(strokes) {
          d.ink = strokes
          dirty = true
          flush()
        },
      })
    }
    status()
  }
  function updatePart() {
    const sheet = $('.chapter', root)
    const area = sheet.getBoundingClientRect()
    // The last three sections fit together on a desktop. When a player
    // jumps to the last one, scrollTop alone would light up the first.
    const focus = document.activeElement
    const b = focus !== sheet && sheet.contains(focus) && focus.getBoundingClientRect()
    const near =
      b && b.top >= area.top && b.bottom <= area.bottom
        ? b.top + b.height / 2
        : Math.min(area.top + 0.33 * area.height, area.bottom - 70)
    const i = lifeParts.reduce((active, [, selector], index) => {
      const elem = $(selector, root)
      return elem && elem.getBoundingClientRect().top <= near ? index : active
    }, 0)
    const index = $('.life-contents', root)
    if (!index) return
    for (const [k, b] of [...index.querySelectorAll('button')].entries()) {
      if (k === i) b.setAttribute('aria-current', 'location')
      else b.removeAttribute('aria-current')
    }
  }
  function findPart(n) {
    const part = lifeParts[n]
    if (!part || chapter !== 1) return
    const [, selector, target] = part
    const section = $(selector, root)
    if (!section) return
    const focus = $(target, root)
    if (focus && !focus.disabled) focus.focus({ preventScroll: true })
    else {
      section.tabIndex = -1
      section.focus({ preventScroll: true })
    }
    section.scrollIntoView({ block: 'start' })
    updatePart()
  }
  function expanded() {
    return [...root.querySelectorAll('.self-page details[open]')].map((t) => t.dataset.fold || 'day')
  }
  function expand(ids) {
    for (const id of ids) {
      const target = id === 'day' ? '.day-habits' : `[data-fold="${id}"]`
      $(target, root)?.setAttribute('open', '')
    }
  }
  function backToMe() {
    const prior = editing
    go(4)
    if (!prior) return
    expand(prior.expanded)
    $('.chapter', root).scrollTop = prior.top
    const focus = $(`[data-from="${prior.source}"]`, root) ?? $('.self-name h1', root)
    focus.setAttribute('tabindex', focus.tagName === 'BUTTON' ? '0' : '-1')
    focus.focus({ preventScroll: true })
    focus.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  function go(n) {
    const compared = chapter === 3 && !editing && +n === 4 && Object.keys(d.probes).length > 0
    editing = undefined
    flush()
    chapter = Number(n)
    draw()
    if (compared) {
      const feedback = $('.probe-comparison', root)
      if (feedback) {
        feedback.tabIndex = -1
        feedback.focus({ preventScroll: true })
        feedback.scrollIntoView({ block: 'start' })
        return
      }
    }
    $('.chapter', root).focus({ preventScroll: true })
  }
  function nextQuestion() {
    if (editing) return backToMe()
    const other = chapter === 3
    const list = other ? PROBES : ITEMS
    const answered = other ? d.probes : d.answers
    const at = other ? probe : normal
    const next = list.findIndex((t, i) => i > at && answered[t.id] == null)
    if (next < 0) return go(4)
    if (other) probe = next
    else normal = next
    draw()
    $('.chapter', root).focus({ preventScroll: true })
  }
  function checkDeparture() {
    try {
      checkDraft(d, true)
      if (lastWarning && $('#notice').textContent === lastWarning) $('#notice').classList.remove('show')
      lastWarning = null
    } catch (err) {
      if (!d.name.trim() || !validDate(d.date)) go(0)
      else if (d.memories.some((m) => !m.title.trim() || !validDate(m.date) || m.date > d.date)) go(1)
      else {
        unfold = true
        if (chapter === 5) draw(true)
        else go(5)
        if (flagNameIssue(d, root)) return false
      }
      lastWarning = err.message
      notify(err.message)
      return false
    }
    return true
  }
  function confirm() {
    if (!checkDeparture()) return
    const line = keepsake(d)
    api.confirm(
      '从这一天出发？',
      `<p class="departure-rule">出发后，过去不能再改。岛上与现实等速，关掉游戏也一样。</p>
      <div class="confirm-start">${card(d)}<div>
      <h3>我去${e(d.island.trim())}</h3>
      <p>${e(d.date)}　${hm(d.startMinute)}<br>连我在内，${d.count + 1} 个人去 ${d.count + 1} 座岛。</p>
    </div></div>
    ${line ? `<p class="launch-place">${e(line)}</p>` : ''}
    <div class="launch-paper">
      ${inkArt(d.ink)}
      <span>${d.ink.length ? '明信片 · ' + d.ink.length + ' 笔' : '留白的明信片'} · 每人一张</span>
    </div>
    ${
      d.custom
        ? '<ul class="launch-list">' +
          d.branches
            .slice(0, d.count)
            .map(
              (b) =>
                `<li><b>${e(b.name.trim())}</b>　${e(b.island.trim())}<small>${e(b.opportunity)}</small></li>`,
            )
            .join('') +
          '</ul>'
        : ''
    }
    ${myChanges(d)}`,
      '确认出发',
      () => api.depart(d),
    )
  }
  root.addEventListener(
    'toggle',
    (event) => {
      if (event.target.matches('.trip-names')) unfold = event.target.open
    },
    { signal: controller.signal, capture: true },
  )
  function change(event) {
    const node = event.target
    if (!node.dataset.field || event.isComposing) return
    const keys = node.dataset.field.split('.'),
      k = keys.pop()
    const obj = keys.reduce((o, key) => o[key], d)
    if (k === 'startMinute') {
      if (!node.value) {
        if (event.type === 'change') node.value = hm(obj[k])
        return
      }
      const [h, m] = node.value.split(':').map(Number)
      obj[k] = h * 60 + m
    } else if (node.type === 'range') {
      obj[k] = Number(node.value)
      const output = node.parentElement.querySelector('output')
      output.textContent = obj[k]
    } else obj[k] = node.value
    dirty = true
    if (!keys.length && k === 'name') $('[data-name]', root).textContent = node.value || '未署名'
    if (!keys.length && k === 'date') $('[data-day]', root).textContent = node.value || '出发日'
    flush()
    if (chapter === 5 && node.hasAttribute('data-trip-fault')) clearNameIssue(root)
    if (keys[0] === 'branches') updateNames(d, root)
    if (event.type === 'change' && (k === 'axis' || keys[0] === 'overrides')) {
      draw(true)
      $(`[data-field="${node.dataset.field}"]`, root)?.focus({ preventScroll: true })
    }
  }
  for (const kind of ['input', 'change', 'compositionend'])
    root.addEventListener(kind, change, { signal: controller.signal })
  function backToMark() {
    if ($('#paper').open) return
    markTrial = null
    const button = $('.mark-note', root)
    button?.focus({ preventScroll: true })
    button?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  function command(a, v, source) {
    if (a.startsWith('seat') && seats.command(a, v)) return
    switch (a) {
      case 'lifePart':
        return findPart(Number(v))
      case 'why':
        return dialog(
          '认识那一天的自己',
          '<p>挑一个日子，捏出那时的自己。几个你会从这一天出发，各自去一座岛。你能去看望他们，也能邀请他们来坐坐。赴不赴约，由他们决定。</p><h3>想捏到什么程度？</h3><p>留一两个小习惯就能上岛。想多花些时间，在「看看我」里打开「更多选择」，按自己感兴趣的事慢慢选。</p><p>可以用虚构的名字和往事。草稿保存在当前浏览器里。</p>',
        )
      case 'exitDraft':
        flush()
        if (!saved)
          return api.confirm(
            '草稿未保存',
            '<p>当前设备无法保存这份草稿，退出会丢失未保存的答案。</p>',
            '放弃并返回',
            api.leave,
            true,
          )
        return api.leave()
      case 'chapter':
        if (+v === 2)
          normal = Math.max(
            0,
            ITEMS.findIndex((q) => d.answers[q.id] == null),
          )
        if (+v === 3)
          probe = Math.max(
            0,
            PROBES.findIndex((q) => d.probes[q.id] == null),
          )
        return go(v)
      case 'forward':
        if (!chapter && (!d.name.trim() || !validDate(d.date)))
          return notify('请先填写称呼，并选择不晚于今天的出发日。')
        if (chapter === 5 && !checkDeparture()) return
        if (chapter === 6) return confirm()
        return go(chapter >= 1 && chapter <= 3 ? 4 : chapter + 1)
      case 'jumpQ':
        if (chapter === 3) probe = +v
        else normal = +v
        return draw()
      case 'group':
        normal = ITEMS.findIndex((x) => x.group === groups[+v])
        return draw()
      case 'skipQ':
        return nextQuestion()
      case 'backQ':
        if (chapter === 3 && probe) probe--
        else if (chapter === 2 && normal) normal--
        else return go(4)
        return draw()
      case 'backToMe':
        return backToMe()
      case 'reviewQ':
      case 'reviewProbe': {
        editing = { top: $('.chapter', root).scrollTop, expanded: expanded(), source: source?.dataset?.from }
        if (a === 'reviewProbe') {
          probe = +v
          chapter = 3
        } else {
          normal = +v
          chapter = 2
        }
        draw()
        $('.answer[aria-pressed=true]', root)?.focus()
        return
      }
      case 'clearQ':
        if (chapter === 3) delete d.probes[PROBES[probe].id]
        else delete d.answers[ITEMS[normal].id]
        if (editing) {
          dirty = true
          return backToMe()
        }
        break
      case 'answer': {
        const item = chapter === 3 ? PROBES[probe] : ITEMS[normal]
        if (!item?.choices[+v]) return
        // A double tap can hit a newly drawn button in the same place.
        // Separate key presses are deliberate. Held keys are filtered below.
        if (source !== 'keyboard') {
          if (checking) return
          checking = true
          setTimeout(() => (checking = false), 160)
        }
        d[chapter === 3 ? 'probes' : 'answers'][item.id] = +v
        dirty = true
        flush()
        return nextQuestion()
      }
      case 'addMemory':
        if (d.memories.length >= 20) return
        d.memories.push({ title: '', date: d.date, meaning: '', axis: '', shift: 0 })
        dirty = true
        flush()
        draw(true)
        root.querySelector('.memory:last-child input[placeholder]')?.focus()
        return
      case 'dropMemory':
        return api.confirm(
          '移去这段经历？',
          `<p>${e(d.memories[+v].title || '未命名的经历')} 将不再带入 Checkpoint。</p>`,
          '移去',
          () => {
            d.memories.splice(+v, 1)
            dirty = true
            flush()
            draw(true)
          },
          true,
        )
      case 'color': {
        const [key, i] = v.split(':')
        d.look[key] = { skin: SKINS, hair: HAIR, coat: COATS }[key][i]
        break
      }
      case 'randomLook': {
        const random = (items) => items[Math.floor(Math.random() * items.length)]
        d.look = {
          style: Math.floor(Math.random() * 6),
          hair: random(HAIR),
          skin: random(SKINS),
          coat: random(COATS),
        }
        break
      }
      case 'style':
        d.look.style = +v
        break
      case 'markTry':
        markTrial = tryMark(d.marking, (choice) => {
          if (choice === d.marking) return
          if (choice) d.marking = choice
          else delete d.marking
          dirty = true
          flush()
          $('.mark-note', root).outerHTML = markNote(choice, true)
        })
        $('#paper').addEventListener('close', backToMark, { once: true, signal: controller.signal })
        return
      case 'markPlace':
      case 'markPiece':
      case 'markApply':
      case 'markClear':
        return markTrial?.(a, v)
      case 'editPast':
        go(1)
        return findPart(1)
      case 'editSeats':
        go(1)
        seats.pick(d.answers.unwind == null && d.answers.reading != null ? 'reading' : 'unwind', true)
        return
      case 'editMemory':
        go(1)
        $(`input[data-field="memories.${v}.title"]`, root)?.focus()
        return
      case 'editHabit':
        go(1)
        $('.bread-note .chip[aria-pressed="true"]', root)?.focus()
        return
      case 'taste':
        if (v !== '0' && v !== '1') return
        if (d.answers.supper === +v) delete d.answers.supper
        else d.answers.supper = +v
        dirty = true
        flush()
        draw(true)
        $(`.tasting [data-v="${v}"]`, root)?.focus({ preventScroll: true })
        return
      case 'breadHabit':
        if (v !== 'save' && v !== 'warm') return
        if (d.bread === v) delete d.bread
        else d.bread = v
        dirty = true
        flush()
        draw(true)
        $(`.bread-note [data-v="${v}"]`, root)?.focus({ preventScroll: true })
        return
      case 'interests':
      case 'values':
        d[a] = d[a].includes(v) ? d[a].filter((t) => t !== v) : [...d[a], v]
        break
      case 'restoreAxis':
        delete d.overrides[v]
        break
      case 'tryTicket':
        return editTicket(d, Number(v), () => {
          closeDialog()
          dirty = true
          flush()
          draw(true)
          root.querySelector('[data-a="tryTicket"][data-v="' + v + '"]')?.focus({ preventScroll: true })
        })
      case 'count':
        d.count = +v
        break
      case 'custom':
        d.custom = true
        break
      case 'auto':
        d.custom = false
        break
      default:
        return
    }
    dirty = true
    flush()
    draw(true)
    if (['interests', 'values', 'style', 'color'].includes(a))
      $(`[data-a="${a}"][data-v="${v}"]`, root)?.focus({ preventScroll: true })
    if (a === 'restoreAxis') $(`[data-field="overrides.${v}"]`, root)?.focus({ preventScroll: true })
    if (chapter === 5 && ['count', 'custom', 'auto'].includes(a))
      root.querySelector('[data-a="' + a + '"][aria-pressed=true]')?.focus({ preventScroll: true })
  }
  flush()
  draw()
  return {
    command,
    flush,
    destroy() {
      drawing?.destroy()
      controller.abort()
    },
    key(event) {
      if (event.defaultPrevented || event.target.closest('.ink-widget')) return
      if (event.key === 'Escape') return command(editing ? 'backToMe' : 'exitDraft')
      if (chapter !== 2 && chapter !== 3) return
      if (event.repeat) return
      if (/^[1-5]$/.test(event.key)) command('answer', Number(event.key) - 1, 'keyboard')
      if (editing) return
      if (event.key === 'ArrowLeft') command('backQ')
      if (event.key === 'ArrowRight') command('skipQ')
    },
  }
}

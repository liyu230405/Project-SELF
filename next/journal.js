import { flagNameIssue, clearNameIssue, myChanges } from './port-names.js'
import { sailings, editTicket, updateNames } from './tickets.js'
import { AXES, ITEMS, PROBES, ASSESSMENT_NOTE } from './identity.js'
import { deriveHabits, HABITS, habitSummary } from './habits.js'
import { inkArt, mountInk } from './ink.js'
import { breadNote, usualBread } from './bread-note.js'
import { markLine, markNote, tryMark } from './mark-note.js'
import { INTERESTS, VALUES } from './world.js'
import { COATS, SKINS, HAIR, STYLES, portrait, hm, dateString, validDate, checkDraft } from './origin.js'
import { $, e, ic, avatar, btn, tool, link, brand, dialog, notify, closeDialog } from './ui.js'

const chapters = ['出发前的我', '往日与选择', '性格手记', '情境盲测', '核对自己', '分岔', '候船']
const groups = [...new Set(ITEMS.map((q) => q.group))]
const num = (n) => String(n).padStart(2, '0')
const section = (name, text) => `<header class="section-name"><h1>${e(name)}</h1><p>${e(text)}</p></header>`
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
    section(
      '那一天，你是什么样子？',
      '选一个想重新出发的日子。你可以用自己的故事，也可以从一个虚构的名字开始。',
    ) +
    `<div class="portrait-page">
      <div>${card(d, 'smile')}<div class="center">${link('randomLook', '换个样子', 'reset')}</div></div>
      <div class="form">
        ${field('那时的称呼', 'name', d.name, 'maxlength="16" placeholder="可以是一个小名" autocomplete="off"')}
        <div class="two dates">
          ${field('出发日 · Checkpoint', 'date', d.date, `min="1900-01-01" max="${dateString()}"`, 'date')}
          ${field('当地时间', 'startMinute', hm(d.startMinute), '', 'time')}
        </div>
        <small>选过去的某天，就从那天开始，每分钟与现实等长。不会自动快进到今天。</small>
        <div><b>发型</b><div class="chips">${STYLES.map((s, i) => btn('style', s, '', 'chip', i, `aria-pressed="${i === d.look.style}"`)).join('')}</div></div>
        ${picker(d, '肤色', 'skin', SKINS) + picker(d, '发色', 'hair', HAIR) + picker(d, '上衣', 'coat', COATS)}
      </div>
    </div>`
  )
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
    section(
      '想带去哪一段过去？',
      '这里只记录出发日及以前的事。经历的意义由你来解释，游戏不会从私人原文猜性格。',
    ) +
    `<h3>那时，你愿意花时间做什么？</h3>${chips('interests', INTERESTS)}
    <h3>有些事情撞在一起，你会先顾什么？</h3>
    <p class="quiet">按在意的顺序选。越靠前，做决定时分量越大。再点一次可以取消。</p>${chips('values', VALUES)}
    ${breadNote(d, true)}
    ${markNote(d.marking, true)}
    <div class="spread"><h3>经历　<small>${d.memories.length} / 20</small></h3>${btn('addMemory', '记一件事', 'plus', 'secondary', '', d.memories.length >= 20 ? 'disabled' : '')}</div>
    <div class="memories">${
      d.memories
        .map(
          (m, i) => `<article class="memory">
      <div class="spread"><b>记忆 ${num(i + 1)}</b>${tool('dropMemory', '移去这段经历', 'trash', i)}</div>
      <div class="two">${field('发生在', 'memories.' + i + '.date', m.date, `min="1900-01-01" max="${e(d.date)}"`, 'date')}
        ${field('给它起个名字', 'memories.' + i + '.title', m.title, 'maxlength="42" placeholder="例：第一次一个人旅行"')}</div>
      <label class="field"><b>当时发生了什么？它对你有什么影响？</b><textarea maxlength="320" rows="3" placeholder="只留在本机档案里" data-field="memories.${i}.meaning">${e(m.meaning)}</textarea></label>
      <label class="field"><b>我想让这件事影响…</b>${selectable('memories.' + i + '.axis', [['', '只作为回忆，不改变偏好'], ...AXES.map((x) => [x.id, x.name + ' · ' + x.low + ' / ' + x.high])], m.axis)}</label>
      ${m.axis ? bias(m, i) : ''}
    </article>`,
        )
        .join('') ||
      '<p class="note">第一次旅行、一次没有说出口的告别，或一场小小的胜利。你决定它是否影响这几位自己。</p>'
    }</div>`
  )
}

function bias(m, i) {
  const axis = AXES.find((x) => x.id === m.axis)
  return `<div class="bias"><span>${axis.low}</span><input type="range" aria-label="经历影响" min="-15" max="15" value="${m.shift}" data-field="memories.${i}.shift"><span>${axis.high}</span>
    <output>${m.shift > 0 ? '+' : ''}${m.shift}</output></div>`
}
function test(d, n, blind) {
  const items = blind ? PROBES : ITEMS,
    k = blind ? 'probes' : 'answers',
    q = items[n]
  const done = Object.keys(d[k]).length
  const list = items.filter((item) => item.group === q.group)
  const keys = q.choices.length === 2 ? '1 或 2' : '1–' + q.choices.length
  const group = groups.indexOf(q.group)
  return `<div class="test-head spread"><b>${blind ? '不看结果，先做选择' : e(q.group)}</b><small>已答 ${done} / ${items.length}</small></div>
    <progress value="${done}" max="${items.length}"></progress>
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
    <article class="question">
      <small>${blind ? '保留情境' : e(q.context)} · ${num(n + 1)} / ${num(items.length)}</small>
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
      <nav class="spread jump">
        ${tool('backQ', '上一题', 'prev')}
        <div class="dots">${list.map((t) => btn('jumpQ', '', '', t === q ? 'current' : d[k][t.id] != null ? 'done' : '', items.indexOf(t), `aria-label="第 ${items.indexOf(t) + 1} 题"`)).join('')}</div>
        ${link('skipQ', d[k][q.id] != null ? '下一题' : '跳过', 'next')}
      </nav>
    </article>
    <div class="spread info-line"><small>按 ${keys} 选择。${blind ? '盲测答案不会反向修改你的画像。' : '可以跳过，留空的题不计分。'}</small>${d[k][q.id] != null ? link('clearQ', '清空此题', 'reset') : ''}</div>`
}
function probeSummary(d, r) {
  const rows = r.probes.filter((q) => q.response != null)
  const certain = rows.filter((q) => !q.uncertain)
  const compared = certain.length
    ? `较明确的 ${certain.length} 题里有 ${certain.filter((q) => q.index === q.response).length} 题与你一致。` +
      (certain.length < rows.length ? `其余 ${rows.length - certain.length} 题把握很低。` : '')
    : '这几题暂时都没有足够把握。'
  return `<h3>留出情境　<small>作答 ${rows.length} / ${PROBES.length}</small></h3>
    ${
      rows.length
        ? `<p>按当前画像，${compared}修改画像会重新推测，先前的推测不会保留。盲测答案只供你对照。</p>`
        : `<p>盲测可以检验这个自己遇到新场景时会不会做出你熟悉的选择。</p>`
    }
    ${rows
      .map((p) => {
        const q = PROBES.find((t) => t.id === p.id)
        return `<details><summary><strong>${p.uncertain ? '猜测' : p.index === p.response ? '一致' : '不同'}</strong>　${e(q.prompt)}</summary>
        <p>你的选择　${e(q.choices[p.response].label)}</p>
        <p>当前推测　${e(q.choices[p.index].label)}</p><small>${e(p.reason)}</small></details>`
      })
      .join('')}`
}

function axisRow(d, r, x, edit) {
  const shift = r.shifts[x.id]
  return `<details data-axis="${x.id}"><summary>
    <span class="axis-data"><b>${x.name}</b><small>${x.answered}/${x.total} 题</small>
      <span class="scale">${x.low}<i style="--bias:${x.score}%"></i>${x.high}</span>
      <strong>${x.score}</strong>${ic('down', 15)}</span></summary>
    <p>${x.description}</p>
    <div class="calculation">题目估计 ${x.rawScore} · 记忆影响 ${shift > 0 ? '+' : ''}${shift} · ${x.corrected ? '手动校准优先' : '保留推算'}</div>
    <p>${x.notes.map(e).join(' ')}</p>
    <small>有效证据量 ${x.confidence}%　按作答覆盖与回答的方向差异估计，不能代表预测准确率。</small>
    ${
      edit
        ? `<label class="bias"><span>${x.low}</span><input type="range" min="0" max="100" data-field="overrides.${x.id}" aria-label="校准${x.name}" value="${x.score}"><span>${x.high}</span><output>${x.score}</output></label>
      <div class="spread"><small>拖动后以你给的数值为准，保留原答案。</small>${link('restoreAxis', '恢复估计', 'reset', x.id)}</div>`
        : ''
    }
    <div class="evidence">${x.evidence
      .map((id) => {
        const i = ITEMS.findIndex((v) => v.id === id),
          q = ITEMS[i]
        const label = q.context + ' · ' + q.choices[d.answers[id]].label
        return edit ? link('reviewQ', label, 'pen', i) : `<small>${e(label)}</small>`
      })
      .join('')}</div>
    </details>`
}
function everyday(d, report, edit) {
  const person = { traits: report.traits, habits: deriveHabits(d, report) }
  const contexts = HABITS.map((h) => habitSummary(person, h.id))
  const chosen = contexts.filter((x) => x.answered)
  if (!chosen.length) return ''
  const exceptions = chosen.filter((x) => (person.traits[x.axis] - 50) * (x.base - 50) <= 0 && !x.uncertain)
  const sample = exceptions[0] ?? chosen.find((x) => !x.uncertain) ?? chosen[0]
  // The first note for an answered situation quotes the exact choice.
  // A neutral reply must stay neutral even after moving a slider.
  const outlook = (x) =>
    x.uncertain
      ? '模拟里，两种做法都有可能。'
      : '模拟里' +
        (Math.abs(x.base - 50) < 15 ? '稍偏向' : '更偏向') +
        '「' +
        (x.base < 50 ? x.low : x.high) +
        '」。'
  return `<details class="day-habits">
    <summary>回答里的日常习惯　·　${chosen.length} 个场景
      <small>${e(sample.notes[0])}</small></summary>
    <p class="quiet">具体选择比整体倾向更有分量。出发以后，同一件事做起来顺不顺，也可能改变各自的习惯。</p>
    ${chosen
      .map(
        (x) => `<article>
      <b>${e(x.notes[0])}</b>
      <small>${e(x.name)}，${e(outlook(x))}</small>
      ${x.notes
        .slice(1)
        .map((note) => `<small>${e(note)}</small>`)
        .join('')}
      ${
        edit
          ? link(
              'reviewQ',
              '回到这道题',
              'pen',
              ITEMS.findIndex((q) => q.id === x.id),
            )
          : ''
      }
    </article>`,
      )
      .join('')}
  </details>`
}
export function review(d, edit = false) {
  const r = portrait(d)
  return (
    section(
      edit ? '这个人，像你吗？' : '出发那天的你',
      edit
        ? '展开每一项，核对证据。你可以改答，也能直接调整。封存之后，每位自己会从这里独立成长。'
        : '这一页保留最初的共同起点。',
    ) +
    `<div class="type-strip">
    <div class="mini portrait">${avatar(d.look)}</div>
    <div><strong>${r.type}</strong><small>情境 ${r.answered} / ${r.total} · 经历 ${d.memories.length} · 需核对 ${r.conflicts.length}</small></div>
    <p>${e(ASSESSMENT_NOTE)}</p>
  </div>
  ${everyday(d, r, edit)}
  ${breadNote(d)}
  ${edit && d.bread ? link('editHabit', '改一改晚饭的习惯', 'pen') : ''}
  ${markNote(d.marking, edit)}
  ${
    r.conflicts.length
      ? `<details><summary>有 ${r.conflicts.length} 处因情境而异　·　查看对照</summary>
    ${r.conflicts
      .map(
        (c) =>
          `<p>${e(c.message)}</p>${
            edit
              ? c.ids
                  .map((id) =>
                    link(
                      'reviewQ',
                      '第 ' + (ITEMS.findIndex((t) => t.id === id) + 1) + ' 题',
                      'pen',
                      ITEMS.findIndex((t) => t.id === id),
                    ),
                  )
                  .join('')
              : ''
          }`,
      )
      .join('')}</details>`
      : ''
  }
  ${r.axes.map((x) => axisRow(d, r, x, edit)).join('')}
  ${probeSummary(d, r)}
  <h3>在意的事</h3><p>${e(d.values.join('、') || '尚未填写')}　·　${e(d.interests.join('、') || '还没有选定兴趣')}</p>
  ${d.memories.map((m) => `<details><summary>${e(m.date)}　${e(m.title)}</summary><p>${e(m.meaning || '只保留标题')}</p></details>`).join('')}`
  )
}
function branches(d, unfold) {
  return (
    section(
      '从同一天，分头靠岸',
      d.custom
        ? '点开一张船票，换一种际遇。两座岛都可以有旧烤炉，谁会用它，由他们自己决定。'
        : '我们记得同一段过去，带着各自的行李登上不同的岛。到了那边，会先做什么呢？',
    ) +
    `<div class="split-intro">
    <div><b>除了我，还有几位自己？</b><div class="chips">${[2, 3, 4, 5, 6, 7, 8].map((n) => btn('count', n, '', 'chip count', n, `aria-pressed="${n === d.count}"`)).join('')}</div></div>
    ${field('我的起点岛', 'island', d.island, 'maxlength="12"')}</div>
    <div class="chips">${btn('auto', '让世界安排', 'wave', 'chip', '', `aria-pressed="${!d.custom}"`) + btn('custom', '我来选际遇', 'pen', 'chip', '', `aria-pressed="${d.custom}"`)}</div>
    ${sailings(d, field, unfold)}
    <p class="quiet">${ic('lock', 16)} 本机明文保存。到候船室，给出发日的自己留一张明信片。封存后每个人分别记住自己的经历。</p>`
  )
}

function waitingRoom(d) {
  return `<article class="waiting-room">
    <small>${ic('boat', 20)}${e(d.date)}　/　${hm(d.startMinute)}　·　候船室</small>
    <h1>船还没开。</h1>
    <p>窗台上有一盒铅笔，一张空白明信片。<br>我想，先在纸上画一道线。</p>
    <div id="departure-paper"></div>
    <p class="quiet">每位自己都会带着这张底稿登船。以后有人会接着画，有人会夹在码头给路过的人看。也可以空着出发。</p>
  </article>`
}

export function openJournal(app, d, api) {
  d.ink ??= []
  let drawing, markTrial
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
  function status() {
    const target = $('[data-state]', root)
    if (target) target.textContent = error ? '保存失败' : saved ? '本机草稿' : '仅本次有效'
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
        return test(d, normal, false)
      case 3:
        return test(d, probe, true)
      case 4:
        return review(d, true)
      case 5:
        return branches(d, unfold)
      case 6:
        return waitingRoom(d)
    }
  }
  function draw(stay = false) {
    if (chapter === 5 && $('.trip-names', root)?.open) unfold = true
    drawing?.destroy()
    drawing = null
    const y = stay ? $('.chapter', root)?.scrollTop : 0
    const open = stay ? [...root.querySelectorAll('[data-axis][open]')].map((t) => t.dataset.axis) : []
    const actions = ['写下经历', '开始答题', '进入盲测', '核对画像', '设定分岔', '去候船室', '封存并启程']
    root.innerHTML = `<div class="journal-box">
      <aside><header>${brand}</header>
        <h2>捏人手记</h2>
        <nav>${chapters
          .map(
            (
              name,
              i,
            ) => `<button data-a="chapter" data-v="${i}" ${i === chapter ? 'aria-current="step"' : ''}>
        <span>${num(i + 1)}</span>${name}</button>`,
          )
          .join('')}</nav>
        <div class="spacer"></div>
        <div class="save-indicator">${ic('lock', 14)}<span data-state></span></div>
      </aside>
      <div class="journal-main">
        <header class="spread">
          ${link('exitDraft', '返回扉页', 'left')}
          <small>CHECKPOINT　 /　${num(chapter + 1)} — ${num(chapters.length)}</small>
          ${tool('help', '了解玩法与隐私', 'info')}
        </header>
        <div class="chapter" tabindex="-1">${view()}</div>
        <footer class="spread">
          ${chapter === 0 ? link('why', '关于捏人', 'info') : link('chapter', '上一步', 'left', chapter - 1)}
          <div class="inline">
          ${chapter === 2 ? link('chapter', '直接核对', '', 4) : ''}
          ${btn('forward', actions[chapter], chapter === 6 ? 'boat' : 'right', 'primary')}
          </div>
        </footer>
      </div>
    </div>`
    for (const id of open) $('[data-axis="' + id + '"]', root)?.setAttribute('open', '')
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
  function go(n) {
    flush()
    chapter = Number(n)
    draw()
  }
  function nextQuestion() {
    if (chapter === 3) {
      if (probe === PROBES.length - 1) return go(4)
      probe++
    } else {
      if (normal === ITEMS.length - 1) return go(3)
      normal++
    }
    draw()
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
    const report = portrait(d)
    const unfilled = report.axes.filter((x) => !x.answered && !x.corrected && !report.shifts[x.id]).length
    api.confirm(
      '把这一刻留作共同起点',
      `<div class="confirm-start">${card(d)}<div>
      <h3>${e(d.name)} · ${e(report.type)}</h3>
      <p>${e(d.date)} ${hm(d.startMinute)}<br>${report.answered} 道回答 · ${d.memories.length} 段经历<br>${d.count} 位自己与我同时出发</p>
    </div></div>
    <p class="launch-place">我将在 ${e(d.island.trim())} 靠岸。</p>
    ${d.bread ? `<small>餐包剩下一角时，我以前会${usualBread(d)}。</small>` : ''}
    ${d.marking ? `<small>${markLine(d.marking)}</small>` : ''}
    <div class="launch-paper">
      ${inkArt(d.ink)}
      <span>${d.ink.length ? '出发前的 ' + d.ink.length + ' 笔' : '留白的明信片'}
        <small>每个人都带走一张，以后可以独自续画，也可将摹本留在游戏里的码头。</small>
      </span>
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
        : '<p>每座岛上的际遇由世界安排，靠岸后再去发现。</p>'
    }
    ${myChanges(d)}
    ${unfilled ? `<p class="warning">还有 ${unfilled} 项偏好没有依据，将以中间值出发。希望更接近自己，可以返回继续作答。</p>` : ''}
    <p>此后每个人独自做决定。不能改写这份起点，也不能用你的新经历替他们更新过去。关闭游戏后，生活仍按真实时间推进。</p>`,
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
    if (event.type === 'change' && (k === 'axis' || keys[0] === 'overrides')) draw(true)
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
    switch (a) {
      case 'why':
        return dialog(
          '认识那一天的自己',
          '<p>先捏一个人，再看看他的几种人生。给一个喜欢的称呼，选定出发日期，记录当时的经历、兴趣和选择。画面与生活都会从那里开始。</p><h3>不必一次做完</h3><p>侧边目录可以自由来回。八道日常小题能勾勒一个轮廓，完整的 56 道能让不同情境彼此印证。盲测不参与评分。资料只存本机，离开前请确认草稿已保存。</p>',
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
        return go(v)
      case 'forward':
        if (!chapter && (!d.name.trim() || !validDate(d.date)))
          return notify('请先填写称呼，并选择不晚于今天的出发日。')
        if (chapter === 5 && !checkDeparture()) return
        if (chapter === 6) return confirm()
        return go(chapter + 1)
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
        else return go(chapter - 1)
        return draw()
      case 'reviewQ':
        normal = +v
        return go(2)
      case 'clearQ':
        if (chapter === 3) delete d.probes[PROBES[probe].id]
        else delete d.answers[ITEMS[normal].id]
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
      case 'editHabit':
        go(1)
        $('.bread-note .chip[aria-pressed="true"]', root)?.focus()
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
      if (event.key === 'Escape') return command('exitDraft')
      if (chapter !== 2 && chapter !== 3) return
      if (event.repeat) return
      if (/^[1-5]$/.test(event.key)) command('answer', Number(event.key) - 1, 'keyboard')
      if (event.key === 'ArrowLeft') command('backQ')
      if (event.key === 'ArrowRight') command('skipQ')
    },
  }
}

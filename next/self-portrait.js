import { ITEMS, PROBES, probeBasis } from './identity.js'
import { deriveHabits, HABITS, habitSummary } from './habits.js'
import { breadNote, usualBread } from './bread-note.js'
import { markLine, markNote } from './mark-note.js'
import { portrait, hm, pastMemories } from './origin.js'
import { e, ic, avatar, link, btn, row } from './ui.js'

const questions = new Map(ITEMS.map((q, index) => [q.id, { ...q, index }]))
const hasAnswer = (d, q) => q.choices[d.answers[q.id]] != null
const hasBasis = (r, x) => x.answered || x.corrected || r.shifts[x.id] !== 0
// Use only words the player chose. The departure slip stays meaningful even
// when the only thing known about a person is what they do with a bread roll.
export function keepsake(d) {
  if (d.bread) return '餐包剩下一角，我会' + usualBread(d) + '。'
  if (d.marking) return markLine(d.marking)
  if (d.interests.length) return '那时我喜欢' + d.interests[0] + '。'
  if (d.values.length) return '我最看重' + d.values[0] + '。'
  const q = ITEMS.find((t) => hasAnswer(d, t))
  if (q) return '「' + q.context + '」里，我选了「' + q.choices[d.answers[q.id]].label + '」。'
  return ''
}

function answerRow(d, id, edit, label) {
  const q = questions.get(id)
  const text = q.choices[d.answers[id]].label
  return `<div class="said"><span><small>${e(q.context)}</small>${e(text)}</span>${
    edit
      ? btn(
          'reviewQ',
          '改选',
          'pen',
          'link',
          q.index,
          `aria-label="改选${e(q.context)}" data-from="${label}-${id}"`,
        )
      : ''
  }</div>`
}

// Put two actual choices side by side. A difference does not require a
// correction. Prefer a pair with separate, playable consequences when present.
export function pairedChoices(d, report) {
  const edges = new Set(HABITS.map((h) => h.id))
  const pairs = []
  for (const axis of report.axes) {
    const chosen = axis.evidence.map((id) => questions.get(id))
    const weight = (q) => q.choices[d.answers[q.id]].value
    const best = (sign) =>
      chosen
        .filter((q) => weight(q) * sign > 0)
        .sort(
          (a, b) =>
            Number(edges.has(b.id)) - Number(edges.has(a.id)) || Math.abs(weight(b)) - Math.abs(weight(a)),
        )[0]
    const left = best(-1),
      right = best(1)
    if (left && right) {
      const ids = [left, right].sort((a, b) => a.index - b.index).map((q) => q.id)
      pairs.push({ axis: axis.id, ids, local: ids.filter((id) => edges.has(id)).length })
    }
  }
  return pairs.sort((a, b) => b.local - a.local)
}

function parallels(d, r, edit) {
  const pairs = pairedChoices(d, r)
  if (!pairs.length) {
    // A single answer outside the nine island habits must be visible too.
    const other = ITEMS.find(
      (q) => hasAnswer(d, q) && q.id !== 'supper' && !HABITS.some((h) => h.id === q.id),
    )
    if (!other) return ''
    return `<section class="contrast">${answerRow(d, other.id, edit, 'sample')}</section>`
  }
  function pair({ axis, ids }) {
    return `<div class="in-context" data-pair="${axis}">${ids.map((id) => answerRow(d, id, edit, 'pair')).join('')}</div>`
  }
  return `<section class="contrast"><h2>不同的场合，我会这样选</h2>${pair(pairs[0])}
    ${pairs.length > 1 ? `<details data-fold="pairs"><summary>再看 ${pairs.length - 1} 组选择${ic('down', 16)}</summary>${pairs.slice(1).map(pair).join('')}</details>` : ''}</section>`
}

function everyday(d, report, edit) {
  const person = { traits: report.traits, habits: deriveHabits(d, report) }
  const chosen = HABITS.map((h) => habitSummary(person, h.id)).filter((x) => x.answered)
  if (!chosen.length) return ''
  const highlight =
    chosen.find((x) => (person.traits[x.axis] - 50) * (x.base - 50) <= 0 && !x.uncertain) ?? chosen[0]
  // The literal answer comes first, including a midpoint. The lean below
  // it also reflects other answers, edits and explicitly attributed memories.
  const outlook = (x) =>
    x.uncertain
      ? '两种做法都有可能。'
      : (Math.abs(x.base - 50) < 15 ? '稍偏向' : '更偏向') + '「' + (x.base < 50 ? x.low : x.high) + '」。'
  return `<details class="day-habits">
    <summary>带到岛上的习惯　·　${chosen.length} 个场景${ic('down', 16)}
      <small>${e(highlight.notes[0])}</small></summary>
    ${chosen
      .map((x) => {
        const q = questions.get(x.id)
        return `<article>
        <b>${e(x.notes[0])}</b>
        <small>${e(x.name)}，${e(outlook(x))}</small>
        ${edit ? btn('reviewQ', '改选', 'pen', 'link', q.index, `aria-label="改选${e(q.context)}" data-from="habit-${q.id}"`) : ''}
      </article>`
      })
      .join('')}
  </details>`
}

function probeFeedback(d, r, edit) {
  const rows = r.probes.filter((q) => q.response != null)
  if (!rows.length) return ''
  return `<section class="probe-comparison"><h2>换个场景试试</h2>
    <p class="quiet">对照一下自己的选择。这几件事只留在手记里。</p>
    ${rows
      .map((p) => {
        const i = PROBES.findIndex((q) => q.id === p.id),
          q = PROBES[i]
        const axes = probeBasis(q.id).map((id) => r.axes.find((x) => x.id === id))
        const enough = axes.every((x) => hasBasis(r, x))
        const known = enough && !p.uncertain
        const guess = !enough ? '还猜不出' : p.uncertain ? '两种都有可能' : q.choices[p.index].label
        return `<article data-compare="${p.id}">
        <b>${e(q.prompt)}</b>
        <div class="in-context"><div><small>我的选择</small>${e(q.choices[p.response].label)}</div>
          <div><small>按平时的习惯猜</small>${known && p.index === p.response ? '也会选这一项' : e(guess)}</div></div>
        ${edit ? btn('reviewProbe', '重新选', 'pen', 'link', i, `aria-label="重新选第 ${i + 1} 个场景" data-from="probe-${p.id}"`) : ''}
        ${known ? `<details data-fold="${p.id}"><summary>为什么这样猜${ic('down', 16)}</summary><small>${e(p.reason)}改过偏好后，这里的猜想会跟着变。</small></details>` : ''}
      </article>`
      })
      .join('')}
    </section>`
}

function axisRow(d, r, x, edit) {
  const shift = r.shifts[x.id]
  const basis = hasBasis(r, x)
  const memories = pastMemories(d).filter((m) => m.axis === x.id && m.shift)
  const values = [
    x.answered ? '按选择估算 ' + x.rawScore : '从中间的 50 开始',
    memories.length ? '经历合计 ' + (shift > 0 ? '+' : '') + shift : '',
    x.corrected ? '采用手调的 ' + x.score : '',
  ].filter(Boolean)
  return `<details data-axis="${x.id}" data-fold="${x.id}"><summary>
    <span class="axis-data"><b>${x.name}</b><small>${x.answered}/${x.total} 题</small>
      <span class="scale">${x.low}<i style="--bias:${x.score}%"></i>${x.high}</span>
      <strong>${basis ? x.score : '—'}</strong>${ic('down', 15)}</span></summary>
    <p>${x.description}</p>
    ${basis ? `<small>${e(values.join('　·　'))}</small>` : '<small>留空时，两边都可以。</small>'}
    ${memories.map((m) => `<small>《${e(m.title)}》${m.shift > 0 ? '+' : ''}${m.shift}</small>`).join('')}
    ${
      edit
        ? `<label class="bias"><span>${x.low}</span><input type="range" min="0" max="100" data-field="overrides.${x.id}" aria-label="调整${x.name}" value="${x.score}"><span>${x.high}</span><output>${x.score}</output></label>
          ${x.corrected ? link('restoreAxis', '撤销手调', 'reset', x.id) : ''}`
        : ''
    }
    ${x.evidence.map((id) => answerRow(d, id, edit, 'axis')).join('')}
    </details>`
}

function more(d, r) {
  const done = r.answered,
    answers = Object.keys(d.probes).length
  const preview = done
    ? `已选 ${done} / ${r.total}${d.answers.supper != null ? '，含食堂试吃' : ''}`
    : `${r.total} 个生活场景，挑想说的就好`
  const total = PROBES.length
  return `<section class="more-scenes"><h2>还想补充什么？</h2>
    ${row('chapter', '更多选择', preview, 'pen', 2)}
    ${row('chapter', '换个场景试试', `${answers ? '已试 ' + answers + ' / ' + total : total + ' 个新场景'}，只对照，不改习惯`, 'eye', 3)}
  </section>`
}

export function review(d, edit = false) {
  const r = portrait(d)
  const any =
    d.interests.length ||
    d.values.length ||
    d.memories.length ||
    d.bread ||
    d.marking ||
    r.answered ||
    Object.keys(d.overrides).length
  const tally = !edit && r.answered ? `补充情境 ${r.answered} / ${r.total}` : ''
  return `<section class="self-page">
    <header class="self-name">
      <div class="mini portrait">${avatar(d.look)}</div>
      <div><h1>${e(d.name.trim() || '那一天的我')}</h1>
      <small>${e(d.date)}　${hm(d.startMinute)}</small></div>
    </header>
    ${!any ? `<p>这一页还空着。${edit ? '可以留下一件常做的事，也可以直接出发。' : ''}</p>` : ''}
    ${
      d.interests.length || d.values.length
        ? `<div class="favours">
      ${d.interests.length ? `<p><b>我喜欢</b>${e(d.interests.join('、'))}</p>` : ''}
      ${d.values.length ? `<p><b>我看重</b>${e(d.values.join('、'))}</p>` : ''}
    </div>`
        : ''
    }
    ${edit ? link('editPast', d.interests.length || d.values.length || d.memories.length ? '改爱好和往事' : '记下爱好和往事', 'pen') : ''}
    ${breadNote(d)}
    ${edit && d.bread ? link('editHabit', '换个吃法', 'pen') : ''}
    ${d.marking ? markNote(d.marking, edit) : ''}
    ${parallels(d, r, edit)}
    ${everyday(d, r, edit)}
    ${edit ? more(d, r) : ''}
    ${
      d.memories.length
        ? `<h2>记得的事</h2>
      ${d.memories
        .map(
          (
            m,
            i,
          ) => `<details data-fold="memory-${i}"><summary>${e(m.date)}　${e(m.title || '还没起名')}${ic('down', 16)}</summary>
      ${m.meaning ? `<p>${e(m.meaning)}</p>` : ''}
      ${edit ? link('editMemory', '改这件事', 'pen', i) : ''}</details>`,
        )
        .join('')}`
        : ''
    }
    <details class="preferences" data-fold="all"><summary>${edit ? '细调平时的偏好' : '平时的偏好'}${ic('down', 16)}
      ${tally ? `<small>${tally}</small>` : ''}</summary>
      ${edit ? '<p class="quiet">手调后，平时的偏好以你设的为准。遇到答过的事，仍会多听一听当时的选择。</p>' : ''}
      ${r.axes.map((x) => axisRow(d, r, x, edit)).join('')}
    </details>
    ${probeFeedback(d, r, edit)}
  </section>`
}

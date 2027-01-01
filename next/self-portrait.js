import { ITEMS, PROBES, probeBasis } from './identity.js'
import { deriveHabits, HABITS, habitSummary, seatQuestion, dailyQuestion } from './habits.js'
import { seatPhrase } from './seat-study.js'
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
  if (d.tiredSeat || d.answers.unwind != null || d.answers.reading != null) {
    const first = seatPhrase(d, 'unwind') || seatPhrase(d, 'reading')
    return first + seatPhrase(d, 'tiredSeat')
  }
  if (d.bread) return '餐包剩下一角，我会' + usualBread(d) + '。'
  if (d.marking) return markLine(d.marking)
  if (d.interests.length) return '那时我喜欢' + d.interests[0] + '。'
  if (d.values.length) return '我最看重' + d.values[0] + '。'
  const q = ITEMS.find((t) => hasAnswer(d, t))
  if (q) return '「' + q.context + '」里，我选了「' + q.choices[d.answers[q.id]].label + '」。'
  return ''
}

function answerRow(d, id, edit, label, atSeat = false) {
  const q = atSeat ? dailyQuestion(questions.get(id)) : questions.get(id)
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
    const chosen = [...questions.values()].filter((q) => q.axis === axis.id && hasAnswer(d, q))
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

function seats(d, edit) {
  const chosen = ['unwind', 'reading'].filter((id) => d.answers[id] != null)
  if (!d.tiredSeat && !chosen.length) return ''
  return `<section class="contrast"><h2>那时的习惯</h2>
    ${chosen.length ? `<div class="in-context" data-pair="seats">${chosen.map((id) => answerRow(d, id, edit, 'pair', true)).join('')}</div>` : ''}
    ${d.tiredSeat ? `<p class="tired-seat">${e(seatPhrase(d, 'tiredSeat'))}</p>` : ''}
    ${edit ? link('editSeats', '回桌边试试', 'pen') : ''}
    </section>`
}
function parallels(d, r, edit) {
  const pairs = pairedChoices(d, r).filter((pair) => !r.separateSeats || !pair.ids.some(seatQuestion))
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
  const chosen = HABITS.map((h) => habitSummary(person, h.id)).filter(
    (x) => x.answered && !(report.separateSeats && seatQuestion(x.id)),
  )
  if (!chosen.length) return ''
  return `<details class="day-habits">
    <summary>日常习惯　·　${chosen.length} 项${ic('down', 16)}</summary>
    ${chosen
      .map((x) => {
        const q = questions.get(x.id)
        return `<article>
        <span>${e(x.name)} · ${e(q.choices[d.answers[x.id]].label)}</span>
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
        ${known ? `<details data-fold="${p.id}"><summary>为什么这样猜${ic('down', 16)}</summary><small>${e(p.reason)}</small></details>` : ''}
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
    ${basis ? `<small>${e(values.join('　·　'))}</small>` : ''}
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
  const included = [
    d.answers.supper != null && '食堂试吃',
    d.answers.unwind != null && '忙完',
    d.answers.reading != null && '读完书',
  ].filter(Boolean)
  const preview = done
    ? `已选 ${done} / ${r.total}${included.length ? '，含' + included.join('、') : ''}`
    : `${r.total} 个情境`
  const total = PROBES.length
  return `<section class="more-scenes" aria-label="补充情境">
    ${row('chapter', '更多选择', preview, 'pen', 2)}
    ${row('chapter', '猜猜我会怎么选', `只作对照 · ${answers} / ${total}`, 'eye', 3)}
  </section>`
}

export function review(d, edit = false, edition) {
  const r = portrait(d, edition)
  const tally = !edit && r.answered ? `补充情境 ${r.answered} / ${r.total}` : ''
  return `<section class="self-page">
    <header class="self-name">
      <div class="mini portrait">${avatar(d.look)}</div>
      <h1>${e(d.name.trim() || '那一天的我')}</h1>
      <time>${e(d.date)}　${hm(d.startMinute)}</time>
    </header>
    ${
      d.interests.length || d.values.length
        ? `<div class="favours">
      ${d.interests.length ? `<p><b>我喜欢</b>${e(d.interests.join('、'))}</p>` : ''}
      ${d.values.length ? `<p><b>我看重</b>${e(d.values.join('、'))}</p>` : ''}
    </div>`
        : ''
    }
    ${edit ? link('editPast', d.interests.length || d.values.length || d.memories.length ? '改爱好和往事' : '记下爱好和往事', 'pen') : ''}
    ${r.separateSeats ? seats(d, edit) : ''}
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
      ${tally ? `<span>${tally}</span>` : ''}</summary>
      ${r.axes.map((x) => axisRow(d, r, x, edit)).join('')}
    </details>
    ${probeFeedback(d, r, edit)}
  </section>`
}

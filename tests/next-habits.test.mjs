import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blank, freezeTree, portrait } from '../next/origin.js'
import { ITEMS, PROBES } from '../next/identity.js'
import { HABITS, deriveHabits, habitScore, habitSummary, learnHabit, valueWeight, dailyQuestion } from '../next/habits.js'
import { VALUES } from '../next/life.js'
import { record } from '../next/events.js'
import { review } from '../next/journal.js'
import { NOD } from '../next/editions.js'

const copy = data => JSON.parse(JSON.stringify(data))
const draft = (answers = {}, patch = {}) => ({
  ...blank(), name: '雨桥', date: '2024-05-18', answers, ...patch,
})

function origin(d, edition) {
  const report = portrait(d, edition)
  return freezeTree({ traits: report.traits, habits: deriveHabits(d, report) })
}

function resident(cp, id = 0) {
  return { ...cp, id, location: '月角屿', place: '图书馆', lessons: [] }
}

function scene(cp = origin(draft())) {
  return { seq: 0, min: 8, people: [resident(cp, 0), resident(cp, 1)], events: [] }
}

test('旧起点仍保留忙完与读完相互影响的历史权重', () => {
  const a = origin(draft({ unwind: 4, reading: 4 }), NOD)
  const b = origin(draft({ unwind: 0, reading: 0 }), NOD)
  assert.deepEqual(a.traits, b.traits)
  assert.equal(a.traits.social, 50)
  assert.equal(habitScore(a, 'unwind'), 17)
  assert.equal(habitScore(a, 'reading'), 83)
  assert.equal(habitScore(b, 'unwind'), 83)
  assert.equal(habitScore(b, 'reading'), 17)
  assert.match(habitSummary(a, 'reading').text, /和人聊聊/)
  assert.match(habitSummary(b, 'reading').text, /独自重读/)
  assert.equal(habitScore(a, 'show'), 50)
  assert.deepEqual(habitSummary(a, 'show'), habitSummary(b, 'show'))
})

test('忙完和读完各顾各的选择。社交总分、中间选项和看展都不受牵连', () => {
  const a = origin(draft({ unwind: 4, reading: 4 }))
  const b = origin(draft({ unwind: 0, reading: 0 }))
  const c = origin(draft({ unwind: 0, reading: 4 }))
  const explicit = origin(draft({ unwind: 0, reading: 2 }))
  assert.deepEqual(a.traits, b.traits)
  assert.deepEqual(b.traits, c.traits)
  assert.equal(a.traits.social, 50)
  assert.equal(habitScore(a, 'unwind'), 12)
  assert.equal(habitScore(a, 'reading'), 88)
  assert.equal(habitScore(b, 'unwind'), 88)
  assert.equal(habitScore(b, 'reading'), 12)
  assert.equal(habitScore(explicit, 'reading'), 50)
  assert.equal(habitScore(c, 'show'), 50)
  assert.match(habitSummary(a, 'reading').text, /和人聊聊/)
  assert.match(habitSummary(b, 'reading').text, /独自重读/)
  assert.deepEqual(habitSummary(a, 'show'), habitSummary(c, 'show'))
})

test('每个情境来自已有问题，按选项的含义取方向，整体背景不重复计算本题', () => {
  const ids = HABITS.map(h => h.id)
  assert.equal(new Set(ids).size, ids.length)
  for (const required of ['unwind', 'reading', 'milestone', 'show', 'station']) assert.ok(ids.includes(required))
  for (const h of HABITS) {
    const q = ITEMS.find(item => item.id === h.id)
    assert.equal(h.axis, q.axis)
    for (const [index, choice] of q.choices.entries()) {
      const cp = origin(draft({ [q.id]: index }))
      assert.equal(cp.habits[h.id].prior, 50)
      const s = habitSummary(cp, h.id)
      assert.ok(s.answered)
      assert.equal(s.base, s.score)
      assert.equal(Math.sign(s.score - 50), Math.sign(choice.value) || 0)
      assert.ok(s.notes[0].includes(dailyQuestion(q).choices[index].label))
      assert.ok(habitSummary(origin(draft({ [q.id]: index }), NOD), h.id).notes[0].includes(choice.label))
    }
  }
  assert.match(habitSummary(origin(draft({ station: 0 })), 'station').text, /想象/)
  assert.match(habitSummary(origin(draft({ station: 1 })), 'station').text, /实景/)
})

test('留空、明确两边都可和旧版起点各有含义。无证据时不默认选一边', () => {
  for (const missing of [null, undefined, '0', false, true, 5, -1, 2.5, NaN]) {
    const empty = habitSummary(origin(draft({ reading: missing })), 'reading')
    assert.ok(!empty.answered && empty.uncertain)
    assert.equal(empty.score, 50)
    assert.equal(empty.source, '暂无依据')
  }
  const other = origin(draft({ walk: 1 }))
  const middle = origin(draft({ walk: 1, reading: 2 }))
  assert.equal(habitScore(other, 'reading'), other.traits.social)
  assert.equal(habitSummary(other, 'reading').answered, false)
  assert.ok(habitSummary(other, 'reading').uncertain)
  assert.ok(habitSummary(middle, 'reading').answered)
  assert.ok(habitScore(middle, 'reading') < habitScore(other, 'reading'))
  assert.equal(habitScore({ traits: { social: 0 } }, 'show'), 0)
  assert.equal(habitScore({ traits: { abstraction: 79 } }, 'station'), 79)
  assert.equal(habitScore({}, 'station'), 50)
  assert.equal(habitScore({}, 'not-a-question'), 50)
})

test('核对画像先看原答。明确的中间项不会因整体校准被写成喜欢小聚或独处', () => {
  const answers = { unwind: 2, reading: 2 }
  for (const edit of [false, true]) {
    for (const social of [5, 50, 95]) {
      const d = draft(answers, { overrides: { social } })
      const recent = review(freezeTree(d), edit)
      const pair = recent.match(/data-pair="seats">([\s\S]*?)<\/section>/)[1]
      assert.equal(pair.match(/两边都行/g).length, 2)
      assert.doesNotMatch(pair, /小聚|独处|偏向|去面包店|重读几页/)
      assert.doesNotMatch(recent, /class="day-habits"/)
      const html = review(d, edit, NOD)
      const panel = html.match(/<details class="day-habits">([\s\S]*?)<\/details>/)[1]
      const title = panel.match(/<summary>([\s\S]*?)<\/summary>/)[1]
      assert.match(title, /^日常习惯\s*·\s*2 项/)
      assert.match(panel, /忙完之后 · 两者差不多/)
      assert.match(panel, /读完一本书 · 两者差不多/)
      assert.equal(panel.match(/两者差不多/g).length, 2)
      assert.doesNotMatch(panel, /<small|<p[ >]|熟人小聚|自己安静|偏向|更想/)
      assert.equal(habitScore(origin(d, NOD), 'unwind'), social === 95 ? 61 : social === 5 ? 39 : 50)
      assert.equal(habitScore(origin(d), 'unwind'), social === 95 ? 61 : social === 5 ? 39 : 50)
    }
  }
  assert.ok(!review(draft({}, { overrides: { social: 95 } })).includes('class="day-habits"'))
})

test('手动校准替代整轴推算，具体例外仍然成立。经历只按有效归因算一次', () => {
  const memory = { date: '2024-04-17', title: '在桥洞下读书', axis: 'social', shift: 15, meaning: '私人细节' }
  const d = draft({ reading: 4 }, { memories: [memory] })
  const a = origin(d)
  assert.equal(a.habits.reading.prior, 65)
  assert.equal(a.habits.reading.base, 91)
  assert.equal(a.habits.show.base, a.traits.social)
  const b = origin({ ...d, overrides: { social: 0 } })
  assert.equal(b.traits.social, 0)
  assert.equal(habitScore(b, 'show'), 0)
  assert.equal(habitScore(b, 'reading'), 75)
  assert.ok(habitSummary(b, 'reading').corrected)
  assert.match(habitSummary(b, 'reading').notes.join(''), /整体倾向不同/)
  assert.deepEqual(origin({ ...d, memories: [] }).habits, origin({ ...d, memories: [
    { ...memory, date: '2025-01-01' }, { ...memory, axis: '' }, { ...memory, title: '' },
  ] }).habits)
  assert.deepEqual(a, origin({ ...d, memories: [{ ...memory, meaning: '朋友们都不想读书。' }] }))
  assert.deepEqual(a, origin({ ...d, probes: Object.fromEntries(PROBES.map(q => [q.id, 1])) }))
  assert.ok(!JSON.stringify(a).includes(memory.title))
})

test('亲历改变下次选择，互换结果可翻转方向。另一位自己、共同过去和其他情境均不变', () => {
  const cp = origin(draft())
  const original = copy(cp)
  const w = scene(cp)
  const [p, q] = w.people
  const event = record(w, 0, 'social', '交换书签', '读到同一段，各有不同想法。', { with: [1] })
  const before = copy(q)
  const lesson = learnHabit(p, 'reading', event, 1, 'helped')
  assert.deepEqual(q, before)
  assert.deepEqual(cp, original)
  assert.equal(lesson.eventId, event.id)
  assert.equal(lesson.before, 50)
  assert.equal(lesson.after, 58)
  assert.equal(habitScore(p, 'reading'), 58)
  assert.equal(habitScore(q, 'reading'), 50)
  assert.equal(habitScore(p, 'unwind'), 50)
  const alternative = copy(before)
  learnHabit(alternative, 'reading', event, 1, 'cost')
  assert.equal(habitScore(alternative, 'reading'), 42)
  const low = resident(cp)
  learnHabit(low, 'reading', event, -1, 'helped')
  assert.equal(habitScore(low, 'reading'), 42)
  assert.equal(learnHabit(p, 'reading', event, 1, 'helped'), null)
  assert.equal(p.lessons.length, 1)
  assert.deepEqual(habitSummary(p, 'reading'), habitSummary(copy(p), 'reading'))
})

test('没人来、没有回信、读到旁观镜头和未参与的活动都不能凭空学出拒绝', () => {
  const w = scene()
  const [p] = w.people
  delete p.lessons
  const before = copy(p)
  const absent = record(w, 1, 'activity', '看展', '只在另一边发生。')
  const alone = record(w, 0, 'activity', '等读友', '这一晚没有碰到人。')
  const remote = record(w, 1, 'message', '寄信', '信还在路上。', { with: [0], remote: true })
  const publicEvent = record(w, 1, 'public', '贴公告', '一段广播。', { public: true })
  const together = record(w, 1, 'social', '婉拒', '两人当面约了时间。', { with: [0] })
  for (const [event, outcome] of [
    [null, 'helped'], [{}, 'cost'], [absent, 'cost'], [publicEvent, 'helped'], [alone, 'declined'],
    [remote, 'declined'], [together, 'missed'], [together, 'neutral'], [together, 'unknown'],
    [{ ...together, place: '工坊' }, 'helped'], [{ ...together, island: '远处的岛' }, 'cost'],
  ]) {
    assert.equal(learnHabit(p, 'reading', event, 1, outcome), null)
  }
  assert.equal(learnHabit(p, 'unknown', together, 1, 'helped'), null)
  assert.equal(learnHabit(p, 'reading', together, 0, 'helped'), null)
  assert.deepEqual(p, before)
  assert.equal(learnHabit(p, 'reading', together, 1, 'declined').delta, -8)
  assert.equal(learnHabit(p, 'reading', alone, -1, 'helped'), null)
})

test('四次经历各有来源，超过上限只替换同一情境的旧结果，不会永久锁定倾向', () => {
  const w = scene()
  const [p] = w.people
  for (const { id } of HABITS) {
    const scores = []
    for (let i = 0; i < 8; i++) {
      w.min++
      const e = record(w, 0, 'activity', '尝试一种做法', '真实结果。')
      const l = learnHabit(p, id, e, 1, 'helped')
      assert.equal(l.after - l.before, l.delta)
      scores.push(habitScore(p, id))
    }
    assert.deepEqual(scores, [58, 64, 68, 70, 70, 70, 70, 70])
  }
  assert.equal(p.lessons.length, HABITS.length * 4)
  const previous = habitSummary(p, 'show')
  const cloned = copy(p)
  for (let i = 0; i < 4; i++) {
    w.min++
    const e = record(w, 0, 'activity', '又试了一次', '这次没有解决问题。')
    learnHabit(p, 'reading', e, 1, 'cost')
    learnHabit(cloned, 'reading', copy(e), 1, 'cost')
  }
  assert.deepEqual(p, cloned)
  assert.equal(habitScore(p, 'reading'), 30)
  assert.deepEqual(habitSummary(p, 'show'), previous)
  const history = habitSummary(p, 'reading').history
  assert.deepEqual(history.map(l => l.eventId), w.events.slice(0, 4).map(e => e.id))
  assert.ok(history.every(l => l.outcome === 'cost' && l.owner === p.id))
})

test('手记和学习记录只保留必要依据，查看和改动返回的副本都不会回写人物', () => {
  const w = scene()
  const [p] = w.people
  const e = record(w, 0, 'activity', '阅读', '私密原文', { reason: '另一段隐私' })
  const result = learnHabit(p, 'reading', e, -1, 'helped')
  const snapshot = copy(p)
  const view = habitSummary(p, 'reading')
  assert.doesNotMatch(JSON.stringify([result, view, p.lessons]), /私密原文|另一段隐私/)
  result.eventId = 900
  view.notes.length = 0
  view.history[0].outcome = 'cost'
  assert.deepEqual(p, snapshot)
})

test('价值观按本人确认的次序逐项减弱。没有选过的价值不额外加权', () => {
  const p = { values: [...VALUES] }
  const weights = VALUES.map(v => valueWeight(p, v))
  assert.deepEqual(weights.slice(0, 3), [1, 0.85, 0.7])
  assert.ok(weights.every((n, i) => n > 0 && (!i || n < weights[i - 1])))
  p.values.reverse()
  assert.deepEqual(VALUES.map(v => valueWeight(p, v)), weights.reverse())
  assert.equal(valueWeight({}, '助人'), 0)
  assert.equal(valueWeight(p, '未选过的取向'), 0)
})

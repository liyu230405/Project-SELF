import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AXES, ITEMS, PROBES, ASSESSMENT_NOTE, assess, predict } from '../next/identity.js'

const axes = ['social', 'abstraction', 'empathy', 'order', 'risk', 'persistence', 'autonomy', 'novelty']
const item = id => ITEMS.find(q => q.id === id)
const row = (report, id) => report.axes.find(axis => axis.id === id)
const vote = (q, value) => q.choices.findIndex(c => c.value === value)
const answerAll = direction => Object.fromEntries(ITEMS.map(q => [q.id, vote(q, direction)]))
const probe = id => PROBES.find(q => q.id === id)

test('建档的题号、选项、分组和八轴方向可追溯，快速组能独立覆盖八轴', () => {
  assert.deepEqual(AXES.map(a => a.id), axes)
  assert.deepEqual(AXES.map(a => [a.low, a.high]), [
    ['独处', '社交'], ['实感', '想象'], ['分析', '共情'], ['灵活', '计划'],
    ['求稳', '探索'], ['转换', '坚持'], ['协作', '独立'], ['熟悉', '求新'],
  ])
  assert.match(ASSESSMENT_NOTE, /原创.*官方 MBTI 无关.*无诊断/)
  assert.ok(AXES.every(axis => axis.name && axis.description))
  assert.deepEqual(ITEMS.slice(0, 8).map(q => q.axis), axes)
  assert.ok(ITEMS.slice(0, 8).every(q => q.choices.length === 2))
  assert.ok(ITEMS.some(q => q.group === '生活习惯'))
  assert.ok(ITEMS.some(q => q.group === '价值取舍'))
  const combined = [...ITEMS, ...PROBES]
  assert.equal(new Set(combined.map(q => q.id)).size, combined.length)
  assert.equal(new Set(combined.map(q => q.prompt)).size, combined.length)
  for (const q of combined) {
    assert.ok(q.id && q.prompt && q.choices.every(c => c.label.trim()))
    assert.equal(new Set(q.choices.map(c => c.label)).size, q.choices.length)
  }
  for (const q of ITEMS) {
    assert.ok(axes.includes(q.axis) && q.group && q.context)
    const values = q.choices.map(c => c.value)
    const expected = values.length === 2 ? [-1, 1] : [-1, -0.5, 0, 0.5, 1]
    assert.deepEqual(values, values[0] === -1 ? expected : expected.reverse(), q.id)
  }
  for (const id of axes.slice(0, 4)) {
    const graded = ITEMS.filter(q => q.axis === id && q.choices.length === 5)
    assert.ok(graded.length >= 8)
    assert.equal(graded.filter(q => q.choices[0].value === 1).length, graded.length / 2)
  }
})

test('未答、明确中立、两端各有例子不会因同为中点而混在一起', () => {
  const blank = assess()
  assert.equal(blank.type, 'XXXX')
  assert.equal(blank.answered, 0)
  assert.equal(blank.total, ITEMS.length)
  assert.deepEqual(blank.conflicts, [])
  for (const axis of blank.axes) {
    assert.equal(blank.traits[axis.id], 50)
    assert.equal(axis.confidence, 0)
    assert.deepEqual(axis.evidence, [])
    assert.match(axis.notes.join(''), /还没有回答/)
  }
  const neutral = assess({ unwind: 2, thought: 2 })
  const mixed = assess({ unwind: 0, thought: 0 })
  const a = row(neutral, 'social')
  const b = row(mixed, 'social')
  assert.equal(a.score, 50)
  assert.equal(b.score, 50)
  assert.deepEqual(a.evidence, ['unwind', 'thought'])
  assert.deepEqual(b.evidence, a.evidence)
  assert.equal(a.coverage, b.coverage)
  assert.ok(b.confidence < a.confidence && b.confidence > 0)
  assert.match(a.notes[0], /两者差不多/)
  assert.equal(neutral.conflicts.length, 0)
  assert.equal(mixed.conflicts.length, 1)
  assert.deepEqual(mixed.conflicts[0].ids, ['thought', 'unwind'])
  assert.match(mixed.conflicts[0].message, /理清思路.*独处.*忙完之后.*社交/)
})

test('逐题逐档验证方向、量级和独立性，第一题不能给出确定类型', () => {
  const baseline = assess()
  const expected = new Map([[-1, 33], [-0.5, 42], [0, 50], [0.5, 58], [1, 67]])
  for (const q of ITEMS) {
    for (const [i, choice] of q.choices.entries()) {
      const result = assess({ [q.id]: i })
      assert.equal(result.type, 'XXXX')
      assert.equal(result.answered, 1)
      assert.deepEqual(result.traits, { ...baseline.traits, [q.axis]: expected.get(choice.value) }, q.id)
      assert.deepEqual(row(result, q.axis).evidence, [q.id])
      assert.ok(row(result, q.axis).notes.some(note => note.includes(choice.label)), q.id)
    }
  }
})

test('旧版正反句都含朋友和一起，私人文字不计分，明确作出的相反选择会改变人物', () => {
  for (const text of ['我喜欢跟朋友一起做项目。', '我不喜欢跟朋友一起做项目。']) {
    const privateData = { walk: text, story: text, note: text, social: 90 }
    assert.deepEqual(assess(privateData), assess())
    assert.deepEqual(assess({ ...privateData, walk: 0 }), assess({ walk: 0 }))
    assert.deepEqual(assess({ ...privateData, walk: 1 }), assess({ walk: 1 }))
    assert.ok(!JSON.stringify(assess(privateData)).includes(text))
  }
  assert.match(item('walk').choices[0].label, /自己/)
  assert.match(item('walk').choices[1].label, /约对方/)
  assert.equal(assess({ walk: 0 }).traits.social, 33)
  assert.equal(assess({ walk: 1 }).traits.social, 67)
  assert.equal(assess({ poster: 0 }).traits.autonomy, 33)
  assert.equal(assess({ poster: 1 }).traits.autonomy, 67)
})

test('不从空白、越界、原型链、无关字段或错误类型推断作答和校准', () => {
  const empty = assess()
  for (const bad of [null, undefined, false, true, '', '0', '1', [], {}, NaN, Infinity, -Infinity, -1, 101]) {
    assert.deepEqual(assess({ walk: bad }, { social: bad }), empty)
  }
  assert.deepEqual(assess({ walk: 2, commute: 5, desk: 1.5 }), empty)
  assert.deepEqual(assess(null, null), empty)
  assert.deepEqual(assess(Object.create({ walk: 0 }), Object.create({ social: 0 })), empty)
  assert.deepEqual(assess(JSON.parse('{"__proto__":{"walk":1},"prototype":0,"constructor":1}')), empty)
  assert.deepEqual(assess({ get story() { throw Error('不应读取私人文字') } }), empty)
})

test('一次轻微反向不会被夸大，多次反向可回看，证据不丢失', () => {
  const light = assess({ walk: 0, unwind: 1 })
  assert.equal(light.conflicts.length, 0)
  assert.match(row(light, 'social').notes[0], /独处.*社交/)
  const result = assess({ walk: 0, commute: 1, unwind: 1 })
  assert.equal(result.conflicts.length, 1)
  assert.equal(result.traits.social, 50)
  assert.deepEqual(row(result, 'social').evidence, ['walk', 'unwind', 'commute'])
  assert.deepEqual(result.conflicts[0].ids, ['walk', 'unwind', 'commute'])
  assert.equal(assess({ walk: 0, thought: 2 }).traits.social + assess({ walk: 1, thought: 2 }).traits.social, 100)
})

test('混合跳答后，反转选项保留覆盖度、翻转分数，回看所列原题能独立复现每处分歧', () => {
  let checks = 0
  for (let round = 1; round <= 32; round++) {
    const answers = {}
    const opposite = {}
    ITEMS.forEach((q, i) => {
      const x = (i + 1) * round + Math.floor(i / 5)
      if (x % 7 === 0) return
      answers[q.id] = x % q.choices.length
      opposite[q.id] = q.choices.length - 1 - answers[q.id]
    })
    const forward = assess(answers)
    const backward = assess(opposite)
    for (const a of forward.axes) {
      const b = row(backward, a.id)
      assert.equal(a.score + b.score, 100)
      assert.equal(a.confidence, b.confidence)
      assert.ok(0 <= a.confidence && a.confidence <= a.coverage && a.coverage <= 100)
      assert.deepEqual(a.evidence, b.evidence)
    }
    for (const conflict of forward.conflicts) {
      const subset = Object.fromEntries(conflict.ids.map(id => [id, answers[id]]))
      assert.deepEqual(assess(subset).conflicts, [conflict])
      checks++
    }
  }
  assert.ok(checks > 0)
})

test('同步反向的完整回答可到达所有十六种组合，二级偏好不借用四维字母', () => {
  for (let mask = 0; mask < 16; mask++) {
    const dir = id => (mask & (1 << axes.indexOf(id))) ? 1 : -1
    const answers = Object.fromEntries(ITEMS.map(q => [q.id, vote(q, dir(q.axis))]))
    const expected = ['IE', 'SN', 'TF', 'PJ'].map((pair, i) => pair[Number(dir(axes[i]) > 0)]).join('')
    const result = assess(answers)
    assert.equal(result.type, expected)
    assert.equal(result.answered, ITEMS.length)
    assert.deepEqual(result.conflicts, [])
    for (const axis of result.axes) {
      assert.equal(axis.confidence, 100)
      assert.equal(axis.coverage, 100)
      assert.equal(axis.evidence.length, axis.total)
    }
    const other = assess(answers, { risk: 100, persistence: 100, autonomy: 100, novelty: 100 })
    assert.equal(other.type, expected)
  }
  const sameButton = assess(Object.fromEntries(ITEMS.map(q => [q.id, 0])))
  assert.equal(sameButton.type, 'XXXX')
  assert.equal(sameButton.conflicts.length, axes.length)
})

test('直接校准保留原题、分歧和覆盖度，支持零、满分、小数及撤回', () => {
  const answers = Object.freeze({ walk: 0, unwind: 0, thought: 0 })
  const original = assess(answers)
  const changes = Object.freeze({ social: 100, empathy: 0, risk: 61.5, order: 51, unknown: 100 })
  const edited = assess(answers, changes)
  assert.deepEqual(edited.traits, { ...original.traits, social: 100, empathy: 0, risk: 61.5, order: 51 })
  assert.equal(edited.type, 'EXTX')
  assert.equal(edited.answered, 3)
  assert.deepEqual(edited.conflicts, original.conflicts)
  for (const axis of edited.axes) {
    const previous = row(original, axis.id)
    assert.equal(axis.rawScore, previous.score)
    assert.equal(axis.confidence, previous.confidence)
    assert.equal(axis.corrected, Object.hasOwn(changes, axis.id))
    assert.deepEqual(axis.evidence, previous.evidence)
  }
  assert.match(row(edited, 'social').notes[0], /校准为 100/)
  assert.equal(row(edited, 'empathy').confidence, 0)
  assert.deepEqual(assess(answers), original)
})

test('同一起点的重算不共用可变记录，题库和留出选项不可改写', () => {
  const data = answerAll(1)
  const first = assess(data)
  const second = assess(JSON.parse(JSON.stringify(data)))
  assert.deepEqual(first, second)
  first.axes[0].notes.push('某次后来发生的经历')
  first.axes[0].evidence.length = 0
  first.traits.social = 0
  assert.deepEqual(second, assess(data))
  assert.throws(() => { ITEMS[0].choices[0].value = 1 }, TypeError)
  assert.throws(() => { PROBES[0].choices.reverse() }, TypeError)
  assert.throws(() => { AXES[0].id = 'changed' }, TypeError)
})

test('留出题目不含答案，故意猜错每一题也不能反向改变原画像或预测', () => {
  assert.ok(PROBES.length >= 6)
  const answers = answerAll(-1)
  const base = assess(answers)
  const wrong = {}
  for (const q of PROBES) {
    assert.deepEqual(Object.keys(q).sort(), ['choices', 'id', 'prompt'])
    assert.ok(q.choices.every(c => Object.keys(c).join() === 'label'))
    const before = predict(base.traits, q)
    const actual = 1 - before.index
    wrong[q.id] = actual
    const forged = { ...q, choices: q.choices.slice().reverse(), actual, answer: actual }
    assert.deepEqual(predict({ ...base.traits, ...wrong }, forged), before)
    assert.deepEqual(predict(base.traits, q.id), before)
  }
  assert.deepEqual(assess({ ...answers, ...wrong }, wrong), base)
  assert.deepEqual(assess(wrong), assess())
  assert.throws(() => predict(base.traits, ITEMS[0]), RangeError)
})

test('留出题交叉考察两轴，正反证据能翻转推测，无依据或相互抵消时承认猜测', () => {
  const touched = new Set()
  for (const q of PROBES) {
    const unknown = predict({}, q)
    assert.equal(unknown.uncertain, true)
    assert.match(unknown.reason, /猜测/)
    assert.ok(q.choices[unknown.index])
    let count = 0
    for (const axis of AXES) {
      const low = predict({ [axis.id]: 0 }, q)
      const high = predict({ [axis.id]: 100 }, q)
      if (low.index === high.index) {
        assert.deepEqual(low, unknown)
        assert.deepEqual(high, unknown)
        continue
      }
      count++
      touched.add(axis.id)
      assert.ok(low.reason.includes(axis.low))
      assert.ok(high.reason.includes(axis.high))
      assert.ok(!low.uncertain && !high.uncertain)
    }
    assert.equal(count, 2, q.id)
  }
  assert.deepEqual(touched, new Set(axes))
  const lantern = probe('blind-lantern')
  assert.equal(predict({ social: 75, novelty: 65 }, lantern).index, 0)
  assert.equal(predict({ social: 25, novelty: 35 }, lantern).index, 1)
  const split = predict({ social: 75, novelty: 25 }, lantern)
  assert.equal(split.uncertain, true)
  assert.match(split.reason, /抵消/)
  assert.equal(predict({ social: 75, novelty: 27 }, lantern).uncertain, true)
})

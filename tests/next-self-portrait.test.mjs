import { test } from 'node:test'
import { dailyQuestion } from '../next/habits.js'
import assert from 'node:assert/strict'
import { blank, freezeTree, portrait, sample, seal } from '../next/origin.js'
import { ITEMS, PROBES } from '../next/identity.js'
import { keepsake, pairedChoices, review } from '../next/self-portrait.js'
import { breadNote } from '../next/bread-note.js'
import { markNote } from '../next/mark-note.js'
import { row } from '../next/ui.js'

const draft = (fields = {}) =>
  freezeTree({
    ...blank(),
    name: '原禾',
    date: '2023-11-01',
    startMinute: 500,
    ...fields,
  })
const jargon = /按当前画像|推测不会保留|有效证据量|展开每一项|需核对|XXXX|MBTI|盲测|[IE][SN][TF][PJ]/
const probes = Object.fromEntries(PROBES.map((q) => [q.id, 0]))

test('问题后面直接选，空白、作答和改答都不附操作说明', () => {
  for (const bread of [undefined, 'warm', 'save']) {
    for (const answers of [{}, { supper: 0 }, { supper: 1 }]) {
      const form = breadNote(draft({ bread, answers }), true)
      assert.equal(form.match(/<\/b>\s*<div class="chips"/g).length, 2)
      assert.doesNotMatch(form, /<small|<p[ >]|可留空|再点一次|只带走|可取消/)
    }
  }
  for (const choice of [undefined, 'paper', 'edge']) {
    assert.doesNotMatch(markNote(choice, true), /<small|<p[ >]|可留空|可取消/)
  }
  const action = row('chapter', '更多选择', '已选 2 / 56', 'pen', 2)
  assert.match(action, /<b>更多选择<\/b><span class="row-fact">已选 2 \/ 56<\/span>/)
  assert.doesNotMatch(action, /<small|<p[ >]/)
  assert.doesNotMatch(row('chapter', '更多选择'), /row-fact/)
})

test('空白、只留一角面包、只选一次试吃，三种起点都如实保留', () => {
  const a = draft(),
    b = draft({ bread: 'save' }),
    c = draft({ answers: { supper: 0 } })
  assert.equal(keepsake(a), '')
  assert.match(keepsake(b), /餐包.*明早/)
  for (const d of [a, b, c]) {
    const readOnly = review(d)
    assert.doesNotMatch(readOnly, /<button|<input|data-a=|0 道回答|0 段经历|0 处/)
    assert.doesNotMatch(review(d, true), jargon)
    assert.doesNotMatch(review(d, true), /已选 0 \//)
  }
  assert.doesNotMatch(review(a), /class="bread-note"/)
  assert.match(review(b), /餐包剩下一角，我会用纸包好，留给明早/)
  assert.doesNotMatch(review(b), /有新菜试吃时/)
  assert.doesNotMatch(review(c), /餐包剩下/)
  assert.match(review(c, true), /已选 1 \/ 56，含食堂试吃/)
  assert.deepEqual(seal(b, 1).checkpoint.table, { known: 'save', taste: 0 })
  assert.deepEqual(seal(c, 1).checkpoint.table, { known: null, taste: 1 })
})

test('两种吃法与两种试吃逐一组合，手记、合并后的同一题和出发日用同一份回答', () => {
  for (const bread of ['warm', 'save'])
    for (const supper of [0, 1]) {
      const d = draft({ bread, answers: { supper } })
      const html = breadNote(d, true)
      assert.equal(html.match(/aria-pressed="true"/g).length, 2)
      assert.match(html, new RegExp(`data-a="taste" data-v="${supper}" aria-pressed="true"`))
      assert.match(review(d), bread === 'warm' ? /蘸着汤/ : /纸包好/)
      assert.match(review(d), supper === 0 ? /想尝尝没吃过的/ : /喜欢熟悉的做法/)
      assert.equal(portrait(d).answered, 1)
      assert.deepEqual(seal(d, 1).checkpoint.table, { known: bread, taste: supper === 0 ? 1 : -1 })
    }
})

test('前八题所有组合，显示当时的具体选择，旧类型和覆盖率都不成为人物的称呼', () => {
  for (let mask = 0; mask < 256; mask++) {
    const answers = Object.fromEntries(ITEMS.slice(0, 8).map((q, i) => [q.id, (mask >> i) & 1]))
    const d = draft({ answers })
    const html = review(d, true)
    assert.doesNotMatch(html, jargon)
    assert.match(html, /<h1>原禾<\/h1>/)
    assert.match(html, /已选 8 \/ 56/)
    assert.ok(html.includes(ITEMS[1].choices[answers.station].label))
    assert.doesNotMatch(html, /data-compare=/)
    assert.equal(portrait(d).answered, 8)
  }
})

test('平时的倾向相同，忙完想独处、读完想聊天的我和反过来的我都能把两件事放在一起看', () => {
  const a = draft({ answers: { unwind: 4, reading: 4 } }),
    b = draft({ answers: { unwind: 0, reading: 0 } })
  assert.deepEqual(portrait(a).traits, portrait(b).traits)
  const html = (d) => review(d, true).split('class="contrast">')[1].split('</section>')[0]
  for (const d of [a, b]) {
    const pair = pairedChoices(d, portrait(d))[0]
    assert.deepEqual(pair.ids, ['unwind', 'reading'])
    for (const id of pair.ids) {
      assert.ok(html(d).includes(dailyQuestion(ITEMS.find((q) => q.id === id)).choices[d.answers[id]].label))
      assert.ok(html(d).includes('data-from="pair-' + id + '"'))
    }
  }
  assert.notEqual(html(a), html(b))
})

test('只选过梨不猜观鸟或家具，实际开放的对照也绝不改写出发日', () => {
  const d = draft({ answers: { fruit: 0 }, probes })
  assert.equal(review(d).match(/还猜不出/g).length, PROBES.length)
  const a = sample(),
    b = freezeTree({ ...a, probes })
  const html = review(b, true)
  assert.doesNotMatch(html, jargon)
  assert.match(html, /为什么这样猜/)
  assert.equal(html.match(/data-compare=/g).length, PROBES.length)
  assert.deepEqual(seal(a, 3), seal(b, 3))
})

test('带过来的私密文字只作为文字。手调可撤销，日期无效的往事不纳入偏好', () => {
  const memories = ['2023-02-29', '2023-10-29', '2026-01-01'].map((date, i) => ({
    date,
    title: '<小站' + i + '>',
    meaning: '<img> & 雨天',
    axis: 'order',
    shift: 15,
  }))
  const d = draft({ name: '风<朝&>', memories, overrides: { order: 28 } })
  const html = review(d, true)
  assert.doesNotMatch(html, /<img>|<小站|<朝&>/)
  assert.match(html, /风&lt;朝&amp;&gt;/)
  assert.match(html, /经历合计 \+15/)
  assert.match(html, /采用手调的 28/)
  assert.match(html, /撤销手调/)
  assert.match(html, /《&lt;小站1&gt;》\+15/)
  assert.doesNotMatch(html, /《&lt;小站[02]&gt;》/)
  assert.doesNotMatch(review(d), /撤销手调/)
})

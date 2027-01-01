import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkDraft, nameIssue, seal, shuffled } from '../next/origin.js'
import { OPPORTUNITIES } from '../next/life.js'
import { myChanges } from '../next/port-names.js'
import { sailings } from '../next/tickets.js'
import { DAY, who } from '../next/events.js'
import { advance } from '../next/world.js'
import { startRecord, baseWorld } from '../next/vault.js'
import { epoch } from '../tools/checkpoint-folds.mjs'
import { eightPorts, curiosity, intentions, original } from '../tools/checkpoint-sailings.mjs'

const islanders = (changes = {}) => baseWorld(startRecord({ ...eightPorts(), ...changes }, epoch, 3))
const bread = Array(8).fill('烹饪')

test('起点岛重名只要求辨别两处，修改岛名不解除自然分配', () => {
  const d = { ...eightPorts(), count: 2, custom: false, island: ' 南栖 ' }
  const before = structuredClone(d)
  assert.deepEqual(nameIssue(d).paths, ['island', 'branches.0.island'])
  assert.throws(() => seal(d, 3), /每座岛/)
  assert.deepEqual(d, before)
  d.island = '云角'
  assert.equal(nameIssue(d), null)
  assert.equal(myChanges(d), '')
  assert.deepEqual(
    seal(d, 3).starts.map((b) => b.opportunity),
    shuffled(OPPORTUNITIES, 3).slice(0, 2),
  )
  d.count = 3
  assert.deepEqual(nameIssue(d).paths, ['island', 'branches.2.island'])
})

test('尚未启用的空称呼可留在草稿里，增员时重新核对，未出发也不计入同一际遇', () => {
  const d = { ...eightPorts(), count: 2 }
  d.branches[2].name = ' '
  d.branches[3].name = ' 小屿 '
  checkDraft(d)
  assert.equal(nameIssue(d), null)
  assert.equal(seal(d, 3).starts.length, 2)
  const page = sailings(d, () => '', false)
  assert.match(page, /和南栖一样/)
  assert.doesNotMatch(page, /另有|云角/)
  d.count = 4
  assert.deepEqual(nameIssue(d).paths, ['branches.2.name'])
  d.branches[2].name = '小枝'
  assert.deepEqual(nameIssue(d).paths, ['branches.1.name', 'branches.3.name'])
  assert.throws(() => seal(d, 3), /不同的称呼/)
  d.branches[3].name = '老杨'
  assert.deepEqual(seal(d, 3).starts, d.branches.slice(0, 4))
})

test('确认页只列出自己改过的在用称呼与岛名，手选卡不穿过自动分配', () => {
  const d = { ...eightPorts(), count: 3, custom: false }
  d.branches[0].name = ' 夏<&> '
  d.branches[1].island = '岸<边>'
  d.branches[2].island = ' 云角 '
  d.branches[5].name = '秘密'
  const list = myChanges(d)
  assert.match(list, /夏&lt;&amp;&gt;/)
  assert.match(list, /岸&lt;边&gt;/)
  assert.doesNotMatch(list, /秘密|云角|南栖|小屿|旧烤炉|<边>/)
  const page = sailings(d, () => '', false)
  assert.doesNotMatch(page, /旧烤炉|南栖|夏|岸&lt;/)
  const auto = seal(d, 3)
  assert.equal(new Set(auto.starts.map((b) => b.opportunity)).size, 3)
  d.custom = true
  const picked = seal(d, 3)
  assert.equal(new Set(picked.starts.map((b) => b.opportunity)).size, 1)
  assert.equal(myChanges(d), '')
  assert.doesNotMatch(
    sailings(d, () => '', true),
    /秘密|夏<&>|<边>/,
  )
  assert.deepEqual(auto.checkpoint, picked.checkpoint)
  d.custom = false
  assert.deepEqual(seal(d, 3), auto)
})

test('问卷、兴趣和旧炉都一样，可同时想烘焙。餐包已经收好，小卷到第七天仍不满意', () => {
  const w = islanders()
  assert.deepEqual(intentions(w), bread)
  assert.deepEqual(w.me.known, [])
  assert.ok(w.people.every((p) => who(w, p.id) === null && who(w, -1, p.id) === null))
  advance(w, 7 * DAY)
  const bun = original(w, 0),
    roll = original(w, 7)
  assert.equal(bun.title, '冷了也松软的餐包')
  assert.equal(bun.steps.find((s) => s.stage === 'finish').at, 1559)
  assert.equal(roll.title, '海盐小卷')
  assert.deepEqual(
    roll.steps.map((s) => s.stage),
    ['start', 'supply', 'craft', 'block', 'pause', 'resume', 'pause', 'resume', 'pause', 'resume', 'pause'],
  )
  assert.match(roll.steps.at(-1).detail, /外皮太硬/)
  assert.equal(roll.steps.at(-1).at, 8871)
})

test('在同一组岛上只改自己赋予往事的分量，校准可以盖过推断，正文不会替玩家决定', () => {
  const neutral = islanders(curiosity(0))
  assert.deepEqual(intentions(neutral), bread)
  const changed = curiosity(15)
  const open = islanders(changed)
  assert.deepEqual(intentions(open), ['阅读', '烹饪', '烹饪', '烹饪', '烹饪', '运动', '烹饪', '烹饪'])
  assert.equal(open.people[0].project.title, '窗边借阅册')
  assert.ok(open.people.every((p) => p.traits.novelty === 75))
  changed.memories[1].meaning = '那天我吃了一个餐包。'
  assert.deepEqual(intentions(islanders(changed)), intentions(open))
  assert.deepEqual(intentions(islanders({ ...changed, overrides: { novelty: 50 } })), bread)
})

test('单换第一座岛的机会，阿澜可以想拍照，也能坚持做早餐。旁人的计划保持原样', () => {
  for (const [seed, oven, film] of [
    [3, '冷了也松软的餐包', '没有人的窗'],
    [5, '口袋里的早餐', '口袋里的早餐'],
  ]) {
    const trip = (index) => {
      const d = eightPorts()
      d.branches[0].opportunity = OPPORTUNITIES[index]
      const w = baseWorld(startRecord(d, epoch, seed))
      const other = w.people.slice(1).map((p) => structuredClone(p.project))
      advance(w, 480)
      return { first: original(w, 0), other }
    }
    const a = trip(2),
      b = trip(3)
    assert.equal(a.first.title, oven)
    assert.equal(b.first.title, film)
    assert.deepEqual(a.other, b.other)
    for (const story of [a.first, b.first])
      assert.deepEqual(
        story.steps.slice(0, 3).map((s) => s.stage),
        ['start', 'supply', 'craft'],
      )
  }
})

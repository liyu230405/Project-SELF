import { test } from 'node:test'
import assert from 'node:assert/strict'
import { start } from './fixtures/island-post.mjs'
import { sail } from '../tools/checkpoint-bench.mjs'
import { advance } from '../next/world.js'
import { tableTopics, possibleLines } from '../next/conversation.js'
import { DAY, sceneAt } from '../next/events.js'

test('配平后当日就完工，不说已经过夜。没搭过防风帆布时只拨开叶子看芽', () => {
  const { to, w } = sail('white', 206)
  let sameDay = 0,
    covered = 0,
    uncovered = 0
  const history = new Map()
  for (let d = 1; d <= 30; d++) {
    const seq = w.seq
    to(d * DAY)
    const day = (e) => Math.floor((e.at + w.startMinute) / DAY)
    for (const e of w.events.filter((t) => t.thread && t.id > seq).reverse()) {
      const b = e.thread,
        key = e.actor + '-' + b.serial
      if (b.stage === 'fix') history.set(key, e)
      if (b.stage !== 'finish') continue
      const prior = history.get(key)
      if (b.theme === '木工') {
        assert.doesNotMatch(e.detail, /漂了一晚/)
        if (!prior) assert.match(e.detail, /接缝都合严了/)
        else {
          assert.match(e.detail, /两边吃水一样深/)
          if (day(prior) === day(e)) sameDay++
        }
      }
      if (b.theme === '种植') {
        assert.doesNotMatch(e.detail, /早晨/)
        if (prior) {
          assert.match(e.detail, /挡风的帆布/)
          covered++
        } else {
          assert.doesNotMatch(e.detail, /帆布|背风/)
          assert.match(e.detail, /拨开叶子/)
          uncovered++
        }
      }
    }
  }
  assert.ok(sameDay && covered && uncovered)
})

test('第八件正在做，回答的仍是第七件。原来那一次检查、留言册与本人日后说的话一致', async () => {
  const { w, play, check } = start(10, true)
  let last, invited
  for (const [when, target, meeting] of [
    [1572, 1, 3320],
    [3320, 0, 3610],
    [5650, 1, 7650],
    [8610, 1, 10050],
    [14370, 1, 16570],
    [16570, 2, 17930],
    [21530, 2, 21895],
    [21895, 1, 23670],
    [24510, 2, 26570],
    [26570, 1, 28070],
    [30110, 2, 31765],
    [31765, 1, 32040],
  ]) {
    advance(w, when - w.min)
    const date = w.me.appointments.find((d) => d.target === target && d.status === 'pending')
    assert.equal(date.at, meeting)
    const { source } = date
    play('accept', { target })
    advance(w, meeting - w.min)
    play('travel', { island: date.island, place: '码头' })
    play('travel', { place: date.place })
    const topics = tableTopics(w, target)
    const t = topics.find((x) => x.source === source)
    if (!t) continue
    const choice = possibleLines(t)[0]
    invited = source
    last = play('speak', choice)
  }
  const p = w.people[1]
  assert.equal(p.project.id, 8)
  assert.equal(invited, 1956)
  const work = p.subjects.find((x) => x.source === invited)
  assert.equal(work.serial, 7)
  const proof = work.fact.result
  assert.equal(proof, '两侧的接缝都合严了，透不进一点光')
  const fact = sceneAt(w, work.fact.source, 'all')
  assert.match(fact.detail, /浅滩小艇·第2辑/)
  assert.ok(fact.detail.includes(proof))
  assert.ok(!sceneAt(w, fact.id))
  assert.ok(w.notices.find((e) => e.serial === 7 && e.author === 1).excerpt.includes(proof))
  const response = sceneAt(w, last.reply)
  assert.equal(response.actor, 1)
  assert.ok(response.detail.includes(proof))
  assert.doesNotMatch(response.detail, /草稿|过夜|旧作/)
  await check()
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { DAY, visibleEvents, sceneAt } from '../next/events.js'
import { advance, createWorld } from '../next/world.js'
import { blank, sample, seal } from '../next/origin.js'
import { CHEST, NOD, OFFERS } from '../next/editions.js'
import { bindBook } from '../next/book-owner.js'
import { currentVisit, offerReturn } from '../next/reunion.js'
import { presentForMe, rememberRefusal } from '../next/gift-memory.js'
import { workFor } from '../next/shared-gifts.js'
import { meetingPages } from '../next/meet-frame.js'
import { itemTrail } from '../next/item-trail.js'
import {
  baseWorld,
  startRecord,
  continueRecord,
  pack,
  parseRecord,
  restore,
  intervene,
} from '../next/vault.js'

const epoch = Date.UTC(2026, 11, 30)
const draft = {
  ...blank(epoch),
  name: '秋池',
  date: '2024-06-01',
  startMinute: 600,
  count: 2,
  interests: [],
  overrides: { social: 85, empathy: 65, autonomy: 15 },
}
const now = (w) => epoch + w.min * 60000
const writer = (w, r) => {
  const run = (type, fields = {}) => intervene(r, w, { type, ...fields })
  const play = (type, fields = {}) => {
    const answer = run(type, fields)
    assert.ok(answer.ok, answer.message)
    return answer
  }
  const to = (m) => advance(w, m - w.min)
  const go = (island, place = '码头') => {
    if (w.me.island !== island || w.me.place !== place) play('travel', { island, place })
  }
  const copy = async () => {
    const raw = pack(r, w, now(w))
    const other = await restore(parseRecord(raw, now(w)), now(w))
    assert.deepEqual(other, w)
    assert.doesNotMatch(raw, /keptWorks|海盐小卷/)
  }
  return { w, r, run, play, to, go, copy }
}
// The original social choices were interpreted at departure, before
// anyone had moved or exchanged a gift. Replay that part, too.
function historicalWorld(r, rules) {
  const { checkpoint, starts } = seal(r.draft, r.seed, '2026-12-30', rules)
  const w = createWorld(checkpoint, starts, r.seed, rules)
  bindBook(w, r)
  return w
}
function baker(earlier) {
  const r = startRecord(draft, epoch, 19)
  const w = earlier ? historicalWorld(r, earlier) : baseWorld(r)
  const ops = writer(w, r)
  const { go, play, to } = ops
  go('南栖')
  play('greet', { target: 0 })
  assert.equal(play('give', { item: 1, target: 0 }).outcome, 'accepted')
  go(w.me.home)
  to(2880)
  play('accept', { target: 0 })
  go('南栖')
  go('南栖', '面包店')
  play('collect')
  const flour = w.me.bag[0]
  assert.equal(flour.id, 4)
  assert.equal(flour.name, '一小罐面粉')
  to(4365)
  const v = currentVisit(w, 0)
  assert.equal(v.id, 155)
  assert.equal(v.until, 4390)
  assert.equal(v.offer.item, 5)
  assert.equal(v.offer.name, '海盐小卷')
  assert.equal(sceneAt(w, v.offer.source, 1), null)
  const oldKey = { target: 0, item: v.offer.item, visit: v.id }
  return { ...ops, v, oldKey, flour }
}
function part(s, how = 'decline', send = true) {
  const { w, v, play, to, run, go, oldKey, flour } = s
  if (how === 'late') to(v.until - 1)
  const b = w.people[0].relationships[-1]
  const trust = b.trust
  if (how === 'take') play('takeReturn', oldKey)
  if (['decline', 'late'].includes(how)) play('declineReturn', oldKey)
  assert.equal(b.trust, trust)
  if (send) assert.equal(play('give', { target: 0, item: flour.id }).outcome, 'accepted')
  if (how === 'away') {
    go('南栖')
    go('南栖', '面包店')
  } else if (how === 'timeout') to(v.until)
  else play('goodbye', { target: 0, visit: v.id })
  assert.equal(currentVisit(w, 0), null)
  const frozen = structuredClone(w)
  assert.equal(run('declineReturn', oldKey).ok, false)
  assert.equal(run('takeReturn', oldKey).ok, false)
  assert.deepEqual(w, frozen)
}
function next(ops) {
  const { w, play, to, go } = ops
  to(7110)
  const date = w.me.appointments.find((a) => a.target === 0)
  assert.equal(date.at, 7810)
  play('accept', { target: 0 })
  go(date.island, date.place)
  play('collect')
  to(date.at)
  return currentVisit(w, 0)
}
const oldFile = (s, edition) => JSON.stringify({ ...JSON.parse(pack(s.r, s.w, now(s.w))), rules: edition })

test('拒收小卷，面粉仍被用进下一件作品。私下试做不会提前写进来信，第二次见面还可以聊餐包', async () => {
  const ops = baker()
  const { w, v, flour, copy, to, run, oldKey } = ops
  const p = w.people[0],
    b = p.relationships[-1]
  const roll = p.bag.find((i) => i.id === v.offer.item)
  part(ops)
  assert.ok(p.bag.includes(roll))
  assert.deepEqual(b.keptWorks, [roll.id])
  assert.equal(b.receivedGift, flour.id)
  assert.ok(p.bag.includes(flour))
  assert.equal(presentForMe(w, p), undefined)
  to(4554)
  const action = w.events.find((e) => e.actor === 0 && e.item === flour.id && e.at === 4554)
  assert.ok(action)
  assert.equal(sceneAt(w, action.id, -1), null)
  assert.ok(!p.bag.includes(flour))
  assert.equal(p.project.title, '冷了也松软的餐包')
  assert.ok(!visibleEvents(w).some((e) => e.detail.includes(p.project.title)))
  to(4644)
  assert.ok(
    visibleEvents(w).some(
      (e) => e.verb === '寄出一封信' && e.detail.includes('一小罐面粉，我用在《冷了也松软的餐包》'),
    ),
  )
  await copy()
  const second = next(ops)
  assert.equal(second.subject.title, '冷了也松软的餐包')
  assert.equal(second.place, '面包店')
  assert.equal(second.offer, undefined)
  assert.ok(p.bag.includes(roll))
  assert.equal(roll.owner, 0)
  const before = structuredClone(w)
  offerReturn(w, p, roll)
  assert.equal(run('declineReturn', oldKey).ok, false)
  assert.deepEqual(w, before)
  const pages = meetingPages(visibleEvents(w))
  assert.ok(pages.find((x) => x.id === v.id).frames.some((e) => e.meetingPose === 'decline'))
  assert.ok(!pages.find((x) => x.id === second.id).frames.some((e) => e.meetingPose === 'offer'))
  await copy()
})

test('第 91 天亲自回到南栖。唯一区别是当日有没有把面粉递过去。公开墙没有替他讲述私人挫折', async () => {
  for (const sent of [false, true]) {
    const ops = baker()
    const { w, go, to, copy, flour } = ops
    part(ops, 'decline', sent)
    go('南栖')
    go(w.me.home)
    go(w.me.home, '住处')
    to(90 * DAY)
    const wall = w.landmarks.find((e) => e.place === '面包店' && e.island === '南栖')
    assert.equal(!!wall, sent)
    assert.equal(w.me.bag.includes(flour), !sent)
    if (sent) {
      assert.equal(wall.name, '冷了也松软的餐包')
      assert.equal(wall.openedAt, 22002)
      assert.equal(wall.maker, 0)
      assert.equal(sceneAt(w, wall.sourceEvent), null)
    }
    go(w.me.home)
    go('南栖')
    go('南栖', '面包店')
    const sight = visibleEvents(w).find((e) => e.at === w.min && e.verb === '发现夜航食谱墙')
    assert.equal(!!sight, sent)
    if (sent) {
      assert.match(sight.detail, /阿澜留下的《冷了也松软的餐包》/)
      assert.doesNotMatch(sight.detail, /面粉|太硬/)
      assert.equal(sight.cause, null)
    }
    await copy()
  }
})

test('最后一分钟仍是明确答复。道别、离场和到期都不代答，只有另有缘由才可能再问', async () => {
  for (const how of ['late', 'quiet', 'away', 'timeout', 'take']) {
    for (const send of [false, true]) {
      const ops = baker()
      const { w, v, copy } = ops
      part(ops, how, send)
      assert.deepEqual(w.people[0].relationships[-1].keptWorks, how === 'late' ? [5] : undefined)
      if (how === 'take') assert.equal(itemTrail(w.me.bag.find((x) => x.id === 5)).kind, 'received')
      const again = next(ops)
      assert.ok(again)
      if (send && ['quiet', 'away', 'timeout'].includes(how)) {
        assert.equal(again.offer.item, 5)
        assert.notEqual(again.offer.source, v.offer.source)
        assert.equal(sceneAt(w, again.offer.source, 1), null)
      } else assert.notEqual(again.offer?.item, 5)
      assert.equal(again.place, send ? '面包店' : '灯塔')
      await copy()
    }
  }
})

test('旧程序能在同一件小卷上问两次。换版时不收回桌上的提议，不撤掉第二次答复，也不忘记第一次明确谢绝', async () => {
  for (const rules of [OFFERS, CHEST]) {
    for (const stage of ['unanswered', 'declined', 'silent', 'again', 'twice']) {
      const s = baker(rules)
      const { w, oldKey } = s
      if (stage !== 'unanswered') part(s, stage === 'silent' ? 'quiet' : 'decline')
      if (stage === 'again' || stage === 'twice') {
        const second = next(s)
        assert.equal(second.offer.item, 5)
        assert.equal(second.id, 273)
        if (stage === 'twice') {
          s.play('declineReturn', { target: 0, item: 5, visit: second.id })
          assert.equal(s.r.log.length, 14)
        }
      }
      const file = oldFile(s, rules)
      const old = JSON.parse(file)
      const { world, record } = await continueRecord(file, now(w))
      const fresh = writer(world, record)
      assert.deepEqual(record.log, old.log)
      assert.notEqual(record.id, old.id)
      const expected = structuredClone(w)
      delete expected.replayEdition
      // One piece still owned by its maker can now be remembered. Every
      // original action, decision, pose, feeling and item stays as played.
      if (!['unanswered', 'silent'].includes(stage)) expected.people[0].relationships[-1].keptWorks = [5]
      assert.deepEqual(world, expected)
      await fresh.copy()
      if (stage === 'unanswered') {
        assert.ok(currentVisit(world, 0).offer)
        fresh.play('declineReturn', oldKey)
        fresh.play('give', { item: 4, target: 0 })
        fresh.play('goodbye', { target: 0, visit: oldKey.visit })
        assert.equal(next(fresh).offer, undefined)
      }
      if (stage === 'declined') assert.equal(next(fresh).offer, undefined)
      if (stage === 'silent') assert.equal(next(fresh).offer.item, 5)
      if (stage === 'again' || stage === 'twice') {
        const gift = { target: 0, item: 5, visit: 273 }
        assert.equal(fresh.run('takeReturn', oldKey).ok, false)
        assert.equal(currentVisit(world, 0).offer.item, 5)
        if (stage === 'twice') {
          assert.equal(currentVisit(world, 0).offer.result, 'declined')
          assert.equal(fresh.run('takeReturn', gift).ok, false)
          const lie = { ...old, rules: record.rules }
          await assert.rejects(restore(parseRecord(JSON.stringify(lie), now(w)), now(w)), /不一致/)
        } else {
          fresh.play('takeReturn', gift)
          assert.equal(world.me.bag[0].id, 5)
          assert.equal(itemTrail(world.me.bag[0]).at, 7810)
        }
      }
      await fresh.copy()
      assert.deepEqual(JSON.parse(file), old)
    }
  }
})

test('原件暂时搁在家中架上，拒绝仍按当时那两个人记住。旧架没有替人取回的动作', async () => {
  const r = startRecord({ ...sample(), date: '2024-06-01', count: 2 }, epoch, 13)
  const w = historicalWorld(r, NOD)
  const [p, friend] = w.people
  advance(w, 53960)
  assert.deepEqual(p.relationships[1].keptWorks, [52])
  assert.equal(w.events[0].item, 52)
  assert.equal(w.events[0].peerGift, 'decline')
  const origin = p.bag.find((x) => x.id === 52)
  assert.equal(origin.name, '岛屿背面')
  advance(w, 81308 - w.min)
  assert.ok(p.shelf.includes(origin))
  assert.deepEqual(p.relationships[1].keptWorks, [52, 80])
  advance(w, 99385 - w.min)
  const onShelf = p.shelf.find((x) => x.id === 52)
  assert.equal(onShelf, origin)
  assert.deepEqual(p.relationships[1].keptWorks, [52, 80, 94])
  assert.equal(workFor(p, friend).id, 102)
  assert.equal(p.relationships[-1], undefined)
  assert.deepEqual(w.me.known, [])
  const { world, record } = await continueRecord(oldFile({ w, r }, NOD), now(w))
  const expected = structuredClone(w)
  delete expected.replayEdition
  assert.deepEqual(world, expected)
  await writer(world, record).copy()
  // Probe a possible future rearrangement without taking a turn for its owner.
  const copy = structuredClone(w)
  const [maker, other] = copy.people
  const [piece] = maker.shelf.splice(
    maker.shelf.findIndex((x) => x.id === 52),
    1,
  )
  maker.shelf.unshift(maker.bag.pop())
  maker.bag.unshift(piece)
  assert.equal(workFor(maker, other).id, 102)
  assert.equal(presentForMe(copy, maker).id, 52)
  assert.ok(!Object.hasOwn(piece, 'keptWorks'))
  assert.ok(!visibleEvents(w).some((e) => e.peerGift))
})

test('同名、同款都不是原件。记忆不能进入公开地标，也不能无限攒已不持有的编号', () => {
  const { w, v, play, oldKey } = baker()
  const p = w.people[0]
  const sole = p.bag.find((x) => x.id === v.offer.item)
  play('declineReturn', oldKey)
  const original = structuredClone(sole)
  const copy = { ...sole, id: ++w.objectSeq }
  p.bag.push(copy)
  assert.equal(presentForMe(w, p), undefined)
  p.bag.splice(p.bag.indexOf(sole), 1)
  const displayed = { ...sole, openedAt: w.min }
  w.landmarks.push(displayed)
  assert.equal(presentForMe(w, p), copy)
  rememberRefusal(w, p, -1, copy.id)
  assert.deepEqual(p.relationships[-1].keptWorks, [sole.id, copy.id])
  assert.deepEqual(displayed, { ...original, openedAt: w.min })
  w.landmarks.pop()
  p.shelf.push({ ...original })
  rememberRefusal(w, p, -1, copy.id)
  assert.deepEqual(p.relationships[-1].keptWorks, [sole.id, copy.id])
  p.shelf.pop()
  rememberRefusal(w, p, -1, copy.id)
  assert.deepEqual(p.relationships[-1].keptWorks, [copy.id])
  assert.deepEqual(sole, original)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { DAY, record, sceneAt, visibleEvents } from '../next/events.js'
import { blank, seal } from '../next/origin.js'
import { PLACES, act, advance, createWorld } from '../next/world.js'
import {
  baseWorld,
  continueRecord,
  intervene,
  pack,
  parseRecord,
  restore,
  startRecord,
} from '../next/vault.js'
import { currentVisit } from '../next/reunion.js'
import { meetingPages, meetingPose } from '../next/meet-frame.js'
import { DISTANCE } from '../next/editions.js'
import { filmFrame, setFilmMark } from '../next/film-marks.js'
import { watchState, playState } from '../next/scenes.js'

const epoch = Date.UTC(2026, 11, 30)
const now = (w) => epoch + w.min * 60000
const draft = {
  ...blank(epoch),
  name: '秋池',
  date: '2024-06-01',
  startMinute: 600,
  count: 2,
  interests: [],
  overrides: { social: 85, empathy: 65, autonomy: 15 },
}
function rejects(r, w, a) {
  const before = structuredClone(w)
  const count = r.log.length
  assert.equal(intervene(r, w, a).ok, false)
  assert.equal(r.log.length, count)
  assert.deepEqual(w, before)
}
const read = (w) => meetingPages(visibleEvents(w))
const copy = async (w, r, after = 0) => {
  const replay = await restore(parseRecord(pack(r, w, now(w)), now(w)), now(w) + 60000 * after)
  const each = structuredClone(w)
  for (let m = 0; m < after; m++) advance(each, 1)
  advance(w, after)
  assert.deepEqual(replay, w)
  assert.deepEqual(each, w)
}
function fixture(full = false) {
  const r = startRecord(draft, epoch, 1)
  const w = baseWorld(r)
  function play(type, options = {}) {
    const result = intervene(r, w, { type, ...options })
    assert.ok(result.ok, JSON.stringify({ type, options, result }))
    return result
  }
  play('travel', { island: '南栖' })
  play('greet', { target: 0 })
  assert.equal(play('give', { item: 1, target: 0 }).outcome, 'accepted')
  play('travel', { island: w.me.home })
  if (full) {
    for (let d = 0; d < 2; d++) {
      if (d) advance(w, DAY)
      for (const island of w.islands)
        for (const place of PLACES.slice(1)) {
          if (w.me.bag.length === 32) break
          if (w.me.island !== island || w.me.place !== place) play('travel', { island, place })
          play('collect')
        }
    }
    if (w.me.island !== w.me.home) play('travel', { island: w.me.home })
    assert.equal(w.me.bag.length, 32)
  }
  advance(w, 4620 - w.min)
  const d = w.me.appointments[0]
  const original = structuredClone(d.subject)
  assert.equal(original.title, '给明天的便条')
  assert.equal(sceneAt(w, original.source).actor, 0)
  assert.equal(original.owner, 0)
  assert.equal(d.place, '图书馆')
  play('accept', { target: 0 })
  play('travel', { island: d.island })
  play('travel', { place: d.place })
  const count = r.log.length
  advance(w, d.at - w.min)
  const visit = currentVisit(w, 0)
  assert.equal(r.log.length, count)
  assert.deepEqual(visit.subject, original)
  assert.notEqual(w.people[0].project.id, original.serial)
  assert.ok(visit.offer)
  assert.equal(visit.offer.name, original.title)
  assert.equal(w.me.bag.length, full ? 32 : 0)
  const item = visit.offer.item
  const answer = { target: 0, visit: visit.id, item }
  const event = sceneAt(w, visit.offer.source)
  assert.equal(event.cause, visit.id)
  assert.equal(event.verb, '递出一份回礼')
  return { r, w, visit, item, answer, play }
}
function held(w, item, owner) {
  const bags = [w.me, ...w.people].flatMap((p) => [...p.bag, ...(p.shelf ?? [])])
  const copies = bags.filter((i) => i.id === item)
  assert.equal(copies.length, 1)
  assert.equal(copies[0].owner, owner)
  assert.equal(copies[0].maker, 0)
}

test('同一面，分别收下与谢过。演员、物件和所有权相符，不能连续作答或当成新礼送给作者', async () => {
  for (const take of [true, false]) {
    const { w, r, item, answer, play, visit } = fixture()
    held(w, item, 0)
    const b = w.people[0].relationships[-1]
    const before = b.trust
    const actual = currentVisit(w, 0)
    actual.offer.name = '另一份礼物'
    actual.subject.title = '换了标题'
    assert.deepEqual(currentVisit(w, 0), visit)
    for (const bad of [{ item: item + 1 }, { visit: visit.id + 1 }, { target: 1 }]) {
      rejects(r, w, { type: 'takeReturn', ...answer, ...bad })
    }
    play(take ? 'takeReturn' : 'declineReturn', answer)
    held(w, item, take ? -1 : 0)
    assert.equal(b.trust, before)
    assert.equal(sceneAt(w, w.seq).cause, visit.offer.source)
    rejects(r, w, { type: 'takeReturn', ...answer })
    rejects(r, w, { type: 'declineReturn', ...answer })
    if (take) {
      assert.equal(play('give', { target: 0, item }).outcome, 'declined')
      assert.match(sceneAt(w, w.seq).detail, /亲手做的那件/)
      assert.equal(b.receivedGift, null)
      held(w, item, -1)
    }
    play('goodbye', { target: 0, visit: visit.id })
    const [page] = read(w)
    assert.equal(page.owner, 0)
    assert.deepEqual(
      page.frames.map((f) => f.meetingPose),
      ['nod', 'offer', take ? 'take' : 'decline', 'bye'],
    )
    assert.equal(page.frames[1].item, page.frames[2].item)
    assert.equal(page.frames[2].item, item)
    assert.equal(currentVisit(w, 0), null)
    await copy(w, r, 90)
  }
})

test('睡过见面时段，或转身就走，再走回来都不能隔空收下。影片没有替本人补做手势', async () => {
  for (const how of ['timeout', 'travel', 'stepAway', 'goodbye']) {
    const { w, r, item, answer, play, visit } = fixture()
    const p = w.people[0]
    if (how === 'timeout') await copy(w, r, visit.until - w.min)
    else if (how === 'goodbye') play('goodbye', { target: 0, visit: visit.id })
    else {
      if (how === 'travel') play('travel', { place: '码头' })
      else play('stepAway', { x: 1, z: 3 })
      play('travel', { place: visit.place })
    }
    assert.equal(currentVisit(w, 0), null)
    assert.ok(!w.me.bag.some((i) => i.id === item))
    assert.equal(p.relationships[-1].receivedGift, null)
    rejects(r, w, { type: 'takeReturn', ...answer })
    rejects(r, w, { type: 'declineReturn', ...answer })
    assert.deepEqual(
      read(w)[0].frames.map((e) => e.meetingPose),
      how === 'goodbye' ? ['nod', 'offer', 'bye'] : ['nod', 'offer'],
    )
    await copy(w, r, 8 * 60)
    assert.ok(!w.me.bag.some((i) => i.id === item))
  }
})

test('装满三十二件时仍可得知心意，收下失败可选择谢绝，物件始终有唯一去向', async () => {
  const { w, r, item, answer, play } = fixture(true)
  rejects(r, w, { type: 'takeReturn', ...answer })
  assert.ok(!currentVisit(w, 0).offer.result)
  held(w, item, 0)
  play('declineReturn', answer)
  assert.equal(currentVisit(w, 0).offer.result, 'declined')
  assert.equal(w.me.bag.length, 32)
  held(w, item, 0)
  await copy(w, r)
})

test('旧片段只能来自本人亲历。更换地点、作品和时间，书签、电影与手记不能改变送礼事实', async () => {
  const { w, r, answer, play, visit } = fixture()
  play('takeReturn', answer)
  play('goodbye', { target: 0, visit: visit.id })
  const [original] = read(w)
  const poses = original.frames.map((f) => watchState(w, f))
  assert.deepEqual(
    poses.map((f) => f.meetingPose),
    ['nod', 'offer', 'take', 'bye'],
  )
  for (const frame of original.frames) {
    assert.equal(filmFrame(w, 0, frame), null)
    assert.equal(setFilmMark(w, 0, frame.id), false)
    assert.equal(sceneAt(w, frame.id, 1), null)
    assert.equal(meetingPose({ ...frame, target: frame.actor }), null)
    assert.equal(meetingPose({ ...frame, place: '海边' }), null)
    assert.equal(meetingPose({ ...frame, shot: { ...frame.shot, people: [frame.actor] } }), null)
  }
  assert.equal(meetingPages(original.frames.slice(1)).length, 0)
  play('travel', { island: w.me.home, place: '海边' })
  advance(w, 90 * DAY)
  await copy(w, r)
  assert.equal(playState(w, false).meetingPose, undefined)
  assert.deepEqual(
    read(w)
      .find((p) => p.id === original.id)
      .frames.map((f) => watchState(w, f)),
    poses,
  )
  // Exercise the second archive tier too, without claiming 1,700 clicks
  // were played. The 90-day replay above used only actual interventions.
  for (let i = 0; i < 1700; i++) record(w, -1, 'travel', '散步', '一段路。')
  const after = read(w).find((p) => p.id === original.id)
  assert.deepEqual(after, original)
  assert.ok(w.meetingArchive[0].length <= 4)
  assert.ok(w.meetingArchive[0].every((group) => group.kept.length <= 7 && group.receipts.length <= 3))
  assert.equal(sceneAt(w, visit.subject.source).detail.includes(visit.subject.title), true)
  assert.equal(new Set(visibleEvents(w).map((e) => e.id)).size, visibleEvents(w).length)
})

test('上一版曾经自动收到的回礼仍在，接续不会强迫重新答复', async () => {
  let found
  for (let seed = 0; seed <= 48 && !found; seed++) {
    const { checkpoint, starts } = seal(draft, seed, undefined, DISTANCE)
    const prior = createWorld(checkpoint, starts, seed, DISTANCE)
    const r = { ...startRecord(draft, epoch, seed), rules: DISTANCE }
    const run = (type, options = {}) => {
      const action = { type, ...options }
      const result = act(prior, action)
      assert.ok(result.ok, result.message)
      r.log.push({ min: prior.min, action })
      return result.outcome
    }
    run('travel', { island: prior.islands[1] })
    run('greet', { target: 0 })
    if (run('give', { target: 0, item: 1 }) !== 'accepted') continue
    run('travel', { island: prior.me.home })
    while (prior.min < 20 * DAY && !prior.me.appointments.length) advance(prior, 20)
    const first = prior.me.appointments[0]
    if (!first) continue
    run('accept', { target: 0 })
    run('travel', { island: first.island, place: first.place })
    advance(prior, first.at - prior.min)
    const gift = prior.me.bag.find((i) => i.maker === 0)
    if (!gift) continue
    r.min = prior.min
    r.last = now(prior)
    const { world: w, record } = await continueRecord(JSON.stringify(r), now(prior))
    assert.deepEqual(w.me.bag, prior.me.bag)
    assert.equal(currentVisit(w, 0), null)
    assert.equal(read(w).length, 0)
    assert.equal(visibleEvents(w).filter((e) => e.verb === '留下一份回礼').length, 1)
    await copy(w, record, DAY)
    found = gift.id
  }
  assert.ok(found)
})

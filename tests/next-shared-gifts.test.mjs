import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { blank, sample } from '../next/origin.js'
import { BREAD } from '../next/editions.js'
import { DAY, sceneAt, visibleEvents } from '../next/events.js'
import { act, advance } from '../next/world.js'
import { offerWork, workFor } from '../next/shared-gifts.js'
import { considerGift } from '../next/gifts.js'
import { filmedOffer, retainOffer } from '../next/offer-frame.js'
import {
  baseWorld,
  startRecord,
  continueRecord,
  intervene,
  pack,
  parseRecord,
  restore,
  markFrame,
} from '../next/vault.js'
import { filmFrame, savedFilmMark } from '../next/film-marks.js'
import { programme } from '../next/cinema.js'
import { besidePeer, ownScene, tablePeer } from '../next/glimpse.js'
import { watchState } from '../next/scenes.js'
import { directShot } from '../next/poses.js'
import { meetArt } from '../next/meet-art.js'
import { makePerson, removePerson } from '../next/scenery-people.js'
import { meetingStill } from '../next/scenery-meet.js'

const epoch = Date.UTC(2026, 11, 30)
const when = (min) => epoch + min * 60000
function start(seed = 4) {
  const r = startRecord(
    {
      ...blank(epoch),
      date: '2024-06-01',
      startMinute: 480,
      name: '台生',
      count: 2,
      interests: ['木工', '绘画'],
    },
    epoch,
    seed,
  )
  return { w: baseWorld(r), r }
}
async function restored(w, r) {
  const at = when(w.min)
  const text = pack(r, w, at)
  assert.doesNotMatch(text, /keptWorks|peerGift|offerArchive|送信的平底船/)
  const copy = await restore(parseRecord(text, at), at)
  assert.deepEqual(copy, w)
  return copy
}

test('灯塔谢绝了平底船。码头接下的是同一个人后来带来的工具箱，原作没有重送', async () => {
  const { w, r } = start()
  const [reader, maker] = w.people
  advance(w, 7916)
  const inHand = w.people.map((p) => structuredClone(p.bag))
  const trust = () => w.people.map((p) => p.relationships[1 - p.id].trust)
  const prior = trust()
  const inspiration = structuredClone(reader.inspiration)
  const old = workFor(maker, reader)
  assert.equal(old.name, '送信的平底船')
  advance(w, 1)
  const no = w.events[0]
  assert.equal(no.peerGift, 'decline')
  assert.equal(no.item, old.id)
  assert.equal(old.owner, maker.id)
  assert.deepEqual(
    w.people.map((p) => p.bag),
    inHand,
  )
  assert.deepEqual(trust(), prior)
  assert.deepEqual(reader.inspiration, inspiration)
  assert.equal(reader.relationships[maker.id].lastAcceptedGift, undefined)
  for (const p of w.people) assert.ok(p.memory.some((note) => note.id === no.id))
  assert.deepEqual(maker.relationships[reader.id].keptWorks, [old.id])
  assert.notEqual(workFor(maker, reader), old)
  const frozen = structuredClone(w)
  assert.equal(offerWork(w, maker, reader, old), null)
  assert.equal(offerWork(w, w.me, reader, old), null)
  assert.equal(act(w, { type: 'offerWork', target: reader.id, item: old.id }).ok, false)
  assert.throws(() => intervene(r, w, { type: 'offerWork', target: reader.id, item: old.id }))
  assert.deepEqual(w, frozen)
  advance(w, 16236 - w.min)
  const next = workFor(maker, reader)
  assert.equal(next.name, '会漂的工具箱')
  const input = next.source
  advance(w, 1)
  const yes = w.events.find((e) => e.peerGift === 'take')
  assert.equal(yes.item, next.id)
  assert.equal(yes.actor, maker.id)
  assert.equal(yes.target, reader.id)
  assert.equal(reader.bag[0], next)
  assert.equal(next.maker, maker.id)
  assert.equal(next.owner, reader.id)
  assert.equal(next.source, input)
  assert.equal(next.giftFrom, maker.id)
  assert.equal(next.giftEvent, yes.id)
  assert.equal(reader.inspiration.source, yes.id)
  assert.equal(reader.relationships[maker.id].lastAcceptedGift, w.min)
  assert.equal(maker.bag.includes(next), false)
  assert.ok(maker.bag.includes(old))
  assert.deepEqual(trust(), prior)
  assert.equal(sceneAt(w, yes.id), null)
  assert.deepEqual(w.me.known, [])
  await restored(w, r)
})

test('上一版的同一件蓝玻璃。在交手前一分钟接续能说拿不下，之后接续不能改写被挤下架的那件', async () => {
  const { r } = start(11)
  for (const min of [111359, 111360]) {
    const old = JSON.stringify({ ...r, rules: BREAD, min, last: when(min) })
    const { world: w, record } = await continueRecord(old, when(min))
    const [reader, maker] = w.people
    const before = structuredClone([reader.bag, reader.shelf])
    advance(w, 111360 - min)
    const e = w.events[0]
    assert.equal(e.item, 114)
    assert.match(e.detail, /海玻璃的十二种蓝·第4辑/)
    assert.equal(reader.bag.length, 8)
    assert.equal(reader.shelf.length, 12)
    if (min === 111359) {
      assert.equal(e.peerGift, 'decline')
      assert.match(e.detail, /拿不下/)
      assert.deepEqual([reader.bag, reader.shelf], before)
      assert.equal(reader.shelf.at(-1).id, 44)
      assert.equal(maker.bag[0].id, e.item)
    } else {
      assert.equal(e.verb, '交换心意')
      assert.equal(e.peerGift, undefined)
      assert.equal(reader.bag[0].id, e.item)
      assert.equal(reader.shelf.at(-1).id, 48)
      assert.equal(programme(w, 0).offers.length, 0)
    }
    await restored(w, record)
  }
})

test('答不答应看书另有一次选择。小屿拒收了书，却跟阿澜约定在图书馆见面', () => {
  const r = startRecord(
    {
      ...sample(),
      date: '2023-01-03',
      startMinute: 500,
      count: 3,
      overrides: { social: 85, empathy: 65, autonomy: 15 },
    },
    epoch,
    0,
  )
  const w = baseWorld(r)
  for (const action of [
    { type: 'travel', island: w.islands[1] },
    { type: 'seek' },
    { type: 'greet', target: 0 },
    { type: 'travel', island: w.me.home },
  ])
    assert.ok(intervene(r, w, action).ok)
  advance(w, 14779)
  const no = w.events.find((e) => e.at === w.min && e.peerGift === 'decline')
  assert.match(no.detail, /口袋书目/)
  const yes = w.events.find((e) => e.cause === no.id && e.verb === '约好回访')
  const [maker, reader] = w.people
  assert.equal(maker.promise.source, yes.id)
  assert.equal(reader.promise.source, yes.id)
  assert.equal(reader.promise.place, '图书馆')
  assert.ok(!w.me.appointments.some((a) => a.status === 'agreed'))
  assert.ok(w.events.some((e) => e.verb === '商量见面' && e.at === w.min && e.detail.includes('另有安排')))
  advance(w, 16270 - w.min)
  const visit = w.events.find((e) => e.verb === '朋友如约来访' && e.cause === yes.id)
  assert.equal(visit.place, '图书馆')
  assert.deepEqual(visit.participants, no.participants)
  for (const id of [no.id, yes.id, visit.id]) assert.equal(sceneAt(w, id), null)
  assert.equal(
    programme(w, 2).offers.some((e) => e.id === no.id),
    false,
  )
})

test('礼物的来处分人记录。Myself 送过礼并不排斥朋友，朋友刚送过的也不能借用我的空白记录', () => {
  const { w } = start()
  advance(w, 16236)
  const [reader, maker] = w.people
  const item = workFor(maker, reader)
  const decide = () => considerGift(w, reader, item, maker.id)
  assert.equal(decide().accepted, true)
  reader.relationships[-1] = { aloneUntil: w.min + 10, lastAcceptedGift: w.min }
  assert.equal(decide().accepted, true)
  assert.match(considerGift(w, reader, item).line, /自己待/)
  assert.equal(offerWork(w, maker, reader, item), null, '码头同名却不在同一座岛')
  delete reader.relationships[-1]
  reader.relationships[maker.id].lastAcceptedGift = w.min - DAY + 1
  assert.match(decide().line, /上一份/)
  assert.equal(considerGift(w, reader, item).accepted, true)
  reader.relationships[maker.id].lastAcceptedGift--
  assert.equal(decide().accepted, true)
  reader.shelf.push({ ...item, id: 999, owner: reader.id, maker: reader.id })
  assert.match(decide().line, /同名/)
})

test('两位自己各能回看原来那双手。保存书签、换镜头、过一年都不会把东西移交或让我得到地址', async () => {
  const { w, r } = start()
  advance(w, 12 * DAY)
  const before = structuredClone(w)
  const offers = programme(w, 0).offers
  assert.deepEqual(
    offers.map((s) => s.peerGift),
    ['decline', 'take'],
  )
  assert.deepEqual(offers, programme(w, 1).offers)
  for (const s of offers) {
    const raw = sceneAt(w, s.id, 'all')
    assert.equal(filmedOffer(raw), s.peerGift)
    for (const key of [
      'cause',
      'participants',
      'target',
      'item',
      'reason',
      'meetingPose',
      'relationships',
      'bag',
    ])
      assert.equal(key in s, false)
    assert.equal(ownScene(s, 0), false)
    assert.equal(ownScene(s, 1), false)
    assert.equal(tablePeer(s, 0), null)
    assert.equal(besidePeer(s, 1), 0)
    assert.equal(besidePeer(s, 0), 1)
    assert.equal(besidePeer(s, -1), null)
    const state = watchState(w, s)
    assert.deepEqual(state, watchState(w, raw))
    const shot = directShot(state)
    assert.deepEqual(
      shot.cast.map((p) => [p.id, p.pose]),
      [
        [1, 'meet'],
        [0, 'receive'],
      ],
    )
    assert.equal(shot.meetingPose, s.peerGift)
    const svg = meetArt(state, { id: 'film' })
    assert.doesNotMatch(svg, /meet-myself|meet-other|回礼/)
    const [left, right] = svg.slice(svg.indexOf('class="meet-maker"')).split('class="meet-recipient"')
    assert.equal(left.includes('meet-parcel'), s.peerGift === 'decline')
    assert.equal(right.includes('meet-parcel'), s.peerGift === 'take')
    assert.equal(right.includes('meet-thanks'), s.peerGift === 'decline')
    const material = new T.MeshLambertMaterial()
    for (const p of shot.cast) {
      const { root, animate } = makePerson(material, p.look, p.pose, shot)
      animate(meetingStill[s.peerGift])
      assert.equal(!!root.children[1], p.id === (s.peerGift === 'take' ? 0 : 1))
      removePerson(root)
    }
    material.dispose()
  }
  assert.deepEqual(w, before)
  markFrame(r, 0, offers[0].id, w)
  advance(w, 365 * DAY)
  const copy = await restored(w, r)
  assert.deepEqual(savedFilmMark(copy, 0, offers[0].id), offers[0])
  for (const frame of offers) {
    assert.ok(!copy.events.some((e) => e.id === frame.id))
    assert.equal(visibleEvents(copy, 'all').filter((e) => e.id === frame.id).length, 1)
    for (const owner of [0, 1])
      assert.deepEqual(
        programme(copy, owner).offers.find((e) => e.id === frame.id),
        frame,
      )
    assert.equal(sceneAt(copy, frame.id), null)
  }
  assert.deepEqual(copy.me.known, [])
  assert.deepEqual(r.log, [])
})

test('不完整的一对、错误的回应、未拍到的礼物和涉及本人的场景都不能补成两位朋友的表演', () => {
  const { w } = start()
  advance(w, 7917)
  const e = w.events[0]
  for (const changes of [
    { peerGift: 'take' },
    { peerGift: 'constructor' },
    { peerGift: null },
    { item: null },
    { actor: e.target },
    { id: 0 },
    { target: e.actor },
    { participants: [e.actor] },
    { participants: [e.target, e.actor] },
    { kind: 'message' },
    { shot: { ...e.shot, activity: '讲故事' } },
    { place: '住处', shot: { ...e.shot, place: '住处' } },
    ...[-1, 2, 8].map((id) => ({
      shot: { ...e.shot, people: [e.actor, id] },
      participants: [e.actor, id],
      target: id,
    })),
  ]) {
    assert.equal(filmFrame(w, e.actor, { ...e, ...changes }), null)
  }
  const frame = filmFrame(w, e.actor, e)
  const state = watchState(w, frame)
  const [left, right] = state.people
  for (const change of [
    { mode: 'play' },
    { meetingPose: 'take' },
    { peerGift: 'take' },
    { people: [left] },
    { people: [left, left] },
    { people: [right, left] },
    { people: [left, { ...right, id: -1 }] },
    { people: [left, { ...right, place: '住处' }] },
    { direction: { ...state.direction, id: null } },
  ]) {
    assert.equal(meetArt({ ...state, ...change }), '')
    assert.equal(directShot({ ...state, ...change }).action, 'idle')
  }
})

test('二次留存按送礼方向分开，每边留下第一次收、第一次没收和近两次，重复整理不挤掉别人的片段', () => {
  const { w } = start()
  advance(w, 12 * DAY)
  const [no, yes] = w.events.filter((e) => e.peerGift).reverse()
  const archive = {}
  for (const [i, source] of [no, no, no, yes, no, yes, no, yes].entries()) {
    retainOffer(archive, { ...source, id: i + 1 })
    retainOffer(archive, {
      ...source,
      id: 100 + i,
      actor: 0,
      target: 1,
      participants: [0, 1],
      shot: { ...source.shot, people: [0, 1] },
    })
  }
  assert.deepEqual(
    archive.offerArchive['1/0'].map((e) => e.id),
    [1, 4, 7, 8],
  )
  assert.deepEqual(
    archive.offerArchive['0/1'].map((e) => e.id),
    [100, 103, 106, 107],
  )
  assert.equal(new Set(Object.values(archive.offerArchive).flat()).size, 8)
})

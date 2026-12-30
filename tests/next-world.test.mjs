import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  INTERESTS, OPPORTUNITIES, PLACES, createWorld, advance, act, visibleEvents, sceneAt, who,
} from '../next/world.js'

const day = 1440
const traits = {
  social: 63, abstraction: 46, empathy: 62, order: 61, risk: 52, persistence: 57, autonomy: 47, novelty: 61,
}
const cp = {
  // Daytime contact fixtures start after even the latest scheduled wake-up.
  name: '微蓝', date: '2024-02-28', startMinute: 600, island: '第一座岛', type: 'ESFJ', traits,
  interests: ['木工', '阅读'], values: ['助人', '好奇'],
  memories: [{ date: '2023-01-01', title: '私藏旧门票', meaning: '蓝色柜子的第七格' }],
}
const starts = OPPORTUNITIES.map((opportunity, i) => ({ island: '岛' + i, name: '甲' + i, opportunity }))
const fresh = (seed = 42, count = 3, change = {}) => createWorld({ ...cp, ...change }, starts.slice(0, count), seed)
const roundTrip = w => JSON.parse(JSON.stringify(w))
function perform(w, type, args = {}) {
  const r = act(w, { type, ...args })
  assert.ok(r.ok, type + ' / ' + r.message)
  return r
}
function meet(w) {
  perform(w, 'travel', { island: w.people[0].island })
  perform(w, 'greet', { target: 0 })
}
function physicalObjects(w) {
  return [
    ...w.me.bag, ...w.landmarks,
    ...w.people.flatMap(p => [...p.bag, ...p.shelf, ...(p.series ? [p.series.item] : [])]),
  ]
}

test('同一份过去有独立副本，相同机会不锁定职业，每个自己在零分钟已经作出决定', () => {
  const branch = starts.slice(0, 8).map(s => ({ ...s, opportunity: OPPORTUNITIES[1] }))
  const w = createWorld(cp, branch)
  assert.equal(w.min, 0)
  assert.equal(w.startMinute, cp.startMinute)
  assert.equal(w.people.length, 8)
  assert.equal(w.me.id, -1)
  assert.equal(w.islands.length, new Set(w.islands).size)
  assert.deepEqual(w.me.known, [])
  assert.equal(w.people[0].place, '码头')
  for (const p of w.people) {
    assert.deepEqual(p.traits, cp.traits)
    assert.deepEqual(p.interests, cp.interests)
    assert.deepEqual(p.values, cp.values)
    assert.equal(p.island, p.location)
    assert.ok(p.activity && p.goal && p.nextAt > 0)
    const first = visibleEvents(w, p.id).find(e => e.kind === 'opportunity')
    assert.equal(first.at, 0)
    assert.ok(first.detail.includes(p.opportunity))
    assert.ok(first.reason.includes('私藏旧门票'))
    assert.equal(sceneAt(w, first.id), null)
  }
  assert.ok(new Set(w.people.map(p => p.project.theme)).size > 1)
  w.people[0].traits.social = 0
  w.people[0].interests.length = 0
  w.checkpoint.memories[0].title = '另一件事'
  assert.deepEqual(w.people[1].traits, cp.traits)
  assert.deepEqual(w.people[1].interests, cp.interests)
  assert.equal(cp.memories[0].title, '私藏旧门票')
  assert.throws(() => fresh(42, 1))
  assert.throws(() => createWorld(cp, [...branch, starts[0]]))
  assert.throws(() => createWorld(cp, [starts[0], starts[0]]))
  assert.throws(() => fresh(42, 2, { startMinute: day }))
})

test('逐帧、跨午夜、整段离线和中途读档都走过相同的约定与人生', () => {
  for (const [seed, startMinute] of [[3, 0], [41, 480], [902, 1439]]) {
    const w = fresh(seed, 5, { startMinute })
    if (w.people[0].sleeping) {
      perform(w, 'travel', { island: w.people[0].island })
      perform(w, 'seek')
    } else meet(w)
    perform(w, 'invite', { target: 0 })
    if (w.me.appointments[0]?.status === 'pending') perform(w, 'accept', { target: 0 })
    perform(w, 'travel', { island: w.people[1].island })
    perform(w, 'seek')
    perform(w, 'write', { target: 1, text: '记得那天吗？' })
    perform(w, 'invite', { target: 1, at: 45 })
    let split = roundTrip(w)
    for (let k = 0; k < 500; k++) advance(split, 1)
    for (const span of [0, 1, 27, 503, 4001, 19119]) {
      split = roundTrip(split)
      advance(split, span)
      visibleEvents(split, 'all')
      who(split, 1)
      sceneAt(split, split.seq, 0)
    }
    assert.equal(advance(w, split.min), w)
    assert.deepEqual(w, split)
    assert.deepEqual(w, roundTrip(w))
  }
  const w = fresh()
  for (const m of [-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) assert.throws(() => advance(w, m))
  assert.equal(w.min, 0)
})

test('凌晨抵达允许所有人睡觉，任何编号都不用在码头等候。署名卡仍可供本人发现', () => {
  for (let seed=1;seed<=64;seed++) {
    const w=fresh(seed,8,{ startMinute:120 })
    assert.ok(w.people.every(p=>p.place==='住处' && p.sleeping && p.nextAt>0))
    const target=seed%8
    perform(w,'travel',{ island:w.people[target].island })
    assert.equal(act(w,{ type:'greet',target }).ok,false)
    assert.deepEqual(w.me.known,[])
    perform(w,'seek')
    assert.deepEqual(w.me.known,[target])
    assert.equal(who(w,target).place,'')
    assert.equal(w.people[target].sleeping,true)
    advance(w,Math.max(...w.people.map(p=>p.nextAt)))
    assert.ok(w.people.every(p=>!p.sleeping))
  }
})

test('镜头回放与人物可见性分离，旁观不能传递秘密、地点或未公开的因果链', () => {
  const w = fresh()
  const untouched = roundTrip(w)
  assert.equal(who(w, 0), null)
  assert.deepEqual(visibleEvents(w).map(e => e.actor), [-1])
  const clips = visibleEvents(w, 'all')
  const opening = clips.find(e => e.actor === 0)
  assert.equal(sceneAt(w, opening.id), null)
  opening.shot.people.push(-1)
  opening.participants.push(-1)
  opening.detail = '改动镜头副本'
  assert.deepEqual(w, untouched)
  perform(w, 'travel', { island: w.people[0].island })
  perform(w, 'seek')
  assert.deepEqual(w.me.known, [0])
  assert.ok(who(w, 0).activity)
  assert.equal(who(w, 0).goal, '')
  assert.equal(who(w, 1), null)
  assert.equal(who(w, -1, 0), null)
  perform(w, 'write', { target: 0, text: '还记得我们的荧光铅笔吗？' })
  assert.ok(visibleEvents(w).some(e => e.kind === 'message' && e.actor === 0 && e.detail.includes('私藏旧门票')))
  perform(w, 'travel', { island: w.me.home })
  assert.equal(who(w, 0).location, '')
  assert.equal(who(w, 0).place, '')
  assert.equal(who(w, 0).activity, '')
  advance(w, day * 12)
  assert.ok(!JSON.stringify(visibleEvents(w, 1)).includes('荧光铅笔'))
  assert.ok(!JSON.stringify(w.events.filter(e => e.visibility === 'public')).includes('私藏旧门票'))
  assert.ok(!JSON.stringify(w.notices).includes('第七格'))
  assert.equal(sceneAt(w, opening.id), null)
  for (const viewer of [-1, 0, 1, 2, 'all']) {
    const visible = visibleEvents(w, viewer)
    const ids = new Set(visible.map(e => e.id))
    assert.ok(visible.every(e => e.cause === null || ids.has(e.cause)))
    for (const clip of visible.slice(0, 12)) assert.deepEqual(sceneAt(w, clip.id, viewer), clip)
  }
})

test('本人没有给他人下命令的接口，越权、失效和异地的操作不得产生记录', () => {
  const w = fresh()
  const invalid = action => {
    const before = roundTrip(w)
    assert.equal(act(w, action).ok, false)
    assert.deepEqual(w, before)
  }
  for (const action of [
    null, { type: 'decide', target: 0 }, { type: 'travel', place: '电台', actor: 0 },
    { type: 'travel', island: starts[0].island, place: '住处' }, { type: 'greet', target: 0 },
    { type: 'give', target: 0, item: 1 }, { type: 'invite', target: 0 }, { type: 'write', target: 0, text: '你好' },
    { type: 'write', target: '0', text: '你好' }, { type: 'seek' }, { type: 'post', text: '广播' },
    { type: 'setGoal', target: -1, text: '改目标' },
  ]) invalid(action)
  meet(w)
  invalid({ type: 'invite', target: 0, at: 0 })
  invalid({ type: 'accept', target: 0 })
  invalid({ type: 'write', target: 0, text: '   ' })
  perform(w, 'travel', { place: '灯塔' })
  invalid({ type: 'give', target: 0, item: 1 })
  invalid({ type: 'greet', target: 0 })
})

test('材料唯一，制作消耗原物，不同地点可以找材料，同一地点每天一次', () => {
  const w = fresh()
  perform(w, 'collect')
  const input = w.me.bag[0]
  assert.equal(input.kind, 'material')
  assert.equal(act(w, { type: 'collect' }).ok, false)
  perform(w, 'make', { item: String(input.id) })
  const finished = w.me.bag[0]
  assert.equal(finished.source, input.id)
  assert.equal(finished.maker, -1)
  assert.equal(act(w, { type: 'make', item: input.id }).ok, false)
  assert.ok(!physicalObjects(w).some(i => i.id === input.id))
  perform(w, 'travel', { place: '菜园' })
  perform(w, 'collect')
  advance(w, day)
  perform(w, 'collect')
  assert.equal(w.me.bag.filter(i => i.kind === 'material').length, 2)
})

test('赠出的木料实际进入对方的工作与跨周展品，岛上留下他人可发现的实物', () => {
  // Follow the gift across independent circumstances. No particular person
  // is obliged to put a piece on display.
  let exhibited = 0, declined = 0
  for(let seed=0;seed<32;seed++){
    const w=fresh(seed)
    if(w.people[0].project.theme!=='木工')continue
    const p = w.people[0]
    assert.equal(p.project.theme, '木工')
    perform(w, 'travel', { place: '工坊' })
    perform(w, 'collect')
    const material = w.me.bag[0]
    meet(w)
    const oldTrust = p.relationships[-1].trust
    const gift = perform(w, 'give', { target: 0, item: material.id })
    assert.equal(p.relationships[-1].trust, oldTrust)
    if (gift.outcome === 'declined') {
      declined++
      assert.ok(w.me.bag.includes(material))
      assert.equal(material.owner, -1)
      assert.ok(!p.bag.includes(material))
      continue
    }
    assert.equal(gift.outcome, 'accepted')
    assert.equal(material.owner, 0)
    assert.ok(!w.me.bag.some(i => i.id === material.id))
    assert.equal(act(w, { type: 'give', target: 0, item: material.id }).ok, false)
    advance(w, 20 * day)
    const site = w.landmarks.find(i => i.maker === 0 && i.source === material.id)
    if (!site) continue
    exhibited++
    assert.deepEqual(p.relationships[-1].usedThemes, ['木工'])
    assert.ok(site.openedAt - site.at >= 9 * day)
    assert.ok(!physicalObjects(w).some(i => i.id === material.id))
    const ids = physicalObjects(w).map(i => i.id)
    assert.equal(ids.length, new Set(ids).size)
    perform(w, 'travel', { island: site.island, place: site.place })
    const found = visibleEvents(w).find(e => e.kind === 'discovery' && e.item === site.id)
    assert.ok(found.detail.includes(site.name))
    perform(w, 'collect')
    assert.equal(w.me.bag[0].source, site.id)
  }
  assert.ok(exhibited>0 && declined>0)
})

test('同一邀请可能答应、拒绝或改约。改约和主动邀请都需要本人表态', () => {
  // Seed 42 now falls during a real open day. Keep this first case free.
  const w = fresh(0)
  meet(w)
  assert.equal(perform(w, 'invite', { target: 0 }).outcome, 'accepted')
  const first = w.me.appointments[0]
  const late = roundTrip(w)
  perform(late, 'travel', { place: '灯塔' })
  advance(w, first.at)
  assert.equal(w.me.appointments.length, 0)
  assert.ok(visibleEvents(w).some(e => e.verb === '如约相见'))
  advance(late, first.at + 30)
  assert.equal(late.people[0].relationships[-1].missed, 1)
  assert.ok(late.people[0].relationships[-1].trust < w.people[0].relationships[-1].trust)
  const free = fresh(42, 2, { traits: { ...traits, social: 0, empathy: 0, autonomy: 100 } })
  meet(free)
  assert.equal(perform(free, 'invite', { target: 0 }).outcome, 'declined')
  assert.equal(free.me.appointments.length, 0)
  const change = fresh(3)
  meet(change)
  assert.equal(perform(change, 'invite', { target: 0 }).outcome, 'countered')
  const rescheduled = change.me.appointments[0]
  assert.equal(rescheduled.status, 'pending')
  const no = roundTrip(change)
  perform(no, 'decline', { target: 0 })
  assert.equal(no.me.appointments.length, 0)
  perform(change, 'accept', { target: 0 })
  advance(change, rescheduled.at + 5)
  assert.ok(rescheduled.arrived)
  perform(change, 'travel', { place: rescheduled.place, island: rescheduled.island })
  assert.equal(change.me.appointments.length, 0)
  assert.ok(visibleEvents(change).some(e => e.verb === '如约相见'))
  const spontaneous = fresh(1)
  meet(spontaneous)
  for (let k = 0; k < 9 * day && !spontaneous.me.appointments.length; k += 10) advance(spontaneous, 10)
  assert.equal(spontaneous.me.appointments[0]?.status, 'pending')
  assert.ok(visibleEvents(spontaneous).some(e => e.kind === 'meeting' && e.actor === 0))
})

test('异地通信等待投递，睡眠中的自己醒后再回信，也不会在梦里接受邀请', () => {
  const w = fresh(7, 2, { startMinute: 5 })
  const p = w.people[1]
  assert.ok(p.sleeping)
  perform(w, 'travel', { island: p.island })
  perform(w, 'seek')
  const text = '以前你还记得什么？'
  perform(w, 'write', { target: 1, text })
  assert.equal(perform(w, 'invite', { target: 1 }).outcome, 'sent')
  advance(w, p.nextAt - 1)
  assert.ok(!visibleEvents(w).some(e => e.actor === 1))
  advance(w, 1)
  assert.ok(!p.sleeping)
  assert.ok(visibleEvents(w).some(e => e.kind === 'message' && e.actor === 1))
  assert.ok(visibleEvents(w).some(e => e.kind === 'meeting' && e.actor === 1))
  assert.ok(w.me.appointments.every(a => a.at > w.min))
})

test('八个维度都参与选择。同种子对照按实际行动比较，不比较性格标签', () => {
  const indicators = {
    social: w => w.events.filter(e => e.kind === 'social').length,
    abstraction: w => w.events.filter(e => e.verb === '推敲方案').length,
    empathy: w => w.events.filter(e => e.verb === '一起想办法').length,
    order: w => w.events.filter(e => e.verb === '打理住处').length,
    risk: w => w.events.filter(e => e.verb === '遇到难处').length,
    persistence: w => w.people.reduce((n, p) => n + p.completed, 0),
    autonomy: w => -w.events.filter(e => e.kind === 'social').length,
    novelty: w => w.people.reduce((n, p) => n + Object.values(p.skills).filter(Boolean).length, 0),
  }
  for (const [axis, measure] of Object.entries(indicators)) {
    const [lo, hi] = [0, 100].map(value => {
      let total=0
      // Compare both extremes in the very same set of calendars. A small
      // number of encounters in a single world can easily produce a tie.
      for(let seed=0;seed<12;seed++){
        const w = fresh(seed, 8, { traits: { ...traits, [axis]: value } })
        total+=measure(advance(w, 9 * day))
      }
      return total
    })
    assert.ok(hi > lo, axis + ' / ' + lo + ' → ' + hi)
  }
})

test('电台可影响路线，只有听到广播且愿意出发的人会来，旁观和广播都不把陌生人变成联系人', () => {
  const w = fresh(0, 8)
  perform(w, 'travel', { place: '电台' })
  const quiet = roundTrip(w)
  perform(w, 'post', { text: '今天电台开着，欢迎来坐坐。', beacon: true })
  const broadcast = w.events[0]
  advance(w, 3 * day)
  advance(quiet, 3 * day)
  const visitors = w.events.filter(e => e.verb === '循着广播来访')
  const listeners = w.events.filter(e => e.verb === '听到一段广播')
  assert.ok(visitors.length > 0 && visitors.length < listeners.length)
  assert.ok(!quiet.events.some(e => e.verb === '循着广播来访'))
  for (const visit of visitors) {
    const heard = listeners.find(e => e.id === visit.cause)
    assert.equal(heard.actor, visit.actor)
    assert.equal(heard.cause, broadcast.id)
    assert.ok(heard.at < visit.at)
    assert.equal(visit.island, w.me.home)
  }
  assert.deepEqual(w.me.known, [])
  assert.ok(!visibleEvents(w).some(e => e.actor >= 0))
})

test('社会关系来自同地相遇，实际交换的物品保持作者和独一的去向', () => {
  const w = fresh(42, 3)
  advance(w, 20 * day)
  const gatherings = w.events.filter(e => e.kind === 'social')
  assert.ok(gatherings.length)
  const exchange = gatherings.find(e => e.item != null)
  assert.ok(exchange)
  const copies = physicalObjects(w).filter(i => i.id === exchange.item)
  assert.equal(copies.length, 1)
  assert.equal(copies[0].maker, exchange.actor)
  assert.equal(copies[0].owner, exchange.target)
  for (const e of gatherings) {
    assert.deepEqual(e.participants, [e.actor, e.target])
    assert.equal(e.visibility, 'shared')
    assert.ok(e.place !== '住处' && PLACES.includes(e.place))
    assert.deepEqual(e.shot.people, e.participants)
    assert.ok(w.people[e.actor].relationships[e.target].meetings >= 1)
    assert.ok(w.people[e.target].relationships[e.actor].meetings >= 1)
    assert.equal(sceneAt(w, e.id), null)
    assert.ok(sceneAt(w, e.id, e.target))
  }
})

test('闰日纪念留给本人，私密文字不会出现在可回看的活动正文或公开笔记中', () => {
  const w = fresh(91, 4, {
    memories: [{ date: '2020-02-29', title: '不公开的纪念日', meaning: '把一只纸鹤折起来' }],
  })
  advance(w, day * 2)
  for (const p of w.people) {
    const anniversary = visibleEvents(w, p.id).find(e => e.verb === '记起一个日子')
    assert.equal(Math.floor((anniversary.at + w.startMinute) / day), 1)
    assert.ok(anniversary.reason.includes('纸鹤'))
    assert.ok(!anniversary.detail.includes('纸鹤'))
    assert.equal(sceneAt(w, anniversary.id), null)
  }
  assert.ok(!JSON.stringify(w.notices).includes('纪念日'))
})

test('完整一年仍有连续的新日程，存储上限、唯一编号、实体归属与最初镜头均保持', () => {
  const w = fresh(4201781, 8)
  const earliest = visibleEvents(w, 'all').find(e => e.actor === 7)
  advance(w, 365 * day)
  assert.equal(w.min, 365 * day)
  assert.ok(w.seq > 30000)
  assert.equal(w.events.length, 1400)
  assert.ok(w.personal.length <= 160 && w.milestones.length <= 192 && w.origins.length === 8)
  assert.ok(w.notices.length <= 32 && w.landmarks.length <= (PLACES.length - 1) * w.people.length)
  const scenes = visibleEvents(w, 'all')
  assert.ok(scenes.every((e, i) => !i || e.id < scenes[i - 1].id && e.at <= scenes[i - 1].at))
  assert.ok(scenes.every(e => !e.cause || e.cause < e.id))
  assert.deepEqual(sceneAt(w, earliest.id, 'all'), earliest)
  assert.deepEqual(w.me.known, [])
  const items = physicalObjects(w)
  assert.equal(new Set(items.map(i => i.id)).size, items.length)
  for (const p of w.people) {
    assert.ok(p.nextAt > w.min)
    assert.ok(p.energy >= 0 && p.energy <= 100 && p.mood >= 0 && p.mood <= 100)
    assert.ok(p.bag.length <= 8 && p.shelf.length <= 12 && p.memory.length <= 32 && p.seenDisplays.length <= 32)
    assert.ok(p.bag.every(i => i.owner === p.id))
    assert.ok(p.completed > 0 && p.displays > 0)
    assert.equal(Object.keys(p.skills).length, INTERESTS.length)
    assert.equal(Object.values(p.skills).reduce((a, b) => a + b), p.completed)
    assert.ok(p.project.progress <= p.project.target)
    assert.equal(new Set(p.project.steps).size, p.project.steps.length)
    assert.ok(p.project.steps.every(Boolean))
  }
  assert.deepEqual(w, roundTrip(w))
})

test('两个自己能商量回访。约定后即使读档，两人也要在次日实际同地才能记住见面', () => {
  const w = fresh(0, 8)
  for (let i = 0; i < 8 * day && !w.people.some(p => p.promise); i += 10) advance(w, 10)
  const plan = w.people.find(p => p.promise)?.promise
  assert.ok(plan)
  assert.deepEqual(w.people[plan.host].promise, w.people[plan.guest].promise)
  const offer = sceneAt(w, plan.source, plan.host)
  assert.equal(offer.verb, '约好回访')
  assert.equal(sceneAt(w, plan.source), null)
  const restored = roundTrip(w)
  advance(w, plan.at - w.min)
  advance(restored, plan.at - restored.min - 1)
  assert.ok(!restored.events.some(e => e.cause === plan.source && e.verb === '朋友如约来访'))
  advance(restored, 1)
  assert.deepEqual(restored, w)
  for (const id of [plan.host, plan.guest]) {
    assert.equal(w.people[id].location, plan.island)
    assert.equal(w.people[id].place, plan.place)
    assert.equal(w.people[id].promise, null)
  }
  const gatherings = w.events.filter(e => e.cause === plan.source && e.verb === '朋友如约来访')
  assert.equal(gatherings.length, 1)
  assert.equal(gatherings[0].at, plan.at)
  assert.ok(gatherings[0].detail.includes(plan.title))
  assert.deepEqual(w.me.known, [])
})

test('主动邀请中的回礼来自对方真正做过的作品，离开对方背包并保留作者', () => {
  let returning=0
  for(let seed=0;seed<12;seed++){
    const w=fresh(seed)
    meet(w)
    const offered = perform(w, 'give', { target: 0, item: w.me.bag[0].id })
    if (offered.outcome === 'declined') {
      assert.equal(w.me.bag[0].maker,-1)
      assert.equal(w.people[0].relationships[-1].receivedGift,undefined)
      continue
    }
    // Wait for an actual invitation while the author still has work to give.
    // Exact clock times depend on the day's plans and the berth they chose.
    while (w.min<20*day && !(w.me.appointments.length && w.people[0].bag.some(i=>i.kind==='work'&&i.maker===0))) {
      advance(w,20)
    }
    const plan = w.me.appointments[0]
    if(!plan)continue
    assert.equal(plan.status, 'pending')
    perform(w, 'accept', { target: 0 })
    perform(w, 'travel', { island: plan.island, place: plan.place })
    // A maker can finish another piece between the invitation and the date.
    advance(w, plan.at - w.min - 1)
    const priorBag = roundTrip(w.people[0].bag)
    advance(w, 1)
    assert.equal(w.me.bag.length, 0, '见面不会替我收下回礼')
    const visit = w.me.relationships[0].visit
    if(!visit?.offer)continue
    const offeredId = visit.offer.item
    assert.ok(w.people[0].bag.some(i=>i.id===offeredId && i.owner===0))
    perform(w, 'takeReturn', {target:0,visit:visit.id,item:offeredId})
    const gift = w.me.bag[0]
    assert.equal(gift.id,offeredId)
    returning++
    assert.equal(gift.maker, 0)
    assert.equal(gift.owner, -1)
    assert.ok(priorBag.some(i => i.id === gift.id && i.owner === 0))
    assert.equal(physicalObjects(w).filter(i => i.id === gift.id).length, 1)
    const thanks = visibleEvents(w).find(e => e.item === gift.id && e.verb === '递出一份回礼')
    assert.equal(sceneAt(w, thanks.cause).verb, '如约相见')
  }
  assert.ok(returning>0 && returning<12)
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blank } from '../next/origin.js'
import { startRecord, baseWorld, intervene, pack, parseRecord, restore } from '../next/vault.js'
import { sceneAt, visibleEvents, DAY } from '../next/events.js'
import { act, advance } from '../next/world.js'
import { considerGift } from '../next/gifts.js'
import { bond } from '../next/social.js'

const epoch = Date.UTC(2026, 11, 30, 8)
function route(seed, options = {}) {
  const d = {
    ...blank(epoch),
    name: '白桃',
    date: '2024-06-01',
    startMinute: 600,
    count: 2,
    interests: ['木工'],
    overrides: { autonomy: 20, empathy: 70, social: 90 },
    custom: true,
    ...options,
  }
  const r = startRecord(d, epoch, seed)
  const w = baseWorld(r)
  const run = (type, fields = {}) => {
    const answer = intervene(r, w, { type, ...fields })
    assert.ok(answer.ok, answer.message)
    return answer
  }
  return { w, r, p: w.people[0], run }
}

test('真的用上了我给的那一截木头，才会记起来源。愿意的话以后可以写来告诉我', async () => {
  const { w, r, p, run } = route(1)
  run('travel', { place: '工坊' })
  run('collect')
  const input = w.me.bag[0]
  run('travel', { island: p.island, place: '码头' })
  run('greet', { target: 0 })
  const b = p.relationships[-1]
  const old = b.trust
  assert.equal(run('give', { target: 0, item: input.id }).outcome, 'accepted')
  const given = w.events[0]
  assert.equal(b.trust, old)
  assert.ok(!b.usedGift && !b.usedThemes)
  assert.equal(input.owner, p.id)
  assert.ok(p.bag.includes(input))
  assert.equal(p.project.input, null)
  const before = pack(r, w, epoch)
  advance(w, DAY)
  const used = w.events.find((e) => e.kind === 'project' && e.cause === given.id && e.item === input.id)
  assert.ok(used)
  assert.match(used.detail, /白桃带来的一截松木/)
  assert.deepEqual(b.usedThemes, ['木工'])
  assert.equal(b.trust, old + 3)
  assert.equal(sceneAt(w, used.id), null)
  assert.equal(sceneAt(w, used.id, 1), null)
  const news = visibleEvents(w).find((e) => e.actor === 0 && e.detail.includes('你带来的'))
  assert.ok(news && news.at >= used.at)
  assert.equal(news.cause, null)
  assert.equal(sceneAt(w, news.id, 0).cause, used.id)
  assert.ok(!p.bag.includes(input))
  assert.deepEqual(await restore(parseRecord(before, epoch), epoch + DAY * 60000), w)
  advance(w, 7 * DAY)
  assert.equal(
    visibleEvents(w).filter((e) => e.kind === 'message' && e.detail.includes('你带来的')).length,
    1,
  )
})

test('即便能派上用场也要先尊重想一个人待会儿的请求。物件保留，日后仍可改变主意', () => {
  const { w, p, run } = route(3, { overrides: { autonomy: 95, social: 20, empathy: 50 } })
  run('travel', { place: '工坊' })
  run('collect')
  const item = w.me.bag[0]
  run('travel', { island: p.island, place: '码头' })
  assert.equal(run('greet', { target: 0 }).outcome, 'declined')
  const b = p.relationships[-1]
  const trust = b.trust
  assert.ok(b.aloneUntil > w.min)
  const answer = run('give', { target: 0, item: item.id })
  assert.equal(answer.outcome, 'declined')
  assert.match(answer.message, /自己待/)
  assert.equal(b.trust, trust)
  assert.equal(p.inspiration, null)
  assert.equal(item.owner, -1)
  assert.equal(b.receivedGift, undefined)
  assert.ok(w.me.bag.includes(item))
  const copy = structuredClone(w)
  copy.min = b.aloneUntil
  assert.doesNotMatch(considerGift(copy, copy.people[0], item).line, /自己待/)
})

test('每小时试送同款鲸尾书签。九间工坊、八位自己的一天不能用来买次日的约定', () => {
  let accepted = 0,
    refused = 0,
    unchanged = 0
  for (let seed = 1; seed <= 32; seed++) {
    const { w, p, run } = route(seed, { count: 8, startMinute: 591, overrides: { autonomy: 95 } })
    for (const island of w.islands) {
      if (island !== w.me.island) run('travel', { island, place: '码头' })
      run('travel', { island, place: '工坊' })
      run('collect')
      run('make', { item: w.me.bag[0].id })
      advance(w, 1)
    }
    run('travel', { island: p.island, place: '码头' })
    run('seek')
    const control = structuredClone(w)
    let took = 0
    for (let i = 0; i < 11; ++i) {
      if (p.location === p.island && p.place !== '住处') {
        if (p.location !== w.me.island || p.place !== w.me.place) {
          const where = { island: p.location, place: p.place }
          run('travel', where)
          assert.ok(act(control, { type: 'travel', ...where }).ok)
        }
        if (w.me.relationships[0].firstMet == null) {
          run('greet', { target: 0 })
          assert.ok(act(control, { type: 'greet', target: 0 }).ok)
        }
        const item = w.me.bag.find((x) => x.theme === '木工')
        // A nod doesn't introduce us. Evaluate initial trust on a copy,
        // without establishing the missing relationship in the actual run.
        const trust = p.relationships[-1]?.trust ?? bond(w, structuredClone(p), -1).trust
        const answer = run('give', { target: 0, item: item.id })
        assert.equal(trust, p.relationships[-1].trust)
        if (answer.outcome === 'accepted') {
          assert.equal(item.owner, 0)
          accepted++
          took++
        } else {
          assert.ok(w.me.bag.includes(item))
          refused++
        }
      }
      advance(w, 60)
      advance(control, 60)
    }
    assert.ok(took <= 1)
    assert.ok(p.relationships[-1].trust < 100)
    const ask = (world) =>
      act(world, { type: 'invite', target: 0, at: world.min + 12 * 60, island: '南栖', place: '海边' })
        .outcome
    if (ask(w) === ask(control)) unchanged++
  }
  assert.ok(accepted > 0 && refused > accepted)
  assert.ok(unchanged >= 30)
})

test('重复问候不叠加关系，物品在架上也能认出它已经有了。新复制的同款没有第二次抽签', () => {
  const { w, p, run } = route(1)
  run('travel', { island: p.island, place: '码头' })
  run('greet', { target: 0 })
  const source = w.me.bag[0]
  const choice = considerGift(w, p, source)
  assert.deepEqual(considerGift(w, p, { ...source, id: 9876 }), choice)
  const old = p.relationships[-1].trust
  advance(w, 180)
  if (p.place === '住处') advance(w, 60)
  run('travel', { island: p.location, place: p.place })
  run('greet', { target: 0 })
  assert.equal(p.relationships[-1].trust, old)
  const duplicate = structuredClone(w)
  duplicate.people[0].shelf.push({ ...source, id: 11111, owner: p.id })
  assert.match(considerGift(duplicate, duplicate.people[0], source).line, /已经有/)
})

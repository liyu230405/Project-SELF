import test from 'node:test'
import assert from 'node:assert/strict'
import { sample } from '../next/origin.js'
import { advance, who, visibleEvents } from '../next/world.js'
import { baseWorld, intervene, pack, parseRecord, restore, startRecord } from '../next/vault.js'
import { playState } from '../next/scenes.js'

const epoch = Date.UTC(2026, 11, 15, 10, 0)
const away = { type: 'stepAway', x: 0.1, z: 11.05 }
function arrange() {
  const draft = sample()
  draft.date = '2023-01-02'
  const r = startRecord(draft, epoch, 1)
  const w = baseWorld(r)
  const act = (a) => {
    const response = intervene(r, w, a)
    assert.ok(response.ok, response.message)
    return response
  }
  act({ type: 'travel', island: '南栖' })
  act({ type: 'greet', target: 0 })
  const invite = act({ type: 'invite', target: 0, at: 15, place: '码头' })
  assert.equal(invite.outcome, 'accepted')
  return { r, w, act }
}
function met(w) {
  return visibleEvents(w).filter((e) => e.verb === '如约相见' && e.participants.includes(0))
}

test('先约好码头再走开，不能隔空见面。返回同一地，等候中的对方才可能说上话', async () => {
  const absent = arrange()
  const present = arrange()
  absent.act(away)
  assert.deepEqual(playState(absent.w, false).away, { x: away.x, z: away.z })
  assert.equal(who(absent.w, 0).place, '')
  for (const action of [
    { type: 'give', target: 0, item: 1 },
    { type: 'greet', target: 0 },
    { type: 'seek' },
    { type: 'collect' },
    away,
  ])
    assert.equal(intervene(absent.r, absent.w, action).ok, false)
  for (const { w } of [present, absent]) advance(w, 15)
  assert.equal(met(present.w).length, 1)
  assert.equal(met(absent.w).length, 0)
  assert.equal(absent.w.me.appointments[0].arrived, true)
  const savedAt = epoch + 15 * 60000
  const r = parseRecord(pack(absent.r, absent.w, savedAt), savedAt)
  const later = await restore(r, epoch + 17 * 60000)
  advance(absent.w, 2)
  assert.deepEqual(absent.w, later)
  assert.ok(intervene(r, later, { type: 'travel', place: '码头' }).ok)
  assert.equal(met(later)[0].at, 17)
  assert.equal(later.me.away, undefined)
  assert.equal(who(later, 0).place, '码头')
  advance(absent.w, 30)
  assert.equal(met(absent.w).length, 0)
  assert.equal(absent.w.people[0].relationships[-1].missed, 1)
})

test('散步不等于进入电台。停留在途中时不能广播，也不能读出对方的实时状态', () => {
  const { r, w, act } = arrange()
  act({ type: 'travel', place: '电台' })
  act(away)
  assert.equal(intervene(r, w, { type: 'post', text: '我在电台外' }).ok, false)
  act({ type: 'travel', place: '电台' })
  act({ type: 'post', text: '现在进来了' })
  act(away)
  act({ type: 'travel', island: w.me.home })
  assert.equal(w.me.away, undefined)
  assert.equal(w.me.place, '码头')
  assert.equal(who(w, 0).activity, '')
})

test('离开地点的记录只接受一对有限坐标，不能凭此替另一位自己移动', () => {
  const { r, w } = arrange()
  const before = structuredClone(w)
  for (const a of [
    { ...away, x: NaN },
    { ...away, x: 17 },
    { ...away, z: '3' },
    { ...away, target: 0 },
    { type: 'stepAway' },
    { type: 'travel', place: '电台', x: 1, z: 2 },
  ]) {
    assert.throws(() => intervene(r, w, a))
    assert.throws(() => parseRecord(JSON.stringify({ ...r, log: [{ min: 0, action: a }] }), epoch))
  }
  assert.deepEqual(before, w)
})

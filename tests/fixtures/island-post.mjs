// A fictional letter to each of the other selves, one island every three minutes.
// Keep the same initial conditions across the pier and conversation studies.
import assert from 'node:assert/strict'
import { blank } from '../../next/origin.js'
import { baseWorld, startRecord, pack, restore, parseRecord, intervene } from '../../next/vault.js'
import { advance } from '../../next/world.js'

export const epoch = Date.UTC(2024, 5, 1, 9)
export const now = (w) => epoch + w.min * 60000
export function state(w, r) {
  const play = (type, values = {}) => {
    const result = intervene(r, w, { type, ...values })
    assert.ok(result.ok, result.message)
    return result
  }
  const refuse = (type, values = {}) => {
    const old = structuredClone(w)
    const n = r.log.length
    const result = intervene(r, w, { type, ...values })
    assert.equal(result.ok, false)
    assert.equal(r.log.length, n)
    assert.deepEqual(w, old)
  }
  const check = async () => {
    const raw = pack(r, w, now(w))
    const copy = await restore(parseRecord(raw, now(w)), now(w))
    assert.deepEqual(copy, w)
    assert.ok(!raw.includes('excerpt') && !raw.includes('clipping'))
  }
  return { r, w, play, refuse, check }
}

export function start(seed = 1, wood = false, visit = true, count = 2) {
  const d = { ...blank(epoch), name: '初冬', date: '2024-06-01', startMinute: 540, count }
  if (wood) {
    Object.assign(d, {
      interests: ['木工'],
      values: ['安稳', '亲密', '助人'],
      count: 4,
      custom: true,
      answers: { receiver: 1 },
      overrides: { social: 95, empathy: 94, autonomy: 15, novelty: 0, risk: 90, persistence: 50 },
    })
    for (const b of d.branches) b.opportunity = d.branches[0].opportunity
  }
  const r = startRecord(d, epoch, seed)
  const w = baseWorld(r)
  const story = state(w, r)
  if (visit) {
    for (const p of w.people) {
      story.play('travel', { island: p.island, place: '码头' })
      story.play('seek')
      story.play('write', { target: p.id, text: '我是初冬，写来问个好。' })
      advance(w, 3)
    }
    story.play('travel', { island: w.me.home, place: '码头' })
  }
  return story
}

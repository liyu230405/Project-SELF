// Paired runs. Use the same starting history in the two editions and let
// the schedule diverge after the first offer. No player interventions.
// node tools/checkpoint-offers.mjs [--full]
import assert from 'node:assert/strict'
import { blank } from '../next/origin.js'
import { baseWorld, startRecord } from '../next/vault.js'
import { advance } from '../next/world.js'
import { DAY } from '../next/events.js'
import { BREAD, OFFERS, useEdition } from '../next/editions.js'
import { filmedOffer } from '../next/offer-frame.js'

const epoch = Date.UTC(2026, 11, 30)
const seeds = process.argv.includes('--full') ? 24 : 3
const totals = {
  pairs: 0,
  days: 90,
  noOffer: 0,
  oldTransfers: 0,
  offered: 0,
  accepted: 0,
  declined: 0,
  againAfterNo: 0,
  acceptedAfterNo: 0,
  fullHands: 0,
  sameTitle: 0,
  visits: { take: { agreed: 0, declined: 0 }, decline: { agreed: 0, declined: 0 } },
}

function run(record, rules) {
  const w = baseWorld(record)
  useEdition(w, rules)
  const seen = new Set(),
    passed = new Set(),
    last = new Map(),
    accepted = new Map()
  let first = null
  for (let day = 0; day < totals.days; day++) {
    const start = w.seq
    advance(w, DAY)
    assert.ok(w.seq - start < w.events.length, 'Day skipped out of the observation window')
    const fresh = []
    for (const e of w.events) {
      if (e.id <= start) break
      fresh.push(e)
    }
    for (const e of fresh.reverse()) {
      if (e.verb !== '交换心意' && !e.peerGift) continue
      first ??= [e.at, e.actor, e.target, e.item, e.island, e.place]
      if (rules === BREAD) {
        assert.equal(e.verb, '交换心意')
        totals.oldTransfers++
        continue
      }
      const answer = filmedOffer(e)
      assert.ok(answer)
      assert.equal(e.visibility, 'shared')
      const pair = e.actor + '/' + e.target
      const trial = pair + '/' + e.item
      assert.equal(passed.has(trial), false, 'Same piece offered to someone who returned it')
      assert.equal(seen.has(e.item), false, 'Piece already left the maker')
      const second = last.get(pair) === 'decline'
      totals.offered++
      if (second) totals.againAfterNo++
      if (answer === 'take') {
        assert.ok(e.at - (accepted.get(pair) ?? -DAY) >= DAY)
        accepted.set(pair, e.at)
        seen.add(e.item)
        totals.accepted++
        if (second) totals.acceptedAfterNo++
      } else {
        totals.declined++
        passed.add(trial)
        if (e.detail.includes('已经拿不下')) totals.fullHands++
        if (e.detail.includes('同名')) totals.sameTitle++
      }
      last.set(pair, answer)
      const invitation = fresh.find((a) => a.cause === e.id && ['约好回访', '没约成'].includes(a.verb))
      if (invitation) {
        assert.deepEqual(invitation.participants, e.participants)
        totals.visits[answer][invitation.verb === '约好回访' ? 'agreed' : 'declined']++
      }
    }
    for (const p of w.people) {
      assert.ok(p.bag.length <= 8 && p.shelf.length <= 12)
      for (const b of Object.values(p.relationships)) assert.ok((b.keptWorks?.length ?? 0) <= 8)
    }
  }
  assert.ok(Object.values(w.offerArchive ?? {}).flat().length <= 4 * w.people.length * (w.people.length - 1))
  assert.deepEqual(w.me.known, [])
  return first
}

for (const count of [2, 8])
  for (const interests of [['木工', '绘画'], [], ['木工']]) {
    for (let seed = 1; seed <= seeds; seed++) {
      const draft = {
        ...blank(epoch),
        date: '2024-06-01',
        startMinute: 480,
        name: '台生',
        count,
        interests,
        custom: interests.length === 1,
      }
      if (draft.custom) for (const b of draft.branches) b.opportunity = draft.branches[0].opportunity
      const record = startRecord(draft, epoch, seed)
      const old = run(record, BREAD)
      const next = run(record, OFFERS)
      assert.deepEqual(next, old)
      if (!next) totals.noOffer++
      totals.pairs++
    }
  }
console.log(JSON.stringify(totals, null, 2))
for (const group of Object.values(totals.visits)) assert.ok(group.agreed > 0 && group.declined > 0)
assert.ok(totals.acceptedAfterNo > 0 && totals.fullHands > 0 && totals.sameTitle > 0)

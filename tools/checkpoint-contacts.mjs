// Run with Node. Fictional worlds only. No live saves, browser or wall-clock input.
// Report the number of invitations and actual mail over rotating event windows.
import assert from 'node:assert/strict'
import { DAY, sceneAt } from '../next/events.js'
import { sample } from '../next/origin.js'
import { act, advance, createWorld } from '../next/world.js'
import { baseWorld, intervene, pack, parseRecord, restore, startRecord } from '../next/vault.js'
import { breakStatus, recentBreak } from '../next/afterwork.js'
import { visitPause, mailPause } from '../next/letters.js'

const epoch = Date.UTC(2026, 11, 30)
const profiles = {
  middle: { social: 50, empathy: 50, autonomy: 50 },
  warm: { social: 85, empathy: 65, autonomy: 15 },
  quiet: { social: 20, empathy: 60, autonomy: 85 },
}

function recent(w, after) {
  const added = w.seq - after
  assert.ok(added <= w.events.length)
  return w.events
    .slice(0, added)
    .reverse()
    .filter((e) => e.actor >= 0 && e.target === -1 && ['meeting', 'message'].includes(e.kind))
}
function advanceInSteps(w, end, each) {
  while (w.min < end) {
    const before = w.seq
    advance(w, Math.min(end - w.min, 120))
    each(recent(w, before))
  }
}

// In these scenarios I neither propose nor sign a visit. A change of plan is
// a real delivery, but only the writer of a previously seen card can send it.
function invitations(summary, people) {
  const ledger = people.map(() => [])
  return (e) => {
    assert.doesNotMatch(e.detail, /没等到回复/)
    const cards = ledger[e.actor]
    if (e.meetingUpdate === 'withdrawn') {
      const last = cards.at(-1)
      assert.ok(last && !last.recalled && last.id === e.cause)
      last.recalled = true
      assert.match(e.detail, /不用答复/)
      summary.withdrawals++
    } else {
      assert.equal(e.meetingUpdate, undefined)
      assert.match(e.detail, /^想听听你对《/)
      assert.ok(cards.length < 2)
      cards.push({ id: e.id })
      summary.invites++
    }
  }
}

function encounter(traits, decline) {
  const totals = { invites: 0, withdrawals: 0, letters: 0, laterLetters: 0, daysWithFive: 0, peak: 0 }
  for (let seed = 0; seed < 12; seed++) {
    const people = Array.from({ length: 8 }, (_, i) => ({ name: '林' + i, island: '近海' + i }))
    const w = createWorld(
      { date: '2024-02-28', startMinute: 540, name: '星', island: '白湾', traits },
      people,
      seed,
    )
    const must = (a) => assert.ok(act(w, a).ok)
    for (const p of w.people) {
      must({ type: 'travel', island: p.island })
      must({ type: 'greet', target: p.id })
    }
    must({ type: 'travel', island: '白湾' })
    const days = Array(60).fill(0)
    const count = invitations(totals, w.people)
    advanceInSteps(w, 60 * DAY, (batch) => {
      for (const e of batch) {
        days[Math.min(59, Math.floor(e.at / DAY))]++
        if (e.kind === 'meeting') {
          count(e)
        } else {
          totals.letters++
          if (e.at >= 30 * DAY) totals.laterLetters++
        }
      }
      if (decline)
        for (const card of [...w.me.appointments]) {
          assert.equal(card.status, 'pending')
          must({ type: 'decline', target: card.target })
        }
    })
    totals.daysWithFive += days.filter((n) => n >= 5).length
    totals.peak = Math.max(totals.peak, ...days)
  }
  return totals
}

async function stress(mode) {
  const summary = { addressed: 0, invites: 0, withdrawals: 0, letters: 0, shared: 0, declined: 0, silent: 0 }
  for (let seed = 0; seed < 16; seed++) {
    const r = startRecord({ ...sample(), date: '2023-01-03', startMinute: 615, count: 8 }, epoch, seed)
    const w = baseWorld(r)
    const doIt = (type, fields = {}) => {
      const result = intervene(r, w, { type, ...fields })
      assert.ok(result.ok, result.message)
    }
    const sent = []
    for (const p of w.people) {
      const target = p.id
      advance(w, 1)
      doIt('travel', { place: '工坊' })
      doIt('collect')
      doIt('make', { item: w.me.bag.find((i) => i.kind === 'material').id })
      doIt('travel', { island: p.island })
      doIt('seek')
      if (p.location === p.island && p.place === '码头') doIt('give', { target, item: w.me.bag[0].id })
      doIt('travel', { place: '面包店' })
      doIt('sitDown', { work: recentBreak(w).work.source })
      doIt('askBreak', { target, seat: breakStatus(w, target).seat })
      const q = breakStatus(w, target).latest
      assert.equal(sceneAt(w, q.source, target), null)
      if (mode === 'forever') doIt('write', { target, text: '请不要再邀约。' })
      if (mode === 'quiet') doIt('write', { target, text: '先别打扰我。', intent: 'quiet' })
      if (mode === 'week') doIt('write', { target, text: '七天内请先不要联系我。', intent: 'space' })
      sent.push({ id: q.source, visit: visitPause(w, target), mail: mailPause(w, target) })
      summary.addressed++
    }
    const count = invitations(summary, w.people)
    advanceInSteps(w, 30 * DAY, (batch) => {
      for (const e of batch) {
        const channel = e.kind === 'meeting' ? 'visit' : 'mail'
        const pause = sent[e.actor][channel]
        assert.ok(!pause || (pause.until != null && e.at >= pause.until))
        if (channel === 'visit') {
          count(e)
        } else summary.letters++
      }
      if (mode === 'decline') for (const a of [...w.me.appointments]) doIt('decline', { target: a.target })
    })
    for (const [target, post] of sent.entries()) {
      const q = breakStatus(w, target).history.find((item) => item.source === post.id)
      assert.ok(q)
      if (post.mail) assert.equal(q.closed, 'pause')
      else if (q.answer?.where) summary.shared++
      else if (q.answer) summary.declined++
      else summary.silent++
    }
    if (seed < 2) {
      const date = epoch + w.min * 60000
      assert.deepEqual(await restore(parseRecord(pack(r, w, date), date), date), w)
    }
  }
  return summary
}

console.log('30 days / 16 worlds / 8 independent correspondents per world')
for (const mode of ['observe', 'forever', 'quiet', 'week', 'decline'])
  console.log(mode, JSON.stringify(await stress(mode)))
console.log('60 days / 12 worlds / 8 people met in person, no further contact except explicit declines')
for (const [name, traits] of Object.entries(profiles)) {
  for (const decline of [false, true])
    console.log(name, decline ? 'decline' : 'no answer', JSON.stringify(encounter(traits, decline)))
}

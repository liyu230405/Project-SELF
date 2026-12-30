import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { DAY } from '../next/events.js'
import { habitScore } from '../next/habits.js'
import { blank } from '../next/origin.js'
import { baseWorld, startRecord } from '../next/vault.js'
import { advance } from '../next/world.js'

const epoch = 1798617600000

// Follow the ordinary schedule. Asking for company is a decision, even
// if nobody comes. Use the actual outcome, never match a line of dialogue.
function nextPause(w) {
  const p = w.people[0]
  while (p.nextAt <= 7 * DAY) {
    const day = p.routine
    const paused = day.unwound
    const prior = p.lessons.slice()
    const seq = w.seq
    advance(w, p.nextAt - w.min)
    if (day !== p.routine || paused || !day.unwound) continue
    const lesson = p.lessons.find(l => l.id === 'unwind' && l.eventId > seq && l.direction === -1)
    const soughtCompany = day.company?.id === 'unwind' && day.company.at === w.min
    return { prior, lesson, soughtCompany, at: w.min }
  }
}

test('独处的真实体验能改变下回的选择，但换个座位本身不能证明是上一次体验造成的', () => {
  const draft = {
    ...blank(epoch), name: '溪桥', date: '2024-06-01', startMinute: 120, count: 2,
    interests: ['木工'], answers: { unwind: 3, reading: 3 },
  }
  let learned = false
  let switchedAnyway = false
  for (let seed = 1; seed <= 64 && !(learned && switchedAnyway); seed++) {
    const w = baseWorld(startRecord(draft, epoch, seed))
    const p = w.people[0]
    const initial = structuredClone(w.checkpoint)
    assert.ok(habitScore(p, 'unwind') < habitScore(p, 'reading'))
    for (let pause = nextPause(w); pause; pause = nextPause(w)) {
      const { lesson, prior } = pause
      if (!lesson || !lesson.delta) continue
      const event = w.events.find(e => e.id === lesson.eventId)
      assert.equal(event.actor, p.id)
      assert.equal(event.at, pause.at)

      // Restore only this person's preceding lesson history in the control.
      // Keep the work, difficulty, mood, fatigue and all other people intact.
      const other = structuredClone(w)
      const control = other.people[0]
      assert.deepEqual(control.lessons.filter(l => l.id !== 'unwind'), prior.filter(l => l.id !== 'unwind'))
      control.lessons = structuredClone(prior)
      assert.equal(habitScore(control, 'unwind'), lesson.before)
      assert.equal(habitScore(p, 'unwind'), lesson.after)
      const withLearning = structuredClone(w)
      const actual = nextPause(withLearning)
      const otherwise = nextPause(other)
      if (!actual?.soughtCompany || actual.at !== otherwise?.at) continue

      // A shift can already change an earlier open-day conversation. Use
      // only cases in which the next rest is the first action that can differ.
      const earlier = world => world.events.filter(e => e.at < actual.at)
      if (!isDeepStrictEqual(earlier(withLearning), earlier(other))) continue
      if (lesson.outcome === 'cost' && otherwise.lesson && !otherwise.soughtCompany) learned = true
      if (lesson.outcome === 'helped' && otherwise.soughtCompany) switchedAnyway = true
      assert.deepEqual(withLearning.checkpoint, initial)
      assert.deepEqual(other.checkpoint, initial)
      assert.deepEqual(withLearning.me.known, [])
    }
  }
  assert.ok(learned, '至少一回，独处的挫折改变了下一次去处')
  assert.ok(switchedAnyway, '至少一回，撤下独处带来的良好体验也仍会想找人')
})

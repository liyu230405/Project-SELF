import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inviteStatus, meet, talkAtCafe, meetingNow } from '../src/cross.js'
import { newSave, serialize, parseSave, branch } from '../src/storage.js'
import { advance, sampleCP, createWorld, checkpoint, lock } from '../src/sim.js'

function two() {
  const r = newSave(sampleCP(), { seed: 4201781 })
  const a = r.lines[0],
    b = branch(r, 353)
  for (const w of r.lines) {
    const p = w.people[0]
    p.energy = 90
    p.mood = 75
    p.activity = '画画'
  }
  return { r, a, b }
}
test('meeting is a two-way event without copying private text', () => {
  const { r, a, b } = two()
  a.papers.push({ title: 'private', body: 'not present in the café', at: 17 })
  assert.equal(inviteStatus(a, b), '')
  const m = meet(a, b)
  assert.equal(m.from, b.name)
  assert.equal(b.meeting.from, a.name)
  assert.equal(a.people[0].place, 'cafe')
  assert.equal(b.people[0].place, 'cafe')
  assert(!JSON.stringify(b).includes('not present in the café'))
  assert(!JSON.stringify(m).includes(a.cp.answers[0]))
  assert.throws(() => meet(a, b))
  assert.deepEqual(parseSave(serialize(r)).lines, r.lines)
  const n = a.posts.length
  for (const i of [0, 2, 1]) assert(talkAtCafe(a, i))
  assert.equal(a.posts.length, n + 1)
  assert.equal(talkAtCafe(a, 2), false)
  assert.equal(a.museum[0].category, '关于故乡')
  assert.deepEqual(parseSave(serialize(r)).lines, r.lines)
})
test('time expires across split steps and permissions are not shared', () => {
  const { r, a, b } = two()
  meet(a, b)
  const other = parseSave(serialize(r))
  advance(a, 89)
  assert(meetingNow(a))
  advance(a, 1)
  assert.equal(meetingNow(a), null)
  advance(other.lines[0], 90)
  assert.deepEqual(a, other.lines[0])
  assert.equal(talkAtCafe(a, 0), false)
  assert(meetingNow(b))
  advance(b, 180)
  assert(!meetingNow(b))
  assert.throws(() => meet(a, b))
})
test('visiting can be refused and is confined to the same past', () => {
  const { a, b } = two()
  const c = createWorld(checkpoint({ name: '其他人', date: '2024-06-10', answers: ['照片'] }))
  assert.throws(() => meet(a, c))
  b.people[0].activity = '睡觉'
  assert.match(inviteStatus(a, b), /睡觉/)
  b.people[0].activity = '清理'
  b.people[0].mood = 1
  assert.match(inviteStatus(a, b), /安静/)
  lock(b)
  assert.match(inviteStatus(a, b), /观察/)
})

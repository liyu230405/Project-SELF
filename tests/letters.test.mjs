import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sampleCP, advance, give, lock } from '../src/sim.js'
import { newSave, branch, change, openTime, serialize, parseSave } from '../src/storage.js'
import { sealMail, dueLetters, unopened, nextLetter } from '../src/letters.js'
import { letterViews } from '../src/postoffice.js'
const start = () => newSave(sampleCP(), { seed: 4201781 })
const reload = (r) => parseSave(serialize(r))
test('first mail depends on what happened to the boat that day', () => {
  const a = start(),
    b = start(),
    p = a.lines[0],
    q = b.lines[0]
  give(p, 0, 0)
  advance(p, 210)
  advance(q, 210)
  assert.equal(p.min, 21 * 60)
  assert.equal(q.boat.state, 'wait')
  assert.equal(unopened(p).length, 1)
  assert.match(unopened(p)[0].body, /你递过来/)
  assert.doesNotMatch(unopened(q)[0].body, /漂起来了|能下水/)
  assert.match(unopened(q)[0].body, /缺一颗铆钉/)
  advance(q, 1440)
  assert.equal(q.boat.state, 'self')
  assert.match(unopened(q)[0].body, /铜丝/)
})
test('a letter arrives at the exact minute and keeps its seal across a restart', () => {
  const r = start(),
    w = r.lines[0]
  advance(w, 17)
  const mail = sealMail(w, 'A', '秘密✉', 1)
  assert.equal(dueLetters(w).length, 0)
  assert.equal(nextLetter(w).key, mail.key)
  assert(!letterViews.mail({ w }).body.includes('秘密'))
  assert(!letterViews.readLetter({ w }, mail.key).body.includes('秘密'))
  const other = reload(r).lines[0]
  advance(other, 1439)
  assert(!dueLetters(other).some((x) => x.key === mail.key))
  advance(other, 1)
  assert.equal(nextLetter(other), undefined)
  assert(unopened(other).some((x) => x.key === mail.key))
  assert(letterViews.readLetter({ w: other }, mail.key).body.includes('秘密'))
  advance(w, 1440)
  assert.deepEqual(other, w)
})
test('private mail does not seed a new life or its public media', () => {
  const r = start(),
    w = r.lines[0],
    message = 'PRIVATE-NOTE-TEST'
  sealMail(w, '题目', message, 3)
  advance(w, 1440 * 8)
  assert(!JSON.stringify([w.news, w.posts, w.track, w.dms, w.museum, w.people]).includes(message))
  const x = branch(r, 238)
  assert(!JSON.stringify(x).includes(message))
  assert(reload(r).lines[0].letters.some((x) => x.body === message))
})
test('the post office preserves personal letters when rotating daily letters', () => {
  const r = start(),
    w = r.lines[0]
  for (let i = 0; i < 24; i++) assert(sealMail(w, '记事 ' + i, '今天', 30))
  assert(!sealMail(w, '25', '正文', 1))
  advance(w, 43200)
  advance(w, 43200)
  assert.equal(w.letters.length, 52)
  assert.equal(w.letters.filter((x) => x.owner === 'self').length, 24)
  assert.deepEqual(reload(r).lines[0], w)
})
test('letter entry validates delays, read-only lines and markup', () => {
  const r = start(),
    w = r.lines[0]
  assert(!sealMail(w, '', '正文', 1))
  assert(!sealMail(w, '标题', ' ', 1))
  assert(!sealMail(w, '标题', '正文', 0))
  const malicious = '<strong>unexpected markup</strong>'
  const mail = sealMail(w, malicious, malicious, 1)
  advance(w, 1440)
  assert(!letterViews.mail({ w }).body.includes(malicious))
  assert(!letterViews.readLetter({ w }, mail.key).body.includes(malicious))
  lock(w)
  assert(!sealMail(w, '标题', '正文', 1))
  assert(!letterViews.mail({ w, readOnly: true }).foot.includes('writeLetter'))
  mail.delivery = 1e7
  assert.throws(() => reload(r))
})
test('observation-only clocks advance even when another branch is paused', () => {
  const r = start(),
    w = r.lines[0],
    t = r.saved
  r.speed = 0
  r.away = false
  lock(w)
  assert.equal(openTime(r, t + 120000).used, 2)
  const player = branch(r, 1, t + 120000, sampleCP())
  assert.equal(change(r, 0, t + 360000).used, 4)
  assert.equal(w.min, 1056)
  assert.equal(change(r, 1, t + 600000).used, 0)
  assert.equal(player.min, 1050)
  assert.equal(r.speed, 0)
  assert.equal(r.away, false)
})

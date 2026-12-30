import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sample } from '../next/origin.js'
import { sceneAt, visibleEvents } from '../next/events.js'
import { act, advance, contactPause } from '../next/world.js'
import { baseWorld, intervene, pack, parseRecord, restore, startRecord } from '../next/vault.js'

const epoch = 1798617600000
const target = 0

function fromAnotherIsland(seed = 10, startMinute = 660) {
  const r = startRecord({ ...sample(), date: '2023-01-03', startMinute, count: 8 }, epoch, seed)
  const w = baseWorld(r)
  function send(action, wait = 1) {
    advance(w, wait)
    const response = intervene(r, w, action)
    assert.ok(response.ok, response.message)
    return response
  }
  send({ type: 'travel', island: w.islands[1] })
  send({ type: 'seek' })
  send({ type: 'travel', island: w.islands[0] })
  function post(text, intent, wait = 5) {
    const answer = send({ type: 'write', text, target, ...(intent ? { intent } : {}) }, wait)
    assert.equal(answer.outcome, 'sent')
    assert.doesNotMatch(answer.message, /拆开|阅读|没醒/)
    const sent = sceneAt(w, w.seq)
    assert.equal(sent.detail, text)
    assert.equal(sent.cause, null)
    return sent
  }
  return { w, r, p: w.people[target], post }
}

const received = (w) =>
  visibleEvents(w).filter((e) => e.actor === target && e.kind === 'message' && e.target === -1)
async function replay(w, r) {
  const date = epoch + w.min * 60000
  const loaded = parseRecord(pack(r, w, date), date)
  assert.deepEqual(await restore(loaded, date), w)
}

test('能否再寄信只看上次寄出的时刻，后寄先到也不抢答，早先的话不会越过后来的暂停', async () => {
  const { w, r, post, p } = fromAnotherIsland()
  const first = post('你还记得那天吗？', 'memory', 1)
  const second = { type: 'write', target, text: '等一下' }
  const early = act(w, second)
  assert.equal(early.ok, false)
  const sameAt = structuredClone(w)
  sameAt.people[target].mail = null
  assert.deepEqual(act(sameAt, second), early)
  advance(w, 4)
  assert.deepEqual(act(w, second), early)
  const next = post('请别再联系我。', 'quiet', 1)
  const [sealed] = p.postbag
  assert.ok(sealed.due < p.mail.due)
  assert.equal(p.mail.source, first.id)
  assert.equal(sealed.source, next.id)
  assert.equal(contactPause(w, target).intent, 'quiet')
  advance(w, sealed.due - w.min)
  assert.equal(p.mail.source, first.id)
  assert.ok(!p.memory.some((x) => x.id === first.id || x.id === next.id))
  await replay(w, r)
  advance(w, p.mail.due - w.min)
  assert.equal(p.mail, null)
  assert.ok(!p.postbag)
  assert.equal(p.relationships[-1].source, next.id)
  assert.equal(p.memory.find((x) => x.id === first.id).at, first.at)
  assert.deepEqual(received(w), [])
  await replay(w, r)
})

test('一夜的普通信不叫醒人，安静请求和恢复按寄出顺序处理，重开与每分钟在线一致', async () => {
  for (const resume of [false, true]) {
    const { w, r, p, post } = fromAnotherIsland(1, 120)
    const wake = p.nextAt
    const first = post('在远方问你一声好。', null, 1)
    for (let i = 0; i < 9; i++) post('今天看到的第' + (i + 1) + '片叶子。')
    post('先别联系我。', 'quiet')
    if (resume) post('我准备好收信了。', 'resume')
    const last = post('我喜欢那片红色的。')
    assert.equal(p.nextAt, wake)
    assert.ok(p.sleeping)
    assert.equal(p.mail.source, first.id)
    assert.equal(p.postbag.at(-1).source, last.id)
    assert.equal(p.postbag.length, resume ? 12 : 11)
    assert.equal(contactPause(w, target)?.intent, resume ? undefined : 'quiet')
    await replay(w, r)
    const split = structuredClone(w)
    advance(w, 500)
    for (let i = 0; i < 500; i++) advance(split, 1)
    assert.deepEqual(split, w)
    assert.equal(p.mail, null)
    assert.ok(!p.postbag)
    const letters = received(w)
    assert.equal(letters.length, resume ? 1 : 0)
    if (resume) {
      assert.equal(letters[0].cause, last.id)
      assert.ok(letters[0].at >= wake)
    }
    await replay(w, r)
  }
})

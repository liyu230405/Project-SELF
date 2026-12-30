import { test } from 'node:test'
import assert from 'node:assert/strict'
import { INTENTS, act, advance, contactPause, createWorld, sceneAt, visibleEvents } from '../next/world.js'
import { blank } from '../next/origin.js'
import { baseWorld, intervene, pack, parseRecord, restore, startRecord } from '../next/vault.js'

const day = 1440
const request = '阿澜，这几天我想一个人安静，请暂时不要邀请我见面。小满 敬上。'
const traits = { social: 85, empathy: 60, autonomy: 15 }
const people = [{ island: '风岛', name: '阿澜' }, { island: '晨岛', name: '阿墨' }]
const copy = w => JSON.parse(JSON.stringify(w))
const incoming = w => visibleEvents(w).filter(e => e.actor === 0 && ['message', 'meeting'].includes(e.kind))

function perform(w, type, fields = {}) {
  const result = act(w, { type, ...fields })
  assert.ok(result.ok, type + ' / ' + result.message)
  return result
}

function meet(seed = 42, options = {}) {
  const w = createWorld({ date: '2024-02-28', startMinute: 600, name: '小满', island: '家', traits, ...options }, people, seed)
  perform(w, 'travel', { island: '风岛' })
  perform(w, 'greet', { target: 0 })
  return w
}

function write(w, text, intent) {
  return perform(w, 'write', { target: 0, text, ...(intent ? { intent } : {}) })
}

test('阿澜尊重署名信中的暂缓要求。普通通信不会续期或提早取消，读状态不暴露对方信息', () => {
  const w = meet()
  const control = copy(w)
  const response = write(w, request)
  assert.match(response.message, /七天/)
  assert.doesNotMatch(response.message, /先寄|写上地方/)
  const status = contactPause(w, 0)
  assert.deepEqual(status, { intent: 'space', until: 7 * day })
  status.until = 0
  assert.equal(contactPause(w, 1), null)
  assert.equal(contactPause(w, '0'), null)
  advance(w, 5)
  write(w, '另外，今天的邮票很好看。')
  advance(w, 7 * day - 6)
  assert.equal(contactPause(w, 0).until, 7 * day)
  assert.equal(incoming(w).length, 1)
  advance(w, 1)
  assert.equal(contactPause(w, 0), null)
  advance(control, 7 * day)
  assert.ok(incoming(control).some(e => e.kind === 'meeting'))
  advance(w, 7 * day)
  assert.ok(incoming(w).some(e => e.at >= 7 * day))
})

test('明确拒绝优先于冲突选项。转述、双重否定和普通信不构成邀约或感谢', () => {
  for (const text of [request, '阿澜\n请 先 别 约 我。', '我不想和你见面。', '我们先不要见面。']) {
    const w = meet()
    write(w, text, 'resume')
    assert.equal(contactPause(w, 0)?.intent, 'space', text)
    assert.equal(w.me.appointments.length, 0)
  }
  for (const text of ['我并不是不想见面。', '我不想打扰你。', '我想安静地读完这本书。', '我不喜欢。', '你想静一静吗？', '“别再联系我”是故事里的一句话。', '一起去吗？']) {
    const w = meet()
    write(w, text)
    assert.equal(contactPause(w, 0), null, text)
    assert.doesNotMatch(incoming(w)[0].detail, /邀约|地方走走|见面|谢谢|约你/)
    assert.equal(w.me.appointments.length, 0)
  }
  const temporary = meet()
  write(temporary, '请暂时不要再给我写信。')
  assert.equal(incoming(temporary).length, 0)
  assert.equal(contactPause(temporary, 0).intent, 'space')
  const one = meet()
  write(one, '这封信不用回。')
  assert.equal(incoming(one).length, 0)
  assert.equal(contactPause(one, 0), null)
})

test('长期勿扰既不回信也不主动来找。需要明确选择恢复，旧约定留给双方另行处理', () => {
  const w = meet(0)
  assert.equal(perform(w, 'invite', { target: 0 }).outcome, 'accepted')
  const pending = copy(w.me.appointments)
  write(w, '今天谢谢你，以后请不要再联系我。')
  assert.deepEqual(w.me.appointments, pending)
  assert.equal(incoming(w).filter(e => e.kind === 'message').length, 0)
  advance(w, pending[0].at)
  assert.ok(incoming(w).some(e => e.verb === '如约相见'))
  for (const [text, intent] of [['我想再聊。'], ['还想歇一阵。', 'space'], ['我不想恢复联络。', 'resume']]) {
    advance(w, day)
    write(w, text, intent)
    assert.deepEqual(contactPause(w, 0), { intent: 'quiet', until: null })
  }
  advance(w, day * 12)
  assert.equal(incoming(w).filter(e => e.at > pending[0].at).length, 0)
  write(w, '我现在愿意再联系了。', 'resume')
  assert.equal(contactPause(w, 0), null)
  advance(w, day)
  assert.ok(incoming(w).some(e => e.at >= 15 * day))
})

test('重复寄信不会兑换信任、心情或挤走其他记忆。收信人可以不连着回信', () => {
  const w = meet()
  const control = copy(w)
  for (let n = 0; n < 8; n++) {
    write(w, '谢谢你！', 'thanks')
    advance(w, 20)
  }
  advance(control, w.min)
  assert.equal(w.people[0].mood, control.people[0].mood)
  assert.equal(w.people[0].relationships[-1].trust, control.people[0].relationships[-1].trust)
  assert.equal(incoming(w).length, 1)
  assert.equal(w.people[0].memory.filter(m => m.kind === 'message').length, 1)
  assert.equal(visibleEvents(w).filter(e => e.actor === -1 && e.kind === 'message').length, 8)
})

test('命令不能改动收信人的计划。收信人表明想独处后，可以整天不再答复', () => {
  const options = { traits: { ...traits, autonomy: 95, empathy: 20 } }
  const w = meet(42, options)
  const before = copy(w.people[0].routine)
  const command = write(w, '你必须换个计划，马上过来。')
  assert.match(command.message, /自己决定/)
  assert.deepEqual(w.people[0].routine, before)
  assert.deepEqual(w.me.appointments, [])
  const other = meet(42, options)
  assert.match(write(other, '我今天必须早些回去。').message, /自己待会儿/)
  advance(other, 240)
  write(other, '我还想接着聊。')
  advance(other, 240)
  assert.equal(incoming(other).length, 1)
})

test('私信只回忆共同的标题，不透露私密解释。通信双方以外的人看不到原文、意图和回信', () => {
  const memories = [{ date: '2010-01-02', title: '绿色玻璃珠', meaning: '书架里那张秘密地图' }]
  const w = meet(42, { traits: { ...traits, empathy: 100 }, interests: ['绘画'], memories })
  const trust = w.people[0].relationships[-1].trust
  perform(w, 'give', { target: 0, item: w.me.bag[0].id })
  assert.equal(w.people[0].relationships[-1].trust, trust)
  write(w, '记得我们在风里玩过的游戏吗？', 'memory')
  const [answer] = incoming(w)
  const letter = sceneAt(w, answer.cause)
  assert.equal(letter.intent, 'memory')
  assert.match(answer.detail, /绿色玻璃珠/)
  assert.doesNotMatch(answer.detail, /秘密地图/)
  for (const e of [letter, answer]) {
    assert.equal(e.visibility, 'shared')
    assert.equal(sceneAt(w, e.id, 1), null)
    assert.equal(e.place, '码头')
  }
})

test('失约两次不能用关键词或重复道歉抵账。对方读信一天后才可能主动约，实际见面才修复', () => {
  const w = meet(0)
  assert.equal(perform(w, 'invite', { target: 0 }).outcome, 'accepted')
  perform(w, 'travel', { island: '家' })
  advance(w, 91)
  assert.equal(perform(w, 'invite', { target: 0, island: '风岛' }).outcome, 'accepted')
  advance(w, 45 + 2 * day)
  const b = w.people[0].relationships[-1]
  assert.equal(b.missed, 2)
  const before = b.trust
  const denial = copy(w)
  write(denial, '这不是我的失约，我不想为此道歉。', 'apology')
  advance(denial, 20)
  write(denial, '你失约了，该道歉的是你。')
  advance(denial, 15 * day)
  assert.equal(denial.people[0].relationships[-1].apology, undefined)
  assert.equal(incoming(denial).filter(e => e.at >= w.min && e.kind === 'meeting').length, 0)

  write(w, '抱歉，两次都让你白等了。', 'apology')
  advance(w, 16)
  const apology = copy(b.apology)
  write(w, '对不起，我失约了。')
  advance(w, apology.at + day - 1 - w.min)
  assert.deepEqual(b.apology, apology)
  assert.equal(b.missed, 2)
  assert.equal(b.trust, before)
  assert.equal(incoming(w).filter(e => e.at >= apology.at && e.kind === 'meeting').length, 0)
  for (let i = 0; i < 5 * day && !w.me.appointments.length; i += 5) advance(w, 5)
  const [date] = w.me.appointments
  assert.equal(date.status, 'pending')
  assert.equal(sceneAt(w, date.source).cause, apology.source)
  perform(w, 'accept', { target: 0 })
  perform(w, 'travel', { island: date.island, place: date.place })
  assert.equal(b.missed, 2)
  advance(w, date.at - w.min)
  assert.equal(b.missed, 1)
})

test('拒绝未定义意图，不改变世界或记录，意图不能混在广播里', () => {
  const w = meet()
  const before = copy(w)
  assert.ok(Object.isFrozen(INTENTS))
  for (const intent of ['__proto__', 'toString', 'unknown', '', null, ['quiet'], 1]) {
    assert.equal(act(w, { type: 'write', target: 0, text: '你好', intent }).ok, false)
    assert.deepEqual(w, before)
  }
  assert.equal(act(w, { type: 'travel', island: '家', intent: 'quiet' }).ok, false)
  assert.deepEqual(w, before)
  const epoch = Date.UTC(2024, 3, 17)
  const r = startRecord({ ...blank(epoch), name: '小满' }, epoch, 42)
  assert.throws(() => intervene(r, w, { type: 'post', text: '你好', intent: 'quiet' }))
  assert.equal(r.log.length, 0)
})

test('睡眠中的收件人没有提前读信。本人可查看刚寄出的请求，逐分推进与跨月离线重放完全相同', async () => {
  const epoch = Date.UTC(2024, 3, 17, 8)
  const draft = { ...blank(epoch), name: '小满', count: 2, startMinute: 5 }
  const r = startRecord(draft, epoch, 7)
  const w = baseWorld(r)
  const p = w.people[1]
  assert.ok(p.sleeping)
  for (const action of [
    { type: 'travel', island: p.island }, { type: 'seek' },
    { type: 'write', target: 1, text: '我得好好想一想。', intent: 'quiet' },
  ]) assert.ok(intervene(r, w, action).ok)
  const saved = pack(r, w, epoch)
  const status = { intent: 'quiet', until: null }
  assert.deepEqual(contactPause(w, 1), status)
  const wake = p.nextAt
  for (let i = 0; i < wake - 1; i++) advance(w, 1)
  assert.equal(p.relationships[-1].quietUntil, undefined)
  advance(w, 1)
  assert.equal(p.relationships[-1].quietUntil, null)
  assert.deepEqual(contactPause(w, 1), status)
  advance(w, 52 * day - w.min)
  assert.deepEqual(await restore(parseRecord(saved, epoch), epoch + w.min * 60000), w)
  assert.ok(w.personal.some(e => e.intent === 'quiet'))
  assert.ok(!visibleEvents(w).some(e => e.actor === 1 && e.target === -1))
})

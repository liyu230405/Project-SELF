import test from 'node:test'
import assert from 'node:assert/strict'
import { now, start, state } from './fixtures/island-post.mjs'
import { tableTopics, possibleLines, speechDraft, validSpeech } from '../next/conversation.js'
import { programme } from '../next/cinema.js'
import { localPages, savedLine } from '../next/bulletin.js'
import { DAY, visibleEvents, sceneAt } from '../next/events.js'
import { BREAD, NOTES } from '../next/editions.js'
import { meetingPages, meetingPose } from '../next/meet-frame.js'
import { currentVisit } from '../next/reunion.js'
import { createTalkSheet } from '../next/talk-sheet.js'
import { writeLine } from '../next/talk-lines.js'
import { INTERESTS, practice } from '../next/life.js'
import { advance, act } from '../next/world.js'
import { continueRecord, intervene, pack, parseRecord, restore } from '../next/vault.js'

function journey(story, target, signature, minute, place, pages = [], sayHello = !signature) {
  const { w, play } = story
  if (signature) {
    advance(w, signature - w.min)
    play('accept', { target })
  }
  advance(w, minute - w.min)
  const island = w.people[target].island
  play('travel', { island, place: '码头' })
  for (const page of pages) {
    play('readPage', { item: page })
    play('copyLine', { target, page, line: 0, replace: savedLine(w, target)?.source ?? 0 })
  }
  if (place !== '码头') play('travel', { place })
  if (sayHello) play('greet', { target })
  return story
}

const signed = () => journey(start(38), 1, 4743, 6390, '图书馆')
const later = { minute: 136020, place: '电台' }
const reunion = () => journey(start(38), 1, 0, later.minute, later.place, [1310])
const anton = () => journey(start(1), 0, 3048, 4600, '图书馆', [129])
const topics = (w, target = 1) => tableTopics(w, target)
const line = (w, target = 1, index = 0) => possibleLines(topics(w, target)[0])[index]
const visits = (w) => meetingPages(visibleEvents(w))

test('约纸只能证实题名。开口之前看不到作者的进度，旁观与预览都不能替我说', async () => {
  const story = start(38)
  const { w, r, play, check } = story
  advance(w, 4743 - w.min)
  assert.equal(w.me.appointments.find((a) => a.target === 1).source, 150)
  assert.deepEqual(topics(w), [])
  const before = structuredClone(w)
  programme(w, 1)
  assert.deepEqual(w, before)
  journey(story, 1, 4743, 6390, '图书馆')
  const [t] = topics(w)
  assert.equal(t.title, '潮水退去之后')
  assert.equal(t.source, 150)
  assert.equal(t.message, sceneAt(w, 150).detail)
  assert.equal(t.moment, currentVisit(w, 1).id)
  assert.equal(t.line, null)
  assert.equal(t.arranged, true)
  assert.equal(t.until, 6415)
  assert.equal(t.posted, 4743)
  assert.deepEqual(Object.keys(t).sort(), [
    'arranged',
    'at',
    'island',
    'line',
    'message',
    'moment',
    'place',
    'posted',
    'source',
    'target',
    'theme',
    'title',
    'until',
  ])
  assert.deepEqual(visits(w)[0].frames.map(meetingPose), ['nod'])
  const count = r.log.length
  const live = structuredClone(w)
  const options = possibleLines(t)
  assert.deepEqual(
    options.map((a) => a.voice),
    ['ask', 'imagine', 'differ'],
  )
  const previews = options.map((a) => speechDraft(w, a))
  assert.equal(new Set(previews.map((d) => d.text)).size, 3)
  assert.doesNotMatch(
    JSON.stringify([t, previews]),
    /删掉|多余的解释|门前|搁置|serial|method|fact|step|未完成/,
  )
  for (const altered of [t, previews[0]]) altered.title = '另一件'
  assert.deepEqual(w, live)
  assert.equal(r.log.length, count)
  const answer = play('speak', options[0])
  assert.equal(answer.outcome, 'tell')
  assert.match(answer.message, /删掉三行多余的解释/)
  assert.equal(r.log.length, count + 1)
  assert.equal(w.people[1].relationships[-1].trust, live.people[1].relationships[-1].trust)
  assert.deepEqual(w.people[1].bag, live.people[1].bag)
  assert.deepEqual(w.me.bag, live.me.bag)
  assert.ok(currentVisit(w, 1))
  assert.equal(sceneAt(w, answer.question).cause, 150)
  assert.equal(sceneAt(w, answer.reply).cause, answer.question)
  assert.equal(sceneAt(w, answer.question, 0), null)
  assert.equal(sceneAt(w, answer.reply, 0), null)
  assert.equal(sceneAt(w, answer.reply, 1).detail, answer.message)
  assert.deepEqual(visits(w)[0].frames.map(meetingPose), ['nod', 'ask', 'tell'])
  assert.deepEqual(topics(w), [])
  for (const a of options) story.refuse('speak', a)
  play('goodbye', { target: 1, visit: t.moment })
  assert.deepEqual(visits(w)[0].frames.map(meetingPose), ['nod', 'ask', 'tell', 'bye'])
  await check()
})

test('旧版那天重逢在图书馆，新版同一时刻小屿在家。抄过一行也不能隔空打招呼', async () => {
  const fresh = start(38)
  const minute = 6390 + DAY * 90
  const last = fresh.r.epoch + minute * 60000
  const old = await continueRecord(JSON.stringify({ ...fresh.r, rules: BREAD, min: minute, last }), last)
  const previous = state(old.world, old.record)
  journey(previous, 1, 0, minute, '图书馆', [1310])
  assert.equal(previous.w.people[1].place, '图书馆')
  assert.match(previous.play('speak', line(previous.w)).message, /删去过渡/)
  journey(fresh, 1, 0, minute, '图书馆', [1310], false)
  assert.equal(fresh.w.people[1].place, '住处')
  fresh.refuse('greet', { target: 1 })
  assert.deepEqual(topics(fresh.w), [])
  await previous.check()
  await fresh.check()
})

test('从未签过的同一张约纸，迟到一天、一周和九十天，作者说的是同一件手稿不同的经历', async () => {
  for (const [minute, place, pattern] of [
    [7830, '灯塔', /中间两段怎么读都接不上。还没做完/],
    [16470, '菜园', /把它收起来了/],
    [later.minute, later.place, /删去过渡/],
  ]) {
    const story = journey(start(38), 1, 0, minute, place, minute === later.minute ? [1310] : [], false)
    const { w, r, play, check } = story
    assert.equal(currentVisit(w, 1), null)
    assert.deepEqual(topics(w), [])
    assert.equal(play('greet', { target: 1 }).outcome, 'accepted')
    const [t] = topics(w)
    assert.equal(t.arranged, false)
    assert.equal(t.source, 150)
    assert.equal(t.posted, 4743)
    assert.ok(t.until > minute && t.until <= minute + 5)
    const quote = minute === later.minute
    const a = line(w)
    assert.equal(a.voice, quote ? 'quote' : 'ask')
    if (quote) {
      assert.equal(a.page, 1310)
      assert.match(speechDraft(w, a).text, /我先让开头和结尾落在同一扇门前。/)
    }
    const answer = play('speak', a)
    assert.match(answer.message, pattern)
    assert.equal(answer.visit, answer.question)
    assert.equal(currentVisit(w, 1), null)
    assert.equal(
      r.log.some(({ action }) => action.type === 'accept'),
      false,
    )
    assert.deepEqual(visits(w)[0].frames.map(meetingPose), [quote ? 'quote' : 'ask', 'tell'])
    assert.equal(visits(w)[0].place, place)
    assert.equal(w.people[1].subjects[0].serial, 2)
    assert.equal(w.people[1].subjects[0].closed, answer.question)
    await check()
  }
})

test('同一个人、题名和一模一样的文字，只有约定的第三件可以拿来念', async () => {
  for (const pages of [[897], [968], [968, 897], [897, 968]]) {
    const { w, play, refuse, check } = journey(start(3, true), 2, 15894, 16135, '工坊', pages)
    const [t] = topics(w, 2)
    const clipping = savedLine(w, 2)
    assert.equal(t.source, 963)
    assert.equal(t.title, '浅滩小艇')
    assert.equal(clipping.title, t.title)
    assert.equal(clipping.text, '我先画了三种吃水线。')
    const correct = pages.at(-1) === 968
    assert.equal(!!t.line, correct)
    const options = possibleLines(t)
    assert.equal(options.length, correct ? 5 : 3)
    if (!correct)
      refuse('speak', { ...options[0], voice: 'quote', clip: clipping.source, page: clipping.page })
    const result = play('speak', options[0])
    assert.equal(sceneAt(w, result.question).detail.includes(clipping.text), correct)
    assert.match(result.message, /拆下偏重的那块侧板重新配平/)
    await check()
  }
})

test('对方的沉默和婉拒各自发生。改口、改读另一句或不摘句都不能兑换答复', async () => {
  for (const [build, target, pose] of [
    [anton, 0, 'quiet'],
    [() => journey(start(1), 1, 0, 144680, '海边', [411]), 1, 'pass'],
  ]) {
    const { w, r, check } = build()
    const opening = structuredClone(w)
    const options = possibleLines(topics(w, target)[0])
    assert.deepEqual(
      options.map((a) => a.voice),
      ['quote', 'contrast', 'ask', 'imagine', 'differ'],
    )
    for (const a of options) {
      const another = structuredClone(opening)
      const result = act(another, a)
      assert.equal(result.outcome, pose)
      assert.equal(meetingPose(sceneAt(another, result.reply)), pose)
      assert.deepEqual(topics(another, target), [])
      assert.equal(act(another, a).ok, false)
    }
    const last = intervene(r, w, options[0])
    assert.equal(last.outcome, pose)
    if (pose === 'quiet') assert.equal(last.message, '阿澜没有接话。')
    else assert.match(last.message, /小屿说/)
    assert.doesNotMatch(last.message, /下次|礼物|露出|心里|搁置/)
    await check()
  }
  const raw = journey(start(1), 0, 3048, 4600, '图书馆')
  assert.equal(raw.play('speak', line(raw.w, 0)).outcome, 'quiet')
})

test('离开、道别或正好到了截止分钟，旧拟稿不得在同一张脸前恢复', async () => {
  for (const build of [signed, reunion]) {
    const story = build()
    const { w } = story
    const [topic] = topics(w)
    const a = line(w)
    const clone = () => state(structuredClone(w), structuredClone(story.r))
    const move = clone()
    move.play('travel', { place: '码头' })
    move.play('travel', { place: w.me.place })
    move.refuse('speak', a)
    const gone = clone()
    gone.play('stepAway', { x: 2, z: 2 })
    gone.refuse('speak', a)
    if (topic.arranged) {
      const bye = clone()
      bye.play('goodbye', { target: 1, visit: topic.moment })
      bye.refuse('speak', a)
      await bye.check()
    } else {
      for (const channel of ['mail', 'visit']) {
        const blocked = clone()
        blocked.play('setContact', { target: 1, channel, setting: 'off' })
        blocked.refuse('speak', a)
      }
    }
    advance(w, topic.until - w.min - 1)
    assert.ok(speechDraft(w, a))
    advance(w, 1)
    story.refuse('speak', a)
    assert.equal(speechDraft(w, a), null)
    assert.equal(
      visibleEvents(w).some((e) => e.kind === 'conversation'),
      false,
    )
    await story.check()
  }
})

test('摘句换掉、取下又夹回，不能让先前看到的确认按钮改说另一句话', async () => {
  const radio = reunion()
  const quote = line(radio.w)
  radio.refuse('copyLine', { target: 1, page: quote.page, line: 1, replace: quote.clip })
  assert.deepEqual(line(radio.w), quote)
  const { w, play, refuse, check } = journey(start(38), 1, 0, 137013, '码头', [1310])
  const first = line(w)
  const { target, page, clip: replace } = first
  play('copyLine', { target, page, line: 1, replace })
  assert.ok(line(w).clip !== first.clip)
  assert.equal(speechDraft(w, first), null)
  refuse('speak', first)
  const second = line(w)
  play('putLineBack', { target, source: second.clip })
  assert.equal(possibleLines(topics(w)[0]).length, 3)
  refuse('speak', second)
  play('copyLine', { target, page, line: 0, replace: 0 })
  refuse('speak', first)
  const third = line(w)
  assert.notEqual(third.clip, first.clip)
  assert.equal(third.page, first.page)
  assert.equal(play('speak', third).outcome, 'tell')
  await check()
})

test('当面的话只存选择。伪造多余正文、别人的约或不可复现的摘句在写入和重演时均无效', async () => {
  const { r, w, play, refuse, check } = anton()
  const action = line(w, 0)
  const before = structuredClone(w)
  const withExtra = Object.assign(Object.create({ text: '代发' }), action)
  for (const a of [
    null,
    {},
    withExtra,
    { ...action, text: '替我开口' },
    { ...action, owner: 0 },
    { ...action, voice: 'reply' },
    { ...action, page: -1 },
    { ...action, clip: 0 },
    { ...action, paper: 0 },
    { ...action, target: -0 },
    { ...action, target: 8 },
    { ...action, voice: 'ask' },
    { ...action, moment: NaN },
    { ...action, [Symbol('voice')]: 'ask' },
    { ...action, moment: 0.5 },
  ]) {
    assert.equal(validSpeech(a), false)
    assert.equal(act(w, a).ok, false)
    assert.throws(() => intervene(r, w, a))
  }
  assert.deepEqual(w, before)
  for (const patch of [
    { moment: 1 },
    { target: 1 },
    { page: 128 },
    { paper: 101 },
    { clip: action.clip + 1 },
  ])
    refuse('speak', { ...action, ...patch })
  const result = play('speak', action)
  const text = pack(r, w, now(w))
  assert.ok(!text.includes(result.message))
  assert.ok(!text.includes('同一扇门'))
  const bad = JSON.parse(text)
  bad.log.at(-1).action.clip++
  await assert.rejects(restore(parseRecord(JSON.stringify(bad), now(w)), now(w)))
  bad.log.at(-1).action.detail = '替对方决定'
  assert.throws(() => parseRecord(JSON.stringify(bad), now(w)))
  await check()
})

test('在约纸前后分别接续。只有新版下亲自发出的题目才能作为可核对的谈资', async () => {
  for (const boundary of [4742, 4743, 6389]) {
    const { r, w, play } = start(38)
    advance(w, Math.min(4743, boundary) - w.min)
    if (boundary > 4743) play('accept', { target: 1 })
    advance(w, boundary - w.min)
    const text = JSON.stringify({ ...JSON.parse(pack(r, w, now(w))), rules: NOTES })
    const { world, record } = await continueRecord(text, now(w))
    const next = state(world, record)
    journey(next, 1, boundary <= 4743 ? 4743 : 0, 6390, '图书馆', [], false)
    assert.equal(!!currentVisit(world, 1), true)
    assert.equal(!!topics(world).length, boundary < 4743)
    if (boundary < 4743) next.play('speak', line(world))
    await next.check()
  }
})

test('再过一年，正式赴约与偶遇回看各留自己的原话，不能把一人说的接到另一人的画面里', async () => {
  for (const story of [reunion(), signed()]) {
    const { w, play, check } = story
    const out = play('speak', line(w))
    const original = visits(w)[0]
    advance(w, 365 * DAY)
    const old = visits(w).find((v) => v.id === out.visit)
    assert.deepEqual(
      old.frames.map((e) => [e.id, e.detail, e.place, e.at, e.meetingPose]),
      original.frames.map((e) => [e.id, e.detail, e.place, e.at, e.meetingPose]),
    )
    const altered = structuredClone(old.frames)
    altered.at(-1).island = '别处'
    altered.at(-1).shot.island = '别处'
    const pages = meetingPages(altered)
    assert.ok(!pages.some((page) => page.frames.find((e) => e.id === out.reply)))
    assert.equal(new Set(visibleEvents(w).map((e) => e.id)).size, visibleEvents(w).length)
    assert.deepEqual(topics(w), [])
    await check()
  }
})

test('提前一分钟偶遇，正式见面和告别都不能让当时没说出口的话再生效', async () => {
  const { w, play, refuse, check } = journey(start(7), 0, 23839, 26179, '海边', [], true)
  const a = line(w, 0)
  assert.equal(a.paper, 349)
  assert.ok(speechDraft(w, a))
  advance(w, 1)
  const visit = currentVisit(w, 0)
  assert.ok(visit)
  assert.equal(line(w, 0).paper, 694)
  assert.equal(speechDraft(w, a), null)
  refuse('speak', a)
  play('goodbye', { target: 0, visit: visit.id })
  refuse('speak', a)
  assert.equal(speechDraft(w, a), null)
  assert.deepEqual(topics(w, 0), [])
  await check()
})

test('潮汐站同时有两个人。先问好或在见面时问好，道别后不能沿用这次偶遇', async () => {
  for (const during of [false, true]) {
    const { w, play, refuse, check } = journey(start(2), 0, 0, 43380, '潮汐站', [], false)
    play('invite', { target: 1, island: '南栖', place: '潮汐站', at: 43385 })
    advance(w, during ? 5 : 4)
    assert.equal(play('greet', { target: 0 }).outcome, 'accepted')
    const old = line(w, 0)
    if (!during) {
      assert.equal(old.paper, 77)
      advance(w, 1)
    }
    assert.deepEqual(topics(w, 0), [])
    play('goodbye', { target: 1, visit: currentVisit(w, 1).id })
    assert.deepEqual(topics(w, 0), [])
    if (old) refuse('speak', old)
    await check()
  }
})

test('我说想静一静，再马上恢复联络，得重新见面才能谈', async () => {
  for (const by of ['visit', 'mail', 'letter']) {
    const { w, play, check, refuse } = reunion()
    const a = line(w)
    if (by === 'letter') play('write', { target: 1, text: '先别给我写信。', intent: 'quiet' })
    else play('setContact', { target: 1, channel: by, setting: 'week' })
    assert.equal(speechDraft(w, a), null)
    for (const channel of by === 'letter' ? ['visit', 'mail'] : [by])
      play('setContact', { target: 1, channel, setting: 'open' })
    refuse('speak', a)
    assert.equal(speechDraft(w, a), null)
    await check()
  }
})

test('四处走动八十天仍能从手记翻到最初的约纸，另一百零一天后只有一份原件', async () => {
  const story = start(38)
  const { w, play, check } = story
  advance(w, 4743 - w.min)
  const letter = sceneAt(w, 150)
  function around(days) {
    for (let i = 0; i < days; i++) {
      for (const place of ['图书馆', '菜园', '工坊', '海边']) {
        advance(w, DAY / 4)
        play('travel', { place })
      }
    }
  }
  around(80)
  assert.ok(!w.events.some((e) => e.id === 150) && !w.personal.some((e) => e.id === 150))
  assert.equal(sceneAt(w, 150).detail, letter.detail)
  // The walks altered event numbering. Find this world's own publication.
  advance(w, later.minute - w.min)
  play('travel', { island: '望潮岛', place: '码头' })
  const page = localPages(w).find((p) => p.title === '潮水退去之后' && p.by === '小屿')
  assert.notEqual(page.id, 1310)
  play('readPage', { item: page.id })
  play('copyLine', { target: 1, page: page.id, line: 0, replace: 0 })
  play('travel', { place: later.place })
  play('greet', { target: 1 })
  const choice = line(w)
  assert.equal(choice.voice, 'quote')
  const a = play('speak', choice)
  play('travel', { island: w.me.home, place: '码头' })
  around(101)
  const link = sceneAt(w, a.question).cause
  assert.equal(link, 150)
  assert.equal(sceneAt(w, link).detail, letter.detail)
  assert.equal(visibleEvents(w).filter((e) => e.id === link).length, 1)
  assert.equal(sceneAt(w, link, 0), null)
  assert.equal(visits(w).filter((v) => v.id === a.visit).length, 1)
  await check()
})

test('题名唤起的画面和提议会让作者想起不同的真事，预览本身不显示将得到哪一句', () => {
  const { w } = reunion()
  const [t] = topics(w)
  const author = w.people[1].subjects[0]
  const expected = { imagine: author.idea, differ: author.hand, contrast: author.hand }
  const heard = new Set()
  for (const a of possibleLines(t)) {
    const d = speechDraft(w, a)
    const x = structuredClone(w)
    const said = act(x, a)
    assert.equal(said.outcome, 'tell')
    if (expected[a.voice]) {
      assert.ok(!d.text.includes(expected[a.voice].text))
      assert.ok(said.message.includes(expected[a.voice].text))
    } else assert.match(said.message, /删去过渡/)
    if (a.voice === 'imagine') assert.match(d.text, /双脚印/)
    if (a.voice === 'differ') assert.match(d.text, /水退后/)
    heard.add(said.message)
  }
  assert.equal(heard.size, 5)
})

test('只凭书名的想象和提议涵盖每类题名，同名续辑不需要知道作者的隐私', () => {
  const pictures = new Set(),
    ideas = new Set()
  for (const theme of INTERESTS) {
    for (const title of practice(theme).titles) {
      for (const [voice, set] of [
        ['imagine', pictures],
        ['differ', ideas],
      ]) {
        const initial = writeLine({ title }, voice)
        const later = writeLine({ title: title + '·第4辑' }, voice)
        assert.doesNotMatch(initial, /undefined|破损|我读过/)
        assert.equal(later.replace('·第4辑', ''), initial)
        set.add(initial.replace(title, ''))
      }
    }
  }
  assert.equal(pictures.size, 48)
  assert.equal(ideas.size, 48)
})

test('两张同题旧约各标出写来时刻，可以分清两次，只能说这次选的那一件', async () => {
  const target = 2
  const story = start(24, true)
  const { w, play, refuse, check } = story
  for (const [received, meet] of [
    [4542, 6400],
    [8740, 10730],
  ]) {
    journey(story, target, received, meet, '工坊')
    play('goodbye', { target, visit: currentVisit(w, target).id })
    if (meet === 6400) play('travel', { island: w.me.home, place: '码头' })
  }
  advance(w, 1)
  play('greet', { target })
  const papers = topics(w, target)
  assert.deepEqual(
    papers.map((p) => p.source),
    [540, 300],
  )
  assert.deepEqual(
    papers.map((p) => p.title),
    ['送信的平底船', '送信的平底船'],
  )
  const sheet = createTalkSheet(w, { atSite: () => true, stamp: (minute) => '时刻' + minute })
  const html = sheet.entrance(target)
  for (const t of papers) {
    assert.ok(html.includes('时刻' + t.posted + ' 寄来'))
    assert.ok(html.includes('data-v="2:' + t.moment + ':' + t.source + '"'))
  }
  assert.doesNotMatch(html, /搁置|浅弧|同名第|serial|method/)
  const options = papers.map((p) => possibleLines(p)[0])
  const result = play('speak', options[1])
  assert.equal(sceneAt(w, result.question).cause, 300)
  assert.match(result.message, /收起来了/)
  refuse('speak', options[0])
  await check()
})

test('当天说过话不取消下一张由对方主动发出的约纸，正式见面后仍能沉默', async () => {
  for (const silence of [true, false]) {
    const s = journey(start(9, true), 2, 4272, 6380, '工坊')
    const { w, play, check } = s
    const first = line(w, 2)
    assert.equal(first.paper, 299)
    if (!silence) assert.equal(play('speak', first).outcome, 'tell')
    play('goodbye', { target: 2, visit: first.moment })
    play('travel', { island: w.me.home, place: '码头' })
    journey(s, 2, 7430, 7670, '工坊')
    const [t] = topics(w, 2)
    assert.equal(t.title, '会漂的工具箱')
    assert.equal(t.arranged, true)
    assert.equal(play('speak', line(w, 2)).outcome, 'quiet')
    await check()
  }
})

test('一封邀约同时见证了点头和偶遇，较早的会面轮换后仍能从偶遇翻到原信', async () => {
  const { w, play, check } = start()
  const target = 0
  function attend() {
    const last = w.min + 40 * DAY
    while (w.min < last) {
      const d = w.me.appointments.find((d) => d.target === target && d.status === 'pending')
      if (!d) {
        advance(w, 30)
        continue
      }
      const note = sceneAt(w, d.source)
      play('accept', { target })
      advance(w, d.at - w.min)
      play('travel', { island: d.island, place: '码头' })
      if (d.place !== '码头') play('travel', { place: d.place })
      const { id } = currentVisit(w, target)
      play('goodbye', { target, visit: id })
      return { id, note }
    }
    assert.fail('没有收到意料中的新约')
  }
  const home = () => play('travel', { island: w.me.home, place: '码头' })
  attend()
  home()
  const { id, note } = attend()
  advance(w, 1)
  play('greet', { target })
  const t = topics(w, target).find((t) => t.source === note.id)
  const said = play('speak', possibleLines(t)[0])
  home()
  attend()
  home()
  assert.ok(!w.me.relationships[target].papers.some((s) => s.source === note.id))
  play('setContact', { target, channel: 'visit', setting: 'off' })
  for (let i = 1; i <= 80 * 4; i++) {
    advance(w, 360)
    play('travel', { place: ['码头', '图书馆', '工坊', '面包店', '菜园'][i % 5] })
  }
  play('setContact', { target, channel: 'visit', setting: 'open' })
  for (let i = 0; i < 3; i++) {
    attend()
    home()
  }
  assert.ok(!visits(w).some((g) => g.id === id))
  assert.ok(visits(w).some((g) => g.id === said.question))
  assert.equal(sceneAt(w, said.question).cause, note.id)
  assert.equal(visibleEvents(w).filter((e) => e.id === note.id).length, 1)
  assert.equal(sceneAt(w, note.id).detail, note.detail)
  assert.ok(w.talkPapers.length <= 10 * w.people.length)
  await check()
})

test('青禾跨五件木工不会把同一次偏航连说六遍，只在本件真有别的经历时换细节', async () => {
  const { w, play, check } = start(30, true)
  const target = 2
  const told = []
  while (w.min < 30 * DAY && told.length < 6) {
    advance(w, 30)
    const card = w.me.appointments.find((d) => d.status === 'pending' && d.target === target)
    if (!card) continue
    play('accept', { target })
    advance(w, card.at - w.min)
    play('travel', { island: card.island, place: '码头' })
    if (card.place !== '码头') play('travel', { place: card.place })
    const q = line(w, target)
    const a = play('speak', q)
    if (a.outcome === 'tell') {
      const owner = w.people[target]
      const sheet = owner.subjects.find((s) => s.source === q.paper)
      const history = owner.relationships[-1].told
      assert.ok(history.length <= 2)
      assert.equal(history.at(-1).source, a.reply)
      assert.ok(a.message.includes(history.at(-1).topic))
      const method = ['idea', 'hand', 'method'].some((k) => sheet[k] && a.message.includes(sheet[k].text))
      if (!method) assert.match(a.message, /往左歪/)
      told.push({ message: a.message, id: q.paper })
    }
    play('goodbye', { target, visit: q.moment })
    play('travel', { island: w.me.home, place: '码头' })
  }
  assert.deepEqual(
    told.map((e) => e.id),
    [304, 491, 1175, 1406, 1749, 2012],
  )
  for (let i = 1; i < told.length; i++) assert.notEqual(told[i].message, told[i - 1].message)
  assert.ok(new Set(told.map((e) => e.message)).size >= 3)
  await check()
})

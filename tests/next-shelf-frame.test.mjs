import assert from 'node:assert/strict'
import { test } from 'node:test'
import { benchPose, benchFrame, retainBench } from '../next/shelf-frame.js'
import { filmFrame, savedFilmMark } from '../next/film-marks.js'
import { continueRecord, markFrame, noteScreening, parseRecord, restore, startRecord } from '../next/vault.js'
import { DAY, sceneAt, visibleEvents, who } from '../next/events.js'
import { programme } from '../next/cinema.js'
import { playState, watchState } from '../next/scenes.js'
import { draft, originalCards, sail } from '../tools/checkpoint-bench.mjs'
import { epoch, trip, when } from '../tools/checkpoint-folds.mjs'

test('两本手记的幕号、种子和人物都相同，书签和看过的生活也不能串过去', () => {
  const a = sail('white', 211, 'edge')
  const b = sail('white', 211, 'paper')
  for (const s of [a, b]) s.to(34999)
  const shot = (s) => visibleEvents(s.w, 'all').find((e) => e.id === 4014)
  assert.equal(shot(a).bench.beat, 'cut')
  assert.equal(shot(b).bench.beat, 'paper')
  const before = structuredClone(b.r)
  assert.throws(() => markFrame(b.r, 1, 4014, a.w), /不相符/)
  assert.throws(() => noteScreening(b.r, 1, a.w), /不相符/)
  assert.deepEqual(b.r, before)
  assert.ok(!savedFilmMark(a.w, 1, 4014))
  markFrame(b.r, 1, 4014, b.w)
  assert.equal(savedFilmMark(b.w, 1, 4014).bench.beat, 'paper')
  assert.throws(() => markFrame(b.r, 1, null, a.w), /不相符/)
  assert.equal(b.r.markers[1], 4014)
})

function bookmarkCards(s, day, id, note, beat) {
  s.to(90 * DAY)
  const { w, r } = s
  const shot = programme(w, 6).days.get(day).find((e) => e.id === id)
  assert.equal(shot.bench.kind, 'cards')
  assert.equal(shot.bench.beat, beat)
  assert.match(shot.detail, /从家里带来的纸.*索引卡/)
  assert.equal(sceneAt(w, id, 'all').cause, note)
  assert.equal(sceneAt(w, note, 'all').bench.beat, 'note')
  assert.equal(sceneAt(w, id), null)
  markFrame(r, 6, id, w)
  return shot
}

function onlyBookmark(w, r, day, shot) {
  assert.deepEqual(r.log, [])
  assert.equal(r.markers[6], shot.id)
  const page = programme(w, 6, r.markers[6])
  assert.equal(page.days.has(day), false)
  assert.equal(sceneAt(w, shot.id, 'all'), null)
  assert.deepEqual(page.bookmarked, shot)
  assert.deepEqual(savedFilmMark(w, 6, shot.id), shot)
}

test('旧版小满的第 45 天。初一在卡边画了短线，整天的片段都淡去后，接续仍能翻回这一幕', async () => {
  const s = originalCards()
  const shot = bookmarkCards(s, 45, 7294, 7131, 'cut')
  const { world, record } = await continueRecord(s.save(), when(365 * DAY))
  onlyBookmark(world, record, 45, shot)
})

test('只选阅读的第 48 天。初一把次序留在纸上，重开时书签还能找到那天唯一留下的画面', async () => {
  const d = draft('demo', 8, 'edge')
  d.interests = ['阅读']
  d.answers.unwind = 3
  d.answers.reading = 0
  const s = trip(startRecord(d, epoch, 206))
  const shot = bookmarkCards(s, 48, 7888, 7798, 'paper')
  const now = when(365 * DAY)
  const r = parseRecord(s.save(), now)
  onlyBookmark(await restore(r, now), r, 48, shot)
})

const places = {
  look: ['住处', 'activity', '从架上取下旧作', 2],
  note: ['住处', 'activity', '对照旧作留了张纸', 1],
  cut: [null, 'project', '调整细节', 2],
  paper: [null, 'project', '调整细节', 1],
  check: [null, 'project', '完成作品', 2],
  show: [null, 'public', '向路过的人开放', 0],
}

function event(shape, beat, id = 5, actor = 1) {
  const [room, kind, verb, touch] = places[beat]
  const place = room ?? (shape === 'wood' ? '工坊' : '图书馆')
  const island = '望潮岛',
    activity = '在做东西'
  return {
    id,
    at: id,
    actor,
    place,
    kind,
    verb,
    island,
    detail: '这一幕',
    participants: [actor],
    item: 5,
    shot: { island, place, activity, people: [actor] },
    bench: { kind: shape, piece: 1, beat, mark: beat === 'paper' ? 0 : 2, touch },
  }
}

test('动词、地点、手里拿的东西和单人镜头逐一对上，缺一项也不从今天的道具猜', () => {
  const worlds = { people: [{}, {}] }
  for (const shape of ['wood', 'cards'])
    for (const beat of Object.keys(places)) {
      const e = event(shape, beat)
      assert.deepEqual(benchPose(e), e.bench)
      assert.deepEqual(benchFrame(e), e.bench)
      const read = filmFrame(worlds, 1, e)
      assert.equal(benchFrame(read).piece, 1)
      assert.deepEqual(read.bench, e.bench)
      assert.notEqual(read.bench, e.bench)
      assert.ok(!filmFrame(worlds, 0, e))
      for (const key of [
        'id',
        'actor',
        'place',
        'kind',
        'verb',
        'island',
        'at',
        'detail',
        'shot',
        'item',
        'bench',
      ]) {
        assert.equal(benchFrame({ ...e, [key]: undefined }), null, key)
      }
      for (const diff of [
        { id: -1 },
        { actor: -1 },
        { actor: 8 },
        { at: -0 },
        { verb: '打理住处' },
        { place: '码头' },
        { item: 0 },
        { participants: null },
        { participants: [1, 0] },
        { participants: [2] },
        { island: '别处' },
      ]) {
        assert.equal(benchFrame({ ...e, ...diff }), null)
      }
      for (const diff of [
        { kind: 'paper' },
        { piece: -0 },
        { piece: 4 },
        { piece: 0.5 },
        { piece: '1' },
        { mark: 3 },
        { mark: -1 },
        { beat: 'help' },
        { touch: (e.bench.touch + 1) % 3 },
      ]) {
        const bad = { ...e, bench: { ...e.bench, ...diff } }
        assert.equal(benchFrame(bad), null)
        assert.equal(filmFrame(worlds, 1, bad), null)
      }
      for (const diff of [
        { people: [2] },
        { people: [0, 1] },
        { activity: [] },
        { island: '异地' },
        { place: '别处' },
      ]) {
        const bad = { ...e, shot: { ...e.shot, ...diff } }
        assert.equal(benchFrame(bad), null)
      }
      const withPrivate = {
        ...e,
        reason: '想起了曾经',
        cause: 3,
        bench: { ...e.bench, book: '私事', serial: 17, note: '私人笔记' },
      }
      assert.deepEqual(filmFrame(worlds, 1, withPrivate), read)
    }
})

test('不同手艺各留最早和最近。比对、抄记分开留，留草稿和留线是同一次取舍的两面', () => {
  const w = { events: [], origins: [], personal: [], milestones: [] }
  for (const actor of [0, 1]) {
    let start = actor * 100000
    for (const shape of ['wood', 'cards']) {
      for (const beat of ['look', 'note', 'cut', 'check', 'show']) {
        for (const index of [500, 900, 40, 920, 10, 731, 920, 10]) {
          const alternative = beat === 'cut' && index > 600 ? 'paper' : beat
          retainBench(w, event(shape, alternative, start + index, actor))
        }
        const ids = w.benchArchive[actor]
          .filter((e) => e.id > start)
          .map((e) => e.id)
          .sort((a, b) => a - b)
        assert.deepEqual(ids, [start + 10, start + 920])
        start += 1000
      }
    }
    const shots = w.benchArchive[actor]
    assert.equal(shots.length, 20)
    assert.equal(new Set(shots.map((e) => e.id)).size, 20)
    assert.equal(shots.filter((e) => e.bench.beat === 'cut').length, 2)
    assert.equal(shots.filter((e) => e.bench.beat === 'paper').length, 2)
  }
  const before = structuredClone(w)
  const bad = event('wood', 'note')
  bad.shot.people.push(-1)
  retainBench(w, bad)
  assert.deepEqual(w, before)
})

test('与此同时走进工坊，只看见他展开手边的纸。片段有来历，路人和通讯簿没有', () => {
  const s = sail()
  s.to(101606)
  const { w } = s
  const shot = filmFrame(
    w,
    1,
    w.events.find((e) => e.id === 11582),
  )
  assert.match(shot.detail, /从家里/)
  const state = watchState(w, shot)
  assert.equal(state.bench.mark, 1)
  assert.equal(state.direction.id, shot.id)
  assert.equal(state.people[0].name, '小屿')
  s.go('码头', '望潮岛')
  s.go('工坊')
  const stranger = playState(w, false).people.find((p) => p.id === 1)
  assert.match(stranger.activity, /手边的纸/)
  assert.doesNotMatch(JSON.stringify(stranger), /家里|住处|旧作|翻出|小屿/)
  assert.ok(!who(w, 1))
  s.go('码头')
  s.play('seek')
  s.go('工坊')
  const contact = who(w, 1)
  assert.equal(contact.activity, stranger.activity)
  assert.equal(contact.name, '小屿')
  assert.ok(!visibleEvents(w).some((e) => e.bench))
  const props = structuredClone(w)
  delete props.people[1].project
  delete props.people[1].workbook
  delete props.checkpoint.marking
  props.people[1].place = '码头'
  props.people[1].activity = '无关的事'
  assert.deepEqual(watchState(props, shot), state)
})

// Play with fictional departures only. Never opens a user save, account
// or local profile. node tools/checkpoint-bench.mjs [--full] [old checkout]
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { epoch, trip, when } from './checkpoint-folds.mjs'
import { blank, sample, seal } from '../next/origin.js'
import { NOD } from '../next/editions.js'
import { bindBook } from '../next/book-owner.js'
import { startRecord, markFrame, parseRecord, continueRecord } from '../next/vault.js'
import { DAY, sceneAt, visibleEvents } from '../next/events.js'
import { advance, createWorld } from '../next/world.js'
import { programme } from '../next/cinema.js'
import { benchFrame } from '../next/shelf-frame.js'
import { matches } from '../next/shelf-place.js'
import { visibleLine } from '../next/shelf-item.js'

export function draft(profile, count = 8, marking) {
  const paper =
    profile === 'white'
      ? { ...blank(epoch), name: '白桨', date: '2024-06-01', startMinute: 480 }
      : profile === 'demo'
        ? { ...sample(), date: '2024-06-01' }
        : {
            ...blank(epoch),
            name: '小桐',
            date: '2023-02-10',
            startMinute: 1051,
            interests: ['木工', '烹饪', '写作'],
            values: ['自由', '助人'],
            memories: [
              {
                title: '那张蓝凳',
                date: '2022-04-05',
                meaning:
                  '朋友借走奶奶的蓝凳，少条腿就拆了。老物件我一定会先约好归还。但刚做好的餐包我倒愿意分人。',
                axis: 'autonomy',
                shift: 15,
              },
            ],
            custom: true,
            answers: {
              walk: 0,
              station: 1,
              setback: 0,
              'free-day': 0,
              pay: 0,
              receiver: profile === 'radio' ? 1 : 0,
              poster: 1,
              supper: 1,
            },
            ink: [
              {
                color: 0,
                points: [
                  [165, 220],
                  [178, 79],
                  [336, 79],
                  [346, 216],
                ],
              },
            ],
          }
  if (paper.custom) for (const b of paper.branches) b.opportunity = '工坊留有待修的小船'
  if (marking !== undefined) paper.marking = marking
  return { ...paper, count }
}
export const sail = (profile = 'white', seed = 211, marking = 'edge', count = 8) =>
  trip(startRecord(draft(profile, count, marking), epoch, seed))

// The original 206 voyage used the two seat answers in the social
// portrait. They affected plans from departure and which later works
// displaced the old cards. Keep that whole history until the first reload.
export function originalCards(marking = 'edge') {
  const r = startRecord(draft('demo', 8, marking), epoch, 206)
  const { checkpoint, starts } = seal(r.draft, r.seed, '2026-12-30', NOD)
  const w = createWorld(checkpoint, starts, r.seed, NOD)
  bindBook(w, r)
  const s = trip(r, w)
  const save = () => JSON.stringify({ ...JSON.parse(s.save()), rules: NOD })
  async function reload() {
    const { record, world } = await continueRecord(save(), when(w.min))
    assert.deepEqual(record.chapters, [{ rules: NOD, min: w.min, count: r.log.length }])
    const { replayEdition, ...original } = w
    assert.equal(replayEdition, NOD)
    assert.deepEqual(world, original)
    const resumed = trip(record, world)
    assert.deepEqual(resumed.pages(), s.pages())
    assert.deepEqual(resumed.pool(), s.pool())
    return resumed.reload()
  }
  return { ...s, save, reload }
}

export function audit(w) {
  // One item, one place. Only a person who still owns an original
  // can keep a second-hand reminder in their private workbook.
  const ids = new Set()
  for (const p of [w.me, ...w.people]) {
    const { bag, shelf = [], onDesk, series } = p
    const items = [
      ...bag,
      ...shelf,
      onDesk?.item,
      series?.item,
      ...w.landmarks.filter((t) => t.owner === p.id),
      ...Object.values(p.chest ?? {}).map((x) => x.item),
    ].filter(Boolean)
    for (const t of items) {
      assert.equal(t.owner, p.id)
      assert.ok(!ids.has(t.id), 'Two originals #' + t.id)
      ids.add(t.id)
      for (const field of ['joint', 'checked', 'edge', 'opened', 'paper', 'workbook', 'spent'])
        assert.ok(!(field in t))
    }
    if (p === w.me) continue
    assert.ok(shelf.length + Number(!!onDesk) <= 12)
    if (onDesk) {
      assert.equal(p.place, '住处')
      assert.equal(p.location, p.island)
      assert.ok(onDesk.at <= w.min && p.nextAt > w.min)
      assert.ok(matches(p, onDesk.item))
    }
    const own = Object.values(p.workbook?.own ?? {})
    assert.ok(own.length <= 8 + 12 + 2 + 1)
    for (const data of own) {
      const t = items.find((t) => t.id === data.item)
      assert.ok(t, 'missing original #' + data.item)
      assert.equal(matches(p, t), data)
    }
    assert.ok((w.benchArchive?.[p.id]?.length ?? 0) <= 20)
  }
}

function proofOfRecall(r, repeated) {
  if (!repeated.length) return 0
  const compare = trip(r)
  let different = 0
  for (const group of Map.groupBy(repeated, (e) => e.at).values()) {
    const at = group[0].at
    compare.to(at - 1)
    const branch = structuredClone(compare.w)
    for (const e of group) {
      const note = branch.people[e.actor].project.paper
      assert.equal(note.home, e.cause)
      assert.ok(note.checked && note.check)
      delete note.checked
      delete note.check
    }
    advance(branch, 1)
    compare.to(at)
    for (const e of group) {
      const actual = compare.w.events.find((v) => v.id === e.id)
      const alternate = branch.events.find((v) => v.id === e.id)
      assert.deepEqual(actual, e)
      assert.equal(alternate.actor, e.actor)
      assert.equal(alternate.item, e.item)
      assert.ok(alternate.bench)
      if (alternate.bench.beat !== e.bench.beat) different++
    }
  }
  return different
}

// Follow all events in order, including decisions that disappear from
// the reels. Re-test a concrete decision at the same minute without the
// remembered check. Don't use the word 'changed' just for seeing a line.
export function countWorld(profile, seed, count, days = 90) {
  const r = startRecord(draft(profile, count), epoch, seed)
  const { w, to } = trip(r)
  const totals = {
    worlds: 1,
    lives: count,
    look: 0,
    note: 0,
    paper: 0,
    cut: 0,
    check: 0,
    show: 0,
    repeat: 0,
    changed: 0,
  }
  const repeated = []
  const byID = new Map()
  for (let d = 1; d <= days; d++) {
    const seq = w.seq
    to(d * DAY)
    const incoming = w.events.filter((e) => e.id > seq).reverse()
    assert.equal(incoming.length, w.seq - seq)
    for (const e of incoming)
      if (e.bench) {
        assert.deepEqual(benchFrame(e), e.bench)
        byID.set(e.id, e)
        totals[e.bench.beat]++
        if (['paper', 'cut'].includes(e.bench.beat) && byID.get(e.cause)?.bench.beat === 'note') {
          const source = byID.get(e.cause)
          assert.equal(source.actor, e.actor)
          assert.equal(source.bench.kind, e.bench.kind)
          assert.ok(source.at < e.at && source.at + 7 * DAY >= e.at)
          assert.notEqual(source.item, e.item)
          repeated.push(e)
        }
      }
    audit(w)
  }
  const all = visibleEvents(w, 'all')
  assert.equal(new Set(all.map((e) => e.id)).size, all.length)
  assert.equal(visibleEvents(w).filter((e) => e.bench).length, 0)
  for (const shot of all) if (shot.bench) assert.deepEqual(shot.bench, byID.get(shot.id).bench)
  totals.repeat = repeated.length
  totals.changed = proofOfRecall(r, repeated)
  return totals
}
export function survey() {
  for (const profiles of [
    ['white', 'demo'],
    ['stool', 'radio'],
  ]) {
    const group = {}
    for (const profile of profiles)
      for (const count of [2, 8])
        for (let seed = 201; seed <= 216; seed++) {
          try {
            const row = countWorld(profile, seed, count)
            for (const [key, n] of Object.entries(row)) group[key] = (group[key] ?? 0) + n
          } catch (error) {
            console.error({ profile, seed, count })
            throw error
          }
        }
    console.log(profiles.join(' + '), group)
    assert.ok(
      group.repeat &&
        group.changed &&
        group.look &&
        group.note &&
        group.cut &&
        group.paper &&
        group.check &&
        group.show,
    )
  }
}

// Real endings on both sides. The picture in the diary always comes
// from the earlier trip, even when a different work occupies the stand.
export async function photographs(marking = 'edge', cards = false) {
  const s = cards ? originalCards(marking) : sail('white', 211, marking)
  const owner = cards ? 6 : 1
  const { w, r } = s,
    p = w.people[owner]
  const sign = cards ? 9009 : 13182
  const home = cards ? 7131 : 11495
  const type = cards ? 'cards' : 'wood'
  const site = cards ? '图书馆' : '工坊'
  const first = cards ? 51 : 127,
    second = cards ? 253 : 380
  const at = (cards ? 55 : 90) * DAY
  s.to(at)
  const piece = w.landmarks.find((t) => t.id === second)
  assert.ok(piece)
  assert.equal(piece.owner, owner)
  assert.equal(piece.maker, owner)
  assert.equal(piece.sourceEvent, sign)
  const reel = programme(w, owner)
  assert.equal(reel.bench.find((e) => e.id === home).bench.beat, 'note')
  const old = sceneAt(w, home, 'all')
  assert.equal(old.item, first)
  for (const id of [sign, home]) {
    markFrame(r, owner, id, w)
    assert.ok(!sceneAt(w, id))
  }
  assert.deepEqual(w.me.known, [])
  assert.deepEqual(r.log, [])
  assert.equal(
    s.pool().some((page) => page.kind === 'display'),
    false,
  )
  assert.throws(() => s.edit('keep', home))
  s.go('码头', p.island)
  s.go(site)
  const e = w.events[0]
  assert.equal(e.kind, 'discovery')
  assert.equal(e.item, second)
  const page = s.pool().find((x) => x.id === e.id)
  assert.ok(page)
  assert.equal(page.exhibit.kind, type)
  assert.equal(page.exhibit.mark, piece.edgeMark ?? 0)
  assert.ok(page.text.includes(piece.name))
  assert.doesNotMatch(page.text, /草稿|家里|旧作|小屿|初一/)
  assert.equal(page.text.includes('短线'), !!piece.edgeMark)
  assert.ok(page.text.endsWith(visibleLine(piece)))
  s.edit('keep', page.id)
  s.go('码头')
  s.go('码头', w.me.home)
  s.go('住处')
  s.to(DAY * 180)
  audit(w)
  assert.deepEqual(s.pages(), [{ front: null, back: page }])
  if (cards) assert.ok(!w.landmarks.some((t) => t.id === second))
  const next = await s.reload()
  assert.equal(programme(next.w, owner, next.r.markers[owner]).bookmarked.id, home)
  return { name: p.name, home: old.at, first, second, at, discovery: page.text }
}

async function prior(path) {
  const load = (file) => import(pathToFileURL(resolve(path, 'next', file)))
  const before = await load('vault.js')
  const { advance: oldAdvance } = await load('world.js')
  for (const boundary of [0, 34998, 35146, 101029, DAY * 90]) {
    const r = before.startRecord(draft('white'), epoch, 211)
    const old = trip(r, before.baseWorld(r), before, oldAdvance)
    old.to(boundary)
    const text = old.save(),
      now = when(boundary)
    const { record, world } = await continueRecord(text, now)
    assert.equal(old.save(), text)
    assert.equal(world.min, boundary)
    assert.deepEqual(world, old.w)
    assert.equal(programme(world, 1).bench.length, 0)
    assert.ok(!Object.hasOwn(world.checkpoint, 'marking'))
    const altered = JSON.parse(text)
    altered.draft.marking = 'edge'
    await assert.rejects(continueRecord(JSON.stringify(altered), now))
    const fake = structuredClone(record)
    fake.draft.marking = 'edge'
    assert.throws(() => parseRecord(JSON.stringify(fake), now))
    const s = trip(record, world)
    s.to(boundary + 60 * DAY)
    for (const shot of visibleEvents(world, 'all')) if (shot.bench) assert.ok(shot.at > boundary)
    assert.ok(visibleEvents(world, 'all').some((e) => e.bench))
    if (boundary === 34998) assert.ok(!world.people[1].workbook?.own[127])
    audit(world)
    await s.reload()
  }
  // The old addressee had a letter in transit at the boundary. The
  // envelope keeps the meaning calculated when it was posted.
  const line = '今天想和你说句话，收到不用回信。'
  const r = before.startRecord(draft('white'), epoch, 211)
  const old = trip(r, before.baseWorld(r), before, oldAdvance)
  old.to(101029)
  old.go('码头', '望潮岛')
  old.play('seek')
  old.play('write', { target: 1, text: line })
  const prior = old.w.people[1].mail
  assert.equal(prior.silent, false)
  const { record, world } = await continueRecord(old.save(), when(101029))
  assert.deepEqual(world.people[1].mail, prior)
  const here = trip(record, world)
  here.to(prior.due)
  assert.ok(visibleEvents(world).some((e) => e.actor === 1 && e.kind === 'message'))
  here.to(prior.due + 190)
  here.play('write', { target: 1, text: line })
  assert.equal(world.people[1].mail.silent, true)
  await here.reload()
  console.log('Five real boundaries and a letter in transit from', before.RULES)
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  for (const cards of [false, true])
    for (const marking of ['paper', 'edge']) console.log(marking, await photographs(marking, cards))
  for (const path of process.argv.slice(2).filter((t) => t !== '--full')) await prior(path)
  if (process.argv.includes('--full')) survey()
}

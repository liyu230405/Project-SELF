// Compare first meetings, passing nods and another encounter after a visit.
// Only fictional people. node tools/checkpoint-greeting.mjs [--full] [previous checkout]
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import * as ledger from '../next/vault.js'
import { blank, sample } from '../next/origin.js'
import { advance, OPPORTUNITIES } from '../next/world.js'
import { DAY, coPresent, visibleEvents, who } from '../next/events.js'
import { currentVisit } from '../next/reunion.js'
import { tableTopics } from '../next/conversation.js'
import { greetingWish } from '../next/greeting.js'
import { epoch, trip, when } from './checkpoint-folds.mjs'

const live = { ledger, step: advance }
const target = 0
// A second, independent preference for solitude keeps the introduction
// fixture at 25. An answer about resting no longer decides a greeting.
export const answers = { walk: 0, thought: 0, poster: 1, unwind: 4 }
export function departed(seed, options = {}, edition = live) {
  const d = {
    ...blank(epoch),
    name: '远灯',
    date: '2024-06-01',
    startMinute: 500,
    count: 2,
    memories: [
      { date: '2017-06-03', title: '黑色木马', meaning: '试骑时摔了跤', axis: '', shift: 0 },
      { date: '2018-01-12', title: '第一炉蛋糕', meaning: '烤成了木炭', axis: '', shift: 0 },
    ],
    answers,
    ...options,
  }
  const r = edition.ledger.startRecord(d, epoch, seed)
  return trip(r, edition.ledger.baseWorld(r), edition.ledger, edition.step)
}

export function beach() {
  const d = {
    ...blank(epoch),
    name: '木桥',
    date: '2024-06-01',
    startMinute: 500,
    count: 2,
    interests: ['绘画'],
    custom: true,
  }
  d.branches.forEach((b) => (b.opportunity = OPPORTUNITIES[3]))
  const s = departed(202, d)
  s.go('海边')
  s.play('collect')
  s.play('make', { item: s.w.me.bag[0].id })
  s.to(394)
  assert.deepEqual(s.w.events[0].participants, [1, 0])
  assert.ok(s.w.people.every((p) => coPresent(p, s.w.me)))
  assert.deepEqual(s.w.me.known, [])
  assert.equal(visibleEvents(s.w).length, 4)
  return s
}

function findOnIsland(s, minute) {
  const p = s.w.people[target]
  s.to(minute)
  if (s.w.me.island !== p.island) s.go('码头', p.island)
  if (
    p.location !== p.island ||
    p.place === '住处' ||
    p.away ||
    p.sleeping ||
    p.withFriendUntil > minute ||
    p.talkingUntil ||
    p.withMeUntil > minute
  )
    return false
  s.go(p.place)
  assert.ok(coPresent(s.w.me, p))
  return true
}

// First day I met him. Later, if he asks, accept an actual invitation
// and ask about one piece. Only look for him in public on his home island.
export function afterVisit(seed, edition = live) {
  const s = departed(seed, {}, edition)
  const { w, to, play, go } = s
  const p = w.people[target]
  if (!findOnIsland(s, 0) || play('greet', { target }).outcome !== 'declined') return null
  go('码头', w.me.home)
  for (let day = 1; day <= 20; day++) {
    if (day * DAY < w.min) continue
    to(day * DAY)
    const date = w.me.appointments.find((a) => a.target === target && a.status === 'pending' && a.at > w.min)
    if (!date) continue
    play('accept', { target })
    to(date.at - 1)
    go('码头', date.island)
    go(date.place)
    to(date.at)
    const meeting = currentVisit(w, target)
    if (!meeting) continue
    const paper = tableTopics(w, target)[0]
    if (paper)
      play('speak', { target, moment: paper.moment, paper: paper.source, voice: 'ask', clip: 0, page: 0 })
    play('goodbye', { target, visit: meeting.id })
    go('码头', w.me.home)
    const firstDay = Math.floor(w.min / DAY) + 1
    for (let n = 0; n < 14; n++) if (findOnIsland(s, (firstDay + n) * DAY + 120)) return s
    return null
  }
  return null
}

const profiles = {
  quiet: { answers },
  joint: { answers: { ...answers, poster: 0 } },
  blank: { answers: {} },
  sample: { ...sample(), date: '2024-06-01', count: 2, startMinute: 500 },
  outgoing: { answers: { walk: 1, poster: 1, unwind: 0 } },
  private: { answers: {}, overrides: { social: 8, autonomy: 95 } },
}
function discover(start, options, edition, n) {
  const totals = { accepted: 0, nod: 0, declined: 0, encountered: 0, both: 0 }
  for (let seed = start; seed < start + n; seed++) {
    const s = departed(seed, options, edition)
    const outcomes = new Set()
    for (let day = 0; day < 30; day++) {
      if (!findOnIsland(s, day * DAY + 120)) continue
      const r = s.play('greet', { target })
      totals[r.outcome]++
      outcomes.add(r.outcome)
      if (r.outcome === 'nod' && !s.w.me.known.length) {
        assert.equal(who(s.w, 0), null)
        assert.equal(who(s.w, -1, 0), null)
      }
    }
    if (outcomes.size) totals.encountered++
    if (outcomes.has('accepted') && outcomes.size > 1) totals.both++
  }
  return totals
}

async function compare(edition, full = false) {
  for (const start of full ? [1, 201] : [201]) {
    for (const key of Object.keys(profiles)) {
      const row = discover(start, profiles[key], edition, full ? 16 : 4)
      console.log(edition.ledger.RULES, start, key, JSON.stringify(row))
      if (!['quiet', 'joint', 'private'].includes(key)) continue
      if (edition === live) assert.equal(row.both, row.encountered)
      else if (key !== 'joint') assert.equal(row.accepted, 0)
    }
  }
}

async function boundary(previous) {
  const upgrade = async (s) => {
    const raw = s.save()
    const { record, world } = await ledger.continueRecord(raw, when(s.w.min))
    assert.equal(s.save(), raw)
    assert.deepEqual(world, s.w)
    return trip(record, world)
  }
  for (const phase of ['before', 'alone', 'later']) {
    const s = departed(7, {}, previous)
    s.go('码头', '南栖')
    if (phase !== 'before') assert.equal(s.play('greet', { target }).outcome, 'declined')
    if (phase === 'later') s.to(DAY + 120)
    const n = await upgrade(s)
    if (phase === 'alone') {
      assert.equal(ledger.intervene(n.r, n.w, { type: 'greet', target }).ok, false)
      assert.equal(n.w.people[0].relationships[-1].aloneUntil, 15)
    } else {
      const out = n.play('greet', { target })
      assert.equal(out.outcome, phase === 'before' ? 'nod' : 'accepted')
      assert.equal(n.w.me.known.length, phase === 'before' ? 0 : 1)
    }
    await n.reload()
  }
  for (const met of [false, true]) {
    const old = afterVisit(3, previous)
    if (met) assert.equal(old.play('greet', { target }).outcome, 'declined')
    const n = await upgrade(old)
    if (!met) assert.equal(n.play('greet', { target }).outcome, 'accepted')
    else assert.equal(n.w.people[0].relationships[-1].aloneUntil, 21740)
    await n.reload()
  }
  console.log('Five boundaries, before and after a real visit', previous.ledger.RULES)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const full = process.argv.includes('--full')
  await compare(live, full)
  const sample = { reached: 0, accepted: 0, nod: 0, declined: 0, changed: 0 }
  for (let seed = 1; seed <= (full ? 64 : 8); seed++) {
    const s = afterVisit(seed)
    if (!s) continue
    const p = s.w.people[0],
      b = p.relationships[-1]
    const without = greetingWish(s.w, p, { ...b, lastMeeting: undefined })
    if (without !== greetingWish(s.w, p)) sample.changed++
    sample.reached++
    sample[s.play('greet', { target }).outcome]++
    await s.reload()
  }
  console.log('Real return encounters. Same moment without the last visit in memory', sample)
  for (const path of process.argv.slice(2).filter((x) => x !== '--full')) {
    const load = (file) => import(pathToFileURL(resolve(path, 'next', file)))
    const previous = { ledger: await load('vault.js'), step: (await load('world.js')).advance }
    await boundary(previous)
    await compare(previous, full)
  }
}

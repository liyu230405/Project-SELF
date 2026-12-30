// Fictional worlds only. One visitor takes four independent routes from
// each invitation. The late routes leave the original paper unsigned.
// node tools/checkpoint-words.mjs --full   for all 104 starting points.
import assert from 'node:assert/strict'
import { localPages, savedLine } from '../next/bulletin.js'
import { tableTopics, possibleLines, speechDraft } from '../next/conversation.js'
import { DAY, sceneAt, who } from '../next/events.js'
import { playState } from '../next/scenes.js'
import { act, advance } from '../next/world.js'
import { start } from '../tests/fixtures/island-post.mjs'

const full = process.argv.includes('--full')
const groups = [
  [2, 64],
  [8, 16],
  [4, 24],
]
const after = [0, 1, 7, 90]

function must(w, type, args = {}) {
  const r = act(w, { type, ...args })
  assert.ok(r.ok, JSON.stringify([w.seed, w.min, type, r.message]))
  return r
}
function travel(w, island, place = '码头') {
  if (w.me.island !== island || w.me.place !== place) must(w, 'travel', { island, place })
}
function visit(w, letter, days, tally, checkOptions) {
  const { target, source, island, place, subject } = letter
  const t = tally[days]
  t.tried++
  assert.equal(tableTopics(w, target).length, 0)
  travel(w, island)
  // Public title and signature decide which page to try. Do not query
  // private serial numbers until checking the outcome of the choice.
  const by = who(w, target).name
  const pages = localPages(w).filter((p) => p.by === by && p.title === subject.title)
  for (const p of pages) must(w, 'readPage', { item: p.id })
  if (pages.length) must(w, 'copyLine', { target, page: pages[0].id, line: 0, replace: 0 })
  if (!days) travel(w, island, place)
  else {
    const seen = playState(w, false).people.find((p) => p.id === target && p.name === by)
    if (seen) {
      travel(w, island, seen.place)
      assert.equal(tableTopics(w, target).length, 0)
      act(w, { type: 'greet', target })
    }
  }
  const topic = tableTopics(w, target).find((p) => p.source === source)
  if (!topic) return
  t.eligible++
  assert.equal(topic.message, sceneAt(w, source).detail)
  assert.equal(topic.arranged, !days)
  assert.equal(topic.title, subject.title)
  const line = savedLine(w, target)
  if (line) {
    const clip = w.me.relationships[target].clipping
    assert.equal(!!topic.line, clip.serial === subject.serial && clip.owner === target)
    if (topic.line) t.quoted++
    else t.sameTitle++
  }
  const choices = possibleLines(topic)
  assert.equal(choices.length, topic.line ? 5 : 3)
  for (const a of choices) assert.ok(speechDraft(w, a))
  const others = checkOptions ? choices.slice(1).map((a) => must(structuredClone(w), 'speak', a)) : []
  const author = w.people[target]
  const address = author.relationships[-1]
  const trust = address.trust
  const inventory = w.me.bag.map((x) => x.id)
  const result = must(w, 'speak', choices[0])
  assert.equal(address.trust, trust)
  assert.deepEqual(
    w.me.bag.map((x) => x.id),
    inventory,
  )
  assert.equal(sceneAt(w, result.reply).cause, result.question)
  assert.equal(sceneAt(w, result.question).cause, source)
  for (const r of others) assert.equal(r.outcome, result.outcome)
  if (others.length) {
    t.alternatives++
    if (others.some((r) => r.message !== result.message)) t.different++
  }
  t[result.outcome]++
  assert.equal(tableTopics(w, target).length, 0)
  assert.equal(act(w, choices.at(-1)).ok, false)
}

function simulate(count, seed, tally) {
  const { w } = start(seed, count === 4, true, count)
  const end = 30 * DAY + w.min
  const seen = new Set()
  while (w.min < end) {
    let next = end
    for (const p of w.people) next = Math.min(next, p.nextAt, p.mail?.due ?? Infinity)
    for (const d of w.me.appointments) next = Math.min(next, d.at)
    for (const c of w.tableTalks ?? []) next = Math.min(next, c.at)
    advance(w, next - w.min)
    for (const card of w.me.appointments) {
      if (seen.has(card.source) || !card.subject) continue
      seen.add(card.source)
      assert.equal(card.status, 'pending')
      // An acceptance changes the timeline. Never use that branch's paper
      // numbers to find a bulletin page on one of the other three routes.
      const early = structuredClone(w)
      const late = structuredClone(w)
      must(early, 'accept', { target: card.target })
      for (const days of after) {
        const branch = days ? late : early
        advance(branch, card.at + days * DAY - branch.min)
        visit(days ? structuredClone(branch) : branch, card, days, tally, full ? seed % 5 === 1 : seed === 1)
      }
    }
  }
}

for (const [count, usual] of groups) {
  const seeds = full ? usual : 3
  const tally = Object.fromEntries(
    after.map((days) => [
      days,
      {
        tried: 0,
        eligible: 0,
        quoted: 0,
        sameTitle: 0,
        tell: 0,
        pass: 0,
        quiet: 0,
        alternatives: 0,
        different: 0,
      },
    ]),
  )
  for (let seed = 1; seed <= seeds; seed++) simulate(count, seed, tally)
  for (const days of after) {
    const t = tally[days]
    assert.ok(t.tried > 0)
    assert.equal(t.eligible, t.tell + t.pass + t.quiet)
    console.log(count, 'selves', seeds, 'seeds', days, 'days later', JSON.stringify(t))
  }
}

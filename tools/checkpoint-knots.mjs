// A real, unattended print and a rope I made myself. No fixture has
// access to an installed game, file or real player's personal history.
// node tools/checkpoint-knots.mjs [--full]
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { sample } from '../next/origin.js'
import { startRecord } from '../next/vault.js'
import { DAY, pick, roll, sceneAt, visibleEvents } from '../next/events.js'
import { filmFrame } from '../next/film-marks.js'
import { localPrint } from '../next/postcards.js'
import { myCords, layCord, lastLine } from '../next/knot-table.js'
import { prepareCourse } from '../next/knot-course.js'
import { epoch, trip } from './checkpoint-folds.mjs'

export const setup = (draft = {}, seed = 4201781) =>
  trip(startRecord({ ...sample(), date: '2026-12-30', ...draft }, epoch, seed))
export function tie(s) {
  s.play('collect')
  s.play('make', { item: s.w.me.bag[0].id })
  return myCords(s.w)[0].id
}
export function place(s, id = myCords(s.w)[0]?.id) {
  return layCord(s.r, s.w, id)
}
export function visit(s) {
  s.to(90 * DAY)
  s.go('码头', '云角')
  const print = localPrint(s.w)
  assert.ok(print && print.title === '歇脚的地方')
  assert.equal(print.held, false)
  return print
}

// Compare the *same* arrangement, down to the direction of the backing.
// Most additional lines do not act like a wall. They can join two bands
// that once needed a bridge each. Count possibilities, not player choices.
function paired(papers) {
  const origin = prepareCourse(papers.find((p) => p.kind === 'origin').ink)
  const copy = prepareCourse(papers.find((p) => p.kind === 'copy').ink)
  const rows = [240, null].map((anchor) => {
    const counts = { both: 0, origin: 0, copy: 0, neither: 0, short: 0 }
    for (let left = 24; left <= 274; left++) {
      for (let right = 24; right <= 274; right++) {
        const pose = { left, right, anchor, color: 1 }
        const a = origin(pose)
        const b = copy(pose)
        assert.equal(a.length, b.length)
        const key = a.tooLong ? 'short' : a.okay ? (b.okay ? 'both' : 'origin') : b.okay ? 'copy' : 'neither'
        counts[key]++
      }
    }
    return counts
  })
  assert.deepEqual(rows, [
    { both: 6049, origin: 13900, copy: 255, neither: 16863, short: 25934 },
    { both: 16133, origin: 20931, copy: 2, neither: 1, short: 25934 },
  ])
  console.log('Departure paper and a print from Yun Jiao, with and without an anchor', rows)
}

async function inspect(full) {
  const s = setup()
  const cord = tie(s)
  const print = visit(s)
  s.play('copyCard', { edition: print.edition })
  const table = place(s, cord)
  if (full) paired(table.papers)
  table.select(1)
  const before = s.save()
  table.run({ left: 184, right: 82, anchor: null, color: 1 })
  table.storeLine()
  assert.equal(s.save(), before)
  assert.deepEqual(s.w.me.known, [])
  table.run({ left: 110, right: 82, anchor: null, color: 1 })
  const proof = table.proofOfLine()
  table.saveToSketch()
  assert.equal(s.r.log.length, 4)
  const draft = await s.reload()
  assert.equal(lastLine(draft.w), null)
  assert.deepEqual(draft.r.pencil, s.r.pencil)
  const { go, play, to, w, r } = draft
  go('码头', w.me.home)
  play('drawCard', r.pencil)
  assert.deepEqual(w.me.card.ink, proof.image)
  const source = w.me.card.source
  play('issueCard', { version: 1, title: '再过去一次' })
  const signed = structuredClone(w.me.card.board)
  for (let i = 1; i <= 24 - proof.add.length; i++) {
    to((90 + i) * DAY)
    play('drawCard', { version: i, turn: i % 2 === 1, strokes: [{ color: i % 6, points: [[50 + i, 60]] }] })
  }
  for (let i = 0; i < 90; i++) {
    to((115 + i) * DAY)
    go('工坊')
    go('码头')
  }
  to(365 * DAY)
  assert.ok(!visibleEvents(w).some((e) => e.id === source))
  const resumed = await draft.reload()
  const fullPage = place(resumed, cord)
  assert.deepEqual(
    fullPage.papers.map((p) => p.kind).filter((k) => k !== 'mine'),
    ['copy', 'origin'],
  )
  assert.equal(fullPage.papers.length, 26)
  assert.deepEqual(fullPage.papers.find((p) => p.version === 1).ink, proof.image)
  const old = fullPage.papers.findIndex((p) => p.version === 1)
  fullPage.select(old, true)
  fullPage.run({ left: 157, right: 152, anchor: 145, color: 4 })
  assert.ok(!fullPage.proofOfLine().fits)
  assert.throws(() => fullPage.saveToSketch(), /空白笔数/)
  fullPage.storeLine()
  assert.equal(fullPage.sheet.version, 1)
  assert.equal(fullPage.sheet.reverse, true)
  assert.equal(resumed.save(), draft.save())
  assert.deepEqual(resumed.w.me.card.board, signed)
  assert.deepEqual(resumed.w.me.card.prints, s.w.me.card.prints)
  console.log('A year on', {
    log: r.log.length,
    versions: w.me.card.version,
    printed: signed.version,
    held: w.me.card.prints.length,
  })
}
// The witness is for tests only. A different ink is allowed to matter
// *only* after another self actually takes an exhibited impression. Never
// infer an influence from two coincidentally identical colors.
export function colors(seed, mode) {
  const s = setup({}, seed)
  const { w, r, play } = s
  const table = place(s, tie(s))
  const pose =
    mode === 'cross'
      ? { left: 45, right: 45, anchor: 145, color: 1 }
      : { left: 135, right: 135, anchor: 240, color: mode === 'purple' ? 4 : 1 }
  const { route } = table.run(pose)
  assert.equal(route.okay, mode === 'cross')
  table.storeLine()
  table.run(pose)
  table.proofOfLine()
  if (mode !== 'trial') table.saveToSketch()
  if (!['trial', 'draft'].includes(mode)) play('drawCard', r.pencil)
  if (!['trial', 'draft', 'private'].includes(mode)) play('issueCard', { version: 1, title: '没靠岸' })
  if (mode === 'withdraw') play('pullCard', { edition: w.me.card.board.edition })
  s.to(90 * DAY)
  assert.deepEqual(w.me.known, [])
  assert.ok(!visibleEvents(w).some((e) => e.actor !== -1 && e.kind === 'postcard'))
  const people = w.people.map(({ card: c, id, island }) => {
    const copy = c.prints.find((p) => p.owner === -1)
    if (!copy) return {}
    assert.deepEqual(copy.ink, w.me.card.board.ink)
    assert.equal(copy.edition, w.me.card.board.edition)
    if (copy.source !== c.borrowed) return { at: copy.takenAt }
    const taken = sceneAt(w, copy.source, 'all')
    const made = sceneAt(w, c.source, 'all')
    assert.ok(copy.takenAt < made.at && made.cause === taken.id)
    assert.ok(filmFrame(w, id, taken) && filmFrame(w, id, made))
    // A star map can end in the complementary sea color. Check the
    // actual pigment acquired and the strokes added with that pigment.
    const color = pick(copy.ink, roll(w, id, 713, copy.takenAt)).color
    const added = c.version === 2 ? c.ink.slice(-2) : c.ink.slice(w.checkpoint.ink.length)
    assert.ok(added.some((stroke) => stroke.color === color))
    const issue = c.issued?.find((p) => p.at >= made.at)
    if (issue) {
      const shown = sceneAt(w, issue.edition, 'all')
      assert.equal(shown.cause, made.id)
      assert.deepEqual(filmFrame(w, id, shown).print.ink, issue.ink)
    }
    return {
      island,
      at: copy.takenAt,
      drew: made.at,
      color,
      issued: issue?.at,
      title: issue?.title,
      remains: !!issue && issue.edition === c.board?.edition,
    }
  })
  return { s, people }
}

function compareInks() {
  const counts = { total: 0, took: 0, used: 0, changed: 0, shown: 0, remains: 0 }
  for (const seed of [4201781, ...Array.from({ length: 12 }, (_, i) => 101 + i)]) {
    const trial = colors(seed, 'trial'),
      draft = colors(seed, 'draft')
    assert.deepEqual(trial.s.w, draft.s.w)
    for (const result of [trial, draft, colors(seed, 'private'), colors(seed, 'withdraw')])
      assert.ok(result.people.every((p) => p.at === undefined))
    const rust = colors(seed, 'red'),
      purple = colors(seed, 'purple')
    assert.deepEqual(rust.people, colors(seed, 'cross').people)
    for (const [i, a] of rust.people.entries()) {
      const b = purple.people[i]
      counts.total++
      if (a.at !== undefined) counts.took++
      if (a.drew !== undefined) counts.used++
      assert.deepEqual({ ...a, color: null }, { ...b, color: null })
      if (a.color === b.color) continue
      assert.deepEqual([a.color, b.color], [1, 4])
      counts.changed++
      if (a.issued !== undefined) counts.shown++
      if (a.remains) {
        counts.remains++
        for (const { s } of [rust, purple]) {
          s.go('码头', a.island)
          const p = localPrint(s.w)
          assert.equal(p.title, a.title)
          s.play('copyCard', { edition: p.edition })
          const t = place(s)
          assert.equal(t.selectPrint(p.edition).title, p.title)
          t.run({ left: 135, right: 135, anchor: 240, color: 1 })
          assert.deepEqual(s.w.me.known, [])
        }
      }
    }
  }
  console.log('Same pose in two colors, thirteen fictional starts with three other selves', counts)
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await inspect(process.argv.includes('--full'))
  if (process.argv.includes('--full')) compareInks()
}

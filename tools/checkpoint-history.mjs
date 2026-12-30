// Compare complete, independently simulated histories. Only pass trusted
// local source checkouts of prior revisions, never user saves or profiles.
// node tools/checkpoint-history.mjs /path/to/47f9ed4 /path/to/e0223bf
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { continueRecord, pack, parseRecord, restore, intervene, canContinue } from '../next/vault.js'
import { savedFilmMark } from '../next/film-marks.js'
import { advance } from '../next/world.js'
import { ENCOUNTERS, SILL, FAIR, BREAK } from '../next/editions.js'

const day = 1440
const epoch = Date.UTC(2026, 11, 30)
const at = (m) => epoch + 60000 * m

async function compare(dir) {
  const load = (file) => import(pathToFileURL(resolve(dir, 'next', file)))
  const before = await load('vault.js')
  const { blank } = await load('origin.js')
  const { reels } = await load('scenes.js')
  const { savedFilmMark: oldMark } = await load('film-marks.js')
  const { advance: oldAdvance } = await load('world.js')
  const { openDay } = await load('visits.js')
  assert.ok(canContinue(before.RULES), 'Expected an earlier, supported revision')
  let checked = 0,
    agreements = 0,
    appointments = 0,
    fair = 0
  for (const count of [2, 8]) {
    for (const seed of [0, 1, 5, 6, 7, 15, 65, 155, 387, 4201781, 2545174404, 4294967295]) {
      const r = before.startRecord(
        {
          ...blank(epoch),
          count,
          date: '2024-06-01',
          name: '白苔',
          startMinute: seed % 2 ? 120 : 480,
          interests: ['种植', '绘画', '木工'],
          values: ['自由', '好奇', '亲密'],
          answers: { unwind: seed % 5, reading: 4 - (seed % 5) },
          ink: [
            {
              color: 3,
              points: [
                [96, 150],
                [208, 69],
                [386, 146],
              ],
            },
          ],
        },
        epoch,
        seed,
      )
      const w = before.baseWorld(r)
      const doing = (type, options = {}) => {
        const answer = before.intervene(r, w, { type, ...options })
        assert.ok(answer.ok, type + ' / ' + answer.message)
        return answer
      }
      doing('travel', { place: '菜园' })
      doing('collect')
      doing('make')
      if (before.RULES !== ENCOUNTERS) {
        doing('travel', { place: '住处' })
        const pot = { item: w.me.bag[0].id }
        doing('placePot', { ...pot, side: seed % 2 ? 1 : -1 })
        doing('markPot', pot)
      }
      before.holdPencil(r, w, false, [
        {
          color: 2,
          points: [
            [70, 92],
            [112, 102],
          ],
        },
      ])
      doing('travel', { island: w.people[0].island, place: '码头' })
      doing('seek')
      if (![ENCOUNTERS, SILL, FAIR].includes(before.RULES)) {
        doing('travel', { place: '面包店' })
        doing('sitDown', { work: w.me.breakWork.source })
        doing('askBreak', { target: 0, seat: w.me.breaks[0].id })
        doing('travel', { place: '码头' })
      }
      doing('write', { target: 0, text: '给你捎了一张没画完的明信片。' })
      const invite = doing('invite', { target: 0, at: 90 })
      if (invite.outcome === 'countered') doing('accept', { target: 0 })
      if (![ENCOUNTERS, SILL, FAIR].includes(before.RULES)) {
        oldAdvance(w, 5)
        doing('write', { target: 0, text: '请不要再邀约。' })
        if (before.RULES !== BREAK) doing('setContact', { target: 0, channel: 'mail', setting: 'week' })
      }
      if (w.me.appointments.length) appointments++
      if (w.me.appointments.some((a) => a.status === 'agreed')) agreements++
      const weekend = openDay(w)
      if (seed % 3 === 0 && before.RULES !== 'isles-sill-7' && before.RULES !== ENCOUNTERS) {
        oldAdvance(w, weekend.start - w.min)
        if (w.me.island !== weekend.island) doing('travel', { island: weekend.island, place: '码头' })
        doing('travel', { place: weekend.place })
        doing('fairPage', { day: 0, source: 'local', ref: 0, kind: 0, mode: 1, share: true })
        fair++
      }
      if (seed % 2 === 1) oldAdvance(w, day + 17)
      for (const owner of [0, count - 1]) {
        const reel = reels(w, owner)
        const frame = reel.find((f) => f.verb === '参加开放日') ?? reel[0]
        before.markFrame(r, owner, frame.id, w)
      }
      const original = before.pack(r, w, at(w.min))
      const until = w.min + [0, 480, 7 * day, 37 * day][seed % 4]
      const expected = await before.restore(before.parseRecord(original, at(until)), at(until))
      const { world, record, passed } = await continueRecord(original, at(until))
      assert.equal(passed, until - w.min)
      assert.deepEqual(world, expected)
      assert.deepEqual(record.pencil, r.pencil)
      assert.deepEqual(record.log, r.log)
      for (const owner of [0, count - 1]) {
        const id = r.markers[owner]
        const frame = oldMark(expected, owner, id)
        assert.ok(frame)
        assert.deepEqual(savedFilmMark(world, owner, id), frame)
      }
      assert.ok(intervene(record, world, { type: 'travel', island: world.me.home, place: '码头' }).ok)
      advance(world, day + 125)
      const copy = pack(record, world, at(world.min))
      const restored = await restore(parseRecord(copy, at(world.min)), at(world.min))
      assert.deepEqual(restored, world)
      checked++
    }
  }
  assert.ok(agreements > 0)
  console.log('✓', before.RULES, { checked, appointments, agreements, fair })
}

const roots = process.argv.slice(2)
assert.ok(roots.length, 'Pass one or more trusted earlier source trees as arguments')
for (const dir of roots) await compare(dir)

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { programme } from '../next/cinema.js'
import { DAY, sceneAt, visibleEvents } from '../next/events.js'
import { fairDescription, fairPicture } from '../next/fair-album.js'
import { fairDesk, fairPages } from '../next/fair.js'
import { blank } from '../next/origin.js'
import { playState, watchState } from '../next/scenes.js'
import { baseWorld, intervene, markFrame, pack, parseRecord, restore, startRecord } from '../next/vault.js'
import { advance } from '../next/world.js'

const epoch = 1798617600000
function fresh(seed = 7) {
  const r = startRecord(
    { ...blank(epoch), date: '2024-06-01', startMinute: 120, count: 2, name: '小益' },
    epoch,
    seed,
  )
  const w = baseWorld(r)
  function doIt(args) {
    const result = intervene(r, w, args)
    assert.ok(result.ok, result.message)
  }
  return { w, r, doIt }
}

test('公开后有人自愿参考，后来收回仍能回看双方当时的纸，不揭露出处、地址或自动入册', async () => {
  const { r, w, doIt } = fresh()
  advance(w, 1040)
  doIt({ type: 'travel', island: '南栖', place: '潮汐站' })
  doIt({ type: 'fairPage', day: 0, source: 'local', ref: 0, kind: 1, mode: 0, share: true })
  advance(w, 6)
  const [shot] = programme(w, 0).fair
  assert.equal(shot.at, 1046)
  assert.equal(shot.fairPage.shared, false)
  const [first] = fairPages(w)
  assert.deepEqual(shot.fairPage.left, { ...first.right, from: 'table' })
  assert.equal(shot.fairPage.left.from, 'table')
  assert.equal(fairDesk(w).table.length, 0)
  assert.equal(sceneAt(w, shot.id), null)
  assert.equal(playState(w, false).fairPage, undefined)
  const pretty = fairPicture(w, shot.fairPage)
  assert.match(pretty, /桌上的无名拓样/)
  assert.match(pretty, /当时只夹进了手记/)
  assert.match(fairDescription(shot.fairPage), /有人留在桌上的双峰纸带/)
  assert.doesNotMatch(pretty, /小益|阿澜|小屿|data-a=|data-owner=|通信地址/)
  assert.doesNotMatch(JSON.stringify(shot.fairPage), /owner|actor|target|author|eventId|小益|阿澜|小屿/)
  doIt({ type: 'removeFairPrint', day: 0 })
  const saved = structuredClone(w)
  const view = watchState(w, shot)
  view.fairPage.left.kind = 0
  assert.equal(shot.fairPage.left.kind, 1)
  shot.fairPage.left.kind = 0
  first.right.mode = 1
  assert.deepEqual(w, saved)
  assert.equal(fairPicture(w, programme(w, 0).fair[0].fairPage), pretty)
  assert.equal(fairPages(w).length, 1)
  assert.deepEqual(w.me.known, [])
  assert.equal(r.log.length, 3)
  assert.equal(
    visibleEvents(w).some((e) => e.fairPage && e.actor !== -1),
    false,
  )

  const later = epoch + 90 * DAY * 60000
  const restored = await restore(parseRecord(pack(r, w, epoch + w.min * 60000), later), later)
  assert.equal(fairPicture(restored, programme(restored, 0).fair[0].fairPage), pretty)
  assert.equal(fairDesk(restored), null)
  assert.equal(fairPages(restored).length, 1)
  assert.equal(fairPages(restored)[0].shared, true)
  assert.deepEqual(restored.me.known, [])
})

test('一年后的旧拓样只能从亲自选的书签恢复，不能拿去当天的桌上或写进本人手记', async () => {
  const { r, w } = fresh(6)
  advance(w, 32 * DAY)
  const frames = programme(w, 0).fair
  assert.ok(frames.length >= 2)
  const [first, second] = frames
  const early = fairPicture(w, second.fairPage)
  markFrame(r, 0, second.id, w)
  const saved = pack(r, w, epoch + w.min * 60000)
  const end = epoch + 365 * DAY * 60000
  const restored = await restore(parseRecord(saved, end), end)
  const after = programme(restored, 0, second.id)
  assert.equal(after.fair[0].id, first.id)
  assert.equal(sceneAt(restored, second.id, 'all'), null)
  assert.equal(
    after.fair.some((s) => s.id === second.id),
    false,
  )
  assert.deepEqual(after.bookmarked, second)
  assert.equal(fairPicture(restored, after.bookmarked.fairPage), early)
  assert.equal(programme(restored, 1, second.id).bookmarked, null)
  assert.deepEqual(fairPages(restored), [])
  assert.equal(fairDesk(restored), null)
  assert.equal(restored.fairArchive[0].length, 7)
  assert.equal(restored.fairArchive[1].length, 7)
  assert.equal(
    visibleEvents(restored).some((e) => e.fairPage),
    false,
  )
  assert.deepEqual(restored.me.known, [])
  advance(w, 333 * DAY)
  assert.deepEqual(restored, w)
})

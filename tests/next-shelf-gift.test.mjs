import { test } from 'node:test'
import assert from 'node:assert/strict'
import { currentVisit } from '../next/reunion.js'
import { itemTrail } from '../next/item-trail.js'
import { DAY, visibleEvents } from '../next/events.js'
import { startRecord } from '../next/vault.js'
import { carriedArt } from '../next/pocket-art.js'
import { chestArt } from '../next/chest-art.js'
import { contents } from '../next/chest-view.js'
import { exhibit } from '../next/shelf-room.js'
import { publicPiece } from '../next/shelf-item.js'
import { matches } from '../next/shelf-place.js'
import { draft, audit } from '../tools/checkpoint-bench.mjs'
import { epoch, trip } from '../tools/checkpoint-folds.mjs'

// Two renderings on a single page need distinct SVG pattern IDs.
const drawing = (svg) => svg.replaceAll(/sh-\d+-/g, 'sh-')

// Each time I first give a bookmark. No manipulation of the receiver's
// preferences, inventory or invitations. Follow the actual meeting times.
function meeting(seed) {
  const origin = {
    ...draft('stool', 2, 'edge'),
    startMinute: 600,
    overrides: { social: 85, empathy: 65, autonomy: 15 },
  }
  if (seed !== 8) {
    origin.branches[0].opportunity = '图书馆有本空白岛志'
    origin.interests = ['阅读', '绘画']
  }
  const s = trip(startRecord(origin, epoch, seed))
  s.go('码头', '南栖')
  s.play('greet', { target: 0 })
  s.play('give', { item: 1, target: 0 })
  s.go('码头', s.w.me.home)
  const times = seed === 8 ? [7245] : seed === 9 ? [4275, 8530] : [2745, 5980, 11775]
  for (const min of times) {
    s.to(min)
    const date = s.w.me.appointments.find((d) => d.target === 0 && d.status === 'pending')
    assert.ok(date)
    s.play('accept', { target: 0 })
    if (s.w.me.island !== date.island) s.go('码头', date.island)
    s.go(date.place)
    s.to(date.at)
    const visit = currentVisit(s.w, 0)
    assert.ok(visit)
    if (visit.offer) return { s, visit }
    s.play('goodbye', { target: 0, visit: visit.id })
  }
  assert.fail('missing offer')
}

for (const [seed, at, id, piece, mark, method] of [
  [8, 7870, 4, 0, 2, 'edge'],
  [9, 10050, 5, 0, 1, undefined],
  [49, 12180, 11, 1, 0, 'paper'],
]) {
  test(
    '从一次真实赴约到第二年的木箱。' +
      (mark === 0 ? '草稿没有印上地图' : mark === 1 ? '没用来核对的短线也看得见' : '两道线仍在小艇上'),
    async () => {
      const { s, visit } = meeting(seed)
      const { w, go, play, to } = s
      const p = w.people[0]
      assert.equal(w.min, at)
      const item = p.bag.find((i) => i.id === id)
      assert.equal(visit.offer.item, id)
      assert.ok(item)
      assert.equal(matches(p, item).checked, method)
      assert.equal(w.me.bag.length, 0)
      assert.doesNotMatch(carriedArt(item), /shelf-item/)
      const before = structuredClone(item)
      const fields = { item: id, target: 0, visit: visit.id }
      const second = await s.reload()
      second.play('declineReturn', fields)
      const other = second.w.people[0]
      assert.ok(
        matches(
          other,
          other.bag.find((t) => t.id === id),
        ),
      )
      assert.equal(second.w.me.bag.length, 0)
      play('takeReturn', fields)
      assert.equal(w.me.bag[0], item)
      assert.deepEqual(item, { ...before, owner: -1 })
      assert.ok(!p.workbook.own[id])
      assert.equal(itemTrail(item).at, at)
      assert.equal(itemTrail(item).from, 0)
      assert.notEqual(itemTrail(item).at, item.at)
      assert.deepEqual(publicPiece(item), {
        kind: seed === 8 ? 'wood' : 'cards',
        piece,
        beat: 'show',
        mark,
        touch: 0,
      })
      const onPaper = exhibit(item),
        icon = carriedArt(item)
      assert.match(onPaper, /shelf-original/)
      assert.match(icon, /shelf-item pocket-art/)
      assert.doesNotMatch(onPaper, /手稿|纸条|旧作|家里|核对|草稿|接过/)
      assert.ok(!visibleEvents(w).some((e) => e.bench))
      play('goodbye', { target: 0, visit: visit.id })
      go('码头')
      go('码头', w.me.home)
      go('住处')
      play('sortChest', { turn: w.me.chestTurn, put: [id], take: [] })
      assert.equal(w.me.bag.length, 0)
      assert.ok(drawing(chestArt(contents(w.me))).includes(drawing(icon)))
      audit(w)
      to(365 * DAY)
      audit(w)
      const again = await s.reload()
      again.play('sortChest', { turn: again.w.me.chestTurn, put: [], take: [id] })
      const fromHome = again.w.me.bag[0]
      assert.equal(drawing(exhibit(fromHome)), drawing(onPaper))
      assert.equal(drawing(carriedArt(fromHome)), drawing(icon))
      assert.deepEqual(itemTrail(fromHome), itemTrail(item))
      assert.deepEqual(fromHome, item)
    },
  )
}

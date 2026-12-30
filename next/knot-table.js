import { myAlbum } from './postcards.js'
import { turnInk } from './ink.js'
import { knotInk, prepareCourse, validPose } from './knot-course.js'
import { holdPencil } from './vault.js'
import { itemTrail } from './item-trail.js'
import { sameBook } from './book-owner.js'

// This is a private work surface. It neither borrows the public printing
// plate nor searches the film library. All its usable pieces are in hand.
export const isCord = (item) =>
  item?.kind === 'work' && item.owner === -1 && item.theme === '航海' && item.name === '双环绳结'
export const myCords = (w) => w.me.bag.filter(isCord)
const stays = new WeakMap()
export function lastLine(w) {
  return structuredClone(stays.get(w) ?? null)
}
function requireTable(ok, msg = '桌上的东西变了，请重新摆一次。') {
  if (!ok) throw Error(msg)
}
const equalPath = (a, b) =>
  a.length === b.length &&
  [false, true].some((rev) =>
    a.every(([x, y], i) => {
      const point = b[rev ? b.length - 1 - i : i]
      return x === point[0] && y === point[1]
    }),
  )
const sameInk = (a, b) =>
  a.length === b.length &&
  a.every((stroke, i) => {
    const s = b[i]
    return (
      stroke.color === s.color &&
      stroke.points.length === s.points.length &&
      stroke.points.every(([x, y], j) => s.points[j][0] === x && s.points[j][1] === y)
    )
  })

// Each version was an actual state of my paper. Rebuild earlier versions
// only from my own committed drawing actions. There are at most 24.
function originals(c, record) {
  const papers = [{ kind: 'origin', version: 0, ink: c.first, turned: false, at: 0 }]
  if (c.version)
    for (const { action: a, min } of record.log) {
      if (a.type !== 'drawCard') continue
      const old = papers.at(-1)
      requireTable(a.version === old.version)
      papers.push({
        kind: 'mine',
        version: a.version + 1,
        at: min,
        turned: old.turned !== a.turn,
        ink: (a.turn ? turnInk(old.ink) : old.ink).concat(structuredClone(a.strokes)),
      })
    }
  const current = papers.at(-1)
  requireTable(current.version === c.version && current.turned === c.turned && sameInk(current.ink, c.ink))
  current.current = true
  return papers.reverse()
}

// A copy is first registered to the common edge of the departure paper.
// A half-turn on the table moves the backing, not my signed original.
function tracing(line) {
  return { kind: 'line', at: line.at, ink: knotInk(line.pose), turned: false }
}
function papersFor(record, w) {
  const c = myAlbum(w)
  const [current, ...older] = originals(c, record)
  const copies = c.prints.map((p) => ({
    kind: 'copy',
    title: p.title,
    island: p.island,
    at: p.takenAt,
    aligned: p.turned,
    ink: p.turned ? turnInk(p.ink) : p.ink,
    turned: false,
  }))
  const line = lastLine(w)
  const traces = line ? [tracing(line)] : []
  return [current, ...traces, ...copies, ...older.reverse()]
}

function preview(record, c, selected, pose, withAnchor) {
  const draft = record.pencil
  const turn = draft?.turn ?? false
  const earlier = draft?.strokes ?? []
  const old = (turn ? turnInk(c.ink) : c.ink).concat(earlier)
  const turned = (c.turned !== turn) !== selected.turned
  const ink = knotInk({ ...pose, anchor: withAnchor ? pose.anchor : null })
  const add = turned ? turnInk(ink) : ink
  const repeated = add.map(({ color, points }) => {
    const same = old.filter((s) => equalPath(s.points, points))
    return same.some((s) => s.color === color) ? 'same' : same.length ? 'color' : ''
  })
  const fits = c.left - earlier.length >= add.length
  return {
    turn,
    turned,
    add,
    repeated,
    left: c.left - earlier.length,
    prior: earlier.length,
    fits,
    strokes: earlier.concat(add),
    image: fits ? old.concat(add) : old,
  }
}

// Opening and testing do not spend a turn. This object is specific to the
// actual knot, drawing, draft and visit, not just the title on an item.
export function layCord(record, w, id) {
  const cord = myCords(w).find((item) => item.id === id)
  requireTable(cord, '背包里没有这根双环绳结了。')
  const { version } = w.me.card
  const actions = record.log.length
  const pencil = record.pencil
  const island = w.me.island
  function check() {
    requireTable(sameBook(w, record), '这张画纸和当前世界不相符。')
    requireTable(w.me.island === island && !w.me.away && w.me.place === '码头', '到码头才能摆开绳结。')
    requireTable(w.me.bag.includes(cord) && isCord(cord))
    requireTable(record.log.length === actions && w.me.card.version === version && pencil === record.pencil)
  }
  check()
  const papers = papersFor(record, w)
  const origin = itemTrail(cord)
  let selected, course, tested, proof
  function select(index = 0, reverse = false) {
    check()
    requireTable(
      Number.isInteger(index) && index >= 0 && index < papers.length && typeof reverse === 'boolean',
    )
    const paper = papers[index]
    selected = {
      ...paper,
      index,
      reverse,
      turned: paper.turned !== reverse,
      ink: reverse ? turnInk(paper.ink) : paper.ink,
    }
    course = prepareCourse(selected.ink)
    tested = proof = null
    return structuredClone(selected)
  }
  function selectPrint(edition) {
    check()
    const i = w.me.card.prints.findIndex((p) => p.edition === edition)
    requireTable(i >= 0, '先在码头带走这张摹本。')
    const held = papers.filter((p) => p.kind === 'copy')
    return select(papers.indexOf(held[i]))
  }
  function tryPose(pose) {
    check()
    requireTable(validPose(pose), '请把两根桩和船锚摆在纸内。')
    const route = course(pose)
    tested = proof = null
    return route
  }
  function run(pose) {
    const route = tryPose(pose)
    requireTable(!route.tooLong, '绳子不够长，把两根桩往中间挪一挪。')
    tested = { pose: structuredClone(pose), route, at: w.min, island, origin }
    return structuredClone(tested)
  }
  function storeLine() {
    check()
    requireTable(tested)
    // One reversible, session-local tracing. No string, image, sender or
    // simulation object from the other side of the table is carried out.
    const { pose, at, island: where, route } = tested
    const line = { pose, at, island: where, stop: route.stop, okay: route.okay }
    stays.set(w, line)
    // Keep the exact sheet beneath the rope, even among untitled copies
    // taken in one minute. If it was itself a tracing, swap it explicitly.
    const current = papers[selected.index]
    papers.splice(1, papers[1]?.kind === 'line' ? 1 : 0, tracing(line))
    select(current.kind === 'line' ? 1 : papers.indexOf(current), selected.reverse)
    return structuredClone(line)
  }
  function proofOfLine(withAnchor = true) {
    check()
    requireTable(tested && typeof withAnchor === 'boolean')
    proof = preview(record, myAlbum(w), selected, tested.pose, withAnchor)
    return structuredClone(proof)
  }
  function saveToSketch() {
    check()
    requireTable(proof?.fits, '空白笔数不足，原件和草图都没动。')
    holdPencil(record, w, proof.turn, proof.strokes)
    proof = null
  }
  select()
  return {
    get papers() {
      return structuredClone(papers)
    },
    get sheet() {
      return structuredClone(selected)
    },
    origin,
    select,
    selectPrint,
    tryPose,
    run,
    storeLine,
    proofOfLine,
    saveToSketch,
  }
}

import { DAY, islandOf, person, record, remember } from './events.js'
import { practice, storeItem, weatherAt } from './life.js'

export const SILL_ACTIONS = Object.freeze(['placePot', 'turnPot', 'markPot', 'takePot'])
export const MAX_MARKS = 8
const windowSide = (side) => side === 1 || side === -1
const home = (p) => (p.id === -1 ? p.home : p.island)
const atHome = (p) =>
  !p.away && !p.sleeping && !p.talkingUntil && p.place === '住处' && islandOf(p) === home(p)
const reject = (message) => ({ ok: false, message })

export function isPot(item) {
  return item?.kind === 'work' && item.theme === '种植' && item.name === practice('种植').small
}

export function validSillAction(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return false
  const proto = Object.getPrototypeOf(a)
  if (proto !== null && proto !== Object.prototype) return false
  if (!Object.hasOwn(a, 'type') || !SILL_ACTIONS.includes(a.type)) return false
  if (!Object.hasOwn(a, 'item') || !Number.isSafeInteger(a.item) || a.item < 1) return false
  const place = a.type === 'placePot'
  return (
    Reflect.ownKeys(a).length === (place ? 3 : 2) &&
    (!place || (Object.hasOwn(a, 'side') && windowSide(a.side)))
  )
}

// Horizontal coordinates live in the pot's own frame. Turning it rotates
// the existing stem as a whole. Only subsequent light can add a new bend.
// One unit of growth is 480 ticks. In a fixed window three ordinary days
// give 3 * 360 * (42 + 28) = 75,600 ticks, regardless of the planting hour.
const full = 75600
const brightness = { 晴朗: 10, 海风: 8, 多云: 6, 小雨: 4, 浓雾: 2 }
const timeOfDay = (w, at) => (w.startMinute + at) % DAY

function lightAt(m) {
  if (m < 360 || m >= 1080) return 'night'
  return m < 720 ? 'morning' : 'afternoon'
}

// Mutations happen only on a physical action or on a detached preview.
// Integrate whole spans of identical light, even on a multi-year return.
// The final partial minute uses an exact integer fraction of its light.
function grow(w, plant, at) {
  let from = plant.at
  while (from < at && plant.ticks < full) {
    const minute = timeOfDay(w, from)
    const edge = minute < 360 ? 360 : minute < 720 ? 720 : minute < 1080 ? 1080 : DAY
    const end = Math.min(at, from + edge - minute)
    if (minute >= 360 && minute < 1080) {
      const phase = Math.floor((w.startMinute + from) / 720)
      const side = minute < 720 ? 1 : -1
      const direct = side === plant.side
      const gain = Math.min((end - from) * (direct ? 42 : 28), full - plant.ticks)
      const sun = brightness[weatherAt(w, plant.island, from)]
      const dx = gain * side * plant.face * sun * (direct ? 8 : 3)
      const last = plant.stem.at(-1)
      if (
        last &&
        last.phase === phase &&
        last.face === plant.face &&
        last.side === plant.side &&
        last.island === plant.island
      ) {
        last.dx += dx
        last.dy += gain
      } else {
        plant.stem.push({ phase, face: plant.face, side: plant.side, island: plant.island, dx, dy: gain })
      }
      plant.ticks += gain
    }
    from = end
  }
  plant.at = at
  return plant
}

function positioned(w, p, item, side) {
  const plant = item.plant ?? { face: 1, stem: [], ticks: 0, marks: [] }
  // No daylight accrues inside a rucksack. The pot brings its old marks,
  // orientation and bends along, even when the new window faces differently.
  return { ...plant, side, island: home(p), at: w.min, placedAt: w.min }
}

// A turn every sunny minute would otherwise copy thousands of invisible
// wiggles into every still. Keep the physical stem exact. For dense views
// only, extend a line from the last anchor while its slope still passes
// within a quarter drawing unit of every skipped point at its height.
function displayLine(points) {
  if (points.length <= 64) return points
  const line = [points[0]]
  let low = -Infinity,
    high = Infinity
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i]
    let [u, v] = line.at(-1)
    const slope = (x - u) / (y - v)
    if (slope < low || slope > high) {
      const anchor = points[i - 1]
      line.push(anchor)
      u = anchor[0]
      v = anchor[1]
      low = -Infinity
      high = Infinity
    }
    low = Math.max(low, (x - u - 0.25) / (y - v))
    high = Math.min(high, (x - u + 0.25) / (y - v))
  }
  line.push(points.at(-1))
  return line
}

function picture(w, item, plant) {
  const { at, side, face, island, marks, ticks } = plant
  const { id, name, owner, maker, source } = item
  let x = 0,
    y = 0
  const points = [[0, 0]]
  for (const node of plant.stem) {
    x += node.dx
    y += node.dy
    // Even a pot moved to follow every sunny half-day fits in the window.
    const span = Math.abs(x) / (84 * 480)
    const extent = span <= 72 ? span : 90 - 324 / (span - 54)
    points.push([x ? face * Math.sign(x) * extent : 0, y / 480])
  }
  return {
    at,
    island,
    side,
    face,
    weather: weatherAt(w, island, at),
    light: lightAt(timeOfDay(w, at)),
    points: displayLine(points),
    marks: marks.map((m) => ({ ...m })),
    height: ticks / 480,
    mature: ticks === full,
    item: { id, name, owner, maker, source },
  }
}

// A historical scene carries its own picture. Never reconstruct the past
// through a later turn or an interval spent in a bag.
export function sillView(w, p, at = w.min) {
  const item = p?.sill
  if (
    !isPot(item) ||
    person(w, p.id) !== p ||
    item.owner !== p.id ||
    !item.plant ||
    !Number.isSafeInteger(at) ||
    at < item.plant.at ||
    at > w.min
  )
    return null
  const plant = structuredClone(item.plant)
  return picture(w, item, grow(w, plant, at))
}

export function previewPot(w, item, side) {
  const p = w.me
  if (!isPot(item) || !windowSide(side) || item.owner !== p.id || !p.bag.includes(item)) return null
  return picture(w, item, positioned(w, p, item, side))
}

const titles = {
  placePot: '把育苗盆摆到窗台上',
  turnPot: '把花盆转了半圈',
  markPot: '给嫩苗量了身高',
  takePot: '从窗台取回育苗盆',
  keepPot: '留着这道弯',
}

function note(w, p, action, detail, cause = null) {
  const { plant, id } = p.sill
  const event = record(w, p.id, 'sill', titles[action], detail, {
    item: id,
    cause: cause ?? plant.last,
    milestone: p.id !== -1,
  })
  plant.last = event.id
  event.sillAction = action
  event.sill = picture(w, p.sill, plant)
  if (p.id !== -1) remember(p, event)
  else p.activity = event.verb
  return event
}

// Only a newly made pot can come directly from a separate seed packet.
// A received gift must be removed from the recipient's real inventory.
export function placeAtWindow(w, p, item, side, cause = null) {
  if (
    person(w, p.id) !== p ||
    p.sill ||
    !atHome(p) ||
    !isPot(item) ||
    item.owner !== p.id ||
    !windowSide(side)
  )
    return null
  const index = p.bag.indexOf(item)
  const fresh =
    p.id >= 0 && p.sillSeed?.owner === p.id && p.sillSeed.id === item.source && item.maker === p.id
  if (index < 0 && !fresh) return null
  if (index >= 0) p.bag.splice(index, 1)
  const where = side === 1 ? '迎着晨光的窗台' : '向着晚霞的窗台'
  const action =
    item.giftFrom === -1
      ? '把收下的那盆苗放在'
      : item.plant
        ? '把原来那盆苗重新放在'
        : p.id === -1
          ? '把掌心育苗盆放在'
          : '从菜园另带回的种子里挑出一颗露白的，种在小盆里，摆在'
  item.plant = positioned(w, p, item, side)
  p.sill = item
  return note(w, p, 'placePot', action + where + '。', cause)
}

export function adjustAtWindow(w, p, action) {
  if (person(w, p.id) !== p || !atHome(p) || !p.sill?.plant || p.sill.owner !== p.id) return null
  const plant = p.sill.plant
  if (action === 'turnPot') {
    grow(w, plant, w.min)
    plant.face *= -1
    return note(w, p, action, '把花盆转了半圈，盆沿的小圆点换到了另一边。')
  }
  if (action === 'markPot') {
    const view = sillView(w, p)
    if (plant.marks.length >= MAX_MARKS || plant.marks.at(-1)?.height === view.height) return null
    grow(w, plant, w.min)
    plant.marks.push({ at: w.min, height: view.height })
    return note(
      w,
      p,
      action,
      plant.marks.length === 1
        ? '比着嫩芽的高度，在盆边的小木尺上刻下第一道线。'
        : '嫩芽高过了上回的刻痕。沿着新高度，又刻了一道。',
    )
  }
  if (action === 'keepPot' && p.id !== -1) {
    const [x] = sillView(w, p).points.at(-1)
    if (Math.abs(x) < 5) return null
    grow(w, plant, w.min)
    return note(w, p, action, '看了看向' + (x < 0 ? '左' : '右') + '偏的嫩茎，决定让它照这样长。')
  }
  return null
}

export function sillAction(w, a) {
  if (!validSillAction(a)) return reject('只能照看自己的育苗盆，请再看一眼。')
  const p = w.me
  if (!atHome(p)) return reject('要先回到自己的住处。')
  let event
  if (a.type === 'placePot') {
    if (p.sill) return reject('窗台上已有一盆苗，先把它收好吧。')
    const item = p.bag.find((i) => i.id === a.item)
    event = placeAtWindow(w, p, item, a.side)
    if (!event) return reject('背包里没有这只育苗盆。')
  } else {
    if (p.sill?.id !== a.item || p.sill.owner !== p.id) return reject('窗台上没有这只育苗盆。')
    if (a.type === 'takePot') {
      if (p.bag.length >= 32) return reject('背包满了。花盆还在原来的窗台上。')
      grow(w, p.sill.plant, w.min)
      event = note(w, p, a.type, '把育苗盆和木尺一起收进背包。再摆到窗边，才会继续长。')
      storeItem(p, p.sill)
      delete p.sill
    } else {
      event = adjustAtWindow(w, p, a.type)
      if (!event)
        return reject(
          p.sill.plant.marks.length >= MAX_MARKS ? '木尺上的八道刻痕已经刻满了。' : '还和上一道刻痕一样高。',
        )
    }
  }
  return { ok: true, message: event.detail, outcome: 'done' }
}

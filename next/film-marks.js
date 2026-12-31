import { sceneAt } from './events.js'
import { breakPose } from './break-frame.js'
import { breadFrame } from './bread-frame.js'
import { filmedOffer } from './offer-frame.js'
import { benchFrame } from './shelf-frame.js'

// These private caches follow the currently loaded world, never a save id,
// seed or person. Neither cache is part of the simulation or event archive.
const frames = new WeakMap()
const pending = new WeakMap()
const allowed = new Set([
  'activity', 'project', 'opportunity', 'item', 'public', 'travel', 'social', 'rest', 'postcard', 'discovery', 'sill', 'fair',
])
const shared = new Set(['social', 'discovery', 'activity'])
const validOwner = (w, id) => Number.isInteger(id) && id >= 0 && id < w.people.length
const validId = (id) => Number.isSafeInteger(id) && id > 0

// One allow-list for the regular cinema, the marked still and the recovery
// path. An addressee is not necessarily on screen. The private text behind
// a redacted subtitle must never be copied into either the frame or the shot.
export function filmFrame(w, owner, event) {
  if (!validOwner(w, owner) || !event?.shot || !allowed.has(event.kind)) return null
  // Personal meetings have their own page, seen from my side. In particular
  // don't turn a return gift into a solitary work scene in someone else's reel.
  if (event.meetingPose) return null
  const offer = Object.hasOwn(event, 'peerGift')
  if (offer && (!filmedOffer(event) || !event.shot.people.every(id => validOwner(w, id)))) return null
  const { id, actor, at, verb, place, island, kind, shot } = event
  if (actor !== owner && !shared.has(kind)) return null
  if (!shot.people.includes(owner) || !event.participants.includes(owner)) return null
  const detail = shot.summary ?? event.detail
  const screen = { island: shot.island, place: shot.place, activity: shot.activity, people: [...shot.people] }
  if (shot.summary !== undefined) screen.summary = shot.summary
  const frame = { id, actor, at, verb, place, island, kind, detail, shot: screen }
  if (event.bench) {
    const bench = benchFrame(event)
    if (!bench || owner !== actor) return null
    frame.bench = bench
  }
  if (offer) frame.peerGift = event.peerGift
  if (event.sillOrigin) frame.sillOrigin = true
  const meal = event.bread && actor === owner && breadFrame(event)
  if (meal) frame.bread = meal
  if (actor === owner && breakPose(event)) {
    frame.breakPose = event.breakPose
    if (Number.isSafeInteger(event.pauseNo) && event.pauseNo > 0) frame.pauseNo = event.pauseNo
  }
  if (kind === 'fair' && event.fairPage && event.fairPage.at === at && event.fairPage.place === place &&
      event.fairPage.island === island) frame.fairPage = structuredClone(event.fairPage)
  if (kind === 'social' && event.tableMoment) {
    frame.tableMoment = event.tableMoment
    if (event.recalledId != null) frame.recalledId = event.recalledId
  }
  if (kind === 'postcard' && place === '码头') {
    const print = w.people[actor]?.card?.issued?.find((item) => item.edition === id)
    if (print) frame.print = { edition: print.edition, ink: structuredClone(print.ink) }
  }
  if (kind === 'sill' && event.sill && place === '住处') {
    frame.sill = structuredClone(event.sill)
    frame.sillAction = event.sillAction
  }
  return frame
}

// A marker is only an event number. Never accept a client-supplied frame,
// even on a live click. The event can already be in a second-tier archive.
export function setFilmMark(w, owner, id) {
  if (!validOwner(w, owner) || pending.has(w)) return false
  let marks = frames.get(w)
  if (id === null) {
    if (marks) marks[owner] = null
    return true
  }
  if (!validId(id) || id > w.seq) return false
  if (marks?.[owner]?.id === id) return true
  const frame = filmFrame(w, owner, sceneAt(w, id, 'all'))
  if (!frame) return false
  if (!marks) {
    marks = Array(w.people.length).fill(null)
    frames.set(w, marks)
  }
  marks[owner] = frame
  return true
}

export function savedFilmMark(w, owner, id) {
  if (!validOwner(w, owner) || !validId(id) || pending.has(w)) return null
  const frame = frames.get(w)?.[owner]
  return frame?.id === id ? structuredClone(frame) : null
}

// Replay only. Capture a mark before it leaves the rolling window, including
// when thousands of successful actions happen in the same minute. Copy the
// numbers at entry so a caller changing metadata while yielding cannot swap
// one person's mark for another. Never accept a guessed future event number.
export function beginFilmMarks(w, markers, until) {
  frames.delete(w)
  pending.delete(w)
  if (!Array.isArray(markers) || !Number.isSafeInteger(until) || until < 0) return
  const byId = new Map()
  for (let owner = 0; owner < w.people.length; owner++) {
    const id = markers[owner]
    if (!validId(id)) continue
    if (!byId.has(id)) byId.set(id, [])
    byId.get(id).push(owner)
  }
  if (byId.size) {
    const marks = Array(w.people.length).fill(null)
    pending.set(w, { byId, until, marks })
  }
}

export function captureFilmMark(w) {
  const stage = pending.get(w)
  if (!stage || !stage.byId.size) return
  const old = w.events.at(-1)
  const owners = stage.byId.get(old.id)
  if (!owners) return
  stage.byId.delete(old.id)
  if (old.at > stage.until) return
  for (const owner of owners) stage.marks[owner] = filmFrame(w, owner, old)
}

export function finishFilmMarks(w) {
  const stage = pending.get(w)
  if (stage) {
    pending.delete(w)
    // An event still in the recent window did not need to be intercepted.
    for (const [id, owners] of stage.byId) {
      const event = sceneAt(w, id, 'all')
      if (!event || event.at > stage.until) continue
      for (const owner of owners) stage.marks[owner] = filmFrame(w, owner, event)
    }
    frames.set(w, stage.marks)
  }
  const marks = frames.get(w) ?? Array(w.people.length).fill(null)
  return marks.map((frame) => frame?.id ?? null)
}

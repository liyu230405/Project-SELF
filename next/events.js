import { captureFilmMark } from './film-marks.js'
import { keepsPaper, rememberStep, trimPapers } from './work-memory.js'
import { GLIMPSE, TALK, since } from './editions.js'
import { trimPauses } from './break-frame.js'
import { retainBread } from './bread-frame.js'
import { retainOffer } from './offer-frame.js'
import { putBack } from './shelf-place.js'
import { retainBench } from './shelf-frame.js'

// Randomness belongs to a decision, never to the order in which a view was opened.
// Keys are actor, choice channel and logical time (or a calendar day).
export function roll(w, id, channel, time = w.min) {
  let n = w.seed ^ Math.imul(id + 2, 0x9e3779b9) ^ Math.imul(channel, 0x85ebca6b) ^ Math.imul(time, 0xc2b2ae35)
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

export const pick = (list, r) => list[Math.floor(r * list.length)]
export const clamp = (n, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n))
export const DAY = 1440
export const dayOf = (w, at = w.min) => Math.floor((at + w.startMinute) / DAY)
export const midnight = (w, day = dayOf(w)) => day * DAY - w.startMinute
export const person = (w, id) => id === -1 ? w.me : w.people[id]
export const islandOf = p => p.id === -1 ? p.island : p.location
export const coPresent = (a, b) => !a.away && !b.away && a.place !== '住处' && a.place === b.place && islandOf(a) === islandOf(b)

export function prepend(list, value, limit) {
  list.unshift(value)
  if (list.length > limit) list.length = limit
  return value
}

// A person's first plan, first completed piece and first exhibition can be
// three different works. Leave room for a shelved work, a current work, an
// exhibition in progress and two more recent stories per person. This quota
// is independent of how many other people live on the islands.
const storyLimit = 8
const stepLimit = 16

function protectedStory(story) {
  const beats = story.steps.map(e => e.thread)
  if (story.serial === 1 || beats.some(b => b.firstCompleted || b.firstOpened)) return true
  const stages = new Set(beats.map(b => b.stage))
  return !stages.has('finish') || (stages.has('reserve') && !stages.has('open'))
}

// An event moves here only as it falls out of the recent window. Never copy
// an event between pools: sceneAt and visibleEvents should find it once.
function retireStep(w, event) {
  if (event?.bench) retainBench(w, event)
}

function retainStep(w, event) {
  const { kind, owner, serial, stage } = event.thread
  const archive = w.threadArchive ??= []
  const group = archive.find(t => t.owner === owner && t.kind === kind)
  const stories = group ? group.stories : []
  if (!group) archive.push({ owner, kind, stories })
  const index = stories.findIndex(s => s.serial === serial)
  if (index < 0 && stage !== 'start' && serial !== 1) return retireStep(w, event)
  const story = index >= 0 ? stories.splice(index, 1)[0] : { serial, steps: [] }
  const earlier = story.steps.findIndex(e => e.thread.stage === stage)
  if (earlier >= 0) retireStep(w, story.steps.splice(earlier, 1)[0])
  story.steps.push(event)
  if (story.steps.length > stepLimit) retireStep(w, story.steps.splice(1, 1)[0])
  stories.unshift(story)
  if (stories.length > storyLimit) {
    const removable = stories.findLastIndex(s => !protectedStory(s))
    const [gone] = stories.splice(removable >= 0 ? removable : stories.length - 1, 1)
    for (const step of gone.steps) retireStep(w, step)
  }
}

// An old question and the first time someone brought it back form a pair.
// The most recent exchange stays long enough to be recalled at the next
// meeting. Bounded by six events per unordered pair (at most 28 pairs).
function retainExchange(w, event) {
  const [a, b] = event.participants
  const archive = w.conversationArchive ??= []
  const thread = archive.find(list => list[0].participants.includes(a) && list[0].participants.includes(b))
  if (!thread) {
    archive.push([event])
    return
  }
  thread.push(event)
  if (thread.length <= 6) return
  const recall = thread.find(e => e.recalledId != null)
  const disposable = thread.findIndex((e, i) => i > 0 && e !== recall && e.id !== recall?.recalledId)
  thread.splice(disposable, 1)
}

// The ruler stays with the pot. Keep its first placement and up to eight
// measurements after the owner's ordinary diary has rolled over. A turn
// alone cannot evict a measurement. Only items still in hand need this
// comparison album (up to 32 in a bag, plus the one at the window).
function retainMeasurement(w, old) {
  if (!old?.sill || old.actor !== -1 || !['placePot', 'markPot'].includes(old.sillAction)) return
  // The diary and the older measurement can age out many seasons after
  // their pot was put away. Keep its page with the original until retrieved.
  const stored = w.me.chest?.[old.item]
  if (stored) {
    const pages = stored.album ??= []
    if (old.sillAction !== 'placePot' || !pages.some(e => e.sillAction === 'placePot')) pages.push(old)
    return
  }
  const owned = (id) => w.me.sill?.id === id || w.me.bag.some(item => item.id === id)
  const album = w.measurements = (w.measurements ?? []).filter(e => owned(e.item))
  if (!owned(old.item)) return
  if (old.sillAction === 'placePot' &&
      album.some(e => e.item === old.item && e.sillAction === 'placePot')) return
  album.push(old)
}

// An absent person's first page is as valuable as their newest page.
// Keep each person's budget independent from every other island.
function retainFair(w, old) {
  const archive = w.fairArchive ??= {}
  const pages = archive[old.actor] ??= []
  pages.push(old)
  if (pages.length > 7) pages.splice(1, 1)
}

function retainBreak(w, old) {
  const archive = w.breakArchive ??= {}
  const scenes = archive[old.actor] ??= []
  scenes.push(old)
  if (since(w, GLIMPSE)) return trimPauses(scenes, false)
  if (scenes.length <= 8) return
  // Keep the first time each side was chosen and the more recent days.
  // A change of seat alone says nothing about what caused it.
  const firstOther = scenes.find(e => e.place !== scenes[0].place)
  scenes.splice(scenes[1] === firstOther ? 2 : 1, 1)
}

// Reserve the first actual visit and the three most recent per address.
// At most three pieces of paper lead to a nod (proposal, signature and
// arrival). Don't chase an earlier relationship, a separate invitation,
// a private thought or a free-form letter through the cause chain.
export function keepAppointment(w, owner, nod, chance = false) {
  const books = chance ? (w.greetingArchive ??= {}) : (w.meetingArchive ??= {})
  const pages = books[owner] ??= []
  const receipts = []
  let id = nod.cause
  while (id && receipts.length < 3) {
    const card = sceneAt(w,id)
    if (card?.verb !== '商量见面' || card.kind !== 'meeting' ||
        card.shot.people.length !== 1 || !card.participants.includes(owner)) break
    receipts.push(id)
    id = card.cause
  }
  pages.push({ visit:nod.id, receipts, kept:[] })
  if (pages.length > 4) pages.splice(1,1)
  trimPapers(w)
}

// The page takes custody of an event only when it actually falls out of
// the ordinary diary. A signature is not a second copy of the invitation.
function retainMeeting(w, old) {
  if (!old || !(old.meetingPose || old.kind === 'meeting')) return
  const owner = old.actor === -1 ? old.target : old.actor
  if (old.actor === owner && old.target === -1 && old.kind === 'meeting' &&
      !old.meetingPose && since(w, TALK) && keepsPaper(w, owner, old.id)) {
    ;(w.talkPapers ??= []).push(old)
    return
  }
  const matches = g => g.visit === old.appointment || g.receipts.includes(old.id)
  const page = w.meetingArchive?.[owner]?.find(matches) ?? w.greetingArchive?.[owner]?.find(matches)
  if (page) page.kept.push(old)
}

function archivePools(w) {
  const stories = (w.threadArchive ?? []).flatMap(t => t.stories.map(s => s.steps))
  return [w.personal, w.milestones, w.origins, w.cardArchive ?? [], w.sillArchive ?? [],
    w.measurements ?? [], ...stories, ...(w.conversationArchive ?? []), ...Object.values(w.fairArchive ?? {}),
    ...Object.values(w.breakArchive ?? {}), ...Object.values(w.meetingArchive ?? {}).flat().map(g => g.kept),
    ...Object.values(w.greetingArchive ?? {}).flat().map(g => g.kept), w.talkPapers ?? [],
    ...Object.values(w.breadArchive ?? {}).flat(), ...Object.values(w.offerArchive ?? {}),
    ...Object.values(w.benchArchive ?? {})]
}

// Only the old, more significant records pass into the second tier.
export function record(w, actor, kind, verb, detail, options = {}) {
  const p = person(w, actor)
  if (p.onDesk) putBack(p)
  const participants = [...new Set([actor, ...(options.with ?? [])])]
  const island = options.island ?? islandOf(p)
  const place = options.place ?? p.place
  const event = {
    id: ++w.seq, at: w.min, actor, kind, verb, place, island, detail, participants,
    visibility: options.public ? 'public' : participants.length > 1 ? 'shared' : 'private',
    cause: options.cause ?? null,
    shot: { island, place, activity: options.activity ?? verb, people: options.remote ? [actor] : [...participants] },
  }
  if (options.target != null) event.target = options.target
  if (options.item != null) event.item = options.item
  if (options.milestone) event.milestone = true
  if (options.reason) event.reason = options.reason
  if (options.thread) {
    event.thread = { ...options.thread }
    rememberStep(w,event)
  }
  w.events.unshift(event)
  if (w.events.length > 1400) {
    captureFilmMark(w)
    const old = w.events.pop()
    if (old.kind === 'opportunity') w.origins.unshift(old)
    else if (old.bread) retainBread(w,old)
    else if (old.peerGift) retainOffer(w, old)
    else if (old.participants.includes(-1)) {
      if (w.personal.length === 160) {
        retainMeasurement(w, w.personal.at(-1))
        retainMeeting(w, w.personal.at(-1))
      }
      prepend(w.personal, old, 160)
    }
    // At most two autonomous editions, choices to share or withdraw, and
    // one borrowed color per author. Other arrivals cannot age them out.
    else if (old.kind === 'postcard' && old.milestone) prepend(w.cardArchive ??= [], old, 64)
    // Each person can leave up to two origin decisions, one placement
    // and two later observations. A decision against a pot matters too.
    else if (old.kind === 'sill' || old.sillOrigin) prepend(w.sillArchive ??= [], old, 40)
    else if (old.kind === 'fair' && old.fairPage) retainFair(w, old)
    else if (old.breakPose) retainBreak(w, old)
    else if (old.tableMoment && old.participants.length === 2) retainExchange(w, old)
    else if (old.thread) retainStep(w, old)
    else if (old.bench) retainBench(w, old)
    else if (old.milestone) prepend(w.milestones, old, 192)
  }
  return event
}

export function remember(p, event, note = event.detail) {
  prepend(p.memory, { id: event.id, at: event.at, kind: event.kind, note }, 32)
}

function canSee(w, event, viewer) {
  // Radio, visits, bulletin pages and exhibits each record their own discovery.
  // Publishing makes a page available. It is not evidence that a past visitor
  // has read it, or that they heard every subsequent broadcast.
  if (viewer === 'all') return true
  if (!event.participants.includes(viewer)) return false
  // Some mail is still in transit. Being named on the envelope cannot
  // grant the recipient its contents in the middle of a night's sleep.
  if (viewer >= 0 && event.actor === -1 && event.target === viewer) {
    const p = w.people[viewer]
    if (event.kind === 'meeting' && (event.withdrawn || p.invitation?.source === event.id ||
        p.visitInbox?.some(note=>note.id===event.id))) return false
    if (event.kind === 'message' && (event.sealedBreak || p.mail?.source === event.id ||
        p.postbag?.some(letter => letter.source === event.id))) return false
  }
  return true
}

function projectEvent(e, viewer, seen) {
  const copy = { ...e, participants: [...e.participants], shot: { ...e.shot, people: [...e.shot.people] } }
  delete copy.sealedBreak
  if (viewer !== 'all') delete copy.thread
  else if (e.thread) copy.thread = { ...e.thread }
  if (viewer !== 'all' && viewer !== e.actor) delete copy.reason
  if (e.sill) copy.sill = structuredClone(e.sill)
  if (e.fairPage) copy.fairPage = structuredClone(e.fairPage)
  if (e.bread) copy.bread = { ...e.bread }
  if (e.bench) copy.bench = { ...e.bench }
  if (e.exhibit) copy.exhibit = { ...e.exhibit }
  if (copy.cause != null && !seen.has(copy.cause)) copy.cause = null
  if (copy.recalledId != null && !seen.has(copy.recalledId)) delete copy.recalledId
  return copy
}

// The director and each character have separate read models. No read marks a
// letter seen, adds a contact, reveals an invisible cause or advances the clock.
export function visibleEvents(w, viewer = -1) {
  if (viewer !== 'all' && (!Number.isInteger(viewer) || !person(w, viewer))) return []
  const recent = w.events.filter(e => canSee(w, e, viewer))
  const older = archivePools(w).flat().filter(e => canSee(w, e, viewer)).sort((a, b) => b.id - a.id)
  const events = recent.concat(older)
  const seen = new Set(events.map(e => e.id))
  return events.map(e => projectEvent(e, viewer, seen))
}

export function sceneAt(w, eventId, viewer = -1) {
  if (viewer !== 'all' && (!Number.isInteger(viewer) || !person(w, viewer))) return null
  const pools = [w.events, ...archivePools(w)]
  const lookup = id => {
    for (const pool of pools) {
      const e = pool.find(e => e.id === id)
      if (e && canSee(w, e, viewer)) return e
    }
  }
  const event = lookup(eventId)
  if (!event) return null
  const links = [event.cause, event.recalledId].filter(id => id != null && lookup(id))
  return projectEvent(event, viewer, new Set(links))
}

export function who(w, target, viewer = -1) {
  if (!Number.isInteger(target) || !person(w, target)) return null
  if (viewer !== 'all' && (!Number.isInteger(viewer) || !person(w, viewer))) return null
  const p = person(w, target)
  const full = viewer === 'all' || viewer === target
  const observer = person(w, viewer)
  if (!full && !(viewer === -1 ? w.me.known.includes(target) : observer.relationships[target])) return null
  if (!full && target === -1 && (observer.mail || observer.invitation) && observer.relationships[-1].last < 0)
    return null
  const here = full || coPresent(p, observer)
  return {
    id: target, name: p.name, known: true, island: p.id === -1 ? p.home : p.island,
    location: here ? islandOf(p) : '', place: here ? p.place : '',
    activity: here ? p.activity : '', goal: full ? p.goal : '',
  }
}

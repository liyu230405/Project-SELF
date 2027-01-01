import { roll } from './events.js'
import { reels } from './scenes.js'
import { collection, highlights } from './threads.js'
import { inkArt } from './ink.js'
import { ic } from './ui.js'
import { hm } from './origin.js'
import { offerAnswer } from './offer-frame.js'

// Only the stable world seed and person numbers enter this permutation.
// No dependence on opportunity order, time, addresses, profile, results or
// number of visits to this screen. The independent rank also lets 2..8
// people keep their relative order.
export function catalogueOrder(seed, count) {
  return Array.from({ length: count }, (_, id) => ({ id, rank: roll({ seed }, id, 0x5045454b, 0) }))
    .sort((a, b) => a.rank - b.rank || a.id - b.id)
    .map((entry) => entry.id)
}

// Contacts are not proof of watching. A previous edition may have kept a
// bookmark without a viewing history. Show that person's page separately.
export function catalogue(w, record) {
  const watched = record.glimpses?.slice() ?? []
  const priorPins = (record.markers ?? []).flatMap((v, id) => (v && !watched.includes(id) ? [id] : []))
  const known = w.me.known.filter((id) => !watched.includes(id) && !priorPins.includes(id))
  const remaining = catalogueOrder(w.seed, w.people.length).filter(
    (id) => !watched.includes(id) && !priorPins.includes(id),
  )
  return { watched, priorPins, known, next: remaining[0] ?? null }
}

// A joint scene belongs to neither person's solo viewing history. A
// conversation can introduce the other face while this shot is on screen.
export function ownScene(frame, owner) {
  return (
    owner >= 0 && frame.actor === owner && frame.shot.people.length === 1 && frame.shot.people[0] === owner
  )
}

export function tablePeer(frame, owner) {
  if (!frame?.tableMoment || owner < 0) return null
  const people = frame.shot.people
  if (people.length !== 2 || !people.includes(owner)) return null
  const peer = people.find((id) => id !== owner)
  return Number.isInteger(peer) && peer >= 0 ? peer : null
}

export function besidePeer(frame, owner) {
  if (!offerAnswer(frame)) return tablePeer(frame, owner)
  const [a, b] = frame.shot.people
  return owner === a ? b : owner === b ? a : null
}

// Follow a particular decision. A later book of the same title, a
// stranger's gift and today's live project all have different identities.
export function firstProject(works, owner) {
  return works.find((work) => work.initial && work.owner === owner && work.steps[0]?.kind === 'opportunity')
}

export function opening(w, id) {
  const start = reels(w, id)
    .reverse()
    .filter((x) => x.at === 0 && ownScene(x, id))
  const first = start.find((s) => s.kind === 'opportunity')
  if (!first) return null
  const story = firstProject(collection(w, id), id)
  // Keep the first encounter within a single work, even if the maker starts
  // a different one with the same name and shows that one in public first.
  if (story?.steps.length > 1 && story.steps[0].id === first.id)
    return { shots: highlights(story), title: '最初的计划 · 选段' }
  // Some arrivals happen at night. This is an earlier decision followed
  // by an actual light going out. Nothing here wakes the character.
  const rest = start.find((x) => x.id > first.id && x.kind === 'rest' && x.verb === '熄了灯')
  return { shots: rest ? [first, rest] : [first], title: '' }
}

// The cover shows the original postcard, never a later drawing by a stranger.
// A blank one stays blank. The background is decoration, not a forecast.
export function cover(w, first) {
  const night = w.startMinute < 360 || w.startMinute >= 1080
  const bg = night ? '#285166' : '#9fd4cf',
    far = night ? '#546d77' : '#91adb1',
    near = night ? '#35555b' : '#718f7c'
  const water = night ? '#386a77' : '#74b4b2'
  const sky = night
    ? '<circle cx="54" cy="38" r="16" fill="#ffdc92"/><circle cx="61" cy="31" r="15" fill="' +
      bg +
      '"/><path d="M91 29v6m-3-3h6m-70 0v6m-3-3h6m58 14v5m-3-2h6" stroke="#fbefbc" stroke-width="1.5"/>'
    : '<circle cx="58" cy="42" r="18" fill="#ffdf95"/><path d="M4 27h26m-10 6h21m28-11h30m-6 4h10" stroke="#fff7e2" stroke-width="3" stroke-linecap="round"/>'
  return `<span class="first-cover" aria-hidden="true">
    <svg viewBox="0 0 125 95">
      <rect width="125" height="95" fill="${bg}"/>${sky}
      <path d="M-2 66Q22 39 45 57T98 47T134 58V89H-2" fill="${far}"/>
      <path d="M-2 70Q12 66 25 65T45 61Q54 58 65 68L127 59V96H-2Z" fill="${near}"/>
      <rect y="70" width="125" height="25" fill="${water}"/>
      <path d="M13 77h22m6-3h16m-9 6h16m11 2h17M15 87h23M77 76h32M57 89h26" stroke="#efedd8" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M17 63l5-27 7 27" fill="#f5ecdc"/><path d="M20 47h5l1 5h-7zM17 57h11l1 5H16z" fill="#b8573a"/>
      <path fill="#fff2ad" d="M18 36h8v6h-8z"/><path fill="#443b36" d="M16 36l6-5 6 5M16 42h12v2H16z"/>
    </svg>
    <span>${inkArt(w.checkpoint.ink ?? [])}</span>
  </span>
  <span class="first-legend"><small>${hm(w.startMinute)}　·　出发那天</small>
    <strong>${first ? '先看一个人' : '再看一个人'}</strong></span>
  ${ic('play', 18)}`
}

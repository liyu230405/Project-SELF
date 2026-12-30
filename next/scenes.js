import { calendar } from './origin.js'
import { PLACES, visibleEvents, weatherAt } from './world.js'
import { e, ic, avatar } from './ui.js'
import { inkArt } from './ink.js'
import { pierPrint } from './postcards.js'

export const placeIcon = ['home', 'anchor', 'bag', 'sun', 'heart', 'pin', 'book', 'sound', 'compass', 'wave']
export const siteIcon = (name) => placeIcon[PLACES.indexOf(name)] || 'pin'
const banner = ['#de7444', '#416f84', '#b55159', '#658448', '#9c754d', '#856294', '#b6882b', '#485477']
export function selfLook(w, id) {
  const look = w.checkpoint.look
  // Clothing differs by port, not by temperament.
  if (id === -1) return look
  return { ...look, coat: banner[(id + 1) % banner.length] }
}
export function localPeople(w) {
  return w.people.filter((p) => p.location === w.me.island && p.place !== '住处')
}
function picture(print) {
  return print ? { edition: print.edition, ink: structuredClone(print.ink) } : null
}
export function playState(w, paused) {
  return {
    mode: 'play',
    paused,
    print: picture(pierPrint(w, w.me)),
    weather: weatherAt(w, w.me.island),
    seed: (w.seed + w.islands.indexOf(w.me.island) * 37) >>> 0,
    island: w.me.island,
    place: w.me.place,
    away: w.me.away ? { ...w.me.away } : null,
    minute: calendar(w.checkpoint, w.min).minute,
    look: selfLook(w, -1),
    people: localPeople(w).map((p) => ({
      id: p.id,
      name: w.me.known.includes(p.id) ? p.name : '熟悉的身影',
      place: p.place,
      activity: p.activity,
      look: selfLook(w, p.id),
    })),
  }
}

// This is a historical read model. Do not read or mutate current plans, live
// whereabouts, knowledge, private reasons or persistent mail from this view.
export function reels(w, id) {
  const allowed = new Set([
    'activity',
    'project',
    'opportunity',
    'item',
    'public',
    'travel',
    'social',
    'rest',
    'postcard',
    'discovery',
  ])
  return visibleEvents(w, 'all')
    .filter(
      (ev) =>
        ev.shot &&
        allowed.has(ev.kind) &&
        (ev.actor === id ||
          (['social', 'discovery', 'activity'].includes(ev.kind) && ev.shot.people.includes(id))),
    )
    .map((ev) => {
      const { id, actor, at, detail, verb, place, island, kind, shot } = ev
      const frame = { id, actor, at, detail: shot.summary ?? detail, verb, place, island, kind, shot }
      if (ev.tableMoment) frame.tableMoment = ev.tableMoment
      if (ev.recalledId != null) frame.recalledId = ev.recalledId
      if (kind === 'postcard' && place === '码头') {
        const issued = w.people[actor]?.card?.issued?.find((item) => item.edition === id)
        if (issued) frame.print = picture(issued)
      }
      return frame
    })
}

export function watchState(w, event) {
  const shot = event.shot
  const people = shot.people.map((id) => ({
    id,
    place: shot.place,
    activity: shot.activity,
    name: id < 0 ? w.me.name : w.people[id].name,
    look: selfLook(w, id),
  }))
  return {
    mode: 'watch',
    paused: false,
    print: picture(event.print),
    direction: { actor: event.actor, activity: shot.activity, kind: event.kind, verb: event.verb },
    weather: weatherAt(w, shot.island, event.at),
    island: shot.island,
    seed: (w.seed + w.islands.indexOf(shot.island) * 37) >>> 0,
    minute: calendar(w.checkpoint, event.at).minute,
    place: shot.place,
    look: selfLook(w, -1),
    people,
  }
}

const points = [
  [23, 26],
  [53, 84],
  [39, 44],
  [25, 54],
  [44, 66],
  [78, 28],
  [49, 22],
  [62, 47],
  [65, 68],
  [79, 56],
]
export function makeMap(surface, { onArrive, onPerson }) {
  let current
  const ui = document.createElement('div')
  ui.className = 'paper-map'
  surface.replaceChildren(ui)
  const mapInk = `<svg class="land" viewBox="0 0 1000 600" aria-hidden="true" preserveAspectRatio="none">
  <path stroke="#6cb8b6" stroke-width="21" fill="none" stroke-dasharray="13 30" d="M70 250Q30 75 239 61T534 37Q637 85 729 60T920 253Q976 449 727 497T324 523Q65 496 70 250Z"/>
  <path stroke="#fbe2aa" fill="#b9cd87" stroke-width="34" d="M117 237Q70 92 272 99Q337 112 440 71T645 103Q884 16 881 311Q915 462 708 450T506 500Q234 500 211 406Q100 389 117 237Z"/>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="#eee0ab" stroke-width="17">
    <path d="M530 502L440 390L390 265L230 156L250 325L440 390L650 406L790 336L620 275L490 132L390 265L620 275L650 406M620 275L780 168"/>
  </g>
  <g fill="#6d985f"><path d="M409 160l17 38h-34zM430 167l15 34h-30ZM494 287l29 53h-55ZM532 311l16 31h-32ZM178 198l18 40h-36ZM735 185l22 49h-44ZM839 269l20 39h-40ZM338 369l20 43h-40ZM601 380l14 34h-28Z"/></g>
  </svg>`
  function update(state) {
    current = state
    if (state.mode === 'watch') {
      if (state.direction?.kind === 'rest' && state.direction.activity === '睡觉') {
        ui.innerHTML = `<div class="scene-still night">${ic('moon', 60)}<span>住处 · 灯已熄</span></div>`
        return
      }
      ui.innerHTML = `<div class="scene-still">${state.print ? `<div class="still-print">${inkArt(state.print.ink)}</div>` : ''}${state.people.map((p) => `<div class="portrait">${avatar(p.look)}</div>`).join('')}<span>${e(state.place)} · ${e(state.people[0]?.activity)}</span></div>`
      return
    }
    ui.innerHTML = `<div class="chart">${mapInk}${PLACES.map((place, i) => {
      const here = !state.away && place === state.place
      const list = state.people.filter((a) => a.place === place)
      return `<div style="left:${points[i][0]}%;top:${points[i][1]}%" class="map-place ${here ? 'here' : ''}">
        <button data-map="${i}">${ic(placeIcon[i], 15)}${place}</button>
        ${list.map((p) => `<button class="beacon" data-local="${p.id}">${e(p.name)}</button>`).join('')}
      </div>`
    }).join('')}</div>`
  }
  ui.onclick = (ev) => {
    if (current?.paused) return
    const target = ev.target.closest('button')
    if (!target) return
    if (target.dataset.map != null) onArrive(PLACES[Number(target.dataset.map)], { manual: false })
    if (target.dataset.local != null) onPerson(Number(target.dataset.local))
  }
  return {
    update,
    focus(place, instant = false) {
      if (!instant) onArrive(place, { manual: false })
    },
    destroy() {
      ui.remove()
    },
    cancelWalk() {},
    zoom() {},
    rotate() {},
    recenter() {},
    getPosition() {
      return { place: current?.place, near: current?.away ? null : current?.place }
    },
  }
}

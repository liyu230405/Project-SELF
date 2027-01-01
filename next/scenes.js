import { calendar } from './origin.js'
import { breakPose } from './break-frame.js'
import { breadFrame } from './bread-frame.js'
import { breadArt } from './bread-art.js'
import { benchFrame } from './shelf-frame.js'
import { shelfArt } from './shelf-art.js'
import { breakArt } from './break-art.js'
import { beginningArt } from './beginning-art.js'
import { meetingPose } from './meet-frame.js'
import { filmedOffer, offerAnswer } from './offer-frame.js'
import { meetArt } from './meet-art.js'
import { PLACES, visibleEvents, weatherAt } from './world.js'
import { e, ic, avatar } from './ui.js'
import { inkArt } from './ink.js'
import { pierPrint } from './postcards.js'
import { filmFrame } from './film-marks.js'
import { sillView } from './sill.js'
import { sillArt } from './sill-art.js'
import { fairArt } from './fair-art.js'
import { selfLook } from './coats.js'

export { selfLook }

export const placeIcon = ['home', 'anchor', 'bag', 'sun', 'heart', 'pin', 'book', 'sound', 'compass', 'wave']
export const siteIcon = (name) => placeIcon[PLACES.indexOf(name)] || 'pin'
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
    sill: !w.me.away && w.me.island === w.me.home && w.me.place === '住处' ? sillView(w, w.me) : null,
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
  return visibleEvents(w, 'all')
    .map((ev) => filmFrame(w, id, ev))
    .filter(Boolean)
}

export function watchState(w, event) {
  const shot = event.shot
  const bread = breadFrame(event)
  const bench = benchFrame(event)
  const peerGift = event.peerGift && (event.participants ? filmedOffer(event) : offerAnswer(event))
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
    sill: event.kind === 'sill' && event.sill ? structuredClone(event.sill) : null,
    sillAction: event.kind === 'sill' ? event.sillAction : null,
    fairPage: event.kind === 'fair' && event.fairPage ? structuredClone(event.fairPage) : null,
    breakPose: breakPose(event),
    bread,
    meetingPose: meetingPose(event),
    ...(peerGift ? { peerGift } : {}),
    ...(bench ? { bench } : {}),
    direction: {
      ...(bread || peerGift || bench ? { id: event.id } : {}),
      actor: event.actor,
      activity: shot.activity,
      kind: event.kind,
      verb: event.verb,
    },
    weather: weatherAt(w, shot.island, event.at),
    island: shot.island,
    seed: (w.seed + w.islands.indexOf(shot.island) * 37) >>> 0,
    minute: calendar(w.checkpoint, event.at).minute,
    place: shot.place,
    look: selfLook(w, -1),
    people,
  }
}

// Leave a finger's width between destinations, including in the pocket map.
const points = [
  [21, 21],
  [51, 82],
  [38, 47],
  [16, 53],
  [31, 76],
  [78, 21],
  [50, 17],
  [62, 47],
  [71, 76],
  [84, 53],
]
export function makeMap(surface, { onArrive, onPerson }) {
  let current
  const ui = document.createElement('div')
  ui.className = 'paper-map'
  surface.replaceChildren(ui)
  // Guides, save errors and visiting friends all change the space
  // occupied by the controls. Keep the actual destinations within reach.
  const bounds = new ResizeObserver(fitChart)
  const panel = surface.parentElement
  const controls = ['#game-day', '#first-steps', '#here', '.dock'].map((id) => panel.querySelector(id))
  function fitChart() {
    if (!ui.isConnected || panel.classList.contains('watching')) return
    // On rotation the previous padding can be taller than the new map.
    const box = surface.getBoundingClientRect()
    const [day, tip, here, dock] = controls.map((el) => el.getBoundingClientRect())
    const hasTip = controls[1].childElementCount > 0
    const beside = hasTip && (box.width >= 560 || (box.height <= 530 && box.width >= 450))
    const left = beside ? tip.right - box.left : 0
    const top =
      (beside || !hasTip ? day.bottom : controls[1].firstElementChild.getBoundingClientRect().bottom) -
      box.top
    const bottom = box.bottom - Math.min(dock.top, here.top)
    ui.style.setProperty('--chart-space', `${top}px 0 ${bottom}px ${left}px`)
  }
  // Padding is written on ui. Its content box changes in response to the
  // measurement, while the surrounding viewport stays the same size.
  for (const element of [surface, ...controls]) bounds.observe(element)
  // A short landscape display and a long subtitle leave very different
  // spaces for a still. Measure only at a cut or when the framing changes.
  const composition = new ResizeObserver(fitStill)
  function fitStill() {
    const still = ui.querySelector('.sill-still')
    const head = document.querySelector('#cinema .cinema-head')
    const sub = document.querySelector('#cinema .subtitle')
    if (!still || !head || !sub) return
    const top = head.getBoundingClientRect().bottom
    const title = sub.getBoundingClientRect()
    const bounds = ui.getBoundingClientRect()
    // In short landscape windows the caption sits beside the illustration.
    // Measure its actual edge, including the safe space for the controls.
    const style = getComputedStyle(sub)
    const beside =
      ((current.meetingPose || current.peerGift || current.bread) &&
        style.getPropertyValue('--beside').trim() === '1') ||
      style.getPropertyValue('--first-side').trim() === '1'
    const bottom = beside ? bounds.bottom : title.top
    const width = beside ? title.left - bounds.left : bounds.width
    const ratio = current.bench
      ? 2
      : current.fairPage
        ? 480 / 216
        : current.breakPose ||
            current.bread ||
            current.meetingPose ||
            current.peerGift ||
            current.direction?.kind === 'opportunity'
          ? 500 / 316
          : 460 / 310
    const height = Math.max(0, bottom - top - 20)
    still.style.width = Math.min(580, width * (beside ? 0.92 : 0.88), height * ratio) + 'px'
    still.style.left = width / 2 + 'px'
    still.style.top = (top + bottom) / 2 - bounds.top + 'px'
  }
  function showStill(art) {
    ui.innerHTML = `<div class="scene-still sill-still">${art}</div>`
    for (const node of [ui, ...document.querySelectorAll('#cinema .cinema-head,#cinema .subtitle')])
      composition.observe(node)
    fitStill()
  }
  const mapInk = `<svg class="land" viewBox="0 0 1000 600" aria-hidden="true" preserveAspectRatio="none">
  <path stroke="#6cb8b6" stroke-width="21" fill="none" stroke-dasharray="13 30" d="M70 250Q30 75 239 61T534 37Q637 85 729 60T920 253Q976 449 727 497T324 523Q65 496 70 250Z"/>
  <path stroke="#fbe2aa" fill="#b9cd87" stroke-width="34" d="M117 237Q70 92 272 99Q337 112 440 71T645 103Q884 16 881 311Q915 462 708 450T506 500Q234 500 211 406Q100 389 117 237Z"/>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="#eee0ab" stroke-width="17">
    <path d="M510 492L310 456L380 282L210 126L160 318L310 456L710 456L840 318L620 282L500 102L380 282L620 282L710 456M620 282L780 126M510 492L710 456"/>
  </g>
  <g fill="#6d985f"><path d="M409 160l17 38h-34zM430 167l15 34h-30ZM494 287l29 53h-55ZM532 311l16 31h-32ZM178 198l18 40h-36ZM735 185l22 49h-44ZM839 269l20 39h-40ZM338 369l20 43h-40ZM601 380l14 34h-28Z"/></g>
  </svg>`
  function update(state) {
    current = state
    composition.disconnect()
    if (state.mode === 'watch') {
      if (state.direction?.kind === 'opportunity') {
        return showStill(beginningArt(state, { id: 'film-start' }))
      }
      if (state.meetingPose || state.peerGift) {
        return showStill(
          meetArt(state, { id: 'meeting-film', label: state.peerGift ? undefined : state.direction.verb }),
        )
      }
      if (state.bench) {
        const look = state.people.find((p) => p.id === state.direction.actor)?.look
        return showStill(shelfArt(state.bench, look))
      }
      if (state.bread) {
        const { bread, minute, place, weather, direction } = state
        const look = state.people.find((p) => p.id === direction.actor)?.look
        return showStill(
          breadArt({ ...bread, minute, place, weather, look }, { id: 'bread-film', label: direction.verb }),
        )
      }
      if (state.breakPose) {
        const { seed, minute, weather, breakPose: pose } = state
        const look = state.people.find((p) => p.id === state.direction.actor)?.look
        return showStill(
          breakArt(
            { seed, minute, weather, pose, look, resting: true },
            { id: 'film-seat', label: state.direction.verb },
          ),
        )
      }
      if (state.fairPage) {
        return showStill(fairArt(state.fairPage, { id: 'film-map-page', label: '开放日手记' }))
      }
      if (state.sill) {
        return showStill(sillArt(state.sill, { id: 'film-map', seed: state.seed }))
      }
      if (state.direction?.kind === 'rest' && state.direction.activity === '睡觉') {
        ui.innerHTML = `<div class="scene-still night">${ic('moon', 60)}<span>住处 · 灯已熄</span></div>`
        return
      }
      ui.innerHTML = `<div class="scene-still">${state.print ? `<div class="still-print">${inkArt(state.print.ink)}</div>` : ''}${state.people.map((p) => `<div class="portrait">${avatar(p.look)}</div>`).join('')}<span>${e(state.place)} · ${e(state.people[0]?.activity)}</span></div>`
      return
    }
    ui.innerHTML = `<div class="chart">${mapInk}${PLACES.map((place, i) => {
      const here = !state.away && place === state.place
      return `<div style="left:${points[i][0]}%;--map-y:${points[i][1]}%;--row:${points[i][1] < 35 ? 17 : points[i][1] > 65 ? 83 : 50}%" class="map-place ${here ? 'here' : ''}">
        <button data-map="${i}" ${here ? 'aria-current="location"' : ''}>${ic(placeIcon[i], 15)}${place}${here && place === '住处' && state.sill ? ic('sprout', 15) : ''}</button>
      </div>`
    }).join('')}</div>${
      state.people.length
        ? `<div class="map-company">${state.people.map((p) => `<button data-local="${p.id}">${ic('user', 15)}${e(p.name)} · ${e(p.place)}</button>`).join('')}</div>`
        : ''
    }`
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
      bounds.disconnect()
      composition.disconnect()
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

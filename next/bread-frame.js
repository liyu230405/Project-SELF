// A place and an action belong to the photographed meal, never to the
// viewer's bag or to whoever happens to be in the bakery at playback.
export const indoors = (place) => place === '住处' || place === '面包店'
export const breakfastPlace = (place) => indoors(place) || ['海边', '菜园', '码头'].includes(place)
export const soups = Object.freeze({ broth: '蔬菜清汤', potato: '烤土豆浓汤' })
export const meals = Object.freeze({
  warm: '蘸汤吃完了',
  save: '包好，留到明早',
  milk: '就着牛奶吃了',
  toast: '重新烤脆了吃',
  other: '拆开，又改了主意',
  late: '收拾了错过的那一包',
})
const course = (v) => Number.isSafeInteger(v) && v > 0

// No preview stage is recoverable as a real decision. These allow-list
// checks are shared by the film, saved stills, props, albums and diary.
export function breadFrame(event) {
  const shot = event?.shot
  if (
    !Number.isSafeInteger(event?.at) ||
    event.at < 0 ||
    typeof event.island !== 'string' ||
    !event.island ||
    typeof (shot?.summary ?? event.detail) !== 'string' ||
    !Array.isArray(shot?.people) ||
    shot.people.length !== 1 ||
    shot.people[0] !== event.actor ||
    shot.activity !== event.verb ||
    shot.place !== event.place ||
    shot.island !== event.island
  )
    return null
  return breadPose(event)
}

// The animator doesn't need a private record, date or subtitle. A shot
// already cleared for viewing carries only these action coordinates.
export function breadPose(event) {
  const b = event?.bread
  if (!b || event.kind !== 'activity' || !course(event.id)) return null
  const { actor, id, place, verb } = event
  const { stage, soup, source, ordinal } = b
  if (
    !Number.isInteger(actor) ||
    actor < -1 ||
    actor > 7 ||
    !course(source) ||
    !course(ordinal) ||
    typeof stage !== 'string' ||
    !Object.hasOwn(meals, stage) ||
    typeof soup !== 'string' ||
    !Object.hasOwn(soups, soup)
  )
    return null
  if (stage === 'save' || stage === 'warm') {
    if (!indoors(place) || id !== source || verb !== '吃晚饭') return null
  } else {
    if (source >= id || !breakfastPlace(place)) return null
    if (stage === 'late') {
      if (actor !== -1 || verb !== '收拾纸包' || !indoors(place)) return null
    } else if (verb !== '吃早饭' || (stage === 'toast' && !indoors(place))) return null
  }
  return { stage, soup, source, ordinal }
}

function matches(start, next) {
  const a = breadFrame(start),
    b = breadFrame(next)
  return (
    a?.stage === 'save' &&
    b &&
    b.source !== next.id &&
    start.actor === next.actor &&
    start.at < next.at &&
    a.ordinal === b.ordinal &&
    a.source === b.source &&
    a.soup === b.soup
  )
}

// Compact in groups so the breakfast cannot end up on a different plate.
// The first three and most recent five older evenings are kept regardless
// of what a person did with the bread. The ordinary recent window is extra.
export function retainBread(w, event) {
  const b = breadFrame(event)
  if (!b) return
  const pages = ((w.breadArchive ??= {})[event.actor] ??= [])
  if (event.id === b.source) {
    pages.push([event])
    if (pages.length > 8) pages.splice(3, 1)
  } else {
    const entry = pages.find((page) => page[0].id === b.source)
    if (entry?.length === 1 && matches(entry[0], event)) entry.push(event)
  }
}

function project(event, bread) {
  const { id, actor, at, place, island, verb, kind, shot } = event
  return {
    id,
    actor,
    at,
    place,
    island,
    verb,
    kind,
    bread,
    detail: shot.summary ?? event.detail,
    shot: { people: [actor], activity: verb, place, island },
  }
}

// Combine only public-facing fields from whichever history was passed.
// This also works on my own private diary's permitted events. An isolated
// paper saved as a film mark must not be allowed to invent its other half.
export function mealPages(shots, owner) {
  const pages = new Map()
  for (const shot of shots.filter((e) => e.actor === owner && e.bread).sort((a, b) => a.id - b.id)) {
    const b = breadFrame(shot)
    if (!b) continue
    const { source, ordinal } = b
    if (shot.id === source) {
      if (!pages.has(source)) pages.set(source, { source, ordinal, frames: [project(shot, b)] })
    } else {
      const page = pages.get(source)
      if (page?.frames.length === 1 && matches(page.frames[0], shot)) page.frames.push(project(shot, b))
    }
  }
  return [...pages.values()].reverse()
}

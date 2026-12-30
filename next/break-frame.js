// Only an actual seat in the corresponding place has a gesture. A letter
// describing one cannot create a shot, add a visitor or identify a speaker.
export function breakPose(event) {
  if (!event || typeof event !== 'object') return null
  const { actor, place, verb, shot, breakPose: pose } = event
  if (
    !pose ||
    !shot ||
    !Array.isArray(shot.people) ||
    shot.people.length !== 1 ||
    shot.people[0] !== actor ||
    shot.island !== event.island ||
    shot.place !== place ||
    shot.activity !== verb
  )
    return null
  return seatPose(event)
}

export function seatPose({ actor, place, kind, verb, breakPose: pose }) {
  if (!Number.isInteger(actor) || actor < -1 || actor > 7) return null
  if (verb === '坐到长桌边' && place === '面包店') {
    if (actor === -1 && kind === 'rest' && pose === 'table') return pose
    if (actor >= 0 && kind === 'activity' && pose === 'wish') return pose
  }
  if (verb === '独自歇一会儿' && place === '住处' && kind === 'rest') {
    if (actor === -1 && pose === 'window') return pose
    if (actor >= 0 && ['cost', 'helped', 'water'].includes(pose)) return pose
  }
  return null
}

// My private notes outlast the general events window. Use the exact island,
// minute, choice and line written at the time, never today's whereabouts.
export function myBreakFrames(w) {
  const list = []
  for (const note of w.me.breaks ?? []) {
    if (!note) continue
    const { id, at, island, text, where } = note
    if (
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      id > w.seq ||
      typeof text !== 'string' ||
      !Number.isSafeInteger(at) ||
      at < 0 ||
      at > w.min ||
      !w.islands.includes(island) ||
      (where === 'window' && island !== w.me.home)
    )
      continue
    const place = where === 'window' ? '住处' : '面包店'
    const verb = where === 'window' ? '独自歇一会儿' : '坐到长桌边'
    const frame = {
      id,
      at,
      island,
      place,
      verb,
      actor: -1,
      kind: 'rest',
      detail: text,
      breakPose: where,
      shot: { island, place, activity: verb, people: [-1] },
    }
    if (breakPose(frame)) list.push(frame)
  }
  return list.reverse()
}

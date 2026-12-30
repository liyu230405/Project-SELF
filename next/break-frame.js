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

// The order differs deliberately. My book starts at the newest seat (the
// only one I can share); the film archive starts at the earliest. Keep an
// unbroken opening in new worlds, the first choice of the other seat and
// at least seven recent notes of mine or four recent older scenes per self.
export function trimPauses(list, mine) {
  if (list.length <= (mine ? 11 : 8)) return
  const turn = mine
    ? list.findLast((s) => s.where !== list.at(-1).where)
    : list.find((s) => s.place !== list[0].place)
  const i = mine ? list.length - 4 : 3
  list.splice(list[i] === turn ? i + (mine ? -1 : 1) : i, 1)
}

// This local count advances at the instant a seat is actually taken.
// Never calculate it from a calendar day, event id, or the position of
// a shot in an edited reel. An old shot without a count stays unnumbered.
const counted = (s) => Number.isSafeInteger(s?.pauseNo) && s.pauseNo > 0
export function pauseGap(earlier, later) {
  if (!earlier || !later || earlier.actor !== later.actor) return 0
  if (
    !counted(earlier) ||
    !counted(later) ||
    later.pauseNo <= earlier.pauseNo ||
    later.at < earlier.at ||
    later.id <= earlier.id
  )
    return null
  return later.pauseNo - earlier.pauseNo - 1
}

// No link between two different people or to a non-break scene. Positive
// numbers count turns skipped in this selection; null means we do not know.
export function pauseCuts(shots, index) {
  const shot = shots[index]
  if (!breakPose(shot)) return { before: 0, after: 0 }
  const same = (other) => other?.actor === shot.actor && breakPose(other)
  const prior = shots[index - 1]
  const next = shots[index + 1]
  return {
    before: same(prior) ? pauseGap(prior, shot) : 0,
    after: same(next) ? pauseGap(shot, next) : 0,
  }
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
    if (counted(note)) frame.pauseNo = note.pauseNo
    if (breakPose(frame)) list.push(frame)
  }
  return list.reverse()
}

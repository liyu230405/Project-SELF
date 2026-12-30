// Shared by the simulator and the two cameras. Only the filmed answer
// travels with a still, never either person's inventory or relationship.
export const offerVerbs = Object.freeze({ take: '双手接过了作品', decline: '道过谢，没收下' })
const peer = (id) => Number.isInteger(id) && id >= 0 && id < 8
export function offerAnswer(event) {
  if (
    !event ||
    event.kind !== 'social' ||
    !peer(event.actor) ||
    !Number.isSafeInteger(event.id) ||
    event.id < 1 ||
    typeof event.peerGift !== 'string' ||
    !Object.hasOwn(offerVerbs, event.peerGift) ||
    event.verb !== offerVerbs[event.peerGift]
  )
    return null
  const { people, place, island, activity } = event.shot ?? {}
  if (
    !Array.isArray(people) ||
    people.length !== 2 ||
    people[0] !== event.actor ||
    !peer(people[1]) ||
    people[1] === people[0] ||
    activity !== event.verb ||
    !place ||
    place === '住处' ||
    place !== event.place ||
    !island ||
    island !== event.island
  )
    return null
  return event.peerGift
}

// Check the original physical item, target and two witnesses before
// dropping the item number and private links from the spectator copy.
export function filmedOffer(event) {
  const answer = offerAnswer(event)
  if (
    !answer ||
    !Number.isSafeInteger(event.item) ||
    event.item < 1 ||
    event.target !== event.shot.people[1] ||
    !Array.isArray(event.participants) ||
    event.participants.length !== 2 ||
    !event.participants.every((id, i) => id === event.shot.people[i])
  )
    return null
  return answer
}

// The first yes, the first no and the last two older offers in each
// direction. Never take space from a quieter pair on a different island.
// Moving a shot out of the recent list retains at most 8 * 7 * 4 here.
export function retainOffer(w, event) {
  const answer = filmedOffer(event)
  if (!answer) return
  const key = event.actor + '/' + event.target
  const past = ((w.offerArchive ??= {})[key] ??= [])
  past.push(event)
  if (past.length > 4) {
    const other = past.find((e) => e.peerGift !== past[0].peerGift)
    past.splice(past[1] === other ? 2 : 1, 1)
  }
}

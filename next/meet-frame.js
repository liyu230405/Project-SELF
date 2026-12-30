// Only a completed, shared gesture can be replayed. A name, a letter, a
// proposed time or a later change of ownership is never evidence of one.
const gestures = {
  nod: ['meeting', '如约相见', false],
  offer: ['item', '递出一份回礼', false],
  take: ['item', '收下回礼', true],
  decline: ['item', '谢过心意', true],
  bye: ['meeting', '挥手道别', true],
  ask: ['conversation', '提起那件作品', true],
  quote: ['conversation', '念出摘句', true],
  tell: ['conversation', '讲起这件作品', false],
  pass: ['conversation', '婉拒这个话题', false],
  quiet: ['conversation', '没有接话', false],
}

export function meetAction({ actor, kind, verb, meetingPose: key } = {}) {
  if (
    !Number.isInteger(actor) ||
    actor < -1 ||
    actor > 7 ||
    typeof key !== 'string' ||
    !Object.hasOwn(gestures, key)
  )
    return null
  const [type, action, mine] = gestures[key]
  return (actor === -1) === mine && kind === type && verb === action ? key : null
}

export function meetingPose(event) {
  if (!event || !meetAction(event)) return null
  const { actor, target, kind, verb, place, island, shot, item, appointment: visit } = event
  if (
    !Number.isInteger(target) ||
    target < -1 ||
    target > 7 ||
    (actor === -1) === (target === -1) ||
    !Number.isSafeInteger(visit) ||
    visit < 1 ||
    !Number.isSafeInteger(event.id) ||
    visit > event.id ||
    (event.meetingPose === 'nod'
      ? visit !== event.id
      : visit === event.id && !(kind === 'conversation' && actor === -1)) ||
    !shot ||
    !Array.isArray(shot.people) ||
    shot.people.length !== 2 ||
    shot.people[0] !== actor ||
    shot.people[1] !== target ||
    shot.activity !== verb ||
    !place ||
    place === '住处' ||
    !island ||
    shot.place !== place ||
    shot.island !== island ||
    (kind === 'item' && (!Number.isSafeInteger(item) || item < 1))
  )
    return null
  return event.meetingPose
}

// A page belongs to one actual visit, not to everyone who ever came to the
// same table. Losing the greeting makes the rest a note rather than a film.
export function meetingPages(events) {
  const groups = new Map()
  for (const e of events) {
    if (!meetingPose(e)) continue
    const group = groups.get(e.appointment) ?? []
    group.push(e)
    groups.set(e.appointment, group)
  }
  const pages = []
  for (const frames of groups.values()) {
    frames.sort((a, b) => a.id - b.id)
    const first = frames[0]
    const chance = first.kind === 'conversation' && first.actor === -1 && first.id === first.appointment
    if (!chance && first.meetingPose !== 'nod') continue
    const owner = chance ? first.target : first.actor
    const same = (f) => f.shot.people.includes(owner) && f.island === first.island && f.place === first.place
    const valid = frames.filter(same)
    const sent = valid.find((f) => f.kind === 'conversation' && f.actor === -1)
    const reply =
      sent &&
      valid.find(
        (f) =>
          f.kind === 'conversation' &&
          f.actor === owner &&
          f.cause === sent.id &&
          f.id > sent.id &&
          f.at === sent.at,
      )
    if (chance && !reply) continue
    pages.push({
      id: first.id,
      owner,
      at: first.at,
      place: first.place,
      island: first.island,
      frames: valid.filter((f) => (f.kind === 'conversation' ? f === sent || f === reply : !chance)),
    })
  }
  return pages.sort((a, b) => b.id - a.id)
}

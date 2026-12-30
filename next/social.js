import { DAY, clamp, record, remember } from './events.js'

export const respond = (message, outcome = 'done') => ({ ok: true, message, outcome })
export const reject = (message) => ({ ok: false, message })

export const noteVisit = (p, island) => {
  if (!p.visited.includes(island)) p.visited.push(island)
}

export function bond(w, p, other) {
  return (p.relationships[other] ??= {
    trust: 28 + Math.round(p.traits.empathy * 0.14),
    since: w.min,
    meetings: 0,
    last: -DAY,
    lastInvite: -DAY,
    lastLetter: -DAY,
    lastGift: -DAY,
    lastHello: -DAY,
    source: null,
    missed: 0,
    declined: 0,
  })
}

export function affect(w, p, other, event, delta) {
  const b = bond(w, p, other)
  b.trust = clamp(b.trust + delta)
  b.last = w.min
  b.source = event.id
  remember(p, event)
  return b
}

// The contact address is the home pier. Correspondence never gives away a
// sender's current whereabouts, thoughts, live project state or private log.
export function send(w, p, kind, detail, cause, incoming = true) {
  const actor = incoming ? p.id : -1
  const target = incoming ? -1 : p.id
  const verb = kind === 'message' ? '寄出一封信' : '商量见面'
  return record(w, actor, kind, verb, detail, {
    target,
    with: [target],
    cause,
    remote: true,
    island: incoming ? p.island : w.me.home,
    place: '码头',
  })
}

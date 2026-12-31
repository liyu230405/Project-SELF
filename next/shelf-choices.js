import { DAY, roll } from './events.js'

// A household task is already under way. Ask once, not every time the
// person comes home until they finally agree. Household interest is
// independent of how they answered the drawing question at departure.
export function homeChoice(w, p, old) {
  const j = p.project
  const open = 0.4 + 0.002 * p.energy + 0.0015 * p.mood + (j.obstacle ? 0.08 : 0)
  const note = 0.44 + 0.001 * p.energy + (old.fixed ? 0.09 : 0) + (j.obstacle ? 0.06 : 0)
  if (roll(w, p.id, 70101, j.id) >= open) return 'tidy'
  return roll(w, p.id, 70102, j.id) < note ? 'note' : 'look'
}

export function liveNote(w, p) {
  const j = p.project
  const n = j?.paper
  if (
    !n ||
    n.owner !== p.id ||
    n.serial !== j.id ||
    n.material !== j.input ||
    n.theme !== j.theme ||
    n.at >= w.min ||
    w.min - n.at > 7 * DAY ||
    j.status !== '在做'
  )
    return null
  return n
}

// Calculate alternatives from exactly the evidence already in hand. No
// rolls advance the world or ask about the next outcome. This function
// can also be used with the old personal recollection removed in tests.
export function chooseMark(w, p, note, initial) {
  const willing = 0.5 + 0.002 * p.energy + (p.project.edge.fixed ? 0.08 : 0)
  if (roll(w, p.id, 70103) >= willing) return null
  // Having once seen a line is not the same as having relied on it.
  // Conversely, a blank edge by itself says nothing about a lost draft.
  const known =
    (note?.checked === 'edge' && (note.seen === 1 || note.seen === 2)) ||
    (note?.checked === 'paper' && note.seen === 0)
  const repeat = known && roll(w, p.id, 70107) < 0.5
  const preference = initial === 'edge' ? 0.15 : initial === 'paper' ? -0.15 : 0
  const method = repeat ? note.checked : roll(w, p.id, 70104) < 0.5 + preference ? 'edge' : 'paper'
  const mark = method === 'paper' ? 0 : repeat ? note.seen : roll(w, p.id, 70105) < 0.5 ? 1 : 2
  return { method, mark, repeat }
}

export function useAtFinish(w, p) {
  return roll(w, p.id, 70106) < 0.44 + 0.002 * p.energy + (p.project.edge.fixed ? 0.13 : 0)
}

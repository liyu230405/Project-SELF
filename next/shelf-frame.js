// Data for a close-up. Never use today's shelf, the chosen habit, a
// current project, a private slip or a cause link to fill a missing shot.
const valid = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max && !Object.is(n, -0)
const positive = (n) => Number.isSafeInteger(n) && n > 0
const studio = { wood: '工坊', cards: '图书馆' }

export function validBenchShot(b) {
  if (
    !b ||
    !['wood', 'cards'].includes(b.kind) ||
    !valid(b.piece, 0, 3) ||
    !valid(b.mark, 0, 2) ||
    !valid(b.touch, 0, 2)
  )
    return false
  const { beat, mark, touch } = b
  switch (beat) {
    case 'look':
      return touch === 2
    case 'note':
      return touch === 1
    case 'paper':
      return mark === 0 && touch === 1
    case 'cut':
      return mark > 0 && touch === 2
    case 'check':
      return touch === (mark ? 2 : 1)
    case 'show':
      return touch === 0
    default:
      return false
  }
}

export function benchPose(event) {
  const b = event?.bench
  if (!validBenchShot(b) || !positive(event.id) || !valid(event.actor, 0, 7)) return null
  const { kind, piece, beat, mark, touch } = b
  const home = event.place === '住处' && event.kind === 'activity'
  const here = event.place === studio[kind]
  const project = here && event.kind === 'project'
  const adjusting = project && event.verb === '调整细节'
  switch (beat) {
    case 'look':
      if (!home || event.verb !== '从架上取下旧作') return null
      break
    case 'note':
      if (!home || event.verb !== '对照旧作留了张纸') return null
      break
    case 'paper':
      if (!adjusting) return null
      break
    case 'cut':
      if (!adjusting) return null
      break
    case 'check':
      if (!project || event.verb !== '完成作品') return null
      break
    case 'show':
      if (!here || event.kind !== 'public' || event.verb !== '向路过的人开放') return null
      break
    default:
      return null
  }
  return { kind, piece, beat, mark, touch }
}

export function benchFrame(event) {
  const b = benchPose(event)
  if (!b || !valid(event.at, 0, Number.MAX_SAFE_INTEGER) || typeof event.detail !== 'string') return null
  const s = event.shot
  if (
    !s ||
    !Array.isArray(s.people) ||
    s.people.length !== 1 ||
    s.people[0] !== event.actor ||
    typeof s.island !== 'string' ||
    !s.island ||
    s.island !== event.island ||
    s.place !== event.place ||
    typeof s.activity !== 'string' ||
    !s.activity
  )
    return null
  if (
    Object.hasOwn(event, 'participants') &&
    (!positive(event.item) ||
      !Array.isArray(event.participants) ||
      event.participants.length !== 1 ||
      event.participants[0] !== event.actor)
  )
    return null
  return b
}

function group(b) {
  if (b.beat === 'cut' || b.beat === 'paper') return b.kind + '-adjust'
  return b.kind + '-' + b.beat
}

// Keep a first and last look, note, adjustment, check and exhibition
// per craft, independently. A later look mustn't hide the paper they
// actually took to the workshop. A work story can drop an older check
// after a newer one has already arrived here. At most 20 per person.
export function retainBench(w, e) {
  const b = benchFrame(e)
  if (!b) return
  const archive = (w.benchArchive ??= {})
  const shots = (archive[e.actor] ??= [])
  const key = group(b)
  const same = shots.filter((x) => group(x.bench) === key)
  if (same.some((x) => x.id === e.id)) return
  if (same.length === 2) {
    const drop = [e.id, same[0].id, same[1].id].sort((a, b) => a - b)[1]
    if (drop === e.id) return
    shots.splice(
      shots.findIndex((x) => x.id === drop),
      1,
    )
  }
  shots.push(e)
}

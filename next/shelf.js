import { DAY } from './events.js'
import { homeChoice } from './shelf-choices.js'
import { surface, closeup } from './shelf-work.js'
import { lineName, publicPiece } from './shelf-item.js'
import { putBack, setDown, matches } from './shelf-place.js'

// The actual event is still an ordinary household task. Only these two
// tasks bring someone to the drawer. Other chores, sleep, tending a pot,
// answering a letter and being away take precedence.
export const sorting = '把柜子里的东西重新分了类'
export const photos = '翻出压在抽屉里的旧照片，一张张看完'
export function clearDesk(w, p) {
  putBack(p)
  const j = p.project
  if (j?.paper && (j.status === '搁置' || j.status === '完成' || w.min - j.paper.at > 7 * DAY)) delete j.paper
}

export function oldPiece(w, p) {
  const edge = surface(p)
  if (!edge || !p.workbook) return null
  let best = null,
    rank = -1
  for (const item of p.shelf) {
    if (
      item.at + 14 * DAY > w.min ||
      item.theme !== edge.theme ||
      item.workId === edge.serial ||
      item.source === edge.material
    )
      continue
    const old = matches(p, item)
    if (!old || old.kind !== edge.kind || !(old.worked || (old.kind === 'wood' && old.fixed))) continue
    // Priority depends on this person's own past use, never on a film
    // bookmark, the contents of someone else's shelf or tomorrow's plans.
    const choice = old.checked && !old.spent ? 2 : old.work === 1 ? 1 : 0
    if (
      choice < rank ||
      (choice === rank && (item.at < best.at || (item.at === best.at && item.id < best.id)))
    )
      continue
    best = item
    rank = choice
  }
  return best
}

export function visitShelf(w, p, before, nextDate) {
  // Finalize the one household event after checking for competing actions.
  // No extra event, time, energy gain or shift in another self's schedule.
  if (
    w.seq !== before + 1 ||
    p.place !== '住处' ||
    p.location !== p.island ||
    p.away ||
    p.sleeping ||
    p.nextAt - w.min < 12 ||
    p.onDesk ||
    p.id < 0 ||
    w.people[p.id] !== p
  )
    return
  const e = w.events[0]
  if (
    e?.kind !== 'activity' ||
    e.verb !== '打理住处' ||
    e.actor !== p.id ||
    e.at !== w.min ||
    e.island !== p.island ||
    e.place !== p.place ||
    e.participants.length !== 1 ||
    e.shot?.activity !== p.activity ||
    ![sorting, photos].includes(p.activity)
  )
    return
  // An appointment is known in advance. A letter in transit is not.
  // If it arrives while the work is out, opening it puts the piece back.
  if (
    (p.mail && p.mail.due <= w.min) ||
    w.me.appointments.some((a) => a.target === p.id && nextDate(a) < w.min + 12)
  )
    return
  const j = p.project
  const edge = surface(p)
  if (!edge || edge.considered || !['在做', '卡住'].includes(j.status)) return
  const item = oldPiece(w, p)
  if (!item) return
  edge.considered = true
  const old = matches(p, item)
  const choice = homeChoice(w, p, old)
  if (choice === 'tidy') return
  setDown(p, item, e)
  const wood = old.kind === 'wood'
  let action = old.mark
    ? '用指尖沿着' + (wood ? '侧板接缝' : '卡片边缘') + '的' + lineName(old.mark) + '比了比'
    : wood
      ? '用指尖比了比侧板的朝向'
      : '从头翻了一遍索引卡'
  const writing = choice === 'note'
  if (writing) {
    // A current working note can outlast the shelf slot. Only the maker
    // saw the old original. Losing a private draft cannot create a line.
    j.paper = {
      owner: p.id,
      serial: j.id,
      theme: j.theme,
      material: j.input,
      home: e.id,
      at: e.at,
      old: item.id,
      seen: old.mark,
    }
    if (old.checked && !old.spent) {
      j.paper.checked = old.checked
      j.paper.check = old.finish
    }
    action += '，在手边的纸上留了个记号'
  }
  e.verb = writing ? '对照旧作留了张纸' : '从架上取下旧作'
  e.detail = '把自己做的《' + item.name + '》搬到桌上。' + action + '。'
  e.item = item.id
  e.bench = closeup(old.kind, old.piece, choice, old.mark, writing ? 1 : 2)
  p.activity = e.shot.activity = writing ? '对照旧作，在纸上做记号' : '把架上的旧作放到桌上'
  p.onDesk.activity = p.activity
}

// Only marks on the original can be seen in a public setting. A line
// remains a visible fact after the last check, regardless of what the
// maker kept on paper or went on to teach themselves in private.
export function exhibitPiece(p, t, event) {
  const old = matches(p, t)
  const piece = publicPiece(t)
  if (old && (old.checked || old.mark) && piece && event.item === t.id && event.thread?.stage === 'open')
    event.bench = piece
}

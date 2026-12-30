import { coPresent, dayOf, prepend, record, roll } from './events.js'
import { habitScore, learnHabit, valueWeight } from './habits.js'
import { availableToMeet } from './table-talk.js'

// In this world "提前定下" means putting it on a later page of the
// calendar. A preference tips a close decision, never a time conflict.
export const bookingStyle = (w, at) => (dayOf(w, at) > dayOf(w) ? 1 : -1)
export const bookingFit = (p, style) => (habitScore(p, 'booking') - 50) * style * 0.22

// Only the maker knows about a snag before they speak. The visitor has a
// separate decision to offer help, and the maker gets to choose how to work.
export function trouble(w, initiator, maker, visitor) {
  if (!maker.project?.obstacle || maker.project.helper || !coPresent(maker, visitor)) return null
  const manner = habitScore(maker, 'poster')
  const trust = maker.relationships[visitor.id]?.trust ?? 25
  if (roll(w, maker.id, 528) * 100 > 81 - manner * 0.3 + trust * 0.35) return null
  const willing = 25 + visitor.traits.empathy * 0.65 + valueWeight(visitor, '助人') * 30
  if (roll(w, initiator.id, 502) * 100 >= willing) return null
  const mode = roll(w, visitor.id, 529) * 100 < habitScore(visitor, 'setback') ? 1 : -1
  const style = roll(w, maker.id, 530) * 100 < manner ? 1 : -1
  const lead =
    maker.name +
    '说起《' +
    maker.project.title +
    '》卡住的地方。' +
    visitor.name +
    (mode === 1 ? '先问了一句：“这几天没少为它犯愁吧？”' : '问：“是从哪一步开始不对劲的？”')
  const accepted = roll(w, maker.id, 531) * 100 < 90 + trust * 0.25 - maker.traits.autonomy * 0.3
  const detail =
    lead +
    (!accepted
      ? maker.name + '道了谢，说想先自己试试。'
      : style === 1
        ? '两人各画一个办法，留给' + maker.name + '回去挑。'
        : '两人边说边改，在纸上商量出了一个新办法。')
  return { accepted, mode, style, detail }
}

const company = (w, p) => roll(w, p.id, 532) < 0.05 + 0.009 * habitScore(p, 'show')

// Seeing an exhibit together needs two actual passers-by who both want
// company. No distant friend's state or player's knowledge is involved.
export function visitGallery(w, p, site, inspire) {
  if (
    p.sleeping ||
    p.talkingUntil ||
    p.away ||
    p.location !== site.island ||
    p.place !== site.place ||
    p.id === site.maker ||
    p.seenDisplays.includes(site.id)
  )
    return
  const friend =
    company(w, p) &&
    w.people.find(
      (q) =>
        q !== p &&
        q.id !== site.maker &&
        !q.sleeping &&
        availableToMeet(w, p, q) &&
        coPresent(p, q) &&
        p.relationships[q.id] &&
        q.relationships[p.id] &&
        !q.seenDisplays.includes(site.id) &&
        !w.me.appointments.some((a) => a.arrived && a.target === q.id) &&
        company(w, q),
    )
  const viewers = friend ? [p, friend] : [p]
  const detail =
    (friend ? p.name + '和' + friend.name + '一起' : '') +
    '在' +
    site.title +
    '前看到了《' +
    site.name +
    '》。' +
    (friend ? '两人看中的地方正好不一样，又折回去看了一遍。' : '也想回去试试。')
  const event = record(w, p.id, 'discovery', friend ? '结伴看展' : '驻足看展', detail, {
    item: site.id,
    cause: site.sourceEvent,
    with: friend ? [friend.id] : [],
  })
  for (const viewer of viewers) {
    prepend(viewer.seenDisplays, site.id, 32)
    inspire(viewer, site.theme, event, 38)
    if (friend) learnHabit(viewer, 'show', event, 1, 'helped')
    // Being alone when nobody was available is not evidence of a change.
  }
  return event
}

import { DAY, clamp, dayOf, remember, roll } from './events.js'
import { MEETING, since } from './editions.js'

// Decisions belong to a need and a day. Trying the same gift again at a
// different minute, or making identical copies, does not reroll an answer.
export function considerGift(w, p, item, giver = -1) {
  const b = p.relationships[giver]
  const same = (other) => other.kind === item.kind && other.name === item.name
  const no = (line) => ({ accepted: false, line })
  if (w.min < b?.aloneUntil) return no('我还想自己待一会儿，先不收了。')
  if (item.maker === p.id && since(w, MEETING)) return no('这是我亲手做的那件呀，这回就不收了。')
  if (p.bag.some(same) || p.shelf.some(same) || (p.sill && same(p.sill)) || (p.onDesk && same(p.onDesk.item))) {
    if (giver !== -1 && item.kind === 'work') return no('我已经有一件同名的了。这件你留着吧。')
    return no('手头已经有了。留给还没有的人吧。')
  }
  if (p.bag.length >= 8) return no('我已经拿不下了，谢谢你的心意。')
  if (w.min - (b?.lastAcceptedGift ?? -DAY) < DAY) return no('上一份还没顾得上好好看呢。')
  const need = p.project.theme === item.theme && item.kind === 'material' && p.project.input == null
  const interest = p.interests.includes(item.theme) || p.project.theme === item.theme
  if (!interest && (p.traits.autonomy > 83 || p.bag.length >= 7)) {
    return no('我现在用不上，还是你留着吧。')
  }
  const desire =
    (need ? 0.85 : interest ? 0.69 : 0.45) +
    p.traits.empathy * 0.002 +
    p.mood * 0.001 -
    p.traits.autonomy * 0.003 -
    p.bag.length * 0.025
  if (roll(w, p.id, need ? 761 : interest ? 762 : 763, dayOf(w)) >= clamp(desire, 0.05, 0.95)) {
    return no(need ? '这次我想自己去挑材料。' : '心意我领了。这件还是你留着吧。')
  }
  return {
    accepted: true,
    need,
    interest,
    line: need
      ? '正想找这个呢。我试试看合不合适。'
      : interest
        ? '我挺喜欢的，想带回去仔细看看。'
        : '我先收好，想想能拿它做点什么。',
  }
}

// A donated material has to be the one actually used. A finished object or
// an unused duplicate cannot substitute for it. Keep one concrete anecdote
// for a possible future letter. Only first-hand help in a new field earns trust.
export function rememberGiftUse(w, p, item, event) {
  const b = p.relationships[-1]
  if (!b || item?.giftFrom !== -1 || event.item !== item.id || item.kind !== 'material') return
  b.usedThemes ??= []
  if (!b.usedThemes.includes(item.theme)) {
    b.usedThemes.push(item.theme)
    b.trust = clamp(b.trust + 3)
  }
  b.usedGift = { id: event.id, name: item.name, title: p.project.title, at: w.min }
  remember(p, event, '把' + w.me.name + '带来的' + item.name + '用在了《' + p.project.title + '》上。')
}

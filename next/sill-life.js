import { DAY, dayOf, record, remember, roll } from './events.js'
import { newItem, practice, weatherAt } from './life.js'
import { adjustAtWindow, isPot, placeAtWindow, sillView } from './sill.js'

function gathering(w, p, here) {
  // One chance alongside a real visit for each project. This packet is
  // carried separately, never taken from material promised to that project.
  const project = p.project
  if (p.sill || p.sillSeed || p.outdoorGarden || !project || p.seedConsidered === project.id) return null
  const interested = p.interests.includes('种植')
  if (project.theme !== '种植' && !interested) return null
  const working =
    project.theme === '种植' &&
    ((here.kind === 'item' && here.verb === '收集材料') ||
      (here.kind === 'project' && ['推敲方案', '动手试做', '调整细节'].includes(here.verb)))
  if (!working && !(here.kind === 'activity' && here.verb === '留点空闲')) return null
  // Keeping gardening outdoors can be an actual long-term resolution.
  // Do not make a new draw on every visit until everyone takes a pot.
  if (p.seedConsidered == null) {
    const fine = ['晴朗', '多云'].includes(weatherAt(w, p.location))
    const outside =
      0.16 +
      (fine ? 0.08 : 0) +
      (interested ? 0 : 0.13) +
      (p.energy < 50 ? 0.08 : 0) +
      (p.routine.work >= 2 ? 0.06 : 0)
    if (roll(w, p.id, 856) < outside) {
      const e = record(
        w,
        p.id,
        'activity',
        '还是留在菜园种',
        '想把种植的事留在菜园做，家里的窗台空着也好。',
        {
          cause: here.id,
          milestone: true,
        },
      )
      e.sillOrigin = true
      p.outdoorGarden = { id: e.id, at: e.at }
      remember(p, e)
      return e
    }
  }
  p.seedConsidered = project.id
  const gather =
    0.18 + (interested ? 0.31 : 0) + (working ? 0.1 : 0) + p.traits.novelty * 0.002 + p.energy * 0.001
  if (roll(w, p.id, 850) >= gather) return null
  const seed = newItem(w, p, 'material', '种植', practice('种植').material)
  const e = record(w, p.id, 'item', '另包了几颗种子', '从菜园另挑了几颗种子，拿小纸包裹好，打算带回家。', {
    cause: here.id,
    item: seed.id,
  })
  e.sillOrigin = true
  p.sillSeed = seed
  seed.picked = e.id
  remember(p, e)
  return e
}

function chooseWindow(w, p) {
  // There is no wind-risk difference between the indoor windows. The light
  // in the room now, and being up early to see it, are relevant observations.
  const weather = weatherAt(w, p.location)
  const hour = ((w.min + w.startMinute) % DAY) / 60
  const lit = hour < 6 || hour >= 18 ? 0 : hour < 12 ? 1 : -1
  const glow = weather === '晴朗' ? 0.21 : weather === '浓雾' || weather === '小雨' ? 0.05 : 0.12
  return roll(w, p.id, 852) < 0.5 + lit * glow - p.chronotype * 0.002 ? 1 : -1
}

function plant(w, p) {
  // Accepting a present is not a promise to display it. Consider that
  // particular gift once at home. An unused seed or gift remains intact.
  const interested = p.interests.includes('种植')
  const gift = p.bag.find((i) => i.giftFrom === -1 && i.owner === p.id && i.giftEvent && isPot(i))
  let kept = null
  if (gift && p.sillGift !== gift.id && (interested || p.project.theme === '种植')) {
    const first = p.sillGift == null
    p.sillGift = gift.id
    const odds =
      0.47 +
      p.traits.empathy * 0.002 +
      (interested ? 0.09 : 0) +
      (gift.plant?.marks.length ? 0.1 : 0) -
      (p.sillSeed ? 0.16 : 0) -
      (p.outdoorGarden ? 0.4 : 0)
    if (roll(w, p.id, 857) < odds) {
      return placeAtWindow(w, p, gift, chooseWindow(w, p), gift.giftEvent)
    }
    kept = record(w, p.id, 'item', '先把礼物收好', '想了想，收下的育苗盆先留在背包里，这回不摆到窗边。', {
      item: gift.id,
      cause: gift.giftEvent,
    })
    if (first) kept.sillOrigin = true
    remember(p, kept)
  }
  const seed = p.sillSeed
  if (
    !seed ||
    seed.owner !== p.id ||
    seed.island !== p.location ||
    seed.at >= w.min ||
    seed.kind !== 'material' ||
    seed.theme !== '种植'
  )
    return kept
  const day = dayOf(w)
  if (p.sowingDay === day) return kept
  p.sowingDay = day
  const inclination = 0.24 + p.traits.persistence * 0.003 + p.mood * 0.003 + (interested ? 0.15 : 0)
  if (roll(w, p.id, 851) >= inclination) return kept
  const item = newItem(w, p, 'work', '种植', practice('种植').small, seed.id)
  const e = placeAtWindow(w, p, item, chooseWindow(w, p), seed.picked)
  if (!e) throw Error('窗台和带回家的种子没有对上。')
  delete p.sillSeed
  return e
}

function revisit(w, p) {
  // The two later looks are optional. No event at all means that we have
  // no evidence of a decision, including a decision to leave a bend alone.
  const day = dayOf(w)
  if ((p.sillVisits ?? 0) >= 2 || p.sillDay === day || w.min - p.sill.plant.placedAt < 180) return null
  const view = sillView(w, p)
  if (!view || view.height < 5) return null
  p.sillVisits = (p.sillVisits ?? 0) + 1
  p.sillDay = day
  if (roll(w, p.id, 853) > 0.46 + p.traits.persistence * 0.004 + p.mood * 0.002) return null
  const offset = Math.abs(view.points.at(-1)[0])
  const tilted = offset >= 5
  const measure = 0.09 + p.traits.order * 0.002 + (view.mature ? 0.17 : 0)
  if (!tilted || roll(w, p.id, 854) < measure) return adjustAtWindow(w, p, 'markPot')
  const straighten = 0.11 + p.traits.order * 0.004 + Math.min(0.33, offset / 100)
  const turn = !view.mature && roll(w, p.id, 855) < straighten
  return adjustAtWindow(w, p, turn ? 'turnPot' : 'keepPot')
}

// Hook after the day's ordinary decision. These small gestures are part of
// the task already under way. They do not replace a trip, a meal or a nap.
export function tendSill(w, p) {
  if (
    !p ||
    p.id < 0 ||
    w.people[p.id] !== p ||
    p.sleeping ||
    p.away ||
    p.talkingUntil ||
    p.location !== p.island ||
    p.energy < 14 ||
    (p.place !== '住处' && p.place !== '菜园')
  )
    return null
  const here = w.events[0]
  if (
    !here ||
    here.actor !== p.id ||
    here.at !== w.min ||
    here.island !== p.island ||
    here.place !== p.place ||
    here.participants.length !== 1 ||
    !here.shot?.people.includes(p.id)
  )
    return null
  if (p.place === '菜园') return gathering(w, p, here)
  if (here.kind !== 'activity' || !['拉开窗帘', '打理住处'].includes(here.verb)) return null
  return p.sill ? revisit(w, p) : plant(w, p)
}

// A small, private choice model. No global personality score, memory text,
// NPC facts, gifts, observations, or future plans are inputs.
import { roll } from './events.js'
import { ITEMS } from './identity.js'
import { indoors as indoor } from './bread-frame.js'

const supper = ITEMS.find((q) => q.id === 'supper')
const way = (x) => (x === 'save' ? 1 : x === 'warm' ? -1 : 0)
const valid = (n) => Number.isSafeInteger(n) && n >= 0 && !Object.is(n, -0)
const actor = (ctx) => valid(ctx?.id) && ctx.id < 8 && valid(ctx.day) && valid(ctx.at)
const breakfast = (packet, ctx) =>
  actor(ctx) &&
  packet?.owner === ctx.id &&
  valid(packet.at) &&
  valid(packet.day) &&
  packet.day + 1 === ctx.day &&
  packet.at < ctx.at
const neutral = Object.freeze({ known: null, taste: 0 })

// Run once on a validated departure. A preference is not a meal or a parcel.
export function tableOrigin(draft) {
  const known = Object.hasOwn(draft, 'bread') && way(draft.bread) ? draft.bread : null
  const answer = draft.answers && Object.hasOwn(draft.answers, 'supper') ? draft.answers.supper : undefined
  const taste = Number.isInteger(answer) ? (supper.choices[answer]?.value ?? 0) : 0
  return { known, taste }
}

// Internal only. profile = tableOrigin(draft). History belongs to this
// person and contains up to two flags plus the latest real breakfast.
// Caller knows dinner is on screen, and is the only party advancing state.
function dinnerChance(profile, history, ctx) {
  const old = way(profile.known)
  const first = history?.owner === ctx.id ? history : null
  const knewSave = old === 1 || first?.saved === true
  const knewWarm = old === -1 || first?.warmed === true
  // Unknown and tried-both are both neutral, for different reasons.
  const unknown = Number(knewWarm) - Number(knewSave)
  const taste = unknown * profile.taste * 10
  const usual = old * (knewWarm && knewSave ? 11 : 19)
  // Only the last real outcome counts. It can be used on one occasion.
  const last = first?.lesson
  const age = last ? ctx.day - last.day : Infinity
  const weight = age < 0 ? 0 : age <= 6 ? 14 : age <= 13 ? 7 : 0
  const lesson =
    weight * (last?.outcome === 'other' ? -1 : last?.outcome === 'toast' || last?.outcome === 'milk' ? 1 : 0)
  const rain = ctx.weather === '小雨' ? -8 : 0
  const clock = ctx.minute < 1080 ? -4 : ctx.minute >= 1140 ? 6 : 0
  return Math.max(9, Math.min(91, 50 + usual + taste + lesson + rain + clock))
}

// Each channel is keyed by person and civil day, never by event number,
// menu visits, viewer inputs or evaluation order.
export function dinnerChoice(profile, history, ctx) {
  if (!actor(ctx) || !indoor(ctx.place)) return null
  return 100 * roll(ctx, ctx.id, 1841, ctx.day) < dinnerChance(profile ?? neutral, history, ctx)
    ? 'save'
    : 'warm'
}

// This function cannot make a parcel appear. The caller hands it only a
// real, unconsumed parcel and today's actual breakfast. No extra meal.
export function breakfastChoice(packet, ctx) {
  if (!breakfast(packet, ctx)) return null
  const day = ctx.day
  const inside = indoor(ctx.place)
  const rainy = ctx.weather === '小雨'
  // The familiar morning dish is available, independently of the package.
  const alternative = ctx.dish === 'fresh' ? 12 : 0
  const skip = 18 + (inside ? 0 : 9) + alternative
  if (100 * roll(ctx, ctx.id, 1842, day) < skip) return 'other'
  const toast = (ctx.place === '面包店' ? 65 : 48) + (rainy ? 19 : 0)
  if (inside && 100 * roll(ctx, ctx.id, 1843, day) < toast) return 'toast'
  return 'milk'
}

export function afterDinner(history, ctx, choice) {
  if (!actor(ctx) || !indoor(ctx.place) || !way(choice)) return history
  const first = history?.owner === ctx.id ? history : null
  // Deliberately drop the previous lesson, including when it had no effect.
  return {
    owner: ctx.id,
    saved: first?.saved === true || choice === 'save',
    warmed: first?.warmed === true || choice === 'warm',
  }
}

export function afterBreakfast(history, packet, ctx, outcome) {
  if (
    !breakfast(packet, ctx) ||
    history?.owner !== ctx.id ||
    history.saved !== true ||
    history.lesson ||
    !['toast', 'milk', 'other'].includes(outcome) ||
    (outcome === 'toast' && !indoor(ctx.place))
  )
    return history
  return { ...history, lesson: { day: ctx.day, outcome } }
}

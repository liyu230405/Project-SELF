import { DAY, record, clamp, roll } from './events.js'
import { habitScore, valueWeight } from './habits.js'
import { mailPause, readLetter, visitPause } from './letters.js'
import { contactWords } from './contact-words.js'
import { BENCH, since } from './editions.js'

const channels = ['mail', 'visit']
const settings = ['week', 'off', 'open']
const validTarget = (n) => Number.isInteger(n) && n >= 0 && n < 8 && !Object.is(n, -0)
const keys = ['type', 'target', 'channel', 'setting']

export function validContact(a) {
  return (
    a &&
    typeof a === 'object' &&
    !Array.isArray(a) &&
    [Object.prototype, null].includes(Object.getPrototypeOf(a)) &&
    keys.length === Reflect.ownKeys(a).length &&
    keys.every((k) => Object.hasOwn(a, k)) &&
    a.type === 'setContact' &&
    validTarget(a.target) &&
    channels.includes(a.channel) &&
    settings.includes(a.setting)
  )
}

// All of this is reconstructible from my address book, my own outgoing
// words, earlier cards and the clock. No other person's plans are consulted.
export function addressLimits(w, id) {
  if (!validTarget(id) || !w.me.known.includes(id)) return null
  const skipped = w.me.relationships[id].skippedVisits
  return {
    mail: mailPause(w, id),
    visit: visitPause(w, id),
    skipped: skipped?.times ?? 0,
    withdrawn: skipped?.withdrawn ?? 0,
    later: skipped && w.min < skipped.at + 7 * DAY ? skipped.at + 7 * DAY : null,
  }
}

function update(prior, setting, min) {
  if (setting === 'open') return null
  if (setting === 'off') return { intent: 'quiet', until: null }
  if (setting === 'week' && prior?.until !== null)
    return { intent: 'space', until: Math.max(prior?.until ?? 0, min + 7 * DAY) }
  return prior
}

// Compose the preview from the same interpretation as the real envelope.
// A decline takes precedence over a conflicting "resume" selection. A
// temporary request never shortens an indefinite one.
export function prepareLetter(w, id, text, intent) {
  const before = addressLimits(w, id)
  if (!before) return null
  const body = text.trim().slice(0, 500)
  const words = contactWords(body, intent, since(w, BENCH))
  const mail = update(before.mail, words.resume ? 'open' : words.mail, w.min)
  const visit = update(before.visit, words.resume ? 'open' : words.visit, w.min)
  const confirmWeek =
    words.mail === 'week' && words.visit === 'week' && mail?.intent === 'space' && visit?.intent === 'space'
  const old = readLetter(body, intent, null, w.min).topic
  let other = ['quiet', 'space', 'resume'].includes(old) ? '' : old
  // A title can contain a negative word. When the player explicitly
  // chooses a topic, only a local contradiction should cancel it.
  if (intent === 'memory' && (!other || other === 'memory')) {
    let text = body.replace(/\s/gu, '')
    const titles = (w.checkpoint.memories ?? []).map((m) => m.title.replace(/\s/gu, '')).filter(Boolean)
    for (const title of titles.sort((a, b) => b.length - a.length)) text = text.replaceAll(title, '那件事')
    const negative =
      /(?:不|没|别|勿|拒绝|不必|无需)(?:要|想|再|跟我|和我|去|愿|愿意|方便|打算|是要|是想){0,6}(?:聊|提|谈|说起|往事|过去|回忆|回想|记得|纪念)/u
    other = negative.test(text) ? '' : 'memory'
  }
  if (
    !other &&
    intent === 'thanks' &&
    !/(?:不|没|别|勿|拒绝|无需)(?:要|想|再|必|用|值得|打算|该|说){0,5}(?:感谢|谢谢|谢你|道谢)/u.test(body)
  )
    other = 'thanks'
  const topic = words.resume ? 'resume' : confirmWeek ? 'space' : words.visit && !words.mail ? 'visit' : other
  const silent = words.noReply || (!!mail && !confirmWeek)
  return {
    words,
    limits: { mail, visit },
    envelope: { topic, pause: mail && { ...mail }, silent },
  }
}

function storeLimits(w, id, limits) {
  const address = w.me.relationships[id]
  if ((limits.mail || limits.visit) && w.me.hello?.target === id) delete w.me.hello
  if (limits.mail?.until === limits.visit?.until) {
    address.pause = limits.mail
    delete address.limits
  } else {
    address.limits = limits
    delete address.pause
  }
}

export function applyLetter(w, id, plan, source) {
  const address = w.me.relationships[id]
  storeLimits(w, id, plan.limits)
  if (plan.words.mail) address.suppressThrough = source - 1
  if (plan.words.resume) delete address.skippedVisits
}

// This is an address preference, not a second letter. An envelope already
// waiting when mail was stopped never triggers a belated reply on resuming.
export function changeContact(w, action) {
  if (!validContact(action)) return { ok: false, message: '请核对这次收信安排。' }
  const { target: id, channel, setting } = action
  const old = addressLimits(w, id)
  if (!old) return { ok: false, message: '先记下对方的通信地址。' }
  const limits = { mail: old.mail, visit: old.visit }
  const next = update(old[channel], setting, w.min)
  const welcome = channel === 'visit' && setting === 'open'
  if (next?.until === old[channel]?.until && !(welcome && (old.skipped || old.withdrawn))) {
    return {
      ok: false,
      message:
        setting === 'week' && old[channel]?.until === null ? '已经暂停到你恢复为止。' : '收信安排没有变化。',
    }
  }
  const address = w.me.relationships[id]
  const other = w.people[id]
  const name = channel === 'mail' ? '来信和短笺' : '邀约'
  const line =
    other.name +
    '的' +
    name +
    '，' +
    (setting === 'open' ? '可以再收了。' : setting === 'week' ? '先停收七天。' : '先停收，等我愿意时再恢复。')
  const entry = record(w, -1, 'address', '整理通信地址', line)
  limits[channel] = next
  storeLimits(w, id, limits)
  if (channel === 'mail' && next) address.suppressThrough = entry.id
  if (welcome) delete address.skippedVisits
  return { ok: true, message: line, outcome: 'done' }
}

// Each proposal spends one of the writer's two attempts. Withdrawing it
// must neither erase the attempt nor turn it into a refusal by the reader.
export function closeProposal(w, id, reason) {
  const address = w.me.relationships[id]
  const prior = address.skippedVisits
  const recalled = reason === 'withdrawn'
  const withdrawn = Math.min(2, (prior?.withdrawn ?? 0) + Number(recalled))
  address.skippedVisits = {
    times: Math.min(2, (prior?.times ?? 0) + Number(!recalled)),
    at: w.min,
    declined: reason === 'declined',
    ...(withdrawn ? { withdrawn } : {}),
  }
}

export function willingToReceive(w, p) {
  if (visitPause(w, p.id)) return false
  const skipped = w.me.relationships[p.id].skippedVisits
  if (!skipped) return true
  // A different project must actually have begun after the last attempt.
  if (
    skipped.times + (skipped.withdrawn ?? 0) >= 2 ||
    w.min < skipped.at + 7 * DAY ||
    p.project.startedAt <= skipped.at
  )
    return false
  const t = p.traits
  const again =
    0.3 + 0.004 * t.social + 0.2 * valueWeight(p, '亲密') - 0.002 * t.autonomy - (skipped.declined ? 0.12 : 0)
  return roll(w, p.id, 997, skipped.at) < clamp(again, 0.05, 0.95)
}

// One decision per encounter. Don't roll every hour until every single
// acquaintance has sent a courtesy note and a bulletin announcement.
export function wantsToWrite(w, p, kind, exchange) {
  if (exchange < 0) return false
  const t = p.traits
  const milestone = kind === 'news'
  const chance = milestone
    ? 0.15 +
      0.006 * habitScore(p, 'milestone') +
      0.18 * valueWeight(p, '创造') +
      0.12 * valueWeight(p, '助人')
    : 0.2 + 0.004 * t.social + 0.003 * t.empathy - 0.002 * t.autonomy + 0.16 * valueWeight(p, '亲密')
  return roll(w, p.id, milestone ? 995 : 996, exchange) < clamp(chance, 0.03, 0.95)
}

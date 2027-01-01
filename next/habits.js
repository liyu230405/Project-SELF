import { preferences, ITEMS } from './identity.js'

// The id is an existing question, never a keyword in an interview or a letter.
// Keep the low/high labels in semantic order, even for reverse-keyed questions.
const questions = new Map(ITEMS.map(q => [q.id, q]))

function context(id, name, low, high) {
  const { axis } = questions.get(id)
  return Object.freeze({ id, axis, name, low, high })
}

export const HABITS = Object.freeze([
  context('unwind', '忙完之后', '自己安静一会儿', '找熟人小聚'),
  context('reading', '读完一本书', '独自重读几页', '和人聊聊读到的内容'),
  context('show', '看展时', '自己慢慢逛', '约个伴一起逛'),
  context('milestone', '有了好消息', '先独自回味', '马上找人分享'),
  context('station', '画明信片时', '画眼前的实景', '画想象中的场景'),
  context('setback', '朋友遇到挫折', '先问哪里卡住了', '先问对方心里好不好受'),
  context('poster', '和人一起创作', '一起商量定稿', '各自负责一部分'),
  context('booking', '约下次见面', '等临近了再联系', '提前定下时间'),
  context('receiver', '几次尝试都没进展', '先换一件事做', '再沿原来的思路试试'),
])

const contexts = new Map(HABITS.map(h => [h.id, h]))
// A conditional exception is never an extra answer to the social questions.
// An absent exception shares the usual after-work decision and its history.
const tired = Object.freeze({
  id: 'tiredSeat', name: '忙完有点累时', low: '回窗边坐坐', high: '到长桌边找人聊聊',
})
contexts.set(tired.id, tired)
export const seatQuestion = id => id === 'unwind' || id === 'reading'
// The scene and its five-way edit must name the same action. An old
// departure still quotes the original answer about a gathering of friends.
export function dailyQuestion(q) {
  if (!seatQuestion(q.id)) return q
  const reading = q.id === 'reading'
  const low = reading ? '独自重读几页' : '回家坐在窗边'
  const high = reading ? '去图书馆找人聊聊这本书' : '去面包店找人聊聊'
  const choices = q.choices.map(({ value }) => ({
    value, label: value === 0 ? '两边都行' :
      (Math.abs(value) < 1 ? '略偏向' : '') + (value > 0 ? high : low),
  }))
  const prompt = reading
    ? '刚读完一本舍不得放下的书。接下来，你更想做什么？'
    : '手里的活告一段落。平常，你更想去哪儿歇会儿？'
  return { ...q, prompt, choices }
}
export function commonAnswers(answers) {
  return Object.fromEntries(Object.entries(answers ?? {}).filter(([id]) => !seatQuestion(id)))
}
const bounded = n => Math.max(0, Math.min(100, n))
const valid = n => Number.isFinite(n) && n >= 0 && n <= 100
const own = (object, key) => object && Object.hasOwn(object, key) ? object[key] : undefined
const round = n => 50 + Math.sign(n - 50) * Math.round(Math.abs(n - 50))

// Use portrait(draft) as the second argument so only its already-validated
// memory shifts are applied. Never inspect private prose or held-out answers.
export function deriveHabits(draft, report = preferences(draft.answers, draft.overrides)) {
  const answers = Object.create(null)
  for (const q of ITEMS) {
    const index = own(draft.answers, q.id)
    if (Number.isInteger(index) && index >= 0 && index < q.choices.length) answers[q.id] = index
  }
  const habits = {}
  const common = report.separateSeats ? commonAnswers(answers) : answers
  for (const { id, axis } of HABITS) {
    const q = questions.get(id)
    const value = q.choices[answers[id]]?.value ?? null
    const override = own(draft.overrides, axis)
    const corrected = valid(override)
    const shift = own(report.shifts, axis) ?? 0
    const memory = !corrected && Number.isFinite(shift) ? Math.max(-25, Math.min(25, shift)) : 0
    // Count the focal answer once. Re-estimate its background without that
    // question, even when the player chose the middle option.
    const otherAnswers = { ...common }
    delete otherAnswers[id]
    const background = preferences(otherAnswers).axes.find(a => a.id === axis)
    const prior = corrected ? override : bounded(background.score + memory)
    // Three parts concrete choice to one part general tendency. An unanswered
    // question gets no vote. An explicit midpoint softens a strong prior.
    const base = value === null ? prior : round((3 * (50 + 50 * value) + prior) / 4)
    habits[id] = { base, value, prior, corrected, memory, related: background.answered }
    if (report.separateSeats && seatQuestion(id)) habits[id].seat = true
  }
  if (report.separateSeats && Object.hasOwn(draft, 'tiredSeat')) {
    const value = draft.tiredSeat === 'window' ? -1 : draft.tiredSeat === 'table' ? 1 : 0
    // Same weight as the ordinary concrete choice, without borrowing from
    // any unrelated situation or amplifying a broad trait a second time.
    habits.tiredSeat = { value, base: round(50 + 37.5 * value) }
  }
  return habits
}

// Recent firsthand results count 8, 6, 4 and 2 points. No updating the
// checkpoint, no permanent global trait shift and no repeated counting.
const weights = [8, 6, 4, 2]
const outcomes = new Set(['helped', 'cost', 'declined'])

function recent(p, id) {
  if (!Array.isArray(p?.lessons)) return []
  return p.lessons.filter(l => l.owner === p.id && l.id === id).slice(0, weights.length)
}

function initial(p, { id, axis }) {
  const base = p?.habits?.[id]?.base
  if (valid(base)) return base
  return valid(p?.traits?.[axis]) ? p.traits[axis] : 50
}

function adjusted(base, history) {
  let score = base
  for (const [i, l] of history.entries()) {
    score += weights[i] * l.direction * (l.outcome === 'helped' ? 1 : -1)
  }
  return bounded(score)
}

export function habitScore(p, id) {
  const h = contexts.get(id)
  return h ? adjusted(initial(p, h), recent(p, id)) : 50
}

// A book left on my windowsill does not decide if I go to an open day.
// An actual encounter with a reader may change what I try the next time.
export function publicCompany(p, topic) {
  const usual = valid(p?.traits?.social) ? p.traits.social : 50
  return seatQuestion(topic) ? adjusted(usual, recent(p, topic)) : usual
}

function firsthand(p, event, outcome) {
  if (!Number.isInteger(p?.id) || p.id < 0 || !Number.isSafeInteger(event?.id) || event.id <= 0) return false
  if (!Number.isSafeInteger(event.at) || event.at < 0 || !Number.isInteger(event.actor)) return false
  const people = event.participants
  if (!Array.isArray(people) || !people.includes(p.id) || !people.includes(event.actor)) return false
  // A remote sender's shot does not put its addressee at the scene. For a
  // letter, learn from the recipient's own reading or response event.
  const present = event.shot?.people ?? people
  if (!Array.isArray(present) || !present.includes(p.id)) return false
  if (p.location && event.island && p.location !== event.island) return false
  if (p.place && event.place && p.place !== event.place) return false
  if (outcome === 'declined' && !people.some(other => other !== p.id && present.includes(other))) return false
  return true
}

// Called only by the simulation after the result is known. A positive
// direction is the high option, a negative one the low option. A missed
// encounter, silence or a mere attempt has no known result and changes nothing.
export function learnHabit(p, id, event, direction, outcome) {
  const h = contexts.get(id)
  if (id === tired.id && !p?.habits?.tiredSeat) return null
  if (!h || (direction !== 1 && direction !== -1) || !outcomes.has(outcome)) return null
  if (!firsthand(p, event, outcome)) return null
  const history = recent(p, id)
  if (history.length && (history[0].eventId >= event.id || history[0].at > event.at)) return null
  const base = initial(p, h)
  const before = adjusted(base, history)
  const entry = { id, owner: p.id, eventId: event.id, at: event.at, direction, outcome }
  const after = adjusted(base, [entry, ...history.slice(0, weights.length - 1)])
  const lesson = { ...entry, before, after, delta: after - before }
  // Evict only the oldest result of this one habit. Learning after reading
  // must never erase how the same person approaches an unfinished project.
  const expired = history[weights.length - 1]
  p.lessons = [lesson, ...(p.lessons ?? []).filter(l => l !== expired)]
  return { ...lesson }
}

// A read model for the personal journal. It carries no names, private
// writing, unseen reasons, other people's beliefs or references into state.
export function habitSummary(p, id) {
  const h = contexts.get(id)
  if (!h) return null
  const saved = p?.habits?.[id]
  const answered = Number.isFinite(saved?.value)
  const corrected = saved?.corrected === true
  const history = recent(p, id).map(l => ({ ...l }))
  const base = initial(p, h)
  const score = adjusted(base, history)
  const uncertain = Math.abs(score - 50) < 8 || (!answered && history.length < 2)
  const notes = []
  const origin = answered ? '具体回答' : corrected ? '手动校准' : saved?.memory ? '经历影响' :
    saved?.related ? '同类回答' : !saved && base !== 50 ? '整体偏好' : '暂无依据'
  if (answered && id === tired.id) {
    notes.push('忙完有点累时，' + (saved.value === 0 ? '我在哪儿歇都行' : '我常' + (saved.value < 0 ? h.low : h.high)) + '。')
  } else if (answered) {
    const original = questions.get(id)
    const q = saved.seat ? dailyQuestion(original) : original
    const label = q.choices.find(c => c.value === saved.value)?.label
    notes.push('出发前在「' + q.context + '」选了「' + label + '」。')
    if ((p?.traits?.[h.axis] - 50) * (base - 50) < 0) notes.push('这一次的选择和整体倾向不同。')
  } else {
    notes.push(origin === '暂无依据' ? '没有回答这一题，起点留在中间。' : '这一题留空，暂时参考整体偏好。')
  }
  if (corrected) notes.push('整体偏好按手动校准计算，具体回答仍然保留。')
  if (saved?.memory) notes.push('整体偏好已经计入你指定的经历影响。')
  const latest = history[0]
  const source = !latest ? origin : origin === '暂无依据' ? '亲历' : origin + '和亲历'
  if (latest) {
    const tried = latest.direction < 0 ? h.low : h.high
    const result = latest.outcome === 'helped' ? '这次有帮助' :
      latest.outcome === 'declined' ? '对方当面婉拒了' : '这次不太顺利'
    notes.push('最近一次试着' + tried + '，' + result + '。')
  }
  const text = h.name + '，' + (uncertain
    ? (!answered && !latest ? '还没有具体的选择记录。' : '两种做法都可能。')
    : '更想' + (score < 50 ? h.low : h.high) + '。')
  return { ...h, base, score, answered, corrected, uncertain, source, notes, text, history }
}

// A later selection is still meaningful. Missing values contribute nothing.
const ranks = [1, 0.85, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2]
export function valueWeight(p, value) {
  const list = Array.isArray(p) ? p : p?.values
  if (!Array.isArray(list) || typeof value !== 'string' || !value) return 0
  return ranks[list.indexOf(value)] ?? 0
}

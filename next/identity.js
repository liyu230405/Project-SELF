import { AXES, ITEMS, PROBES } from './identity-bank.js'

export { AXES, ITEMS, PROBES, ASSESSMENT_NOTE } from './identity-bank.js'

const questions = new Map(AXES.map(({ id }) => [id, ITEMS.filter(item => item.axis === id)]))
const letters = { social: 'IE', abstraction: 'SN', empathy: 'TF', order: 'PJ' }

// 只接受本次明确给出的数字。不读访谈文字，不对空字符串、布尔值、继承的字段做数字转换。
function ownNumber(record, id) {
  if (!record || typeof record !== 'object' || !Object.hasOwn(record, id)) return
  const value = record[id]
  if (Number.isFinite(value)) return value
}

function validScore(record, id) {
  const score = ownNumber(record, id)
  if (score >= 0 && score <= 100) return score
}

function readVotes(answers, items) {
  const votes = []
  for (const item of items) {
    const index = ownNumber(answers, item.id)
    if (!Number.isInteger(index) || index < 0 || index >= item.choices.length) continue
    const { value, label } = item.choices[index]
    votes.push({ id: item.id, context: item.context, label, value })
  }
  return votes
}

function summarize(votes, direction) {
  const side = votes.filter(v => v.value * direction > 0)
  const weight = side.reduce((sum, v) => sum + Math.abs(v.value), 0)
  const strong = side.find(v => Math.abs(v.value) === 1)
  // 回看原题时，仅用这几题也能复现分歧，即使是两次较弱的偏好累积到阈值。
  const examples = strong ? [strong] : side.slice(0, 2)
  return { weight, examples }
}

function assessAxis(axis, answers, overrides, conflicts, omit) {
  const all = questions.get(axis.id)
  const items = omit ? all.filter(item=>!omit(item.id)) : all
  const votes = readVotes(answers, items)
  const low = summarize(votes, -1)
  const high = summarize(votes, 1)
  const n = votes.length
  // 以两份中性证据为起点，避免第一题就把人物推到极端。没答的题不进入分母。
  const distance = 50 * (high.weight - low.weight) / (n + 2)
  // 在中点两侧对称取整，反向回答在半分处也应互为镜像。
  const rawScore = 50 + Math.sign(distance) * Math.round(Math.abs(distance))
  const correction = validScore(overrides, axis.id)
  const corrected = correction !== undefined
  const score = correction ?? rawScore
  const coverage = Math.round(100 * n / items.length)
  // 相反方向每配成一对，算一份情境差异。这里只描述题库的证据量，不是预测准确率。
  const opposed = Math.min(low.weight, high.weight)
  const confidence = Math.round(100 * (n - opposed) / items.length)
  const notes = []
  if (corrected) {
    notes.push(score === rawScore ? '你手动确认了这一项的分数 ' + score + '。'
      : '你把这一项从 ' + rawScore + ' 校准为 ' + score + '，原回答仍保留。')
  }
  if (!n) {
    notes.push(corrected ? '还没有答题证据，当前只采用你的校准。' : '还没有回答这类问题，暂放在中间。')
  } else if (!low.weight && !high.weight) {
    notes.push('已答的题都选了「两者差不多」。')
  } else if (opposed > 0) {
    const message = '在「' + low.examples[0].context + '」偏' + axis.low +
      '，在「' + high.examples[0].context + '」偏' + axis.high + '。'
    notes.push(message)
    // 两边至少各有一次明确选择或两次轻微倾向，再邀请回看。保留两个方向，不判错。
    if (opposed >= 1) {
      const ids = [...low.examples, ...high.examples].map(v => v.id)
      conflicts.push({ message, ids })
    }
  } else {
    const example = low.examples[0] || high.examples[0]
    notes.push('在「' + example.context + '」中，你选了「' + example.label + '」。')
  }
  return {
    ...axis, score, rawScore, corrected, confidence, coverage, notes,
    answered: n, total: items.length, evidence: votes.map(v => v.id),
  }
}

function letter(axis) {
  // 单个情境不够推出四维偏好。保留近中点和未回答的 X，校准可单独给出方向。
  if ((!axis.corrected && axis.answered < 2) || Math.abs(axis.score - 50) < 8) return 'X'
  return letters[axis.id][axis.score < 50 ? 0 : 1]
}

export function preferences(answers = {}, overrides = {}, omit) {
  const conflicts = []
  const axes = AXES.map(axis => assessAxis(axis, answers, overrides, conflicts, omit))
  const traits = Object.fromEntries(axes.map(({ id, score }) => [id, score]))
  return {
    traits, axes,
    answered: axes.reduce((sum, axis) => sum + axis.answered, 0),
    total: ITEMS.length, conflicts,
  }
}

// Only a historical departure needs the four-letter field. Keeping this
// adapter separate lets a current voyage live without a type assignment.
export function assess(answers = {}, overrides = {}) {
  const report = preferences(answers, overrides)
  return { ...report, type: report.axes.filter(axis => Object.hasOwn(letters, axis.id)).map(letter).join('') }
}

// 每个留出场景交叉考察两个维度。正号支持第一项，负号支持第二项。
// 独立于建档题和玩家的留出选择。没有在线学习，也不会把上次盲测的结果带到下次。
const firstChoice = {
  'blind-lantern': { social: 1, novelty: 1 },
  'blind-museum': { abstraction: -1, order: 1 },
  'blind-stage': { empathy: 1, persistence: -1 },
  'blind-fair': { social: 1, autonomy: -1 },
  'blind-birds': { risk: -1, order: 1 },
  'blind-wall': { persistence: 1, novelty: -1 },
  'blind-box': { risk: -1, abstraction: -1 },
  'blind-end': { empathy: 1, autonomy: -1 },
}

// A two-way guess used to be presented as certain even if one contributing
// preference came entirely from an unanswered default. The journal can show
// the player's reply on its own until both have a basis. Never feed these
// replies back into the shared history.
export function probeBasis(id) {
  return Object.hasOwn(firstChoice, id) ? Object.keys(firstChoice[id]) : []
}

export function predict(traits, probe) {
  const id = typeof probe === 'string' ? probe : probe?.id
  const position = PROBES.findIndex(item => item.id === id)
  if (position < 0) throw new RangeError('请选择题库中的留出情境。')
  const factors = Object.entries(firstChoice[id]).map(([key, sign]) => {
    const axis = AXES.find(a => a.id === key)
    const score = validScore(traits, key) ?? 50
    return { label: score < 50 ? axis.low : axis.high, pull: (score - 50) * sign }
  })
  const margin = factors.reduce((sum, f) => sum + f.pull, 0) / factors.length
  // 界面需要一个候选。平手时在题库内交替展示，明确标为猜测，避免默认为第一项。
  const index = margin === 0 ? position % 2 : Number(margin < 0)
  const uncertain = Math.abs(margin) < 8
  const active = factors.filter(f => f.pull !== 0)
  let reason
  if (margin === 0) {
    reason = active.length
      ? '「' + active[0].label + '」与「' + active[1].label + '」分别支持两种做法，刚好抵消。这次只是猜测。'
      : '相关偏好都在中间，两种做法都有可能。这次只是猜测。'
  } else {
    const support = active.filter(f => f.pull * margin > 0).map(f => '「' + f.label + '」')
    const counter = active.find(f => f.pull * margin < 0)
    reason = support.join('和') + '让这个选项更合意' +
      (counter ? '，但「' + counter.label + '」也支持另一种做法。' : '。')
    if (uncertain) reason += '差别很小，这次只是猜测。'
  }
  return { index, reason, uncertain }
}

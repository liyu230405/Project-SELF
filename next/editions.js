// Ordered by behaviour, not by save format. A previous edition can be
// continued only while the simulator still implements all of its decisions.
export const ENCOUNTERS = 'isles-encounters-6'
export const SILL = 'isles-sill-7'
export const FAIR = 'isles-fair-8'
export const BREAK = 'isles-rest-9'
export const DISTANCE = 'isles-distance-10'
export const MEETING = 'isles-meetings-11'
export const NOTES = 'isles-notebooks-12'
export const TALK = 'isles-conversation-13'
export const GLIMPSE = 'isles-glimpse-14'
export const BREAD = 'isles-bread-15'
export const OFFERS = 'isles-offers-16'
export const CHEST = 'isles-chest-17'
export const KEPT = 'isles-kept-18'
export const FOLDS = 'isles-folds-19'
export const BENCH = 'isles-bench-20'
export const CROSSING = 'isles-crossing-21'
export const NOD = 'isles-nod-22'
export const SEATS = 'isles-seats-23'
const editions = [
  ENCOUNTERS,
  SILL,
  FAIR,
  BREAK,
  DISTANCE,
  MEETING,
  NOTES,
  TALK,
  GLIMPSE,
  BREAD,
  OFFERS,
  CHEST,
  KEPT,
  FOLDS,
  BENCH,
  CROSSING,
  NOD,
  SEATS,
]
export const currentEdition = editions.at(-1)
export const supportsEdition = (name) => editions.includes(name)
export const hasRule = (edition, feature) =>
  supportsEdition(feature) && editions.indexOf(edition) >= editions.indexOf(feature)

// The ordinary world stays free of migration metadata. This enumerable
// property only exists during the replay of an earlier stretch of time.
export function useEdition(w, name) {
  if (!supportsEdition(name)) throw Error('这版生活规则暂时无法接续。')
  if (name === currentEdition) delete w.replayEdition
  else w.replayEdition = name
}

export function since(w, name) {
  if (!w.replayEdition) return true
  return editions.indexOf(w.replayEdition) >= editions.indexOf(name)
}

// A boundary is after exactly "count" interventions and every scheduled
// decision through "min". Several actions, even two upgrades, can occur in
// one minute. Time alone cannot tell which rules to use for the next action.
export function checkChapters(record) {
  const { rules, chapters, log, min } = record
  const final = editions.indexOf(rules)
  if (final < 0) throw Error('未知的生活规则。')
  if (!Object.hasOwn(record, 'chapters')) return
  const reject = () => {
    throw Error('接续时间或行动顺序不完整。原档未变。')
  }
  if (!Array.isArray(chapters) || !chapters.length || chapters.length > final) reject()
  let prior = -1,
    lastMinute = 0,
    lastCount = 0
  for (const part of chapters) {
    if (
      !part ||
      typeof part !== 'object' ||
      Array.isArray(part) ||
      Object.keys(part).length !== 3 ||
      !['rules', 'min', 'count'].every((k) => Object.hasOwn(part, k))
    )
      reject()
    const index = editions.indexOf(part.rules)
    if (
      index <= prior ||
      index >= final ||
      !Number.isSafeInteger(part.min) ||
      part.min < lastMinute ||
      part.min > min ||
      !Number.isSafeInteger(part.count) ||
      part.count < lastCount ||
      part.count > log.length ||
      (part.count && log[part.count - 1]?.min > part.min) ||
      (part.count < log.length && log[part.count]?.min < part.min)
    )
      reject()
    lastMinute = part.min
    lastCount = part.count
    prior = index
  }
}

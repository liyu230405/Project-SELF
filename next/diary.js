// The same two windows determine which notes someone can read and which
// they can put aside. Always filter a correspondent's history *before*
// taking the last 24, never from the already shortened diary.
export const DIARY_LENGTH = 65
export const diaryWindow = (events) => events.slice(0, DIARY_LENGTH)

const kinds = new Set(['message', 'meeting', 'discovery', 'social', 'item', 'conversation'])
export const relatedEntries = (events, id) =>
  events.filter((x) => x.participants.includes(id) && kinds.has(x.kind))
export const contactWindow = (events, id) => relatedEntries(events, id).slice(0, 24)

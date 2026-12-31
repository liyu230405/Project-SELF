import { e } from './ui.js'

// These are statements by the sender. A lack of an earlier message on
// this page is never taken to mean a new letter, or that it went unread.
export function letterHeading(event) {
  if (event.kind !== 'message' || event.target !== -1 || event.actor < 0 || event.withdrawn) return ''
  return event.letterKind === 'new' ? '主动来信' : event.letterKind === 'reply' ? '回信' : ''
}

// Consult only what is already on this page of my journal or in the
// current correspondence window. Don't fish for a missing letter in old
// archives, another person's view, a private fold or a pending envelope.
export function pairedLetters(lines) {
  const posted = new Map()
  for (const sent of lines) {
    if (
      sent.kind === 'message' &&
      sent.actor === -1 &&
      sent.target >= 0 &&
      !sent.withdrawn &&
      sent.participants.includes(sent.target) &&
      sent.participants.includes(-1)
    )
      posted.set(sent.id, sent)
  }
  const pairs = new Map()
  for (const answer of lines) {
    if (answer.letterKind !== 'reply' || !letterHeading(answer)) continue
    const letter = posted.get(answer.cause)
    if (
      !letter ||
      letter.target !== answer.actor ||
      letter.id >= answer.id ||
      letter.at > answer.at ||
      !answer.participants.includes(-1) ||
      !answer.participants.includes(answer.actor)
    )
      continue
    pairs.set(answer.id, { at: letter.at, text: letter.detail })
  }
  return pairs
}

// The little stamp is decorative. It never encodes a read receipt or the
// whereabouts of the person who answered.
const stampArt = `<svg width="35" height="30" viewBox="0 0 35 30" aria-hidden="true" fill="none">
  <path fill="#fffced" d="M1 2h22v26H1z"/>
  <path stroke="#b19d7b" stroke-dasharray="2 1.5" d="M1 2h22v26H1z"/>
  <path fill="#78ada9" d="M4 5h16v20H4z"/>
  <circle cx="8" cy="10" r="2.2" fill="#ffda94"/>
  <path fill="#fff8dc" d="m7 18 6-10v10zm7 0v-6l4 6z"/>
  <path fill="#b14f36" d="M6 19h12l-2 3H8z"/>
  <path stroke="#704932" stroke-opacity=".65" d="M16 14q5-3 9-1t9-1m-18 5q5-3 9-1t9-1m-18 5q5-3 9-1t9-1"/>
</svg>`

export function previousLetter(sent, stamp) {
  if (!sent) return ''
  return `<details class="letter-pair">
    <summary>${stampArt}<span>我写的那封<small>${e(stamp(sent.at))}</small></span></summary>
    <p>${e(sent.text)}</p>
  </details>`
}

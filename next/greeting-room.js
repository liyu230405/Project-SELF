import { e, ic, avatar } from './ui.js'
import { coatName } from './coats.js'

// The very same coat I can already see on the beach. An address or the
// name in a film is not needed to tell two people apart.
export function besideMe(id, label, activity, look) {
  return `<button type="button" class="list-row near-self" data-a="person" data-v="${e(id)}">
    <span class="portrait near-face" aria-hidden="true">${avatar(look)}</span>
    <span><b>${e(label)}</b> <span class="coat-name">${e(coatName(id))}外套</span>
    <small>${e(activity)}</small></span>
    ${ic('next', 16)}
  </button>`
}

// Only opened for a successful face-to-face action. A reply by letter
// cannot pose a person in front of me. Silence never opens a talk prompt.
export function inPerson(look, result) {
  const expression = result.outcome === 'nod' ? 'nod' : result.outcome === 'declined' ? 'quiet' : 'smile'
  return `<div class="spoken-greeting" data-gesture="${expression}">
    <div class="portrait greeting-face" aria-hidden="true">${avatar(look, expression)}</div>
    <p>${e(result.message)}</p>
  </div>`
}

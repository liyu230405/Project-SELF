import { ALIASES, ISLANDS, nameIssue } from './origin.js'
import { e } from './ui.js'

// Random opportunities leave naming alone. In that mode do not reveal
// an unseen name or opportunity just to remind me about my own edits.
export function myChanges(d) {
  if (d.custom) return ''
  const lines = []
  for (let i = 0; i < d.count; i++) {
    const b = d.branches[i],
      edits = []
    if (b.name.trim() !== ALIASES[i]) edits.push('称呼「' + b.name.trim() + '」')
    if (b.island.trim() !== ISLANDS[i + 1]) edits.push('岛名「' + b.island.trim() + '」')
    if (edits.length) lines.push('<li>第 ' + (i + 1) + ' 位　' + e(edits.join('，')) + '</li>')
  }
  return lines.length
    ? `<details class="trip-edits"><summary>我改过的称呼与岛名　·　${lines.length} 位</summary><ul>${lines.join('')}</ul></details>`
    : ''
}

export function clearNameIssue(root) {
  root.querySelectorAll('.name-fault').forEach((el) => el.remove())
  for (const el of root.querySelectorAll('[data-trip-fault]')) {
    el.removeAttribute('aria-invalid')
    el.removeAttribute('aria-describedby')
    el.removeAttribute('data-trip-fault')
  }
}
export function flagNameIssue(d, root) {
  clearNameIssue(root)
  const issue = nameIssue(d)
  if (!issue) return false
  let first = null
  for (const path of issue.paths) {
    const el = root.querySelector('[data-field="' + path + '"]')
    if (!el) continue
    if (!first) {
      first = el
      const line = document.createElement('small')
      line.id = 'trip-issue'
      line.setAttribute('role', 'alert')
      line.className = 'name-fault'
      line.textContent = issue.line
      el.closest('.field')?.append(line)
    }
    el.dataset.tripFault = ''
    el.setAttribute('aria-invalid', 'true')
    el.setAttribute('aria-describedby', 'trip-issue')
  }
  first?.focus()
  first?.closest('.field')?.scrollIntoView({ block: 'nearest' })
  return !!first
}

import { OPPORTUNITIES } from './life.js'
import { e, ic, btn, dialog } from './ui.js'
import { ALIASES, ISLANDS } from './origin.js'

// Tiny pictures for a possibility on an island. None of these are an
// inventory object, a profession or an order given to a person.
const deck = [
  '<path d="M8 36q18 3 46-6l-8 13-24 4Z" fill="#bf683c"/><path d="m28 10 1 25m0-23 14 17-13 3Z" fill="#fff4cd"/><path d="m16 44 3-3m16 5 3-5m-29 9q5-3 11 0t11 0t11 0t11 0" stroke="#257882"/>',
  '<path d="M7 38 30 26l27 9-23 13Z" fill="#be7445"/><path d="m8 38v6l26 11 22-14v-6M34 48v7m5-25L17 42m30-10L27 45" fill="none"/><path d="M29 35V20M29 28Q16 31 13 16q14-1 16 12ZM29 21q11-1 14-13-13 0-14 13Z" fill="#73a55c"/>',
  '<path d="M9 43V27a23 20 0 0 1 46 0v16ZM6 43h52v7H6Z" fill="#c7643b"/><path d="M17 43V32q0-13 15-13t15 13v11Z" fill="#59413e"/><path d="M23 41q-2-6 4-12l2 4 6-10q9 11 6 18Z" fill="#ffbe50"/><path d="M14 16l6 4m29-4-5 4m-13-8v4M26 54h13" fill="none"/>',
  '<path d="M12 16h18v27H12Z" fill="#e8aa49"/><ellipse cx="21" cy="16" rx="9" ry="4" fill="#fdf3d5"/><path d="M13 24h11v13H13ZM29 23q6-3 12 0t11-2v23q-6 5-12 2t-11 0Z" fill="#4c565c"/><path d="M34 30h11v9H34Z" fill="#8ecabc"/><path d="M32 26h17M32 42h16" stroke-dasharray="2 3" stroke="#ffefb8"/>',
  '<path d="m8 20 25-9 20 10 3 21-20 10-28-9Z" fill="#bf6849"/><path d="M11 16q13-4 22 5 7-9 19-6v25q-11 0-19 6-10-8-22-7ZM33 21v25" fill="#fff7db"/><path d="m22 37 13-16 4 3-12 16-6 3Z" fill="#efac41"/>',
  '<path d="m19 22 23-14m-6 53H21"/><rect x="8" y="20" width="47" height="30" rx="5" fill="#d87a42"/><rect x="14" y="26" width="21" height="18" rx="4" fill="#ffdb91"/><path d="M18 30h13m-13 5h13m-13 5h13"/><circle cx="44" cy="34" r="5" fill="#faf3d9"/><path d="M47 10q4 1 4 5m-1-9q7 1 7 8" stroke="#2b7b83"/>',
  '<path d="M8 18h11l4-6h31v35H8Z" fill="#4d8d88"/><rect x="14" y="22" width="34" height="18" fill="#fff3d6"/><path d="m15 31 6-3 5 7 6-9 5 10 9-6M9 51q5-3 11 0t11 0t11 0t11 0" stroke="#207778"/>',
  '<path d="m9 15 14 6 17-6 15 6v31l-15-5-17 5-14-5Zm14 6v30m17-36v31" fill="#ffe7b6"/><path d="m14 37 q10-20 15-7t18-2" fill="none" stroke-dasharray="2 4" stroke="#b4492a"/><circle cx="46" cy="28" r="3.5" fill="#ce683e"/><path d="M15 5q-3 7 4 10-12 1-4-10" fill="#ffbe50"/>',
]
function stamp(index) {
  return `<svg class="ticket-stamp" viewBox="0 0 64 64" width="64" height="64" stroke="#574039" fill="none" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="#f4ebcd" stroke="none"/>${deck[index]}</svg>`
}
function repeat(list, opportunity, i) {
  const n = list.filter((b, j) => i !== j && b.opportunity === opportunity).length
  if (!n) return ''
  const first = list.find((b, j) => i !== j && b.opportunity === opportunity)
  return n === 1 ? '和' + (first.island.trim() || '另一座岛') + '一样' : '另有 ' + n + ' 座岛也有'
}
const routeName = (b) => (b.name.trim() || '称呼待填') + '　→　' + (b.island.trim() || '岛名待填')
function namesTitle(list) {
  const changed = list.some((b, i) => b.name.trim() !== ALIASES[i] || b.island.trim() !== ISLANDS[i + 1])
  return '称呼与落脚处' + (changed ? '　·　已改动' : '')
}

// A final change event may arrive between pointerdown and click. WebKit can
// drop the click if its text node is replaced while the input loses focus.
function setLabel(node, text) {
  if (node.textContent === text) return
  if (node.firstChild?.nodeType === Node.TEXT_NODE) node.firstChild.data = text
  else node.textContent = text
}

// Preserve IME selection and focus, and never put a typed name in markup.
export function updateNames(d, root) {
  const list = d.branches.slice(0, d.count)
  const title = root.querySelector('.trip-names summary')
  if (title) setLabel(title, namesTitle(list))
  for (const ticket of root.querySelectorAll('.trip-ticket')) {
    const i = Number(ticket.dataset.v)
    const b = list[i]
    if (!b) continue
    setLabel(ticket.querySelector('small'), routeName(b))
    setLabel(ticket.querySelector('em'), repeat(list, b.opportunity, i))
  }
}
export function sailings(d, field, unfold) {
  const list = d.branches.slice(0, d.count)
  const row = (b, i) => `<button type="button" data-a="tryTicket" data-v="${i}" class="trip-ticket">
      ${stamp(OPPORTUNITIES.indexOf(b.opportunity))}
      <span><small>${e(routeName(b))}</small>
      <b>${e(b.opportunity)}</b><em>${e(repeat(list, b.opportunity, i))}</em></span>${ic('pen', 17)}</button>`
  const tickets = d.custom
    ? `<div class="trip-tickets">${list.map(row).join('')}</div>`
    : `<p class="sail-unknown">${ic('boat', 26)}<span>另外 ${d.count} 座岛各有不同的机会，等他们到了再看看。</span></p>`
  return (
    tickets +
    `<details class="trip-names" ${unfold ? 'open' : ''}>
    <summary>${namesTitle(list)}</summary>
    <small>换了际遇，这里的名字也会保留。</small>
    ${list
      .map(
        (b, i) => `<div>
        ${field('第 ' + (i + 1) + ' 位 · 称呼', 'branches.' + i + '.name', b.name, 'maxlength="16"')}
        ${field('落脚处', 'branches.' + i + '.island', b.island, 'maxlength="12" aria-label="第 ' + (i + 1) + ' 位的落脚处"')}
      </div>`,
      )
      .join('')}</details>`
  )
}

export function editTicket(d, i, save) {
  if (!d.custom || !Number.isInteger(i) || i < 0 || i >= d.count) return
  const list = d.branches.slice(0, d.count),
    b = list[i]
  const old = OPPORTUNITIES.indexOf(b.opportunity)
  let picked = old
  dialog(
    (b.island.trim() || '这座岛') + '上的一个机会',
    `<div class="trip-set">${OPPORTUNITIES.map(
      (o, j) => `<button type="button" data-pick="${j}" aria-pressed="${j === picked}" class="trip-choice">
     ${stamp(j)}<span>${e(o)}<small>${e(repeat(list, o, i))}</small></span></button>`,
    ).join('')}</div>`,
    btn('close', '不改了', 'left', 'subtle') +
      '<button class="primary" type="button" data-carry disabled>选定际遇</button>',
    'trip-modal',
  )
  const body = document.querySelector('.trip-modal')
  const carry = body.querySelector('[data-carry]')
  const cells = body.querySelectorAll('[data-pick]')
  for (const cell of cells)
    cell.onclick = () => {
      picked = Number(cell.dataset.pick)
      for (const x of cells) x.setAttribute('aria-pressed', x === cell)
      carry.disabled = picked === old
    }
  carry.onclick = () => {
    if (picked === old || !d.custom || i >= d.count || b !== d.branches[i] || !OPPORTUNITIES[picked]) return
    b.opportunity = OPPORTUNITIES[picked]
    save()
  }
}

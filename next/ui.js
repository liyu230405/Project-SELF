const icons = {
  swap: 'M3 7h17m-4-4 4 4-4 4M21 17H4m4 4-4-4 4-4',
  bread: 'M4 18v-7a4 4 0 0 1 0-7q8-3 16 0a4 4 0 0 1 0 7v7q0 2-2 2H6q-2 0-2-2ZM8 13l3-4m2 5 3-4',
  sprout: 'M12 22v-5Q12 6 21 4Q22 13 12 14M12 18Q2 17 3 8Q11 8 12 18M6 22h12',
  left: 'M20 12H4m7-7-7 7 7 7',
  right: 'M4 12h16m-7-7 7 7-7 7',
  next: 'm9 5 7 7-7 7',
  prev: 'm15 5-7 7 7 7',
  down: 'm5 9 7 7 7-7',
  close: 'm6 6 12 12M18 6 6 18',
  check: 'm4 12 5 5 11-11',
  plus: 'M12 4v16M4 12h16',
  minus: 'M5 12h14',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0z',
  moon: 'M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z',
  menu: 'M4 6h16M4 12h16M4 18h10',
  pen: 'm3 21 1-5L17 3q1-1 3 1t1 3L8 20zM14 6l4 4M4 16l4 4',
  book: 'M12 6v15C9 18 5 18 2 19V5c4-1 7-1 10 1 3-2 6-2 10-1v14c-3-1-7-1-10 2',
  star: 'M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2Z',
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-2q0-6 8-6t8 6v2',
  users: 'M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 20q0-5 7-5t7 5m0-16q7 4 0 8m1 3q5 0 5 5',
  compass: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM16 8l-3 6-5 2 3-6 5-2Z',
  map: 'm2 6 7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15m6-12v15',
  anchor: 'M15 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM12 8v13M8 11h8M3 14q9 14 18 0M3 18v-4h4m14 4v-4h-4',
  boat: 'M2 20q2 2 5 0 2 2 5 0 2 2 5 0 2 2 5 0M5 17l-3-4h20l-3 4M12 2v11M9 5 5 10h4m6-6 4 6h-4',
  shell: 'm10 21-7-9Q0 8 4 6q1-3 4-2 4-4 8 0 3-1 4 2 4 2 1 6l-7 9zM6 7l4 9M12 5v11m6-9-4 9',
  bag: 'M5 20a2 2 0 0 1-2-2V8h18v10a2 2 0 0 1-2 2H5ZM8 8V6q0-3 4-3t4 3v2M3 12q9 4 18 0m-9 1v3',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  film: 'M3 4h18v16H3zM7 4v16M17 4v16M3 9h4m10 0h4M3 15h4m10 0h4',
  play: 'M6 4l14 8-14 8z',
  pause: 'M7 5v14M17 5v14',
  bookmark: 'M6 21V4h12v17l-6-5z',
  marked: 'M6 21V4h12v17l-6-5zM9 9l2 2 4-4',
  eye: 'M2 12q10-16 20 0-10 16-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  load: 'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
  save: 'M12 3v13m-5-5 5 5 5-5M4 14v6h16v-6',
  reset: 'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  trash: 'M4 6h16M9 6V3h6v3m-9 0 1 15h10l1-15M10 10v7m4-7v7',
  expand: 'M3 9V3h6M3 15v6h6M15 3h6v6m0 6v6h-6',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6M12 7v.2',
  home: 'M2 11 12 3l10 8m-18-2v12h16V9M10 21v-7h4v7',
  pin: 'M12 22Q4 13 4 10a8 8 0 0 1 16 0q0 3-8 12zM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  calendar: 'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4',
  heart: 'M12 21 3 12C-1 5 7 1 12 7c5-6 13-2 9 5z',
  sound: 'm3 10 4 0 5-5v14l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14',
  mute: 'm3 10 4 0 5-5v14l-5-5H3zM16 9l6 6m0-6-6 6',
  flag: 'M5 22V4q4-3 7 0t8 0v10q-5 3-8 0t-7 0',
  fold: 'M18 7V3H6v18h12v-4M10 12h12m-4-4 4 4-4 4',
  wave: 'M2 8q3 3 7 0t7 0 6 0M2 14q3 3 7 0t7 0 6 0M7 19q3-2 6 0t5 0',
}
export const $ = (selector, root = document) => root.querySelector(selector)
export const e = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
export const ic = (id, size = 20) =>
  id
    ? `<svg class="icon" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[id] || icons.star}"/></svg>`
    : ''
export const btn = (action, label, icon = '', cls = '', value = '', attr = '') =>
  `<button type="button" class="${cls}" data-a="${e(action)}" data-v="${e(value)}" ${attr}>${ic(icon)}${e(label)}</button>`
export const tool = (action, label, icon, value = '', cls = '') =>
  btn(action, '', icon, 'round ' + cls, value, `title="${e(label)}" aria-label="${e(label)}"`)
export const link = (action, label, icon = '', value = '') => btn(action, label, icon, 'link', value)
// The right-hand column holds live values (time, quantity, place), never
// instructions for the button. A plain action needs only its name.
export const row = (action, label, fact = '', icon = '', value = '', extra = '') =>
  `<button type="button" data-a="${e(action)}" data-v="${e(value)}" class="list-row">${ic(icon, 23)}<span class="row-content"><b>${e(label)}</b>${fact ? `<span class="row-fact">${e(fact)}</span>` : ''}</span>${extra}${ic('next', 16)}</button>`
export const logo = `<svg class="emblem" aria-hidden="true" viewBox="0 0 56 56">
  <circle cx="28" cy="28" r="26" stroke="currentColor" fill="none" stroke-width="1.8"/>
  <circle cx="34" cy="19" r="7" fill="#d8693b"/><path fill="currentColor" d="M6 34 19 17l7 9-3 5 6-7 6 6 5-4 10 8Z"/>
  <path d="M11 38q5-2 10 0t10 0 10 0 5 0M18 43q5-2 10 0t10 0" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"/></svg>`
export const brand = `<span class="brand">${logo} SELF</span>`

let timeout
export function notify(text) {
  const node = $('#notice')
  // A modal is in the browser's top layer; surface status there while it's open.
  const parent = $('#paper').open ? $('#paper') : document.body
  if (node.parentNode !== parent) parent.append(node)
  node.textContent = text
  node.classList.add('show')
  clearTimeout(timeout)
  timeout = setTimeout(() => node.classList.remove('show'), 3900)
}
export function closeDialog() {
  const node = $('#paper')
  if (node.contains($('#notice'))) document.body.append($('#notice'))
  if (node.open) node.close()
  node.replaceChildren()
}
export function dialog(title, html, actions = '', cls = '') {
  const node = $('#paper')
  if (node.contains($('#notice'))) document.body.append($('#notice'))
  node.className = cls
  node.innerHTML = `<header><h2 id="paperTitle">${e(title)}</h2>${tool('close', '关闭', 'close')}</header>
    <div class="paper-body">${html}</div>${actions ? `<footer>${actions}</footer>` : ''}`
  if (!node.open) node.showModal()
  const heading = $('#paperTitle', node)
  heading.tabIndex = -1
  heading.focus({ preventScroll: true })
  $('.paper-body', node).scrollTop = 0
}
export function avatar(l, expression = '') {
  const { hair: h, coat: c, skin: s, style } = l
  const fronts = [
    'M40 86Q26 31 82 33L78 23Q96 21 104 32Q136 43 120 91L108 60Q88 72 55 63Q47 74 40 86Z',
    'M43 92Q24 85 33 66Q22 54 40 50Q36 32 56 32Q66 11 81 29Q101 15 112 36Q136 34 128 58Q144 68 119 91L113 64Q99 72 90 61Q72 75 59 60Q46 69 43 92Z',
    'M33 100Q20 22 82 25Q137 22 126 102L114 87 104 60Q82 72 55 67L51 56 47 93Z',
    'M36 102Q18 21 78 21Q137 19 123 111L112 72Q88 60 86 44Q61 71 50 71L44 101Z',
    'M39 101Q22 41 68 33Q127 22 121 95L110 67Q86 65 64 47L49 67Z',
    'M35 93Q16 57 39 48Q44 17 87 29Q111 19 125 47Q144 71 117 91L111 59Q91 86 84 67Q62 78 54 60L43 95Z',
  ]
  return `<svg class="avatar" role="img" aria-label="手绘人物头像" viewBox="0 0 160 165">
  <g fill="${h}"${expression === 'nod' ? ' class="bow-head"' : ''}>${style === 4 ? '<circle cx="89" cy="24" r="23"/>' : ''}
  ${style === 2 ? '<path d="M36 66Q38 100 24 117Q80 131 135 114L123 76Z"/>' : ''}
  ${style === 3 ? '<path d="M35 60Q41 110 20 145L140 144Q119 98 123 71Z"/>' : ''}</g>
  <path d="M18 165Q20 134 60 124L100 124Q141 134 143 165Z" fill="${c}"/>
  <path d="M60 121L67 124H92L99 120L112 128L82 165L48 128Z" fill="#fff9e9"/>
  <path d="M68 103H92V127Q80 142 68 127Z" fill="${s}"/>
  <path d="M68 116H92V123Q78 131 68 122Z" fill="#442b2a" opacity=".17"/>
  ${expression === 'nod' ? '<g class="bow-head">' : ''}
  <g fill="${s}"><circle cx="41" cy="86" r="10"/><circle cx="119" cy="86" r="10"/>
  <path d="M41 73Q41 34 80 34T119 75V89Q114 119 80 120Q42 119 41 86Z"/></g>
  <path fill="${h}" d="${fronts[style]}"/>
  <g stroke="#342623" stroke-linecap="round" fill="none">
    <path d="M53 77q6-4 13-1M94 76q6-3 12 1" stroke="${h}" stroke-width="2.8"/>
    <path d="${expression === 'smile' ? 'M56 86q4-5 8 0m32 0q4-5 8 0' : expression === 'nod' ? 'M56 85q5 4 10 0m28 0q5 4 10 0' : 'M61 84v3M99 84v3'}" stroke-width="4.6"/>
    <path d="${expression === 'quiet' ? 'M75 102h10' : 'M74 102q6 5 12 0'}" stroke-width="2.2"/><path d="M80 89l-1 5h3" opacity=".38" stroke-width="1.7"/>
  </g><g fill="#dc704c" opacity=".36"><ellipse cx="55" cy="95" rx="7" ry="3.3"/><ellipse cx="105" cy="95" rx="7" ry="3.3"/></g>
  ${expression === 'nod' ? '</g>' : ''}
  <path d="M47 124L61 118L77 165L47 149L53 140L43 137ZM113 124L99 118L83 165L113 149L107 140L117 137Z" fill="${c}"/>
  <path d="M47 124L61 118L77 165L47 149L53 140L43 137ZM113 124L99 118L83 165L113 149L107 140L117 137Z" fill="#fff" opacity=".16"/>
  <path d="M104 165l8-35" stroke="#603c27" opacity=".55" stroke-width="11"/>
  </svg>`
}

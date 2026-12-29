export const $ = (sel, el = document) => el.querySelector(sel)
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)]
export const esc = (x) =>
  String(x ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const paths = {
  cloud: 'M6 18a4.4 4.4 0 0 1-.6-8.8 6.8 6.8 0 0 1 13.2 1.4c5.2 1 4.7 7.4-.52 7.4Z',
  mist: 'M4 7h13M2 12h20M6 17h14',
  snow: 'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 10l3-1V6m12 12v-3l3-1M3 14l3 1v3m12-12v3l3 1',
  back: 'M19 12H4m6-6-6 6 6 6',
  close: 'M5 5l14 14M5 19 19 5',
  more: 'M9 5l7 7-7 7',
  menu: 'M3 6h18M3 12h18M3 18h18',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  person: 'M16.5 8a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM4 21a8 7 0 0 1 16 0',
  group: 'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M2 20a8 6 0 0 1 16 0m-1-16a4 4 0 0 1 0 8m2 3c2 1 3 3 3 5',
  phone: 'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4Q5 2 7 2m3 3h4m-3 14h2',
  tv: 'M3 6h18v13H3ZM8 2l4 4 4-4m-9 17v2m10-2v2M6 9h9v7H6Zm12 1v.5m0 3v1',
  home: 'M2 11 12 3l10 8m-17-2v12h14V9m-9 12v-7h4v7',
  stars: 'M10 3c1 7 2 8 8 9-6 1-7 3-8 9-1-6-2-8-8-9 6-1 7-2 8-9Zm9 0v5m-2.5-2.5h5',
  pin: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0m-4 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  map: 'M3 5 9 3l6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v16m6-14v16',
  compass: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M16 8l-2.4 5.6L8 16l2.4-5.6Z',
  chat: 'M21 12c0 5-4 8-9 8-1.8 0-2.6-.2-4-.7L3 21l1.3-4.4A7.8 7.8 0 0 1 3 12c0-5 4-8 9-8s9 3 9 8Zm-13 0h.2m3.8 0h.2m3.8 0h.2',
  eye: 'M2 12S5.8 5 12 5 22 12 22 12s-3.8 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  wallet: 'M4 8h16v12H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h14v3m3 4h-6v4h6z',
  bag: 'M4 10q0-5 5-5h6q5 0 5 5v11H4ZM9 5V2h6v3m-8 16v-7h10v7M8 9h8',
  check: 'M3 12l6 6L21 5',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1.1 1.1M5 19l1-1M18 6l1-1',
  moon: 'M20 14a8.5 8.5 0 1 1-10-10 8 8 0 0 0 10 10Z',
  rain: 'M7 15a4 4 0 0 1-1-8 6 6 0 0 1 11.5 1A3.5 3.5 0 0 1 18 15ZM8 18l-1 2m6-2-1 3m6-3-1 2',
  plus: 'M4 12h16M12 4v16',
  minus: 'M4 12h16',
  restart: 'M4 11A8 8 0 1 1 6 18M4 5v6h6',
  restore: 'M4 7h16v14H4ZM9 11h6M3 3h18v4H3Z',
  hand: 'M8 12V6a1.5 1.5 0 0 1 3 0v5V3a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-7 7c-3 0-4-1-6-3l-5-6c-.7-1.7 1-3 2.7-1.7L8 14Z',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6',
  upload: 'M12 16V4M7 9l5-5 5 5M4 15v6h16v-6',
  move: 'M3 12h18M12 3v18M6 9l-3 3 3 3m12-6 3 3-3 3M9 6l3-3 3 3m-6 12 3 3 3-3',
  save: 'M3 3h14l4 4v14H3ZM7 3v6h8V3M7 21v-7h10v7',
  pencil: 'm4 16 12-12 4 4-12 12-5 1zm10-9 3 3',
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  branch:
    'M8 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0M6 8v8m2 2a2 2 0 1 1-4 0 2 2 0 0 1 4 0m12-12a2 2 0 1 1-4 0 2 2 0 0 1 4 0M18 8c0 7-8 4-11 9',
  bell: 'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4Zm6 3q2 2 4 0',
  send: 'm2 11 20-9-9 20-2-9ZM11 13 22 2',
  sound: 'M3 9h4l5-5v16l-5-5H3Zm13-2q5 5 0 10m3-13q7 8 0 16',
  mute: 'M3 9h4l5-5v16l-5-5H3Zm13 0 6 6m-6 0 6-6',
  play: 'M7 4l13 8-13 8Z',
  pause: 'M8 5v14M16 5v14',
  heart: 'M12 21 4 13c-6-7 3-13 8-7 5-6 14 0 8 7Z',
  lock: 'M5 10h14v11H5ZM8 10V7a4 4 0 1 1 8 0v3m-4 5v2',
  boat: 'M3 14l9-3 9 3-3 5-6-2-6 2Zm3-1V6h12v7M10 6V3h4v3M2 21l4-1 6 1 6-1 4 1',
  monitor: 'M3 4h18v13H3Zm9 13v3m-4 1h8',
  tea: 'M4 8h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6Zm13 2h2a3 3 0 1 1 0 6h-3M7 2v2m5-2v2',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
  flag: 'M5 22V3m0 1c5-4 9 3 15 0v10c-6 3-10-4-15 0',
  world: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2Q3 12 12 22 21 12 12 2Z',
  photo: 'M3 4h18v16H3ZM3 17l6-7 5 6 3-3 4 4m-4-10a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3v.1',
  fast: 'M3 5l9 7-9 7Zm9 0 9 7-9 7Z',
  broadcast:
    'M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0M7 7a7 7 0 0 0 0 10m10-10a7 7 0 0 1 0 10M4 4a11 11 0 0 0 0 16M20 4a11 11 0 0 1 0 16',
  tool: 'M4 4h10l5 4-3 3-4-2-7 12-3-2 7-12-5 1ZM21 16l-5 5m-2-7 7 7',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.2M4 12h.2M4 18h.2',
  game: 'M8 6h8c2 0 4 3 5 8s-1 8-6 3H9c-5 5-7 2-6-3S6 6 8 6Zm-2 6h4M8 10v4m7-1h.2M18 10h.2',
  gift: 'M4 11h16v10H4ZM2 7h20v4H2ZM12 7V21m0-14C4 9 3-2 10 4l2 3C19-2 22 8 12 7',
  gear: 'M20 4H4v16h16zM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
}
export const ic = (k, n = 18) =>
  k
    ? `<svg class="icon" viewBox="0 0 24 24" width="${n}" height="${n}" aria-hidden="true"><path d="${paths[k] || paths.stars}"/></svg>`
    : ''
export const data = (act, val = '') => `data-do="${esc(act)}" data-val="${esc(val)}"`
export const b = (act, label, val = '', cls = '', icon = '', attr = '') =>
  `<button type="button" ${data(act, val)} class="btn ${cls}" ${attr}>${ic(icon)}<span>${esc(label)}</span></button>`
export const mini = (act, label, ico, val = '', cls = '') =>
  `<button class="mini ${cls}" type="button" ${data(act, val)} title="${esc(label)}" aria-label="${esc(label)}">${ic(ico, 20)}</button>`
export const strip = (...els) => `<div class="strip">${els.join('')}</div>`
export const kv = (key, value) => `<div class="kv"><span>${esc(key)}</span><b>${esc(value)}</b></div>`
export const row = (act, title, val = '', extra = '', sym = '', tail = '') =>
  `<button type="button" ${data(act, val)} class="row">${sym ? ic(sym, 21) : ''}<span>${esc(title)}${extra ? '<small>' + esc(extra) + '</small>' : ''}</span>${tail || ic('more', 16)}</button>`
export const cap = (h, more = '') => `<div class="cap"><h3>${esc(h)}</h3>${more}</div>`
export const hint = (s) => `<p class="hint">${esc(s)}</p>`
export const txt = (s) => `<p class="plain">${esc(s)}</p>`
export const note = (s) => `<p class="callout">${esc(s)}</p>`
export const field = (label, id, value = '', placeholder = '', limit = 80, rows = 0, attr = '') =>
  `<label class="field"><span>${esc(label)}</span>${rows ? `<textarea id="${id}" rows="${rows}" maxlength="${limit}" placeholder="${esc(placeholder)}" ${attr}>${esc(value)}</textarea>` : `<input id="${id}" value="${esc(value)}" maxlength="${limit}" placeholder="${esc(placeholder)}" ${attr}>`}</label>`
export const toggle = (act, label, on, val = '') =>
  `<button type="button" class="toggle" role="switch" aria-checked="${!!on}" ${data(act, val)}><span>${esc(label)}</span><i></i></button>`
export const tabs = (act, items, id, cls = '') =>
  `<nav class="tabs ${cls}">${items.map(([k, v]) => b(act, v, k, k == id ? 'chosen' : '', '', `aria-pressed="${k == id}"`)).join('')}</nav>`
export function download(name, contents, type = 'application/json') {
  const a = document.createElement('a'),
    href = URL.createObjectURL(contents instanceof Blob ? contents : new Blob([contents], { type }))
  a.href = href
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 5000)
}
export const val = (id) => document.getElementById(id)?.value?.trim() || ''
export const take = (t, n) => (String(t ?? '').length > n ? String(t).slice(0, n) + '…' : String(t || ''))
export const kbd = (t) => `<kbd>${esc(t)}</kbd>`
export const empty = (label, extra = '') => `<div class="empty">${esc(label)}${extra}</div>`

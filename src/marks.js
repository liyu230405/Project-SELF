// Hand-set nine-row display alphabet; no font or network request.
const glyphs = [
  ['0111110', '1100011', '1100000', '1110000', '0111110', '0000111', '0000011', '1100011', '0111110'],
  ['1111111', '1100001', '1100000', '1100000', '1111110', '1100000', '1100000', '1100001', '1111111'],
  ['1100000', '1100000', '1100000', '1100000', '1100000', '1100000', '1100001', '1100011', '1111111'],
  ['1111111', '1100001', '1100000', '1100000', '1111110', '1100000', '1100000', '1100000', '1100000'],
]
export function wordmark() {
  let d = ''
  glyphs.forEach((letter, l) =>
    letter.forEach((row, i) => {
      for (const k of row.matchAll(/1+/g)) {
        const w = k[0].length
        d += 'M' + (8 * l + k.index) + ' ' + i + 'h' + w + 'v1h-' + w + 'Z'
      }
    }),
  )
  return `<svg class="mark" viewBox="-1 -1 33 12" role="img" aria-label="SELF" shape-rendering="crispEdges">
 <path d="${d}" transform="translate(0 .6)" fill="#16293c" stroke="#16293c" stroke-width=".85"/>
 <path d="${d}" fill="#fff0c1" stroke="#14253b" stroke-width=".44" paint-order="stroke"/>
 <path d="M25.8 8h4.1l-.8.96h-2.7zm.35-.48 1.53-2.3v2.3zM28 5.63l1.48 1.89H28Z" fill="#ff8245" stroke="#14253b" stroke-width=".38" paint-order="stroke"/>
 </svg>`
}
const icons = {
  inbox: ['#1f6f5a', 'M3 4h10v1h1v6h-1v1H9l-3 2v-2H3V11H2V5h1z', 'M4 7h2v2H4zm3 0h2v2H7zm3 0h2v2h-2z'],
  circle: ['#3b575c', 'M9 3h4v4H9zm0 5h4v1h1v4H9z', 'M3 5h4v4H3zm0 5h4v1h1v3H2v-3h1z'],
  trends: ['#b04c35', 'M3 11h10v3H3zm1-2 1-3h2L6 9zm4 0V4h2v5zm3 0V2h2v7z', 'M3 11h9v1H3zM8 4h1v4H8z'],
  forum: ['#5d5274', 'M2 3h11v7H7l-3 3v-3H2zm9 8h3v3z', 'M4 5h7v1H4zm0 2h5v1H4z'],
  tv: [
    '#8f3e43',
    'M2 5h12v8H2zm2-3h1v1h1v1h4V3h1V2h1v2H7V5H6V4H5V3H4z',
    'M3 6h7v6H3zm8 1h2v1h-2zm0 3h2v1h-2z',
  ],
  internet: [
    '#255c75',
    'M5 2h6v1h2v2h1v6h-1v2h-2v1H5v-1H3v-2H2V5h1V3h2z',
    'M6 4h4v1h2v1H9v2h1v3H8v2H7V9H5V7H3V5h3z',
  ],
  contacts: ['#7e5435', 'M4 2h10v12H4zM2 4h2v1H2zm0 4h2v1H2zm0 3h2v1H2z', 'M7 4h4v4H7zM6 9h6v3H6z'],
  map: ['#346855', 'M2 4h4V2h4v2h4v9h-4v-1H6v1H2z', 'M3 6h3v2H3zm4-2h2v6H7zm3 4h3v3h-3z'],
  album: ['#38547d', 'M2 3h12v10H2z', 'M3 11l4-5 2 3 2-1 2 3zM10 4h2v2h-2z'],
  bag: ['#924721', 'M6 2h4v2h2v1h1v9H3V5h1V4h2zm1 1v1h2V3z', 'M4 6h8v1H4zm1 3h6v3H5z'],
  timelines: [
    '#3e5074',
    'M3 2h4v3H3zm1 3h2v6H4zm5-4h4v4H9zm1 5h2v2h-2zM6 8h5v1H6zM3 11h4v3H3z',
    'M4 3h2v1H4zm6-1h2v2h-2zm-6 10h2v1H4z',
  ],
  options: ['#476071', 'M2 4h12v1H2zm0 4h12v1H2zm0 4h12v1H2z', 'M5 3h2v3H5zm4 4h2v3H9zm-5 4h2v3H4z'],
}
export function pixelIcon(key) {
  const s = icons[key]
  if (!s) return ''
  return `<svg class="pixMark" viewBox="0 0 16 16" width="35" height="35" aria-hidden="true" shape-rendering="crispEdges"><path fill="#ffefca" d="${s[1]}"/><path fill="${['inbox', 'forum', 'tv', 'internet', 'contacts', 'map', 'album', 'bag'].includes(key) ? s[0] : '#fcae45'}" d="${s[2]}"/></svg>`
}

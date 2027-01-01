import { light, palette, windowDetails, doorway, desk, chair } from './break-art.js'
import { e } from './ui.js'

// The hand and the desk share the same two drawings. Neither drawing
// contains a shadow or a badge. Contact shadows belong to the tabletop.
const cup = `
  <path d="M80 35C127 5 138 78 82 83" fill="none" stroke="#164651" stroke-width="17"/>
  <path d="M80 35C127 5 138 78 82 83" fill="none" stroke="#eed9aa" stroke-width="10"/>
  <path d="M91 27Q110 21 115 36M115 59Q108 74 91 77" fill="none" stroke="#fff9dd" stroke-width="4"/>
  <path d="M17 85L19 98C23 110 74 110 78 98L80 85Z" fill="#347981" stroke="#173e49" stroke-width="3.3"/>
  <path d="M4 24Q4 68 12 86C22 106 74 105 84 86Q91 72 92 24Z" fill="#fff6d9" stroke="#173e49" stroke-width="3.3"/>
  <path d="M69 31Q69 75 57 90Q39 98 17 88C30 104 76 100 83 84Q90 64 90 26Z" fill="#b3cbbb"/>
  <path d="M62 95Q77 87 80 57L83 36L90 29Q88 70 84 82Q80 92 62 95" fill="#81adab"/>
  <path d="M14 38Q13 58 17 67" fill="none" stroke="#fffef1" stroke-width="7"/>
  <path d="M11 75C21 91 73 96 86 77M10 67Q46 88 87 70" stroke="#20737b" fill="none" stroke-width="4"/>
  <path d="M24 64L38 53L44 58L57 46L73 64Q53 70 24 64Z" fill="#296275"/>
  <circle cx="37" cy="47" r="6" fill="#e67941"/>
  <ellipse cx="48" cy="23" rx="44" ry="16" fill="#fff8d7" stroke="#153f4c" stroke-width="4"/>
  <ellipse cx="48" cy="23" rx="36" ry="10.5" fill="#31767e"/>
  <path d="M15 26Q44 14 81 26Q72 33 47 33T15 26" fill="#88cfcb"/>
  <path d="M16 15Q26 10 51 10M58 36L70 34" stroke="#fff" fill="none" stroke-width="3"/>
  <path d="M23 25L41 22M53 28L63 27" fill="none" stroke="#fffcec" stroke-width="3"/>`
const book = `
  <path d="M4 20Q58 11 101 34Q139 12 198 18V131Q149 119 112 137H89Q60 119 4 131Z" fill="#216b6d" stroke="#143e46" stroke-width="5"/>
  <path d="M11 13Q60 8 101 26Q145 8 191 11V122Q145 111 101 131Q62 111 11 122Z" fill="#e8b46c" stroke="#733b28" stroke-width="3"/>
  <path d="M13 115Q57 104 99 125M106 122Q144 105 188 115" fill="none" stroke="#fff4c8" stroke-width="4"/>
  <path d="M16 30L37 5Q65 1 101 23Q141 0 186 6V109Q135 102 101 121Q66 102 16 109Z" fill="#fff5d4" stroke="#7a472d" stroke-width="3"/>
  <path d="M78 13L101 23L123 14L119 110L101 121L74 111Z" fill="#f4d599"/>
  <path d="M91 19Q94 19 101 23L109 19L108 117L101 121L89 115Z" fill="#c38558" opacity=".48"/>
  <path d="M22 106Q56 101 92 115M112 113Q134 100 180 102" fill="none" stroke="#efd09c" stroke-width="5"/>
  <path d="M101 23V121" stroke="#975733" stroke-width="3"/>
  <path d="M46 13Q64 13 81 24M113 29Q139 12 180 15" fill="none" stroke="#fffcf0" stroke-width="6"/>
  <path d="M31 74Q58 68 79 78M31 90Q56 84 68 90M122 46Q140 34 171 35M122 61Q148 51 171 50M122 77Q143 67 172 66M122 95Q140 87 153 86" stroke="#aa7146" fill="none" stroke-width="3.6"/>
  <path d="M41 50Q55 49 72 52L65 59H49ZM53 27V47L40 47ZM57 24L68 47H57Z" fill="#317478"/>
  <path d="M150 9H168V78L157 68L150 78Z" fill="#72352c" opacity=".3"/>
  <path d="M147 8Q160 3 164 6V70L155 61L147 70Z" fill="#d55b38" stroke="#923824" stroke-width="2.5"/>
  <path d="M153 10V51" stroke="#ffb665" stroke-width="3"/>
  <path d="M16 30L40 17L43 36Z" fill="#c18b4d" opacity=".32"/>
  <path d="M16 30L37 5L39 28Z" fill="#fcd285" stroke="#bf8752" stroke-width="2.5"/>`

const svg = (name, width, height, frame, art, label) =>
  `<svg class="${name}" xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${frame}" focusable="false" ${label ? `role="img" aria-label="${e(label)}"` : 'aria-hidden="true"'} stroke-linecap="round" stroke-linejoin="round">${art}</svg>`

export function seatToken(what) {
  if (what === 'cup') return svg('seat-token', 32, 32, '-3 -9 134 134', cup)
  if (what === 'book') return svg('seat-token', 32, 32, '-5 -36 212 212', book)
  return ''
}

// The bookcase stays behind the chair. Its closed volumes never bear
// the folded corner or red ribbon of the reader's open book.
const bindings = ['#387776', '#edc780', '#a44532', '#2f4e5a', '#728857', '#c08144', '#805058']
function volumes(x, y, books) {
  return books
    .map(([ink, w, h, tilt = 0], i) => {
      const left = x
      x += w + 1
      const bands = i % 3 === 0 ? `M2 -${h - 9}H${w - 2}M2 -11H${w - 2}` : `M2 -10H${w - 2}M2 -14H${w - 2}`
      return `<g transform="translate(${left} ${y}) rotate(${tilt})">
      <rect y="-${h}" width="${w}" height="${h + 1}" rx="2" fill="${bindings[ink]}"/>
      <path d="M2 -${h - 2}V0${bands}" fill="none" stroke="#ffe6a5" opacity=".62" stroke-width="2"/>
      <path d="M${w - 2} -${h - 1}V0" stroke="#4f2a2b" opacity=".4" stroke-width="3"/>
    </g>`
    })
    .join('')
}

function library(p) {
  return `
    <rect width="500" height="208" fill="#eab674"/>
    <path d="M347 0H452L353 119H328ZM470 0H500V94L426 180H347V143Z" fill="#ffde90"/>
    <path d="M329 166H500V200H329Z" fill="#437575"/>
    <path d="M356 168V200M415 168V200M473 168V200" stroke="#2b4750" stroke-width="5"/>
    <path d="M346 165H500" stroke="#703930" stroke-width="11"/>
    <path d="M346 161H500" stroke="#fed190" stroke-width="4"/>
    <rect width="345" height="208" fill="#482e2a"/>
    ${volumes(-7, 79, [
      [3, 23, 58],
      [1, 17, 70],
      [5, 13, 70],
      [2, 26, 64],
      [4, 19, 52],
      [3, 21, 54],
    ])}
    ${volumes(135, 79, [[1, 17, 65, -13]])}
    ${volumes(176, 79, [
      [6, 17, 61],
      [4, 19, 61],
      [0, 17, 70],
    ])}
    <path d="M242 78V34H310V78Z" fill="#f8d9a4"/>
    <path d="M308 47H242V34H308M309 78H242V63H309" fill="none" stroke="#2e665d" stroke-width="5"/>
    <path d="M248 57H320" stroke="#a4492f" stroke-width="10"/>
    ${volumes(0, 171, [
      [6, 23, 53],
      [5, 19, 64],
      [3, 21, 63],
      [0, 27, 70],
      [4, 10, 66],
      [1, 21, 72],
      [5, 21, 72],
    ])}
    ${volumes(177, 171, [
      [3, 18, 71],
      [2, 22, 64],
      [6, 15, 62],
    ])}
    ${volumes(259, 171, [
      [5, 18, 65, -18],
      [4, 16, 68, -18],
      [0, 22, 63],
      [3, 13, 62],
    ])}
    <path fill="#362629" d="M0 75H350V92H0ZM0 167H350V190H0Z" opacity=".5"/>
    <path fill="${p.cornice}" d="M0 79H350V93H0ZM0 171H350V190H0Z"/>
    <path d="M0 81H350M0 173H350" stroke="#ffdb87" stroke-width="3"/>
    <path fill="#2d5653" d="M154 0H176V196H154ZM327 0H353V200H327Z"/>
    <path d="M159 0V196M332 0V196" stroke="#92b491" stroke-width="4"/>
    <path d="M171 0V196M346 0V196" stroke="#457b6f" stroke-width="5"/>
    <path d="M193 0H342L165 196H29ZM355 0H378L210 196H187Z" fill="${p.ray}" opacity=".4"/>
    <g transform="translate(15 -3)">${chair(p)}</g>
  `
}

function readingLamp(p) {
  return `
    <ellipse cx="414" cy="191" rx="115" ry="83" fill="${p.glow}" opacity=".55"/>
    <ellipse cx="451" cy="196" rx="54" ry="11" fill="${p.cast}"/>
    <path d="M441 83H452V172Q452 177 465 181Q478 184 478 192Q451 202 419 192Q419 183 432 180Q441 177 441 172Z" fill="${p.brass}" stroke="#603b29" stroke-width="3"/>
    <path d="M422 189H473M402 86V131" stroke="#784027" stroke-width="3"/>
    <path d="M443 95V169" stroke="#ffda7f" stroke-width="3"/>
    <circle cx="402" cy="132" r="5" fill="${p.brass}"/>
    <circle cx="446" cy="164" r="8" fill="${p.brass}" stroke="#613924" stroke-width="2"/>
    <path d="M383 85L391 60Q395 44 411 44H464Q479 46 481 63L487 85Z" fill="#156b57" stroke="#163f40" stroke-width="4"/>
    <path d="M397 83Q418 63 460 75L465 48H414Q404 51 395 71Z" fill="#47af84" opacity=".54"/>
    <path d="M393 71L397 59Q401 51 414 51H450" fill="none" stroke="#b1e59c" stroke-width="5"/>
    <path d="M452 46Q468 49 469 86H484L479 64Q476 47 452 46" fill="#124d46"/>
    <path d="M392 77Q436 73 479 77" stroke="#3c9c60" stroke-width="5" fill="none"/>
    <ellipse cx="435" cy="89" rx="62" ry="19" fill="${p.glow}" opacity=".72"/>
    <ellipse cx="435" cy="86" rx="53" ry="7" fill="#fff1b7" stroke="#174543" stroke-width="3"/>
  `
}

// The mug and book have fixed places so lifting either leaves the other undisturbed.
function onDesk(p, tokens) {
  const water = tokens.includes('cup')
    ? `<g class="seat-cup" transform="translate(80 145) scale(.94)">
    <path d="M21 104Q53 98 75 99Q134 110 107 115Q87 118 21 104Z" fill="#60322b" opacity=".25"/>
    <ellipse cx="60" cy="106" rx="66" ry="24" fill="${p.cast}"/>
    <ellipse cx="49" cy="105" rx="36" ry="7" fill="#602f25" opacity=".46"/>
    ${cup}
  </g>`
    : ''
  const pages = tokens.includes('book')
    ? `<g class="seat-book" transform="translate(215 191) rotate(-3.5) skewX(4) scale(.925 .607)">
    <ellipse cx="105" cy="108" rx="115" ry="48" fill="${p.cast}"/>
    <path d="M3 42H203V135Q141 130 114 144H83Q54 130 1 137Z" fill="#542431" opacity=".36"/>
    ${book}
  </g>`
    : ''
  return water + pages
}

let serial = 0
// The buttons carry their own names. A separate print can opt in to a label.
export function seatArt(place, tokens = [], options = {}) {
  if (!['home', 'library', 'bakery'].includes(place)) return ''
  // The choice is an illustration. It never reads a real island or clock.
  const shop = place === 'bakery'
  const room = light({ minute: 500, weather: '晴朗', seed: 2, pose: shop ? 'table' : 'window' })
  const id =
    options?.id == null
      ? 'seat-auto-' + ++serial
      : 'seat-id-' + Array.from(String(options.id), (c) => c.codePointAt(0).toString(36)).join('-')
  const { defs, paints: p } = palette(room, id)
  const rear = shop ? doorway(room, p) : place === 'home' ? windowDetails(room, p) : library(p)
  const art = `${defs}
    <g transform="scale(1 .9)">${rear}</g>
    <g transform="translate(0 -20)">${desk(room, p)}</g>
    ${place === 'library' ? readingLamp(p) : ''}
    ${onDesk(p, Array.isArray(tokens) ? tokens : [])}
    <rect width="500" height="284" fill="${p.edge}" opacity=".5"/>
    <rect width="500" height="284" fill="${p.grain}" opacity=".09"/>`
  return svg('seat-art', 500, 284, '0 0 500 284', art, options?.label)
}

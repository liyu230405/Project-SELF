import { $, btn, closeDialog, dialog, ic } from './ui.js'

const places = [
  ['paper', '在纸边记下'],
  ['edge', '在实物边缘画线'],
]
const effect =
  '往后若做木工、整理索引卡，各自头一回有机会做记号时，会稍稍偏向这个习惯。每个人都可以换个办法，或不留记号。'

// The strip of paper stays on the table. Each length of pencil line belongs
// to its slat, so lifting it breaks the line without changing the drawing.
const boards = [
  {
    name: '一颗木结',
    color: '#ecb46f',
    grain:
      'M11 5Q18 37 11 68T9 105M18 91Q19 74 23 69C31 53 5 51 21 14M36 5Q28 24 40 33T48 61Q36 85 35 105M57 6Q66 38 60 72T58 99',
    detail:
      '<ellipse cx="32" cy="49" rx="10" ry="15"/><ellipse cx="31" cy="50" rx="5" ry="9" fill="#8a4627"/>',
    sketch: 'M-3 0a4 6 0 1 0 8 0a4 6 0 1 0-8 0M1 -1v2',
    digit: 'M0 7L6 1V19M1 19H11',
    mark: 'M4 78Q40 82 73 89',
  },
  {
    name: '一道分叉',
    color: '#d78a50',
    grain:
      'M13 6Q23 44 16 105M25 3Q32 33 28 67T24 101M45 87Q36 62 43 40T37 4M60 9Q54 25 62 59T63 104M51 62Q57 89 51 102',
    detail: '<path d="M33 1L28 20L38 34L31 61L43 33L33 19L38 1M37 30L54 15L40 34" fill="#7d4226"/>',
    sketch: 'M-1 -13L-3 -5L2 0L-2 9M2 0L7 -8',
    digit: 'M0 5Q5 -3 10 2T0 19L12 18',
    mark: 'M3 89Q39 97 73 99',
  },
  {
    name: '两颗木结',
    color: '#f4ca86',
    grain:
      'M10 3Q18 61 12 107M23 12Q39 29 22 49T23 97M55 106Q67 73 56 59T53 31T58 3M40 104Q44 91 38 84Q16 62 39 51T43 6M67 18Q63 27 68 48',
    detail:
      '<ellipse cx="37" cy="33" rx="6" ry="10" fill="#bd7741"/><ellipse cx="44" cy="66" rx="8" ry="12"/><ellipse cx="45" cy="66" rx="4" ry="8" fill="#9a5328"/>',
    sketch: 'M-5 -5a3 4 0 1 0 6 0a3 4 0 1 0-6 0M0 5a3 4 0 1 0 6 0a3 4 0 1 0-6 0',
    digit: 'M0 3Q10 -3 10 4Q10 9 3 9Q13 9 10 15Q8 21 0 17',
    mark: 'M2 99Q42 93 73 85',
  },
  {
    name: '一弯水纹',
    color: '#dd9955',
    grain: 'M9 11Q12 64 23 72T33 108M21 4Q14 34 37 62T45 99M30 11Q50 49 59 58Q70 72 61 104M65 43Q53 33 61 3',
    detail: '<path d="M18 74C28 39 49 66 58 26M16 67C26 32 46 56 54 17" stroke-width="2.5"/>',
    sketch: 'M-8 6C-6 -3 5 3 7 -7M-8 10C-6 1 5 7 7 -3',
    digit: 'M6 1L0 13H13M10 6L9 20',
    mark: 'M4 85Q40 78 73 74',
  },
]

const wood = 'M1 3Q1 0 4 0Q36 -2 68 0Q71 0 71 3Q78 54 71 107Q71 111 68 111Q35 113 4 111Q1 111 1 107Q8 54 1 3Z'
const rim = [41, 31, 28, 32, 41]
function slat(b, i) {
  const tilt = (rim[i + 1] - rim[i]) / 72
  return `<g class="mark-slat"><g transform="matrix(1 ${tilt} 0 1 0 ${rim[i]})">
    <path class="mark-shadow" fill="#203a33" opacity=".34" d="${wood}"/>
    <path fill="#92552e" stroke="#75401f" transform="translate(0 5)" d="${wood}"/>
    <path fill="${b.color}" stroke="#944f29" d="${wood}"/>
    <path fill="none" d="M4 3Q37 0 68 3M3 5Q10 42 6 70" stroke="#ffdfa2" stroke-width="2.3"/>
    <g fill="none" stroke="#8f4c25" stroke-linecap="round" stroke-width="1.6">
      <path opacity=".43" d="${b.grain}"/>
      ${b.detail}
      <g class="mark-edge"><path stroke="#ffd994" stroke-width="6" d="${b.mark}"/>
        <path stroke="#ac2d24" stroke-width="3.6" d="${b.mark}"/></g>
    </g>
  </g></g>`
}

const paper = boards
  .map(
    (b, i) => `<g transform="translate(${57 + i * 72} 176)">
    <path d="${b.digit}" stroke-width="2.8"/>
    <g transform="translate(32 9)"><path d="M-11 -13Q3 -15 11 -13L12 12L-10 14Z"/>
      <path d="${b.sketch}"/></g>
  </g>`,
  )
  .join('')

const desk = `<rect width="400" height="208" fill="#bfd1bf"/>
  <path d="M21 0V208M46 0V208M334 0V208M0 22H400M0 160H400M0 186H400" stroke="#88ab9b" opacity=".6"/>
  <path d="M10 23H14M10 34H17M10 45H14M10 56H14M10 67H17M10 78H14" stroke="#638a7d" stroke-width="2"/>
  <path d="M23 115c-14 -4 1 -21 6 -9s-12 23 -17 14M23 158q-14 -3 -8 -15M32 78q-1 -8 -8 -7"
    fill="none" stroke="#c8884a" stroke-width="5"/>
  <path d="M23 113c-14 -4 1 -21 6 -9s-12 23 -17 14M23 156q-14 -3 -8 -15M32 76q-1 -8 -8 -7"
    fill="none" stroke="#f6ce8a" stroke-width="4"/>
  <path d="M40 170L343 166V201L39 205Z" fill="#50796e" opacity=".36"/>
  <path d="M36 167L340 165L338 190L328 201L37 203L39 197L36 192L38 185Z" fill="#fffbdf"/>
  <path d="M328 201L327 190H338Z" fill="#e6cba4"/>
  <path d="M49 197L318 195" stroke="#99afa8" opacity=".52"/>
  <g class="mark-paper" stroke="#ac3525" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-width="1.9">${paper}</g>
  <g transform="translate(375 12) rotate(11)">
    <path d="M3 4H21V157L12 184L3 157Z" fill="#18473b" opacity=".27"/>
    <rect width="17" height="156" rx="3" fill="#b4412d"/>
    <path d="M3 3H8V153H3Z" fill="#e37550"/><path d="M13 2H17V155H13Z" fill="#8e2d29"/>
    <path d="M0 10H17V17H0Z" fill="#ffd789"/>
    <path d="M0 152L5 155L10 151L14 155L17 153L8 181Z" fill="#fed493"/>
    <path d="M5 171H11L8 181Z" fill="#962326"/>
  </g>`

const picture = (content) => `<svg viewBox="0 0 400 208" aria-hidden="true">${desk}${content}</svg>`
const sample = picture(
  boards.map((b, i) => `<g transform="translate(${44 + 72 * i} 0)">${slat(b, i)}</g>`).join(''),
)

export function markLine(choice, brief = false) {
  const place = places.find(([key]) => key === choice)
  return place ? `${brief ? '' : '想记住顺序时，'}我会${place[1]}。` : ''
}

export function markNote(choice, edit = false) {
  const line = markLine(choice, edit)
  if (!line && !edit) return ''
  const art = `<span class="mark-sample" data-place="${line ? choice : ''}">${sample}</span>`
  if (!edit)
    return `<section class="mark-note">${art}<div><b>${line}</b><small>${effect}</small></div></section>`
  return `<button type="button" class="mark-note" data-a="markTry" aria-haspopup="dialog">${art}
    <span><b>拆开的一排木片</b><small>${line || '怎么记顺序？可留空。'}</small></span>
    <span>${line ? '改一改' : '试一试'}${ic('next', 15)}</span></button>`
}

function hint(choice, held) {
  if (held) {
    if (choice === 'edge') return `第 ${held} 片带走了一截红线。再点放回。`
    if (choice === 'paper') return `拿起第 ${held} 片，纸上还有图。再点放回。`
    return `拿起了第 ${held} 片。再点放回。`
  }
  if (choice === 'paper') return '纸边记着四片的顺序。拿起一片试试。'
  if (choice === 'edge') return '四片连成一道线。拿起一片试试。'
  return '点一片拿起，再点放回。'
}

// Nothing leaves the trial until the player explicitly keeps or clears a habit.
export function tryMark(initial, save) {
  let choice = initial,
    held
  const options = places.map(([key, label]) => btn('markPlace', label, 'check', 'chip', key)).join('')
  const pieces = boards
    .map(
      (b, i) =>
        `<button type="button" data-a="markPiece" data-v="${i + 1}" aria-label="第 ${i + 1} 片，${b.name}">
      <svg viewBox="0 0 72 160" aria-hidden="true">${slat(b, i)}</svg>
    </button>`,
    )
    .join('')
  dialog(
    '做记号的小习惯',
    `<p id="mark-question">假如拆开这排木片，下回想照原样装好。出发那天的你会怎么记？</p>
    <div class="mark-places" role="group" aria-labelledby="mark-question">${options}</div>
    <div class="mark-table">${picture('')}
      <div class="mark-pieces" role="group" aria-label="拿起一片木片，再点放回">${pieces}</div>
    </div>
    <small class="mark-hint" role="status" aria-atomic="true"></small>
    <small>${effect}留空照常生活。</small>`,
    btn('markClear', initial ? '清除这项' : '这项留空', '', 'secondary') +
      btn('markApply', '记下习惯', 'check', 'primary'),
    'mark-room',
  )
  function preview() {
    const room = $('#paper.mark-room[open]')
    $('.mark-table', room).dataset.place = choice || ''
    for (const b of room.querySelectorAll('.mark-places button'))
      b.setAttribute('aria-pressed', b.dataset.v === choice)
    for (const b of room.querySelectorAll('.mark-pieces button'))
      b.setAttribute('aria-pressed', b.dataset.v === held)
    $('.mark-hint', room).textContent = hint(choice, held)
    $('[data-a="markApply"]', room).disabled = !choice
  }
  preview()
  return (action, value) => {
    if (!$('#paper.mark-room[open]')) return
    if (action === 'markApply' || action === 'markClear') {
      if (action === 'markApply' && !choice) return
      closeDialog()
      save(action === 'markClear' ? undefined : choice)
      return
    }
    if (action === 'markPlace' && places.some(([key]) => key === value))
      choice = value === choice ? undefined : value
    if (action === 'markPiece' && boards[Number(value) - 1]) held = value === held ? undefined : value
    preview()
  }
}

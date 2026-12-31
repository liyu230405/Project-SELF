import { carriedArt } from './pocket-art.js'

// Draw only objects that are still inside. The hinge, nail heads and front
// board cover their lower edges. A new chest is visibly empty.
export function chestArt(contents) {
  const brass = (x) => `<g transform="translate(${x} 0)">
    <path d="M-2 49L9 49 10 88 0 90Z" fill="#944824"/>
    <path d="M-1 49 7 49 8 88 0 88Z" fill="#ffc968"/>
    <path d="M1 52 4 52 4 85 2 85Z" fill="#ffe2a3" stroke="none"/>
    <circle cx="3" cy="56" r="1.6" fill="#83421d"/>
    <circle cx="4" cy="78" r="1.6" fill="#83421d"/>
    </g>`
  const top = contents
    .slice(0, 3)
    .map(({ item }, i) => {
      const x = contents.length === 1 ? 39 : [2, 72, 39][i]
      return `<g transform="translate(${x} ${i === 2 ? 16 : 12}) rotate(${[-12, 15, 6][i]} 31 31) scale(.65)" stroke="none">${carriedArt(item)}</g>`
    })
    .join('')
  return `<svg aria-hidden="true" class="chest-art" viewBox="0 0 144 104" width="144" height="104" fill="none" stroke-linejoin="round" stroke-linecap="round">
    <ellipse cx="72" cy="89" rx="69" ry="10" fill="#753a181b"/>
    <path d="M17 49 12 16Q11 9 20 8L115 4Q123 4 124 9L126 44" fill="#ca6631" stroke="#663119" stroke-width="3.1"/>
    <path d="M21 43 17 16Q17 12 22 12L116 9Q119 9 119 12L121 44" fill="#99401f" stroke="#ffb75f" stroke-width="4"/>
    <path d="M21 25 118 22M23 33 119 30" stroke="#6d311a" stroke-width="2"/>
    <path d="M46 9 46 16Q47 19 50 19L81 18Q86 18 85 15L84 7" fill="#fdc257" stroke="#6d311a" stroke-width="2"/>
    <path d="m56 10 1 3 17-1" stroke="#6d311a" stroke-width="3"/>
    <path d="M6 51 19 36 125 32 139 47 128 82 113 87 22 90 10 84Z" fill="#faad51" stroke="#673119" stroke-width="3.1"/>
    <path d="M15 49 23 39 121 36 131 46Z" fill="#673119"/>
    ${top}
    <g stroke="#73331d" stroke-width="2" transform="rotate(-2 72 69)">
      <path d="M7 49H138L133 85Q132 91 127 91H17Q11 91 11 86Z" fill="#ad5529"/>
      <path d="M8 51H137L133 85H13Z" fill="#d97939"/>
      <path d="M11 59Q67 61 136 59M13 74 134 73" fill="none"/>
      <path d="M12 56H133M17 78H129M16 64H128" stroke="#ffb55f" stroke-width="3"/>
      <path d="M33 68q16-5 23 1M85 82q7-3 18-1M88 69q9 2 17-1M29 81q15 1 20-1" stroke="#a75028" stroke-width="1.6"/>
      ${brass(19)}
      ${brass(112)}
      <path d="M58 48H85V71L80 76H64L58 71Z" fill="#f6af3f"/>
      <path d="M59 49H84V58H59ZM63 60H80V69L77 72H67L63 68Z" fill="#ffdf8c"/>
      <path d="M68 64H76V67H68Z" fill="#753716"/>
      <path d="M62 53H79" stroke="#fff1cb" stroke-width="3"/>
    </g>
  </svg>`
}

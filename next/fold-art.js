// A scrap of correspondence, turned over in the reader's hands. These
// are small printed motifs, not a reconstruction of an island, the
// maker's appearance, the other person's possessions or today's weather.
const ink = '#4d3735'
const umber = '#84452a'
const copper = '#bf6738'
const coral = '#dc5037'
const gold = '#ffbf52'
const cream = '#ffedbe'
const paper = '#fffcec'
const deep = '#204959'
const sea = '#207d80'
const mint = '#92d9cb'
const fill = (d, color, opacity = 1) => `<path d="${d}" fill="${color}" opacity="${opacity}"/>`
const line = (d, color, width = 1.5, opacity = 1) =>
  `<path d="${d}" stroke="${color}" stroke-width="${width}" opacity="${opacity}"/>`
const shape = (d, color, edge = ink, width = 2.2) =>
  `<path d="${d}" fill="${color}" stroke="${edge}" stroke-width="${width}"/>`
const dot = (x, y, r, color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`
const group = (transform, body) => `<g transform="${transform}">${body}</g>`
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')

// Broken washes on either side, with a few darker tide lines. Leave the
// edges dry so the same strip sits on bare or tinted journal paper.
function margins(front) {
  const tide = front ? sea : copper
  const speck = front ? copper : sea
  return (
    fill(
      'M18 59L54 45L37 44L86 35L70 30L121 25Q105 54 129 74L78 79L85 74L46 77L56 72L32 68L64 62ZM266 32L308 24L306 29L357 24L345 29L374 35L350 44L387 47L335 57L365 61L324 69L337 72L275 79Z',
      tide,
      0.1,
    ) +
    fill(
      'M41 51L77 42L66 40L105 33L118 66L58 69L85 56L45 60L57 54ZM274 53L310 36L359 36L335 42L369 48L311 57L346 60L285 70Z',
      tide,
      0.1,
    ) +
    line(
      'M37 63q9-6 18-3t21-2t28-2M58 68q8-3 15-5M81 62q15-6 26-4M297 47q13-4 23 0t21 0t22 2M299 52q12-3 21 1t18 0M350 51l6 2',
      tide,
      1.7,
      0.71,
    ) +
    line('M54 53l9-2m4 0 13-5M36 71l10-3M310 62l16-3m9 0 5-1M325 41l7-1M65 73l12-2', paper, 2, 0.93) +
    line(
      'M28 48h.4M41 55h2M48 36l2-1M81 29h.5M60 83h4M87 79h2M99 70h.3M312 77h2M326 81h.4M354 72h.2M379 35h1M312 17h.5M337 20h3',
      speck,
      2.5,
      0.65,
    ) +
    line('M61 31l7-6M71 35l11-5M76 42l10-1M317 65l13 2M316 71l9 5M312 76l4 6', speck, 2.6, 0.86) +
    fill('M85 84Q90 72 161 75L281 78Q331 88 300 91Q255 101 107 96L119 93Z', umber, 0.1) +
    fill('M96 88Q158 78 265 85Q321 91 294 93L104 94Z', umber, 0.12)
  )
}

// One brass wire straddles the top edge. The small loop is visible on
// the envelope side. After turning, only the two straight tails show.
function clip(front) {
  const bend = 'M0 0C0-10 21-10 21 0M5 0C5-5 16-5 16 0'
  const wire = bend + (front ? 'M5 0V31C5 42 21 42 21 31V0' : 'M0 0V32M16 0V25')
  return group(
    front ? 'translate(263 14) rotate(6)' : 'translate(137 14) rotate(-6) scale(-1 1)',
    group('translate(2 2)', line(wire, umber, 5.8, 0.23)) +
      line(wire, ink, 6) +
      line(wire, '#e99c38', 3.5) +
      line(bend, '#ffdf73', 2.5) +
      line(
        front ? 'M5 2V12M5 17V26M21 7V22M21 26V30M7 36Q12 41 17 38' : 'M0 6V22M0 26V29M16 1V11M16 16V20',
        cream,
        1.7,
      ) +
      line('M3-5Q5-7 11-7M16-6L18-5', paper, 1.7),
  )
}

function fibres() {
  return (
    line(
      'M120 19h5M138 18h.3M153 24l2-1M162 19h2M176 39h3M166 43l6-2M232 55l3-1M275 39h3M281 31h1M284 26l4-1M230 20l7-1M277 81h4M134 80h3M115 74h.3M224 85h6',
      umber,
      1.6,
      0.17,
    ) + line('M112 59l12-2m5 0 3-1M200 67h.2M208 62l3-2M180 83h9M275 23l12-3M283 48h6M157 52l9-2', paper, 2)
  )
}

function sail(color) {
  return (
    fill('M-19 4H19L13 10H-13ZM-16 1L-1-14V1ZM2 1V-12L13 1Z', color) +
    dot(13, -10, 3.1, color) +
    line('M-15 14q6-2 12 0t15 0M-6 17h10', color, 1.4)
  )
}

function letter() {
  return (
    shape('M96 32L177 17H217L304 32V89H96Z', '#da9965') +
    shape('M110 14L290 13L293 73L108 74Z', cream, ink, 2) +
    fill('M111 15Q179 15 225 14L289 14L289 28L111 59Z', paper) +
    fibres() +
    group(
      'translate(194 39) rotate(-6)',
      dot(0, 0, 21, sea) +
        dot(0, 0, 19, cream) +
        dot(0, 0, 17, sea) +
        group('scale(.79)', sail(paper)) +
        line('M-59-5q9-4 19 0t20 0t16 0M-55 1q8-4 17 0t18 0t15 0M-61 7q12-4 21 0t17 0t17 0', deep, 1.8, 0.82),
    ) +
    shape('M96 32L194 70Q200 73 207 70L304 32V89H96Z', '#f5c574') +
    fill('M97 34L188 70L97 85ZM302 35L215 69L302 85Z', cream) +
    line('M102 38L181 69M221 68L297 38', paper, 2.4) +
    shape(
      'M96 88L164 56Q169 54 175 57L197 66Q201 68 209 64L227 56Q232 54 236 56L304 88V91L96 90Z',
      paper,
      umber,
      1.8,
    ) +
    fill('M101 89L157 61L139 76L214 70L231 59L298 88Z', cream) +
    line('M118 82L144 70M242 62L261 71M179 77L189 76M199 76h.3M272 78l3 1', copper, 1.3, 0.54) +
    repeat(12, (i) => group(`translate(${107 + i * 15.9} 83)`, fill('M0 0H8L4 5H-4Z', i % 2 ? sea : coral))) +
    line('M96 32V90L304 91V32', ink, 2.3) +
    clip(true)
  )
}

// The private side has no signature, address, completion mark or new
// message. The corner and the back of the wire stay put between prints.
function reverse(print) {
  return (
    shape('M98 15Q203 13 300 15L302 73L284 91Q201 89 98 90Q96 56 98 15Z', '#d7a568') +
    shape('M98 14Q199 12 301 14L300 70L282 88Q201 86 97 88Q95 54 98 14Z', cream, ink, 1.9) +
    fill('M99 15Q199 13 300 15L299 62L283 82L103 85Z', paper) +
    line('M102 23L101 50M102 57L102 81L146 80M294 18V38M198 84H237', copper, 1, 0.38) +
    fibres() +
    print +
    fill('M274 86Q281 77 278 68Q283 72 299 70L282 87Z', umber, 0.2) +
    shape('M282 87Q285 79 281 70Q293 72 300 70Z', gold, umber, 1.7) +
    line('M285 81Q285 75 284 73L294 73', cream, 1.6) +
    clip(false)
  )
}

function blank() {
  return (
    line('M159 25Q162 69 158 80M239 20Q236 56 240 79', copper, 1.4, 0.15) +
    fill('M151 17L159 17L159 84L153 82L157 55ZM239 19L250 20L242 82L239 80Z', copper, 0.065)
  )
}

// Only the seat prints include this closed journal. The little sail is
// the actual emblem on the cover of the player's after-work book.
function journal() {
  return group(
    'translate(165 57) skewX(-13)',
    fill('M-3 17Q-1 13 4 14L49 12L58 20Q23 25-8 23Z', ink, 0.28) +
      shape('M0 2H50V22H1Z', cream, deep, 1.8) +
      fill('M5 19H10V27L7 25L5 26Z', coral) +
      shape('M0 0H49V18H0Z', sea, deep, 2) +
      line('M4 1V17', deep, 1.6) +
      line('M7 3H45V15H7Z', gold, 1) +
      group('translate(25 8.5) scale(.54 .35)', sail(cream)) +
      line('M40 0V18', ink, 4) +
      line('M40 0V18', gold, 2.2),
  )
}

function pencil() {
  return group(
    'translate(224 73) rotate(-11)',
    line('M0 3H47', umber, 4, 0.45) +
      shape('M0 0L10-3H46V3H10Z', cream, ink, 1.5) +
      fill('M0 0L4-1V1Z', ink) +
      fill('M10-2H40V2H10Z', coral) +
      line('M13-1H33', gold, 1) +
      line('M41-2V2', copper, 2),
  )
}

function wood() {
  return (
    shape('M112 54H286L277 79L249 80L110 79Z', '#f3b05b', umber, 1.9) +
    fill('M112 55H280L271 63L169 58L113 67Z', '#ffce7a') +
    line(
      'M118 58Q135 57 158 57M110 67Q142 64 201 66L280 63M120 75L143 73M149 76L155 75M224 76L249 76M258 71L276 69',
      copper,
      1.5,
      0.8,
    ) +
    line('M125 61L142 60M146 60h4M114 72L132 70M218 59H249M272 76H259', cream, 1.6, 0.86)
  )
}

// Just the sea and the familiar glass panes. There is no cue here for
// time of day, a visitor, the orientation of a window or a particular isle.
function glass() {
  return (
    shape('M116 20H286V54H116Z', mint, deep, 1.6) +
    fill('M118 34L282 24V42H117Z', '#c1ebd9') +
    fill('M117 40H281V53H117Z', sea) +
    line('M157 44h26M166 50h7M188 47h17M231 50h16M243 46h19M192 42h6', mint, 1.7) +
    line('M160 41H200M214 41H238M169 46H181M212 49H216M224 45H237', cream, 1.4) +
    fill('M177 21H199L174 52H153ZM203 21H208L184 52H179ZM253 21H264L241 52H226Z', paper, 0.38) +
    shape('M270 20H285V54H270Z', '#cb7b43', umber, 1.8) +
    line('M273 21V53M279 37V50', gold, 1.7) +
    line('M255 42H276', ink, 5) +
    line('M255 41H276', gold, 2.8) +
    dot(276, 42, 5, umber) +
    dot(276, 41, 3.7, gold) +
    dot(275, 40, 1.4, paper)
  )
}

function windowSeat() {
  return (
    glass() +
    line('M146 33H269M208 20V53', umber, 5.4) +
    line('M146 32H269M207 20V53', cream, 2.8) +
    line('M146 51H269', copper, 4) +
    line('M146 50H269', gold, 2) +
    shape('M113 20L171 19Q162 35 147 39Q153 44 151 55Q144 57 136 56Q122 60 110 55Z', sea, deep, 1.8) +
    line('M159 21Q157 25 143 38Q148 51 146 55M152 22L144 29M141 44L143 55M114 52Q134 54 150 50', mint, 1.5) +
    line('M120 38L149 40Q159 39 157 45', umber, 5) +
    line('M120 37L149 39Q159 38 157 45', gold, 2.8) +
    shape('M157 43L152 52L161 51Z', gold, umber, 1.4) +
    wood() +
    journal() +
    pencil()
  )
}

function longTable() {
  return (
    shape('M116 21H284V55H116Z', mint, deep, 1.7) +
    fill('M116 41H155V54H116Z', sea) +
    shape('M147 21H286V54H147Z', cream, umber, 1.7) +
    shape('M158 26H198V55H158Z', copper, umber, 1.8) +
    line('M163 33V50M194 32V53', gold, 1.6) +
    dot(178, 39, 10, umber) +
    dot(178, 39, 8, cream) +
    dot(178, 39, 6, sea) +
    line('M174 40L178 35', mint, 2.2) +
    dot(191, 49, 3.4, umber) +
    dot(191, 48, 2.2, gold) +
    shape('M202 27H283V50H202Z', sea, umber, 1.7) +
    line('M204 40H282M232 28V49', cream, 2.2) +
    line('M210 38L216 32M219 38L224 32', mint, 2) +
    line('M201 52H284', copper, 3) +
    repeat(9, (i) =>
      group(
        `translate(${145 + 16 * i} 20)`,
        shape('M0 0H16V7Q8 15 0 7Z', i % 2 ? cream : '#d55c38', umber, 1.1) +
          line('M2 6H14', paper, 1.15, 0.7),
      ),
    ) +
    group(
      'translate(260 39) rotate(5)',
      shape('M-19-9H19V10H-19Z', umber, ink, 1.5) +
        shape('M-13 4C-17-9 13-9 13 4Q0 7-13 4Z', gold, copper, 1.4) +
        line('M-8-3L-6 1M-2-5L1 0M5-4L8 0', paper, 2),
    ) +
    shape('M121 55V43Q141 37 156 42V55H150V48L126 49V55Z', gold, umber, 2.1) +
    line('M133 49V54M144 48V54', umber, 3.4) +
    wood() +
    fill('M111 62L283 60L280 70L111 74Z', cream) +
    line('M111 64L282 62M111 72L280 68', coral, 2) +
    journal() +
    pencil()
  )
}

// The pencil, leaf study and foot of the ruler belong to the sill in
// sill-art.js. Even taking a pot away can be a moment worth keeping.
// No plant, growth, engraved mark or orientation is inferred here.
function sill() {
  return (
    group('translate(0 5) scale(1 .8)', glass()) +
    group('translate(0 -20) scale(1 1.25)', wood()) +
    shape('M115 58L198 40L218 66L136 79Z', '#b46b40', umber, 1.6) +
    shape('M113 56L197 37L215 63L134 77Z', cream, umber, 1.7) +
    fill('M114 56L181 42L133 72ZM145 73L186 47L199 64Z', paper, 0.7) +
    fill('M185 40L197 37L204 48Z', gold) +
    line(
      'M143 69Q164 63 184 47M167 58Q162 46 145 52Q151 59 167 58ZM167 58Q185 55 193 59Q175 66 167 58ZM152 66Q161 70 170 65Q163 62 152 66Z',
      sea,
      1.7,
    ) +
    line('M130 60l5-1M134 63l5-1M181 65l10-2', copper, 1.6, 0.7) +
    fill('M226 74L271 69L254 55L222 63Z', umber, 0.39) +
    shape('M225 63V29Q225 21 233 21Q241 21 241 29V63Z', copper, umber, 2) +
    fill('M226 61V29Q226 22 232 22Q237 22 237 29V61Z', gold) +
    line('M228 57V29Q228 25 232 25', cream, 2) +
    dot(232, 28, 1.9, umber) +
    line('M237 34h-5M237 39h-3M237 44h-5M237 49h-3M237 54h-5', umber, 1.4) +
    shape('M217 71V66L222 61H243L249 66V71Z', copper, umber, 1.9) +
    fill('M219 66L222 62H243L247 66Z', gold) +
    line('M219 67H246', cream) +
    group('translate(5 39) rotate(-9 224 73) scale(1 .54)', pencil())
  )
}

// The tack and the border of the label stand for the act of noticing
// something on show. Don't suggest its subject, maker or provenance.
function display() {
  return (
    shape('M112 23L285 19L286 68L277 78L112 80Z', '#d38348', umber, 1.9) +
    fill('M114 25L284 21L279 68L262 75L116 77Z', '#efb268') +
    line(
      'M116 28L142 27M131 42l9-2M138 59l3 1M145 32h.7M124 69l6-2M132 72h.8M265 25l10-1M273 42h.6M260 52l5-1M266 67l5-1M266 36h1M277 71l1-1',
      cream,
      2.3,
    ) +
    line(
      'M121 57l3-1M136 50h1M149 54h1M161 28l3-1M127 62l3-1M145 73l5-1M256 31h1M280 37h.5M275 49l-4 1M276 53l2 1M269 59h.7M253 70l7-1',
      umber,
      1.9,
      0.65,
    ) +
    group(
      'rotate(4 202 51)',
      fill('M152 38L265 35L260 78H148Z', ink, 0.34) +
        shape('M148 32H257V74H148Z', sea, deep, 2.2) +
        line('M158 37H247Q247 42 253 42V64Q247 64 247 69H158Q158 64 152 64V42Q158 42 158 37Z', cream, 1.4) +
        line('M163 45H175M223 62H239M226 43H240', mint, 1.3) +
        line('M169 53q8-5 16 0t17 0t17 0t18 0M179 59q6-3 11 0t14 0t14 0', cream, 2.2) +
        dot(161, 53, 2.4, gold) +
        dot(244, 53, 2.4, gold),
    ) +
    fill('M193 38Q197 26 216 28Q238 32 223 40L205 44Z', ink, 0.34) +
    line('M203 39L207 30', ink, 4) +
    line('M203 38L207 30', cream, 1.8) +
    dot(209, 29, 11, ink) +
    dot(209, 29, 9.2, '#a73626') +
    dot(210, 27, 7.8, coral) +
    line('M206 23Q209 21 212 23', gold, 2.2) +
    dot(206, 25, 2.4, paper)
  )
}

// A printer's mark for making something by hand. The same two ink
// colours on both hands, irrespective of skin, clothes, tools or craft.
function make() {
  return (
    fill(
      'M113 50L130 34L144 39L172 22L203 29L219 19L276 32L271 39L292 53L261 68L265 77L214 70L195 80L143 69L139 76L108 63Z',
      mint,
      0.58,
    ) +
    fill('M143 62L162 38L212 40L228 30L266 47L245 59L205 69L179 59Z', sea, 0.33) +
    line('M142 30l8-3M147 76l14-2M255 28h5M272 46l11 1M225 74l8-2M123 63l8-3', sea, 1.8, 0.59) +
    group(
      'translate(2 2) rotate(14 164 50)',
      shape(
        'M131 70Q139 60 139 54Q139 46 145 43Q146 35 154 35Q157 26 166 29Q171 22 180 25L190 30C203 39 195 45 189 41L181 35Q176 34 172 45Q170 53 179 51L187 48C196 45 199 54 190 58L180 62C173 70 163 70 157 78Q150 82 131 70Z',
        paper,
        deep,
        2.4,
      ) +
        fill('M134 70L143 58L146 64L149 67L157 61L175 57L187 53L189 57L179 61Q171 68 157 77Z', mint) +
        line(
          'M145 43Q151 42 154 46L150 54M154 35Q160 33 164 39L159 49M166 29Q171 30 174 37L169 46',
          deep,
          1.8,
        ) +
        line(
          'M146 47L143 54M155 40L154 42M164 31L167 33M181 35L181 32M154 65Q159 59 171 56M166 46L164 49',
          sea,
          1.25,
        ) +
        shape('M193 37Q191 34 188 34L186 37L190 40Z', mint, sea, 1) +
        shape('M193 53Q195 49 188 50Q183 52 186 56L190 55Z', paper, sea, 1) +
        line('M136 68l5-6M140 70l5-5M145 72l3-3', sea, 1.4),
    ) +
    group(
      'translate(-5 -3) rotate(14 240 50)',
      shape(
        'M212 43Q204 44 206 38Q211 30 226 24Q234 21 241 28Q250 26 253 34Q261 34 263 42Q270 42 271 52Q272 60 278 65Q263 78 254 79L245 70C233 68 226 63 222 59L212 56C203 53 207 44 215 47L226 50Q234 52 232 46Q228 34 224 35Z',
        paper,
        deep,
        2.4,
      ) +
        fill(
          'M215 52L226 55Q238 61 243 58Q251 58 257 66L268 54L276 65L254 77L245 69Q237 67 222 58L215 55Z',
          mint,
        ) +
        line(
          'M241 28Q234 30 231 37L236 45M253 34Q246 35 242 41L247 49M263 42Q257 41 254 47L258 54',
          deep,
          1.8,
        ) +
        line('M267 52l-2-5M256 40l-2-2M243 31l-3 1M224 35l-2-3M235 53Q245 53 253 61M239 46l2 3', sea, 1.25) +
        shape('M209 40Q208 38 213 36L216 39L211 42Z', mint, sea, 1) +
        shape('M208 52Q208 48 211 48L216 49L215 54L210 53Z', paper, sea, 1) +
        line('M274 64l-4-6M271 67l-4-5M266 69l-2-3', sea, 1.4),
    ) +
    line('M196 35L192 29M202 29V23M205 56L208 62M212 53L218 58', coral, 2.4)
  )
}

const prints = { blank, window: windowSeat, table: longTable, display, make, sill }

export function foldArt(kind) {
  if (typeof kind !== 'string') return ''
  const front = kind === 'letter'
  if (!front && !Object.hasOwn(prints, kind)) return ''
  // In a narrow column, the reader can enlarge the sheet without also
  // enlarging the ink in the margins or displacing the turned corner.
  const motif = group(`rotate(${front ? 1.4 : -1.4} 200 52)`, front ? letter() : reverse(prints[kind]()))
  return `<svg class="fold-art" viewBox="0 0 400 104" width="100%" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" stroke="none" fill="none" stroke-linecap="round" stroke-linejoin="round" pointer-events="none">${margins(front)}<g class="fold-motif">${motif}</g></svg>`
}

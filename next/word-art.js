// Printed on the original sheet. The emblems are tools of a practice,
// never portraits of a completed piece. The folds and the slip only refer
// to the sheet in my hands. No lookups of a person's life or possessions.
const ink = '#40303d'
const milk = '#fff9da'
const gold = '#f8bd57'
const coral = '#d4543c'
const teal = '#326567'
const turquoise = '#75c1b2'
const blue = '#45627d'
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('')
const path = (d, fill, stroke, weight = 2) =>
  `<path d="${d}" fill="${fill ?? 'none'}"${stroke ? ` stroke="${stroke}" stroke-width="${weight}"` : ''}/>`
const draw = (d, fill, weight = 2.4) => path(d, fill, ink, weight)
const line = (d, c = ink, w = 2) => path(d, null, c, w)
const dot = (x, y, r, fill, stroke, w = 2) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill ?? 'none'}"${stroke ? ` stroke="${stroke}" stroke-width="${w}"` : ''}/>`
const group = (transform, art) => `<g transform="${transform}">${art}</g>`
const fade = (opacity, art) => `<g opacity="${opacity}">${art}</g>`
const star = (x, y, s, c = milk) =>
  group(`translate(${x} ${y}) scale(${s})`, path('M0-9Q1-1 7 0Q1 1 0 9Q-1 1-7 0Q-1-1 0-9Z', c))

function hammer() {
  const section =
    dot(-9, 8, 19, '#975139', ink, 2.6) +
    dot(-9, 8, 15, '#fbc473', '#602e2b', 1.5) +
    line(
      'M-21 8C-21-1-11-5-4-1C4 3 3 13-3 17C-10 23-22 16-21 8ZM-14 3C-7-1 1 7-4 12C-11 20-20 8-13 6Q-8 2-7 8Q-6 13-11 9M-24 18l7-5',
      '#a35937',
      1.5,
    )
  const tool =
    draw('M-5-8V23Q0 28 5 23V-8Z', '#d67e3e') +
    line('M-2 0V21', '#ffc866', 2.4) +
    draw('M-19-21h7l2 3 3-3H4Q16-21 20-10Q13-15 6-10L4-7H-6L-10-10L-13-7H-19Z', blue) +
    line('M-16-17H-12M-5-18H5Q10-18 13-16', '#bcd4dc', 2.7)
  return section + group('translate(6 -3) rotate(40)', tool)
}

function sprout() {
  return (
    line('M-3 17Q-6-2 8-14M-4 8Q-7-1-17-5', ink, 3.4) +
    draw('M3-5Q-2-26 26-28C27-12 21-4 3-5Z', '#598c49') +
    path('M4-7Q2-21 23-26Q13-17 4-7', '#b5c05a') +
    draw('M-8 3C-24 8-28-9-29-15Q-6-16-8 3Z', '#80a852') +
    path('M-10 0Q-22 1-27-13Q-19-7-10 0', '#ccd15d') +
    line('M-3 2Q6-9 18-19M-6 4L-21-7', ink, 1.9) +
    draw('M-18 20C-18 12-4 8 6 18C-1 29-19 30-18 20Z', '#a55232') +
    path('M-14 21Q-12 13 2 18Q-10 20-14 21Z', gold) +
    draw('M9 15Q6 6 20 4Q24 14 9 15Z', '#e3944f', 2) +
    line('M-18-21l-1-5M-10-19l2-6M23-3l4 2M6 25l3-3', coral, 2)
  )
}

function whisk() {
  const wires = 'M-2 3C-10-2-19-20-6-26C12-34 20-12 3 3Z'
  let wheat = line('M3 25Q20-2 14-22', '#854128', 2.7)
  for (let i = 0; i < 3; i++) {
    wheat += group(
      `translate(${13 - i} ${-8 + i * 11}) rotate(${i * 10})`,
      draw('M1 0Q-6-1-7-11Q2-9 1 0ZM4 0Q5-9 13-11Q13-3 4 0Z', gold, 1.7),
    )
  }
  return (
    wheat +
    group(
      'translate(-10 -1) rotate(25)',
      draw(wires, milk) +
        line('M1 3C-2-3-9-21 0-27C5-26 7-12 1 3M-8-22Q-11-13-5-7', teal, 1.9) +
        draw('M-5 3H5V26Q0 29-5 26Z', coral) +
        line('M-2 11V23', '#ffac77', 2) +
        draw('M-5 4H5V9H-5Z', '#627c90', 2),
    )
  )
}

function camera() {
  return (
    draw('M-26-13H-11L-6-20H6L10-13H26V16Q26 21 20 21H-20Q-26 21-26 16Z', blue) +
    draw('M-22-18H-15V-13H-22Z', coral, 2) +
    draw('M-26-13H-11L-6-20H6L10-13H26V-3H-26Z', milk) +
    line('M-22 3V14M-18 4V16M17 4V15M21 4V14', '#7296ae', 1.5) +
    dot(0, 5, 15, '#e7e6cd', ink, 2.6) +
    dot(0, 5, 11, ink) +
    dot(0, 5, 7, teal) +
    path('M-7 6Q-3 11 5 6Q1 15-7 6Z', turquoise) +
    dot(-4, 1, 3.2, '#fffdf1') +
    dot(5, 4, 1.4, milk) +
    line('M-4-15H4', ink, 3) +
    line('M15-8H21', coral, 4)
  )
}

function palette() {
  const body =
    'M-16 18C-27 14-31 5-25-7C-17-27 13-31 23-11C27-3 23 0 17 2C8 5 4 12 11 15C19 19 12 27 1 26Q-8 26-16 18Z'
  const colors = [
    [-18, 2, coral],
    [-10, -11, gold],
    [5, -15, turquoise],
    [0, 16, blue],
  ]
  const brush =
    draw('M-3 16Q-3-4-1-22Q0-27 2-22L4 16Z', '#e48649', 2.2) +
    draw('M-3-9H3V1H-3Z', gold, 2) +
    draw('M-3-9Q-9-15 2-27Q1-22 5-18Q8-12 3-9Z', ink, 2.2) +
    path('M-3-13Q-4-18 1-23L2-19Q4-15-3-13', coral)
  return (
    draw(body, milk) +
    path('M-22 9Q-12 20 10 19Q7 25-2 24Q-15 21-22 9Z', '#e4bc7a') +
    dot(-8, 4, 4.2, '#ca8851', ink, 1.8) +
    colors.map(([x, y, c]) => dot(x, y, 4.4, c, ink, 1.4)).join('') +
    group('translate(14 12) rotate(31)', brush)
  )
}

function feather() {
  return (
    draw('M-15 15C-15-5-5-22 22-28C24-24 25-17 21-11L16-8L21-8C17 8 6 16-15 15Z', teal) +
    path('M-13 12Q-11-17 20-25Q1-8-13 12Z', turquoise) +
    line('M-9 3l4-11m2 4l3-10M1 6l10-5M8-3l6-4', milk, 1.7) +
    line('M-24 27Q-12 8 13-16', ink, 3.5) +
    draw('M-24 27L-20 17L-15 21Z', gold, 1.5) +
    path('M10 26Q3 23 11 13Q20 25 10 26Z', ink) +
    dot(19, 24, 1.8, ink)
  )
}

function terminal() {
  return (
    draw('M-27-18Q-27-23-21-23H21Q27-23 27-18V12Q27 17 22 17H-22Q-27 17-27 12Z', blue) +
    draw('M-22-18H22V9H-22Z', '#1f424c', 2) +
    line('M-11-10l-6 6 6 5M11-10l6 6-6 5', milk, 3.3) +
    line('M4-13L-3 4', turquoise, 3.7) +
    dot(18, 13, 1.9, gold) +
    draw('M-6 17H6L9 24H-9Z', blue, 2) +
    line('M-13 25H13', ink, 4)
  )
}

function compass() {
  return (
    dot(0, -23, 5, gold, ink, 2.4) +
    dot(0, 3, 23, '#db9047', ink, 2.5) +
    dot(0, 3, 19, milk, '#804635') +
    times(12, (i) => group(`translate(0 3) rotate(${i * 30})`, line('M0-17V-14', teal, 1.8))) +
    group(
      'translate(0 3) rotate(29)',
      draw('M0-18L6 1L0 18L-6-1Z', teal) + path('M0-15L5 0L-5-1Z', coral) + dot(0, 0, 2.8, gold, ink, 1.5),
    )
  )
}

function microphone() {
  return (
    line('M-18-6V0C-18 23 18 23 18 0V-6M0 17V24M-11 25H11', ink, 4) +
    draw('M-12 0V-14C-12-31 12-31 12-14V0C12 15-12 15-12 0Z', coral, 2.6) +
    path('M-9-3V-16Q-8-22 0-24V7Q-8 6-9-3Z', '#ed8760') +
    line('M-10-15H-4M10-15H4M-11-8H-4M4-8H11M-10-1H-4M4-1H10', ink, 2.7) +
    line('M-23-18v14M-28-14v7M23-18v14M28-14v7', teal, 2.6)
  )
}

function moon() {
  return (
    draw('M8-24C-28-34-36 15-5 22Q17 28 24 2C8 13-11-11 8-24Z', '#f6bd56') +
    path('M1-22Q-24-10-12 13Q-33-14 1-22Z', milk) +
    star(15, -13, 1.2) +
    star(23, -23, 0.49) +
    star(-19, 23, 0.67) +
    dot(4, 27, 1.5, milk)
  )
}

function shoe() {
  const side = 'M-26 6Q-23-8-19-17Q-14-20-12-16Q-9-10-6-12L0-18Q5-20 8-13L14-3Q28 0 27 11L21 16H-22Z'
  return (
    draw(side, coral) +
    path('M-21 5L-16-9L-9-4L-2-5L1 4L-2 11L-16 10Z', '#eb8955') +
    line('M-20 0L-14 2L-7-3M-10 11L-8 4L-4 4', milk, 2.4) +
    draw('M-26 6Q15 14 25 5L27 13Q19 24-27 14Z', milk) +
    line('M-4-10L5-14M1-5L8-9M6 0L13-4', ink, 3.7) +
    line('M-4-10L5-14M1-5L8-9M6 0L13-4', milk, 1.6) +
    line('M-25-24H-11M-20-20H-9', teal, 2)
  )
}

function book() {
  return (
    draw('M-27-15Q-15-20 0-12Q15-20 27-15V20Q15 17 0 25Q-15 17-27 20Z', teal) +
    draw('M-23-20Q-7-21 0-14Q7-23 23-20V15Q9 13 0 20Q-8 13-23 15Z', milk) +
    line('M0-13V18', ink, 2.1) +
    line('M-18-9l12 3M-18-3l11 3M-18 4l8 1M7 0l10-3M7 6l10-3', teal, 1.6) +
    draw('M10-18L16-20V-8L13-11L10-8Z', coral, 1.5)
  )
}

// The tiny pictures share an ivory perforation and a registration mark.
const stamps = {
  木工: [hammer, '#ad5032', '#ffda86'],
  种植: [sprout, '#517643', '#ffde85'],
  烹饪: [whisk, '#ad5032', '#ffda86'],
  摄影: [camera, '#4c6986', '#ffc67a'],
  绘画: [palette, '#216d69', '#99d4bf'],
  写作: [feather, '#b45234', '#ffd78f'],
  编程: [terminal, '#38716f', '#b3dcc9'],
  航海: [compass, '#4c6986', '#91d4c2'],
  音乐: [microphone, '#a84839', '#ffdf90'],
  天文: [moon, '#553955', '#435574'],
  运动: [shoe, '#39716c', '#a7dacd'],
  阅读: [book, '#73556d', '#f4bf8c'],
}
function serration(n, x, y) {
  // each bite is 8 units long
  return `q${4 * x - 3 * y} ${4 * y + 3 * x} ${8 * x} ${8 * y}`.repeat(n)
}
const paperEdge =
  'M0 0' + serration(10, 1, 0) + serration(12, 0, 1) + serration(10, -1, 0) + serration(12, 0, -1) + 'Z'
function postage(theme, source) {
  const [image, colour, sky] = stamps[theme]
  const tilt = (source % 9) - 4
  const rim = path('M-35-42H35V42H-35Z', colour) + path('M-31-37H31V33H-31Z', sky)
  const horizon = fade(0.25, path('M-31 14Q-12 4 0 14T31 13V33H-31Z', colour))
  const glint = theme === '天文' ? '' : star(19, -27, 0.68) + star(-23, -17, 0.55) + dot(-19, -25, 1.6, milk)
  const base = line('M-27 37H-7M7 37H27', milk, 1.5) + path('M-4 37L0 34L4 37L0 40Z', milk)
  return `<g class="word-stamp" transform="translate(77 70) rotate(${tilt})">
  ${fade(0.22, group('translate(-39 -45)', path(paperEdge, ink)))}${group('translate(-40 -48)', path(paperEdge, milk, '#8b6645', 0.65))}
  ${rim}${horizon}${glint}${group('translate(0 -2)', image())}${base}</g>`
}

// The lighthouse postmark moves with the paper, not the UI. Its slight
// misregistration and the tilt of the stamp stay put on a second reading.
function postmark(source) {
  const c = ['#306267', '#225574', '#365878', '#216965', '#4b596f'][source % 5]
  const rim = dot(0, 0, 43, null, c, 2.7) + dot(0, 0, 39, null, c, 1.3) + dot(0, 0, 29, null, c, 1.7)
  const seal =
    rim +
    times(2, (i) =>
      group(
        `rotate(${i * 180})`,
        line('M-24-25Q0-45 24-25', c, 1.5) +
          times(9, (j) => group(`rotate(${j * 9 - 36})`, line('M0-36V-33', c, 1.4))),
      ),
    ) +
    star(-34, 0, 0.82, c) +
    star(34, 0, 0.82, c) +
    dot(-33, -11, 1.6, c) +
    dot(33, 11, 1.6, c) +
    dot(-33, 11, 1.6, c) +
    dot(33, -11, 1.6, c)
  const beam = line('M-21-17L-11-15M10-15L19-19M-22-9L-11-12M11-12L22-9', c, 1.9)
  const lighthouse =
    path('M-10 10L-6-11H6L10 10ZM-7-11V-16H7V-11Z', milk, c, 2) +
    path('M-10-16L0-24L10-16ZM-7 4L7-2L6-7L-6-2ZM-21 11L-12 6L-4 8L-1 7V4H2V8L8 6L21 11Z', c) +
    line('M-8-11H8M0-15V-12M0-24V-26', c, 2) +
    line('M-21 15Q-17 12-12 15T-2 15T8 15T19 15M-16 20Q-12 17-8 20T1 20T10 20T16 20', c, 2)
  const waves = times(4, (i) => line(`M-85 ${i * 7 - 28}c14-4 20 13 32 8q10-5 23 4`, c, 1.8))
  return `<g class="word-postmark" transform="translate(400 70) rotate(${-7 - (source % 13)})">
    ${fade(0.18, group('translate(-1 1)', rim))}${fade(0.93, seal + beam + lighthouse)}${fade(0.82, waves)}</g>`
}

const sun = '#f39253'
// A printed coast continues under the fold, independent of time and weather.
function coast() {
  const sky = path(
    'M120 96L141 76L129 80L152 53L139 58Q180 23 222 30L217 27Q262 21 291 40L288 35L337 69L322 67L335 78L313 102Q236 134 163 105Z',
    '#9bcfc7',
  )
  const clouds = path(
    'M150 61Q152 54 162 55Q167 42 178 47Q187 48 190 56L210 60ZM260 58Q270 51 284 53Q290 47 297 53L312 58Z',
    '#fff1c8',
  )
  const rays = times(13, (i) =>
    group(`translate(217 61) rotate(${i * 15 - 90})`, line('M0-26V-31', '#fff3c4', 1.5)),
  )
  const mountain =
    path('M126 73L152 58L171 70L185 65L223 76L255 62L270 65L291 53L335 78L306 96L172 101Z', '#75a398') +
    path('M143 79L166 67L194 73L222 82L263 68L293 71L315 62L339 76L297 88L167 99Z', teal) +
    path('M203 72L218 65L241 73L248 71L275 82L213 86Z', '#d59059')
  const sea =
    path(
      'M122 80Q136 78 175 79L235 77Q281 79 328 78L313 91L323 90L306 101L310 102Q239 133 157 103L161 101L131 91L145 90Z',
      '#569d9e',
    ) +
    path('M142 87L223 84L269 88L308 84L290 91L302 93L282 106L259 103L249 112L185 107L148 94Z', '#397881') +
    line('M186 79H230M209 84H245M190 89H219M213 94H234M206 100H222M194 105H213', '#ffdf8b', 3.5) +
    line(
      'M157 82H170M188 84H196M263 83H287M245 96H263M276 95H284M249 109H261M171 98H184M153 89H165',
      milk,
      1.7,
    )
  const gulls = line(
    'M246 41Q256 38 263 47Q266 35 283 33M159 36Q166 35 173 42Q177 33 185 32M284 48L290 50L296 45',
    teal,
    2.8,
  )
  return (
    sky +
    rays +
    clouds +
    dot(217, 61, 22, sun) +
    line('M208 47Q217 41 225 47', '#ffd18a', 2) +
    mountain +
    sea +
    gulls
  )
}

function clipping() {
  const edge =
    'M0 3L63 1L65 2L178 0L176 6L179 9L177 14L180 22L176 26L179 35L131 34L127 36L2 36L4 31L1 27L3 24L0 19L2 12L0 9Z'
  const quote = path(
    'M11 24Q10 14 22 9L22 12Q16 14 16 18C25 17 21 30 13 26Z M23 24Q22 14 34 9L34 12Q28 14 28 18C37 17 33 30 25 26Z',
    coral,
  )
  const clip = 'M-3 11V-1Q-3-5 0-5Q3-5 3-1V15C3 22-8 22-8 15V-5C-8-14 8-14 8-5V5'
  return `<g class="word-slip" transform="translate(141 77) rotate(-3 89 18)">
   <g class="word-inlay">
    ${fade(0.26, group('translate(0 3)', path(edge, '#8a5131')))}
    ${path(edge, '#ffc85f', '#ab622d', 0.8)}
    ${path('M2 4L175 1L174 14L176 30L131 31L2 32L4 23L2 17Z', '#ffed9e')}
    ${group('translate(15 0)', quote)}${group('translate(174 35) rotate(180)', quote)}
    ${line('M55 17L94 16M103 16H129', teal, 2.5)}
    ${line('M47 24Q89 22 133 24', '#dd9452', 2)}
    ${group('translate(17 8) rotate(19)', line(clip, teal, 3.8) + line(clip, '#b1e1cb', 1.5))}
   </g></g>`
}

// The top flap leaves the same crease on both sides of this particular invitation.
function creaseAt(source) {
  const x = 223 + (source % 29),
    y = 79 + (source % 7)
  return `M10 11L${x - 13} ${y}Q${x} ${y + 5} ${x + 13} ${y}L470 10`
}
const openStock = 'M7 8L196 5L382 7L472 9L473 111L446 135L318 134L132 137L7 135Z'
const closedStock = 'M10 11L241 6L470 10L467 132L309 131L11 133Z'
function inks(id, source, flap) {
  const gradient = (key, colors) => {
    const stops = colors
      .map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`)
      .join('')
    return `<linearGradient id="${id}-${key}" x2=".1" y2="1">${stops}</linearGradient>`
  }
  return `<defs>
   ${gradient('front', ['#fff8dd', '#ffecc9', '#f6dca7'])}
   ${gradient('lining', ['#b5895c', '#dbb17f', '#eac994'])}
   ${gradient('page', ['#fffbde', '#ffe9bf', '#ffedc3', '#fffbdf'])}
   <clipPath id="${id}-fold">${path(flap, ink)}</clipPath>
   <filter id="${id}-noise" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="${source % 43}" stitchTiles="stitch"/>
    <feColorMatrix type="saturate" values="0"/>
   </filter>
   <pattern id="${id}-grain" width="84" height="61" patternUnits="userSpaceOnUse">
    <rect width="84" height="61" filter="url(#${id}-noise)"/>
    ${fade(0.34, line('M7 9l5-2M32 21h8M47 3l5 3M51 23l2-2M2 32h2M28 31l6-3M73 17l-2 1M74 42l-7 3M5 57l3-1M11 47l5-2M52 55l-6 1M49 36l-2 2M76 2l4 1', '#543634', 1))}
   </pattern>
 </defs>`
}

function border(y, turned = false) {
  return group(
    `translate(19 ${y})`,
    [coral, teal]
      .map((c, k) =>
        path(
          times(turned && k === 1 ? 12 : 13, (i) => `M${k * 17 + i * 34} 0l3-4h11l-3 4Z`),
          c,
        ),
      )
      .join(''),
  )
}
function foldedPaper(id, flap, crease) {
  const back =
    path(closedStock, `url(#${id}-lining)`) +
    path('M11 133L226 46Q238 39 251 46L467 132Z', `url(#${id}-front)`, '#c8945e', 1.4)
  const top =
    fade(0.28, group('translate(0 7)', path(flap, '#774a39'))) +
    path(flap, `url(#${id}-front)`, '#c99d74', 1) +
    `<g clip-path="url(#${id}-fold)">${coast()}${group('translate(0 -2)', line(crease, milk, 2.1))}</g>`
  return `<g class="word-flap">${back}${top}</g>`
}
function unfoldedPaper(id, crease) {
  const sheet = path(openStock, `url(#${id}-page)`)
  const turn =
    fade(0.3, path('M444 108L446 135L473 111Z', '#865336')) +
    path('M450 108Q452 122 446 135L473 111Z', '#f6d28e', '#be8151', 1) +
    line('M451 109L468 111', milk, 2)
  return `<g class="word-open">${sheet}${coast()}
   ${fade(0.24, line(crease, '#9e633f', 1.5))}
   <g class="word-light">${group('translate(0 2)', line(crease, milk, 1.8))}</g>
   ${turn}</g>`
}

let serial = 0
const escapeLabel = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll("'", '&#39;')
// source is the original publication or invitation. The caller confirms the selected
// excerpt was read. Omit id for a fresh namespace or pass one unique to this copy.
export function wordArt(state, options = {}) {
  const { theme, source, open = false, quoted = false } = state ?? {}
  if (
    typeof theme !== 'string' ||
    !Object.hasOwn(stamps, theme) ||
    !Number.isSafeInteger(source) ||
    source <= 0 ||
    typeof open !== 'boolean' ||
    typeof quoted !== 'boolean'
  )
    return ''
  const { id, label } = options ?? {}
  const ns =
    id == null
      ? 'wa-auto-' + ++serial
      : 'wa-id-' + Array.from(String(id), (c) => c.codePointAt(0).toString(36)).join('-')
  const title = label ?? theme + '题签，' + (open ? '摊开' : '合起') + '的约纸' + (quoted ? '，夹着摘句' : '')
  const edge = open ? openStock : closedStock
  const crease = creaseAt(source)
  const flap = crease + 'L241 6Z'
  return `<svg class="word-art" data-fold="${open ? 'open' : 'closed'}" data-quoted="${quoted}" data-theme="${theme}"
    viewBox="0 0 480 144" width="480" height="144" xmlns="http://www.w3.org/2000/svg"
    focusable="false" ${title ? `role="img" aria-label="${escapeLabel(title)}"` : 'aria-hidden="true"'} stroke-linecap="round" stroke-linejoin="round">
    ${inks(ns, source, flap)}
    ${fade(0.23, group('translate(1 4)', path(edge, '#844937')))}
    ${open ? unfoldedPaper(ns, crease) : foldedPaper(ns, flap, crease)}
    ${border(open ? 16 : 20)}${border(open ? 132 : 128, open)}
    ${line(edge, '#aa794d', 1.25)}
    ${postage(theme, source)}${postmark(source)}${quoted ? clipping() : ''}
    ${fade(0.24, path(edge, `url(#${ns}-grain)`))}
  </svg>`
}

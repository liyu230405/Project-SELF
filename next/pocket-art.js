import { INTERESTS, practice } from './life.js'
import { publicPiece } from './shelf-item.js'
import { shelfItem } from './shelf-art.js'

// Little spot illustrations on the paper of the journal. Hard ink outside,
// thin broken highlights inside. No paint servers, ids or filters to share
// between the many copies of an object that can sit on a single page.
const ink = '#4d3735',
  bark = '#733f32',
  umber = '#a45e36',
  ochre = '#e7a149',
  gold = '#ffcd70',
  cream = '#fff2c6',
  paper = '#fffced',
  red = '#d74b36',
  sea = '#237d83',
  deep = '#23495c',
  foam = '#a1e3d6'
const fill = (d, color, opacity = 1) => `<path d="${d}" fill="${color}" opacity="${opacity}"/>`
const line = (d, color, width = 1.35, opacity = 1) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" opacity="${opacity}"/>`
const shape = (d, color, edge = ink, width = 2.1) =>
  `<path d="${d}" fill="${color}" stroke="${edge}" stroke-width="${width}"/>`
const oval = (x, y, rx, ry, color, opacity = 1) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}" opacity="${opacity}"/>`
const dot = (x, y, r, color) => oval(x, y, r, r, color)
const group = (transform, body) => `<g transform="${transform}">${body}</g>`
const turn = (angle, body) => group(`rotate(${angle} 48 48)`, body)
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')

// Small pools of watery pigment at the bottom of each drawing.
function shadow(x, y, w, h) {
  return group(
    `translate(${x} ${y}) scale(${w / 30} ${h / 6})`,
    fill('M-30 1Q-27-4-9-4L-12-5Q10-7 26-2L24-1Q37 2 23 4Q7 7-22 4L-17 3Z', '#805440', 0.14) +
      oval(0, 0, 23, 3.5, '#633f35', 0.16),
  )
}

// Broken nib marks. Stipple only the painted part of an object, never
// the empty paper around it. The marks remain the same after a reload.
function flecks(x, y, angle = 0) {
  return group(
    `translate(${x} ${y}) rotate(${angle})`,
    line('M0 0h.4M4 2l2-.3M6-4h.2M12-2h.8M14-1h.1M16 4h.3M21-4h.1M27 0l1-.3', bark, 1.3, 0.34) +
      line('M2-2h.1M8 3l.9-.1M13 1h.2M17-3h.4M20 0l3-.2M24 3h.3M26-1h.1', paper, 1.5, 0.74),
  )
}

// A short grainy wash across the flat planes of the paper, wood and
// painted enamel. Separate the light and dark fibres to leave dry gaps.
function wash(x, y, angle = 0) {
  return group(
    `translate(${x} ${y}) rotate(${angle})`,
    fill('M1 2L8-2L6 0L18-4L17-2L30-4L24 1L26 1L15 4L17 2L6 5L10 2Z', bark, 0.06) +
      line(
        'M1 3h.1M4 1l3-1M8-3h.1M9 4l2-1M12-2h.1M16 4h.2M19-2h.1M23-5h.2M25-2l1-.4M28 0h.1',
        ink,
        1.1,
        0.16,
      ) +
      line(
        'M2 0h.1M6 3h.2M8 2l2-.5M12 1h.2M15-3h.6M18 1l4-1M19-4h.2M23 2h.1M24-3l2-.6M28-2h.2',
        paper,
        1.3,
        0.34,
      ),
  )
}

function pine() {
  const log = 'M14 39L58 16Q67 11 76 22Q88 33 84 48L81 54L39 80Z'
  return (
    shadow(46, 76, 34, 8) +
    shape(log, '#bf7240') +
    fill('M15 40L59 17Q69 13 76 24L32 49ZM34 49L69 32L74 32L42 54Z', ochre) +
    fill('M43 62L83 36Q86 48 80 53L40 77Z', '#814332') +
    line('M24 39L42 29M34 39L55 28L64 22M36 56L70 37M50 61L62 53M70 50L80 44', bark, 2) +
    line('M19 39L56 19M33 43L51 34M70 26L52 39M43 58L65 45M50 65L56 61', gold, 2.3) +
    shape('M60 26L62 20L56 16L57 11Q63 8 67 12L68 22L73 23', '#aa6037', bark, 1.6) +
    line('M59 13L63 12M66 21L65 16', gold, 2) +
    shape('M12 42C23 29 47 44 46 65C47 83 31 88 18 77Q3 61 12 42Z', '#f8bc63') +
    fill('M12 51Q16 36 29 43L22 47Q34 46 37 57L13 65Z', cream, 0.7) +
    line(
      'M18 71C1 44 26 29 40 56C53 81 26 87 19 66C12 50 24 42 34 56Q43 75 30 72Q20 69 23 57Q27 53 30 61L29 65M14 46L23 54M41 74L34 68',
      umber,
      1.7,
    ) +
    line('M12 54Q13 39 26 40M22 75Q31 82 38 76', cream, 1.8) +
    flecks(41, 48, -29) +
    wash(47, 58, -25)
  )
}

function whale() {
  const tail = 'M43 86Q35 60 37 47C37 35 16 40 11 12Q32 10 48 25Q60 9 84 11C80 37 60 32 59 46Q57 69 52 86Z'
  return (
    shadow(36, 85, 20, 4) +
    group(
      'translate(-5 5) rotate(16 48 48)',
      fill(tail, bark) +
        group(
          'translate(-1 -3)',
          shape(tail, gold) +
            fill('M16 15Q41 13 47 34Q39 22 23 20ZM41 45L47 63L52 40L61 29L56 43L46 80Z', cream) +
            fill(
              'M18 23Q39 31 42 40L46 85L43 85Q36 60 38 46Q39 38 28 34ZM48 29Q58 24 76 19Q74 25 64 30L56 39Q61 34 60 43L52 85H48L53 43Q55 34 68 25Z',
              '#d78839',
            ) +
            line('M20 17Q38 19 44 30M43 45L45 60M47 74L47 79M53 33Q60 23 77 17M56 49L54 61', paper, 1.8) +
            line('M25 25Q40 29 43 38M48 26L48 40M57 31L71 24M40 54L43 67M52 48L49 80', umber, 1) +
            fill(
              'M22 22Q30 19 34 25T43 29Q39 34 32 28T22 22ZM53 29Q61 20 67 22T77 19Q71 25 66 25T53 29Z',
              sea,
            ) +
            dot(39, 24, 1.5, paper) +
            dot(58, 20, 1.6, paper) +
            line('M40 45Q48 48 58 45M41 49Q49 52 57 49', sea, 2.6) +
            line('M40 44L47 45M41 48L45 49', foam, 1) +
            wash(48, 50, 94),
        ),
    )
  )
}

// Raking light on one edge of each twist. Inked separately from the
// two ends of the strand, so the broken strokes turn with the fibres.
function rope(d, twist) {
  return (
    line(d, ink, 11) +
    line(d, '#af6636', 8.2) +
    line(d, '#e5ac5d', 6.5) +
    group('translate(-1 -1)', line(d, '#ffcd7d', 4.3)) +
    group('translate(-.8 -.6)', line(twist, cream, 2.4, 0.91)) +
    line(twist, '#96522f', 1.7)
  )
}

function cable() {
  return (
    shadow(46, 78, 37, 9) +
    rope(
      'M47 40Q31 41 35 51C39 65 66 56 62 40C56 19 20 26 22 48C22 80 79 70 73 39C67 5 9 13 11 48C11 84 58 83 75 65Q83 58 84 39',
      'M46 44Q43 40 43 37M40 45L35 40M38 49L31 48M42 53L36 58M48 54L46 61M54 52L56 58M58 47L64 50M58 42L65 41M54 36L60 32M48 32L49 26M41 33L38 26M34 34L30 29M29 38L23 35M26 44L19 43M26 50L19 53M29 56L23 60M33 60L30 66M40 62L38 69M47 62L49 69M55 61L59 66M62 57L68 61M67 51L74 54M69 45L77 45M68 38L75 36M65 31L71 27M59 26L63 20M53 22L54 16M45 21L44 14M38 22L35 15M31 24L26 18M24 28L18 23M19 33L13 30M15 41L8 38M15 47L8 47M16 54L9 57M19 60L14 64M24 66L20 72M30 70L28 77M37 72L36 79M44 73L46 81M52 72L55 79M59 71L64 76M66 67L71 72M72 62L78 66M76 56L83 58M79 49L86 51M80 42L87 44',
    ) +
    line('M80 35L79 28M84 33L86 25M87 34L90 31M84 28L82 23', umber, 2.4) +
    line('M81 32L81 27M86 29L87 27', gold, 1.8) +
    shape('M79 39L79 33L89 34L89 41Z', '#4f9691', deep, 1.6) +
    line('M81 35L87 36', foam, 1.3) +
    line('M19 62L14 63L10 62M54 72Q60 74 64 69M29 24L30 19', bark, 1, 0.78) +
    line(
      'M16 32L16 31M21 24L25 21M43 18H45M63 26L64 27M66 29L68 32M25 37L28 34M44 28L48 28M49 41L48 41M26 58L28 60M41 66L45 66M58 64L62 61M54 75L57 74M20 66L24 69M78 57L81 52',
      cream,
      1.4,
    )
  )
}

function knot() {
  return (
    shadow(47, 80, 30, 6) +
    turn(
      -9,
      rope(
        'M29 75C42 69 52 52 61 45Q87 27 71 19C53 9 52 32 48 45C44 22 31 10 18 21C1 37 34 42 43 49Q65 67 73 73',
        'M35 66L37 74M41 61L43 68M47 55L48 62M60 41L62 48M65 36L68 44M70 32L74 37M73 26L80 28M68 22L73 16M62 21L62 14M57 25L53 19M55 31L48 27M54 37L47 34M41 37L48 32M38 31L45 27M33 25L39 21M27 22L29 15M22 24L17 18M16 30L10 28M20 34L15 39M26 38L23 44M33 41L31 47M56 55L55 63M63 60L61 68',
      ) +
        fill('M32 46Q40 46 50 40L62 43L57 50L62 58Q46 54 43 61Z', bark, 0.36) +
        shape('M38 39Q49 42 58 38L59 53Q49 58 37 55Z', sea) +
        fill('M53 41L57 40L58 53L52 55Z', deep, 0.68) +
        line('M40 43Q50 46 57 42M39 48Q49 51 57 47M40 53L46 53', foam, 2.1) +
        line('M29 69L35 77M65 73L72 66', deep, 5.5) +
        line('M30 70L33 74M66 72L70 68', foam, 1.6) +
        line('M25 74L17 74M25 76L19 79M27 78L23 83M74 77L78 83M75 76L82 79M77 73L84 73', umber, 2.3) +
        line('M21 76L26 75M75 73L80 75', gold, 1.7) +
        line(
          'M14 25L17 21M19 20L22 18M29 18H31M38 28L42 33M24 39L30 42M54 28L55 25M58 21L60 19M69 18L71 19M75 22L76 24M64 41L67 39M56 59L61 63M38 65L42 62',
          cream,
          1.7,
        ),
    )
  )
}

function seeds() {
  const pod =
    shape('M0 0Q-4-11 6-10Q11-8 9-4Q6 0 0 0Z', '#975337', bark, 1.5) + line('M2-3Q2-8 6-8', '#ffdb89', 1.7)
  return (
    shadow(46, 81, 38, 7) +
    turn(
      -11,
      shape('M21 12L69 13L74 22L72 70L69 78L21 79L17 66L18 23Z', '#dda354') +
        fill('M20 24L68 26Q64 52 69 72L22 75Q18 54 20 24Z', '#f5ce7e') +
        fill('M26 31Q43 26 62 30L63 64L26 66Z', cream) +
        fill('M23 17H65L69 27L18 25Z', bark, 0.35) +
        shape('M21 12L69 13L70 23L21 22Z', '#f9d693', umber, 1.4) +
        line('M24 14L51 15M22 28L22 43M27 74L50 73', paper, 1.7) +
        line('M28 18H36M42 18L62 19M24 70L44 69M50 69H64M68 34L69 51', umber, 1.1) +
        fill('M27 46Q29 30 47 32Q62 35 61 53L60 61L29 62Z', '#e1df9e') +
        line('M42 58Q42 45 53 39M45 47L36 42', '#41634d', 2.2) +
        shape('M45 45Q44 33 60 32Q59 46 45 45ZM43 49Q32 51 29 40Q41 37 43 49Z', '#579454', '#356044', 1.4) +
        line('M48 42L55 36M32 42L38 45', '#d0eb8e', 1.6) +
        fill('M32 62Q43 50 57 61Z', umber) +
        group('translate(40 61) scale(.8) rotate(22)', pod) +
        flecks(33, 26) +
        wash(49, 70, 180),
    ) +
    group('translate(72 77) rotate(-17)', pod) +
    group('translate(76 81) rotate(49)', pod) +
    group('translate(63 85) rotate(-23) scale(.85)', pod)
  )
}

// Edge-on close-up of the glazed clay and saucer. No stem, scale, sun,
// moon or rim marker. Only the live sill view knows which way it faces.
function pot() {
  const tray =
    shape('M8 68Q19 60 73 63Q80 64 81 68L78 77Q66 85 25 82Q11 81 10 77Z', '#d76534', bark) +
    oval(44, 69, 35.5, 6, '#ffb25c') +
    oval(44, 69, 32, 4.6, '#95422c') +
    line('M12 73Q21 77 31 77M33 78L42 78M62 79L71 77', gold, 2.2)
  const glaze =
    shape('M13 35L72 32L66 69Q57 76 23 71Z', '#dc6137', bark) +
    fill('M16 42Q38 50 71 40L70 47Q48 54 19 49ZM58 42L71 38L65 68Q60 72 48 72Z', '#a5382c') +
    fill('M18 46L31 49L35 69L25 68ZM37 51L47 51L46 66Q37 63 37 51Z', '#ff9951', 0.94) +
    line('M21 50L24 58M26 63L27 66M29 69L44 71', gold, 1.6) +
    fill('M29 57Q35 53 42 57Q49 61 56 55Q51 65 42 61T29 57Z', cream) +
    dot(54, 52, 1.5, cream) +
    line('M27 61L36 63M40 66L46 66M54 64L60 62', gold, 1.1) +
    shape('M9 27Q31 24 77 26L75 39Q53 48 12 41Z', '#eb7740', bark) +
    fill('M10 28L75 27L64 30L63 40Q54 42 33 41L31 30L12 33Z', '#ff9954') +
    fill('M65 30L76 27L74 38L66 40Z', '#ab3c27') +
    line('M13 29Q22 27 43 28M15 39Q23 41 42 41M51 41L63 40', '#ffd088', 2) +
    line('M17 32L25 31M27 31H30', cream, 2.7) +
    flecks(33, 36) +
    wash(26, 64)
  const spade =
    shape('M73 14Q75 7 82 9Q89 11 84 20L74 40L65 36Z', '#b86c36', bark) +
    fill('M74 15Q77 8 82 11L70 36L67 35Z', gold) +
    dot(79, 15, 2, bark) +
    shape('M65 32L77 36L71 45L67 44L62 53L57 51L62 42L61 39Z', sea, deep, 1.8) +
    line('M65 35L73 38M60 48L63 43', foam, 2) +
    shape('M61 49Q74 50 70 61Q66 74 46 82Q41 69 45 55Q49 43 61 49Z', '#559c97', deep) +
    fill('M59 50L47 79Q43 65 47 55Q51 47 59 50Z', '#b2e1cb') +
    fill('M67 54Q73 66 49 79Q60 70 67 54Z', '#326676') +
    line('M53 51Q45 51 46 67M59 54L52 70', paper, 1.8)
  return shadow(47, 81, 40, 8) + tray + glaze + spade
}

function flour() {
  const jar = 'M28 23L68 22L69 29Q79 33 78 45L77 72Q77 83 49 83Q18 83 18 74L18 43Q17 34 27 29Z'
  return (
    shadow(48, 82, 36, 7) +
    shape(jar, '#b2ddd1', deep) +
    fill('M22 41Q31 36 43 42Q50 37 59 39Q66 36 74 41L73 71Q70 79 48 78Q23 78 22 73Z', paper) +
    fill(
      'M23 49Q28 39 41 45L37 46Q44 51 53 44L66 42L61 60L25 68ZM26 71Q55 72 73 58V71Q53 84 26 71Z',
      '#f9e0ae',
    ) +
    fill('M59 28Q75 34 71 46L70 66Q66 79 53 80L75 77L77 41L68 30Z', sea, 0.29) +
    line('M22 38Q22 34 29 32M22 48L22 63M68 38Q72 38 72 43M32 78Q43 80 50 79', paper, 2.4) +
    line('M29 29L66 29M26 76Q45 83 71 75', sea, 1.2, 0.65) +
    flecks(31, 71) +
    shape('M31 44Q49 48 65 43L64 67Q50 71 31 67Z', sea, deep, 1.5) +
    line('M39 65L53 49M47 56L47 51M42 61L41 54M51 57L56 56M47 62L54 61', cream, 2) +
    fill(
      'M51 52Q52 46 58 48Q56 53 51 52ZM47 55Q42 54 44 48Q49 50 47 55ZM48 58Q52 53 58 55Q55 60 48 58ZM42 61Q36 63 38 54Q42 55 42 61ZM43 64Q48 59 54 62Q50 66 43 64Z',
      gold,
    ) +
    shape('M24 15Q28 9 48 10Q69 9 72 15L71 25Q49 31 25 25Z', red, bark) +
    fill('M25 16Q32 9 59 12Q67 12 70 16Q49 20 25 16Z', '#ff9660') +
    fill('M58 18L70 16L70 25L59 26Z', '#9f3431') +
    line('M28 15Q40 12 50 13M29 20L32 20M36 20H40', cream, 1.9) +
    line(
      repeat(8, (i) => `M${30 + i * 5} 21v3`),
      bark,
      1.2,
      0.73,
    )
  )
}

function biscuit() {
  const anchor =
    'M41 29C28 22 35 8 47 8C61 7 69 22 55 29L55 33H65Q72 33 72 39Q72 45 65 45H55L55 64Q61 64 67 59Q60 55 67 50L81 47Q89 46 87 54L83 68Q80 74 75 69Q66 79 55 80L51 84Q48 88 44 84L40 80Q27 78 20 68Q15 73 12 68L8 53Q6 44 15 47L29 51Q36 55 27 59Q32 63 41 64L41 45L31 45Q24 45 24 39Q24 33 31 33H41Z'
  return (
    shadow(50, 84, 25, 4) +
    group(
      'translate(0 -2) rotate(-13 48 48)',
      group('translate(1 3)', shape(anchor, '#b26031', bark)) +
        shape(anchor, '#eba049', umber, 1.7) +
        fill(
          'M43 28C29 18 45 6 55 14Q62 19 53 27L53 36L65 35Q72 37 67 41H52L51 68Q62 69 72 59L67 55L84 50L77 59Q71 73 51 76L47 81L43 76Q29 75 18 62L12 50L27 55L23 59Q30 68 45 68L44 41H30Q24 37 31 36H44Z',
          gold,
        ) +
        dot(48, 20, 6.2, umber) +
        dot(48, 19, 4.5, bark) +
        dot(48, 20, 3.6, paper) +
        line(
          'M37 19Q39 10 50 10M44 27Q51 30 55 25M26 39Q26 35 33 35H42M44 47V61M12 51L16 62M23 66Q28 74 41 76M55 68Q66 67 72 59M70 52L81 49',
          cream,
          2.5,
        ) +
        line('M47 32L48 70M33 39H41M56 39H65M26 66Q31 72 43 72M58 72L64 69', '#ad5931', 1.7, 0.72) +
        line('M49 33V43M49 48V65M55 40H64M35 72L42 73', paper, 1.4, 0.85) +
        flecks(33, 40) +
        flecks(31, 69) +
        line('M18 54l1 .2M22 57h.2M36 16l1-.5M50 55l.4 .1M73 64l.4-.5M78 54l.1-.5M47 77l.2 .1', umber, 2.4),
    )
  )
}

// The print the player already carries when the ferry comes in. A
// scarlet tassel, the little striped light and one sail at its mooring.
function harbour() {
  const tag =
    shape('M28 17L34 12L62 12L68 17L67 86L28 86Z', '#e8a95c', bark) +
    shape('M27 15L33 10L61 10L67 15L66 84L27 84Z', cream, bark, 1.6) +
    fill('M28 16L35 11L62 11L65 15L65 80L31 79Z', paper, 0.7) +
    dot(47, 17, 4.8, ochre) +
    dot(47, 17, 3.2, bark) +
    line('M31 22V17L35 14M60 14L63 17V21', gold, 1.5)
  const coast =
    fill('M30 24L64 24L63 81H30Z', '#83cbd3') +
    fill('M30 36Q35 38 39 32Q44 25 53 31L64 28L63 59H30Z', '#fcd79d') +
    dot(54, 39, 7.6, '#f48649') +
    wash(32, 43) +
    fill('M30 32L42 30L50 31L39 34ZM48 36Q56 35 58 33L63 32L63 36Z', paper, 0.85) +
    fill('M30 46L40 44L51 49L64 42L63 55L30 54Z', '#7dada5') +
    fill('M30 51L63 51V81H30Z', sea) +
    fill('M30 52H63V62Q55 67 30 61Z', '#61bfbc') +
    fill('M30 48L42 49L49 54L53 58L30 60ZM30 71L43 73L39 75L63 77V81H30Z', deep) +
    line('M32 61H45M46 59H56M48 54H61M33 67L43 66M43 70H57M35 76H53M56 78H60', paper, 1.5) +
    line('M52 53H56M53 56H58M55 60H61M54 64L58 64', gold, 1.6) +
    line('M34 30Q36 29 38 32Q38 29 41 28M43 35L45 36L47 34', deep, 1.3)
  const light =
    shape('M33 50L36 37H41L43 52Z', paper, deep, 1.35) +
    fill('M36 39H41L42 43L35 44ZM34 48L42 47V51L34 50Z', red) +
    fill('M34 37L38 33L43 37Z', red) +
    line('M34 37H43M38 35V33M39 44V45', deep, 1.1) +
    line('M31 54L36 52L44 54', '#70b985', 2.5)
  const boat =
    fill('M46 65L53 54L53 65ZM55 56L60 65H55Z', paper) +
    fill('M43 66L62 65L59 70H48Z', deep) +
    line('M46 67H60', red, 1.6) +
    line('M50 72L60 71', foam, 1.6)
  const tassel =
    line('M46 16Q28-1 15 14Q7 21 13 31', bark, 4.4) +
    line('M46 16Q28-1 15 14Q7 21 13 31', red, 2.8) +
    shape('M10 31L16 30Q17 40 24 48L13 52Q9 45 10 31Z', red, bark, 1.6) +
    line('M13 34L15 47M16 40L19 47M17 12Q23 7 31 9', '#ff9858', 1.4) +
    line('M9 32L16 30', bark, 4.6) +
    line('M10 32L15 30', gold, 3)
  return shadow(46, 84, 24, 5) + group('translate(4 2) rotate(12 48 48)', tag + coast + light + boat + tassel)
}

// Match the meeting cut: two triangular paper folds, red cord across
// the top and down the front, an orange glint on the closed knot.
function parcel() {
  const cord = '#c93c2c'
  const wrap =
    shape('M8 39L17 28L79 28L88 36L86 70L77 78L10 76Z', '#ffecb7', bark) +
    fill('M10 38L18 29H78L72 39Z', '#fffbd0') +
    fill('M74 39L81 31L87 37L85 69L76 77Z', '#da9f62') +
    fill('M9 40L30 58L11 75ZM74 40L55 58L75 76Z', '#e7b97b') +
    fill('M18 74L59 66L62 64L74 76Z', '#f1c583') +
    line('M9 39L30 58L12 74M75 39L55 58L75 76M11 58H75M74 39L76 76M74 39L81 31', '#b57446', 1.4) +
    line('M11 39H73M13 44L28 58M56 59L70 73M18 72L31 60', '#fff9db', 1.9) +
    flecks(28, 48) +
    wash(59, 69, 184)
  const bands =
    fill('M38 39L45 28H52L46 39L46 77L38 77ZM80 35L86 35L84 71L80 74Z', '#872637') +
    fill('M39 39L45 28H51L44 39L44 76L39 76ZM81 35L85 35L83 70L81 72Z', cord) +
    fill('M14 32H83L79 36H10Z', red) +
    line('M41 73L40 40L43 35M16 33L35 33M61 33L80 33M82 43L82 63', '#ff925b', 1.6)
  const bow = 'M46 31C15 30 23 3 46 31C70 3 77 29 46 31'
  return (
    shadow(49, 78, 38, 6) +
    turn(
      -5,
      wrap +
        bands +
        line(bow, '#872637', 7.5) +
        line(bow, cord, 5.1) +
        line('M27 21Q31 15 40 25M53 24Q62 15 65 21', '#ff9058', 2.1) +
        fill('M45 28Q29 34 18 34L19 40Q34 40 45 33Q58 40 72 40L74 34Q60 35 45 28Z', cord) +
        line('M20 35Q33 35 42 31M51 31Q59 35 70 35', '#ff8759', 1.6) +
        oval(46, 32, 6.4, 5, '#8f2b2e') +
        oval(46, 30, 5.8, 4.6, '#eb5b33') +
        oval(44, 28, 2.2, 1.4, '#ffad66'),
    )
  )
}

function photoPaper() {
  return (
    shadow(49, 79, 31, 5) +
    turn(
      -12,
      shape('M18 13L77 14L78 67L62 84L20 83Z', '#dcbd88') +
        shape('M18 11L77 12L78 66Q76 74 61 81L18 81Z', paper, ink, 1.75) +
        fill('M22 16L73 16L74 64Q70 71 62 72L23 72Z', '#b4d5d9') +
        fill('M23 17L67 17L23 63ZM45 72L74 42L74 63L64 72Z', '#d5eced') +
        fill('M23 43L48 17L56 17L23 52ZM29 72L74 27L74 40L41 72Z', paper, 0.85) +
        line('M24 55L61 18M60 53L72 41', paper, 1.9) +
        fill('M62 80Q59 74 60 65Q73 68 78 65Z', '#5f7c83', 0.34) +
        shape('M61 81Q65 73 63 67Q73 69 78 66Q74 77 61 81Z', cream, bark, 1.5) +
        line('M65 69H72M22 76H39', paper, 1.65) +
        line('M22 21V16H31M72 53V60', sea, 1.1, 0.57) +
        wash(45, 68, -42),
    )
  )
}

function mist() {
  const card =
    shape('M9 22L86 21L87 76L10 77Z', '#d0a877') +
    shape('M8 20L86 19L86 74L9 75Z', paper, ink, 1.6) +
    fill('M12 24L82 23V68L13 69Z', '#accad2') +
    fill('M12 36Q26 29 39 34T68 34L82 33V52L12 56Z', '#dfdfcf')
  const fog =
    dot(60, 36, 8.4, '#fff4c3') +
    fill('M13 47Q23 33 38 41L45 43Q52 47 63 40Q74 34 82 38V52H13Z', '#83a5ae') +
    fill('M13 41Q19 38 31 46L46 50L13 53ZM58 50L72 45Q77 40 82 41V54Z', '#587c8b') +
    fill('M14 39Q35 42 45 40L73 38Q63 42 52 42L32 44ZM28 49L51 45Q66 43 81 45L53 49Z', paper, 0.76) +
    line('M14 33L31 32M37 36L53 35M47 45L65 44M44 48L75 47M17 44L29 45', paper, 1.7, 0.91) +
    line('M25 31Q28 30 30 33Q31 30 34 30M37 29L40 31L42 28', deep, 1.3) +
    wash(49, 43, -5)
  const bay =
    fill('M13 50L82 49V68L13 69Z', '#70b6bc') +
    fill('M13 51L82 49V53L37 55L15 56Z', '#cfdfd5') +
    fill('M14 64Q30 59 42 65L82 60V68L14 69Z', '#4a8493') +
    line('M13 50L32 51M18 55L27 54M44 51L79 50M37 63L52 62M16 66L28 65M61 65L77 64', paper, 1.4, 0.9) +
    line('M56 53L68 53M52 56L74 55M57 59L64 59M54 62H63', cream, 2) +
    repeat(3, (i) => line(`M${17 + i * 4} ${49 - i}v6`, deep, 1.7)) +
    line('M19 50L28 48', deep, 1.8)
  const skiff =
    line('M36 37V58M36 40L28 55M36 40L48 54', deep, 1.4) +
    fill('M37 39Q37 46 46 53L37 54Z', paper) +
    fill('M34 44V54H28Z', red) +
    fill('M24 56L51 55L46 61L29 61Z', deep) +
    line('M27 57L48 56', '#ff9954', 2) +
    line('M26 62L40 61.5M29 65H45', deep, 1.45, 0.73) +
    line('M36 39L40 38', red, 1.7)
  return shadow(48, 77, 32, 5) + turn(10, card + fog + bay + skiff)
}

function starChart() {
  const dial =
    dot(48, 49, 39, ink) +
    dot(48, 48, 37.5, ochre) +
    dot(48, 48, 35.9, cream) +
    dot(48, 48, 34.5, '#405978') +
    dot(48, 48, 32.1, '#23395c') +
    fill(
      'M18 56Q13 48 21 40L20 43Q36 31 44 35Q59 36 71 27Q79 37 77 44Q67 53 58 53L61 50Q38 52 25 67L27 62L21 64Z',
      '#486a8e',
      0.8,
    ) +
    fill('M23 52Q36 45 49 44Q62 44 76 36Q69 45 58 47L62 45Q41 47 27 57L29 54Z', '#89b4c9', 0.38) +
    line(
      'M20 43Q41 24 73 29M26 70Q45 56 79 53M36 20Q48 38 57 74M22 62Q14 44 32 28Q55 10 73 39Q85 60 55 72',
      '#8ecbd4',
      0.9,
      0.67,
    ) +
    line(
      repeat(16, (i) => {
        const a = (i * Math.PI) / 8
        const tick = (r) => [48 + Math.round(r * Math.cos(a)), 48 + Math.round(r * Math.sin(a))].join(' ')
        return 'M' + tick(i % 4 === 0 ? 27 : 31) + 'L' + tick(34)
      }),
      gold,
      1.4,
    )
  const stars =
    line('M25 50L34 44L43 48L53 38L58 48L69 43L63 57L58 48M33 63L45 61L52 66', gold, 1.4) +
    line('M25 50h.1M43 48h.2M53 38h.2M58 48h.2M69 43h.1M63 57h.1M33 63h.1M45 61h.1M52 66h.1', paper, 4.1) +
    fill('M34 34L36 42L43 44L36 46L34 53L32 46L24 44L32 42Z', gold) +
    dot(34, 44, 1.9, paper) +
    fill('M56 23A7.3 7.3 0 1 0 66 33Q57 34 56 23Z', cream) +
    line(
      'M46 28h.1M37 32h.2M50 54h.2M29 57h.1M40 71h.1M72 52h.1M60 62h.1M69 34h.1M22 38h.1M30 29h.1M41 39h.1M47 68h.1M65 60h.1',
      paper,
      1.9,
    )
  return shadow(48, 84, 27, 4) + turn(-10, dial + stars)
}

// One scallop for the two beach materials. The scalloped edge and the
// ivory ribs stay visible beneath the thin washes of the painted one.
function scallop(painted) {
  const fan =
    'M42 73Q26 64 14 51Q5 44 13 35Q12 24 23 23Q27 12 38 15Q47 6 57 14Q68 11 73 21Q84 21 84 33Q93 42 82 51Q68 65 54 73Z'
  const hinge =
    shape('M34 65L27 70L26 78L47 76L68 78L67 70L60 64Z', '#eba17c', bark) +
    fill('M29 71L38 67L42 74L28 76ZM58 67L65 71L66 76L55 74Z', cream) +
    line('M32 74L37 72M58 72L63 74', '#b66154', 1.6)
  const shell =
    shape(fan, painted ? '#ffb35a' : '#ffedcf', bark) +
    fill(
      'M12 42Q10 34 21 34Q16 31 15 34Q16 25 24 25L30 30Q23 19 37 17L41 23Q39 14 49 13Q42 17 41 28L55 20L53 50L42 64Z',
      paper,
      painted ? 0.19 : 0.91,
    ) +
    fill(
      'M13 47Q18 50 22 49L19 42L35 56Q29 46 25 33L46 58L61 40L58 55Q68 48 78 27L78 37L83 34Q89 41 80 51L53 73H41Z',
      '#e4a080',
      0.7,
    ) +
    fill('M46 68Q27 53 27 32Q34 48 46 55L52 63Q63 55 68 47Q65 56 52 70Z', '#b4c4c6', 0.61)
  const painting = painted
    ? fill('M17 34Q26 25 37 25L35 22Q49 16 61 21L72 26L69 29Q75 28 80 33L77 44L21 47Z', '#e55c39') +
      dot(50, 32, 9.8, cream) +
      fill('M14 38Q24 36 35 42T55 41Q69 30 82 38L80 49L52 70H43L20 51Z', '#319fa3') +
      fill('M21 45Q30 39 44 51Q58 61 69 48Q76 40 81 42L73 52L51 70L40 66Z', sea) +
      fill('M30 55Q40 58 50 55T70 58L51 70H44Z', deep) +
      line(
        'M17 36Q23 34 33 39T51 41Q62 32 71 36L78 37M23 46Q28 45 34 48M38 51Q45 54 51 51M59 49L68 44M47 61L57 58',
        paper,
        2.3,
      ) +
      line('M44 45L53 44M47 48L51 47M53 53L57 52', gold, 1.9) +
      flecks(36, 32)
    : line(
        'M15 36Q22 47 38 60M23 24Q25 39 42 61M38 16Q37 35 46 60M57 15Q58 33 50 58M73 22Q72 40 55 60M83 33Q79 46 61 59',
        '#c48b75',
        1.9,
      ) +
      line('M19 42Q15 39 17 36M26 28Q26 21 33 20M42 21L44 18M59 25Q61 17 66 19M74 32L78 28', paper, 3) +
      flecks(34, 33, -11)
  const ribs =
    line(
      'M15 42Q23 53 37 60M22 32Q31 50 43 65M34 24Q35 43 46 64M53 21Q56 36 49 65M68 23Q67 41 53 64M81 36Q77 48 57 63',
      paper,
      2.4,
      painted ? 0.39 : 0.99,
    ) +
    line('M26 59Q34 65 40 67M55 67L65 60M16 45L19 50', cream, 1.6) +
    shape('M39 69Q47 72 56 69L56 75Q47 78 40 75Z', '#f4bb87', umber, 1.4) +
    line('M43 73L51 73', paper, 1.6)
  return shadow(48, 77, 29, 6) + turn(-10, hinge + shell + painting + ribs)
}

function marker() {
  const stone =
    shape(
      'M11 66Q5 52 16 34Q22 19 42 15Q65 10 75 26Q88 38 86 60Q85 76 64 80Q43 86 21 77Q13 74 11 66Z',
      '#7d9093',
      '#3a4149',
    ) +
    fill('M13 55Q13 26 39 18Q62 12 72 27Q82 37 77 51Q69 67 42 70Q17 71 13 55Z', '#acbdb5') +
    fill('M14 50Q22 19 43 18Q53 15 65 22L39 25L43 28L29 30L20 47Z', '#d6d5b6') +
    fill('M11 58Q17 73 46 73Q71 68 83 47L79 63L85 56Q84 75 59 80Q29 85 14 69Z', '#526879') +
    line('M16 43Q19 34 24 30M28 25Q36 20 45 19M12 59Q14 65 19 66M64 76Q78 69 80 62', cream, 1.9, 0.81) +
    flecks(19, 58, 18) +
    flecks(51, 71, -13)
  // A route blaze, with no implied distance or route in the player's log.
  const blaze =
    fill('M31 43L57 32L52 24L74 30L62 52L60 42L35 53Z', bark, 0.54) +
    fill('M28 41L55 30L51 22L75 29L61 49L59 39L32 51Z', red) +
    line('M29 40L55 29L52 23L72 29M32 52L57 41', paper, 2.3) +
    group(
      'translate(48 58) rotate(38)',
      fill(
        'M-4-4Q-7-10-10-5Q-12 0-8 4L-3 3ZM-8 6L-3 5Q0 11-5 11Q-8 11-8 6ZM4-12Q10-17 11-10Q12-5 8-3L3-4ZM3-2L8-1Q9 4 5 5Q1 4 3-2Z',
        paper,
      ),
    )
  return shadow(47, 78, 39, 8) + stone + blaze
}

function cardstock() {
  const deck =
    shape('M10 39L54 19L86 46L86 62L41 82L9 55Z', '#e8ac63') +
    fill('M12 43L41 63L40 79L10 53Z', '#c67b43') +
    fill('M41 63L85 44V55L42 76Z', '#f8d490') +
    line('M12 50L40 75L61 66M11 44L41 69L84 50M50 73L84 58M72 59L85 53', paper, 1.8) +
    line('M13 54L40 78L78 61M13 47L40 72M45 71L83 55', umber, 1.2) +
    shape('M10 38L55 16L86 46L41 66Z', '#fff1c9', bark, 1.6) +
    shape('M8 33L57 13L85 41L39 61Z', paper, bark, 1.9) +
    fill('M16 35L57 15L81 40L70 34L75 41L43 54Z', '#fff7d9') +
    line('M11 34L38 58M47 18L56 15', cream, 1.8) +
    wash(45, 26, 21)
  const band =
    shape('M26 25L39 20L66 47L67 70L54 76L53 53Z', sea, deep, 1.6) +
    fill('M27 25L38 21L64 47L54 52Z', '#68b7ab') +
    line('M30 25L56 52V72M37 23L62 48L63 68', foam, 1.6) +
    line('M54 54L65 49', deep, 1.3) +
    line('M41 32L49 40M46 40L48 42', paper, 1.7)
  return shadow(49, 75, 38, 9) + deck + band
}

function note() {
  const sheet =
    shape('M10 18L34 26L61 16L85 25L86 79L61 71L35 81L10 72Z', '#daa365') +
    fill('M11 20L34 28L34 77L11 69Z', cream) +
    fill('M35 28L60 18L61 68L35 78Z', '#fff5d6') +
    fill('M61 18L84 26L85 76L61 68Z', paper) +
    fill('M27 26L34 28L34 77L25 74L29 60ZM36 30L41 28L39 73L35 77Z', '#dfa455', 0.49) +
    line('M34 27L35 80M61 17V70', umber, 1.45) +
    line('M13 23L28 28M38 29L57 22M63 25V66M13 34V66', paper, 1.8)
  const writing =
    line(
      'M16 35L21 37L22 36L28 39M16 43L24 45L27 47M16 50L21 52M40 37L48 34L51 34L55 32M40 44L45 43L46 41L55 39M40 51L50 47L54 47M40 58L46 56M67 33L73 35L78 36M67 40L77 43M67 47L72 49',
      '#496069',
      2.2,
    ) +
    line('M16 61L23 63M41 67L49 64M67 66L79 70', '#e4a652', 1.6) +
    wash(30, 34, 88)
  const stamp =
    shape(
      'M68 55Q70 51 73 53Q79 51 80 56Q84 61 79 64Q78 68 72 66Q68 67 67 62Q64 58 68 55Z',
      red,
      '#92362f',
      1.4,
    ) + line('M69 61Q73 57 76 61L79 59M69 56L71 55', cream, 1.75)
  return shadow(48, 76, 39, 7) + turn(-6, sheet + writing + stamp)
}

function indexTab(y, color) {
  return group(
    `translate(56 ${y})`,
    shape('M0 0L12 0Q17 0 17 5V12Q17 15 12 15H0Z', color, ink, 1.6) + line('M8 2H13L15 4', paper, 1.5, 0.85),
  )
}

function indexBookmark() {
  const leaf =
    shape('M24 15L62 14L61 87L43 77L25 87Z', sea, deep) +
    fill('M26 17L60 16V81L43 71L27 81Z', '#77b392') +
    fill('M29 20L57 19L56 74L43 66L29 74Z', cream) +
    fill('M31 23L53 21L55 55L30 63Z', paper) +
    line('M33 43H45M49 43H52M33 49L52 49M33 55L41 55M45 55H51M33 61L48 61', sea, 1.65) +
    fill('M32 30Q37 29 43 32Q48 28 53 29L52 38Q47 37 43 40Q37 38 32 39Z', umber) +
    fill('M33 29Q38 28 43 31Q47 28 52 28V36Q47 35 43 38Q38 36 33 37Z', ochre) +
    line('M43 32V37M35 31L40 32M46 31L49 30', cream, 1.2) +
    line('M27 17L59 16M27 76L27 70M40 76L43 74L49 77', foam, 1.5) +
    wash(36, 65, -84)
  const clip = 'M41 14V10Q41 5 46 5Q51 5 51 10V19Q51 24 47 24Q44 24 44 20V13'
  return (
    shadow(50, 83, 22, 5) +
    turn(
      -15,
      indexTab(18, red) +
        indexTab(34, ochre) +
        indexTab(50, sea) +
        leaf +
        line(clip, bark, 4.3) +
        line(clip, gold, 2.1),
    )
  )
}

function paperRoll() {
  const roll =
    shape('M11 32Q10 14 27 12L65 12Q84 11 84 34Q84 52 69 55L29 55Z', '#f6d699') +
    fill('M19 24Q21 15 30 14L67 14L60 27L23 30Z', paper) +
    fill('M38 46L59 27Q57 45 69 53H42Z', '#c18c60') +
    oval(69, 33, 16, 21, ink) +
    oval(69, 33, 13.9, 19, cream) +
    oval(70, 33, 11.9, 16.9, '#d69c65') +
    oval(70, 33, 10.5, 15.8, paper) +
    oval(70, 33, 8.7, 12, '#edc277') +
    oval(70, 33, 6.5, 9, bark) +
    oval(72, 33, 4.4, 7.1, '#492f35') +
    line('M66 34Q66 29 69 28M73 49Q80 46 81 39', '#fda860', 1.4)
  const tail =
    shape(
      'M55 26Q48 56 73 61L77 70L73 71L75 75L64 74L62 78L54 77L51 81L44 79L39 82Q19 77 15 54Q10 44 11 30',
      cream,
    ) +
    fill('M17 21L54 20Q51 37 53 43L18 50L13 38Z', paper) +
    fill('M18 52L54 45Q56 52 60 55L24 65Z', '#edb262', 0.4) +
    fill('M34 72L72 61L75 68L39 78Z', paper) +
    line('M20 20C14 29 18 61 40 74M47 19C41 40 52 61 64 65', '#b57744', 1.2) +
    line('M19 28L46 27M19 37L46 35M21 46L47 43M25 54L49 51M30 62L55 57M37 69L60 62', '#73a5aa', 1.2) +
    line(
      'M14 28L14 29M14 37L14 38M16 46L16 47M19 54L20 55M23 62L24 63M29 69L30 70M34 75L35 76M51 27V28M50 35V36M51 43V44M54 50L55 51M59 57L60 58M66 62L67 63',
      '#885438',
      2.9,
    ) +
    line('M27 21L31 27L24 32L39 37L30 43L38 46L35 52L51 56L43 63L49 69', red, 2.4) +
    wash(31, 64, -13)
  return shadow(46, 79, 32, 5) + turn(-6, roll + tail)
}

function tideCard() {
  // A graphic crest and trough on a punched card, no clock reading.
  const frame =
    shape('M10 23L76 23L86 33L86 75L10 76Z', '#48777e', deep) +
    shape('M9 20L76 20L86 30V72L9 73Z', '#66b9b6', deep) +
    fill('M11 23H75L84 31L84 68H10Z', '#347f87') +
    fill('M15 26L70 26L80 35V64H15Z', cream) +
    fill('M16 27H69L77 35L52 34L35 48L16 50Z', paper) +
    dot(78, 30, 3.4, deep) +
    dot(78, 30, 1.8, gold) +
    line('M12 22H43M47 22H52M12 26V48M16 71H50', foam, 1.6)
  const seaLine = 'M17 50Q24 49 32 39T48 41T62 52Q68 52 77 42'
  const wave =
    fill(seaLine + 'L77 61L17 62Z', '#78d3c5') +
    fill('M17 57Q26 58 36 49T51 51T65 57L77 51V63H17Z', '#4095ac') +
    line(seaLine, deep, 2.5) +
    wash(27, 56) +
    line('M22 60H29M34 54H46M61 60H72', foam, 1.6) +
    line(
      repeat(8, (i) => `M${20 + i * 7} 66v${i % 2 ? 2 : 3}`),
      cream,
      1.7,
    ) +
    line('M39 30V60', red, 2.5) +
    dot(39, 36, 5.5, '#a33932') +
    dot(39, 36, 4.1, '#ed6b38') +
    dot(38, 35, 1.9, cream) +
    dot(63, 52, 3.7, deep) +
    dot(63, 52, 2.3, paper)
  const sun =
    dot(59, 36, 5.1, ochre) +
    line(
      'M59 29V28M59 43V44M52 36H51M66 36H67M54 31L53 30M64 31L65 30M54 41L53 42M64 41L65 42',
      '#cf6a36',
      1.6,
    )
  return shadow(46, 76, 35, 5) + turn(-8, frame + wave + sun)
}

function tape() {
  const spool =
    dot(38, 44, 30.5, ink) +
    dot(38, 41, 30, '#50343d') +
    dot(38, 41, 27, '#73443a') +
    dot(38, 41, 25, '#372e39') +
    fill('M38 41L14 53Q9 46 11 37L38 41L56 20Q63 23 65 35Z', '#b3724e', 0.61) +
    dot(38, 41, 21, '#8a5241') +
    dot(38, 41, 19, '#432f36') +
    line('M12 31Q15 20 29 15M21 29L26 24M60 44Q59 56 47 62M46 58L50 55', '#f6a962', 1.8) +
    dot(38, 41, 14.5, '#efb054') +
    dot(38, 40, 13.2, cream) +
    line(
      repeat(6, (i) => {
        const a = (i * Math.PI) / 3
        return 'M' + (38 + Math.round(10 * Math.cos(a))) + ' ' + (40 + Math.round(10 * Math.sin(a))) + 'h.1'
      }),
      umber,
      3.7,
    ) +
    dot(38, 40, 6.3, '#522f33') +
    dot(38, 42, 4.7, paper) +
    wash(26, 20)
  const ribbon =
    shape('M12 51C21 77 66 68 69 50Q75 19 85 31L85 44Q73 31 73 57C68 79 23 92 12 59Z', '#5f3c3e', ink, 2) +
    fill('M28 66L41 67V76L30 74ZM45 67L50 66L50 75L45 76ZM70 52Q72 31 79 31L79 39Q74 42 72 56Z', '#ce8951') +
    line('M17 61Q29 77 56 69M74 36L76 33', gold, 1.6) +
    shape(
      'M85 31Q94 51 62 65Q46 71 58 79Q68 85 83 71L84 80Q64 94 52 84Q39 67 65 55Q83 49 85 31Z',
      '#a36045',
      ink,
      1.9,
    ) +
    fill('M72 52L82 45L80 49L78 54L69 60ZM71 79L80 74L81 80L68 86Z', '#553640') +
    line('M48 76Q46 67 58 61M61 60L66 57M66 82L69 81', gold, 1.8)
  return shadow(49, 79, 37, 6) + spool + ribbon
}

function soundCard() {
  const deck =
    shape('M12 21H82Q87 22 87 28L86 72Q86 78 81 78H14Q8 78 8 72V27Q8 21 12 21Z', '#713532') +
    shape('M12 18H81Q87 18 87 24V69Q87 74 82 74H13Q8 74 8 69L9 24Q9 19 12 18Z', '#ec6546') +
    fill('M12 23L84 22V61H12Z', '#ff955c') +
    shape('M14 24L81 24L81 60H14Z', cream, bark, 1.4) +
    fill('M15 26L80 25V43H15Z', '#77c8bd') +
    fill('M15 33L80 32V39H15Z', sea) +
    line('M11 29L11 55M14 21H57M62 21H70M14 63H20', '#ffd691', 1.8) +
    line('M12 69h.2M82 69h.2M13 22h.1M82 22h.1', bark, 2.8)
  const wind =
    line('M22 32H45Q50 32 49 29Q49 26 45 28M32 36H63Q69 36 68 32Q67 29 64 31M51 32H58M26 35H28', paper, 2.3) +
    fill('M30 38L65 38Q74 38 74 48Q74 57 65 57H30Q21 57 21 48Q21 38 30 38Z', deep) +
    fill('M40 43H56V52H40Z', sea) +
    line('M42 47V49M46 45V51M50 44V51M54 46V49', foam, 1.4)
  const hubs = [31, 64]
    .map(
      (x) =>
        dot(x, 47.5, 7.8, ink) +
        dot(x, 47, 6.7, paper) +
        dot(x, 47, 3.3, deep) +
        line(`M${x} 42v1M${x} 51v1M${x - 5} 47h1M${x + 4} 47h1`, deep, 1.5),
    )
    .join('')
  const foot =
    shape('M25 62H70L74 74H21Z', '#bd4037', bark, 1.5) +
    line('M27 64L68 64', '#ffab5d', 1.5) +
    line('M29 69h.1M66 69h.1', ink, 4.4) +
    line('M39 69H43M52 69H56', cream, 2) +
    wash(38, 59)
  return shadow(45, 78, 34, 6) + turn(10, deck + wind + hubs + foot)
}

const materials = {
  一截空白磁带: tape,
  一卷记录纸带: paperRoll,
  一叠空白卡纸: cardstock,
  一片白贝壳: () => scallop(false),
  一张空白相纸: photoPaper,
  一截松木: pine,
  一段旧缆绳: cable,
  一小袋种子: seeds,
  一小罐面粉: flour,
}
const works = {
  音乐: soundCard,
  编程: tideCard,
  写作: note,
  阅读: indexBookmark,
  绘画: () => scallop(true),
  运动: marker,
  摄影: mist,
  天文: starChart,
  木工: whale,
  航海: knot,
  种植: pot,
  烹饪: biscuit,
}

// A named longer work can return in a later edition. Match only the
// simulator's titles and numbering before using the single closed parcel.
function illustration(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return
  const { kind, theme, name, maker } = item
  if (!INTERESTS.includes(theme) || typeof name !== 'string') return
  const spec = practice(theme)
  if (kind === 'material') {
    if (maker === null && name === spec.material) return materials[name]
    return
  }
  if (kind !== 'work') return
  if (maker === -1) {
    if (name === spec.small) return works[theme]
    if (theme === '绘画' && name === '印着港口风景的书签') return harbour
    return
  }
  if (!Number.isInteger(maker) || maker < 0 || maker >= 8) return
  if (name === spec.small || spec.titles.includes(name)) return parcel
  const edition = /·第([1-9][0-9]*)辑$/.exec(name)
  if (
    edition &&
    Number.isSafeInteger(+edition[1]) &&
    +edition[1] >= 2 &&
    spec.titles.includes(name.slice(0, edition.index))
  )
    return parcel
}

// Only a work already in my possession can be examined at leisure.
// Before the exchange it still looks like a wrapped parcel.
export function carriedArt(item) {
  const piece = item?.owner === -1 && publicPiece(item)
  return piece ? shelfItem(piece, true) : pocketArt(item)
}

export function pocketArt(item) {
  const draw = illustration(item)
  if (!draw) return ''
  return `<svg class="pocket-art" width="96" height="96" viewBox="0 0 96 96" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" stroke-linecap="round">${draw()}</svg>`
}

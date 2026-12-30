import { fairKit } from './fair-kit.js'

// Draw the same impression wherever it turns up. The notebook, the contact
// sheet and a visitor's little paper sample have no access to today's world.
// All the plates use a local square from -100 to 100, with their own inks.
const num = (v) => +v.toFixed(2)
const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('')
const group = (matrix, content, opacity = 1) => `<g transform="${matrix}" opacity="${opacity}">${content}</g>`
const path = (d, ink, edge = 'none', width = 1, alpha = 1) =>
  `<path d="${d}" fill="${ink}" stroke="${edge}" stroke-width="${width}" opacity="${alpha}"/>`
const line = (d, color, width = 1, alpha = 1) => path(d, 'none', color, width, alpha)
const oval = (x, y, rx, ry, color, alpha = 1) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}" opacity="${alpha}"/>`
const dot = (x, y, r, color, alpha = 1) => oval(x, y, r, r, color, alpha)
const rect = (x, y, w, h, r, ink, alpha = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${ink}" opacity="${alpha}"/>`
const paper = '#fff2d7',
  dark = '#53392f',
  sun = '#ffcc75'
const escape = (s) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

// Use the caller's instance key, not the place, author or today's event number.
// UI keys may be punctuation or non-ASCII. Never interpolate them into markup.
let instance = 0
function tools(id) {
  let defs = '',
    serial = 0
  const key =
    id == null
      ? 'fp-auto-' + ++instance
      : 'fp-key-' + Array.from(String(id), (s) => s.codePointAt(0).toString(36)).join('-')
  function define(make) {
    const token = key + '-' + ++serial
    defs += make(token)
    return `url(#${token})`
  }
  function wash(palette, axis = 'down') {
    const colors = palette.split(' ')
    const tag = axis === 'spot' ? 'radialGradient' : 'linearGradient'
    const direction =
      axis === 'down'
        ? 'x2="0" y2="1"'
        : axis === 'spot'
          ? 'cx=".36" cy=".28" r=".84"'
          : axis === 'slant'
            ? 'x2=".8" y2="1"'
            : ''
    return define(
      (token) =>
        `<${tag} id="${token}" ${direction}>${colors.map((c, i) => `<stop offset="${num(i / (colors.length - 1))}" stop-color="${c}"/>`).join('')}</${tag}>`,
    )
  }
  function clip(shape, content) {
    const url = define((token) => `<clipPath id="${token}">${shape}</clipPath>`)
    return `<g clip-path="${url}">${content}</g>`
  }
  function render(small, label, body) {
    const view = small ? '-103 -103 206 206' : '0 0 480 216'
    const a11y = label ? `role="img" aria-label="${escape(label)}"` : 'aria-hidden="true"'
    return `<svg xmlns="http://www.w3.org/2000/svg" class="${small ? 'fair-mark-art' : 'fair-art'}" viewBox="${view}" ${a11y} focusable="false" stroke-linejoin="round" stroke-linecap="round"><defs>${defs}</defs>${body}</svg>`
  }
  return { define, wash, clip, render }
}

function valid(mark) {
  return (
    !!mark &&
    !!fairKit(mark.place) &&
    (mark.kind === 0 || mark.kind === 1) &&
    ((mark.side === 'left' && mark.mode === 0) ||
      (mark.side === 'right' && (mark.mode === 0 || mark.mode === 1)))
  )
}

function description(mark) {
  if (!valid(mark)) return '留白'
  const k = fairKit(mark.place)
  return mark.side === 'left' ? k.reference[mark.kind] : k.objects[mark.kind] + '，' + k.modes[mark.mode]
}

function blankPlate() {
  const arc = 'M-71-46v-16q0-10 11-10h16'
  return (
    `<circle r="59" fill="none" stroke="#927049" stroke-opacity=".48" stroke-width="1.4" stroke-dasharray="3 6"/>` +
    repeat(4, (i) => group('rotate(' + i * 90 + ')', line(arc, '#937246', 2, 0.62))) +
    line('M-13 0h26M0-13v26', '#876340', 2.5, 0.65)
  )
}

function impression(ink, mark) {
  if (!valid(mark)) return blankPlate()
  const { place, side, kind, mode } = mark
  const painter = plates[place]
  if (!painter) return blankPlate()
  return painter(ink, side === 'left', kind, mode)
}

function book(ink) {
  const sheet = ink.wash('#e6c697 #f3dfb8 #fff4d7 #fae8bf #e2c695', 'across')
  const join = ink.wash('#f1d9aa #bc9460 #fff0ce #d9b784 #f8e7c8', 'across')
  const leaf =
    rect(0, 0, 240, 216, 2, sheet) +
    line('M221 10H11v196h210M217 14H15v188h202', '#ba9254', 1, 0.66) +
    repeat(2, (i) =>
      group(
        i ? 'translate(0 216) scale(1 -1)' : 'translate(0 0)',
        path('M12 9l8 7-8 7-7-7z', '#a77840') +
          dot(12, 16, 2, paper) +
          path('M204 10l8-4 8 4-8 4Z', '#9d7043') +
          line('M9 32V56M20 8H64', '#fffbde', 1.5, 0.87),
      ),
    )
  return (
    leaf +
    group('translate(480 0) scale(-1 1)', leaf) +
    rect(225, 0, 30, 216, 0, join, 0.63) +
    line('M240 0v216', '#805231', 1.3, 0.7) +
    repeat(5, (i) =>
      group(
        'translate(240 ' + (i * 42 + 24) + ')',
        oval(-4, 0, 3, 2.6, '#55351f') +
          oval(4, 0, 3, 2.6, '#55351f') +
          line('M-4-1q4 1 8 0', '#59321b', 3) +
          line('M-4-2q4 1 8 0', '#e5b265', 1.8),
      ),
    )
  )
}

// A small repeating grain in place of expensive full-scene texture filters.
function grain(ink) {
  const noise = ink.define(
    (k) => `<filter id="${k}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" seed="14" baseFrequency=".56" numOctaves="2" stitchTiles="stitch"/>
    <feColorMatrix values="0 0 0 0 .18  0 0 0 0 .09  0 0 0 0 .03  1.4 0 0 0 -.5"/></filter>`,
  )
  const tile = ink.define(
    (k) => `<pattern id="${k}" patternUnits="userSpaceOnUse" width="87" height="71">
    <rect width="87" height="71" filter="${noise}"/>
    ${line('M4 17l2-.7 M54 6l1 .2 M23 49l3-1 M70 66l1.5-.7', paper, 1.1, 0.84)}
    ${line('M29 18l1.5-.1 M37 60l2-.8 M80 37l1.2-1', '#a87843', 1, 0.88)}</pattern>`,
  )
  return rect(0, 0, 480, 216, 0, tile, 0.22)
}

export function fairMarkArt(mark, { id, label } = {}) {
  const ink = tools(id)
  return ink.render(true, label ?? description(mark), impression(ink, mark))
}

export function fairArt(page, { id, label } = {}) {
  const { left, right } = page
  const ink = tools(id)
  const caption = label ?? `左边，${description(left)}。右边，${description(right)}。`
  return ink.render(
    false,
    caption,
    book(ink) +
      group('translate(121 108) scale(.93)', impression(ink, left)) +
      group('translate(359 108) scale(.93)', impression(ink, right)) +
      grain(ink),
  )
}

const plates = {
  海边: coast,
  工坊: workbench,
  面包店: bakery,
  图书馆: library,
  菜园: garden,
  潮汐站: gauge,
  电台: broadcast,
  灯塔: lighthouse,
}

// A shallow cast shadow printed a little out of register, repeated on the
// same side of each plate. The reverse of an object turns, the paper does not.
function print(d, ink, edge = dark, width = 2) {
  return group('translate(1 5)', path(d, '#7d4e28', 'none', 1, 0.23)) + path(d, ink, edge, width)
}

function coast({ wash, clip }, reference, k, reverse) {
  if (reference && !k) {
    const wood =
      'M-90 17l15 4-10-13 21 12C-39 34-13 27 7 11Q32-8 50-40l12-19 8-7-8 29 15-13-2 10 15-4-28 29-7 18-3-5Q33 17 27 25L-4 36l-18 21-6-3 10-15-30 4-35-11Z'
    const curls =
      'M-76 23Q-35 42 4 21Q27 7 48-27 M-70 32Q-44 38-31 37M-25 51l12-16Q2 28 17 21M19 15Q50-8 61-31L78-39 M16 25Q34 19 59-13'
    return group(
      'translate(2 3)',
      print(wood, wash('#e1b675 #c18b54 #8c5736 #683d2a', 'slant')) +
        clip(
          path(wood, '#000'),
          line(curls, '#6b3b26', 2.3) +
            group('translate(-1 -2.6)', line(curls, '#ffd492', 2, 0.88)) +
            path('M-89 15Q-23 49 9 9Q43-19 62-66l-90 9z', '#ffdf9c', 'none', 1, 0.6),
        ) +
        group(
          'translate(5 24) rotate(-28)',
          oval(0, 0, 12, 5, '#f6c982') + oval(1, 0, 9, 3.7, dark) + oval(1, -0.4, 5, 1.5, '#d49558'),
        ) +
        line('M-11 21l-8 4M28 1l14-13 M-60 27l8 3M-35 34h4', paper, 2.3),
    )
  }
  if (reference) {
    const edge =
      'M-75-8Q-75-29-45-46L12-68Q39-74 48-47L75 16Q82 35 64 50L26 72Q11 78-24 62L-69 39Q-86 30-75-8Z'
    return (
      print(edge, wash('#d8fcde #65d6bd #288882 #195b65', 'spot'), '#0f5a5c') +
      path('M-71 20Q-44-5-30-35L22-59Q27-61 36-49C4-35-2-4-14 42Q-33 32-71 20Z', '#a0f8d8', 'none', 1, 0.59) +
      path('M-58 35Q-3 46 45-25L64 14Q73 31 48 45C21 61-7 70-58 35Z', '#c4ffe1', 'none', 1, 0.46) +
      line('M-70 8q-2-30 25-47L10-61q21-7 26 6 M-65 21l1 4 M27 64l22-11', '#ffffea', 5) +
      line('M-39 39Q-12 59 23 54M57-7Q53 18 38 26M-47-12l15-13', '#247679', 2, 0.65) +
      dot(40, 31, 5.4, '#f9fffb', 0.75) +
      dot(31, 39, 2.6, paper, 0.75) +
      dot(49, 17, 2, '#efffed')
    )
  }
  if (!k) {
    const rim =
      'M-15 54Q-64 25-73-2L-58-6-75-15Q-83-33-67-42Q-67-58-49-58Q-44-72-29-67Q-15-81-3-70Q8-84 29-67Q48-71 52-54Q72-53 72-30Q89-19 78-1Q79 22 17 54L32 69Q24 78 4 70L0 76-6 70Q-25 77-32 67Z'
    const ribs =
      'M-13 49Q-60-6-67-42M-9 49Q-45-16-48-58M-6 50Q-28-14-28-67M-2 50L-3-69M4 50Q22-9 29-66M9 50Q42-20 52-54M13 49Q68-22 72-30M16 49Q65 16 78-1'
    const outer = print(
      rim,
      wash(reverse ? '#fffdf3 #fdf4d4 #a7909c' : '#ffffed #ffe5cb #e7a085 #be6750'),
      '#99533e',
    )
    const relief =
      group('translate(-2 -1)', line(ribs, '#fffef4', 6)) +
      line(ribs, '#c07962', 2.2) +
      repeat(6, (i) =>
        group(
          'translate(0 ' + (i * 10 - 49) + ') scale(' + num(1 - i * 0.068) + ')',
          line('M-61 3Q-20-27 58 1', '#b57154', 1, 0.36) + line('M-60 6Q-20-24 57 4', '#fff', 1.3, 0.82),
        ),
      ) +
      path('M-27 66L-17 55L0 67L16 54L26 68L5 65L1 72L-5 65Z', '#ffe8c6')
    const gloss =
      path(
        'M0 52Q-51 31-59 3L-45-6L-61-23Q-48-63 2-60C86-61 84 19 15 48Z',
        wash('#6d7898 #d0a4a7 #f0dccd #fff2db #d3f0dd', 'spot'),
        '#bf8a7b',
        1.7,
      ) +
      line('M-38-34Q-4-64 41-29 M48-20Q61 2 33 23M29 27l-3 2', '#fffcf0', 6, 0.87) +
      path('M-37-7Q-24 27 36 17Q-7 53-37-7Z', '#f8b6af', 'none', 1, 0.64) +
      oval(-12, -37, 12, 6, '#fff', 0.88) +
      dot(6, -33, 4, '#fff', 0.93)
    return group(
      'rotate(-11) scale(' + (reverse ? -1 : 1) + ' 1)',
      outer + clip(path(rim, '#000'), reverse ? gloss : relief),
    )
  }
  const feather =
    'M-58 50Q-63 6-41-19L-37 0L-31-33L-17-47L-21-25L-10-49Q21-72 78-68Q68-38 46-10L34-9L43-5Q28 25 5 30L10 19L-2 36Q-16 45-39 46L-28 36L-47 49Z'
  const shaft = 'M-80 78Q-6-21 71-63'
  const barbs = repeat(16, (i) => {
    const x = -47 + i * 7.5,
      y = num(39 - 1.32 * (x + 47) + 0.0034 * (x + 47) ** 2)
    return group(
      'translate(' + x + ' ' + y + ')',
      line(
        'M0 0Q4-19 18-53M1 1Q27-1 48-14',
        reverse ? '#fbefd5' : '#bfd9cd',
        i % 3 === 0 ? 2.6 : 1.5,
        reverse ? 0.73 : 0.42,
      ),
    )
  })
  return group(
    'scale(' + (reverse ? -1 : 1) + ' 1)',
    print(
      feather,
      wash(reverse ? '#56656f #adb8b4 #d6cead #667378' : '#263349 #172634 #254e55 #1a2029'),
      '#1c2a35',
    ) +
      clip(path(feather, '#000'), barbs) +
      line(shaft, reverse ? '#6f6653' : '#efe2b2', 5) +
      line(shaft, reverse ? '#fbf7df' : '#231e21', 2.7) +
      line('M-80 78Q-67 59-53 46', '#9b653e', 6) +
      line('M-81 76l22-27', sun, 2.2),
  )
}

function workbench({ wash, clip }, reference, k, base) {
  if (reference) {
    if (k) {
      const plate = 'M-71-31Q-65-50-44-47L58-41Q78-40 77-15L70 23Q65 46 43 45L-62 37Q-81 32-78 14Z'
      return group(
        'rotate(-18)',
        print(plate, wash('#416366 #a5bcb4 #668989 #28565c'), '#384546', 3) +
          line('M-63-24Q-60-39-43-38L59-33M-62 30L39 37Q57 39 60 27', '#dce6cf', 2.5) +
          line('M-3-36l-17 30 8 18-13 19M6-36l-16 30 8 18-13 19', '#416164', 3, 0.46) +
          repeat(4, (i) =>
            group(
              'translate(' + (i % 2 ? 49 : -49) + ' ' + (i < 2 ? -18 : 17) + ')',
              dot(1, 3, 11.5, '#233635') +
                dot(0, 0, 10, wash('#fff2bf #e4b55e #955326', 'spot')) +
                line('M-6 2l12-4', '#63301b', 2),
            ),
          ),
      )
    }
    const tenon = 'M-76-52L-8-25Q0-21 8-25L76-52V52L4 25Q0 23-4 25L-76 52Z'
    return group(
      'rotate(19)',
      group('translate(1 8)', path(tenon, '#7a422b', dark, 2)) +
        path(tenon, wash('#db985b #f6c784 #de8c43', 'across'), dark, 3) +
        clip(
          path(tenon, '#000'),
          repeat(8, (i) =>
            group(
              'translate(0 ' + (i * 12 - 47) + ')',
              line('M-90 3C-25-11-11 14 22 0S45 6 86-9', '#a75728', 1.7, 0.73) +
                line('M-90 7C-25-7-11 18 22 4S45 10 86-5', '#ffe1a4', 2, 0.66),
            ),
          ),
        ) +
        oval(-45, 10, 14, 6, '#af622f') +
        oval(-46, 9, 10, 3.5, sun) +
        oval(-48, 9, 5, 2.5, dark) +
        line('M-72-41v78M72-41v78', '#fff1ac', 2),
    )
  }
  // Two halves meet at the chosen end. Masking the opening out of the
  // complete bowl keeps the grain, foot and rim aligned across both parts.
  const gap = base
    ? 'M-10-83L-5-29 -11-7 -4 7 -8 18 -1 35 0 89H.3L1 36 -3 15 1 5-5-8 6-27 10-83Z'
    : 'M-.3-83V-26L-7-7 -4 7 -11 15 -8 38 -11 92H11L6 39 -4 15 1 7 -4-8 1-27V-83Z'
  const shell = 'M-88-35C-81 38-43 64 0 65C44 64 84 32 88-35Z'
  const grain = repeat(7, (i) =>
    group(
      'translate(0 ' + (i * 11 - 34) + ')',
      line('M-86-4Q-27 33 0 23T86-5', '#9b5028', 1.7, 0.7) +
        line('M-86-1Q-27 36 0 26T86-2', '#ffda90', 2, 0.63),
    ),
  )
  const bowl =
    rect(-43, 45, 86, 26, 8, '#693820') +
    oval(0, 69, 41, 5, '#572e26') +
    path(shell, wash('#ae5e2b #ffd88a #c17331 #73351f', 'slant'), dark, 3) +
    clip(path(shell, '#000'), grain) +
    oval(0, -35, 88, 26, dark) +
    oval(0, -36, 86, 24, '#f4b86e') +
    oval(0, -35, 80, 19, wash('#502320 #9a4a2b #cd8248')) +
    line('M-71-31Q-58-48-20-49M15-49Q47-48 64-40', '#f5b256', 2) +
    line('M-81-36Q-81-49-37-54M-69-23Q-30-11 14-15', '#ffe4a4', 3)
  const masked = clip(
    `<path clip-rule="evenodd" d="M-100-100H100V100H-100Z${gap}"/>`,
    bowl +
      clip(
        path(shell, '#000') + oval(0, -35, 88, 26, '#000') + rect(-43, 45, 86, 29, 8, '#000'),
        line(gap, '#49231d', 3),
      ),
  )
  const cord = k
    ? path('M-56-9Q0 3 56-9L56 11Q0 25-56 11Z', '#794128', '#65342b', 3) +
      path('M-56-9Q0 3 56-9V8Q0 21-56 8Z', '#d3a354') +
      line('M-56-6Q0 6 56-6M-56 3Q0 16 56 3', '#ffdf8d', 2.5) +
      repeat(13, (i) =>
        group(
          'translate(' + (i * 8 - 48) + ' ' + num(4 - i * i * 0.15 + i * 1.8 - 5.4) + ')',
          line('M2-6L-3 7', '#9a6536', 2.1, 0.9),
        ),
      )
    : repeat(6, (i) => dot(i % 2 ? 18 : -18, Math.floor(i / 2) * 14 - 14, 4.6, '#402417')) +
      line('M-18-14L18 0-18 14M18-14L-18 0 18 14', '#74381c', 6.7) +
      line('M-18-14L18 0-18 14M18-14L-18 0 18 14', '#ffefad', 3.7) +
      line('M-13-11l2-2M-6-9l2-2M11 3l3-2M11 13l4-3', '#ad6e2c', 2)
  const y = base ? 42 : -5
  return (
    oval(0, 71, 59, 8, '#5b3523', 0.23) +
    masked +
    group('translate(0 ' + y + ') scale(' + (base && k ? 0.89 : 1) + ' 1)', cord)
  )
}

function bakery({ wash, clip }, reference, k, right) {
  if (reference) {
    const color = '#b55e2b',
      flake = '#7a3d24'
    const seed =
      path('M0 0Q-7-22-29-29Q-32-2 0 0Z', wash('#edb75f #ca7426'), flake, 2) +
      line('M-3-5L-20-23-46-42', color, 2) +
      line('M-7-6Q-17-8-22-16', '#ffdc8c', 2.3)
    if (!k)
      return group(
        'rotate(25)',
        line('M0 88Q-5 69 1-64', flake, 5) +
          repeat(5, (i) => group('translate(0 ' + (i * 20 - 33) + ')', seed + group('scale(-1 1)', seed))) +
          group('translate(0 -41) rotate(45) scale(.86)', seed) +
          line('M-3 68Q-33 44-51 39Q-15 39-3 68Z', color, 3),
      )
    return group(
      'rotate(-14)',
      rect(-72, -72, 144, 144, 38, '#d39a46', 0.27) +
        clip(
          rect(-72, -72, 144, 144, 38, '#000'),
          repeat(10, (i) =>
            group(
              'translate(0 ' + (i * 22 - 104) + ')',
              line('M-96-75L96 75M-96 75L96-75', '#bd762e', 6) +
                line('M-96-71L96 79M-96 79L96-71', '#ffdb8e', 3),
            ),
          ),
        ) +
        line('M-61 64Q-80 50-76-15M52-73Q71-71 76-43', color, 3),
    )
  }
  const dough = k
    ? 'M-82 3Q-83-54-27-50L41-48Q90-42 89 5Q88 49 44 50L-34 51Q-83 48-82 3Z'
    : 'M-71-13Q-62-76 2-77Q61-72 70-14Q77 69 0 74Q-78 71-71-13Z'
  const flap = k
    ? 'M-58-40Q-86-34-83 6Q-81 41-48 47C-20 43 36 38 37 7Q38-27-58-40Z'
    : 'M-38-67Q-82-32-68 25Q-60 57-26 69C-10 65 32 25 31 0Q27-43-38-67Z'
  const dust = repeat(28, (i) =>
    dot(num(79 * Math.cos(i * 2.4)), num(75 * Math.sin(i * 3.7)), i % 4 === 0 ? 3 : 1.4, '#ffffee', 0.79),
  )
  return group(
    'rotate(' + (k ? -14 : 0) + ')',
    oval(0, k ? 47 : 65, k ? 86 : 64, 13, '#a36a35', 0.22) +
      print(dough, wash('#fffde2 #f9dfaa #edb374', 'spot'), '#994e23', 2.8) +
      line(k ? 'M58-34Q79-25 78-4M69 23l-6 6' : 'M29-57Q48-49 56-27M57-17v2', paper, 5) +
      group(
        'scale(' + (right ? -1 : 1) + ' 1)',
        group('translate(3 5)', path(flap, '#bc7334', 'none', 1, 0.51)) +
          path(flap, wash('#fffef5 #fff3d5 #e6af72', 'spot'), '#bf773d', 2.4) +
          line(k ? 'M-63-21Q-39-27 19-7M-47-14l15-1' : 'M-47-32Q-35-51 13-14M-31-23l14 7', '#f8d89b', 3.4) +
          line(k ? 'M-76-3Q-77 21-56 32M-44 34l5-.5' : 'M-62-8Q-65 14-54 26M-50 32l3 3', '#fffef3', 5),
      ) +
      dust,
  )
}

function library({ wash }, reference, k, down) {
  const red = '#b04b32',
    blue = '#24565a'
  const ink = k ? blue : red
  const ring = (r, w) => `<circle r="${r}" fill="none" stroke="${ink}" stroke-width="${w}"/>`
  if (reference) {
    const seal = k
      ? line(
          'M-42 31V-6C-42-61 42-61 42-6V32M-29 30V-7C-29-45 29-45 29-7V31M-52 31H52M-39 41H39M-46 2h20M26 2h20',
          ink,
          6,
        ) +
        path('M-21 13Q-12 9 0 16Q9 11 21 13V29Q12 24 0 29Q-12 24-21 29Z', ink) +
        line('M0 29V17', paper, 2)
      : line('M-67-20H67M-67 20H67M-13-13V13M26-13V13', ink, 4) +
        line('M-48 1h23M-4 1h18M35 1h18', ink, 4, 0.56) +
        repeat(2, (i) =>
          group(
            'rotate(' + 180 * i + ')',
            line('M-39-31q36-36 78 0', ink, 3) + path('M-8-33l8-8 8 8-8 7Z', ink),
          ),
        )
    return group(
      'rotate(' + (k ? 9 : -15) + ')',
      ring(75, 5) +
        ring(66, 2) +
        seal +
        repeat(14, (i) => group('rotate(' + (i * 360) / 14 + ')', line('M0 73v-4', ink, 2.5))),
      0.87,
    )
  }
  const icon = k
    ? path('M-27 1Q-10-1-6-8Q0-18 24-19Q20-4 11 0Q21 3 24 17Q2 17-6 8Q-12 4-27 5Z', blue) +
      line('M-10 2Q-2 0 14-12M-9 2Q1 3 14 11', paper, 2.5)
    : path('M-20 14C-29-9-3-19 23-17Q23 15-7 16Z', '#4a7045') +
      line('M-19 14L15-12M-2 1V-10M-7 6L8 6', paper, 2)
  const offset = down ? 19 : -19
  const card =
    rect(-56, -75, 112, 150, 6, '#633925') +
    rect(-54, -73, 108, 146, 5, wash(k ? '#edf4df #aed3ce' : '#fff0d1 #f0c091')) +
    group('translate(0 -49)', icon) +
    line('M-43-27h86M-43-15h58M-43 0h82M-43 11h72', ink, 2, 0.63) +
    group(
      'translate(0 48)',
      rect(-30, -20, 60, 40, 4, ink) +
        path('M-23-10Q-12-14 0-6Q13-14 23-10V10Q13 7 0 13Q-12 7-23 10Z', paper) +
        line('M0 13V-7', ink, 2),
    )
  return (
    rect(-79, -48, 158, 99, 6, dark) +
    rect(-75, -46, 150, 94, 5, '#b17942') +
    group('translate(0 ' + offset + ')', card) +
    rect(-79, -43, 158, 87, 4, wash('#f0b263 #e9a059 #aa5d32')) +
    line('M-76-39H76M-76 38H76', '#793c27', 2.2) +
    rect(-73, -27, 146, 55, 4, '#f8db9e') +
    repeat(2, (i) =>
      group(
        'scale(' + (i ? -1 : 1) + ' 1)',
        dot(-64, 1, 4, dark) + dot(-65, 0, 2.5, sun) + line('M-49-3h15m-12 6h9', ink, 2.5),
      ),
    ) +
    group('scale(.8)', icon)
  )
}

function garden({ wash }, reference, k, open) {
  const brown = '#8e4f25',
    chlorophyll = '#44653b'
  if (reference) {
    if (k) {
      const cup = repeat(13, (i) =>
        group(
          'rotate(' + num((i * 360) / 13) + ')',
          path('M-18-25Q-31-57-7-82Q14-62 19-25Z', '#668841', '#465a31', 2) +
            line('M-7-75Q-11-53 1-33', '#b8c968', 2),
        ),
      )
      return (
        cup +
        dot(0, 0, 57, brown) +
        dot(0, 0, 55, wash('#f3c45d #bc7432', 'spot')) +
        repeat(34, (i) =>
          group(
            'rotate(' + num(137.5 * i) + ') translate(0 ' + num(8 * Math.sqrt(i)) + ')',
            oval(0, 1, 5.5, 6.5, '#f9cf76') + oval(0, 0, 4.8, 6, '#854320') + oval(0, 1, 3, 3.5, dark),
          ),
        )
      )
    }
    const valve = 'M-3-75C-13-55-74-64-50 18Q-36 56 0 78Q-39-4 3-63Z'
    const half =
      print(valve, wash('#c3bc57 #698447 #425f31'), chlorophyll) +
      line('M-6-58Q-68-32-16 51M-32-19q-6 18 4 30', '#ffe798', 3) +
      repeat(3, (i) => oval(-40 + (i === 0 ? 5 : i === 2 ? 12 : 0), i * 30 - 33, 6.5, 10, '#49562a', 0.76))
    return group('rotate(28)', half + group('scale(-1 .95)', half) + line('M-6-64Q5-82 1-91', chlorophyll, 5))
  }
  const wing = 'M-35 51Q-55 0-35-55Q-23-86 29-79Q62-77 48-41Q40-3-12 56Z'
  const veins = repeat(6, (i) =>
    line('M-25 49 Q-21-12 ' + (i * 13 - 26) + ' ' + (i * 4 - 67), '#8c5729', 2, 0.74),
  )
  const hook = path('M-5-45L-1-71Q0-85 8-79Q13-75 7-68Q10-77 4-75L4-45Z', '#b38334', '#83511e', 1.8)
  const specimen = k
    ? repeat(15, (i) => group('rotate(' + i * 24 + ')', hook)) +
      dot(0, 0, 54, brown) +
      dot(0, 0, 52, wash('#f8d580 #c29939 #865424', 'spot')) +
      repeat(10, (i) =>
        group('rotate(' + i * 137.5 + ') translate(0 ' + num(Math.sqrt(i) * 13) + ') scale(.37)', hook),
      )
    : print(wing, wash('#98ae49 #d3cc6a #d59c46', 'slant'), brown) +
      veins +
      line('M-30 33Q-42-34-21-56Q-12-67 8-71', '#ffef9a', 4) +
      oval(-21, 45, 24, 25, brown) +
      oval(-21, 45, 22, 23, wash('#ffc06c #bb6a2d #874224', 'spot')) +
      line('M-31 34q-9 9-3 17', sun, 3)
  const scale = open ? 0.73 : 0.86
  const drawing = group(
    'translate(' +
      (open ? -30 : -7) +
      ' ' +
      (open ? -9 : -16) +
      ') rotate(' +
      (k ? -5 : 12) +
      ') scale(' +
      scale +
      ')',
    specimen,
  )
  // The lifted label reveals a detail, not an identification of a living species.
  const closeup = k
    ? group('translate(-6 55) scale(.93)', hook)
    : line('M-25 15Q-18-15-8-29 M-15 23Q-12 0 6-28 M-6 26Q6-13 18-23 M4 26L27-10M16 22L26 8', brown, 3)
  const label =
    rect(-43, -14, 86, 28, 3, brown) +
    rect(-41, -13, 82, 25, 2, paper) +
    dot(-31, 0, 4, brown) +
    line('M-17-4h42M-17 3h26', chlorophyll, 3)
  const reveal = group(
    'translate(49 28)',
    line('M-52-41L-23-17', brown, 1.9) +
      dot(0, 0, 40, brown) +
      dot(0, 0, 37, '#feeea6') +
      dot(0, 0, 33, k ? '#f9e2a8' : '#c9ce63') +
      closeup +
      line('M-28-13q4-11 16-15', paper, 3.5),
  )
  return (
    drawing +
    (open ? reveal : '') +
    group(open ? 'translate(47 -36) rotate(-17) scale(.9)' : 'translate(28 59) rotate(-6)', label)
  )
}

function gauge({ wash, clip }, reference, k, right) {
  const blue = '#22495b',
    coral = '#ca4a2f'
  if (reference) {
    const ruler = group(
      'rotate(-36)',
      rect(-87, -20, 174, 47, 5, dark) +
        rect(-87, -23, 174, 45, 4, wash('#ffed9c #d99845', 'slant')) +
        rect(-87, -23, 174, 8, 2, '#fff9dd', 0.7) +
        repeat(21, (i) => line('M' + (i * 7 - 66) + '-22v' + (i % 5 ? 10 : 21), dark, i % 5 ? 1.8 : 3)) +
        dot(-67, 8, 6, dark) +
        dot(-67, 8, 3.8, paper) +
        line('M-43 12H74', '#c67129', 2),
    )
    if (!k) return ruler
    return group(
      'rotate(7)',
      rect(-62, -75, 124, 150, 5, blue) +
        rect(-56, -69, 112, 138, 3, paper) +
        repeat(2, (i) =>
          group(
            'translate(' + (i ? 24 : -24) + ' 0)',
            rect(-12, -65, 24, 130, 2, blue) +
              repeat(5, (j) => rect(-12, j * 26 - 65, 24, 13, 0, coral)) +
              repeat(10, (j) => line('M-10 ' + (13 * j - 58) + 'h' + (j % 2 ? 11 : 17), paper, 3)),
          ),
        ) +
        line('M-48 24H-8L0 16L10 24H48', '#f0af36', 4) +
        line('M-48 32H-8L0 24L10 32H48', blue, 2.5),
    )
  }
  // The ink line and both reference dots occupy a single sliding strip.
  // Align x = -22 or +22 with the fixed red needle by moving the *paper*.
  const curve = k
    ? 'M-112 29C-74 34-61-35-37-35C-28-35-25-29-22-24C-13-4-6 27 6 27Q15 27 22 7C45-44 62-37 71 0Q78 21 112 28'
    : 'M-112 30Q-49 32-22 7L22-20Q45-36 112-32'
  const marks = [
    [-22, k ? -24 : 7],
    [22, k ? 7 : -20],
  ]
  const tape =
    rect(-117, -59, 234, 118, 3, '#fff5da') +
    repeat(17, (i) => line('M' + (i * 14 - 112) + '-54v111', '#458590', 1, 0.37)) +
    repeat(8, (i) => line('M-114 ' + (14 * i - 49) + 'h228', '#458590', 1, 0.33)) +
    path(curve + 'V60H-112Z', wash('#83dad1 #28778d'), 'none', 1, 0.75) +
    line(curve, blue, 4) +
    marks
      .map(
        ([x, y], i) =>
          dot(x, y, 6, blue) +
          dot(x, y, 3.6, paper) +
          path(`M${x - 6}-47h12l-6 9Z`, i === right ? coral : blue),
      )
      .join('')
  return (
    rect(-89, -64, 178, 133, 7, dark) +
    rect(-89, -68, 178, 132, 6, wash('#6a939b #315664')) +
    clip(rect(-81, -54, 162, 108, 3, '#000'), group('translate(' + (right ? -22 : 22) + ' 0)', tape)) +
    line('M0-68V64', coral, 2.5) +
    path('M-9-78H9V-62L0-51-9-62ZM-9 74H9V60L0 51-9 60Z', coral, dark, 1.5) +
    dot(0, marks[right][1], 9, coral) +
    dot(0, marks[right][1], 4.5, paper) +
    repeat(4, (i) => dot(i % 2 ? 76 : -76, i > 1 ? 59 : -61, 2.5, sun))
  )
}

export function fairPeaks(wind) {
  // Fixed demonstration traces, unrelated to any microphone or broadcast.
  return wind
    ? [
        17, 9, 4, 8, 12, 26, 15, 31, 33, 24, 29, 16, 10, 14, 6, 19, 35, 21, 31, 25, 21, 13, 9, 3, 4, 8, 4, 12,
        6, 3,
      ]
    : [
        4, 9, 16, 22, 27, 31, 33, 31, 27, 21, 15, 10, 7, 5, 3, 3, 5, 7, 9, 11, 13, 11, 6, 3, 9, 18, 25, 26,
        21, 10,
      ]
}

function broadcast({ wash }, reference, wind, end) {
  const marine = '#235464',
    orange = '#c64d31'
  if (reference) {
    const lines = repeat(13, (i) => {
      const x = wind ? num(-72 + 144 * (1 - (1 - i / 12) ** 1.74)) : i * 12 - 72
      return line('M' + x + '-26v52', marine, wind ? num(6 - i * 0.35) : 5.2)
    })
    return group(
      'rotate(-12)',
      rect(-90, -45, 180, 93, 9, dark) +
        rect(-90, -48, 180, 92, 9, wash('#f8bb59 #e09332')) +
        rect(-83, -37, 166, 74, 4, paper) +
        lines +
        dot(-75, -43, 2.5, dark) +
        dot(75, -43, 2.5, dark) +
        line('M-72 0H72', '#34707a', 1.2, 0.56),
    )
  }
  const peaks = fairPeaks(wind)
  const x = end ? 40 : -40
  const cut =
    rect(-40, -56, 80, 112, 5, orange) +
    rect(-35, -50, 70, 100, 1, '#fff4d5') +
    path('M-11-64H11L0-48ZM-11 64H11L0 48Z', orange)
  return (
    rect(-94, -44, 188, 95, 5, dark) +
    rect(-94, -48, 188, 94, 6, wash('#234b5d #506e74')) +
    rect(-94, -35, 188, 70, 3, '#9aaea8') +
    repeat(14, (i) => rect(13 * i - 87, -44, 7, 5, 1, paper) + rect(13 * i - 87, 37, 7, 5, 1, paper)) +
    group('translate(' + x + ' 0)', cut) +
    line('M-89 0H89', marine, 1.6) +
    peaks
      .map((h, i) => {
        const selected = i >= 15 === !!end
        const color = selected ? (wind ? orange : marine) : '#46676f'
        return line(`M${num((i - 14.5) * 5.2)}-${h}v${h * 2}`, color, 3.5, selected ? 1 : 0.53)
      })
      .join('') +
    line('M-48 67h96M42 61l8 6-8 6', marine, 2)
  )
}

function lighthouse({ wash, clip }, reference, variant, stern) {
  const deep = '#273b49',
    bronze = '#b56b38'
  if (reference) {
    const ring = (r, c, w) => `<circle r="${r}" fill="none" stroke="${c}" stroke-width="${w}"/>`
    const brass = wash('#ffe3a6 #d3884c #9d5730', 'slant')
    return variant
      ? dot(0, 2, 77, deep) +
          dot(0, -1, 76, brass) +
          dot(0, -1, 64, deep) +
          dot(0, -1, 57, wash('#dcfeeb #50a8b9 #13405a', 'spot')) +
          ring(54, '#84b5b5', 2) +
          line('M-42-18Q-36-37-18-42M-8-45L-4-45', '#fffde2', 6) +
          repeat(8, (i) => group('rotate(' + i * 45 + ')', dot(0, -71, 4.6, deep) + dot(0, -71, 2.9, paper)))
      : group(
          'rotate(-8)',
          rect(-74, -74, 148, 152, 6, deep) +
            rect(-74, -77, 148, 149, 6, brass) +
            rect(-62, -65, 124, 125, 3, deep) +
            rect(-54, -57, 108, 109, 1, wash('#fff3c1 #abd2d2 #4b879b')) +
            line('M-51-12H51M0-51V51', deep, 7) +
            line('M-51-14H51M-2-52V49', '#bc6f3e', 4) +
            line('M-44-37L-33-50M-41-27L-22-50M21 32L42 2', '#fffadd', 4, 0.85),
        )
  }
  const square = variant === 1
  const sky = wash('#547894 #ffc48c')
  const scene =
    rect(-98, -70, 196, 140, 0, sky) +
    dot(42, -31, 19, '#fff4cd') +
    path('M-100 13L-66 5L-42 9L-12 0L31 16L68 5L100 9V35H-100Z', '#746b77') +
    rect(-98, 21, 196, 50, 0, wash('#40a4a6 #16485d')) +
    repeat(17, (i) =>
      line(
        'M' + (((i * 17) % 171) - 86) + ' ' + (((i * 13) % 39) + 25) + 'h' + ((i % 4) + 1) * 5,
        i % 3 ? '#ceebe1' : '#ffcb79',
        1.8,
        0.8,
      ),
    ) +
    line('M-1 28V-61M-60 18L-1-51L75 18', deep, 2) +
    path('M-59 11L29 15L77 5L55 29H-47Z', deep) +
    line('M-51 17Q22 28 65 12', paper, 2.3) +
    line('M-46 8V2H-21V11', deep, 5) +
    path('M3-48Q16-16 5 7L60 4Z', '#f6b054', deep, 2) +
    path(square ? 'M-65-44L-6-44L-6 3L-63 1Q-55-16-65-44Z' : 'M-6-51L-6 2L-53 3Z', '#fff5d2', deep, 2) +
    line(square ? 'M-55-38H-11V-3M-53-20H-13' : 'M-41-1L-12-34V-6', bronze, 2.5) +
    path('M0-61L-24-56L0-50Z', '#ef7840')
  // The old negative stays fixed. Only the aperture moves. The dim margin
  // preserves the sail shape as a reference even when the bow is selected.
  const x = stern ? -80 : -16
  return (
    rect(-92, -75, 184, 150, 5, deep) +
    repeat(
      10,
      (i) => rect(-84 + i * 17.5, -69, 10, 6, 1, paper) + rect(-84 + i * 17.5, 63, 10, 6, 1, paper),
    ) +
    clip(rect(-85, -57, 170, 114, 2, '#000'), group('translate(0 0)', scene, 0.4)) +
    clip(rect(x, -57, 96, 114, 1, '#000'), scene) +
    group(
      'translate(' + x + ' 0)',
      line('M0-57H96V57H0Z', '#f9c166', 3) +
        line('M11-52H5V-42M85-52H91V-42M11 52H5V42M85 52H91V42', paper, 2.6),
    )
  )
}

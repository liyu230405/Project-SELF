// Illustration for the live sill and for a past still. Everything that can
// change in the picture comes from the supplied snapshot. No world access.
const W = 460
const H = 310
const rootX = 230
const baseY = 192 // The first cotyledons are just above the potting mix.
const n = (x) => +x.toFixed(2)
const fill = (ink, path, alpha = 1) => `<path fill="${ink}" opacity="${alpha}" d="${path}"/>`
const line = (ink, path, width = 1, alpha = 1) =>
  `<path fill="none" d="${path}" stroke="${ink}" stroke-width="${width}" opacity="${alpha}"/>`
const oval = (ink, x, y, rx, ry = rx, alpha = 1) =>
  `<ellipse fill="${ink}" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" opacity="${alpha}"/>`
const layer = (transform, contents, alpha = 1) =>
  `<g transform="${transform}" opacity="${alpha}">${contents}</g>`
const repeat = (count, render) => Array.from({ length: count }, (_, i) => render(i)).join('')
const escape = (s) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const weather = ['晴朗', '海风', '多云', '小雨', '浓雾']

function lightOnGlass(view, seed) {
  const night = view.light === 'night'
  const east = view.side === 1
  const sun = east ? view.light === 'morning' : view.light === 'afternoon'
  const wx = Math.max(0, weather.indexOf(view.weather))
  const rain = wx === 3
  const mist = wx === 4
  const haze = wx > 1
  const sunset = sun && !east
  const sky = night
    ? ['#142445', '#394f76', '#9daac3']
    : mist
      ? ['#aac1cc', '#d0dcd8', '#faf0d8']
      : rain
        ? ['#597c98', '#95acad', '#d9ddce']
        : sunset
          ? ['#85a3c4', '#f6b297', '#ffdb9e']
          : sun
            ? ['#78bad3', '#cde3df', '#fff5cf']
            : ['#8aaed0', '#b6d9da', '#ffe7bb']
  const water = night
    ? ['#788eab', '#3a6884', '#213956']
    : rain || mist
      ? ['#c4d7d1', '#87b0b2', '#4f808c']
      : sunset
        ? ['#eec597', '#8bb7b7', '#407e8f']
        : ['#c2e1d5', '#77bfc3', '#308894']
  // Keep the distant buildings in the same roof colour family as the
  // close-up houses without importing a 3D renderer into the illustration.
  const tint = (seed >>> 0) % 4
  const roof = night
    ? ['#854959', '#374d79', '#6b415a', '#246263'][tint]
    : ['#db6948', '#407ca0', '#b35c65', '#388d8e'][tint]
  return {
    night,
    east,
    sun,
    sunset,
    wx,
    rain,
    mist,
    haze,
    sky,
    water,
    roof,
    wind: wx === 1,
    // In the evening light comes from the left. Indoor light comes from
    // the left at night as well, keeping the etched gauge and plant legible.
    right: view.light === 'morning',
  }
}

function paints(c, scope) {
  // All definitions in a colourway are identical. Include an instance id
  // as well, so a history strip can display several copies of the same day.
  const tag = Array.from(String(scope), (ch) => ch.codePointAt(0).toString(36)).join('-')
  const prefix = `sl-${tag}-${+c.east}${+c.night}${+c.right}${c.wx}-`
  let defs = ''
  const ink = {}
  function wash(name, stops, direction = 'vertical') {
    const tag = direction === 'radial' ? 'radialGradient' : 'linearGradient'
    const coords =
      direction === 'vertical' ? 'x2="0" y2="1"' : direction === 'across' && c.right ? 'x1="1" x2="0"' : ''
    const id = prefix + name
    const paint = stops.map((s, i) => {
      const [color, alpha = 1] = s.split(' ')
      return `<stop offset="${n(i / (stops.length - 1))}" stop-color="${color}" stop-opacity="${alpha}"/>`
    })
    defs += `<${tag} id="${id}" ${coords}>${paint.join('')}</${tag}>`
    ink[name] = `url(#${id})`
  }

  wash('sky', c.sky)
  wash('sea', c.water)
  wash('halo', [c.night ? '#f7ebbf .5' : '#fff8d6 .85', '#fffadd 0'], 'radial')
  wash('shade', ['#5a3029 .62', '#5c352b .23', '#764632 0'], 'radial')
  wash('cloud', c.night ? ['#b6c5d5 .45', '#6a85a3 .1'] : ['#fffdf0', '#fff4d6 .3'])
  wash('timber', c.night ? ['#ba7447', '#6e4342', '#4f363d'] : ['#e9af68', '#cc8544', '#995034'], 'across')
  wash('sill', c.night ? ['#855147', '#dc9658', '#aa6246'] : ['#e7a461', '#ffdc9c', '#eba96a'])
  wash(
    'glaze',
    c.night
      ? ['#f7aa67', '#dc7945', '#bc5938', '#833b34', '#553440']
      : ['#ffc879', '#ef8f55', '#da6740', '#ae4735', '#8c3930'],
    'across',
  )
  wash(
    'lip',
    c.night ? ['#ffcb81', '#e78750', '#9b4533', '#673135'] : ['#ffca82', '#ff995c', '#dc643d', '#ad4831'],
    'across',
  )
  wash('soil', ['#482b22', '#86513b', '#583326'])
  wash('sprout', c.night ? ['#dfe693', '#a9c865', '#578747'] : ['#e0ef87', '#a5cc46', '#578535'])
  wash('leaf', c.night ? ['#94c474', '#50926b', '#226462'] : ['#a5ca4e', '#4f9c50', '#267859'])
  wash('wax', ['#fff5c5 .56', '#ffc677 0'])

  // One small repeating watercolour paper tile. The sky, mountains and
  // terracotta share the same tooth; no full-scene animated SVG filter.
  defs += `<filter id="${prefix}tooth" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency=".62" numOctaves="3" stitchTiles="stitch" seed="9"/>
    <feColorMatrix values="0 0 0 0 .20  0 0 0 0 .10  0 0 0 0 .03  2 0 0 0 -.81"/>
  </filter>
  <pattern id="${prefix}paper" patternUnits="userSpaceOnUse" width="94" height="89">
    <rect width="94" height="89" filter="url(#${prefix}tooth)"/>
    ${line('#fff3d3', 'M9 3l1-.4M45 8l.2 1M75 39l1.3-.7M14 72l4-1M72 79l1 .8M15 40l1 1', 1, 0.8)}
  </pattern>`
  ink.paper = `url(#${prefix}paper)`
  return { defs: `<defs>${defs}</defs>`, ink }
}

function clouds(c, paint) {
  const wash =
    fill(
      paint.cloud,
      'M-23 7Q-19-1-8 1Q-5-8 4-8Q7-16 16-13Q20-32 40-28Q49-29 53-19Q66-23 71-7Q77-10 85-3Q96-6 103 2Q86 5 75 4Q51 10 25 5L4 6Z',
    ) +
    fill(c.night ? '#7488a5' : '#94acba', 'M-10 6Q10 3 10-1Q12-7 20-7Q30-16 37-8Q49-5 64 0Q60 7 33 5Z', 0.3) +
    line('#fff5d5', 'M6-9q6-6 11-4q6-19 22-15m6 0q6 0 9 9M-24 9h34m66-2h33', 1.4, 0.65)
  return (
    layer('translate(39 71) scale(1.05)', wash, 0.78) +
    layer('translate(287 98) scale(.85)', wash, 0.76) +
    layer('translate(334 30) scale(1.76)', wash, c.haze ? 0.86 : 0.36) +
    (c.haze
      ? layer('translate(20 35) scale(2.4)', wash, 0.5) + layer('translate(289 67) scale(1.6)', wash, 0.6)
      : '')
  )
}

function sky(c, paint) {
  const pale = c.night ? '#ffe8af' : '#fffeee'
  const stars = repeat(25, (i) => {
    const x = 28 + ((i * 157 + i * i * 9) % 404),
      y = 9 + ((i * 39 + i * i * 8) % 98)
    if (Math.hypot(x - 337, y - 49) < 20) return ''
    if (i % 6) return oval('#fff6ce', x, y, i % 2 ? 0.6 : 1, 0.86, 0.88)
    return layer(`translate(${x} ${y})`, fill('#ffedbc', 'M0-4Q.3-.5 3 0Q.3.5 0 4Q-.3.5-3 0Q-.3-.5 0-4'))
  })
  const light = c.night
    ? stars +
      oval(paint.halo, 337, 49, 33, 33, 0.7) +
      fill(pale, 'M345 36A16 16 0 1 0 352 56A14 14 0 0 1 345 36Z')
    : c.sun
      ? oval(paint.halo, 337, 49, 92, 92) + oval(pale, 337, 49, 17, 17, 0.98)
      : ''
  const birds = line(
    '#416371',
    'M263 63q5-2 8 2q2-5 7-5M294 56q4-2 6 .7q2-4 5-3M287 67q3-2 5 1q1-3 4-3',
    1.55,
    0.82,
  )
  return (
    fill(paint.sky, 'M0 0h460v137H0z') +
    (c.rain || c.mist ? '' : layer(c.east ? '' : 'translate(460 0) scale(-1 1)', light, c.haze ? 0.52 : 1)) +
    layer(c.east ? '' : 'translate(460 0) scale(-1 1)', clouds(c, paint), c.night ? 0.45 : 0.92) +
    (c.night || c.rain || c.mist ? '' : layer(c.east ? '' : 'translate(460 0) scale(-1 1)', birds)) +
    fill(
      c.night ? '#536d90' : '#98b1bd',
      'M0 116L22 108Q37 108 59 96Q67 95 84 101L133 112L150 111L171 119L186 116L206 125L238 127L257 123L268 124L294 117L309 113L317 112L332 106Q347 104 361 98L375 99L420 92L460 98V136H0Z',
      0.67,
    ) +
    fill(
      c.night ? '#395571' : '#7494a0',
      'M0 122Q43 100 72 107T137 125L203 130L277 129L355 118L362 114L386 112Q401 106 414 111Q439 99 460 103V132H0Z',
      0.72,
    )
  )
}

function coastline(c) {
  const wall = c.night ? '#99aed0' : '#fff0cc'
  const light = c.night ? '#ffe1a2' : '#576575'
  const tree = c.night ? '#2d5261' : '#558667'
  const roof = c.roof
  const rock = c.night ? '#325065' : '#7f9992'
  const white = c.night ? '#a5b3c3' : '#fffbe4'
  const house =
    fill(wall, 'M0 18V5L7 0L21 4V18Z') +
    fill(roof, 'M-2 6L6-1H15L24 6H10L6 2L1 6Z') +
    fill('#456069', 'M10 6H21V17H10Z', 0.34) +
    line(light, 'M5 11v6m9-7v2m4-2v2', 2)
  const pine =
    fill('#645543', 'M0 15l1-11h2v12z') +
    line('#74594c', 'M1 11L-8 5M1 8L9 4', 1.45) +
    fill(tree, 'M-16 6Q-18-1-11 0Q-10-6-3-5Q6-10 9-4Q17-6 18 2Q23 6 13 6L2 5L-4 6Z') +
    fill(c.night ? '#66848b' : '#aabb67', 'M-13 2Q-10-6-3-5Q6-10 9-4Q16-6 17 0L9-2Q4 1-2-1L-6 2Z', 0.8)
  const lighthouse =
    layer('translate(116 102) scale(.91)', house) +
    fill(wall, 'M108 120L112 82L119 82L123 120Z') +
    fill('#465776', 'M108 120L112 82L115 82L114 118Z', 0.44) +
    fill(roof, 'M108 83H123V86H108ZM108 75L115 69L123 75Z') +
    fill(light, 'M111 75H120V82H111Z') +
    line('#344455', 'M115 70v-5M109 75h13M111 75v6m9 0v-6M108 78v5h15v-5m-15 1h15', 1.1) +
    line('#344455', 'M116 91v3m0 7v3m0 7v4', 1.9) +
    (c.night ? oval('#ffe8be', 116, 78, 1.5) : '') +
    layer('translate(89 106) scale(1.12)', pine) +
    layer('translate(148 117) scale(.76)', pine)
  const village =
    layer('translate(121 94) scale(1.45)', house) +
    layer('translate(90 104) scale(1.25)', house) +
    layer('translate(115 103)', house) +
    layer('translate(87 93) scale(1.4)', pine) +
    layer('translate(145 108) scale(1.18)', pine)
  const bluff =
    fill(
      rock,
      'M0 111L46 93L64 113L92 116L114 112L144 121L153 122L157 129L173 137L171 142Q111 145 76 150L0 154Z',
    ) +
    fill(
      tree,
      'M0 97L43 92L68 107L80 107L101 115L123 113L132 118Q151 116 157 129Q122 125 98 135L25 141L0 135Z',
    ) +
    fill(
      c.night ? '#547089' : '#94aa66',
      'M18 122L40 105L87 115L104 118L94 122L71 120L62 126ZM94 128L124 116L152 127L122 123Z',
    ) +
    fill(
      c.night ? '#6f8997' : '#c8b493',
      'M0 116L51 123L95 142L111 130L123 127L126 129L154 128L170 140L153 139L149 142L91 145L66 142L32 149L0 148Z',
    ) +
    fill(rock, 'M37 133l12-4l31 16l21-2l13-7l6 3l19-9l-9 10l7 2l12-4l-2-5l17 10l-58 5l-60 5Z') +
    line(
      white,
      'M42 148l45-2l5 2l16-2l12 1l9-3l23-1M144 144h13m6-1h13m-52 6h11M37 135l6-5M108 134l13-6M133 130l10-2',
      1.35,
      0.8,
    )
  return layer(c.east ? '' : 'translate(460 0) scale(-1 1)', (c.east ? lighthouse : village) + bluff)
}

function water(c, paint) {
  // Different sizes and horizontals make a flat horizon recede. Break the
  // moon or sun path into patches of light, with sheltered water at the rim.
  const glint = c.night ? '#f9e5bd' : c.sunset ? '#ffe0a3' : '#ffffed'
  const highlight = repeat(23, (i) => {
    const w = 4 + i * 0.5 + ((i * 19) % 10)
    const x = 337 + (((i * 47) % 37) - 18) * 0.94 - w * 0.5
    const y = 132 + i * 3 + (i % 3) * 1.04
    return `M${n(x)} ${n(y)}l${n(w * 0.55)} -1l${n(w * 0.5)} 1l-${n(w * 0.75)} ${i % 2 ? 0.5 : 2}Z`
  })
  const surf = repeat(76, (i) => {
    const x = 17 + ((i * 73 + i * i * 3) % 412),
      y = 133 + ((i * 21) % 76)
    const w = 4 + (((i * 67) % 34) * (y - 96)) / 110
    return `M${x} ${y}q${n(w * 0.5)} -1 ${n(w)} .1l-${n(w * 0.54)} 1Z`
  })
  const boat =
    line('#5c4d4c', 'M16-27L16 4', 1.3) +
    fill('#653c36', 'M-2 0Q15 4 30 0L24 6Q12 8 2 5Z') +
    fill(c.sunset ? '#ffbf7e' : '#fff5d8', 'M14-24L0-2L14-2ZM18-21L20-2Q27-4 30-3Z') +
    line('#a6694b', 'M20-15L27-4', 1.3, 0.75) +
    line('#fff7d6', 'M3 3h21M-4 6h30m4-1h8m2 2h6', 1, 0.95) +
    fill('#fff3cd', 'M1 8h23l-7 6l4 4H6l5-3Z', 0.36)
  return (
    fill(paint.sea, 'M0 129h460v98H0z') +
    fill('#f4efe1', surf, c.night ? 0.26 : 0.51) +
    layer('translate(57 7)', fill('#2c6275', surf, 0.28)) +
    line(
      '#fffbe7',
      'M12 129h401M207 132h52M287 140h37M142 156h39M315 164h31M56 187h102M291 175h19M346 185h34M69 174h48M119 183h22',
      1.2,
      0.52,
    ) +
    (c.night || c.sun
      ? layer(
          c.east ? '' : 'translate(460 0) scale(-1 1)',
          `<g class="sill-glint">${fill(glint, highlight)}</g>`,
          c.haze ? 0.25 : 0.87,
        )
      : '') +
    coastline(c) +
    (c.wind
      ? line(
          '#fffef4',
          'M44 151q7 1 10-3q3 5 13 3m58 20q15 2 23-3q6 5 21 3M276 138q8 0 12-2q3 5 21 3M318 197q14-1 22-5q6 5 27 4M366 143q12 1 17-2q3 3 15 2',
          1.7,
          0.78,
        )
      : '') +
    (c.night || c.rain || c.mist
      ? ''
      : layer(c.east ? 'translate(339 161)' : 'translate(135 161) scale(-1 1)', boat, 0.91))
  )
}

function glass(c) {
  const tilt = c.east ? '' : 'translate(460 0) scale(-1 1)'
  const pale = c.night ? '#d3dbe9' : '#fff9db'
  const drops = repeat(42, (i) => {
    const x = ((106 * i + 7 * i * i) % 440) + 10,
      y = ((37 * i + 17 * i * i) % 184) + 9
    if (x > 156 && x < 305) return ''
    const size = [0.64, 0.94, 1.32, 1.57][i % 4]
    return layer(
      `translate(${x} ${y}) scale(${size})`,
      fill('#354f64', 'M1-4C-3 1-2 3 0 3Q3 3 1-4', 0.6) + line('#f3ffff', 'M.5-2l-1 2M0 2h1', 0.93, 0.95),
      0.81,
    )
  })
  const rain = repeat(38, (i) => `M${(i * 67) % 449} ${(i * 43) % 181}l-3 10`)
  const streaks = fill(
    pale,
    'M52-1H110L9 182L0 117ZM124 0H138L34 190H21ZM344-1H369L279 202H256ZM389-1H395L289 233H284Z',
    0.11,
  )
  const clouded = fill(
    c.night ? (c.mist ? '#63768c' : '#182d50') : '#d4dedf',
    'M0 0H460V225H0Z',
    c.mist ? 0.6 : c.rain ? 0.32 : c.haze ? 0.12 : 0.03,
  )
  return (
    clouded +
    layer(tilt, streaks) +
    (c.rain ? line(pale, rain, 1.3, 0.43) + drops : '') +
    (c.mist ? line('#f4ede2', 'M0 98Q101 115 202 110T460 122M239 144Q282 133 444 147', 10, 0.2) : '') +
    (c.wind
      ? line(
          pale,
          'M48 84C104 72 126 86 161 73M159 76q17-3 22-7M274 71c24-5 58-1 91-14M345 69q32-3 52-12',
          1.2,
          0.5,
        )
      : '')
  )
}

function frame(c, paint) {
  const timber = c.night ? '#643b37' : '#b66a3c'
  const light = c.night ? '#da8c57' : '#ffd990'
  const dark = c.night ? '#422d37' : '#784333'
  const edge =
    fill(paint.timber, 'M0 0H32V218H0Z') +
    fill(timber, 'M32 0H41V205L32 219Z') +
    fill(light, 'M40 0H44V207L40 210Z') +
    line(dark, 'M4 0V218M30 0V218M39 0V208', 2, 0.67) +
    line(light, 'M7 0V214M31 0V209M44 0V203', 1.1, 0.85) +
    line(
      dark,
      'M22 0C29 97 12 97 18 127S10 202 15 211M15 36Q17 72 10 121M12 0V27M21 209C23 145 31 163 24 83',
      1,
      0.36,
    )
  const hinge =
    fill('#67483b', 'M421 128L442 128L445 138L441 147H418L414 139Z') +
    fill('#c99552', 'M417 125L443 125V142L434 146L413 143L411 134Z') +
    fill('#e4b665', 'M417 126H444V131L415 139Z') +
    oval('#513f30', 438, 134, 3) +
    line('#f4cc81', 'M437 135l2-2', 0.85) +
    line('#6f4529', 'M423 135L404 135Q398 135 398 129q0-5 5-6', 7) +
    line('#ffe497', 'M421 132h-17q-4 0-3-4', 1.7)
  const ledge =
    fill(timber, 'M0 207H460V310H0Z') +
    fill(light, 'M43 207H417L432 215H32Z') +
    fill(dark, 'M34 214H427L440 227H19Z') +
    line(light, 'M33 217H425', 1, 0.6) +
    fill(paint.sill, 'M0 222H460V295H0Z') +
    line(dark, 'M0 223H460M0 250Q206 246 460 249M0 294H460', 2, 0.61) +
    line(light, 'M0 225H460M0 252Q220 248 460 251M0 297H460', 2, 0.7) +
    fill(dark, 'M0 301H460V310H0Z', 0.38) +
    line(
      dark,
      'M0 230C69 231 59 239 153 235T337 236M37 227Q76 233 136 230M0 274Q89 268 133 273M74 281L6 284M282 240C332 238 379 242 442 233M355 237l41-2M0 286H95C114 286 129 293 173 290M281 294Q410 296 460 282M0 306C119 295 298 313 460 305',
      1.15,
      0.26,
    ) +
    line('#fff2be', 'M35 280Q69 276 112 277M325 228L407 229M305 288Q343 284 380 287M17 258H69', 1.6, 0.56)
  const cast = layer(
    c.right ? '' : 'translate(460 0) scale(-1 1)',
    fill(
      '#3b2e39',
      'M0 208H42L17 288L0 303ZM0 291L71 221H90L13 297ZM460 207H420L339 294H460Z',
      c.night ? 0.22 : 0.15,
    ) + fill('#fff1bf', 'M205 223H396L301 294L66 293Z', c.haze ? 0.08 : 0.19),
  )
  return edge + layer('translate(460 0) scale(-1 1)', edge) + hinge + ledge + cast
}

function sundries(c, paint) {
  // The pencil for measuring, and a scrap of paper with botanical studies.
  const page =
    fill('#5a392c', 'M-4 4L93-2L124 43L9 55Z', 0.28) +
    fill(c.night ? '#efbf87' : '#fff0c4', 'M-8 0L92-4L116 41L8 50Z') +
    fill(c.night ? '#cd9769' : '#ebcf9e', 'M80-3L92-4L101 14Z') +
    line('#fff8da', 'M-5 0L91-4L101 13', 1.7, 0.9) +
    line(
      '#8b7b57',
      'M39 40Q47 24 64 11M50 26C62 24 75 18 77 12C65 12 53 18 50 26ZM45 32Q44 17 30 13Q30 26 45 32ZM44 32Q59 30 71 34Q50 39 44 32ZM51 24Q49 15 54 11Q58 17 51 24M29 36l7 1m-19-4l9 .3',
      1.2,
      0.87,
    )
  const pencil =
    fill('#713c34', 'M2 9L22 4H113L115 12H21Z', 0.39) +
    fill('#e6af64', 'M0 4L17 0H112V8H17Z') +
    fill('#5f4740', 'M-1 4L6 2V6Z') +
    fill('#da6335', 'M17 0H105V8H17Q21 6 18 4Q21 3 17 0Z') +
    fill('#ebcb89', 'M97 0H104V8H97Z') +
    line('#8b4430', 'M19 7H111', 2, 0.71) +
    line('#ffeea4', 'M23 1H111', 1.55, 0.87)
  return (
    layer('translate(8 253) rotate(-8)', page, 0.92) +
    oval(paint.shade, 377, 268, 75, 12) +
    layer('translate(325 278) rotate(-14)', pencil)
  )
}

function ruler(view, c, paint) {
  const dark = c.night ? '#56362d' : '#81462d'
  const edge = c.night ? '#f2bd72' : '#ffdf8f'
  const wood =
    oval(paint.shade, 75, 256, 41, 9) +
    fill(dark, 'M64 252V25Q64 15 78 14Q89 13 90 24V249L83 255Z') +
    fill(paint.timber, 'M60 250V25Q61 16 71 15Q83 14 84 25V250Z') +
    line(edge, 'M60 247V27Q60 16 71 15Q83 14 84 26V250', 1.6, 0.86) +
    line(dark, 'M64 29C62 75 68 82 64 145S67 210 64 235M76 28Q72 73 75 95T76 179', 1, 0.33) +
    oval(dark, 72, 23, 3.5) +
    line(edge, 'M70 26q2 2 4 0', 1) +
    // Unlike measurement marks, the ruler's printed ticks are always small.
    line(
      c.night ? '#ffdc9b' : dark,
      repeat(33, (i) => `M82 ${baseY + 5 - i * 5}h-${i % 2 ? 7 : 4}`),
      1,
      c.night ? 0.42 : 0.74,
    ) +
    fill(dark, 'M53 239H95L103 248V257H48V247Z') +
    fill(paint.timber, 'M48 247H103V256H48Z') +
    fill(edge, 'M53 239H95L103 247H48Z', 0.68) +
    fill(dark, 'M56 243L60 241H89L93 244Z') +
    line(edge, 'M49 248H102', 1.4)
  // The book of measurements travels with the pot. No implied starting
  // notch, no evenly spaced substitutes for the player's actual heights.
  const marks = view.marks.map(({ height }, i) => {
    const y = n(baseY - height)
    const newest = i === view.marks.length - 1
    const ink = newest ? '#a43127' : '#6c3031'
    const bright = newest ? '#fff5bf' : '#ffffe4'
    // Several measurements a minute apart can share a screen pixel. Cut
    // them side by side in the wood without changing their actual heights.
    let first = i,
      last = i
    while (first > 0 && view.marks[first].height - view.marks[first - 1].height < 5) first--
    while (last + 1 < view.marks.length && view.marks[last + 1].height - view.marks[last].height < 5) last++
    const slot = 37 / (last - first + 1)
    const x = 54 + (i - first) * slot
    const notch = `M${n(x)} 0H${n(x + slot - 3)}`
    return `<g class="sill-notch" transform="translate(0 ${y})">
      <path stroke="${c.night ? '#f7db9a' : '#3f594b'}" d="M93 0H${n(rootX + xAt(view.points, height))}" fill="none" stroke-width="1.3" stroke-dasharray="3 4" opacity="${newest ? 0.74 : first === last ? 0.4 : 0.16}"/>
      ${line(bright, notch, newest ? 5 : 3, 0.95)}
      ${line(ink, notch, newest ? 2.8 : 1.7)}
      ${newest ? fill(ink, 'M87-4L95 0L87 4Z') : ''}
    </g>`
  })
  return wood + marks.join('')
}

function pot(view, c, paint) {
  const obverse = view.face === 1
  const ridge = c.night ? '#f0b26f' : '#ffd088'
  const dark = c.night ? '#552c2b' : '#823428'
  const cream = '#fff8cd'
  const earth = repeat(28, (i) => {
    const x = 177 + ((i * 43) % 112)
    const y = 206 + ((i * 17) % 7) - 3
    return oval(
      ['#a7633f', '#48241b', '#d4925f'][i % 3],
      x,
      y,
      ((i * 7) % 3) + 1.6,
      ((i * 5) % 3) * 0.5 + 0.7,
      0.92,
    )
  })
  const shadow = layer(
    c.right ? '' : 'translate(460 0) scale(-1 1)',
    oval('#462532', 172, 271, 119, 16, 0.18) + oval(paint.shade, 184, 278, 137, 20),
  )
  const saucer =
    oval('#442824', 230, 279, 76, 11, 0.56) +
    fill(dark, 'M154 266Q157 283 171 284Q229 297 289 284Q303 283 307 266Z') +
    fill(paint.glaze, 'M155 267Q159 279 170 281Q229 295 289 281Q300 279 306 267Z') +
    oval(ridge, 230, 266, 77, 14.7) +
    oval('#9c4531', 230, 266, 72.4, 11.7) +
    oval(dark, 230, 266, 61, 10, 0.91) +
    line(cream, 'M158 270Q166 275 191 277M265 278Q291 276 301 270', 1.5, 0.7)
  const body =
    fill(dark, 'M163 222L177 269C183 281 273 282 283 269L297 221Z') +
    fill(paint.glaze, 'M162 217L177 266C183 279 274 279 283 266L298 216Z') +
    fill('#752c26', 'M163 220Q172 233 229 234Q285 234 295 228L298 216Z', 0.7) +
    line(dark, 'M178 262Q204 276 281 264M172 243L179 266', 1.5, 0.56) +
    layer(
      c.right ? 'translate(460 0) scale(-1 1)' : '',
      fill(paint.wax, 'M171 228L185 231L193 269L181 266Z') +
        line(cream, 'M176 235L178 241M180 246L183 255', 2, 0.54),
    ) +
    line('#ffe4a4', 'M195 264Q221 269 251 266', 1.2, 0.56) +
    layer(
      obverse ? '' : 'translate(460 0) scale(-1 1)',
      fill('#fff2b9', 'M199 251Q206 245 212 251T224 251Q218 260 212 255T199 251Z', 0.72) +
        oval('#ffdf92', 196, 246, 1.7) +
        line(ridge, 'M190 259L196 260M219 241L230 242M266 261L275 259', 1.36, 0.66),
    )
  const sun =
    oval(cream, 0, 0, 5.4) + repeat(8, (i) => layer(`rotate(${i * 45})`, line(cream, 'M0-8V-10', 1.75)))
  const moon = fill(cream, 'M4-9A9.2 9.2 0 1 0 8 4A8.1 8.1 0 0 1 4-9Z') + oval(cream, 6, -3, 1.5)
  const emblem = layer(
    obverse ? '' : 'translate(460 0) scale(-1 1)',
    layer('translate(255 249) rotate(-5)', obverse ? sun : moon),
  )
  const lip =
    fill(dark, 'M157 206Q153 220 163 223C190 238 275 235 300 221Q305 217 303 207Z') +
    fill(paint.lip, 'M156 205C156 218 151 221 183 226Q230 236 278 226Q306 222 304 211L304 205Z') +
    line(ridge, 'M160 217Q172 223 192 225M228 229Q259 229 276 225', 1.4, 0.87) +
    oval(ridge, 230, 206, 74.5, 15.5) +
    oval('#8c422d', 230, 205.8, 66.5, 11.7) +
    oval(paint.soil, 230, 207, 65, 10) +
    earth +
    line(cream, 'M174 214Q196 219 219 219M162 203Q175 195 206 194M287 214L297 211', 2, 0.86) +
    oval(dark, 230, 210, 14, 3, 0.45)
  const dotX = rootX + view.face * 39
  const dot = oval(dark, dotX, 222.5, 5.65, 5.3, 0.84) + oval(cream, dotX, 222, 4.4, 4.25)
  return shadow + saucer + body + emblem + lip + dot
}

// Interpolate a node on the real sequence of growth segments. A rotation
// is already reflected in the point list; only the leaf faces turn here.
function xAt(points, y) {
  const i = points.findIndex(([, h]) => h >= y)
  if (i < 0) return points.at(-1)[0]
  if (i === 0) return points[0][0]
  const [lx, ly] = points[i - 1],
    [rx, ry] = points[i]
  return lx + ((rx - lx) * (y - ly)) / (ry - ly)
}

function leaf(paint, x, y, side, size, tilt, young = false) {
  const light = young ? '#faffad' : '#daf098'
  const dark = young ? '#395d39' : '#174f40'
  // The transparent second wash follows the central vein. Keep the petiole
  // fixed in the stem even when the blade catches light.
  const shape = 'M3-2C6-20 29-22 46-17C36-3 23 9 3-2Z'
  return layer(
    `translate(${x} ${y}) scale(${n(size * side)} ${n(size)}) rotate(${tilt})`,
    line(dark, 'M0 0Q5-3 12-4', 4) +
      line('#fff2b2', shape, 4.7, 0.45) +
      fill(young ? paint.sprout : paint.leaf, shape) +
      fill(dark, 'M3-2Q21-13 46-17Q24 11 3-2Z', 0.19) +
      line(dark, shape, 1.95) +
      line(light, 'M3-2Q20-11 40-16M15-8L18-13M22-10L28-15M23-10L31-9M11-11Q18-17 28-17', 1.3, 0.85) +
      oval('#fff8ce', 12, -9, 1.3, 1.2, 0.8),
  )
}

function plant(view, paint) {
  const { points, face, height } = view
  const stem = `M230 210L${points.map(([x, y]) => n(rootX + x) + ' ' + n(baseY - y)).join(' ')}`
  let leaves = ''
  for (const [i, h] of [0, 34, 69, 103, 132].entries()) {
    if (h && h >= height - 3) break
    const x = n(rootX + xAt(points, h)),
      y = baseY - h
    const spread = i % 2 === 0 ? face : -face
    const size = h === 0 ? 0.96 : Math.min(1.15, (height - h) / 19)
    leaves += leaf(paint, x, y, spread, size, i % 2 ? 3 : -7, h === 0 && height < 15)
    leaves += leaf(paint, x, y, -spread, size * 0.83, i % 2 ? -11 : 6)
  }
  const tipX = n(rootX + points.at(-1)[0]),
    tipY = n(baseY - height)
  if (height > 2) {
    const scale = 0.27 + Math.min(height, 28) / 62
    leaves += leaf(paint, tipX, tipY, face, scale, -23, true)
    leaves += leaf(paint, tipX, tipY, -face, scale * 0.82, -9, true)
  }
  return `<g class="sill-sprout">
    ${line('#fff6c2', stem, 9, 0.48)}
    ${line('#234c38', stem, 6.4)}
    ${line('#8eb44a', stem, 3.4)}
    ${line('#e0e896', stem, 1)}
    ${leaves}
    ${oval('#e4ed88', tipX, tipY, 1.7)}
  </g>`
}

// Give each placement a distinct opts.id if displaying the same moment twice.
export function sillArt(view, opts = {}) {
  if (!view) return ''
  const c = lightOnGlass(view, opts.seed)
  const scope = opts.id ?? [view.at, view.face, view.marks.length, opts.seed].join('-')
  const { defs, ink } = paints(c, scope)
  const lean = view.points.at(-1)[0]
  const toward = Math.abs(lean) < 5 ? '茎尖靠近盆中央' : lean < 0 ? '茎尖偏左' : '茎尖偏右'
  const label =
    opts.label ??
    (c.east ? '晨窗' : '晚窗') +
      '，' +
      (c.night ? '夜里' : c.right ? '上午' : '下午') +
      '，' +
      view.weather +
      '。' +
      toward +
      '，盆沿亮点在' +
      (view.face === 1 ? '右' : '左') +
      '侧，木尺上有' +
      view.marks.length +
      '道刻痕。'
  return `<svg class="sill-art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"
    stroke-linecap="round" stroke-linejoin="round" focusable="false" role="img" aria-label="${escape(label)}">
    ${defs}
    ${sky(c, ink)}
    ${water(c, ink)}
    ${glass(c)}
    ${frame(c, ink)}
    ${sundries(c, ink)}
    ${ruler(view, c, ink)}
    ${pot(view, c, ink)}
    ${plant(view, ink)}
    <rect width="${W}" height="${H}" fill="${ink.paper}" opacity=".135"/>
  </svg>`
}

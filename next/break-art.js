// The camera looks over the resting person's own hands. The narrow strip
// above the desk is the glass, not the sill. No present-day objects,
// bystanders or volunteered messages enter a historical view.
const weatherTypes = ['晴朗', '海风', '多云', '小雨', '浓雾']
const poses = ['window', 'table', 'water', 'cost', 'helped', 'wish']
const W = 500,
  H = 316
const n = (v) => +v.toFixed(2)
const repeat = (count, fn) => Array.from({ length: count }, (_, i) => fn(i)).join('')
const escape = (v) =>
  String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const color = (v, fallback) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback)
const path = (fill, d, alpha = 1) => `<path d="${d}" fill="${fill}" opacity="${alpha}"/>`
const oval = (fill, cx, cy, rx, ry = rx, alpha = 1) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" opacity="${alpha}"/>`
const line = (stroke, d, w = 1, alpha = 1) =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" opacity="${alpha}"/>`
const rect = (fill, x, y, w, h, alpha = 1, r = 0) =>
  `<rect fill="${fill}" x="${x}" y="${y}" width="${w}" height="${h}" opacity="${alpha}" rx="${r}"/>`
const group = (transform, parts, alpha = 1) => `<g transform="${transform}" opacity="${alpha}">${parts}</g>`
const layer = (name, contents) => `<g class="break-${name}">${contents}</g>`
const ivory = '#fff3d0',
  sun = '#ffdc88',
  chalk = '#fffae9',
  dark = '#592d28',
  grain = '#71372b'
const mix = (a, b, q) =>
  '#' +
  [1, 3, 5]
    .map((i) => {
      const start = parseInt(a.slice(i, i + 2), 16)
      return Math.round(start + (parseInt(b.slice(i, i + 2), 16) - start) * q)
        .toString(16)
        .padStart(2, '0')
    })
    .join('')

// Same sky rhythm as the outdoor diorama. Both the island and the minute
// come from the event, never the current seat or today's clock.
function light(view) {
  const { weather: w, minute: m } = view
  const t = m / 60,
    k = Math.min(t, 24 - t)
  const wet = w === '小雨',
    fog = w === '浓雾',
    cloud = w === '多云',
    wind = w === '海风'
  const grey = wet || fog || cloud
  const smooth = (a, b, v) => {
    const x = Math.max(0, Math.min(1, (v - a) / (b - a)))
    return x * x * (3 - 2 * x)
  }
  const night = 1 - smooth(4.75, 6.42, k),
    dusk = (1 - smooth(0.16, 1.6, Math.abs(k - 5.95))) * (grey ? 0.35 : 1)
  const outdoors = (day, late, nightInk) => mix(mix(day, late, dusk), nightInk, night)
  const skyDay = wet
    ? ['#587795', '#92b1be', '#bdcbc5']
    : fog
      ? ['#9faeb1', '#c5cfc8', '#e5ddca']
      : cloud
        ? ['#729aba', '#b9d5d9', '#f6e7c9']
        : ['#4c99bf', '#c0e3e3', '#fff1b9']
  const waterDay = grey ? ['#a9c5c0', '#588c9d', '#2a5c79'] : ['#9ddfce', '#49a6ae', '#247396']
  const sky = skyDay.map((v, i) =>
    outdoors(v, ['#877ca1', '#e49b8c', '#ffe194'][i], ['#102641', '#203f69', '#617e9c'][i]),
  )
  const sea = waterDay.map((v, i) =>
    outdoors(v, ['#f3b694', '#9d8e9e', '#546d96'][i], ['#547899', '#305070', '#162e51'][i]),
  )
  const coat = color(view.look?.coat, '#268b89'),
    skin = color(view.look?.skin, '#edbc95')
  const table = ['table', 'wish'].includes(view.pose)
  // Keep the map usable without Three.js. The palette concordance test
  // checks every stripe colour against the 3D village.
  const canopy = ['#f06b47', '#f9a430', '#e66360', '#f58946'][(view.seed >>> 0) % 4]
  return {
    wet,
    fog,
    cloud,
    wind,
    grey,
    night,
    dusk,
    sky,
    sea,
    coat,
    skin,
    table,
    canopy,
    outdoors,
    west: t >= 12,
  }
}

function palette(c, id) {
  const paints = {}
  const defs = []
  function grad(key, colors, axis = 'y') {
    paints[key] = `url(#${id}-${key})`
    const type = axis === 'r' ? 'radialGradient' : 'linearGradient'
    const pos =
      axis === 'r'
        ? ''
        : axis === 'x'
          ? 'x2="100%" y2="0%"'
          : axis === 'xy'
            ? 'x2="100%" y2="100%"'
            : 'x2="0%" y2="100%"'
    defs.push(
      `<${type} id="${id}-${key}" ${pos}>` +
        colors
          .map((v, i) => {
            const [hex, opacity = 1] = v.split('/')
            return `<stop offset="${n(i / (colors.length - 1))}" stop-color="${hex}" stop-opacity="${opacity}"/>`
          })
          .join('') +
        `</${type}>`,
    )
  }
  grad('sky', c.sky)
  grad('sea', c.sea)
  grad('glow', ['#fffac8/.86', '#ffe599/.46', '#ffe796/0'], 'r')
  grad('edge', ['#563537/0', '#52242e/.01', '#4f1d32/.2'], 'r')
  grad('cast', ['#542335/.49', '#482634/.16', '#482634/0'], 'r')
  grad('timber', ['#644037', '#b86b3f', '#88412d', '#d2854e', '#9e462d'], 'x')
  grad('wood', ['#773a24', '#ba6432', '#e7a04d', '#a45d36'], 'x')
  grad('cornice', ['#f7ba63', '#b96a37', '#914827', '#603225'])
  grad('brass', ['#743b27', '#d1883a', '#ffd56a', '#bd6b28', '#753726'], 'xy')
  grad('cloth', ['#256960', '#9ad2bf', '#417e80', '#195567', '#86bdb4', '#2d726f'], 'x')
  grad('wheat', ['#f6cb79', '#ec9846', '#b55520', '#682a18'])
  grad(
    'desk',
    c.table ? ['#b76e40', '#ce7c3c', '#b86b3c', '#924729'] : ['#d18b4f', '#e8ad69', '#c4824d', '#a86442'],
  )
  grad('ray', ['#ffeda3/.65', '#fff1bf/.31', '#ffeaaf/0'], 'xy')
  grad('paper', ['#e7b878', '#ffeba9', '#fff2ce', '#f8d893'], 'x')
  grad('shade', ['#271620/.42', '#271620/0'], 'x')
  grad('linen', ['#69897c', '#21575a', '#153e49'], 'xy')
  grad('binding', ['#23515a', '#38817f', '#235459', '#19434c'], 'x')
  grad('varnish', ['#ffb450', '#ee6a2f', '#9e3325'])
  grad('sleeve', [mix(c.coat, '#fffad5', 0.32), c.coat, mix(c.coat, '#452535', 0.53)], 'xy')
  grad('denim', ['#7f98ae', '#385779', '#29415e', '#172846'], 'xy')
  grad('skin', [mix(c.skin, '#ffefbe', 0.45), c.skin, mix(c.skin, '#7e3435', 0.56)], 'xy')
  grad('drink', ['#f6f9dd/.66', '#66c2d7/.49', '#9be7e5/.56', '#277690/.64'])
  grad('glass', ['#ffffff/.54', '#a1e1e7/.02', '#8ad6dc/.07', '#faffee/.52'], 'x')
  defs.push(`<filter id="${id}-grain" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".78" numOctaves="3" stitchTiles="stitch" seed="23"/><feColorMatrix type="saturate" values="0"/></filter>
  <pattern id="${id}-paper-grain" width="104" height="104" patternUnits="userSpaceOnUse">
   <rect width="104" height="104" filter="url(#${id}-grain)"/></pattern>`)
  paints.grain = `url(#${id}-paper-grain)`
  return { defs: `<defs>${defs.join('')}</defs>`, paints }
}

function coast(c, p) {
  const x = c.west ? 180 : 310,
    y = 36 + 59 * c.dusk
  const clear = !c.grey
  const stars = !clear
    ? ''
    : repeat(35, (i) =>
        oval(
          ivory,
          60 + ((i * 173) % 371),
          5 + ((i * i * 7 + 41) % 86),
          i % 6 === 0 ? 1.7 : 0.8,
          0.9,
          (0.55 + 0.33 * Math.sin(i)) * c.night,
        ),
      )
  const clouds = group(
    'translate(-5 -2)',
    path(
      c.outdoors('#ffffff', '#fcbd91', '#50688b'),
      'M22 21Q37 31 67 24Q75 2 106 15C133-6 161 16 167 32Q190 23 204 39Q247 44 258 50Q202 53 174 51L82 58L21 65ZM208 80Q231 75 249 77Q270 63 280 72Q318 43 347 69Q375 49 405 58C408 41 455 40 474 60L477 86Q402 74 345 83Q261 89 208 80Z',
      0.63,
    ) + line(chalk, 'M111 55Q183 45 209 49M268 84L314 84M376 78L408 78', 2, 0.38),
    c.fog ? 0.18 : c.wet ? 0.62 : c.cloud ? 0.96 : 0.54,
  )
  const sunDisk = group(
    'translate(' + x + ' ' + n(y) + ')',
    oval(p.glow, 0, 0, 84) +
      oval('#fff9d4', 0, 0, 17.5) +
      line(chalk, 'M-28 6H-9M-41 8L-29 8M9 10H34', 1.1, 0.8),
    clear ? 1 - c.night : 0,
  )
  const hills =
    path(
      c.outdoors('#77a4a8', '#997c8a', '#2f4d70'),
      'M22 123L25 82Q44 60 88 92C118 115 160 85 185 114L213 121L260 122Q295 118 326 106C343 102 352 84 370 85Q395 86 411 76Q439 69 487 73V129Z',
      0.85,
    ) +
    path(c.outdoors('#548a89', '#966779', '#233956'), 'M283 123Q311 113 356 106L389 93Q427 90 489 41V133Z') +
    path(
      c.outdoors('#52836e', '#785365', '#213551'),
      'M15 129V64C43 70 61 94 95 97L110 104L131 105L170 122Z',
    ) +
    path(c.outdoors('#77aa6d', '#a36d5e', '#254561'), 'M16 90Q55 104 89 105Q118 116 150 114L171 129H16Z')
  const sea =
    rect(p.sea, 0, 122, 500, 98) +
    line(ivory, 'M60 122H425M127 126L385 126', 1, 0.6) +
    path(
      c.outdoors('#375a62', '#724352', '#1b3151'),
      'M16 103L61 109L85 114L114 112L130 125L163 126L178 133L123 136H16ZM466 92L430 102L402 104L374 114L350 121L330 127L405 132H466Z',
    ) +
    path(
      c.outdoors('#69985b', '#b56747', '#1b3345'),
      'M10 92Q62 105 110 108L134 121L118 122L69 118L58 113L16 114ZM454 84Q426 95 388 102L375 112L367 111L353 120Q392 122 422 115L472 116Z',
    )
  const waterMarks = repeat(42, (i) => {
    const u = 58 + ((i * 211) % 397),
      v = 131 + ((i * 43) % 61)
    return line(
      i % 3 === 1 ? '#214965' : chalk,
      `M${u} ${v}q${4 + 2 * (i % 3)} -1 ${10 + 7 * (i % 4)} -1`,
      1 + (i % 3) * 0.45,
      0.17 + (i % 4) * 0.07,
    )
  })
  const wind = c.wind
    ? line(
        chalk,
        'M2 81Q18 72 44 76T89 74Q106 70 96 63Q89 60 88 66M33 86Q62 90 91 80M152 46Q178 43 199 46T232 42Q241 36 232 32Q226 33 227 37M168 52H214M254 153Q275 148 287 152T331 152',
        1.8,
        0.78,
      )
    : ''
  const shine = layer(
    'reflection',
    group(
      'translate(' + x + ' 0)',
      repeat(12, (i) => {
        const u = 12 - (i % 5) * 6,
          v = 125 + ((i * i * 13) % 53)
        return line('#fff8ad', `M${u - (i % 4) * 6} ${v}l${6 + (i % 4) * 5} -.8`, 1 + (i % 3), 0.66)
      }),
      clear ? 0.91 - 0.8 * c.night : 0.23,
    ),
  )
  const mist = c.fog ? rect(c.outdoors('#e1e3d9', '#dfdcd5', '#8592a5'), 0, 0, 500, 194, 0.78) : ''
  const drops = c.wet
    ? layer(
        'rain',
        repeat(56, (i) => {
          const u = 34 + ((i * 151) % 405),
            v = 3 + ((i * 107) % 188)
          return line(chalk, `M${u} ${v}l-${(i % 3) + 2} ${6 + (i % 7)}`, 1, 0.53)
        }),
      )
    : ''
  return (
    rect(p.sky, 0, 0, 500, 152) +
    stars +
    sunDisk +
    clouds +
    hills +
    sea +
    waterMarks +
    shine +
    mist +
    drops +
    wind
  )
}

function latch(p, x, y) {
  return group(
    `translate(${x} ${y})`,
    rect(dark, -8, -13, 16, 29, 0.66, 5) +
      rect(p.brass, -8, -15, 16, 29, 1, 5) +
      oval(dark, 0, 0, 7) +
      oval(sun, 0, 0, 5.7) +
      path('#734124', 'M0-2L-37-5Q-48-1-37 7L0 6Z') +
      path(p.brass, 'M0-2L-37-6Q-47-2-38 4L0 4Z') +
      line(ivory, 'M-39-3L-6-1M-2-11H2', 1.45) +
      oval(grain, 0, 0, 1.45),
  )
}

function windowDetails(c, p) {
  const planks = repeat(2, (i) =>
    group(
      `translate(${i ? 451 : 0} 0)`,
      repeat(8, (j) => line(j % 3 === 2 ? sun : dark, `M${j * 6} 0q-3 25 -1 51t0 61q-4 34 1 89`, 1, 0.32)),
    ),
  )
  const frame =
    path('#864527', 'M51 0H59V175H439V0H450V186H51Z') +
    line('#ffdb8f', 'M58 0V175H439V0', 3) +
    line('#773929', 'M37 185H461', 4) +
    rect(p.cornice, 0, 187, 500, 22) +
    line('#ffdf86', 'M0 188H500', 3) +
    rect('#7a4532', 242, 0, 11, 176) +
    rect('#ffe7b4', 242, 0, 7, 176) +
    line('#944c28', 'M59 70H439', 9) +
    line('#ffe8bc', 'M59 69H439', 6) +
    path(
      chalk,
      'M150 0H202L78 171H59V141ZM209 0H218L93 172H85ZM341 0H393L273 172H254V133Z',
      c.night > 0.5 ? 0.035 : 0.12,
    )
  const curtain =
    path('#1a4255', 'M0 0H146C130 53 101 88 77 111C87 147 86 166 83 212L0 206Z', 0.33) +
    path(p.cloth, 'M-1-5H136C112 62 86 81 65 112Q80 140 73 193Q66 196 55 192Q41 209 23 198Q14 200-6 201Z') +
    line(
      ivory,
      'M95-4C81 57 47 80 38 111Q53 177 43 202M106-2C82 59 62 82 51 111Q61 178 57 190M120-2C89 74 77 83 59 111Q72 166 65 194M54-2Q47 38 16 108Q30 147 20 197',
      2,
      0.58,
    ) +
    line(
      '#c7e6d1',
      'M6 188Q24 187 26 184Q42 193 53 181Q61 188 72 181M0 192Q17 191 26 188Q38 196 54 186Q65 193 72 188',
      1.45,
      0.7,
    ) +
    path('#80471e', 'M0 88Q37 101 70 98L74 113Q17 109 0 100Z') +
    path(p.brass, 'M0 85Q34 98 70 95L75 110Q32 110 0 98Z') +
    line(ivory, 'M0 88Q26 99 68 98', 1.2, 0.84) +
    line(grain, 'M69 103Q104 105 88 136', 4) +
    line(sun, 'M69 103Q104 105 88 136', 2) +
    oval(grain, 87, 137, 6.5) +
    oval(p.brass, 87, 136, 5.4) +
    path(p.brass, 'M85 139L72 162Q80 165 93 168L91 140Z') +
    line(sun, 'M81 162L87 142M89 165L89 141')
  return (
    coast(c, p) +
    rect(p.timber, 0, 0, 52, 201) +
    rect(p.wood, 447, 0, 53, 201) +
    planks +
    frame +
    latch(p, 454, 111) +
    layer(c.wind ? 'breeze' : 'still', curtain)
  )
}

function loaf(p, x, y, s = 1) {
  const shape = 'M-41 9Q-52-1-33-17C-15-32 18-29 34-17Q52 0 40 9C22 18-23 18-41 9Z'
  return group(
    `translate(${x} ${y}) scale(${s})`,
    oval(dark, 1, 14, 52, 7, 0.56) +
      line(grain, shape, 2) +
      path(p.wheat, shape) +
      repeat(3, (i) =>
        group(
          `translate(${-19 + i * 19} ${(i - 1) ** 2 * 3})`,
          path('#b65d2d', 'M-5-25Q7-20 11-4Q7-3 4-6Z') +
            path('#ffdfa1', 'M-8-25Q3-21 8-5Q-5-11-8-25Z') +
            line('#fff2bd', 'M-6-21Q-2-12 6-6', 1.1),
        ),
      ) +
      line('#f8ab51', 'M-31 6Q-16 14 24 9', 2, 0.72),
  )
}

function doorway(c, p) {
  // Look from outside, under the bakery awning. The sign and the row of
  // loaves belong to the permanent facade, not to the person at the table.
  const striped = repeat(9, (i) =>
    group(
      `translate(${i * 47 + 93} -3)`,
      path(i % 2 ? '#fff0c8' : c.canopy, 'M0 0H48V32Q24 53 0 32Z') +
        line(grain, 'M0 30Q24 51 48 30', 1.1, 0.6) +
        line(ivory, 'M0 26H47', 1.4, 0.84),
    ),
  )
  const window =
    rect('#ffdf9e', 106, 0, 396, 206) +
    rect(p.timber, 103, 0, 23, 201) +
    rect('#734532', 257, 0, 235, 149) +
    rect(c.outdoors('#579c9e', '#a38067', '#e5ac65'), 266, 9, 219, 133) +
    rect('#7f472c', 266, 79, 219, 10) +
    rect(ivory, 265, 78, 222, 7) +
    rect(ivory, 365, 7, 8, 123) +
    path(ivory, 'M287 27H325L270 92H266V58ZM400 31H438L368 116H331Z', 0.15) +
    rect(p.cornice, 248, 134, 255, 75) +
    rect('#a55d30', 252, 154, 238, 48) +
    rect('#ffd17d', 246, 128, 260, 8) +
    line(dark, 'M249 149H498M250 146H498', 1.6, 0.84) +
    repeat(7, (i) => loaf(p, 267 + i * 35, 121 + (i % 2) * 3, 0.42))
  const board = group(
    'translate(453 71) rotate(4)',
    line(dark, 'M-20-43V-11M23-47V-11', 3.8) +
      rect('#5c3027', -44, -22, 88, 51, 1, 5) +
      rect('#955330', -42, -23, 84, 47, 1, 5) +
      rect('#a05b33', -40, -21, 80, 43, 1, 5) +
      line('#e9ab55', 'M-37-18H37V19H-37Z', 1.8) +
      group('rotate(-10)', loaf(p, 0, 0, 0.67)),
  )
  const door =
    rect('#7e3d29', 129, 20, 120, 195, 1, 19) +
    rect('#ad5b34', 138, 30, 102, 178, 1, 14) +
    rect('#8a432a', 151, 136, 80, 75) +
    line('#d58046', 'M148 190V133H230', 2) +
    oval('#7e3c27', 191, 85, 35) +
    oval('#ffe69e', 191, 83, 32) +
    oval(c.outdoors('#67b0b5', '#b58e71', '#efab56'), 191, 83, 27) +
    path('#fff6cd', 'M167 78Q171 62 190 58L169 97Z', 0.35) +
    line(ivory, 'M178 66Q188 59 196 62', 2.4)
  const knob =
    oval('#502419', 225, 137, 11, 13) +
    oval('#cc8151', 225, 134, 10, 12) +
    oval('#724125', 225, 137, 10, 10) +
    oval(p.brass, 226, 134, 10) +
    oval(ivory, 224, 130, 3.5, 3, 0.7)
  const side =
    path(c.outdoors('#8cb457', '#af9655', '#3f604d'), 'M0 165Q36 151 118 153L119 208H0Z') +
    path(c.outdoors('#f0cb89', '#d99264', '#786263'), 'M0 184Q43 169 130 191V204H0Z')
  return group('translate(-42 0)', coast(c, p)) + side + window + door + knob + striped + board
}

function runner() {
  return group(
    'rotate(-2 241 236)',
    rect(dark, -10, 225, 520, 33, 0.42) +
      rect('#f4d696', -10, 223, 520, 32) +
      line('#b5492a', 'M-10 228H510M-10 250H510', 4) +
      line('#a53f27', 'M-10 233H510M-10 245H510', 1.6) +
      line(ivory, 'M-10 235H510M-10 243H510', 1.25),
  )
}

function chair(p) {
  const back = 'M73 150Q123 125 190 137L190 170Q132 156 75 175Z'
  return group(
    'translate(-4 -17) rotate(-3 128 165)',
    rect(p.wood, 66, 131, 20, 99, 1, 9) +
      rect(p.wood, 179, 124, 20, 113, 1, 9) +
      repeat(3, (i) => rect(p.wood, 94 + i * 28, 147, 12, 78, 1, 4)) +
      line('#592727', back, 5) +
      path(p.cornice, back) +
      line(sun, 'M76 152Q122 131 187 138', 2) +
      line('#eb9a4a', 'M80 164Q109 154 145 155M151 155Q171 155 181 159', 1.6) +
      oval(p.brass, 81, 159, 4.2) +
      oval(p.brass, 183, 150, 4.2),
  )
}

// The reading chair faces the window. At home, an observer sees a lap,
// the rug and the panelling from the cutaway rather than a writing table.
function lap(p) {
  const knee = 'M75 328C90 244 106 210 154 206Q203 205 221 261L244 327Z'
  const leg =
    path(p.denim, knee) +
    line('#26384d', knee, 1.8) +
    line('#87acca', 'M99 273Q115 229 129 226M136 216Q160 204 181 219', 2, 0.6) +
    line('#22344e', 'M134 291L167 295M174 278Q183 273 201 274', 3, 0.42)
  return (
    rect(p.desk, 0, 182, 500, 134) +
    rect('#326163', 0, 182, 500, 54) +
    repeat(10, (i) => line('#1f4142', `M${i * 53} 182V238`, 2)) +
    rect(p.cornice, 0, 180, 500, 13) +
    rect('#8a4728', 0, 232, 500, 10) +
    oval('#a34727', 251, 309, 225, 62) +
    oval('#ffd086', 251, 309, 211, 59) +
    oval('#bc4f27', 251, 309, 202, 56) +
    oval('#de7541', 251, 309, 185, 50) +
    leg +
    group('translate(500 0) scale(-1 1)', leg)
  )
}
function desk(c, p) {
  const knots = repeat(25, (i) => {
    const start = ((i * 227) % 587) - 105,
      y = 212 + ((i * 83) % 114)
    return line(
      i % 4 === 1 ? ivory : grain,
      `M${start} ${y}q52 -4 88 -3t${65 + 17 * (i % 2)} -1`,
      n(0.5 + (i % 5) * 0.37),
      0.3,
    )
  })
  const light = c.west
    ? 'M288 201H426L330 326L141 326ZM98 201H268L116 326H-19Z'
    : 'M80 201H221L327 325H131ZM236 201H427L546 325H366Z'
  return (
    (c.table ? chair(p) : '') +
    rect(dark, 0, 196, 500, 22) +
    rect(p.desk, 0, 200, 500, 140) +
    knots +
    line('#7f3d26', 'M0 256L500 243M0 314L500 292', 2) +
    line('#ffbd61', 'M0 201H500M0 258L500 245M0 316L500 294', 1.5, 0.8) +
    (c.table ? runner() : '') +
    path(p.ray, light, c.grey ? 0.2 : 1 - c.night) +
    (c.night > 0 ? oval(p.glow, 285, 259, 251, 179, n(c.night * 0.71)) : '')
  )
}

function pencil(p) {
  return (
    path(dark, 'M0 6L25-3H155V12H25Z', 0.41) +
    path('#4d2e25', 'M0 3L21-4H149V10H21Z') +
    path('#ffda92', 'M0 2L25-5V9Z') +
    path('#916044', 'M2 2L25 3V9Z') +
    path('#352e37', 'M0 2L9-1L9 5Z') +
    path(p.varnish, 'M22-5H151V8H22L25 5L23 1L25-1Z') +
    line(ivory, 'M26-3H135', 1.5, 0.9) +
    line('#6a2228', 'M27 5H137', 1.3, 0.7) +
    rect(p.brass, 132, -5, 13, 13) +
    line('#fee79e', 'M134-4V6M142-4V6', 1.3) +
    rect('#de8862', 144, -5, 8, 13, 1, 2)
  )
}

function mark(ink, title) {
  return (
    line(ink, 'M-32 6Q-17 1 1 6T32 6M-25 15Q-15 12-1 15T26 14M-10 22H12', 1.4) +
    path(ink, 'M-27-3H27L20 3H-18ZM0-26L-22-7H0ZM5-23L22-7H5Z') +
    oval(ink, 21, -21, 5.4) +
    (title ? line(ink, 'M-9-35Q0-39 9-35M-5-31Q-2-34 3-32', 1.6) : '')
  )
}

// Use the same spine and projected desk plane before and after sitting.
// The inside pages are present during a live turn only. A history still
// contains the finished cover and never starts another turn.
function journal(p, resting, enter) {
  const left = 'M-135 1Q-67-6 0 2L0 110Q-48 97-135 106Z'
  const right = 'M-1 2Q70-7 135 2V105Q48 98 0 110Z'
  const closed = 'M-3-4Q6-8 24-6L139-4Q145-4 145 4L145 111Q145 119 137 119L8 119Q-5 120-5 105Z'
  let pages = '',
    cover = ''
  if (!resting || enter) {
    const leaf = (sign, d, face) =>
      group(
        `scale(${sign} 1)`,
        path('#13333d', 'M0 9Q79 0 144 6L144 117Q69 113 0 123Z') +
          path('#235a67', 'M0 3Q79-6 144-3L144 112Q69 108 0 119Z'),
      ) +
      group('translate(0 7)', path('#bd7f49', d)) +
      group('translate(0 3)', path('#ffce83', d)) +
      path(face, d) +
      group(
        `scale(${sign} 1)`,
        repeat(6, (i) => line('#a07443', `M17 ${25 + 12 * i}Q83 ${16 + 12 * i} 115 ${24 + 12 * i}`, 1, 0.42)),
      )
    const reverse =
      leaf(-1, left, '#ffedc4') +
      group('translate(-85 18) scale(.48 .42)', mark('#19506b', false)) +
      line(
        '#7d5b41',
        'M-107 38Q-96 33-65 36M-58 36H-42M-108 48H-95M-87 48Q-58 45-35 48M-111 61H-64M-50 61H-32M-95 70Q-84 69-68 71M-60 71H-57',
        2,
        0.55,
      )
    const open =
      leaf(1, right, p.paper) +
      rect(p.shade, 0, 4, 20, 104) +
      line('#67362c', 'M0 6V111', 1.6, 0.65) +
      path('#bc472e', 'M1 12L9 112L17 132L9 129L2 135L-1 104Z') +
      line('#ffb864', 'M1 26L6 109L10 125', 2, 0.82)
    pages = `<g class="break-opened"${enter ? ' display="none"' : ''}>${open}${layer('leaf', reverse)}</g>`
  }
  if (resting) {
    const book =
      path('#112e32', closed) +
      rect('#b27041', 2, 3, 138, 111, 1, 5) +
      rect(ivory, 2, -2, 135, 112, 1, 4) +
      line('#cd956a', 'M7 111H134M139 3V107', 1.4) +
      path('#bf462b', 'M11 92H26L29 131L21 126L13 130Z') +
      group(
        'translate(-5 -12)',
        path(p.linen, closed) +
          rect(p.binding, -5, -6, 16, 125, 1, 5) +
          line('#f3c979', 'M22 5H134V105H22ZM26 9H130V101H26Z', 1.7, 0.86) +
          line('#ffdb89', 'M71 21H83M70 89H86', 1.8) +
          group('translate(76 58) scale(1.18)', mark('#fcd579', true)) +
          line('#21373b', 'M18-6V117M17 0V112', 1, 0.61) +
          rect('#2d2833', 114, -5, 9, 123, 0.68, 1) +
          rect('#d97b39', 112, -5, 8, 122, 1, 1) +
          line('#ffcb6d', 'M114-3V113', 2, 0.92),
      )
    cover = layer('closed', book)
  }
  const ink = group(
    `translate(${resting ? '151 217' : '216 211'}) skewX(-15) scale(1.07 .69) rotate(-2)`,
    pages + cover,
  )
  const pen = resting ? 'translate(323 261) rotate(-10)' : 'translate(317 293) rotate(-35)'
  return (
    oval(p.cast, 232, 273, 232, 81, 0.9) +
    layer('binding', ink) +
    layer(resting ? 'put' : 'raised', group(pen, pencil(p)))
  )
}

// A small still can be printed on the player's own page; the caller supplies
// a distinct id when two copies share a sheet. The saved minute stays fixed.
let serial = 0
export function breakArt(view, opts = {}) {
  if (
    !view ||
    !poses.includes(view.pose) ||
    !Number.isInteger(view.minute) ||
    view.minute < 0 ||
    view.minute >= 1440 ||
    (!Number.isInteger(view.seed) && view.seed != null) ||
    !weatherTypes.includes(view.weather)
  )
    return ''
  const c = light(view)
  const me = view.pose === 'window' || view.pose === 'table'
  const resting = me && view.resting === true
  const enter = resting && opts.enter === true
  const id =
    opts.id == null
      ? 'ba-auto-' + ++serial
      : 'ba-id-' + Array.from(String(opts.id), (v) => v.codePointAt(0).toString(36)).join('-')
  const { defs, paints: p } = palette(c, id)
  const labels = {
    window: '自家窗前',
    table: '面包店长桌靠门的一端',
    wish: '在面包店的长桌边，朝门口望去',
    water: '窗边，两手握着水杯',
    cost: '窗边，手指攥紧了',
    helped: '窗边，双手放松摊开',
  }
  const label =
    opts.label ??
    [labels[view.pose], view.weather, me ? (resting ? '手记已经合上' : '手记还摊着') : '']
      .filter(Boolean)
      .join('，')
  const outside = c.table ? doorway(c, p) : windowDetails(c, p)
  const foreground = me ? journal(p, resting, enter) : hands(c, p, view.pose)
  return `<svg class="break-art${enter ? ' break-settle' : ''}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"
 focusable="false" ${label ? `role="img" aria-label="${escape(label)}"` : 'aria-hidden="true"'} stroke-linecap="round" stroke-linejoin="round">
 ${defs}
 ${layer('room', outside)}
 ${me || c.table ? desk(c, p) : lap(p)}
 ${foreground}
 ${rect('#191743', 0, 0, W, H, n(0.17 * c.night))}
 ${rect('#ff9e65', 0, 0, W, H, n(0.1 * c.dusk))}
 ${rect(p.edge, 0, 0, W, H, 0.84)}
 ${rect(p.grain, 0, 0, W, H, 0.165)}
 </svg>`
}

function cuff(c, p) {
  const cloth = mix(c.coat, '#361f26', 0.55),
    stitch = mix(c.coat, ivory, 0.64)
  const arm = 'M32 365C79 328 87 280 140 264L192 296Q183 333 123 382Z'
  const hem = 'M112 274Q155 284 179 320L197 301C181 278 154 262 130 258Z'
  return (
    line(cloth, arm, 3.6) +
    path(p.sleeve, arm) +
    line(stitch, 'M56 354Q77 331 96 311M109 283Q133 290 148 308', 2.4, 0.7) +
    line(cloth, 'M87 297Q121 291 163 332M88 301L73 315', 4, 0.47) +
    path(p.sleeve, hem) +
    line(cloth, hem, 2.1) +
    line(stitch, 'M128 261Q160 266 191 300M119 270Q154 281 178 310', 2.3, 0.94) +
    line(
      cloth,
      'M137 267L130 275M146 271L139 279M155 274L147 283M164 279L155 289M174 287L164 296M184 297L175 305',
      2.7,
      0.5,
    )
  )
}

function mug(p) {
  const glass = 'M199 174Q206 159 251 159Q295 159 301 174L293 255C292 281 206 281 206 255Z'
  const bottom = 'M207 257C212 276 289 276 293 257L292 269C288 287 212 287 208 269Z'
  return (
    oval(p.cast, 261, 272, 106, 32) +
    oval(grain, 252, 270, 48, 12, 0.38) +
    path('#d7f1e9', bottom, 0.88) +
    line('#477680', bottom, 1.6) +
    path(p.glass, glass) +
    line('#447171', glass, 4) +
    path(p.drink, 'M202 207Q207 194 250 194Q290 194 299 206L293 254C291 276 210 276 207 257Z') +
    line('#e6fffd', 'M203 175L209 251Q211 266 239 266M297 174L291 251Q289 262 270 265', 3.2, 0.89) +
    oval('#bde2e4', 250, 206, 47, 13, 0.92) +
    oval('#76bac9', 250, 204, 42, 9, 0.52) +
    line('#fafdec', 'M206 203C200 217 263 225 288 213M235 197Q286 195 294 206', 1.95, 0.83) +
    line('#23677c', 'M209 185C218 192 284 196 297 182', 2, 0.64) +
    line('#326f7a', 'M199 174C202 154 297 154 301 174C298 196 202 196 199 174Z', 3, 0.96) +
    line(ivory, 'M201 174C210 156 291 156 299 174C297 191 201 193 201 174Z', 3.2) +
    line(chalk, 'M212 186L218 238M220 199L225 241M287 194L283 229M242 268Q263 269 283 263', 2.55, 0.87) +
    line('#38646b', 'M237 260Q258 262 275 255M244 275H286', 1.2, 0.64) +
    oval(chalk, 283, 218, 4, 8, 0.54) +
    oval(chalk, 273, 244, 2, 3, 0.72)
  )
}

function grip(c, p) {
  const shape =
    'M133 274Q158 256 162 232C168 215 182 204 198 200Q202 204 201 218C221 206 235 204 239 213Q244 226 221 236L210 244Q199 280 176 297Z'
  const ridge = mix(c.skin, '#4c1923', 0.55),
    light = mix(c.skin, ivory, 0.51)
  return (
    path(p.skin, shape) +
    line(ridge, shape, 1.8) +
    line(ridge, 'M200 216Q191 225 180 227M211 243Q203 249 190 252M199 258Q188 269 183 269', 2, 0.62) +
    line(light, 'M158 248Q167 219 186 210M204 221Q224 207 235 214', 3, 0.86) +
    path(light, 'M217 218Q223 213 228 213L232 221L220 226Z', 0.72) +
    line(ridge, 'M221 226L231 220M220 227L215 220', 1, 0.56) +
    cuff(c, p)
  )
}

function restHand(c, p, tense) {
  const relaxed =
    'M136 273Q149 257 140 238L137 223Q139 211 148 217L155 226L158 207Q166 198 172 210L172 220L179 200Q188 190 193 203L191 221L201 210Q211 207 213 217L205 236L202 251Q213 242 225 244Q235 247 229 256C217 267 199 267 179 292Z'
  const curled =
    'M134 272Q147 259 148 238L157 215Q166 201 176 209Q183 196 195 203Q207 196 215 207C231 206 236 215 233 229L229 247Q245 257 232 269Q215 280 195 276L178 292Z'
  const shape = tense ? curled : relaxed
  const soft = mix(c.skin, ivory, 0.66),
    ridge = mix(c.skin, '#572020', 0.57)
  const details = tense
    ? line(
        ridge,
        'M174 210Q173 224 165 228M194 204Q191 213 190 228M214 207L211 227M164 239Q197 234 220 239M229 248Q206 245 188 257M233 267L221 267',
        1.8,
        0.71,
      ) +
      line(
        soft,
        'M153 234Q157 216 167 210M183 206H189M202 204L209 205M221 209L227 212M202 254Q218 248 228 251',
        2.9,
        0.79,
      )
    : line(
        ridge,
        'M155 225L162 235M172 218L174 235M191 220L185 236M201 250L199 260M182 247L175 258',
        1.65,
        0.58,
      ) +
      line(soft, 'M143 221L149 227M165 209V216M187 203L184 215M206 216L202 224M210 250L222 248', 4, 0.67) +
      line(ridge, 'M143 230L147 232M165 220L168 219M181 219H186M198 230L203 231', 1.1, 0.49)
  return (
    path(p.skin, shape) +
    line(ridge, shape, 1.8) +
    details +
    line(ridge, 'M160 278Q170 269 172 270', 1.7, 0.57) +
    cuff(c, p)
  )
}

function hands(c, p, pose) {
  const drinking = pose === 'water',
    worried = pose === 'cost'
  const palm = drinking ? grip(c, p) : restHand(c, p, worried)
  const spread = drinking ? 0 : worried ? 8 : pose === 'wish' ? -48 : -32
  const right = drinking
    ? 'translate(500 4) scale(-1 1)'
    : `translate(${500 - spread} ${worried ? 12 : 7}) scale(-1 1) rotate(${worried ? -5 : 4} 187 250)`
  const left = `translate(${spread} ${drinking ? 0 : worried ? -2 : 9})`
  const cast = oval(p.cast, 169, 280, 100, 41, 0.88)
  return (
    group(left, cast) + group(right, cast) + (drinking ? mug(p) : '') + group(left, palm) + group(right, palm)
  )
}

// The departure table uses the same places, before anyone sits down.
export { light, palette, windowDetails, doorway, desk, chair }

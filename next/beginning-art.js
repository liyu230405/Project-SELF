// A close-up from the writing desk in scenery-actions.js. Everything in this
// print comes from the exposure. In particular, a theme is a pencilled idea,
// never an object pulled from a later life or a copy of the private notebook.
const ink = '#342735'
const milk = '#fff7d8'
const bark = '#6c4036'
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const round = (x) => +x.toFixed(3)
const path = (fill, d, opacity = 1) => `<path d="${d}" fill="${fill}" opacity="${opacity}"/>`
const line = (stroke, d, w = 2, opacity = 1) =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" opacity="${opacity}"/>`
const draw = (fill, d, stroke = ink, w = 2) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`
const oval = (fill, x, y, rx, ry = rx, opacity = 1) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" opacity="${opacity}"/>`
const rect = (fill, x, y, w, h, opacity = 1, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" opacity="${opacity}"/>`
const group = (transform, parts, opacity = 1) =>
  `<g transform="${transform}" opacity="${opacity}">${parts}</g>`
const layer = (name, parts) => `<g class="beginning-${name}">${parts}</g>`
const mix = (a, b, t) =>
  '#' +
  [1, 3, 5]
    .map((i) => {
      const start = parseInt(a.slice(i, i + 2), 16)
      return Math.round(start + (parseInt(b.slice(i, i + 2), 16) - start) * t)
        .toString(16)
        .padStart(2, '0')
    })
    .join('')

function inks(id) {
  const defs = []
  function gradient(key, stops, direction = 'down') {
    const radial = direction === 'radial'
    const el = radial ? 'radialGradient' : 'linearGradient'
    const axis = radial
      ? ''
      : direction === 'across'
        ? 'x2="1" y2="0"'
        : direction === 'down'
          ? 'x2="0" y2="1"'
          : 'x2="1" y2="1"'
    const colors = stops.map((c, i) => {
      const [value, opacity = 1] = c.split('/')
      return `<stop offset="${round(i / (stops.length - 1))}" stop-color="${value}" stop-opacity="${opacity}"/>`
    })
    defs.push(`<${el} id="${id}-${key}" ${axis}>${colors.join('')}</${el}>`)
    return `url(#${id}-${key})`
  }
  defs.push(`<filter id="${id}-noise" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence baseFrequency=".84" numOctaves="3" type="fractalNoise" seed="23" stitchTiles="stitch"/>
    <feColorMatrix type="saturate" values="0"/>
  </filter><pattern id="${id}-grain" width="104" height="104" patternUnits="userSpaceOnUse">
    <rect width="104" height="104" filter="url(#${id}-noise)"/>
  </pattern>`)
  return {
    defs,
    gradient,
    grain: `url(#${id}-grain)`,
    halo: gradient('halo', ['#fff7aa/.86', '#ffdd84/.46', '#ffb653/0'], 'radial'),
    cast: gradient('cast', ['#532032/.83', '#622332/.51', '#903138/0'], 'radial'),
    edge: gradient('edge', ['#552340/0', '#64222d/0', '#38253a/.12'], 'radial'),
  }
}

// Match the day, dusk and night intervals of the other stills. A cloudy
// sunrise has a different sky from a clear one, even at the same minute.
function light({ minute, weather, seed, place }, p) {
  const wet = weather === '小雨',
    cloud = weather === '多云',
    fog = weather === '浓雾'
  const wind = weather === '海风',
    grey = wet || fog || cloud
  const home = place === '住处'
  const t = Math.min(minute, 1440 - minute) / 60
  const smooth = (x) => {
    const u = Math.max(0, Math.min(x, 1))
    return u * u * (3 - 2 * u)
  }
  const night = 1 - smooth((t - 4.75) / 1.67)
  const dusk = (1 - smooth((Math.abs(t - 5.95) - 0.16) / 1.44)) * (grey ? 0.35 : 1)
  const outside = (day, late, dark) => mix(mix(day, late, dusk), dark, night)
  const sky = wet
    ? ['#60819d', '#89b7c8', '#d1dcda']
    : fog
      ? ['#a7bdc3', '#cededa', '#f2eed3']
      : cloud
        ? ['#779bc2', '#c1dfe2', '#fbeac3']
        : ['#4799cf', '#98e0df', '#fff4b5']
  return {
    wet,
    fog,
    wind,
    grey,
    home,
    night,
    dusk,
    outside,
    sunX: home ? 390 : minute < 720 ? 71 : 424,
    sunY: Math.round(18 + (12 - t) * 11),
    sky: p.gradient(
      'sky',
      sky.map((v, i) =>
        outside(v, ['#917daf', '#fea388', '#ffde86'][i], ['#10213f', '#203e6d', '#617499'][i]),
      ),
    ),
    sea: p.gradient('sea', [
      outside(grey ? '#a2c2c4' : '#81ddce', '#ffc989', '#48799b'),
      outside(grey ? '#628e9b' : '#40afa9', '#928a96', '#2f516f'),
      outside('#246884', '#5f5983', '#152e53'),
    ]),
    roof: ['#e26040', '#357f9d', '#af5b64', '#31988a'][seed % 4],
    trim: ['#268889', '#45769d', '#649259', '#529783'][seed % 4],
  }
}

function fabric({ skin, hair, coat, style }, c, p) {
  const shade = mix(skin, '#73222e', 0.25)
  const rose = mix(skin, '#ed5e45', 0.64)
  return {
    style,
    skin,
    hair,
    shade,
    glow: mix(skin, '#ffdfaa', 0.53),
    contour: mix(skin, '#421a28', 0.7),
    cheek: p.gradient('skin', [mix(skin, '#ffebc5', 0.27), skin, shade], 'diagonal'),
    blush: p.gradient('blush', [rose + '/.86', rose + '/.5', rose + '/0'], 'radial'),
    hairline: mix(hair, '#181327', 0.62),
    fringe: p.gradient('hair', [mix(hair, '#ffe0a4', 0.24), hair, mix(hair, '#25152a', 0.32)]),
    glint: mix(hair, '#ffdcad', 0.57),
    coat: p.gradient('coat', [mix(coat, milk, 0.31), coat, mix(coat, '#301d35', 0.52)], 'diagonal'),
    stitch: mix(coat, milk, 0.6),
    seam: mix(coat, '#22152b', 0.77),
    shadeCoat: mix(coat, '#2e1937', 0.49),
    rim: c.outside('#fff5bc', '#ffce77', c.home ? '#ffcb88' : '#9ad9fc'),
    strength: c.grey ? 0.46 : 0.86,
  }
}

// Each cut has a silhouette behind the shoulders, a fringe falling towards
// the page, and the direction in which the light catches the part.
const haircuts = [
  // Short
  [
    'M-95-16Q-102 10-88 27L-96 38L-69 40L-75 49L-50 50Q-38 68-7 72L19-9Z',
    'M-78 21C-109 18-108-33-82-55Q-65-72-33-74Q-4-77-19-92Q9-94 24-76C67-74 106-49 98-4L92 10L83-10Q66-2 48-5L57-13Q34 4-5-2L-31-1Q-45 3-48 26L-57 14L-67 15Z',
    'M-90-7Q-87-40-54-52M-79-34Q-60-60-13-58M-35-47Q-5-61 36-57M31-48Q58-49 75-32',
    'M-78 2Q-73-17-57-23M-30-2Q-10-6-1-17M13-4Q34-9 44-21M65-10Q79-16 80-23M3-81L13-76',
  ],
  // Short curls
  [
    'M-92-31Q-110 15-90 33Q-90 56-68 53Q-57 74-37 63Q-19 78 5 70L49-24Z',
    'M-79 32Q-110 29-102 6Q-124-15-101-32Q-107-58-80-60Q-73-84-49-78Q-21-100-2-80Q29-95 46-75Q75-80 82-56Q112-46 97-21Q110-11 92 9L80-9Q62 4 49-6Q24 12 6-3Q-15 7-29-4Q-34 14-52 25L-60 13Z',
    'M-99-10Q-99-22-87-21M-89-41Q-86-51-69-45M-64-60Q-53-73-40-62M-35-53Q-25-76-6-64M5-67Q21-77 31-61M44-54Q59-69 73-48',
    'M-85 11Q-85-5-67-6Q-70-24-52-26M-53-43Q-37-56-23-38Q-14-26 1-37M3-19Q26-4 38-24M52-16Q66-5 74-23',
  ],
  // Bob
  [
    'M-95-22C-97 20-93 41-110 63Q-95 72-71 69L-68 62L-67 71Q-50 76-24 73L73 63Q91 39 92-20Z',
    'M-89 43C-116-5-100-62-44-75C29-96 106-63 97 8L93 15Q81 2 73-13Q41-3 5-6L-3-20L-9-5L-30-7Q-46 11-39 57L-48 51L-51 35Q-51 49-61 60Q-59 32-69 20Z',
    'M-90-8Q-87-39-62-51M-78-25Q-56-59-24-56M-38-47Q-12-67 34-55M36-49Q62-48 80-26',
    'M-75 1Q-77-31-43-51M-60 12Q-61-20-29-40M15-11Q31-18 31-32M53-12Q63-22 62-36',
  ],
  // Long
  [
    'M-94-27C-103 15-76 58-109 94L-130 110Q-100 117-82 102L-92 119C-58 131-42 105 3 115Q61 127 94 103Q71 74 95-21Z',
    'M-89 42C-119-9-93-63-41-77C28-96 105-58 95 9Q61-2 44-35Q36-12-17-1Q-48 10-40 57Q-60 45-57 13L-70 9Z',
    'M-93 2Q-87-32-66-48M-77-17Q-57-57-27-56M-45-39Q-23-61 18-60M42-53Q70-46 77-27',
    'M-59 5Q-48-13-22-18T35-45M14-43Q4-29-18-24M49-47Q68-14 86-9',
  ],
  // Bun
  [
    'M-95-30Q-114 10-75 46Q-51 68-9 68L53-23Z',
    'M-83 24C-125-38-66-81-6-77C56-77 102-52 94 8L84-14Q31-14-9-40Q-17-9-36-1L-49 28L-61 9L-72 12Z',
    'M-88-12Q-77-42-49-48M-66-30Q-45-58-17-58M-14-63Q20-67 47-52M18-52Q55-45 73-30',
    'M-75 5Q-66-21-43-31M-22-35Q-30-17-47-11M-7-45Q20-24 58-22M50-37L73-26',
  ],
  // Waves
  [
    'M-94-18Q-119 12-90 34Q-96 53-67 55Q-39 75-9 66L36-28Z',
    'M-80 31Q-108 9-100-11Q-112-43-71-51Q-54-80-13-71Q17-88 40-65Q79-66 83-41Q105-24 94 10L78-13Q58 9 28-9Q10 2-15-11Q-32-12-36-20Q-34 9-50 28L-60 15Z',
    'M-91-15Q-89-38-64-36M-60-46Q-43-68-16-55M-33-50Q-11-64 12-52M11-57Q27-66 33-49M47-48Q66-52 73-35',
    'M-83 2Q-75-19-47-15Q-45-33-23-35M-16-22Q-3-11 21-26M32-19Q60-5 68-23',
  ],
]

const tilt = 'translate(211 108) rotate(11)'
function back(f) {
  const bun =
    f.style !== 4
      ? ''
      : group(
          'translate(-8 2) scale(.94)',
          draw(f.fringe, 'M-65-38C-96-45-103-73-85-86C-66-102-36-96-29-79Q-23-56-40-44Z', f.hairline, 2.6) +
            line(f.glint, 'M-89-67Q-86-84-65-86M-71-79Q-56-90-38-77', 3.4, 0.62) +
            line(f.hairline, 'M-81-65Q-79-81-59-83M-49-81L-41-75', 1.7, 0.77),
        )
  const lengths =
    f.style === 3
      ? 'M-93 1C-88 36-73 78-108 101M-80 36Q-69 76-89 96M-83 111Q-61 89-63 55M-45 59Q-39 90-61 111M-93 85Q-104 104-115 105'
      : f.style === 2
        ? 'M-93 13Q-87 43-100 59M-83 32L-88 60M-78 50L-80 63'
        : ''
  return group(
    tilt,
    bun +
      draw(f.hair, haircuts[f.style][0], f.hairline, 2.2) +
      (lengths ? line(f.glint, lengths, 2.5, 0.46) : ''),
  )
}

function eye(x, y, width, toward) {
  return group(
    `translate(${x} ${y}) scale(${width} 1)`,
    path('#fff8dc', 'M-12-5Q-4-14 8-8C15 1 10 10 1 11Q-13 12-12-5Z', 0.84) +
      group(
        `translate(${toward} 5.5)`,
        oval('#281d2c', 0, 0, 8.3, 8.8) +
          path('#b16c41', 'M-6 2Q0 7 6 1Q1 11-6 2Z') +
          oval('#fffdfa', 2.8, -3.8, 2.7, 3.2) +
          oval('#ffd283', -2.5, 4.9, 1.2),
      ) +
      path(ink, 'M-15-5Q-5-13 8-9L12-5Q-4-9-15-2Z'),
  )
}

function portrait(f) {
  const [, shape, glint, locks] = haircuts[f.style]
  const face =
    'M-73 9C-73-43-45-59 3-59C58-59 84-44 89-7C91 12 101 26 91 44C82 66 52 79 23 78Q-24 78-57 45Q-74 34-73 9Z'
  return group(
    tilt,
    draw(f.cheek, face, f.contour, 2.5) +
      path(
        f.contour,
        'M-62 30Q-45 64-10 71Q-29 53-28 21L-21-1Q4 10 38 1L80-12L90 9L86-18L3-49L-64-24Z',
        0.19,
      ) +
      line(f.glow, 'M92 30Q90 62 43 74M33 75L24 75', 2.35, 0.74) +
      oval(f.blush, -10, 47, 33, 16) +
      oval(f.blush, 81, 43, 13, 11) +
      line(
        mix(f.skin, '#c54f3b', 0.8),
        'M-23 50L-19 44M-14 50L-10 44M-5 50L-1 45M76 47L79 42M83 47L86 42',
        1.6,
        0.75,
      ) +
      path(mix(f.hair, ink, 0.46), 'M-6 11Q6 3 22 8Q27 12 21 12Q5 8-6 11ZM58 10Q71 1 79 8Q68 6 60 13Z') +
      eye(9, 28, 1.02, 1.8) +
      eye(71, 26, 0.75, -0.4) +
      path(f.glow, 'M47 30L55 39L46 41Z', 0.7) +
      line(f.contour, 'M51 34L55 39Q53 42 48 41', 1.95, 0.92) +
      oval(f.glow, 47, 36, 1.4, 1.7, 0.94) +
      line('#3d1a2a', 'M26 55Q36 61 49 56', 3.05) +
      line(f.glow, 'M31 62Q37 64 42 62', 1.7) +
      draw(f.fringe, shape, f.hairline, 2.7) +
      line(f.glint, glint, 7, 0.32) +
      line(f.glint, glint, 2.1, 0.77) +
      line(f.glint, 'M-42-48L-39-53M-31-50L-29-55M29-54L33-51M39-52L40-48M46-47L47-44', 2, 0.49) +
      line(f.hairline, locks, 1.9, 0.88) +
      line(f.rim, 'M39-63Q55-60 69-48M73-45L78-39M91 21Q97 38 83 51M78 57L68 63', 2.4, f.strength) +
      draw(f.cheek, 'M-53 25C-68 3-87 13-84 28C-83 41-63 54-52 42', f.contour, 2.2) +
      path(f.contour, 'M-76 26Q-69 16-60 29Q-67 25-65 37Q-75 35-76 26Z', 0.51) +
      line(f.glow, 'M-81 27Q-82 17-71 16', 2.5, 0.8),
  )
}

function coat(f) {
  return (
    draw(
      f.coat,
      'M120 222Q126 165 163 154Q189 145 239 149C312 150 336 168 347 220L350 237L117 239Z',
      f.seam,
      2.7,
    ) +
    path(f.shadeCoat, 'M155 161Q163 198 240 199Q288 200 315 176Q338 206 334 232L152 222Z', 0.64) +
    line(f.seam, 'M166 182Q166 197 176 223M295 188L288 223', 2.5, 0.8) +
    line(f.stitch, 'M173 190L181 215M285 200L281 219M171 158Q144 160 135 189', 2, 0.84) +
    path(milk, 'M241 187L252 188L250 226L239 227Z') +
    oval(f.seam, 232, 211, 6.5) +
    oval('#ffba41', 232, 209, 5.3) +
    oval(milk, 230, 207, 1.6) +
    draw(f.skin, 'M187 131H255L257 168Q227 193 188 165Z', f.contour) +
    path(f.contour, 'M190 137Q227 126 253 158L252 176Q203 173 190 165Z', 0.55) +
    draw(milk, 'M174 154Q211 190 264 164L277 176Q235 224 165 169Q163 158 174 154Z', f.seam) +
    line(
      '#cd9465',
      'M168 164Q212 204 261 185M175 162L170 167M180 167L176 173M187 170L183 177M195 174L192 181M203 178L200 185M211 181L209 188M220 184L218 191M230 185L229 192M239 185L239 192M248 184L249 190',
      1.8,
      0.88,
    ) +
    line(f.rim, 'M291 159Q300 161 307 163', 2.9, f.strength)
  )
}

// Cuffs are knitted to match the collar, as in meet-art.
function cuff(x, y, angle) {
  return group(
    `translate(${x} ${y}) rotate(${angle})`,
    draw(milk, 'M-8-19Q-3-24 9-21Q4 1 10 19Q4 25-8 21Q-15 1-8-19Z', '#76513c', 1.95) +
      line('#c3895e', 'M-7-15L2-16M-9-9L2-10M-10-3L3-4M-10 4H2M-9 10L4 9M-7 16L5 15', 1.75, 0.85) +
      line('#fffef0', 'M5-18Q1-2 7 17', 2.6),
  )
}

function steady(f) {
  return (
    draw(f.coat, 'M159 159C128 146 102 190 126 223Q142 234 160 212L150 199Q159 189 164 172', f.seam, 2.6) +
    path(f.shadeCoat, 'M122 191Q121 208 132 213Q143 216 152 205L155 215L127 224Z', 0.67) +
    line(f.stitch, 'M150 161Q124 161 124 184M122 191L124 199', 2.8, 0.76) +
    line(f.shadeCoat, 'M144 181Q145 196 128 200M145 190Q148 187 149 182M132 203L143 202', 2.5) +
    draw(
      f.cheek,
      'M149 203Q156 201 164 203Q179 201 190 210L203 217Q208 221 205 225Q201 229 189 224L192 231C194 239 185 242 180 235C180 242 170 244 166 236Q159 243 153 235Q144 227 142 218Z',
      f.contour,
      2.3,
    ) +
    path(
      f.contour,
      'M149 216Q161 237 168 232L173 237L181 231Q187 239 191 232Q189 241 179 236Q173 243 166 236Q158 242 153 234Z',
      0.19,
    ) +
    line(f.contour, 'M166 236L160 224M180 235L174 221M189 224L186 218', 1.9, 0.84) +
    line(f.glow, 'M163 205Q179 203 189 212L201 219M173 214L177 216M184 222L187 229', 2.8, 0.86) +
    cuff(144, 213, 31)
  )
}

// The nib and the last stroke share a point. The pencil slips between
// the thumb and index finger, with the remaining fingers on the paper.
function pencil() {
  return layer(
    'pencil',
    group(
      'translate(267 248) rotate(31)',
      draw('#ffd18d', 'M-6-21L0 0L6-21Z', ink, 1.9) +
        draw('#f4a62d', 'M-6-113H6V-19L3-21L0-19L-3-21L-6-19Z', '#58312b', 2.3) +
        path('#b34c29', 'M2-111H5V-22L2-23Z', 0.76) +
        line('#ffef9e', 'M-3-110V-25', 2.85) +
        draw('#d54333', 'M-6-110V-121Q-5-126 0-126Q5-126 6-121V-110Z', ink, 2.1) +
        line('#ffaf73', 'M-3-121V-115', 2.2) +
        draw('#f8dd8e', 'M-7-112H7V-104H-7Z', ink, 1.6) +
        line('#b5774d', 'M-5-108H5', 1.3) +
        path('#2d2030', 'M-3-9L0 1L3-9Z'),
    ),
  )
}

function writing(f) {
  const sleeve =
    draw(
      f.coat,
      'M305 158C332 153 356 166 370 199Q383 226 348 239L321 239L316 207Q311 180 298 178',
      f.seam,
      2.6,
    ) +
    path(f.shadeCoat, 'M318 190Q331 198 351 196L340 204L364 199Q363 224 327 221L316 209Z', 0.68) +
    line(f.stitch, 'M311 162Q334 159 353 187M357 192L361 199M368 208Q375 222 354 231', 2.6, 0.73) +
    line(f.seam, 'M344 187Q354 197 341 205M354 204L364 199M347 192L337 187', 1.85, 0.72)
  const palm =
    draw(
      f.cheek,
      'M338 208Q327 194 310 194C307 188 295 188 290 195L278 208Q274 215 281 219Q288 222 295 214L294 227Q296 241 311 242Q326 243 338 233L343 227Z',
      f.contour,
      2.3,
    ) +
    path(f.contour, 'M301 211Q304 222 290 221Q294 239 312 241Q326 241 339 229Q313 237 301 211Z', 0.31) +
    line(f.glow, 'M280 210L291 198Q298 190 304 195M318 201L324 204', 2.8, 0.74)
  const fingers =
    draw(
      f.cheek,
      'M322 206Q299 189 288 202L282 213C278 221 289 225 294 219L300 213L307 215Q294 214 292 221Q289 228 297 230Q296 238 309 239Q326 247 338 231',
      f.contour,
      2.2,
    ) +
    path(f.shade, 'M297 230Q302 234 316 230Q326 227 334 224L336 230Q323 244 309 238Q299 238 297 230Z', 0.83) +
    line(f.contour, 'M307 215L313 216M297 230Q307 231 311 228M309 239L318 237', 1.86, 0.91) +
    line(f.glow, 'M286 211Q294 195 313 204M299 219L308 220M305 234L310 233M330 215L330 218', 2.75, 0.86)
  return sleeve + palm + pencil() + fingers + group('translate(340 218) scale(-1 1)', cuff(0, 0, 24))
}

// Quick graphite marks and a second, red pencil pass. The motifs echo
// the tools on the later invitation, with no title, quotation or outcome.
const doodles = {
  木工: [
    'M-19 14L2-7L8-2L-11 20Q-15 22-19 14ZM-11-15L-5-22L1-18L3-14Q9-11 14-6Q20 1 17 10L10 1L6 1L-4-10L-7-10Z',
    'M-24-6L-20-4M-20-13L-16-10M-11 13L-6 8M4 14L14 13M7 19L19 18',
  ],
  种植: [
    'M-3 17C-3 1-3-6 13-15M-3 8L-15-5M1-2Q-2-19 22-21Q20-1 1-2ZM-6 5Q-22 8-24-11Q-5-11-6 5Z',
    'M-18 18Q-7 14 11 18M-7 22L8 22M8 6L15 4M-10-16L-13-21',
  ],
  烹饪: [
    'M-17 16L-3-1C-8-13 10-30 19-20C30-8 12 8 3 3L-12 20ZM-2-3Q7-21 16-18Q20-13 2 1M-2-1L4 4',
    'M-16 3L-24-2M-12-5L-17-13M7 14Q14 14 18 9M9 19L22 15',
  ],
  摄影: [
    'M-24-10L-13-11L-10-18L6-19L11-11L22-11L24 15L-23 17ZM-8 3C-9-10 9-10 9 2C11 15-8 15-8 3ZM-20-15H-16',
    'M-19-5H-13M15-5H18M-4 5Q-4 9 2 8M14-17L19-23M20-15L26-18',
  ],
  绘画: [
    'M-10 17C-30 9-27-13-4-18C13-21 27-4 13 0Q4 3 6 9Q12 22-10 17ZM-12 4C-13-2-6-3-6 2C-5 8-11 9-12 4ZM13 19L21 2Q26-1 24-9L18-3L18 1Z',
    'M-15-3L-14-5M-6-10L-4-11M4-11L6-10M-5 12H-2M15 12L19 13',
  ],
  写作: [
    'M-19 17L11-11M-12 9Q-14-19 23-22Q24-9 16-4L10-3L14-1Q5 13-12 9Z',
    'M-15 18Q-11 14-4 16Q6 19 16 12M-19 24L8 22M-3-7L-3-12M4 1L10 0',
  ],
  编程: [
    'M-13-11L-23-1L-13 8M13-13L23-3L14 7M6-18L-5 11',
    'M-22 18C-16 10-10 23-3 17Q3 12 8 16Q16 21 21 15M-7 22H14',
  ],
  航海: [
    'M-18 0C-18-23 17-28 18-3C22 22-16 28-18 0ZM-9 12L-3-5L9-13L4 4Z',
    'M-20 0H-14M14-2H21M-2-22V-15M2 15V21M-3-4L3 4M8-12L0-2',
  ],
  音乐: [
    'M-9 1L-11-12C-11-25 7-26 8-13L10 0C9 12-8 13-9 1ZM-16-3Q-14 17 2 15Q16 14 17-5M2 15V21M-7 22L10 21',
    'M-8-11H-4M-8-5H-4M5-11H8M4-6H8M-17-16L-21-18M14-15L20-20',
  ],
  天文: [
    'M-3-18C-23-18-29 8-11 16Q5 23 15 7C-6 16-16-7-3-18Z',
    'M10-19L13-12L21-11L14-7L12 0L9-6L2-9L9-12ZM16 11L21 15M-22-13L-19-10',
  ],
  运动: [
    'M-22 1L-18-14Q-11-8-6-15L9-2Q23-2 23 10Q-2 15-23 11ZM-22 5Q0 10 22 5M-4-9L-8-4M2-5L-2 0',
    'M-13 1L-10 1M-5 1L-3 1M7-11L14-14M9-7L22-9M-14 18H13',
  ],
  阅读: [
    'M-23-13Q-13-18-1-10Q10-19 22-15L23 12Q11 9 1 16Q-9 10-22 14ZM-1-10L0 16M-17-5L-7-4M-16 2L-8 3M7 3L16 1',
    'M8-12V-3L12-6L16-5L15-15M-17 19Q-10 17-2 21M3 21L18 17',
  ],
}

function doodle(theme) {
  const [sketch, accent] = doodles[theme]
  return layer(
    'doodle',
    group(
      'translate(184 261) skewX(-4) scale(1.21 .88) rotate(-5)',
      group('translate(-1.5 1.7)', line('#785242', sketch, 1.8, 0.24)) +
        line('#315568', sketch, 3.25) +
        line('#c95539', accent, 3.2),
    ),
  )
}

function notebook(p, theme) {
  const board =
    'M120 212Q126 208 135 208L244 211L351 207Q362 207 365 215L395 287Q397 297 388 299L257 301Q240 308 222 302L95 303Q84 303 87 293Z'
  const left = 'M124 212Q188 204 242 215L240 292Q178 283 97 292Z'
  const right = 'M242 215Q293 204 356 210L384 289Q308 283 240 292Z'
  const pages = left + right
  const sheet = p.gradient('sheet', ['#ffd291', '#fff1c7', '#fffde9'])
  const binding = p.gradient('binding', ['#935639/0', '#643438/.46', '#c97942/0'], 'across')
  const strokes =
    'M267 248Q277 245 282 247M289 246L299 245M262 258Q274 256 286 257M293 256L303 255M308 256L337 255M266 267L282 266M288 267Q319 263 344 266M279 277L310 275M318 275L329 276'
  return layer(
    'notebook',
    oval(p.cast, 236, 299, 259, 27, 0.8) +
      draw('#154650', board, '#462837', 2.25) +
      group('translate(0 -5)', draw('#287676', board, '#183e44')) +
      path('#154650', 'M220 287L220 302Q238 308 257 301L258 288Z') +
      line('#57b8a1', 'M101 299Q158 298 211 299M259 296L382 294', 1.7) +
      group('translate(0 8)', path('#b87343', pages)) +
      group('translate(0 6)', draw('#f7c174', pages, '#865136', 1.1)) +
      group('translate(0 3)', path('#fff5ce', pages)) +
      draw(sheet, pages, '#976043', 1.4) +
      path(binding, 'M220 213L239 216L259 212L260 290L240 293L218 289Z') +
      line('#8f5033', 'M242 216L240 291', 1.95) +
      line('#ffefac', 'M245 216L244 284', 1.4) +
      draw('#dd4e37', 'M237 280L246 279L253 308L246 304L240 310Z', '#9a322c', 1.25) +
      line('#ffb855', 'M241 283L244 301', 1.75) +
      repeat(5, (i) => line('#668593', `M${259 + i} ${232 + i * 11}q45-5 ${89 + i * 3}-3`, 1, 0.29)) +
      line('#bd493a', 'M139 282Q180 278 215 281', 3.1, 0.83) +
      line('#99602f', 'M202 225L220 226M197 232L223 234M144 249L138 257M138 262L130 268', 2, 0.42) +
      doodle(theme) +
      line('#465565', strokes, 2.7, 0.87) +
      line('#bd493a', 'M289 237L326 236', 2.7, 0.76) +
      oval(p.cast, 168, 229, 61, 17, 0.64) +
      oval(p.cast, 317, 237, 77, 20, 0.67) +
      path('#845340', 'M267 248L361 226L349 219L277 241Z', 0.24) +
      oval(ink, 267, 248, 2.7, 1.6, 0.84),
  )
}

function penPot(p) {
  const stick = (x, y, angle, col) =>
    group(
      `translate(${x} ${y}) rotate(${angle})`,
      draw(col, 'M-5 6V-48L0-63L5-48V6Z', bark, 1.7) +
        path('#ffdda1', 'M-4-48L0-60L4-48L1-50L-2-47Z') +
        path(ink, 'M-2-56L0-63L2-56Z') +
        line(milk, 'M-2-42V-5', 1.9, 0.68),
    )
  const tin = p.gradient('tin', ['#a73331', '#f07146', '#c64332', '#8f3434'], 'across')
  return group(
    'translate(62 221)',
    oval(p.cast, 0, 63, 65, 15, 0.85) +
      oval(bark, 0, -2, 31, 11) +
      oval('#562735', 0, -2, 26, 8) +
      stick(-12, 6, -14, '#f3af3f') +
      stick(0, -1, 4, '#218284') +
      stick(11, 8, 17, '#f4a92f') +
      draw(tin, 'M-31-2Q-25 11 0 8Q28 10 31-2L24 55C21 67-20 68-24 55Z', bark, 2) +
      line('#ffb164', 'M-30-1Q-23 13 2 10Q27 10 30 0M-24 52Q-10 62 23 52', 2.1) +
      line('#ffdf9d', 'M-20 16L-18 40M-17 46L-16 49', 4.6, 0.47) +
      line('#922f31', 'M21 18L18 47', 2.6, 0.72),
  )
}

function ruler() {
  return group(
    'translate(404 221) skewX(25) scale(1 .79)',
    rect('#67312e', -9, 3, 38, 93, 0.25, 3) +
      rect('#472833', -13, 0, 32, 91, 1, 2) +
      rect('#86523b', -13, -4, 32, 91, 1, 2) +
      line('#db8c4b', 'M-11-1H17V78', 2.2) +
      line(
        milk,
        repeat(13, (i) => `M-12 ${i * 6 + 4}h${i % 4 === 0 ? 14 : 6}`),
        2.35,
        0.94,
      ) +
      oval('#462633', 11, 75, 4.6) +
      oval('#edb164', 11, 76, 3.2),
  )
}

function desk(c, p, theme) {
  const surface = p.gradient('wood', ['#c07847', '#f7b667', '#e6a157', '#ce7744'])
  return (
    draw(surface, 'M0 202Q251 209 500 201V318H0Z', '#85472f', 2) +
    line('#ffe09a', 'M0 205Q251 211 500 204M0 245Q154 247 499 240M0 304L500 299', 2.8, 0.94) +
    line('#8d4733', 'M0 242Q154 244 499 237M0 301L500 296', 2.4, 0.78) +
    line(
      '#914431',
      'M5 219Q81 211 106 218M72 223L124 222M361 226Q388 224 399 225M453 230Q476 225 501 227M403 251L486 248M459 255Q474 251 494 253M396 269L407 268M11 271H128M21 310L80 308M126 312Q181 308 223 312M276 305L349 307M404 308Q443 304 477 306',
      1.85,
      0.35,
    ) +
    line(
      '#ffdd94',
      'M26 229L95 226M384 211L469 208M449 263L501 259M82 286L119 285M311 312L377 309',
      2,
      0.63,
    ) +
    rect('#362547', 0, 205, 500, 111, round(0.28 * c.night)) +
    oval(p.halo, 358, 243, 162, 66, round((c.home ? 0.77 : 0.31) * c.night)) +
    oval(p.cast, 244, 218, 190, 34, 0.9) +
    oval(p.cast, 422, 275, 51, 21, 0.4) +
    notebook(p, theme) +
    penPot(p) +
    ruler()
  )
}

function clouds(c) {
  const white = c.outside('#fffde4', '#ffddad', '#5a708e')
  const main = 'M-34 16Q-32 4-15 4Q-8-11 2-6Q14-23 30-14Q42-12 46-1Q66-3 72 10Q84 10 92 15Q21 19-34 16Z'
  const cloud = (transform) =>
    group(
      transform,
      path(white, main) +
        path(
          c.outside('#dae9de', '#ed9394', '#30476f'),
          'M-28 14Q-20 10-7 9Q2 1 7 7Q25-5 31 7Q49 5 64 13Z',
          0.48,
        ) +
        line(white, 'M-32 22H8M19 21H33M66 24H92', 2, 0.79),
    )
  return group(
    'translate(0)',
    cloud('translate(-6 20) scale(.83)') +
      cloud('translate(390 40) scale(.8 .72)') +
      (c.grey ? cloud('translate(421 3) scale(1.6)') + cloud('translate(77 40)') : ''),
    c.wet ? 0.5 : c.grey ? 0.81 : 0.72,
  )
}

function coast(c, p) {
  const horizon = 103
  const stars =
    c.night && !c.grey
      ? group(
          'translate(0)',
          repeat(26, (i) => oval(milk, (11 + i * 79) % 501, (19 + 53 * i) % 84, i % 4 ? 1 : 1.5)) +
            path(milk, 'M394 22L396 29L401 31L396 32L394 39L392 32L387 31L392 29Z'),
          round(0.89 * c.night),
        )
      : ''
  const sun =
    c.night === 1 || c.grey
      ? ''
      : oval(p.halo, c.sunX, c.sunY, 119, 116) +
        oval('#fffadd', c.sunX, c.sunY, 17) +
        oval(milk, c.sunX, c.sunY, 20, 20, 0.44)
  const hills =
    path(
      c.outside('#79a6aa', '#b47683', '#364c70'),
      'M0 74Q18 62 32 74L47 71L98 91L140 93L195 106H0ZM265 98L342 79L357 81L379 71L422 96L464 85L499 71L509 106L279 110Z',
    ) +
    line(
      c.outside('#d1efe1', '#ffc693', '#516683'),
      'M4 78L25 71L48 83M347 93L379 79L391 87M489 94L499 85',
      3,
      0.52,
    ) +
    path(
      c.outside('#327b7c', '#705575', '#203656'),
      'M0 85L25 89L32 87L54 92L58 91L75 101L103 104H0ZM340 104L374 98L385 91L393 92L397 87L415 88L431 78L439 79L463 70L472 73L501 66L512 112H346Z',
    )
  const glint =
    c.grey || c.night === 1
      ? ''
      : layer(
          'glint',
          group(
            `translate(${c.sunX} 108)`,
            line(
              milk,
              'M-27 0L24 1M-8 5L12 5M-39 8L-18 8M-15 14L31 13M-5 19L11 19M-29 25L-6 24M12 31L16 31M23 38H33M-20 44L2 43',
              2.6,
            ) + path('#fffce6', 'M17 9L19 17L25 19L19 20L17 27L15 20L10 19L15 17Z'),
            round((1 - c.night) * 0.91),
          ),
        )
  const sea =
    rect(c.sea, 0, horizon, 500, 116) +
    line(
      c.outside('#caffee', '#fff0b2', '#87aac2'),
      'M0 105H500M4 112H23M89 121Q110 117 129 120M26 125L64 124M59 130H81M12 144L41 143M55 166Q78 163 110 166M78 176L96 175M322 119H362M375 120Q409 116 425 119M452 110L482 111M481 131H503M364 142Q384 139 397 141M404 158L429 156M345 179Q376 176 402 180M463 181L496 180',
      2.25,
      0.71,
    ) +
    path(
      c.outside('#19758b', '#6e678b', '#152d49'),
      'M0 135Q21 129 53 134L38 137L24 135L10 138ZM42 153L74 147L97 155L74 152L65 155ZM47 185Q109 177 112 186L69 188ZM335 128L356 124L386 128L363 129ZM382 152Q396 143 410 147L429 148L404 152ZM406 195L421 186L446 188L438 193ZM473 136L502 132V143Z',
      0.41,
    )
  return rect(c.sky, 0, 0, 500, horizon) + stars + sun + clouds(c) + hills + sea + glint
}

function mooring(p) {
  const timber = p.gradient('post', ['#804330', '#ae6141', '#713c31', '#4a3037'], 'across')
  const post = (x, y) =>
    group(
      `translate(${x} ${y})`,
      draw(timber, 'M-21 0H21V94H-21Z', bark, 1.8) +
        line(bark, 'M-12 36L-11 67M-7 58V86M9 38L10 45M13 60V85', 1.8, 0.81) +
        line('#f69d56', 'M-17 34L-16 51M-15 57V84M-3 62V72', 1.8, 0.55) +
        rect('#da8445', -22, 0, 44, 10, 1, 3) +
        oval('#ffda93', 0, 0, 22, 6.8) +
        oval('#e79651', 0, 0, 15, 4) +
        line('#b7623e', 'M-8 0Q-4-3 10 0Q10 2 0 2M-18 2L-13 0', 1.45) +
        repeat(3, (i) =>
          group(
            `translate(0 ${17 + i * 7})`,
            line('#9f5e30', 'M-22 0Q-1 7 22 0', 9) +
              line('#ffdd91', 'M-22-1Q-1 6 22-1', 6.7) +
              line(milk, 'M-21-3Q-2 4 21-3', 2.9, 0.94) +
              line(bark, 'M-13-2L-11 2M-2 0L0 4M9-1L11 3', 1.5, 0.46),
          ),
        ),
    )
  const rope = 'M-7 128L14 128C133 176 323 209 463 141L506 130'
  return layer(
    'pier',
    line('#774739', rope, 10) +
      line('#ffcf78', rope, 7.7) +
      group('translate(0 -2)', line(milk, rope, 3.6)) +
      `<path d="${rope}" fill="none" stroke="#995733" stroke-linecap="butt" stroke-width="6.8" stroke-dasharray="1.8 10" opacity=".64"/>` +
      post(11, 109) +
      post(462, 118),
  )
}

// The writing desk at home sits by the door. Keep the built-in flower box
// distinct from a pot somebody could bring home weeks after this moment.
function house(c, p) {
  const pane = p.gradient('window', [
    c.outside('#6bb2c7', '#ffb657', '#ffad44'),
    c.outside('#c3e8d6', '#ffe198', '#fffbb3'),
  ])
  const frame = group(
    'translate(3 26)',
    rect('#925137', 0, 0, 118, 104, 1, 4) +
      rect('#553745', 5, 4, 110, 98) +
      rect(pane, 11, 10, 99, 88, 1, 2) +
      path('#fffcda', 'M11 46L38 10L57 10L11 73ZM36 98L102 10H110L45 98Z', 0.35) +
      line('#83523f', 'M61 8V99M8 54H109', 9) +
      line('#ffdb94', 'M58 7V99M8 51H109', 4.4) +
      line(milk, 'M3 2H115M4 3V95', 2.5, 0.72) +
      oval(p.halo, 55, 60, 123, 108, round(0.63 * c.night)),
  )
  const flowers = group(
    'translate(1 126)',
    rect('#613b37', -4, -1, 128, 29, 1, 2) +
      repeat(5, (i) =>
        group(
          `translate(${11 + i * 24} ${(-i % 2) * 6}) rotate(${i % 2 ? -10 : 6})`,
          path('#326b51', 'M-2 6L-15-1L-16-12Q-1-13 0 1Q3-15 15-16Q18 1 4 7Z') +
            path('#95ab54', 'M2 5Q7-5 16-9L13-2Z') +
            path(
              ['#ffb23d', '#ef795b', '#ffefc0', '#e55e5f', '#ffb448'][i],
              'M0-18C-7-30-19-14-10-12Q-12-2-2-6Q9-1 9-11Q17-21 5-21Z',
            ) +
            oval('#f9d376', 0, -13, 3.4),
        ),
      ) +
      rect('#b2673d', -3, 7, 128, 19, 1, 2) +
      rect('#eda45a', -4, 5, 131, 6, 1, 2) +
      line(bark, 'M8 16H36M21 21H53M77 17H110', 1.6, 0.68),
  )
  return layer(
    'house',
    rect('#ffefc1', 0, 0, 355, 204) +
      line(
        '#b88a6c',
        repeat(6, (i) => `M0 ${28 + i * 29}H355`),
        1.7,
        0.5,
      ) +
      path('#684346', 'M0 0H357V48L0 28Z', 0.34) +
      rect('#a5866e', 0, 174, 359, 35) +
      rect(c.trim, 0, 169, 358, 9) +
      rect(c.trim, 340, 0, 18, 197) +
      rect(c.roof, 0, 0, 366, 16) +
      line('#eab278', 'M0 16H365M356 17V171', 3.4) +
      rect('#22214e', 0, 0, 358, 211, round(0.55 * c.night)) +
      frame +
      flowers +
      path(
        c.outside('#61974f', '#8e7658', '#214244'),
        'M355 171Q357 161 365 155Q375 134 388 143L405 110L424 144L418 142L439 160Q461 133 473 148L489 120L507 149V208L323 210Z',
      ) +
      path(c.outside('#a5be66', '#b39760', '#385264'), 'M352 171Q372 153 420 176L506 156L500 213H334Z') +
      line(
        '#d4d077',
        'M386 184L380 177M387 184L390 173M463 192L455 183M465 191L470 177M477 183L481 177',
        2.4,
        0.65,
      ),
  )
}

function lantern(c, p) {
  const glass = p.gradient('glass', ['#ffb746', '#fff3b2', '#ffcb55'])
  return group(
    'translate(433 112)',
    rect('#764339', -7, 15, 14, 86) +
      rect('#c48148', -6, 16, 4, 85) +
      draw('#2b3d52', 'M-20 18L-14 28L12 28L20 18Z', '#1e2942') +
      draw(glass, 'M-24-23H24L19 19H-19Z', '#2b3644', 3) +
      line('#2b3644', 'M-7-21L-6 17M9-21L7 18', 3) +
      line(milk, 'M-19-17L-17-3M-17 3L-16 9', 2.3) +
      draw('#293d54', 'M-32-23L-7-41H7L32-23L29-20H-29Z', '#182c48') +
      path('#577182', 'M-26-24L-8-37H-3L-11-24Z') +
      oval('#dba040', 0, -44, 5) +
      oval('#ffe198', -1, -46, 2.5) +
      oval(p.halo, 0, 0, 121, 106, round(0.74 * c.night)) +
      oval(p.halo, 0, 0, 41, 29, round(0.68 * c.night)),
  )
}

function weather(c) {
  if (c.wet)
    return layer(
      'rain',
      line(
        '#e5f4ec',
        repeat(81, (i) => `M${(i * 73 + 17) % 511} ${((i * 41) % 197) - 10}l-${3 + (i % 3)} ${8 + (i % 8)}`),
        1.45,
        0.67,
      ),
    )
  if (c.wind)
    return line(
      milk,
      'M-1 68Q44 72 64 68M6 60Q36 66 47 54Q56 39 44 39Q36 39 44 45M326 47Q373 54 412 46M351 41Q366 45 389 39M369 78Q409 65 443 71T505 60',
      2,
      0.81,
    )
  return ''
}

function setting(c, p) {
  const haze = c.outside('#fff6d2', '#ffb98e', '#9eb6d3')
  const landscape = c.home ? house(c, p) : mooring(p)
  return (
    coast(c, p) +
    rect(haze, 0, 0, 500, 213, c.fog ? 0.68 : c.wet ? 0.16 : 0.05) +
    landscape +
    rect('#202447', 0, 0, 500, 211, round((c.home ? 0.11 : 0.27) * c.night)) +
    rect(haze, 0, 0, 500, 211, c.fog ? 0.23 : c.grey ? 0.12 : 0.04) +
    (c.home ? lantern(c, p) : '') +
    weather(c)
  )
}

const hex = (value) => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)
const escape = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')

function plan(state) {
  if (
    state?.mode !== 'watch' ||
    !Array.isArray(state.people) ||
    state.people.length !== 1 ||
    !['码头', '住处'].includes(state.place) ||
    !['晴朗', '海风', '多云', '小雨', '浓雾'].includes(state.weather) ||
    typeof state.island !== 'string' ||
    !state.island.trim() ||
    !Number.isInteger(state.seed) ||
    state.seed < 0 ||
    state.seed > 0xffffffff ||
    !Number.isInteger(state.minute) ||
    state.minute < 0 ||
    state.minute >= 1440
  )
    return
  const {
    direction: d,
    people: [person],
  } = state
  if (
    d?.kind !== 'opportunity' ||
    d.verb !== '做了第一个决定' ||
    !Number.isInteger(d.actor) ||
    d.actor < 0 ||
    d.actor > 7 ||
    d.actor !== person?.id ||
    person.place !== state.place ||
    person.activity !== d.activity
  )
    return
  const look = person.look
  if (
    !hex(look?.hair) ||
    !hex(look.skin) ||
    !hex(look.coat) ||
    !Number.isInteger(look.style) ||
    look.style < 0 ||
    look.style >= haircuts.length
  )
    return
  return Object.keys(doodles).find((theme) => d.activity === '记下' + theme + '计划')
}

// Provide one unique id per mounted copy for reproducible prints. Without
// one each call uses a fresh namespace, even for two shots of the same person.
let serial = 0
export function beginningArt(state, options = {}) {
  const theme = plan(state)
  if (!theme) return ''
  const { id, label } = options ?? {}
  const key =
    id == null
      ? 'bg-auto-' + ++serial
      : 'bg-id-' + Array.from(String(id), (v) => v.codePointAt(0).toString(36)).join('-')
  const title = label ?? [state.place, state.weather, '另一个我低头记下' + theme + '计划'].join('，')
  const p = inks(key),
    c = light(state, p),
    f = fabric(state.people[0].look, c, p)
  const scene =
    setting(c, p) +
    back(f) +
    coat(f) +
    layer('face', portrait(f)) +
    desk(c, p, theme) +
    group('translate(0 -5)', steady(f)) +
    writing(f)
  return `<svg class="beginning-art" data-theme="${theme}" width="500" height="316" viewBox="0 0 500 316" xmlns="http://www.w3.org/2000/svg"
    focusable="false" ${title ? `role="img" aria-label="${escape(title)}"` : 'aria-hidden="true"'} stroke-linecap="round" stroke-linejoin="round">
    <defs>${p.defs.join('')}</defs>
    ${scene}
    ${rect('#211e4b', 0, 0, 500, 316, round(0.095 * c.night))}
    ${oval(p.halo, c.home ? 365 : 262, 200, 163, 111, round((c.home ? 0.19 : 0.11) * c.night))}
    ${rect('#ff9549', 0, 0, 500, 316, round(0.08 * c.dusk))}
    ${rect(p.edge, 0, 0, 500, 316)}
    ${rect(p.grain, 0, 0, 500, 316, 0.135)}
  </svg>`
}

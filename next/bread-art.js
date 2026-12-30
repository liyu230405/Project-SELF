// A single exposure at table height. Use only what was visible then. In
// particular, holding a parcel doesn't say what will happen after opening it.
import { indoors, breakfastPlace, soups } from './bread-frame.js'

const ink = '#462e34'
const flour = '#fff6d5'
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const round = (x) => +x.toFixed(3)
const path = (fill, d, a = 1) => `<path d="${d}" fill="${fill}" opacity="${a}"/>`
const draw = (fill, d, c = ink, w = 2) => `<path d="${d}" fill="${fill}" stroke="${c}" stroke-width="${w}"/>`
const line = (c, d, w = 2, a = 1) =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" opacity="${a}"/>`
const oval = (fill, x, y, rx, ry = rx, a = 1) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" opacity="${a}"/>`
const rect = (fill, x, y, w, h, a = 1, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" opacity="${a}"/>`
const at = (x, y, content, scale = 1, rotate = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${rotate}) scale(${scale})">${content}</g>`
const layer = (name, parts) => `<g class="bread-${name}">${parts}</g>`
const mix = (a, b, t) =>
  '#' +
  [1, 3, 5]
    .map((i) => {
      const s = parseInt(a.slice(i, i + 2), 16)
      return Math.round(s + (parseInt(b.slice(i, i + 2), 16) - s) * t)
        .toString(16)
        .padStart(2, '0')
    })
    .join('')
function paints(id, { skin, coat }) {
  const defs = [
    `<filter id="${id}-grain" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence baseFrequency=".85" numOctaves="3" type="fractalNoise" seed="31" stitchTiles="stitch"/>
    <feColorMatrix type="saturate" values="0"/>
  </filter><pattern id="${id}-print" width="96" height="96" patternUnits="userSpaceOnUse">
    <rect width="96" height="96" filter="url(#${id}-grain)"/>
  </pattern>`,
  ]
  function tint(k, colors, dir = 'y') {
    const el = dir === 'r' ? 'radialGradient' : 'linearGradient'
    const axis = { r: '', x: 'x2="1" y2="0"', y: 'x2="0" y2="1"', d: 'x2="1" y2="1"' }[dir]
    const stops = colors
      .map((v, i) => {
        const [c, o = 1] = v.split('/')
        return `<stop offset="${round(i / (colors.length - 1))}" stop-color="${c}" stop-opacity="${o}"/>`
      })
      .join('')
    defs.push(`<${el} id="${id}-${k}" ${axis}>${stops}</${el}>`)
    return `url(#${id}-${k})`
  }
  return {
    defs,
    tint,
    print: `url(#${id}-print)`,
    edge: tint('edge', ['#602828/0', '#683839/0', '#37243c/.18'], 'r'),
    glow: tint('glow', ['#fffdb3/.86', '#ffda80/.47', '#ffaf4f/0'], 'r'),
    cast: tint('cast', ['#471f32/.92', '#672534/.57', '#8a3937/0'], 'r'),
    porcelain: tint('porcelain', ['#fff5cb', '#fffbe5', '#fff5d4', '#ac8d82'], 'd'),
    glaze: tint('glaze', ['#9e7068', '#d8b397', '#fff1ce', '#fff9de']),
    enamel: tint('enamel', ['#2f595c', '#62b29f', '#3e8d80', '#275864', '#223749'], 'x'),
    silver: tint('silver', ['#615b69', '#b9d0d5', '#fffad8', '#9aa2ac', '#4c5973'], 'd'),
    hand: tint('hand', [mix(skin, flour, 0.23), skin, mix(skin, '#741f27', 0.31)], 'd'),
    nail: mix(skin, '#ffd5ad', 0.42),
    shine: mix(skin, flour, 0.58),
    crease: mix(skin, '#582630', 0.65),
    outline: mix(skin, '#3e2027', 0.74),
    sleeve: tint('sleeve', [mix(coat, flour, 0.28), coat, mix(coat, '#301d33', 0.5)], 'd'),
    stitch: mix(coat, flour, 0.62),
  }
}

function light(p, { minute, weather }) {
  // Keep sunrise and dusk aligned with beginning-art.
  const wet = weather === '小雨',
    wind = weather === '海风',
    fog = weather === '浓雾',
    grey = wet || fog || weather === '多云'
  const t = Math.min(minute, 1440 - minute) / 60
  const smooth = (x) => {
    const u = Math.max(0, Math.min(x, 1))
    return u * u * (3 - 2 * u)
  }
  const night = 1 - smooth((t - 4.75) / 1.67)
  const dusk = (1 - smooth((Math.abs(t - 5.95) - 0.16) / 1.44)) * (grey ? 0.35 : 1)
  const tone = (day, late, dark) => mix(mix(day, late, dusk), dark, night)
  const sky = p.tint('sky', [
    tone(wet ? '#64859e' : fog ? '#a6bfc5' : grey ? '#80a2bf' : '#60afe0', '#ad759e', '#132447'),
    tone(grey ? '#cfdfdb' : '#acede4', '#ffab81', '#2f5082'),
    tone(fog ? '#eeecd3' : '#fff6c7', '#ffde8d', '#6992ac'),
  ])
  const water = p.tint('water', [
    tone(grey ? '#94bbbb' : '#7be2d4', '#ffd087', '#477e9e'),
    tone(grey ? '#64979d' : '#38a6af', '#a58a96', '#244e6f'),
    tone('#26738b', '#74618a', '#152e53'),
  ])
  const x = minute < 720 ? 114 : 386
  const y = night > 0.75 ? 15 : Math.round(9 + (12 - t) * 4)
  return { night, dusk, tone, sky, water, x, y, wind, wet, fog, grey }
}

function coast(p, c, place) {
  const { tone, x, y, grey, wet, fog, wind, night } = c
  const star = night > 0.62
  const glow = grey
    ? ''
    : star
      ? oval('#f1eada', x, y, 9) +
        oval(p.glow, x, y, 46, 46, 0.26) +
        repeat(15, (i) => oval(flour, 8 + i * 36, ((i * 19) % 33) + 2, i % 3 === 1 ? 1.1 : 0.68))
      : oval(p.glow, x, y, 86, 71, 0.86) + oval('#fff9c6', x, y, 12)
  const sky =
    rect(c.sky, 0, 0, 500, 48) +
    glow +
    path(
      flour,
      'M124 24Q147 23 152 18Q161 9 172 16Q189 -1 201 14Q213 12 219 20L253 24ZM284 13Q300 12 308 7Q328 -10 341 8L373 13Z',
      round((wind ? 0.59 : 0.4) * (1 - 0.78 * night)),
    ) +
    path(
      tone('#719f9f', '#a26f85', '#233a5c'),
      'M0 20Q49 8 92 32L166 46H0ZM282 44L331 30Q350 24 372 31Q429 11 463 18L500 20V45Z',
    ) +
    path(tone('#367d77', '#7e515b', '#142846'), 'M0 15Q37 17 72 34L126 45H0ZM353 46Q477 14 500 19V47Z') +
    rect(c.water, 0, 44, 500, 50) +
    repeat(27, (i) =>
      rect(
        flour,
        (i * 87) % 500,
        47 + ((i * 17) % 24),
        ((i % 5) + 1) * (wind ? 7 : 4),
        i % 3 === 1 ? 1.6 : 1,
        round((0.27 - night * 0.14) * (wind ? 1.4 : 1)),
        1,
      ),
    ) +
    (grey
      ? ''
      : repeat(9, (i) => oval('#ffefb1', x + ((i * 31) % 38) - 19, 45 + i * 3, ((i % 5) + 2) * 3, 1.1, 0.71)))
  const mist = fog
    ? rect('#dcece3', 0, 0, 500, 80, 0.54)
    : wet
      ? layer(
          'rain',
          repeat(29, (i) => line(flour, `M${i * 18} ${((i * 29) % 54) - 7}l-7 18`, 1.35, 0.58)),
        )
      : ''
  let frame = ''
  if (place === '住处') {
    const curtain = p.tint('curtain', ['#285561', '#69a497', '#3b6e75', '#213e54'], 'x')
    frame =
      rect('#603c31', 0, 61, 500, 18) +
      rect('#d89551', 0, 62, 500, 6) +
      rect('#fff1b7', 0, 62, 500, 2) +
      rect('#674136', 271, 0, 11, 63) +
      rect('#f7c977', 273, 0, 5, 63) +
      draw(curtain, 'M-2 -3H84Q78 29 50 49L64 79H-2Z', '#254658') +
      line(flour, 'M75 0Q72 24 45 47M46 55L53 76M35 0Q29 25 17 43', 2, 0.57) +
      draw('#bd7947', 'M-2 36Q21 44 52 43L54 52Q20 54 -2 45Z', '#86513a') +
      line('#ffdc93', 'M1 38Q20 45 48 45', 2.7)
  } else if (place === '面包店') {
    frame =
      repeat(12, (i) =>
        at(
          -15 + i * 45,
          0,
          draw(i % 2 ? '#b04430' : '#d6aa77', 'M0 6V22Q21 39 45 22V6Z', '#793e32', 1.5) +
            path(i % 2 ? '#e86e45' : '#fff2bf', 'M0 -1V17Q20 32 45 17V-1Z') +
            line(flour, 'M3 16Q20 27 42 16', 1.5, 0.65),
        ),
      ) +
      rect('#934e37', 0, 61, 500, 14) +
      rect('#fed887', 0, 62, 500, 3)
  } else if (place === '码头') {
    const bollard =
      draw('#7d4939', 'M-20 0H20L22 54H-21Z') +
      oval('#e2a962', 0, 0, 21, 8) +
      oval('#9e663d', 0, 0, 13, 4) +
      line('#ffcd80', 'M-17 10V44', 3, 0.7)
    const rope = 'M-8 38Q157 115 326 50Q382 28 435 33Q463 36 496 24M419 37Q442 42 460 36M419 43Q442 48 460 42'
    frame =
      at(440, 13, bollard) + line('#664334', rope, 9) + line('#e3a856', rope, 6) + line('#ffe4a1', rope, 2)
  } else if (place === '菜园') {
    frame =
      path(tone('#5d8e63', '#84684c', '#183640'), 'M-1 35Q210 58 502 31V80H-1Z') +
      repeat(23, (i) =>
        at(
          i * 24,
          73 - ((i * 7) % 19),
          draw(
            tone(i % 3 ? '#7daa51' : '#4e874f', '#ac8a48', '#2d5c5e'),
            'M0 6Q-27 -8 -16 -21Q-4 -22 0 -10Q4 -35 14 -28Q23 -25 13 -12Q33 -21 28 -9Q25 1 0 6Z',
            '#35533c',
            1.4,
          ) + line(flour, 'M-10 -14L0 2L11 -20', 1.3, 0.51),
        ),
      )
  } else {
    frame =
      path(tone('#ecc686', '#d69065', '#504755'), 'M140 79Q388 50 500 58V80H140Z') +
      line(flour, 'M104 76Q205 64 310 65T507 51', 4, 0.62)
  }
  return layer('coast', sky + mist + frame)
}

function table(p, c) {
  const wood = p.tint('wood', [c.tone('#d58f54', '#d7874b', '#965241'), '#edb571', '#d99759', '#a65c3a'])
  const runner = p.tint('runner', ['#267e80', '#479d96', '#206368'])
  return layer(
    'boards',
    rect('#683329', 0, 72, 500, 244) +
      rect(wood, 0, 75, 500, 241) +
      rect('#ffe0a0', 0, 75, 500, 3) +
      repeat(26, (i) =>
        at(
          ((i * 153) % 640) - 100,
          82 + i * 9,
          line(
            i % 3 ? '#9e4b34' : '#fff1b8',
            i % 2 ? 'M0 0Q86 9 135 0T300 0' : 'M0 0Q72 -8 97 0T236 2',
            1.6,
            0.39,
          ),
        ),
      ) +
      repeat(3, (i) =>
        at(
          0,
          [115, 175, 261][i],
          line('#854330', 'M0 0H500', 2, 0.9) + line('#ffdf91', 'M0 3H500', 1.8, 0.8),
        ),
      ) +
      draw(runner, 'M334 74H415L488 318H374Z', '#315654', 1.4) +
      line(flour, 'M342 75L385 318M407 75L474 318', 3, 0.83) +
      line(flour, 'M348 75L392 318M401 75L466 318', 1.1, 0.88) +
      repeat(22, (i) => line(flour, `M${334 + i * 1.9} ${78 + i * 11}h${81 + i * 1.42}`, 2, 0.21)) +
      path('#ffe996', 'M71 76H250L422 318H16ZM278 76H303L500 301V318H467Z', c.grey ? 0.07 : 0.18) +
      oval(p.glow, c.night > 0.5 ? 182 : c.x, 135, 229, 139, 0.31),
  )
}

function steam() {
  return layer(
    'steam',
    repeat(3, (i) =>
      at(
        (i - 1) * 33,
        5 + (i % 2) * 7,
        path('#fffde5', 'M0 4C-35 -19 19 -36 -7 -67C28 -44 -19 -23 0 4Z', 0.6) +
          line(flour, 'M1 -21Q12 -35 6 -48', 2, 0.47),
        i === 1 ? 1.16 : 0.89,
      ),
    ),
  )
}

function plate(p) {
  return layer(
    'plate',
    oval(p.cast, 2, 39, 126, 53) +
      draw('#af9483', 'M-100 0Q-100 50 -38 64Q0 72 38 64Q100 50 100 0Z') +
      oval(ink, 0, 0, 103, 59) +
      oval(p.porcelain, 0, 0, 101, 57) +
      oval('#398b7d', 0, 0, 94, 53) +
      oval(p.porcelain, 0, 0, 91, 50) +
      line('#ffffff', 'M-91 -19Q-65 -52 0 -54M31 -50Q53 -48 66 -41M-33 53Q-9 57 29 54', 3, 0.86) +
      oval('#ad8d75', 0, 0, 72, 39) +
      oval(p.glaze, 0, 1, 71, 38) +
      oval('#ffe2aa', 0, 8, 66, 31, 0.38) +
      repeat(8, (i) =>
        at(
          32 + ((i * 19) % 35),
          8 + ((i * 13) % 14),
          oval('#ad5d27', 0, 1, (i % 3) + 1, 1.7) + oval('#ffd17a', 0, 0, (i % 3) + 1, 1.3),
          1,
          i * 50,
        ),
      ),
  )
}

function dinner(p, soup, dipping) {
  const potato = soup === 'potato'
  const bowl =
    draw(p.enamel, 'M-98 0Q-91 85 -30 95Q0 100 30 95Q91 85 98 0Z') +
    path('#162843', 'M-85 42Q-40 91 76 52Q56 99 -5 96Q-63 94 -85 42Z', 0.23) +
    line('#e8dfaf', 'M-80 47Q-10 100 80 47', 3.4) +
    line('#e8dfaf', 'M-84 39Q-8 94 84 39M-55 77Q-8 106 55 77', 1.5, 0.84) +
    line('#fff5bd', 'M-67 56Q-55 72 -42 75M-35 79L-28 81', 4, 0.27) +
    oval(ink, 0, 0, 101, 61) +
    oval(p.porcelain, 0, 0, 99, 59) +
    oval('#348372', 0, 0, 94, 55) +
    oval(p.glaze, 0, 1, 91, 53) +
    line('#fffcdf', 'M-77 -35Q-51 -58 1 -57M-88 -23L-84 -28M57 45Q36 56 6 57', 3.1, 0.91)
  const liquid = p.tint(
    'soup',
    potato ? ['#fff2b8', '#ffe191', '#db954f'] : ['#ffd264', '#d78a33', '#a4452a'],
    'r',
  )
  const herbs = repeat(12, (i) =>
    at(
      ((i * 19) % 49) - 26,
      ((i * 29) % 24) + 1,
      draw(i % 2 ? '#477742' : '#89a744', 'M-2 -2H4Q6 0 4 3H-2Z', '#4e673c', 0.8) +
        line(flour, 'M0 -1H3', 1, 0.61),
      1,
      i * 41,
    ),
  )
  const surface = potato
    ? line(
        '#fffbd6',
        'M-65 -5Q-49 34 25 24C71 16 40 -15 -15 -5Q-38 0 -23 9M62 1Q50 -27 8 -23M-35 25Q-4 39 29 31',
        4,
        0.85,
      ) +
      repeat(5, (i) =>
        at(
          i * 19 - 38,
          ((i * 37) % 25) - 19,
          draw('#b06b32', 'M-5 0L0 -4L7 -1L6 4L-4 5Z', '#9a5932', 1) +
            path('#ffcd70', 'M-5 0L0 -4L7 -1L3 2Z'),
        ),
      )
    : repeat(19, (i) =>
        at(
          ((i * 41) % 125) - 62,
          ((i * 31) % 53) - 18,
          oval('#b43b28', 0, 0, (i % 4) + 2, (i % 3) + 1, 0.55) +
            oval('#ffdc66', 1, -1, (i % 4) + 1, (i % 3) + 0.5, 0.78),
        ),
      )
  const sheen =
    line('#fff3ae', 'M-73 -7Q-63 -14 -53 -17M-45 -20L-35 -23M40 35Q63 29 69 22M76 6H78', 3, 0.74) +
    line(flour, 'M-62 -9L-48 -15M37 40L45 37M59 27L55 29M-24 41L12 42', 1.6, 0.8) +
    repeat(26, (i) =>
      oval(
        i % 2 ? '#a84b27' : '#fff2a9',
        ((i * 29) % 134) - 66,
        ((i * 17) % 46) - 11,
        (i % 3) + 1,
        (i % 2) + 1,
        0.72,
      ),
    )
  let serving = oval('#ab6b3a', 0, 9, 88, 46) + oval(liquid, 0, 10, 88, 45) + surface + sheen + herbs
  // The potato story wipes up the last ring. Keep porcelain visible through it.
  if (dipping) {
    const smear =
      draw(
        liquid,
        'M-66 9Q-68 -7 -32 -9C-18 -11 -15 1 20 -7Q71 -13 70 16C62 64 -64 64 -66 9Z',
        '#c7853e',
        1.3,
      ) +
      path(p.porcelain, 'M-38 24Q-51 2 -9 4Q12 5 29 0Q45 1 42 16Q35 42 -20 38Q-44 35 -46 18Z') +
      line('#ca7634', 'M-72 -10Q-45 -24 -26 -17M-45 0L-36 -3M-22 21Q-12 30 13 26M45 34L57 25', 2.5, 0.82) +
      line('#ffed95', 'M-70 -6Q-52 -19 -22 -14M-17 23L2 25M44 34L54 27', 4, 0.84) +
      at(-21, 25, herbs, 0.48)
    const broth =
      oval('#974327', 0, 19, 71, 34) + oval(liquid, 0, 20, 71, 33) + at(0, 13, sheen + surface + herbs, 0.74)
    serving = layer(
      'last',
      (potato ? smear : broth) + line(flour, 'M2 24Q16 32 37 19M3 31L14 32M44 11Q44 16 41 18', 2.7, 0.86),
    )
  }
  const spoon =
    draw(
      p.silver,
      'M-43 16C-54 1 -28 -7 -11 4C3 16 -15 30 -33 25Q-69 63 -86 94C-101 111 -104 92 -94 83L-48 26Z',
      '#684236',
    ) +
    path('#5a5561', 'M-37 13Q-35 1 -15 9Q-29 7 -38 20Z', 0.87) +
    line('#fffbe3', 'M-86 81Q-72 63 -43 33M-39 22Q-29 27 -17 21', 2.6) +
    line('#7f5b51', 'M-46 34L-53 28M-50 38L-57 32', 1.3) +
    line('#ffc855', 'M-39 9Q-26 2 -13 11', 3.4, 0.6)
  return layer(
    'soup',
    oval(p.cast, 8, 79, 127, 53) +
      oval(ink, 0, 90, 45, 14, 0.66) +
      bowl +
      layer(soup, serving) +
      layer('spoon', spoon) +
      at(-8, -23, steam()),
  )
}

function piece(p, style, soup) {
  const toast = style === 'toast',
    dry = style === 'late'
  const crust = p.tint(
    'crust',
    toast
      ? ['#f4952c', '#b7451c', '#701b1b']
      : dry
        ? ['#eab369', '#c47839', '#894329']
        : ['#ffdb70', '#e4872c', '#982e1a'],
  )
  const crumb = p.tint(
    'crumb',
    toast
      ? ['#ffe290', '#ffc058', '#ce6521']
      : dry
        ? ['#f1dfa9', '#ecc983', '#cf995f']
        : ['#fff7bc', '#ffdf97', '#ffb24b'],
    'd',
  )
  const dome =
    draw(
      crust,
      'M-65 8Q-66 -3 -56 -19Q-42 -40 -18 -40Q12 -48 41 -30Q62 -21 65 8L63 16Q54 37 14 39Q-45 46 -61 22Z',
      '#6c291c',
      2.6,
    ) +
    path('#ffc953', 'M-55 -13Q-44 -39 -17 -37Q15 -48 44 -24Q10 -41 -21 -25Q-40 -17 -55 -13Z', 0.62) +
    line('#fff0a1', 'M-48 -23Q-35 -37 -18 -37M-7 -39Q6 -41 18 -36', 3, 0.83) +
    repeat(2, (i) =>
      at(
        -18 + i * 39,
        i * 5 - 26,
        path('#913920', 'M-12 11Q-11 -9 15 -11Q-2 -6 -12 11Z') +
          path('#ffe594', 'M-7 11Q-7 -7 17 -10Q-3 1 -7 11Z') +
          line('#fffbc5', 'M-6 5Q-4 -1 4 -5', 1.7),
      ),
    ) +
    repeat(12, (i) =>
      at(
        ((i * 23) % 88) - 45,
        ((i * 17) % 16) - 28,
        oval('#9e4b27', 0, 1, 3.4, 1.9, 0.78) + oval('#fff1b5', 0, 0, 3, 1.4),
        1,
        (i * 31) % 90,
      ),
    )
  const face =
    draw(
      crumb,
      'M-60 1Q-52 -8 -40 -8L-34 -11L-24 -9Q-15 -11 -11 -15L2 -12L11 -15L17 -11Q29 -15 37 -8L45 -7Q56 -6 59 6L58 11L54 20Q44 28 26 31Q-8 38 -43 29Q-55 25 -60 16L-58 10Z',
      '#a7481c',
      1.8,
    ) +
    line('#fff7bd', 'M-55 2Q-51 -5 -41 -5L-34 -8L-25 -6L-11 -12L1 -9M18 -8Q28 -12 36 -5', 3.1) +
    repeat(27, (i) =>
      at(
        ((i * 37 + i * i * 11) % 97) - 48,
        ((i * 19 + i * i * 3) % 29) - 5,
        oval('#fff4ac', 0, 1.4, (i % 4) + 1, (i % 3) + 1.7, 0.9) +
          oval(i % 4 === 3 ? '#c87833' : '#e79a3f', 0, 0, (i % 4) + 1, (i % 3) + 1.5, 0.8),
        1,
        (i * 53) % 120,
      ),
    )
  const details = dry
    ? line(
        '#985026',
        'M-29 -9L-27 -5L-29 0L-21 4L-24 12M-45 26L-40 24L-40 19L-33 17M5 -12L1 -8L4 0',
        1.7,
        0.67,
      )
    : toast
      ? repeat(4, (i) =>
          at(i * 20 - 34, 3, line('#993214', 'M6 -8L-7 22', 5, 0.55) + line('#a64215', 'M0 0L-4 12', 2, 0.7)),
        )
      : style === 'warm'
        ? layer(
            'dip',
            path('#b85821', 'M-64 1Q-45 4 -41 15Q-31 34 -19 35Q-53 34 -63 19Z', 0.8) +
              path(
                soup === 'potato' ? '#ffdc80' : '#e6953e',
                'M-63 10Q-58 22 -45 25L-23 37Q-34 33 -38 39Q-40 50 -43 41Q-47 26 -53 31Q-59 32 -63 10Z',
              ) +
              line('#fff4a7', 'M-58 22L-51 27M-44 32L-42 38', 2.1),
          )
        : ''
  return layer('piece', dome + face + details)
}

// The wheat stamp, crimped corner and two colours of thread stay with
// the same piece of paper from the place setting to the last fold.
function wheat() {
  return (
    line('#94502c', 'M0 13V-7', 1.8) +
    path('#a25c2f', 'M0 -6Q-5 -12 0 -16Q6 -11 0 -6Z') +
    repeat(3, (i) => at(0, i * 5, path('#a25c2f', 'M0 -2Q-7 -2 -9 -8Q-1 -8 0 -2ZM0 -2Q7 -2 9 -8Q1 -8 0 -2Z')))
  )
}
function twine(d) {
  return (
    line('#704227', d, 8, 0.66) +
    line('#16585f', d, 6.7) +
    line('#239c91', d, 4.8) +
    line('#adedd2', d, 1.35, 0.81)
  )
}
function paper(p, used = true) {
  const kraft = p.tint('paper', ['#ffdd91', '#ebb162', '#d89551', '#b7683b'], 'd')
  const folds = used
    ? line(
        '#a4562c',
        'M-80 -67L-88 53L-92 67M72 -61L84 65M-110 -8L-84 4L76 8L107 3M-83 42L81 43',
        2.2,
        0.68,
      ) +
      line('#ffe7a6', 'M-77 -67L-85 52L-89 66M69 -61L81 65M-109 -5L-84 7L76 10L107 5M-83 45L81 46', 2.1, 0.73)
    : ''
  const cord = used
    ? 'M31 44C69 70 75 18 93 25C122 41 74 83 55 53Q47 34 76 32Q93 32 115 8'
    : 'M6 7Q64 38 80 5C91 -19 26 -29 23 -1C19 17 75 21 76 2C78 -17 25 -20 24 -5Q22 26 100 34'
  return layer(
    used ? 'unfolded' : 'paper',
    oval(p.cast, 4, 51, 153, 58, 0.74) +
      draw(
        kraft,
        'M-118 54L-107 -56L-99 -64L-31 -63L-25 -67L20 -63L79 -65L108 -60L114 8L121 53L104 66L72 69L51 65L-71 68L-106 65Z',
        '#8a4b2b',
      ) +
      path('#f8d388', 'M-100 -62L82 -64L113 50L98 60L-84 57Z', 0.49) +
      path('#ac6431', 'M-114 51L-107 -48L-83 2ZM74 64L105 43L107 6L120 52L102 64Z', 0.49) +
      folds +
      at(-59, 18, wheat(), 1.6, -14) +
      line(
        '#ffefb6',
        'M-114 51L-106 -48L-98 -60H-34L-24 -63L26 -59L77 -62M-110 58L-84 60L39 60M110 44L116 51L102 62',
        2.4,
        0.84,
      ) +
      layer('thread', twine(cord)),
  )
}

function parcel(p) {
  const kraft = p.tint('paper', ['#ffdf99', '#dfa056', '#cf7638', '#ac5226'])
  const knot =
    'M-4 -8C-27 -52 -59 -28 -40 -16Q-30 -9 -4 -8C7 -50 48 -44 38 -26Q30 -15 -4 -8M-4 -8Q-5 11 -37 23M-5 -8Q18 1 25 32'
  return layer(
    'parcel',
    oval(p.cast, 3, 49, 119, 43) +
      draw(
        kraft,
        'M-85 -28L-69 -47L-39 -49L-25 -46L-2 -49L57 -48L77 -39L86 -21L90 18L83 34L61 49L-13 52L-67 48L-82 39L-89 14Z',
        '#814025',
        2.4,
      ) +
      path('#f5c370', 'M-80 -30L-17 -42L58 -44L71 -30L74 20L61 24L-20 30L-75 23Z', 0.63) +
      path(
        '#b05f33',
        'M-87 -7L-74 19L-59 26L-34 27L-58 33L-67 47L-83 38ZM76 -31L87 -6L81 35L60 46L68 17Z',
        0.59,
      ) +
      line(
        '#964823',
        'M-78 -32L-58 -10L-74 19L-63 41M-71 20L-52 25L-27 24L-24 27L64 25L73 19L67 -4L76 -29M56 26L65 45',
        2.2,
        0.67,
      ) +
      line(
        '#ffe99a',
        'M-84 9L-81 -26L-67 -43L-37 -45M-72 -26L-56 -11M65 20L60 21L-20 23M-27 -42L-2 -44L58 -44L74 -35L78 -23M-56 31L-63 42',
        2.6,
        0.87,
      ) +
      at(-54, -24, wheat(), 0.76, -14) +
      layer(
        'tie',
        twine('M-85 -3Q-6 -11 85 -6M-6 -48Q-10 7 -3 51') +
          line(
            '#703328',
            'M-5 -3Q-34 -30 -44 -18Q-39 -5 -5 -3Q29 -5 37 -20M-10 -2Q-9 15 -35 25M-2 -4L16 10L28 33',
            7,
            0.42,
          ) +
          twine(knot) +
          oval('#144857', -4, -8, 9, 7) +
          oval('#42ad9c', -4, -9, 6, 5) +
          line('#c8ffe3', 'M-9 -10L-5 -13M-43 -26Q-36 -36 -23 -26M14 -31Q31 -43 38 -34', 2.5, 0.82),
      ),
  )
}

function tote(p) {
  const fabric = p.tint('tote', ['#f9dba7', '#eed19a', '#b68a63'], 'd')
  const strap = 'M-67 -18Q-63 -122 -5 -128Q55 -131 68 -18'
  const rivet = oval('#70443a', 0, 0, 7.4) + oval('#cf8740', 0, -1, 6) + oval('#ffe195', -1, -2, 3.3)
  return layer(
    'tote',
    oval(p.cast, 0, 59, 143, 102) +
      draw('#785043', 'M-117 6Q-91 -43 -64 -48Q-21 -59 76 -43Q105 -36 117 6L0 75Z') +
      line('#734030', strap, 22) +
      line(fabric, strap, 18) +
      line('#be7d53', strap, 1.8) +
      at(1, -44, parcel(p), 1.02, -7) +
      draw(fabric, 'M-121 -4Q-45 15 15 6L116 -4L128 120H-128Z', '#704237', 2.7) +
      line(
        '#b48164',
        'M-118 11Q-56 30 20 22L113 12M-99 7L-112 97M96 2L106 99M-119 16Q-44 34 20 27L112 17',
        2.1,
      ) +
      line('#ffefb3', 'M-115 0Q-53 18 30 8L108 1M-103 19L-117 99M86 28L92 91', 2.5) +
      line('#976341', 'M-63 22Q-26 159 62 16', 21) +
      line(fabric, 'M-63 22Q-26 159 62 16', 17) +
      at(-63, 21, rivet) +
      at(62, 16, rivet),
  )
}

function milk(p) {
  const glass = p.tint(
    'glass',
    ['#94e9e3/.92', '#fffdcd/.65', '#bcefd8/.2', '#233d70/.46', '#abffff/.83'],
    'x',
  )
  const dairy = p.tint('milk', ['#e6d9ad', '#fffade', '#fffcdf', '#eeebd1', '#b0c6c5'], 'x')
  return layer(
    'milk',
    oval(p.cast, 8, 119, 87, 41) +
      draw(glass, 'M-51 0Q-48 -22 0 -22Q48 -22 51 0L44 117C42 141 -42 141 -44 117Z', '#365460', 2.3) +
      oval('#528084', 0, 114, 43, 15) +
      oval('#e6fede', 0, 113, 42, 14) +
      path(dairy, 'M-46 25Q-2 58 46 25L40 110C41 132 -41 132 -40 110Z') +
      oval('#f0cfa8', 0, 26, 47, 19) +
      oval('#fffde8', 0, 25, 47, 18) +
      oval('#eff0cb', 4, 19, 34, 8) +
      line('#fffde8', 'M-47 3C-41 25 39 25 48 2M-47 -5C-33 -26 33 -26 48 -4M-39 16L-33 98M-32 106V111', 4) +
      line('#c2f5f6', 'M-42 7C-25 23 28 22 44 7M44 13L37 99', 1.8) +
      line('#748fa5', 'M34 46L31 84M-37 23L-33 73', 2.3, 0.55) +
      line(flour, 'M44 105L42 114M-27 128Q-14 134 19 129', 2.5) +
      oval('#fffefa', -31, 26, 4, 10, 0.81),
  )
}

function covered(p) {
  return layer(
    'breakfast',
    oval(p.cast, 5, 75, 129, 54) +
      draw('#266057', 'M-53 53L-45 77Q0 101 45 77L53 52Z') +
      draw(p.enamel, 'M-98 0Q-93 76 -3 79Q95 76 98 0Z') +
      line('#ffe0a3', 'M-72 49Q-5 89 72 49M-61 60Q0 90 58 63', 2.5) +
      oval('#4c3436', 0, 0, 100, 48) +
      oval(p.porcelain, 0, -1, 99, 45) +
      oval('#906658', 0, -3, 95, 42) +
      draw(p.porcelain, 'M-93 -5Q-91 -65 0 -67Q88 -67 93 -5C92 42 -91 45 -93 -5Z', '#714936') +
      line('#33796e', 'M-90 -14C-88 24 88 25 90 -14', 4.8) +
      line('#d49757', 'M-86 -24C-83 12 85 14 86 -24', 1.6) +
      oval('#d09861', 0, -52, 34, 12, 0.69) +
      draw(p.enamel, 'M-22 -68Q-3 -77 22 -68L16 -52Q-3 -42 -17 -52Z') +
      oval('#366756', 0, -68, 23, 10) +
      oval('#6cb39a', 0, -69, 20, 7) +
      oval('#ffe7a1', 0, -70, 12, 4) +
      line('#fffce2', 'M-63 -40Q-52 -51 -36 -54M-72 -31L-68 -35M-3 -75L-14 -73', 4.1, 0.92),
  )
}

function compost(p, inside = '') {
  const enamel = p.tint('pail', ['#304f4e', '#87ac68', '#61845b', '#365351', '#283745'], 'x')
  const shell =
    oval(p.cast, 4, 114, 126, 44) +
    draw(enamel, 'M-90 0L-74 103C-66 148 68 143 75 103L90 0Z') +
    line('#c7dc8b', 'M-71 109C-48 139 48 139 72 109M-66 42L-58 93', 3, 0.75) +
    line('#fffccd', 'M-70 42L-65 69', 2.2, 0.83) +
    line(ink, 'M-83 17C-94 110 83 128 85 16', 7) +
    line('#e3b564', 'M-83 17C-94 110 83 128 85 16', 3.5) +
    repeat(2, (i) =>
      at(
        (i ? 1 : -1) * 84,
        25,
        oval('#334642', 0, 0, 10, 10) + oval('#e3b564', 0, -2, 7) + oval('#fff5c7', -1, -3, 3),
      ),
    ) +
    oval('#415c44', 0, 81, 34, 36) +
    oval('#ffebae', 0, 80, 31, 33) +
    path('#447454', 'M-3 86Q-21 83 -21 68Q-1 68 -3 86ZM1 81Q-1 58 19 59Q25 79 1 81Z') +
    line('#447454', 'M-10 101Q-6 92 3 79M-2 86L-7 81M-20 98Q0 105 17 96', 3.5)
  const open =
    oval(ink, 0, 0, 94, 43) +
    oval('#a1bb73', 0, 0, 92, 40) +
    oval('#563931', 0, 1, 83, 34) +
    path('#81543c', 'M-74 10L-41 -1L-21 3L0 -6L23 1L47 -2L76 10Q20 47 -58 22Z') +
    path('#8bb060', 'M-39 13Q-61 21 -71 -3Q-49 -6 -39 13ZM11 29Q21 6 41 8Q33 24 11 29Z') +
    line('#ec8d3e', 'M-39 17Q-14 23 0 15M46 -6L62 5', 5) +
    draw(enamel, 'M-94 1C-83 54 86 54 94 1L93 12C89 61 -88 63 -93 12Z') +
    line('#fffbc6', 'M-86 13C-66 46 65 46 85 13', 2.5)
  const closing = at(
    -6,
    -16,
    draw(enamel, 'M-95 4Q-92 -36 -2 -42Q88 -40 95 4C89 62 -90 61 -95 4Z') +
      oval('#a2b96f', 0, -6, 85, 34) +
      oval('#668753', 0, -6, 81, 32) +
      oval(p.cast, 0, -3, 58, 17) +
      draw('#ca9856', 'M-26 -6V-29Q-1 -36 26 -29V-6L16 -5V-19Q2 -24 -16 -19V-5Z') +
      line('#ffdb8f', 'M-22 -12V-26Q-5 -31 18 -27', 2.6) +
      line('#c9d18a', 'M-89 12C-66 58 69 52 88 11', 3),
    1,
    -7,
  )
  return layer('compost', shell + open + (inside || layer('lid', closing)))
}

function cuff(p) {
  const sleeve = 'M21 79Q42 41 66 38L97 57Q117 57 138 85L324 258L229 326L66 135Q48 118 45 105Z'
  return (
    draw(p.sleeve, sleeve, ink, 2.5) +
    path('#261d32', 'M45 110L70 91Q75 107 99 106L65 115L106 166L61 125Z', 0.26) +
    line(p.stitch, 'M95 66Q108 58 133 89L215 168M71 121L98 151', 3, 0.54) +
    draw(p.sleeve, 'M6 84Q26 42 68 29L87 45Q46 62 26 104Z', ink, 2.5) +
    line(p.stitch, 'M10 84Q32 44 68 33M24 97Q46 58 80 44', 2.8, 0.93) +
    line(
      ink,
      'M16 79L26 88M22 70L32 79M29 62L39 70M36 55L46 62M44 49L52 56M52 44L60 50M60 39L68 45',
      2.2,
      0.58,
    )
  )
}
function hand(x, y, parts, side, scale, angle) {
  return at(x, y, `<g transform="scale(${side} 1)">${parts}</g>`, scale, angle)
}

// The tips of the index and middle fingers pass behind the object. The
// thumb and cuff are in front. Coordinates refer to the edge being held.
function hold(p, object, x, y, side = 1, s = 1, a = 0) {
  const back =
    draw(p.hand, 'M-32 -31Q-25 -43 -5 -34Q23 -26 34 5L21 44L-7 37Q-4 3 -28 -9Z', p.outline) +
    line(p.crease, 'M-22 -27Q-8 -27 7 -17M-18 -17L-1 -8', 1.7, 0.69)
  const palm =
    draw(
      p.hand,
      'M0 -24Q18 -24 32 -7Q45 4 49 21L58 36L75 46L26 89L4 66Q-14 54 -17 39L-43 23C-62 7 -46 -6 -31 -1L7 10Q-3 -5 0 -24Z',
      p.outline,
      2.4,
    ) +
    path(p.crease, 'M-42 20L-17 33Q-5 52 19 54L28 64L20 79L2 62Q-9 54 -17 38Z', 0.32) +
    line(p.crease, 'M6 10Q16 17 24 17M-17 39Q-9 45 2 45M-13 19L-6 16M7 -9Q11 2 17 3', 1.9, 0.68) +
    line(p.shine, 'M-45 5Q-38 -2 -20 6L-4 10M8 -19Q27 -14 40 10', 3.2, 0.79) +
    draw(p.nail, 'M-42 6Q-37 1 -27 9L-32 20Q-48 15 -42 6Z', p.crease, 1.2) +
    line(p.shine, 'M-40 8L-36 8', 1.7) +
    cuff(p)
  return layer('hold', hand(x, y, back, side, s, a) + object + hand(x, y, palm, side, s, a))
}
function rest(p, x, y, side = 1, s = 1, a = 0) {
  const palm =
    oval(p.cast, 26, 62, 79, 56, 0.82) +
    draw(
      p.hand,
      'M31 86Q3 69 -26 66C-47 60 -38 43 -25 43L-5 45L-14 28L-19 5Q-20 -13 -4 -8L5 2L5 -6Q8 -20 21 -13L29 0Q41 -10 49 3L55 14Q69 8 75 26L81 46Q83 63 89 68L41 102Z',
      p.outline,
      2.3,
    ) +
    line(
      p.crease,
      'M-4 45Q4 48 9 55M-1 21L-5 19M5 2L13 26M29 0L38 22M55 14L61 36M19 15L22 14M40 11H44M69 28H71M6 39L13 37M27 34L32 33',
      1.85,
      0.71,
    ) +
    line(
      p.shine,
      'M-32 50Q-29 45 -11 49M-13 7Q-17 -7 -6 -4M11 -3Q9 -12 19 -9M33 3Q39 -3 44 5M61 20Q64 16 68 22',
      3,
      0.8,
    ) +
    path(
      p.nail,
      'M-13 0Q-7 -5 -4 1L-1 10L-11 12ZM11 -5Q16 -11 21 -4L23 4L14 8ZM36 7Q39 2 44 7L47 15L40 17Z',
    ) +
    at(18, 15, cuff(p))
  return layer('rest', hand(x, y, palm, side, s, a))
}

function dinnerTable(p, { stage, soup }) {
  const save = stage === 'save',
    warm = stage === 'warm'
  const setting =
    at(139, 149, dinner(p, soup, warm)) + (save ? at(323, 122, plate(p), 0.78) : at(353, 165, plate(p)))
  const left = rest(p, 103, 252, -1, 0.87, 9)
  if (save) return setting + left + hold(p, at(353, 229, tote(p), 1, 6), 450, 239, 1, 0.97, 13)
  if (warm)
    return setting + left + hold(p, at(193, 121, piece(p, 'warm', soup), 0.95, -16), 248, 113, 1, 1.12, 9)
  return (
    setting +
    at(351, 176, oval(p.cast, 3, 2, 77, 43)) +
    at(351, 155, piece(p, 'serve'), 1, -6) +
    at(246, 272, paper(p, false), 0.73, -6) +
    left +
    rest(p, 396, 228, 1, 0.98, -4)
  )
}

function breakfast(p, stage) {
  if (stage === 'packed') {
    const packageInHand = at(249, 145, parcel(p), 1.35, -6)
    return hold(p, hold(p, packageInHand, 137, 172, -1, 1.21, -7), 364, 154, 1, 1.21, 7)
  }
  if (stage === 'late') {
    const inside = hold(p, at(6, -25, piece(p, 'late'), 0.92, -17), 60, -27, 1, 1.03, -12)
    return (
      at(131, 212, paper(p), 0.91, 166) + rest(p, 99, 223, -1, 0.98) + at(281, 145, compost(p, inside), 1.1)
    )
  }
  if (stage === 'other') {
    return (
      at(185, 249, paper(p), 0.79, 8) +
      at(132, 157, covered(p)) +
      hold(p, at(352, 132, compost(p)), 427, 125, 1, 1.04, 32) +
      rest(p, 81, 203, -1, 0.94)
    )
  }
  const drink = stage === 'milk'
  const setting =
    at(drink ? 248 : 222, 202, paper(p), 1.36, -12) +
    at(drink ? 340 : 244, 146, plate(p), 1.09) +
    at(drink ? 340 : 244, 165, oval(p.cast, 0, 0, 84, 43)) +
    at(drink ? 340 : 244, 136, piece(p, stage), 1.13, -9)
  if (drink)
    return (
      setting + hold(p, at(127, 112, milk(p), 1.1), 80, 192, -1, 0.93, -14) + rest(p, 392, 208, 1, 1, -14)
    )
  return (
    setting +
    at(236, 109, steam(), 1.15) +
    repeat(10, (i) =>
      at(
        191 + ((i * 17 + i * i * 9) % 97),
        221 + ((i * 9 + i * i * 3) % 25),
        oval('#964827', 0, 0, (i % 3) + 2, 2) + oval('#ffdd85', 0, -1, (i % 3) + 1, 1.7),
        1,
        i * 29,
      ),
    ) +
    rest(p, 112, 185, -1, 1.05, -7) +
    rest(p, 364, 186, 1, 0.95, 5)
  )
}

const captions = {
  serve: '盘里剩下最后一角餐包，手边放着一张包纸',
  save: '空盘旁，系着蓝绿绳的纸包从提袋口露出来',
  warm: '手里的最后一角餐包蘸进了汤',
  packed: '双手捧着纸包，绳结还没解开',
  toast: '摊开的纸上放着盘子，重新烤过的一角冒着热气',
  milk: '摊开的纸旁，手里是一杯牛奶，盘里是留的那一角',
  other: '厨余盒的盖子快合上了，摊开的纸旁是一碗盖着的早饭',
  late: '手把没吃的那一角放进厨余桶，桌上留着拆开的纸',
}
const hex = (v) => typeof v === 'string' && /^#[\da-f]{6}$/i.test(v)
const escape = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
// Each fixed id belongs to one mounted shot. Omitting it makes a fresh copy.
let serial = 0
export function breadArt(state, options = {}) {
  const { stage, minute, place, weather, look } = state ?? {}
  const { skin, coat } = look ?? {}
  const dinner = stage === 'serve' || stage === 'save' || stage === 'warm'
  if (
    typeof stage !== 'string' ||
    !Object.hasOwn(captions, stage) ||
    !Number.isInteger(minute) ||
    minute < 0 ||
    minute >= 1440 ||
    !['晴朗', '多云', '小雨', '海风', '浓雾'].includes(weather) ||
    !(dinner || stage === 'toast' || stage === 'late' ? indoors(place) : breakfastPlace(place)) ||
    !hex(skin) ||
    !hex(coat)
  )
    return ''
  const soup = dinner ? state.soup : null
  if (dinner && (typeof soup !== 'string' || !Object.hasOwn(soups, soup))) return ''
  const { id, label } = options ?? {}
  const key =
    id == null
      ? 'br-auto-' + ++serial
      : 'br-id-' + Array.from(String(id), (v) => v.codePointAt(0).toString(36)).join('-')
  const title =
    label ?? [place, weather, dinner ? soups[soup] : '', captions[stage]].filter(Boolean).join('，')
  const p = paints(key, { skin, coat }),
    c = light(p, { minute, weather })
  const scene =
    coast(p, c, place) + table(p, c) + (dinner ? dinnerTable(p, { stage, soup }) : breakfast(p, stage))
  return `<svg class="bread-art" data-stage="${stage}" width="500" height="316" viewBox="0 0 500 316" xmlns="http://www.w3.org/2000/svg"
   focusable="false" ${title ? `role="img" aria-label="${escape(title)}"` : 'aria-hidden="true"'} stroke-linecap="round" stroke-linejoin="round">
   <defs>${p.defs.join('')}</defs>
   ${scene}
   ${rect('#211e4b', 0, 0, 500, 316, round(c.night * 0.104))}
   ${oval(p.glow, 162, 188, 179, 149, round(c.night * 0.18))}
   ${rect('#ff9549', 0, 0, 500, 316, round(c.dusk * 0.08))}
   ${rect(p.edge, 0, 0, 500, 316)}
   ${rect(p.print, 0, 0, 500, 316, 0.138)}
 </svg>`
}

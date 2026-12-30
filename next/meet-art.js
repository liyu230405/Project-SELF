import { meetingOnScreen } from './poses.js'

// A print from the same cut as the 3D scene. Face the two people towards
// one another throughout. A change of speaker must never flip the camera.
const cream = '#fff3ce',
  paper = '#fffbe7',
  ink = '#302634',
  bark = '#693e37',
  ochre = '#e5a35f'
const weatherTypes = ['晴朗', '海风', '多云', '小雨', '浓雾']
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const num = (v) => +v.toFixed(2)
const rect = (fill, x, y, width, height, opacity = 1, rx = 0) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${rx}" fill="${fill}" opacity="${opacity}"/>`
const oval = (fill, x, y, rx, ry = rx, opacity = 1) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" opacity="${opacity}"/>`
const path = (fill, d, opacity = 1) => `<path d="${d}" fill="${fill}" opacity="${opacity}"/>`
const stroke = (color, d, width = 1, opacity = 1) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" opacity="${opacity}"/>`
const outline = (fill, d, color, width = 2) =>
  `<path d="${d}" fill="${fill}" stroke="${color}" stroke-width="${width}"/>`
const group = (transform, parts, opacity = 1) =>
  `<g transform="${transform}" opacity="${opacity}">${parts}</g>`
const layer = (key, parts) => `<g class="meet-${key}">${parts}</g>`
const mix = (a, b, t) =>
  '#' +
  [1, 3, 5]
    .map((i) => {
      const u = parseInt(a.slice(i, i + 2), 16)
      const v = parseInt(b.slice(i, i + 2), 16)
      return Math.round(u + (v - u) * t)
        .toString(16)
        .padStart(2, '0')
    })
    .join('')

function paints(id) {
  const defs = []
  function gradient(key, colors, axis = 'down') {
    const radial = axis === 'radial'
    const type = radial ? 'radialGradient' : 'linearGradient'
    const axisAttr = radial ? '' : axis === 'down' ? 'x2="0" y2="1"' : 'x2="1" y2="1"'
    const stops = colors.map((v, i) => {
      const [color, opacity = 1] = v.split('/')
      return `<stop offset="${num(i / (colors.length - 1))}" stop-color="${color}" stop-opacity="${opacity}"/>`
    })
    defs.push(`<${type} id="${id}-${key}" ${axisAttr}>${stops.join('')}</${type}>`)
    return `url(#${id}-${key})`
  }
  defs.push(`<filter id="${id}-noise" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence baseFrequency=".77" numOctaves="3" type="fractalNoise" seed="19" stitchTiles="stitch"/>
    <feColorMatrix type="saturate" values="0"/>
  </filter><pattern id="${id}-grain" width="98" height="98" patternUnits="userSpaceOnUse">
    <rect width="98" height="98" filter="url(#${id}-noise)"/>
  </pattern>`)
  return {
    defs,
    gradient,
    grain: `url(#${id}-grain)`,
    glow: gradient('glow', ['#fff3ad/.92', '#ffe69d/.48', '#ffce72/0'], 'radial'),
    edge: gradient('edge', ['#722842/0', '#953e38/0', '#472439/.21'], 'radial'),
  }
}

// The minute and weather come from the exposure, including when a page
// from yesterday is opened at night. The four accents match paletteFor.
function light({ minute, weather, seed }, p) {
  const wet = weather === '小雨',
    cloudy = weather === '多云',
    fog = weather === '浓雾',
    wind = weather === '海风'
  const grey = wet || cloudy || fog
  const t = Math.min(minute, 1440 - minute) / 60
  const smooth = (x) => {
    const v = Math.max(0, Math.min(1, x))
    return v * v * (3 - 2 * v)
  }
  const night = 1 - smooth((t - 4.75) / 1.67)
  const dusk = (1 - smooth((Math.abs(t - 5.95) - 0.16) / 1.44)) * (grey ? 0.35 : 1)
  const outside = (day, late, dark) => mix(mix(day, late, dusk), dark, night)
  const sky = wet
    ? ['#6588a0', '#a8c6c9', '#ccd3c9']
    : fog
      ? ['#9dbabc', '#cadae0', '#f5eccc']
      : cloudy
        ? ['#719abb', '#bed8db', '#ffebbc']
        : ['#499fcd', '#91dedf', '#fff3bb']
  const variant = seed % 4
  return {
    wet,
    cloudy,
    fog,
    wind,
    grey,
    night,
    dusk,
    outside,
    x: (minute < 720 ? 213 : 287) + Math.round(Math.cos((minute / 1440) * Math.PI) * 22),
    y: 12 + Math.round((12 - t) * 13),
    sky: p.gradient(
      'sky',
      sky.map((v, i) =>
        outside(v, ['#8f7ea1', '#f9a280', '#ffde90'][i], ['#112b49', '#254474', '#8499b1'][i]),
      ),
    ),
    sea: p.gradient('sea', [
      outside(grey ? '#91bbbf' : '#96dfd2', '#ffd482', '#497299'),
      outside(grey ? '#578b91' : '#41a9ae', '#b0898d', '#2c4c69'),
      outside('#246d86', '#645e82', '#1e3658'),
    ]),
    canopy: ['#f06b47', '#f9a430', '#e66360', '#f58946'][variant],
    radio: ['#578ba7', '#ec8151', '#5d92ab', '#b5544a'][variant],
    grass: ['#a9cf68', '#91c973', '#b3d776', '#9fcf74'][variant],
  }
}

function coast(c, p) {
  const stars =
    c.night && !c.grey
      ? group(
          'translate(0)',
          repeat(32, (i) => oval(paper, (i * 113) % 500, (23 + i * i * 13) % 108, i % 5 ? 0.85 : 1.55)),
          num(0.8 * c.night),
        )
      : ''
  const sunset =
    c.grey || c.night === 1
      ? ''
      : group(
          `translate(${c.x} ${c.y})`,
          oval(p.glow, 0, 0, 97) +
            oval('#fff9d1', 0, 0, 19) +
            stroke(paper, 'M-39 6L-9 5M13 4H38M-28 10H-15', 1.4),
          num(1 - c.night),
        )
  const cloud = c.outside('#fffde1', '#ffdab1', '#506389')
  const clouds =
    path(
      cloud,
      'M0 7Q57-2 88 20Q118 10 142 35Q161 32 171 43Q190 44 197 50L259 53Q210 60 145 57L0 63ZM256 32Q289 31 304 22Q330 6 347 16Q371 10 382 21Q406 13 427 23L500 15V45Q398 28 256 32Z',
      c.cloudy ? 0.88 : 0.56,
    ) +
    path(
      cloud,
      'M212 104Q231 99 246 99Q256 93 271 95Q290 80 310 86C324 65 359 63 375 73C382 55 413 60 419 64L500 36V113Z',
      0.46,
    ) +
    stroke(cloud, 'M64 67Q164 59 207 64M206 58H222M272 37H320M248 106L329 103', 2, 0.66)
  const hills =
    path(
      c.outside('#7facaa', '#a77784', '#3d5378'),
      'M0 73Q43 91 73 82C117 66 156 100 188 110Q217 112 237 134H0ZM266 131Q291 119 311 108C350 100 373 75 414 85L500 62V134Z',
    ) +
    stroke(
      c.outside('#ceeee0', '#e4af99', '#54748e'),
      'M183 115L198 116L214 124L229 127M296 119Q338 98 353 103L378 92',
      1.7,
      0.46,
    ) +
    path(
      c.outside('#448779', '#895871', '#253f61'),
      'M0 69C60 84 51 101 115 107Q151 125 180 122L212 132H0ZM305 132Q340 110 371 112Q414 91 435 100L500 76V134Z',
    )
  const sea =
    rect(c.sea, 0, 130, 500, 186) +
    path(
      c.outside('#316d74', '#80506c', '#18334f'),
      'M0 117L152 121L179 132L223 136L131 140L0 137ZM284 136L306 132L332 125L395 118L500 122V137Z',
      0.78,
    ) +
    stroke(cream, 'M158 141L187 139M214 131H305M224 135H273M271 140L324 139', 1.4, 0.66) +
    stroke(
      paper,
      repeat(48, (i) => `M${(i * 181) % 501} ${137 + ((i * 57) % 101)}q7 -1 ${8 + 6 * (i % 4)} -1`),
      1.6,
      0.44,
    ) +
    stroke(
      '#2f5d79',
      repeat(29, (i) => `M${(i * 77) % 501} ${140 + ((i * 5) % 107)}l${9 + (i % 9)} -1`),
      1.25,
      0.37,
    )
  const shine = c.grey
    ? ''
    : layer(
        'glint',
        group(
          `translate(${c.x} 136)`,
          stroke(
            '#fff6ba',
            repeat(17, (i) => `M${((i * 19) % 54) - 34} ${(i * 17) % 78}l${9 + ((i * 11) % 23)} -.6`),
            2.6,
          ),
          num(0.88 - 0.71 * c.night),
        ),
      )
  return rect(c.sky, 0, 0, 500, 136) + stars + sunset + clouds + hills + sea + shine
}

function deck() {
  return (
    rect('#d9985d', 0, 237, 500, 79) +
    stroke(cream, 'M0 239H500M0 260H500M0 288H500', 3, 0.7) +
    stroke(bark, 'M0 258H500M0 286H500', 2.5, 0.88) +
    stroke(
      bark,
      'M138 251Q224 246 279 249M259 268L317 265M182 279Q281 274 306 279M195 300L261 297',
      1.7,
      0.54,
    )
  )
}

function pier() {
  const rope = 'M-10 193L26 204Q243 225 456 204L510 188'
  const post = (x) =>
    group(
      `translate(${x} 0)`,
      rect('#925034', -13, 188, 26, 53, 1, 5) +
        rect(ochre, -14, 186, 28, 9, 1, 3) +
        oval('#ffdb92', 0, 186, 14, 4.6) +
        oval('#cb8141', 0, 186, 8, 2.5) +
        stroke('#ffdfa3', 'M-13 202Q0 206 13 201M-13 207Q0 211 13 206M-13 212Q0 216 13 211', 3.4) +
        stroke(bark, 'M8 215V236M5 222V240M-7 216V232', 1.2),
    )
  return (
    deck() +
    stroke(bark, rope, 7, 0.77) +
    stroke('#ffdf9e', rope, 4.7) +
    stroke(cream, rope, 1.8) +
    `<path d="${rope}" fill="none" stroke="#895739" stroke-width="3.8" stroke-linecap="butt" stroke-dasharray="1.2 8" opacity=".57"/>` +
    post(26) +
    post(456)
  )
}

function beach(c) {
  return (
    path('#f3d791', 'M0 181Q110 203 250 221T500 211V316H0Z') +
    path(
      paper,
      'M0 174Q63 198 145 201T284 215Q316 220 351 216L500 203V215Q391 235 334 223Q259 232 176 216Q100 216 0 186Z',
      0.88,
    ) +
    stroke(
      cream,
      'M55 172Q171 199 221 194M241 198Q271 205 331 201T451 192M213 226Q263 234 276 231',
      2.1,
      0.8,
    ) +
    group(
      'translate(15 12) rotate(-7)',
      rect(ochre, -4, 29, 8, 210) +
        path(
          c.canopy,
          'M-85 46L41 2L171 61Q159 74 137 63Q119 79 96 64Q57 81 47 63Q29 74 1 62Q-21 76-33 60Z',
        ) +
        path(cream, 'M41 2L137 63Q119 79 96 64ZM41 2L47 63Q29 74 1 62Z') +
        stroke('#e79a40', 'M-34 59L41 3L171 61M1 60L41 2L97 61', 1.8, 0.65) +
        oval('#f9bc52', 41, 2, 5),
    )
  )
}

function tide() {
  const buoy = group(
    'translate(472 179) rotate(-8) scale(.88)',
    oval('#743b31', 0, 4, 37) +
      oval('#e96643', 0, 0, 37) +
      path(
        cream,
        'M-9-36Q0-39 9-36L5-16H-5ZM-9 36Q0 39 9 36L5 16H-5ZM-36-9Q-39 0-36 9L-16 5V-5ZM36-9Q39 0 36 9L16 5V-5Z',
      ) +
      oval('#543942', 0, 2, 20) +
      oval('#378287', 0, 0, 18) +
      stroke('#ffdeb4', 'M-30-10Q-19-38 8-31M15-29Q31-20 31-4', 2),
  )
  return (
    deck() +
    rect('#7b4b3b', 17, 0, 18, 239) +
    rect('#a76b3e', 465, 0, 18, 241) +
    rect('#246670', 0, 38, 82, 145) +
    stroke(cream, 'M0 66H57M0 83H43M0 100H55M0 117H47', 6, 0.85) +
    rect('#337f83', 0, 0, 500, 19) +
    rect(cream, 0, 17, 500, 8) +
    stroke('#9ed9c7', 'M0 6H500', 2.5) +
    buoy
  )
}

function garden(c) {
  const greens = repeat(13, (i) =>
    group(
      `translate(${i * 43 - 5} ${192 + (i % 3) * 4}) rotate(${i % 2 ? -5 : 6})`,
      path('#437c47', 'M0 14Q-31 5-22-17Q-11-19-5-9Q-7-23 9-25Q14-15 9-7Q21-13 24-10Q24 8 0 14Z') +
        path('#8eba4d', 'M0 14Q-21 13-28-2Q-14-5 0 14Q7-5 21-2Q20 10 0 14Z') +
        oval(['#f59841', '#b7d451', '#ed5a33'][Math.floor(i / 5)], 1, 2, 10, 9) +
        oval(cream, 4, -1, 3, 2, 0.58),
    ),
  )
  return (
    rect(c.grass, 0, 154, 500, 162) +
    rect(ochre, 0, 159, 500, 8) +
    repeat(19, (i) => group(`translate(${i * 28} 0)`, path(cream, 'M-8 191V155L0 144L8 155V191Z'))) +
    rect('#855436', 0, 184, 500, 39) +
    greens +
    rect(ochre, 0, 207, 500, 25) +
    stroke(cream, 'M0 207H500', 3) +
    stroke(bark, 'M8 222H75M183 217H233M211 224H327M358 213H488', 1.5, 0.55)
  )
}

function lighthouse(c, p) {
  const iron = '#354d61'
  const coral = '#df5b3e'
  return (
    path(c.outside('#558175', '#986b64', '#2f4662'), 'M7 108L176 87L225 118L269 124L292 141L0 147Z') +
    group(
      'translate(233 17)',
      path(cream, 'M-15 42H15L24 105H-24Z') +
        path(coral, 'M-17 56H17L19 74H-19Z') +
        path(iron, 'M-15 42L-24 105H-11L-7 42Z', 0.23) +
        rect(iron, -21, 39, 42, 5, 1, 1) +
        stroke(iron, 'M-20 40V32H20V40M-13 32V40M13 32V40', 1.8) +
        rect(iron, -14, 14, 28, 25, 1, 3) +
        rect('#ffcb78', -11, 17, 22, 18) +
        stroke(iron, 'M-5 17V35M5 17V35', 1.9) +
        path(coral, 'M-18 16L0 3L18 16Z') +
        stroke(iron, 'M0 5V-9', 1.6) +
        path(coral, 'M1-9L18-5L1 0Z') +
        rect(iron, -6, 85, 12, 17, 1, 4) +
        oval(p.glow, 0, 23, 45, 35, 0.6),
    )
  )
}

function bread(c) {
  return (
    repeat(8, (i) =>
      group(
        `translate(${i * 44 - 35} 0)`,
        path(i % 2 ? cream : c.canopy, 'M-1 0H44V28Q28 50-1 33Z') +
          stroke(bark, 'M0 33Q26 50 44 28', 1.6, 0.63) +
          stroke(cream, 'M2 26L42 24', 1.8, 0.83),
      ),
    ) +
    group(
      'translate(240 60) rotate(-5)',
      stroke(bark, 'M-23-31V-13M23-30V-14', 2.8) +
        rect(bark, -38, -18, 76, 41, 1, 5) +
        rect('#b65c2a', -36, -17, 72, 37, 1, 5) +
        stroke('#f6b959', 'M-32-13H32V16H-32Z', 1.6) +
        path('#ffa943', 'M-23 7C-25-9 13-18 24 0Q25 12-20 12Z') +
        stroke('#ffe296', 'M-23 3Q-19-7-2-8M-9-7L-3 0M1-8L7-2M11-8L18-4', 3),
    )
  )
}

function library(minute) {
  const books = repeat(9, (i) =>
    group(
      `translate(${i * 13} 197) rotate(${i === 1 ? -8 : 0})`,
      rect(
        ['#c45b3f', '#307871', '#e7a72d', '#e6c482', '#8ba350'][i % 5],
        -6,
        -32 - (i % 3) * 5,
        12,
        38 + (i % 3) * 5,
      ) + stroke(cream, 'M-5-9H4M-5-13H4', 1.6),
    ),
  )
  const clock = group(
    'translate(246 57)',
    oval('#385d68', 0, 2, 32) +
      oval('#44858a', 0, 0, 31) +
      oval(cream, 0, 0, 26) +
      repeat(12, (i) => group(`rotate(${i * 30})`, stroke(bark, 'M0-22V-19', i % 3 ? 1.4 : 2.5))) +
      group(`rotate(${(minute % 720) / 2})`, stroke(ink, 'M0 3V-12', 3.4)) +
      group(`rotate(${(minute % 60) * 6})`, stroke(ink, 'M0 3V-18', 2.5)) +
      oval('#d17a34', 0, 0, 3.2),
  )
  const rack =
    rect(bark, 0, 129, 137, 89) + rect('#4e3935', 0, 136, 126, 63) + books + rect(ochre, 0, 196, 135, 8)
  return rack + group('translate(152 0) scale(.9 1)', rack) + clock
}

function workshop() {
  const wheel = group(
    'translate(245 64) rotate(-6)',
    oval('#406376', 0, 0, 35) +
      repeat(4, (i) =>
        group(`rotate(${i * 45})`, stroke(ochre, 'M0-36V36', 5.5) + stroke(cream, 'M2-36V36', 1.1)),
      ) +
      stroke(ochre, 'M0-27A27 27 0 1 1-.01-27Z', 6) +
      stroke(cream, 'M0-28A28 28 0 1 1-.01-28Z', 1.3) +
      oval(bark, 0, 0, 9) +
      oval(ochre, 0, -1, 7) +
      oval(cream, 1, -2, 2.4),
  )
  return (
    wheel +
    rect(bark, 0, 157, 100, 68) +
    rect(ochre, 0, 151, 104, 8) +
    repeat(3, (i) =>
      group(
        `translate(10 ${124 + i * 9}) rotate(${2 - i * 2})`,
        rect('#a76742', -18, 0, 87, 8) + stroke('#eabb78', 'M-8 1H61', 2.5),
      ),
    )
  )
}

function station() {
  return group(
    'translate(248 7)',
    path('#37637b', 'M-22 99L-2 10H2L22 99Z', 0.64) +
      stroke(
        cream,
        'M-23 99L0 9L21 99M0 10V97M-17 74L21 95M-21 96L18 74M-12 54L16 73M-16 73L12 54M-7 34L12 53M-12 54L7 34',
        2,
      ) +
      repeat(5, (i) => rect(i % 2 ? cream : '#dd5e46', -6 - i * 4, i * 20 + 14, i * 8 + 12, 5)) +
      oval('#df5448', 0, 7, 4) +
      oval(cream, 1, 6, 1.5),
  )
}

function facade(c, p, { minute, place }) {
  const radio = place === '电台',
    shop = place === '工坊',
    bakery = place === '面包店'
  const wall = radio ? c.radio : shop ? '#72a896' : bakery ? '#ffe19d' : '#f9cd89'
  const trim = radio ? '#e68152' : shop ? '#315d6e' : bakery ? '#b5523f' : '#337e89'
  const top = radio ? 97 : 0
  const pane = c.outside('#62acb3', '#eeb668', '#eaa657')
  const door =
    place === '图书馆'
      ? ''
      : rect('#67413a', 190, radio ? 126 : 103, 69, 112, 1, 8) +
        rect(trim, 195, radio ? 131 : 108, 59, 104, 1, 5) +
        oval(bark, 225, radio ? 153 : 133, 19) +
        oval(cream, 225, radio ? 153 : 133, 16) +
        oval(pane, 225, radio ? 153 : 133, 12.5) +
        oval(paper, 220, radio ? 149 : 129, 3.8, 5.6, 0.44) +
        stroke(bark, 'M204 209V175H243V209', 1.7, 0.51) +
        oval('#ffbe69', 243, radio ? 184 : 167, 4.2) +
        oval(p.glow, 225, radio ? 153 : 133, 69, 63, num(0.74 * c.night))
  const clue = radio ? station() : shop ? workshop() : bakery ? bread(c) : library(minute)
  return (
    rect(wall, 0, top, 284, 223 - top) +
    rect(trim, 276, top, 11, 222 - top) +
    rect(bark, 0, 211, 293, 16) +
    rect(ochre, 0, 209, 294, 6) +
    stroke(
      '#633434',
      repeat(radio ? 4 : 7, (i) => `M9 ${top + 20 + i * 27}h267`),
      1.4,
      0.17,
    ) +
    stroke(
      cream,
      repeat(radio ? 4 : 7, (i) => `M5 ${top + 22 + i * 27}h271`),
      1.25,
      0.28,
    ) +
    path(bark, `M0 ${top + 8}H276V${top + 34}L0 ${top + 49}Z`, 0.16) +
    rect(trim, 0, top, 302, 13) +
    rect(cream, 0, top + 11, 296, 4) +
    rect(bark, 0, top + 27, 94, radio ? 74 : 102) +
    rect(pane, 0, top + 32, 88, radio ? 63 : 91) +
    stroke(cream, `M24 ${top + 31}v${radio ? 64 : 92}M1 ${top + 62}H91`, 4.5) +
    path(paper, `M0 ${top + 64}l19-31h14L0 ${top + 91}Z`, 0.29) +
    door +
    rect(c.grass, 291, 202, 210, 52) +
    path('#edc795', 'M0 227L284 227L500 209V316H0Z') +
    path(bark, 'M0 227L283 227L248 238L0 247Z', 0.33) +
    clue +
    oval(p.glow, 33, top + 85, 123, 108, num(0.71 * c.night))
  )
}

const locations = {
  码头: pier,
  工坊: facade,
  菜园: garden,
  面包店: facade,
  灯塔: lighthouse,
  图书馆: facade,
  电台: facade,
  潮汐站: tide,
  海边: beach,
}

function setting(state, c, p) {
  const site = locations[state.place](c, p, state)
  const haze = c.outside('#fff0ce', '#ffc895', '#8eb0d1')
  const wind = c.wind
    ? stroke(
        paper,
        'M-7 21Q50 28 89 20M166 90Q195 85 226 89T286 78Q289 67 281 69Q274 73 282 76M185 94Q248 103 267 94M304 38Q371 32 414 37T484 32M279 128Q310 123 324 126',
        1.8,
        0.83,
      )
    : ''
  const rain = c.wet
    ? layer(
        'rain',
        stroke(
          paper,
          repeat(
            98,
            (i) => `M${(19 + i * 79) % 509} ${((i * 37) % 326) - 11}l-${2 + (i % 4)} ${7 + (i % 8)}`,
          ),
          1.4,
          0.58,
        ),
      )
    : ''
  return (
    coast(c, p) +
    site +
    rect('#282a56', 0, 0, 500, 316, num(0.36 * c.night)) +
    rect(haze, 0, 0, 500, 316, c.fog ? 0.62 : c.wet ? 0.26 : 0.17) +
    oval(p.glow, c.x, 169, 190, 119, num(0.6 * c.dusk)) +
    wind +
    rain
  )
}

// The Checkpoint's short cut, curls, bob, long hair, bun and wave. Leave
// the nearest eye and the tip of the nose clear even when the head dips.
const fringe = [
  [
    'M46 125Q26 109 37 77Q45 45 78 42Q98 37 89 25Q116 24 128 39C159 40 188 53 192 82Q195 95 188 103L179 78Q163 89 147 84L155 77Q129 94 105 88Q91 96 90 128L82 115L72 120Z',
    'M46 94Q52 61 81 57M58 75Q74 53 108 51M92 64Q117 52 146 53M138 61Q159 57 174 69',
    'M65 107Q66 87 89 74M109 86Q125 85 138 73M159 81Q166 79 171 72M115 41Q107 33 100 32',
  ],
  [
    'M55 135C30 141 20 121 29 108Q10 93 32 78Q22 55 49 52Q50 30 76 35Q95 16 114 33Q139 18 155 43C175 35 192 53 187 68Q206 82 187 101L177 85Q161 94 151 83Q131 100 118 84Q109 96 96 95Q90 122 82 123L73 114Z',
    'M38 95Q34 86 45 84M43 70Q48 59 66 63M63 49Q72 40 85 48M90 51Q97 35 112 46M121 43Q137 34 146 48M155 57Q169 46 178 62',
    'M46 114Q41 100 59 99Q55 84 73 81M73 67Q82 59 91 70Q100 80 115 71M122 80Q140 91 145 72M159 82Q168 86 177 74',
  ],
  [
    'M44 138Q23 99 46 63C71 20 154 19 181 64Q197 83 189 109Q177 99 173 78Q154 90 120 90L115 78Q102 104 101 154L94 151L91 133Q91 149 81 156Q83 136 70 120Z',
    'M45 102Q46 73 70 57M59 84Q76 50 108 49M90 61Q113 43 144 51M143 55Q168 58 178 78',
    'M61 112Q60 80 89 60M80 114Q85 80 106 66M126 86Q135 80 138 71M147 84Q159 77 161 66',
  ],
  [
    'M40 144Q24 110 39 77Q60 26 113 32C159 28 194 60 191 103Q162 100 147 65Q137 83 103 97Q83 116 93 164Q78 149 77 120L68 115Z',
    'M39 108Q46 78 68 60M56 86Q77 51 106 49M81 64Q109 42 134 47M150 55Q175 57 182 79',
    'M81 110Q85 91 106 85T143 61M129 61Q122 72 102 76M150 58Q164 84 184 92',
  ],
  [
    'M44 135Q27 102 42 71C61 26 130 26 168 49Q193 67 190 103L180 84Q143 85 112 62Q109 82 94 97Q88 115 89 134L82 116L70 114Z',
    'M45 93Q54 61 84 56M65 78Q81 57 101 51M103 46Q131 43 157 55M126 54Q158 55 172 71',
    'M59 112Q59 94 80 80M99 66Q95 80 83 88M116 57Q134 76 173 79M163 67Q149 67 140 62',
  ],
  [
    'M51 133Q24 117 32 99Q18 63 57 57C66 34 92 28 112 38Q138 25 153 46Q180 42 186 66Q201 78 188 104L175 80Q154 106 135 85Q113 96 102 79L93 95Q96 112 85 128L76 116L67 119Z',
    'M37 90Q39 68 61 70M66 61Q76 43 96 49M91 56Q100 47 114 54M117 50Q131 41 141 53M152 58Q168 53 174 68',
    'M47 103Q58 87 76 91Q81 71 102 69M109 77Q121 85 138 74M140 80Q154 91 168 75',
  ],
]
const backHair = [
  'M39 83Q27 108 42 134L32 142L58 146L51 155L76 155Q85 173 108 178L154 83Z',
  'M44 72Q26 121 41 140Q39 160 58 158Q65 175 81 167Q90 182 108 174L145 88Z',
  'M39 84Q36 148 24 165Q46 178 72 174L70 168Q87 179 101 176Q117 178 135 173Q150 146 166 86Z',
  'M36 84C35 129 48 149 29 192Q21 216 10 220Q33 220 44 212L34 226C63 235 80 220 103 228Q163 229 176 210Q153 188 164 82Z',
  'M45 72Q21 115 55 150Q71 175 107 175L149 84Z',
  'M43 81Q15 110 40 136Q34 155 55 157Q74 178 111 176L143 82Z',
]

function fabric(look, side, p, c) {
  const { coat, hair, skin } = look
  const flush = mix(skin, '#e75839', 0.56)
  const lit = side === 'myself' || side === 'recipient' ? c.x > 250 : c.x <= 250
  return {
    hair,
    skin,
    style: look.style,
    cloth: p.gradient(side + '-cloth', [mix(coat, cream, 0.27), coat, mix(coat, ink, 0.5)], 'diagonal'),
    rim: c.outside('#fff4b0', '#ffce79', '#afddff'),
    edge: num((lit ? 0.81 : 0.55) * (c.grey ? 0.62 : 1) * (1 - 0.3 * c.night)),
    shadow: mix(coat, ink, 0.52),
    seam: mix(coat, paper, 0.47),
    outline: mix(coat, '#201329', 0.74),
    fringe: p.gradient(side + '-hair', [mix(hair, '#ffdc99', 0.23), hair, mix(hair, '#15152b', 0.26)]),
    hairline: mix(hair, '#1c1325', 0.56),
    shine: mix(hair, '#ffdda1', 0.48),
    cheek: p.gradient(
      side + '-cheek',
      [mix(skin, '#ffdd9e', 0.25), skin, mix(skin, '#a13f3f', 0.2)],
      'diagonal',
    ),
    nose: mix(skin, '#ffdfab', 0.45),
    contour: mix(skin, '#471b25', 0.69),
    blush: p.gradient(side + '-blush', [flush + '/.86', flush + '/.54', flush + '/0'], 'radial'),
  }
}

function hairBack(f) {
  const bun =
    f.style !== 4
      ? ''
      : outline(f.fringe, 'M66 66C47 62 39 36 54 20C63 5 93 3 104 20Q120 41 99 62Z', f.hairline, 2.3) +
        stroke(f.shine, 'M52 47Q46 24 70 16M66 24Q81 8 100 23', 3.5, 0.7) +
        stroke(f.hairline, 'M61 39Q62 24 77 21M80 16Q97 15 99 31', 1.5)
  const long = f.style === 3
  const locks = long
    ? 'M40 120Q53 182 28 207M53 137C58 178 53 199 45 210M46 221Q64 205 65 176M74 158Q81 191 64 216M33 190Q30 206 17 216'
    : f.style === 2
      ? 'M43 126Q43 151 37 160M51 145L48 163M59 154L60 166'
      : ''
  return (
    bun +
    outline(f.hair, backHair[f.style], f.hairline, 2.3) +
    (locks ? stroke(f.shine, locks, 2.4, 0.52) : '')
  )
}

function eyes(f, nod, down) {
  const brow = mix(f.hair, ink, 0.38)
  const arch = path(
    brow,
    'M123 106Q131 94 149 101Q152 104 148 104Q136 101 123 106ZM173 103Q180 96 186 105Q177 102 173 106Z',
  )
  if (nod) return layer('nod', arch + stroke(ink, 'M128 118Q137 126 148 119M176 119Q181 124 186 120', 3.6))
  const gaze =
    down === 'quote'
      ? 'translate(-.6 5.7) scale(1 .75)'
      : down
        ? 'translate(-.6 3.4) scale(1 .88)'
        : 'translate(0 0)'
  const eye = (x, size) =>
    group(
      `translate(${x} 119) scale(${size} 1)`,
      oval('#fff8dd', -2, 1, 8.15, 10, 0.77) +
        group(
          gaze,
          oval('#281d2b', 0, 0, 6.8, 10.4) +
            path('#b06542', 'M-5 4Q0 9 5 4Q2 12-4 7Z') +
            oval('#fffef2', 2, -4, 2.6, 3) +
            oval('#f9d890', -2, 5, 1.05),
        ) +
        path(ink, down ? 'M-12-5Q-4-11 6-6L7-3Q-3-8-12-5Z' : 'M-12-6Q-3-15 5-9L7-5Q-3-11-12-6Z'),
    )
  return arch + eye(141, 1.04) + eye(183, 0.6)
}

function mouth(f, voice) {
  if (!voice)
    return (
      stroke('#361a26', 'M150 146Q156 153 167 148', 2.95) + stroke(f.nose, 'M153 154Q159 156 163 154', 1.3)
    )
  if (voice === 'still')
    return (
      stroke('#361a26', 'M150 148Q157 151 166 149', 2.95) + stroke(f.nose, 'M154 153Q158 154 163 153', 1.3)
    )
  const opening =
    voice === 'pass'
      ? 'translate(0 29) scale(1 .8)'
      : voice === 'quote'
        ? 'translate(32 0) scale(.8 1)'
        : 'translate(0)'
  return layer(
    'voice',
    group(
      opening,
      outline('#512537', 'M151 146Q157 143 166 146C170 148 165 156 159 156Q150 155 151 146Z', '#381d2a', 2) +
        path('#ed8771', 'M153 152Q158 149 164 153Q159 157 153 152Z') +
        stroke(f.nose, 'M153 159Q158 161 163 159', 1.3),
    ),
  )
}

function portrait(f, nod, down, voice) {
  const face =
    'M59 107Q57 55 128 55C163 55 186 70 190 104Q192 122 194 129Q197 150 179 164Q165 176 140 178Q100 182 79 151Q57 145 59 107Z'
  const [shape, glint, lines] = fringe[f.style]
  return (
    outline(f.cheek, face, f.contour, 2.1) +
    path(
      f.contour,
      'M75 128L98 162Q110 176 141 177Q117 175 108 155Q102 123 114 95Q153 102 177 85L189 104L174 68L83 70Z',
      0.19,
    ) +
    stroke(f.nose, 'M191 127Q197 147 175 165Q161 175 142 175', 2.4, 0.88) +
    oval(f.blush, 123, 139, 28, 16) +
    oval(f.blush, 186, 138, 9, 11) +
    stroke(
      mix(f.skin, '#cb4c3b', 0.84),
      'M112 142L115 136M121 143L124 136M129 142L132 137M184 141L186 137',
      1.4,
      0.68,
    ) +
    eyes(f, nod, down) +
    path(f.nose, 'M167 122L175 133L166 135Z', 0.69) +
    stroke(f.contour, 'M169 127L174 132Q171 135 168 134', 1.7, 0.84) +
    mouth(f, voice) +
    outline(f.fringe, shape, f.hairline, 2.4) +
    stroke(f.shine, glint, 4.9, 0.38) +
    stroke(f.shine, glint, 1.45, 0.78) +
    stroke(
      f.rim,
      'M155 54Q169 57 176 68M147 49L150 50M163 57L167 57M191 126Q194 138 188 147M182 157L175 163',
      2,
      f.edge,
    ) +
    stroke(f.hairline, 'M51 101L53 94M57 98L62 87M71 85L72 81', 1.6, 0.54) +
    stroke(f.hairline, lines, 1.75, 0.87) +
    stroke(f.hairline, 'M75 52Q49 56 42 81M168 53Q180 55 190 72', 1.35, 0.76) +
    outline(f.cheek, 'M82 123Q70 108 58 119C47 131 64 155 81 147', f.contour, 2) +
    path(f.contour, 'M62 128Q68 119 75 130Q66 127 72 140Q63 138 62 128Z', 0.49) +
    stroke(f.nose, 'M58 127Q59 116 70 118', 2.4, 0.77)
  )
}

function coat(f) {
  const jacket = 'M103 179Q71 184 61 215Q52 251 46 322H180Q171 260 168 218Q162 189 137 182Z'
  return (
    outline(f.cloth, jacket, f.outline, 2.5) +
    path(f.shadow, 'M66 230Q78 263 139 292L108 289L147 318H49Z', 0.85) +
    stroke(f.shadow, 'M120 266Q134 284 151 281M102 291L131 306M166 258L158 202', 2.3) +
    stroke(f.seam, 'M109 289Q126 303 136 304M171 306L161 224', 1.4) +
    path(cream, 'M150 198Q163 239 171 320H162Q157 245 146 200Z') +
    repeat(3, (i) =>
      group(
        `translate(${144 + i * 5} ${220 + i * 35})`,
        oval(f.shadow, 0, 2, 5.6) +
          oval('#ffbd4c', 0, 0, 5.2) +
          oval(cream, -1.3, -1.7, 1.7) +
          stroke(bark, 'M1 0L2 1', 1.2),
      ),
    ) +
    outline(f.skin, 'M104 155H136L138 189Q119 208 101 185Z', f.contour) +
    path(f.contour, 'M105 158L134 169L136 186Q116 185 104 176Z', 0.43) +
    outline(cream, 'M96 172Q107 188 138 185L148 183Q160 187 158 199Q109 208 89 182Z', f.outline) +
    stroke(
      '#cf9d6e',
      'M94 180Q120 202 155 195M99 179L96 183M105 182L103 187M113 186L110 191M121 187L120 194M130 188V195M140 187V193',
      1.6,
      0.76,
    ) +
    stroke(f.seam, 'M90 188Q72 192 67 212M112 204Q127 210 144 205', 2) +
    stroke(f.rim, 'M153 185Q163 195 166 212M167 219L169 232', 2.3, f.edge)
  )
}

function cuff(x, y, angle) {
  return group(
    `translate(${x} ${y}) rotate(${angle})`,
    outline(cream, 'M-7-16Q-1-20 7-18Q3 0 8 18Q2 20-7 17Q-13 0-7-16Z', '#76503a', 1.7) +
      stroke('#bf8757', 'M-6-13L2-14M-8-7L2-8M-8-1L2-1M-8 6H2M-6 12L3 13', 1.45, 0.8) +
      stroke(paper, 'M4-16Q0-1 5 15', 2),
  )
}

function lowered(f, far) {
  const hand =
    outline(
      f.cheek,
      'M77 289C68 305 74 318 81 323Q85 326 90 323Q105 326 105 312Q117 311 107 298L100 287Z',
      f.contour,
    ) + stroke(f.contour, 'M105 312L102 306M85 314L87 320M94 313L96 320', 1.5, 0.71)
  const sleeve =
    outline(
      far ? f.shadow : f.cloth,
      'M103 202Q72 187 65 223Q58 261 71 287Q87 297 108 284L103 256Q119 210 103 202Z',
      f.outline,
      2.3,
    ) +
    path(
      f.shadow,
      'M104 208Q102 246 82 258L98 256Q89 263 79 262L99 268Q94 280 72 281L73 287L107 285L102 256Q116 222 104 208Z',
      0.6,
    ) +
    stroke(f.seam, 'M70 231Q71 205 90 204M71 239Q70 249 75 261M73 277Q82 280 97 275', 2.4, 0.76) +
    stroke(f.shadow, 'M77 268Q102 266 103 258M72 255L80 256M66 245Q69 250 82 249', 2)
  const arm = hand + sleeve + cuff(89, 288, 86)
  return far ? group('translate(36 7) rotate(-13 88 206) translate(28 0)', arm) : arm
}

// One sealed parcel across the three cuts. The red cord crosses both
// folds and knots above the paper. Nothing here identifies its contents.
function parcel(p) {
  const box = 'M-45-12L-37-24L41-24L46-18L45 15L36 24L-42 23Z'
  const cord = '#c93c2c'
  const ribbon = p.gradient('knot', ['#ff7349', cord, '#90263a'])
  const fold = p.gradient('fold', ['#fffbcb', '#ffecb7', '#e8b66e'], 'diagonal')
  const knot =
    stroke('#872637', 'M-1-20Q-24-46-28-33Q-32-23-2-20Q19-44 25-34Q29-25-2-20', 5.5) +
    stroke(cord, 'M-1-21Q-24-47-28-34Q-32-24-2-21Q19-45 25-35Q29-26-2-21', 3.9) +
    stroke('#ff9058', 'M-25-36Q-22-41-10-32M11-32Q22-40 24-35', 1.4) +
    path(ribbon, 'M-2-23Q-17-17-34-18L-32-13Q-12-12-2-20Q7-13 30-11L32-16Q16-16-2-23Z') +
    oval('#8f2b2e', -1, -21, 6, 5) +
    oval('#eb5b33', -1, -22, 5.5, 4.5) +
    oval('#ffad66', -3, -24, 2, 1.3)
  return layer(
    'parcel',
    outline(fold, box, bark, 2.4) +
      path('#fff5cb', 'M-44-13L-36-23H41L35-13Z') +
      path('#da9f62', 'M35-12L45-20L44 15L36 23Z') +
      path('#e7b97b', 'M-43-12L-21 5L-41 21ZM35-12L16 5L35 23Z') +
      stroke('#b57446', 'M-42-11L-21 5L-40 20M34-11L15 5L34 22M-42 5H34M35-12V22', 1.45) +
      stroke('#fff9db', 'M-43-12H35L43-21M-42-10L-21 7M17 6L34 21M-39 19L-22 7M-38 21H29', 1.6) +
      path('#88272d', 'M-9-12L-3-24H5L-1-12L-1 24H-9ZM40-17L46-17V17L40 21Z') +
      path(cord, 'M-8-12L-3-24H4L-2-12V24H-8ZM40-17L44-18V16L40 19Z') +
      path('#d94a2a', 'M-42-19H43L41-15L-44-15Z') +
      stroke('#ff8759', 'M-7 21L-7-10L-4-17M-39-18L39-18M41-12L42 12', 1.6) +
      knot,
  )
}

// The back hand cups the far corner. The nearer thumb and fingers cover
// only the near fold. Move both hands with the parcel, not with the sleeve.
function carry(f, p, extended, mine) {
  const x = extended ? 243 : 194
  const y = extended ? 220 : 244
  const position = `translate(${x} ${y})`
  const rear = group(
    position,
    outline(f.shadow, `M${145 - x} ${195 - y}Q-42 -5 2 6L7 28Q-39 34 ${137 - x} ${240 - y}Z`, f.outline) +
      outline(f.cheek, 'M-12 7L33 4Q40-9 47-5Q52-3 48 4Q57 7 50 15Q52 29 31 31L-9 29Z', f.contour) +
      stroke(f.contour, 'M47 4L43 10M50 15L43 19M47 23L39 24', 1.6),
  )
  const grip = group(
    position,
    (mine ? group('scale(-1 1)', parcel(p)) : parcel(p)) +
      outline(
        f.cheek,
        'M-59 14Q-50 8-45 1Q-39-6-34-2Q-30 1-35 12L-17 11Q-9 10-10 16Q-2 17-7 24Q-6 31-15 33Q-19 39-33 37L-59 35Z',
        f.contour,
      ) +
      path(f.contour, 'M-58 20Q-48 29-24 33L-13 31Q-20 39-54 34Z', 0.36) +
      stroke(f.contour, 'M-11 16L-27 19M-8 24L-25 26M-15 33L-26 32M-35 12L-42 17', 1.5, 0.78) +
      stroke(f.nose, 'M-51 10L-42 1Q-39-1-37 0M-31 14L-17 13', 2.3),
  )
  const sleeve = extended
    ? 'M97 202Q109 203 132 239L184 223L197 258Q119 290 105 274C74 255 46 204 85 201Z'
    : 'M97 202Q111 207 115 251L136 246L151 280Q104 300 84 275C60 248 55 197 88 201Z'
  const seam = extended
    ? 'M73 217Q77 199 96 206Q107 214 124 242M136 245L175 232M179 256L142 269'
    : 'M72 222Q76 200 95 205Q106 210 110 252M119 256L134 253M128 282L139 278'
  const bend = extended
    ? 'M132 239L115 253M134 242L132 255M100 239Q108 250 119 268M160 234L165 241'
    : 'M115 251L108 268M111 252L98 259M86 244Q91 254 103 255M122 253L120 267'
  const front =
    outline(f.cloth, sleeve, f.outline, 2.4) +
    path(
      f.shadow,
      extended
        ? 'M81 243Q114 273 127 266L191 244L196 257Q144 279 120 277Q101 278 81 243Z'
        : 'M72 245Q104 281 143 261L150 280Q93 307 72 245Z',
      0.52,
    ) +
    stroke(f.seam, seam, 2.6, 0.74) +
    stroke(f.outline, bend, 1.9, 0.63) +
    cuff(x - 54, y + 22, -19)
  return { rear, front: grip + front }
}

function thanks(f) {
  const fingers =
    'M107 220L112 204Q114 195 119 198L122 204L142 191Q151 190 148 197Q158 192 157 201Q164 201 158 209Q162 212 154 218L136 231L124 236Z'
  const folded = 'M88 202C69 201 59 222 71 256Q82 287 107 277Q124 271 135 230L110 216Q106 203 88 202Z'
  return layer(
    'thanks',
    outline(f.cloth, folded, f.outline, 2.4) +
      stroke(f.outline, 'M107 214Q116 226 96 242M108 227L91 233M95 257Q104 263 121 258', 2.5, 0.63) +
      path(f.shadow, 'M71 233Q78 284 127 254Q96 304 73 255Z', 0.66) +
      stroke(f.seam, 'M73 224Q81 194 103 212M91 252Q94 239 104 232M99 257Q104 262 118 258', 2.4, 0.78) +
      outline(f.cheek, fingers, f.contour) +
      stroke(f.contour, 'M148 197L133 207M157 201L139 214M158 209L145 219M122 204L119 209', 1.7, 0.8) +
      stroke(f.nose, 'M125 205L144 194M135 209L151 199', 2) +
      cuff(119, 229, -52),
  )
}

function farewell(f) {
  const palm =
    'M207 184Q207 173 204 168C195 154 191 142 198 141Q203 139 208 148L208 121Q211 113 217 119L221 138L225 111Q231 104 234 113L232 139L242 118Q248 113 250 121L241 145L253 132Q260 131 260 138L247 160Q245 171 233 186Z'
  const sleeve =
    'M100 204Q114 211 135 243Q167 228 209 173L246 193Q194 267 147 282Q123 297 96 267C65 236 51 200 88 201Z'
  return layer(
    'wave',
    group(
      'translate(10 -2) rotate(3 220 180)',
      outline(f.cheek, palm, f.contour, 2.2) +
        path(f.contour, 'M206 155Q211 168 227 171Q240 172 246 159L232 186L208 182Z', 0.3) +
        stroke(f.nose, 'M211 122V142M230 112L227 135M244 121L239 136M255 136L248 145M198 145L204 154', 2.6) +
        stroke(
          f.contour,
          'M208 148Q217 151 219 163M222 143L221 136M232 139L231 145M241 145L238 150M225 156Q235 151 242 152',
          1.6,
          0.64,
        ),
    ) +
      outline(f.cloth, sleeve, f.outline, 2.4) +
      path(f.shadow, 'M91 258Q149 308 233 186L245 194Q145 343 91 258Z', 0.56) +
      stroke(
        f.seam,
        'M72 222Q77 199 99 207Q118 224 128 245M139 247Q176 221 203 192M172 262L201 237',
        2.8,
        0.81,
      ) +
      stroke(
        f.outline,
        'M135 243L125 258M137 247L142 257M104 238Q111 246 118 247M195 197L204 207',
        2.1,
        0.56,
      ) +
      cuff(228, 184, -59),
  )
}

// All four speaking cuts share the knitted cuff. Hands are drawn in
// coordinates local to the wrist, then turned with the forearm.
function speakingArm(f, [x, y, angle], hand, [shape, shade, seams, creases]) {
  return (
    outline(f.cloth, shape, f.outline, 2.4) +
    path(f.shadow, shade, 0.56) +
    stroke(f.seam, seams, 2.6, 0.79) +
    stroke(f.outline, creases, 2, 0.57) +
    group(`translate(${x} ${y}) rotate(${angle})`, hand) +
    cuff(x, y, angle)
  )
}

function opening(f) {
  const palm =
    'M-4-12Q11-12 19-25C24-32 31-30 29-22Q28-15 23-10L51-15Q60-16 57-9L64-10C71-11 73-3 66 0Q70 6 60 9Q60 15 47 17L23 18Q12 17-4 11Z'
  const hand =
    outline(f.cheek, palm, f.contour, 2.1) +
    path(f.contour, 'M6 3Q22 15 56 10Q52 21 18 16L4 9Z', 0.29) +
    stroke(f.contour, 'M23-10Q17-5 16 3M57-9L34-5M66 0L38 3M60 9L37 9M29-4L26 6', 1.6, 0.77) +
    stroke(f.nose, 'M14-15L22-24M29-9L51-13M37-3L63-8', 2.5)
  return speakingArm(f, [185, 236, -10], hand, [
    'M96 202Q111 207 129 241Q156 229 182 218L189 254Q140 284 120 281C87 278 51 209 81 202Q90 199 96 202Z',
    'M78 241Q110 280 133 267L186 243L188 253Q139 283 120 280Q99 278 78 241Z',
    'M73 218Q81 198 99 208Q109 218 123 244M137 244L172 228M145 273L178 256',
    'M129 241L115 255M134 244L131 257M92 234Q113 250 119 245M161 228L168 238',
  ])
}

function telling(f) {
  const palm =
    'M-3-12Q6-13 9-24C11-36 20-38 21-29L20-18L44-31Q55-35 53-26L62-28Q71-27 66-20L60-16Q67-15 62-9L53-3Q58 2 49 6L31 15Q20 20-4 11Z'
  const hand =
    outline(f.cheek, palm, f.contour, 2.1) +
    path(f.contour, 'M6 3Q19 13 32 10L51 1Q50 5 30 15Q20 19 4 11Z', 0.32) +
    stroke(f.contour, 'M20-18Q19-8 14-6M53-26L32-15M60-16L35-7M53-3L34 2M25-10Q33-10 34-7', 1.6, 0.78) +
    stroke(f.nose, 'M12-21L14-28M29-20L46-29M39-15L62-25', 2.2)
  const rear =
    outline(f.shadow, 'M148 191Q189 196 203 248Q210 271 191 278L158 262L137 212Z', f.outline) +
    stroke(f.seam, 'M167 204Q196 226 198 258', 2.4, 0.58)
  const near =
    outline(
      f.cheek,
      'M191 261Q180 257 175 248Q168 241 166 250L167 256L146 255Q136 255 140 262Q131 265 138 270Q135 277 146 278Q147 284 154 284L190 282Z',
      f.contour,
    ) +
    stroke(f.contour, 'M167 256Q170 260 176 262M140 262L158 263M138 270L157 271M146 278H160', 1.5, 0.71) +
    stroke(f.nose, 'M146 258L162 259', 2) +
    cuff(188, 267, -12) +
    speakingArm(f, [199, 211, -12], hand, [
      'M95 202Q106 205 128 228Q158 207 195 194L203 229Q148 265 120 265C86 265 51 208 82 201Z',
      'M77 236Q103 265 128 251L200 217L202 228Q143 264 120 264Q97 262 77 236Z',
      'M73 215Q84 197 99 210Q105 217 121 229M136 229Q154 215 187 202M148 259L187 236',
      'M128 228L112 242M128 232L124 244M92 230Q103 239 115 234M166 206L176 213',
    ])
  return { rear, front: near }
}

// An upright hand with fingers together. The wrist stays near the collar,
// unlike a wave above the shoulder at the end of a visit.
function declineTopic(f) {
  const palm =
    'M-5-12Q2-13 5-20L18-29C27-33 32-27 24-20L18-15L50-18C59-19 61-12 56-10L62-9Q71-7 66-1Q65 0 59 0C65 3 62 9 55 9L48 10Q54 16 47 18L17 16Q10 14-4 12Z'
  const hand =
    outline(f.cheek, palm, f.contour, 2.2) +
    path(f.contour, 'M6 5Q19 13 48 13Q51 18 34 16L13 15L5 10Z', 0.32) +
    stroke(f.contour, 'M18-15Q16-7 19-2M56-10L32-8M59 0L33-1M48 10L30 7M24-8Q28 2 25 9', 1.6, 0.81) +
    stroke(f.nose, 'M10-20L20-27M24-14L50-16M35-6L63-7', 2.3)
  return speakingArm(f, [216, 211, -86], hand, [
    'M96 202Q109 207 134 242Q172 235 197 209L233 212Q194 267 145 281L128 285C93 289 45 203 84 201Z',
    'M79 244Q113 284 150 266Q195 247 221 211L232 212Q196 267 144 280L126 284Q105 284 79 244Z',
    'M73 215Q88 187 111 222L127 244M141 246Q172 239 193 220M169 269L198 246',
    'M134 242L124 255M136 247L138 257M99 236L116 246M180 225L189 238',
  ])
}

// The word slip stays in both of my hands. Counter the camera reflection
// for the pair of quotation marks. The line never contains private text.
function quotation(f) {
  const rear =
    outline(f.shadow, 'M143 194Q181 193 199 208L207 210L219 239Q177 268 146 225Z', f.outline) +
    stroke(f.seam, 'M189 248L210 240', 2.4, 0.7) +
    cuff(211, 225, -24) +
    outline(
      f.cheek,
      'M211 208L226 188Q237 176 247 185Q263 187 259 200Q265 205 260 211Q262 219 255 221Q252 229 223 236Z',
      f.contour,
    )
  const marks = path(
    '#bc472d',
    'M0 8Q0 1 6 0V2Q3 3 3 6C8 5 6 13 1 10ZM7 8Q7 1 13 0V2Q10 3 10 6C15 5 13 13 8 10Z',
  )
  const slip = layer(
    'slip',
    group(
      'translate(248 171) rotate(-20) scale(-1 1)',
      outline('#eaa866', 'M0 0L81-2L89 35L81 47L-7 45Z', bark, 2.4) +
        path('#fff2c3', 'M1 1L80 0L87 33L79 44L-5 42Z') +
        path('#c24d30', 'M2 2L79 0L80 5L2 7Z') +
        path('#f1bb65', 'M80 44L76 32L87 34Z') +
        stroke(cream, 'M6 3L55 2M61 2H69', 1.4, 0.76) +
        group('translate(18 10)', marks) +
        group('translate(66 38) rotate(180)', marks) +
        stroke('#486069', 'M36 15L54 14M60 14H72M20 24L38 23.5H44L51 23L67 22M15 31L41 31H48', 2.9) +
        stroke('#b55341', 'M6 8L4 37', 1.7),
    ),
  )
  const hold =
    outline(
      f.cheek,
      'M256 186Q252 182 244 185C235 187 237 194 242 195Q234 200 242 204Q239 210 246 212Q246 220 254 220L260 216L266 205L265 199Q262 192 256 186Z',
      f.contour,
    ) +
    stroke(f.contour, 'M242 195L253 191M242 204L256 200M246 212L258 208', 1.6, 0.78) +
    stroke(f.nose, 'M242 188L251 185M244 198L251 195', 2.2)
  const hand =
    outline(
      f.cheek,
      'M-4-12Q8-15 16-22C27-26 30-20 25-14L21-10L35-7Q44-6 41-1C47 4 42 9 38 9Q42 16 33 17Q30 24 9 16L-4 10Z',
      f.contour,
    ) +
    path(f.contour, 'M5 6Q14 17 34 13Q31 22 21 19L4 13Z', 0.3) +
    stroke(f.contour, 'M21-10L16-7M41-1L26-2M38 9L24 6M33 17L21 13', 1.6, 0.83) +
    stroke(f.nose, 'M13-16L21-20M25-7L36-5', 2.4)
  const front =
    slip +
    hold +
    speakingArm(f, [152, 239, -19], hand, [
      'M92 201Q112 201 119 234L146 221L159 258Q117 287 96 274C74 263 48 213 81 202Z',
      'M73 236Q92 282 153 247L158 257Q82 310 73 236Z',
      'M74 219Q85 193 103 211Q109 218 114 236M124 238L143 229M126 272L149 259',
      'M119 234L108 247M121 238L118 250M84 230L94 238M131 229L135 236',
    ])
  return { rear, front }
}

function conversation(f, mine, pose) {
  const watching = { voice: 'still', tilt: 1 }
  switch (pose) {
    case 'ask':
      return mine ? { voice: pose, tilt: -3, front: opening(f) } : watching
    case 'quote':
      return mine ? { voice: pose, tilt: 13, ...quotation(f) } : { ...watching, tilt: 3 }
    case 'tell':
      return mine ? watching : { voice: pose, tilt: 1, ...telling(f) }
    case 'pass':
      return mine ? watching : { voice: pose, tilt: -5, front: declineTopic(f) }
    case 'quiet':
      return { voice: 'still', tilt: 0 }
  }
}

function figure(look, mine, pose, p, c, peerGift) {
  const side = peerGift ? (mine ? 'recipient' : 'maker') : mine ? 'myself' : 'other'
  const f = fabric(look, side, p, c)
  const part = conversation(f, mine, pose)
  const nod = !mine && pose === 'nod'
  const decline = mine && pose === 'decline'
  const wave = mine && pose === 'bye'
  const holder = mine ? pose === 'take' : pose === 'decline' || pose === 'offer'
  const gift = holder ? carry(f, p, pose === 'offer', mine) : null
  const down = pose === 'take' || part?.voice === 'quote' ? pose : null
  const tilt = nod ? 21 : decline ? 11 : pose === 'take' ? 10 : wave ? -4 : mine ? -1 : 1
  const head = `rotate(${part?.tilt ?? tilt} 116 165)`
  const front = part?.front ?? gift?.front ?? (decline ? thanks(f) : wave ? farewell(f) : lowered(f, false))
  const body =
    group(head, hairBack(f)) +
    (part?.rear ?? gift?.rear ?? lowered(f, true)) +
    coat(f) +
    group(head, portrait(f, nod, down, part?.voice)) +
    front
  return layer(side, mine ? group('translate(500 0) scale(-1 1)', body) : body)
}

const captions = {
  nod: '左边的另一个我向右边的我点头',
  offer: '左边的另一个我向我递出回礼',
  take: '右边的我双手接过回礼',
  decline: '右边的我抚胸道谢，回礼留在对方手里',
  bye: '右边的我向另一个我挥手道别',
  ask: '右边的我摊开手，提起那件作品',
  quote: '右边的我低头念出手里的摘句',
  tell: '左边的另一个我抬起手，讲起这件作品',
  pass: '左边的另一个我轻轻竖起手掌，婉拒这个话题',
  quiet: '两人垂下手相望，另一个我没有接话',
}
const hex = (v) => typeof v === 'string' && /^#[a-f\d]{6}$/i.test(v)
function hasLook(look) {
  return (
    look &&
    Number.isInteger(look.style) &&
    look.style >= 0 &&
    look.style < fringe.length &&
    hex(look.skin) &&
    hex(look.hair) &&
    hex(look.coat)
  )
}
const escape = (v) =>
  String(v).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
let serial = 0
export function meetArt(state, { id, label } = {}) {
  if (
    !Array.isArray(state?.people) ||
    state.people.length !== 2 ||
    !hasLook(state.people[0]?.look) ||
    !hasLook(state.people[1]?.look) ||
    typeof state.place !== 'string' ||
    !Object.hasOwn(locations, state.place) ||
    typeof state.island !== 'string' ||
    !state.island ||
    !Number.isInteger(state.minute) ||
    state.minute < 0 ||
    state.minute >= 1440 ||
    !Number.isInteger(state.seed) ||
    state.seed < 0 ||
    state.seed > 0xffffffff ||
    !weatherTypes.includes(state.weather)
  )
    return ''
  const pose = meetingOnScreen(state)
  if (!pose) return ''
  const [lead, peer] = state.people
  const [left, right] = lead.id === -1 ? [peer, lead] : [lead, peer]
  const key =
    id == null
      ? 'ma-auto-' + ++serial
      : 'ma-id-' + Array.from(String(id), (v) => v.codePointAt(0).toString(36)).join('-')
  const p = paints(key)
  const c = light(state, p)
  const background = setting(state, c, p)
  const figures =
    figure(left.look, false, pose, p, c, state.peerGift) +
    figure(right.look, true, pose, p, c, state.peerGift)
  const gesture = state.peerGift
    ? pose === 'take'
      ? '右边的人双手接过了作品'
      : '右边的人把手放在胸口，作品仍在左边的人手里'
    : captions[pose]
  const title = label ?? [state.place, state.weather, gesture].join('，')
  return `<svg class="meet-art" data-pose="${pose}" width="500" height="316" viewBox="0 0 500 316" xmlns="http://www.w3.org/2000/svg"
    focusable="false" ${title ? `role="img" aria-label="${escape(title)}"` : 'aria-hidden="true"'} stroke-linecap="round" stroke-linejoin="round">
    <defs>${p.defs.join('')}</defs>
    ${layer('place', background)}
    ${figures}
    ${rect('#221d4a', 0, 0, 500, 316, num(0.115 * c.night))}
    ${rect('#ff974f', 0, 0, 500, 316, num(0.075 * c.dusk))}
    ${rect(p.edge, 0, 0, 500, 316, 0.91)}
    ${rect(p.grain, 0, 0, 500, 316, 0.165)}
  </svg>`
}

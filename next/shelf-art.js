import { validBenchShot } from './shelf-frame.js'

// A close-up of a work surface at the instant of a decision. Only the
// exposed edge is legible. No titles on index cards, private writing, or
// other belongings enter a shot.
const repeats = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('')
const ink = '#482933',
  dark = '#672e26',
  cream = '#fff4cc',
  paper = '#fffbe6',
  brass = '#e69734',
  foam = '#a9efcf'
const n = (v) => +v.toFixed(2)
const body = (d, c, o = 1) => `<path d="${d}" fill="${c}" opacity="${o}"/>`
const shape = (d, c, edge = ink, w = 2.7) =>
  `<path d="${d}" fill="${c}" stroke="${edge}" stroke-width="${w}"/>`
const line = (d, c, w = 2, o = 1) =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" opacity="${o}"/>`
const oval = (x, y, rx, ry, c, o = 1) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" opacity="${o}"/>`
const dot = (x, y, r, c) => oval(x, y, r, r, c)
const rect = (x, y, w, h, c, o = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" opacity="${o}"/>`
const group = (t, s) => `<g transform="${t}">${s}</g>`
const layer = (name, s) => `<g class="shelf-${name}">${s}</g>`
const at = (x, y, s) => group(`translate(${x} ${y})`, s)
const mix = (a, b, t) =>
  '#' +
  [1, 3, 5]
    .map((i) => {
      const from = parseInt(a.slice(i, i + 2), 16),
        to = parseInt(b.slice(i, i + 2), 16)
      return Math.round(from + (to - from) * t)
        .toString(16)
        .padStart(2, '0')
    })
    .join('')

// Two thin layers of fibres. Only a small tile is repeated; no blurs
// or full-frame pixel filters are needed for a paperback-size panel.
function fibres(id) {
  let seed = 4123
  const random = (width) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * width)
  }
  const flecks = (c) =>
    line(
      repeats(137, () => `M${random(43)} ${random(51)}h${random(3) + 0.25}`),
      c,
      1.22,
      0.43,
    )
  return `<pattern id="${id}-print" width="43" height="51" patternUnits="userSpaceOnUse">${flecks('#fffdf5')}${flecks(ink)}</pattern>`
}
function materials(id, skin, coat, gloves) {
  const paints = new Map()
  const print = `url(#${id}-print)`
  function tint(name, colors, axis = 'v') {
    const tag = axis === 'r' ? 'radialGradient' : 'linearGradient'
    const dir = { v: 'x2="0" y2="1"', h: 'x2="1" y2="0"', d: 'x2="1" y2="1"', r: '' }[axis]
    const stops = colors.map((color, i) => {
      const [c, o = 1] = color.split('/')
      return `<stop offset="${n(i / (colors.length - 1))}" stop-color="${c}" stop-opacity="${o}"/>`
    })
    const fill = `url(#${id}-${name})`
    paints.set(fill, `<${tag} id="${id}-${name}" ${dir}>${stops.join('')}</${tag}>`)
    return fill
  }
  return {
    defs(scene) {
      let payload = scene.includes(print) ? fibres(id) : ''
      for (const [name, definition] of paints) if (scene.includes(name)) payload += definition
      return payload
    },
    tint,
    gloves,
    print,
    shadow: tint('shade', ['#301729/.75', '#4f1d2e/.46', '#6e2937/0'], 'r'),
    light: tint('light', ['#fff8b4/.54', '#ffea9c/.25', '#ffe485/0'], 'r'),
    edge: tint('edge', ['#37263d/0', '#5a2030/0', '#361e34/.18'], 'r'),
    wood: tint('wood', ['#ac491e', '#efa046', '#ffc661', '#ef9138', '#bc501f']),
    face: tint('pine', ['#df742c', '#ffc76a', '#ffe299', '#ffc261', '#e27432'], 'h'),
    inside: tint('belly', ['#763028', '#b54a23', '#ec8836', '#cd6125']),
    teal: tint('teal', ['#123d4d', '#1a827c', '#22a59b', '#14606a'], 'h'),
    metal: tint('gold', ['#ba641e', '#ffbe50', '#fff9ba', '#fdae39', '#ce6e27'], 'd'),
    brass: tint('brass', ['#7b4224', '#ffb337', '#ffdf7a', '#b9581d']),
    steel: tint('steel', ['#485270', '#b3d5de', '#ffffe5', '#6090a3'], 'h'),
    fine: tint('fine', ['#fff7cf', '#fffce7', '#f7d994'], 'd'),
    hand: tint('hand', [mix(skin, cream, 0.3), skin, mix(skin, '#752636', 0.38)], 'd'),
    ridge: mix(skin, '#42132c', 0.7),
    shadowSkin: mix(skin, '#671327', 0.42),
    nail: mix(skin, '#ffd5be', 0.41),
    edgeSkin: mix(skin, cream, 0.56),
    sleeve: tint('sleeve', [mix(coat, cream, 0.26), coat, mix(coat, '#203044', 0.35)], 'd'),
    cuff: mix(coat, ink, 0.62),
    stitch: mix(coat, cream, 0.53),
  }
}

// Leave the surrounding room out of frame. The drawer lip, work mat
// and display cloth distinguish the setting without naming an island.
function table(p, home, show) {
  const surface = p.tint(
    'surface',
    home
      ? ['#964228', '#e79749', '#f9bc73', '#e4974c', '#b96939']
      : ['#b7704a', '#f5b666', '#d8894d', '#ae5c36'],
  )
  const seams = repeats(6, (i) =>
    at(
      0,
      -6 + i * 51,
      line('M-5 0L534-2', '#783f32', 2.2, 0.66) +
        line('M-5 2.2L534 0', cream, 1.8, 0.53) +
        line(
          i % 2
            ? 'M4 18q27-9 78-8t132 1M139 40q88 4 143-1t147-7M465 13l60 1M-6 31c40-16 97-18 138-9'
            : 'M0 16q139-4 249-1t193-3l85-2M-6 39q109-9 207-5M340 39q111-16 195-1',
          '#8b3622',
          1.6,
          0.31,
        ) +
        line(
          i % 2
            ? 'M40 20q39-6 92 2M277 13l91-3M412 28l95-3'
            : 'M9 34q53-6 116-3M130 27l49-2m18-1 27-1M349 32q99-10 155-1',
          cream,
          2,
          0.48,
        ),
    ),
  )
  let ground =
    rect(0, 0, 520, 260, surface) +
    seams +
    line(
      'M11 123c33-12 26 17 82 7M21 123q9 0 15 3t19 5M388 56q24 8 30 1t56-1M421 65q9-3 33-3M388 239q27 0 53 4M13 241l45 2',
      dark,
      1.73,
      0.38,
    ) +
    line('M8 126q26-3 39 8M441 60l10-1M487 230q8 1 15-3M7 208l27-1', cream, 2, 0.58)
  if (home) {
    const lip = p.tint('lip', ['#5c2426', '#894528', '#692a29'])
    ground +=
      rect(0, 0, 520, 30, lip) +
      line('M0 32L520 32', dark, 7, 0.4) +
      line('M0 28H520M0 6H520', ink, 3) +
      line('M0 27H520M24 13l44 2m48 1h43M330 20l134-3', brass, 2, 0.7) +
      [56, 466]
        .map((x) =>
          at(
            x,
            12,
            oval(1, 5, 20, 9, ink, 0.5) +
              oval(0, 0, 18, 9, p.brass) +
              shape('M-12 0v6q12 9 24 0V0Z', p.metal, dark, 1.9) +
              oval(0, -1, 12, 5, p.metal) +
              line('M-10-2q6-5 13-3', cream, 2),
          ),
        )
        .join('')
  } else {
    const cloth = p.tint(
      'cloth',
      show ? ['#315a66', '#163e4d', '#223b4d'] : ['#3a7165', '#257777', '#184d55'],
    )
    const runner = show ? 'M52-3L462-3L492 264H19Z' : 'M98-3H484L553 264H22Z'
    ground += shape(runner, cloth, '#163d41', 3)
    if (show) {
      ground +=
        line('M63-1L29 264M452-1L482 264M69-1L35 264M446-1L476 264', '#ffcc6c', 2.5, 0.8) +
        line('M41 231H471M41 237H471', '#efbe63', 1.8, 0.67) +
        line(
          repeats(43, (i) => `M${48 + i * 9.9} 234h2`),
          '#e3a351',
          1.6,
          0.68,
        )
    } else {
      ground +=
        line('M110-1L31 263M474-2L542 261', foam, 2, 0.52) +
        line(
          repeats(17, (i) => `M${103 + 23 * i} 0l${n(-75 + 8.7 * i)} 260`) +
            repeats(13, (i) => `M${n(100 - 6.05 * i)} ${10 + 20 * i}h${n(383 + 11 * i)}`),
          cream,
          1.2,
          0.14,
        )
    }
  }
  return layer('table', ground + oval(192, 110, 286, 182, p.light))
}

// The short strokes occupy the same part of the near face across all
// four wooden pieces and the cards. A pale edge separates graphite from grain.
function marks(count, wood, compact = false) {
  const seam = wood
    ? layer(
        'joint',
        line('M198 146Q235 147 297 143T357 138', '#7a3d26', 2.4, 0.88) +
          line('M199 148Q232 149 293 145T353 140', paper, 1.65, 0.86),
      )
    : ''
  if (!count) return seam
  // Graphite crosses the joint. At card edges individual sheets catch
  // the same line of pencil. Contrast is carried by width as well as hue.
  const pencil = wood
    ? line('M-1 131L1 154', paper, 8.4, 0.67) +
      line('M-1 131L1 154', '#392535', 5.4) +
      line('M.1 135L1.3 144M2.3 148v4', '#606571', 1.4)
    : body('M-4 130L4 131L4 154L-3 153Z', paper, 0.81) +
      line('M-.5 130L1 154', '#223456', 5.8) +
      line('M2 134L2 149', '#42526b', 1.72) +
      line('M-2 146L2 146M-2 135L1 135', cream, 1.18, 0.52)
  // At 42 px two fine pencil strokes run into one antialiased pixel.
  // Keep their centre and count, widen both the strokes and their gap.
  const spacing = compact ? 24 : 14
  const small = line('M-1 130L1 154', paper, 17) + line('M-1 130L1 154', '#302036', 11)
  return (
    seam +
    layer(
      'marks',
      repeats(count, (i) =>
        at(282 + (i - (count - 1) / 2) * spacing, 0, layer('stroke', compact ? small : pencil)),
      ),
    )
  )
}
function pin(p, x, y, r = 4) {
  return at(
    x,
    y,
    dot(1, 1, r + 0.9, dark) +
      dot(0, 0, r, p.metal) +
      line(`M${n(-r * 0.55)} 0l${n(r * 0.55)} ${n(-r * 0.55)}`, cream, 1.4),
  )
}
function grain() {
  return (
    line(
      'M153 132q30-5 66-1t42 1M163 153Q194 151 212 154T262 155M202 140q23-4 62-4M311 134l56-6M296 151q24 2 53-7M178 162q28-10 46-3M187 123q24 2 41 0',
      dark,
      1.55,
      0.42,
    ) +
    line('M165 140l40-3M222 128l32 1M306 148l25-3M232 159h30m12 0h6', paper, 2.35, 0.72) +
    line('M339 145l22-4M140 145l30 1', dark, 1.3, 0.49) +
    line('M139 136q17-5 26-4M328 130l12-2m7-1 21-5M160 150L152 149', cream, 1.3, 0.84)
  )
}
function seat(p, x, y, w) {
  return at(
    x,
    y,
    shape(`M${-w} 1H0L59 42H${59 - w}L${-w} 3Z`, p.face, dark, 2.2) +
      shape(`M${-w} 0H0L59 37H${59 - w}Z`, p.wood, dark, 2) +
      line(`M${3 - w} 1l56 34h${w - 4}`, cream, 2) +
      line('M-11 3l23 15m7 5 13 7', dark, 1.4, 0.57),
  )
}
function sail(p) {
  const mast =
    shape('M239 118L236 13Q241 8 245 13L249 118Z', p.wood, ink, 2.5) +
    line('M240 15l2 28M242 61l1 41', cream, 2.2)
  const canvas = p.tint('canvas', ['#dfb66b', '#fff4cf', '#fffbdf', '#f1bf7a'], 'h')
  return layer(
    'sail',
    line('M105 98L239 18L366 95', '#6e3826', 2.7) +
      mast +
      shape('M240 13C220 6 214 22 190 12L203 24L197 30Q210 34 222 26T241 25Z', '#db572c', dark, 1.8) +
      line('M237 15Q230 12 219 17T200 18', '#ffae50', 2) +
      shape('M235 24C187 41 148 73 139 96Q183 81 239 91Z', canvas, ink, 2.6) +
      body('M142 94Q159 61 193 47Q165 68 160 90Z', '#e05b33') +
      line('M155 85C172 80 208 78 234 83', '#c88242', 2, 0.6) +
      line('M211 42Q177 63 174 78M228 50L230 80', cream, 3.5) +
      shape('M248 25Q326 79 358 87Q317 82 251 99Q266 62 248 25Z', canvas, ink, 2.6) +
      body('M250 28Q307 66 331 75L309 76Q285 56 256 45Z', '#dd5029') +
      body('M257 55Q303 79 351 86Q285 87 252 98Q277 91 302 82Z', '#da7a38', 0.35) +
      line('M265 56Q298 76 318 81M263 66Q272 71 289 77', '#af6235', 1.6, 0.56) +
      line('M231 94L135 99M253 103L356 90', ink, 4.6) +
      line('M231 93L135 98M253 102L356 89', '#dd8335', 2.4) +
      line('M240 29l5-2M241 90l6-2M241 95l6-1', cream, 2.5),
  )
}
function boat(p, index) {
  const flat = index === 1
  const rim = flat ? '#c7462e' : p.teal
  const outer = flat
    ? 'M91 85Q181 68 347 81L425 97L349 142L109 143Z'
    : 'M78 81Q238 49 416 81C397 110 274 143 191 135Q115 128 78 81Z'
  const inner = flat
    ? 'M107 88Q192 74 346 88L403 98L323 126L121 130Z'
    : 'M99 85Q241 60 396 86Q326 129 206 126Q133 121 99 85Z'
  const back =
    shape(outer, p.face, ink, 3) +
    shape(inner, p.inside, dark, 2.2) +
    line('M118 94Q251 74 364 93M150 101Q234 91 348 99', dark, 2, 0.73) +
    line(flat ? 'M103 86Q217 71 346 84L398 94' : 'M109 85Q227 65 374 83', cream, 2.5, 0.9) +
    seat(p, 163, 80, 23) +
    seat(p, 298, 80, 23)
  const front = flat
    ? 'M91 88Q234 122 425 97L399 161L134 175L102 157Z'
    : 'M78 81Q236 143 416 81Q387 150 358 169C302 182 203 183 151 175Q107 147 78 81Z'
  const edge = flat
    ? 'M91 88Q234 122 425 97L421 111Q248 140 93 103Z'
    : 'M78 81Q236 143 416 81L409 97Q251 164 85 96Z'
  const foot = flat
    ? 'M121 164L403 151L399 161L134 175Z'
    : 'M131 159Q221 183 373 158L358 169Q286 188 151 175Z'
  const stripe = flat ? 'M93 94Q106 141 138 174L106 157Z' : 'M88 98Q124 147 173 169L143 165Q112 138 88 98Z'
  const hull =
    shape(front, p.face, ink, 3) +
    grain() +
    body(stripe, '#a1371c', 0.37) +
    shape(foot, '#ad4822', dark, 2.3) +
    line(flat ? 'M141 166L391 155' : 'M152 165Q246 179 358 163', '#fed66e', 2.7) +
    shape(edge, rim, ink, 2.6) +
    line(flat ? 'M97 92Q248 126 420 101' : 'M85 87Q239 146 409 87', flat ? '#ffd86c' : foam, 2.6, 0.92) +
    line(
      flat ? 'M107 109L116 153L135 166M406 115L395 146' : 'M100 104Q129 149 145 154M399 106L372 148',
      dark,
      3,
      0.62,
    ) +
    line(
      flat ? 'M110 109L118 152M409 118L400 142' : 'M107 110Q115 125 125 132M394 106L370 145',
      cream,
      2,
      0.86,
    ) +
    line(
      flat ? 'M307 114l38-2M116 99l12 3M148 106l18 2' : 'M301 117l29-5m14-3 16-4M116 98l40 11',
      cream,
      1.7,
      0.74,
    ) +
    pin(p, 142, 128) +
    pin(p, 383, 122) +
    pin(p, 242, flat ? 116 : 120)
  return layer(['skiff', 'punt', 'cutter'][index], back + (index === 2 ? sail(p) : '') + hull)
}

function tools(p) {
  const bodyOfBox =
    shape('M109 78L335 65L397 93V158L183 185L109 146Z', p.inside, ink, 3) +
    shape('M181 107L396 92V159L183 185Z', p.face, ink, 3) +
    line(
      'M119 102l46 24M124 117l17 9M128 145l46 25M199 146l44-4t23 3M191 154q44-11 63-4M301 139l70-8M318 148l36-4',
      '#8f401f',
      2,
      0.52,
    ) +
    line('M206 135l41-3m-45 31 38-4M317 144l22-2M117 127l34 21', cream, 2.6, 0.72) +
    shape('M183 170L396 146V159L183 185Z', p.teal, ink, 2.3) +
    shape('M109 134L183 170V185L109 146Z', '#175058', ink, 2.3) +
    shape('M108 100L120 106V153L109 147Z', p.brass, dark, 2) +
    shape('M177 125L196 124V183L183 185L173 179Z', p.metal, dark, 2) +
    shape('M380 112L396 111V159L381 161Z', p.metal, dark, 2) +
    line('M184 127V181M383 119V155', cream, 2.6) +
    pin(p, 188, 135, 3) +
    pin(p, 188, 167, 3) +
    pin(p, 389, 127, 3) +
    pin(p, 389, 154, 3)
  const lid =
    shape('M104 78L337 63L401 91L401 110L180 128L104 100Z', p.inside, ink, 3) +
    shape('M104 78L336 63L401 91L178 108Z', p.face, ink, 2.5) +
    shape('M177 108L401 91L401 111L177 128Z', p.teal, ink, 2.8) +
    line('M108 82L174 110M183 111L398 94', cream, 2.2, 0.85) +
    line('M138 82L198 78M292 74L332 71M180 103L361 89', dark, 2, 0.53)
  const handle =
    shape(
      'M201 87L187 81L184 57Q184 43 199 40L276 32Q282 32 289 36L301 42L300 72L281 78V54L207 62V86Z',
      '#653225',
      ink,
      3,
    ) +
    shape(
      'M197 86L196 62Q196 48 208 46L293 38Q301 38 301 50L301 77L288 78V56Q288 52 283 52L213 59Q209 60 209 64L209 85Z',
      p.teal,
      ink,
      2.6,
    ) +
    line('M199 75V61Q199 50 211 49L293 41', foam, 2) +
    [198, 288]
      .map((x, i) =>
        at(
          x,
          84 - i * 7,
          shape('M-20-2L10-4 24 4-6 7Z', p.metal, dark, 2) + pin(p, -5, 3, 2) + pin(p, 15, 2, 2),
        ),
      )
      .join('')
  const latch = (x) =>
    at(
      x,
      x < 250 ? 118 : 109,
      shape('M-12-13L10-15L12 15L-12 18Z', p.metal, dark, 2.4) +
        shape('M-9-6L8-8L8 5L-9 7Z', '#693530', dark, 1.6) +
        shape('M-5-9L5-10L5-1L-5 1Z', p.metal, dark, 1.5) +
        line('M-7 11L7 9', cream, 2),
    )
  return layer('toolbox', bodyOfBox + lid + handle + latch(229) + latch(348))
}

function stack(p, index) {
  const tabs = ['#c64931', '#198175', '#e89d2d', '#335674']
  const cardEdge = p.tint('cards', ['#fff9df', '#fde2a4', '#ddae71', '#956342'])
  const thick =
    shape('M108 75L302 55L400 101L398 156L180 184L106 132Z', cardEdge, ink, 3) +
    shape('M107 79L181 117L180 184L106 132Z', '#c8915b', ink, 2.4) +
    repeats(11, (i) =>
      at(
        (i % 3) - 1,
        5 * i,
        line('M108 80L180 128L396 104', i % 3 === 0 ? '#964e37' : '#bd8051', i % 3 === 0 ? 2.6 : 1.4, 0.76) +
          line('M112 83L180 131L397 107', cream, 1.2, 0.85),
      ),
    )
  const top =
    shape(
      'M108 76L315 52Q321 51 327 55L398 96Q405 101 397 103L183 128Q177 129 171 124L106 82Q99 77 108 76Z',
      p.fine,
      ink,
      2.8,
    ) +
    line('M127 80L318 57L384 98L181 121Z', '#c98e52', 2) +
    line('M154 81l155-19M199 113l144-15', '#a66b43', 1.4, 0.57)
  const tabsBody = repeats(4, (i) =>
    at(
      104 + i * 51,
      68 - i * 6,
      shape('M-3 6L-14-2Q-18-6-11-8L19-12Q25-12 28-9L41 2Z', tabs[(i + index) % 4], ink, 2.4) +
        line('M-10-5L17-9', cream, 2, 0.85),
    ),
  )
  const band =
    shape('M127 74L151 71L227 120L203 124Z', tabs[index], ink, 2.1) +
    line('M135 76L206 122M152 77L223 120', cream, 1.6, 0.76)
  // The top card lies face down. The embossing belongs to the stock.
  const stamp = group(
    'translate(264 87) rotate(-7) skewX(43) scale(1 .65)',
    oval(0, 0, 38, 23, '#ca883d', 0.49) +
      oval(0, 0, 35, 21, cream) +
      oval(0, 0, 31, 18, tabs[index], 0.86) +
      line('M-18 1Q-13-8-6-2T7-2T19-1M-19 8Q-14 0-7 5T7 5T18 5', paper, 2.8),
  )
  return layer('cards', thick + tabsBody + top + band + stamp)
}
function sleeve(p) {
  return (
    shape('M-42 0Q-50 45-48 104H47Q47 43 39 0Z', p.sleeve, p.cuff, 3) +
    body('M12 19Q30 32 29 78L47 75L36 16Z', p.cuff, 0.42) +
    line('M-35 56Q-30 38-19 23M-25 50L-17 38M-4 28L23 64', p.stitch, 3, 0.59) +
    shape('M-46-7Q0-14 43-7L44 14Q0 8-46 16Z', p.sleeve, p.cuff, 2.6) +
    line('M-42-4Q0-11 39-4M-42 13Q0 6 40 11', p.stitch, 2) +
    line(
      repeats(10, (i) => `M${n(-37 + i * 8.15)} ${n(-6 + (i - 5) ** 2 * 0.13)}v13`),
      p.cuff,
      2.8,
      0.66,
    )
  )
}

// Left fingers curl behind the stern. Only the thumb lies on the outer
// edge. The same grip clears the marks on every object.
function grip(p) {
  return layer(
    'grip',
    oval(91, 207, 100, 55, p.shadow, 0.53) +
      shape(
        'M34 240L53 200Q58 189 58 165Q59 148 72 134Q77 128 92 118C102 112 112 115 119 122L139 155Q156 175 140 194Q128 208 111 220L87 260Z',
        p.hand,
        p.ridge,
        2.7,
      ) +
      body(
        'M66 191Q70 173 88 163L103 160L138 146Q153 180 123 193Q111 199 113 214Q93 217 73 233L69 227Q84 212 93 192Z',
        p.shadowSkin,
        0.78,
      ) +
      line('M61 170Q62 152 74 139M55 200L60 182M83 129l4-3', p.edgeSkin, 3.2) +
      line('M74 158q1-8 8-14M123 189l7-5', p.ridge, 1.9, 0.73) +
      group('translate(67 222) rotate(36)', sleeve(p)),
  )
}
function nail(p, shapeData) {
  if (p.gloves)
    return `<path d="${shapeData}" stroke="${p.edgeSkin}" stroke-width="1.4" stroke-dasharray="2 4"/>`
  return shape(shapeData, p.nail, p.ridge, 1.45)
}
function thumb(p) {
  return layer(
    'thumb',
    body('M71 186Q78 177 121 146Q152 133 160 153Q168 175 116 192Q98 211 82 205Q72 201 71 186Z', ink, 0.27) +
      shape(
        'M69 179C72 159 100 153 114 144C126 137 132 130 142 132C154 133 157 146 148 153Q146 157 132 165C119 173 116 184 106 191',
        p.hand,
        p.ridge,
        2.6,
      ) +
      body(
        'M77 177Q96 187 111 174C123 156 144 159 152 146Q151 155 131 166Q121 172 109 190Q102 204 80 194Q75 192 77 177Z',
        p.shadowSkin,
        0.48,
      ) +
      nail(p, 'M124 144Q135 134 140 136Q145 137 147 145Q148 150 135 156Q126 155 124 144Z') +
      line('M129 142Q136 137 141 138M78 164Q84 159 100 154', p.edgeSkin, 2.6) +
      line('M108 155Q116 155 119 164M110 158l3 2M70 174Q67 187 77 192M125 160l2 2', p.ridge, 1.65, 0.73),
  )
}
function finger(p, mark) {
  const point = shape(
    'M447 304L400 258C373 238 371 214 344 194Q335 188 305 167C288 152 299 134 316 142C331 148 350 160 361 165Q368 142 387 155C392 143 407 140 420 161Q427 151 440 163C460 181 458 201 473 223L511 258Z',
    p.hand,
    p.ridge,
    2.7,
  )
  return layer(
    'finger',
    at(
      mark === 2 ? -3 : mark === 1 ? -10 : -18,
      0,
      body('M411 269Q376 255 338 195L303 170Q292 154 306 150L347 177Q383 151 420 169L500 250Z', ink, 0.28) +
        point +
        body(
          'M306 165Q344 185 357 195Q377 198 387 218Q387 236 413 241L415 258Q389 248 378 230Q367 211 344 194Q324 180 306 165Z',
          p.shadowSkin,
          0.56,
        ) +
        nail(p, 'M304 148Q312 143 325 153Q323 161 317 163C307 161 298 151 304 148Z') +
        line(
          'M306 147q4-3 10 1M323 149Q344 158 354 165M366 159Q373 150 380 155M394 150Q401 144 409 152M425 160q7-4 12 3',
          p.edgeSkin,
          2.6,
        ) +
        line(
          'M362 165q-1 10 7 17M387 155q-3 6 4 18M420 161q-3 6-1 16M341 165q-5 1-7 8M345 167l-3 3M371 199q-7-7-14-6M393 191l7 1M429 201l4 3',
          p.ridge,
          1.8,
          0.87,
        ) +
        group('translate(445 243) rotate(-37)', sleeve(p)),
    ),
  )
}

// Pencil on paper only. A note taken at home is a single small gesture.
// A working sketch shows a board direction or the sequence of tabs,
// never the contents of a card. The last point meets the pencil tip.
function sketch(f) {
  const lead = '#364654'
  if (f.beat === 'note') return layer('tick', line('M264 213Q273 224 284 213', lead, 3.4))
  if (f.kind === 'cards')
    return layer(
      'tab-plan',
      repeats(3, (i) =>
        at(
          232 + i * 16,
          164 - i * 2,
          shape(`M0 0h${2 + 5 * i}v-5h6v5h${12 - 5 * i}L20 23L1 24Z`, paper, lead, 2.6),
        ),
      ),
    )
  const panel =
    f.piece === 3 ? 'M234 162L290 156L293 184L238 190Z' : 'M233 160Q261 165 293 155L288 181Q274 188 244 186Z'
  return layer(
    'side-plan',
    line(panel, lead, 2.5) + line('M247 175L284 171L275 165M284 171L276 179', lead, 3.1),
  )
}
function slip(p, f) {
  const close = f.beat !== 'note'
  const paper = p.tint('memo', ['#f7f4d9', '#fffceb', '#c3d2ba'], 'd')
  const d = close ? 'M212 148L365 136L374 191L214 207Z' : 'M206 183L375 173L382 271L224 277Z'
  return layer(
    'slip',
    at(4, 5, body(d, ink, 0.36)) +
      shape(d, paper, '#654234', 2.4) +
      (close
        ? shape('M212 148L225 160L214 207Z', '#77aba2', '#427375', 1.8) +
          line('M225 201L338 190', '#508b88', 1.5)
        : shape('M206 183L228 200L224 277Z', '#88bdb1', '#497472', 2) +
          line('M222 188L352 181', '#75a79c', 2)) +
      sketch(f),
  )
}
function measure(p, turn) {
  const hand =
    shape(
      'M418 292Q383 229 370 225Q337 217 322 194Q289 175 300 154Q307 144 322 151L349 163Q345 150 358 140Q368 134 374 145Q386 142 391 149Q404 147 414 154L433 177L469 251Z',
      p.hand,
      p.ridge,
      2.7,
    ) +
    body('M303 172Q313 179 337 183Q345 200 370 202L383 229L352 217Z', p.shadowSkin, 0.59) +
    nail(p, 'M304 156Q312 150 324 159Q325 166 318 171Q304 168 304 156Z') +
    line('M306 154l8 1M325 155l25 12M357 145q10-9 15 0M380 146l7 4', p.edgeSkin, 2.6) +
    line(
      'M348 163Q359 167 368 184M374 145Q371 152 379 164M390 149Q390 154 397 163M327 177Q337 182 341 188',
      p.ridge,
      1.8,
    ) +
    group('translate(413 223) rotate(-39)', sleeve(p))
  return layer(turn ? 'flip' : 'compare', turn ? at(17, -51, hand) : hand)
}

function stylus(p) {
  return group(
    'rotate(-32)',
    shape('M0 0L23-6.5L37-6V6L23 6.5Z', '#ffdb93', ink, 1.7) +
      line('M4 0L29-5', cream, 1.5, 0.74) +
      shape('M0 0L9-2V2Z', '#273056', ink, 1.2) +
      shape('M25-7L161-7Q167 0 161 7H25L22 3L25-2L22-6Z', '#db642c', ink, 2.4) +
      line('M26-4H157', cream, 2.45) +
      line('M24 4H156', '#952b28', 2.6, 0.78) +
      shape('M143-7H152V7H143Z', p.steel, ink, 1.5) +
      shape('M152-7H163Q169 0 163 7H152Z', '#ee906d', ink, 1.8),
  )
}
function writing(p) {
  const palm =
    shape(
      'M143 136L97 61Q86 58 75 43Q60 43 53 35Q31 29 37 14Q26 8 34-6L46-16L72-31C90-36 106-17 119-2Q136 15 139 35L193 102Z',
      p.hand,
      p.ridge,
      2.8,
    ) +
    body('M77 41Q102 32 97-2L112 4L136 59L115 82L97 61Z', p.shadowSkin, 0.43) +
    line('M37 14q8 6 17 1M53 35q8 1 13-3M75 43q9 0 11-6', p.ridge, 2)
  const grasp =
    shape(
      'M39-30Q55-53 76-45Q98-39 118-4Q122 14 112 22Q102 33 92 29L61 19Q28 16 22-6Q18-20 39-30Z',
      p.hand,
      p.ridge,
      2.6,
    ) +
    body('M37-22Q45-14 58-12Q87-2 104 21Q99 36 76 22L48 14Q35 5 37-22Z', p.shadowSkin, 0.58) +
    shape('M38-21Q25-24 22-16Q15-5 29 6L50 19Q65 29 76 15Q81 8 64-5Z', p.hand, p.ridge, 2.3) +
    nail(p, 'M26-13Q29-21 39-17Q49-12 50-9Q48-2 42 0Q30-3 26-13Z') +
    line('M31-16L38-15M44-31Q50-41 66-42M75-41L84-36M108-13L116 2', p.edgeSkin, 2.6) +
    line('M55 8q6-2 8-9M58 11l4-3M85-7q10 6 14 15M75-24l8 6M112 28l6 4', p.ridge, 1.8, 0.84) +
    group('translate(125 57) rotate(-38)', sleeve(p))
  return layer(
    'scribe',
    body('M0 4L56-9Q105-25 146 47L180 94L126 108Q88 65 71 44T38 2Z', ink, 0.32) +
      at(13, 0, palm) +
      layer('pencil', stylus(p)) +
      at(13, 0, grasp),
  )
}
// A loose, unmarked stack is leafed through. Only the blank reverse of
// the top sheet turns up in the reader's hand.
function flip(p) {
  return layer(
    'lift',
    body('M122 81L316 61L397 99L192 134Z', ink, 0.28) +
      shape('M112 76Q202 68 310 46Q348 80 387 76Q358 110 305 108L169 116Q158 94 112 76Z', p.fine, ink, 2.4) +
      line('M137 79L299 52Q329 78 367 83Q341 101 305 99L176 110Q173 96 137 79Z', '#ce9855', 2) +
      line('M339 88L308 93M209 84L305 75', paper, 2),
  )
}
function activity(p, f) {
  switch (f.beat) {
    case 'show':
      return ''
    case 'look':
      return f.kind === 'cards' && !f.mark ? flip(p) + measure(p, true) : finger(p, f.mark)
    case 'note':
      return slip(p, f) + at(284, 213, writing(p))
    case 'paper':
      return slip(p, f) + at(284, 171, writing(p))
    case 'cut':
      return at(f.mark === 2 ? 290 : 283, 154, writing(p))
    case 'check':
      return f.touch === 1 ? slip(p, f) + measure(p, false) : finger(p, f.mark)
  }
}
const part = (obj, key) => {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return
  const entry = Object.getOwnPropertyDescriptor(obj, key)
  if (entry?.enumerable && Object.hasOwn(entry, 'value')) return entry.value
}
const color = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)
function objectName({ kind, piece }) {
  return kind === 'wood' ? ['浅滩小艇', '送信的平底船', '带帆的木舟', '会漂的工具箱'][piece] : '一叠索引卡'
}
function caption({ kind, piece, beat, mark, touch }) {
  const wood = kind === 'wood'
  const item = objectName({ kind, piece })
  const surface = wood ? '侧板接缝处' : '卡片边缘'
  const plan = wood ? '侧板的朝向' : '索引卡的次序'
  const marks = ['没有短线', '有一道短线', '有两道短线'][mark]
  const action = {
    look: !wood && !mark ? '翻看一叠卡片' : '用指尖比量',
    note: '手里的铅笔在另一张纸上做记号',
    paper: '把纸贴在边上，用铅笔在纸上画下' + plan,
    cut: '用铅笔画下记号',
    check: touch === 1 ? '拿着草稿对照' + plan : '用指尖沿着短线核对',
    show: '摆在展台上',
  }
  return item + (beat ? '，' + action[beat] + '。' : '，') + surface + marks + '。'
}

// A frame may be mounted more than once in the same document. Give each
// print its own local paint servers so one hand cannot tint another.
let serial = 0
function pigments(look) {
  const skin = part(look, 'skin'),
    coat = part(look, 'coat')
  const dressed = color(skin) && color(coat)
  return materials('sh-' + ++serial, dressed ? skin : '#beab81', dressed ? coat : '#3e7073', !dressed)
}
function original(p, { kind, piece, mark }, compact = false) {
  const wood = kind === 'wood'
  const body = wood ? (piece === 3 ? tools(p) : boat(p, piece)) : stack(p, piece)
  return layer('object', body + marks(mark, wood, compact))
}
function drawFrame(frame, look, close) {
  const kind = part(frame, 'kind'),
    piece = part(frame, 'piece'),
    beat = part(frame, 'beat'),
    mark = part(frame, 'mark'),
    touch = part(frame, 'touch')
  const shot = { kind, piece, beat, mark, touch }
  if (!validBenchShot(shot)) return ''
  const show = beat === 'show',
    home = beat === 'look' || beat === 'note'
  const p = pigments(show ? undefined : look)
  const content =
    oval(256, 177, 220, 47, p.shadow) +
    oval(254, 175, 151, 20, p.shadow) +
    (show ? '' : grip(p)) +
    original(p, shot) +
    (show ? '' : thumb(p)) +
    activity(p, shot)
  const shift = kind === 'cards' ? 13 : piece === 2 ? 30 : piece === 3 ? 17 : 5
  const scene =
    table(p, home, show) +
    (show ? at(8, shift, content) : content) +
    rect(0, 0, 520, 260, p.edge) +
    rect(0, 0, 520, 260, p.print, 0.17)
  // Moving in changes the framing alone. Keep the whole object, the
  // pencil tip even on a separate note, and both ends of any mark.
  const top = kind === 'wood' && piece === 2 && !show ? 0 : 18
  const [x, y, w, h] = close ? [68, top, 376, 224] : [0, 0, 520, 260]
  return `<svg class="shelf-art" data-beat="${beat}" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}" xmlns="http://www.w3.org/2000/svg"
  role="img" aria-label="${caption(shot)}" focusable="false" stroke-linecap="round" stroke-linejoin="round" fill="none">
  <defs>${p.defs(scene)}</defs>${scene}</svg>`
}

export function shelfArt(frame, look) {
  return drawFrame(frame, look, false)
}
export function shelfDetail(frame, look) {
  return drawFrame(frame, look, true)
}

// A bare object may appear in the pocket or on a shelf. No suggestion
// of exhibition, the artist's hands or a paper method accompanies it.
// A tiny mark has a heavier outline so even two lines survive reduction.
const framing = [
  [248, 122, 1.07],
  [258, 126, 1.08],
  [247, 96, 1.04],
  [252, 109, 1.16],
  [245, 112, 1.16],
]
export function shelfItem(frame, compact = false) {
  const kind = part(frame, 'kind'),
    piece = part(frame, 'piece'),
    mark = part(frame, 'mark')
  if (typeof compact !== 'boolean' || !validBenchShot({ kind, piece, mark, beat: 'show', touch: 0 }))
    return ''
  const p = pigments()
  const [x, y, scale] = framing[kind === 'wood' ? piece : 4]
  const object = group(
    `translate(192 98) scale(${scale}) translate(-${x} -${y})`,
    oval(x, 179, 156, 15, p.shadow, 0.68) + original(p, { kind, piece, mark }, compact),
  )
  const [w, h] = compact ? [96, 96] : [384, 200]
  const scene = compact ? group('translate(0 23) scale(.25)', object) : object
  return `<svg class="shelf-item${compact ? ' pocket-art' : ''}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg"
  role="img" aria-label="${caption({ kind, piece, mark })}" focusable="false" stroke-linecap="round" stroke-linejoin="round" fill="none">
  <defs>${p.defs(scene)}</defs>${scene}</svg>`
}

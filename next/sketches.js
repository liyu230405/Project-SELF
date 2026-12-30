import { validateInk } from './ink.js'

export const SKETCHES = Object.freeze(['小船', '屋顶', '树', '窗', '浪花', '星空'])
export const DEMO_INK = [{
  color: 3,
  points: [[91, 162], [120, 159], [153, 145], [207, 105], [231, 91], [246, 87], [269, 101], [324, 139], [358, 151], [386, 154]],
}]

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
const byX = ([x], [u]) => x - u

// A small occupancy map lets a loose loop or a page of doodles keep its
// own space. The bit for each original stroke can be ignored independently.
function traces(base) {
  const cells = new Map()
  return {
    cells,
    ends: base.map(({ points }, i) => {
      let length = 0
      points.forEach(([x, y], j) => {
        const [u, v] = points[j - 1] ?? points[j]
        const d = Math.hypot(x - u, y - v)
        length += d
        const steps = Math.max(1, Math.ceil(d / 8))
        for (let n = 1; n <= steps; n++) {
          const a = Math.round((u + (x - u) * n / steps) / 12) * 12
          const b = Math.round((v + (y - v) * n / steps) / 12) * 12
          const key = b * 500 + a
          cells.set(key, (cells.get(key) || 0) | (1 << i))
        }
      })
      const [a, b] = [points[0], points.at(-1)].sort(byX)
      return { a, b, simple: length < (b[0] - a[0]) * 1.75 }
    }),
  }
}

// Draw in a 300-wide local frame. Its zero line joins the two ends of
// an existing gesture. Leave enough paper above and below to finish the image.
function paper(base, variation) {
  const { ends, cells } = traces(base)
  let best = null
  function fit([x, y], [u, v], kind, i) {
    const span = u - x
    if (span < 125 || Math.abs(v - y) > Math.min(65, span * .3)) return
    const top = Math.min(span / 300, (Math.min(y, v) - 10) / 128)
    const bottom = Math.min(span / 300, (290 - Math.max(y, v)) / 128)
    if (Math.min(top, bottom) < .4) return
    const ignore = kind === 'both' ? 1 << i : 0
    let overlap = 0
    for (const [key, mask] of cells) {
      if (!(mask & ~ignore)) continue
      const a = key % 500, b = Math.floor(key / 500)
      if (x - 8 < a && a < u + 8 && y - 125 * top < b && b < v + 120 * bottom) overlap++
    }
    const joined = kind === 'both' ? 230 : kind === 'one' ? 125 : 0
    const skew = Math.abs(top - bottom) * 92 + Math.abs(v - y)
    const crowding = overlap * 19 + (kind === 'new' && overlap > 0 ? 85 : 0)
    const score = Math.min(320, span) - skew + 60 * Math.min(top, bottom) + joined - crowding
    if (!best || best.score < score) best = { x, y, span, slope: v - y, top, bottom, score, kind, i }
  }
  ends.forEach(({ a, b, simple }, i) => {
    if (simple) fit(a, b, 'both', i)
  })
  if (!best || best.score < 335) {
    for (const { a, b } of ends) {
      for (const p of [a, b]) {
        const [x, y] = p
        for (const size of [300, 215, 155]) {
          fit(p, [Math.min(464, x + size), y], 'one')
          fit([Math.max(16, x - size), y], p, 'one')
        }
      }
    }
  }
  if (!best || best.score < 295) {
    const x = Math.round(86 + variation * 8)
    fit([x, 151], [x + 308, 146], 'new')
    if (cells.size) {
      for (const size of [290, 226, 184, 141]) {
        const margin = Math.ceil(10 + size * .43)
        for (const y of [margin, 150, 300 - margin]) {
          for (const left of [14, 240 - size / 2, 466 - size]) fit([left, y], [left + size, y], 'new')
        }
      }
    }
  }
  const { x, y, span, slope, top, bottom, kind, i } = best
  function toPaper([a, b]) {
    return [
      clamp(Math.round(x + span * a / 300), 0, 480),
      clamp(Math.round(y + slope * a / 300 + b * (b < 0 ? top : bottom)), 0, 300),
    ]
  }
  // Estimate the signed bend near the middle. A low bow can be a hull,
  // while the same gesture turned over can become an eave.
  function heightAt(u) {
    if (kind !== 'both') return 0
    const points = base[i].points
    const mid = x + span * u / 300
    for (let k = 1; k < points.length; k++) {
      const [a, b] = points[k - 1], [c, d] = points[k]
      if (a === c || (a - mid) * (c - mid) > 0) continue
      const rise = b + (d - b) * (mid - a) / (c - a) - y - slope * u / 300
      return clamp(rise / (rise < 0 ? top : bottom), -96, 96)
    }
    return 0
  }
  return { toPaper, joined: kind === 'both', bend: heightAt(150), heightAt }
}

// Only geometry and the caller's three art choices enter the drawing. The
// result contains new strokes exclusively, ready to append to an independent card.
export function extendInk(base, options = {}) {
  const { theme, color, variant } = options || {}
  const main = Number.isInteger(color) && color >= 0 && color <= 5 ? color : 0
  const trim = [1, 0, 3, 1, 0, 1][main]
  const glow = main === 2 ? 1 : 2
  const sea = main === 3 ? 0 : 3
  const t = Number.isFinite(variant) ? clamp(variant, 0, 1) * 2 - 1 : 0
  const { toPaper, joined, bend, heightAt } = paper(validateInk(base) ? base : [], t)
  const result = []
  // If a low curve would run through the front door, place the building
  // above the original stroke and let it trace the bank beneath the house.
  const bank = joined && bend > 17 && (theme === '屋顶' || theme === '窗')
  function line(color, ...points) {
    if (bank) points = points.map(([x, y]) => [150 + (x - 150) * .75, (y - 100) * .58])
    result.push({ color, points: points.map(toPaper) })
  }
  function ground(color, ...points) {
    if (bank) result.push({ color, points: [[0, 0], [156, 2], [300, 0]].map(toPaper) })
    else line(color, ...points)
  }
  // Repeat the corners that should stay sharp under the paper's pencil smoothing.
  function edges(color, ...points) {
    line(color, ...points.flatMap((p, i) => i > 0 && i < points.length - 1 ? [p, p] : [p]))
  }
  function star(c, x, y, r) {
    edges(c, [x, y-r], [x+r*.28, y-r*.24], [x+r*.85, y], [x+r*.26, y+r*.23],
      [x, y+r], [x-r*.24, y+r*.22], [x-r*.85, y], [x-r*.25, y-r*.22], [x, y-r])
  }
  function moon(x, y, r) {
    line(glow, [x, y-r], [x-r, y-r*.8], [x-r*1.2, y+r*.3], [x-r*.4, y+r],
      [x+r*.3, y+r*.96], [x+r*.95, y+r*.45], [x+r*.95, y+r*.45],
      [x+r*.1, y+r*.55], [x-r*.3, y-r*.05], [x, y-r])
  }
  const l = [0, 0], r = [300, 0]
  switch (theme) {
    case '屋顶': {
      const gable = 152 + 28 * t
      if (!joined || bend > -20) {
        line(main, l, [42, -9], [gable-10, -75], [gable, -80], [gable+11, -75], [260, -7], r)
      }
      line(main, l, [62, 5], [198, 4], r)
      edges(main, [37, 4], [40, 99], [261, 96], [265, 2])
      line(sea, [78, 98], [79, 39], [79, 35], [132, 33], [132, 35], [133, 96])
      line(glow, [117, 68])
      edges(trim, [176, 33], [225, 32], [225, 69], [175, 70], [176, 33])
      line(trim, [200, 32], [201, 68])
      const x = 221 + 14 * t
      const roof = u => joined && bend < -20 ? heightAt(u) : -78 + (u-gable)*69/(260-gable)
      edges(main, [x, roof(x)+2], [x, -69], [x+22, -70], [x+21, roof(x+21)+2])
      line(sea, [x+8, -82], [x-2, -91], [x+26, -105], [x+12, -118])
      ground(0, [6, 105], [88, 98], [182, 102], [291, 98])
      break
    }
    case '树': {
      // Plant on the existing line. Move down a hillside if there is too
      // little sky over its summit, and scale the branches to fit the slope.
      const hill = joined && bend < -17
      const fork = hill ? 231 + 13 * t : 156 + 24 * t
      const foot = joined ? heightAt(fork) : 42
      const size = Math.min(1.13, (foot + 124) / 151, (300 - fork) / 88)
      function tree(c, ...points) {
        line(c, ...points.map(([x, y]) => [fork + x * size, foot + y * size]))
      }
      if (!joined) line(main, l, [63, 15], [133, 47], [174, 44], [245, 21], r)
      tree(main, [-10, -57], [-52, -45], [-58, -65], [-90, -75], [-83, -101],
        [-64, -111], [-72, -127], [-34, -126], [-8, -156], [21, -148], [30, -129],
        [55, -134], [61, -105], [83, -102], [84, -79], [65, -71], [66, -52], [34, -60],
        [24, -49], [-10, -57])
      tree(5, [-6, -80], [-8, -25], [-11, -6], [-19, 0], [0, 0], [22, 3], [12, -5], [6, -33], [8, -84])
      tree(5, [-36, -97], [-22, -78], [-6, -75])
      tree(5, [6, -66], [22, -73], [40, -99])
      tree(trim, [49, -84])
      tree(glow, [-30, -113])
      line(main, [16, 51], [66, 43], [134, 78], [193, 73], [272, 48])
      line(sea, [72, 95], [150, 106], [228, 96])
      line(glow, [27, -90], [10, -100], [19, -118], [39, -115], [44, -96], [27, -90])
      break
    }
    case '窗': {
      if (!joined || bend > -20) line(main, l, [16, -69], [139, -110], [283, -81], r)
      edges(main, l, [3, 101], [296, 100], r)
      line(main, l, [151, 3], r)
      line(main, [150, joined && bend < -20 ? bend : -94], [150, 38], [149, 99])
      line(trim, [3, 10], [54, 12], [69, 49], [10, 61], [32, 72], [37, 99])
      line(trim, [294, 7], [258, 5], [224, 41], [282, 57], [256, 68], [247, 98])
      ground(main, [1, 111], [77, 113], [203, 108], [299, 111])
      const pot = 84 + 12*t
      edges(1, [pot, 76], [pot+36, 75], [pot+31, 98], [pot+6, 98], [pot, 76])
      line(0, [pot+18, 76], [pot+10, 58], [pot-2, 50], [pot+15, 51], [pot+18, 76], [pot+24, 41], [pot+44, 38], [pot+36, 57], [pot+17, 66])
      moon(198+10*t, 37, 17)
      break
    }
    case '浪花': {
      const wave = 182 + 16 * t
      if (joined && bend < -20) {
        // Curl under the original crest.
        line(main, r, [251, 29], [wave+11, 5], [wave-10, -36], [wave-33, -39],
          [wave-47, -20], [wave-32, -9], [wave-25, -21])
        line(sea, l, [45, 22], [93, -4], [121, -25])
      } else {
        // For a trough or a blank page, sweep up into the breaking wave.
        line(main, l, [64, -8], [110, -48], [132, -88], [wave+13, -92], [wave+49, -55],
          [wave+45, -53], [wave+13, -65], [wave-2, -35], [wave+25, -10], [256, 1], r)
        line(sea, [78, -4], [121, -18], [wave-34, -64], [wave-2, -61])
      }
      line(main, [22, 65], [57, 57], [104, 71], [151, 101], [221, 68], [263, 73], [289, 62])
      line(sea, [87, 105], [136, 119], [176, 119], [214, 105])
      line(main, [wave+42, -92], [wave+52, -105], [wave+67, -109])
      line(sea, [wave+78, -84], [wave+91, -90])
      line(glow, [wave+14, -114])
      line(main, [wave+80, -62])
      line(trim, [24, -57], [47, -56], [58, -39], [59, -41], [68, -62], [92, -65])
      line(trim, [8, -93], [23, -93], [36, -81], [35, -83], [47, -98], [64, -98])
      break
    }
    case '星空': {
      if (!joined) line(main, l, [65, 8], [91, 37], [177, 16], [229, -28], r)
      const x = 67 + 12 * t
      moon(x, -87, 34)
      star(trim, 11.9, 0, 14)
      star(glow, 286.4, 0, 16)
      star(main, 178 + t*25, -95, 16)
      star(glow, 253 + t*15, -63, 11)
      line(glow, [221, -106])
      line(main, [16, -37])
      line(main, [0, 91], [41, 83], [86, 62], [137, 86], [173, 93], [240, 49], [269, 71], [300, 73])
      line(sea, [78, 108], [172, 108], [221, 94], [277, 103])
      break
    }
    default: {
      const mast = 133 + 19*t, top = -112 + 7*t
      if (!joined || bend < 22) line(main, l, [30, 35], [82, 64], [163, 75], [227, 65], [276, 39], r)
      line(main, l, [61, 5], [203, 5], r)
      line(main, [mast+2, 1], [mast, -63], [mast-2, top-7])
      if (joined && bend < -20) {
        line(main, [mast+10, heightAt(mast+10)], [mast+9, -10], [mast+9, -10],
          [194, -14], [236, -9], [239, heightAt(239)])
        line(trim, [mast-10, heightAt(mast-10)], [mast-11, -12], [mast-11, -12],
          [68, -8], [55, heightAt(55)])
      } else {
        line(main, [mast+10, top+12], [mast+54, top+25], [231, -55], [264, -16],
          [265, -14], [203, -23], [mast+9, -11], [mast+9, -11], [mast+10, top+12])
        line(trim, [mast-11, top+20], [mast-12, -12], [mast-12, -12], [50, -9], [32, -17],
          [32, -17], [78, -38], [mast-11, top+20])
      }
      edges(glow, [mast-2, top-6], [mast+47, top-1], [mast-2, top+9])
      line(trim, [78, 22], [159, 28], [213, 19])
      line(sea, [10, 79], [49, 67], [130, 97], [219, 83], [282, 73])
      line(sea, [119, 111], [153, 104], [197, 110])
      line(glow, [38, -71])
    }
  }
  return result
}

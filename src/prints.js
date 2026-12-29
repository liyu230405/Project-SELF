import { canvasTex, sharedTex, randomGen, paintBoat, PI, tau } from './shapes.js'

// Eight little prints, chosen by what the resident actually makes.
export function printTexture(type) {
  return sharedTex('wall-print-' + type, () =>
    canvasTex(96, 68, (c) => {
      const rnd = randomGen(37 + type * 419),
        ochre = '#d49446',
        paper = '#efd6a0',
        rust = '#b34e32',
        sea = '#275969',
        blue = '#243951',
        leaf = '#377257',
        cream = '#fff3cc'
      const sq = (x, y, w, h, color) => {
        c.fillStyle = color
        c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
      }
      const line = (x, y, u, v, color, n = 1) => {
        const size = Math.ceil(Math.hypot(u - x, v - y)) || 1
        for (let i = 0; i <= size; i++) sq(x + ((u - x) * i) / size, y + ((v - y) * i) / size, n, n, color)
      }
      const circle = (x, y, r, color) => {
        for (let j = -r; j <= r; j++) {
          const w = Math.round(Math.sqrt(r * r - j * j))
          sq(x - w, y + j, 2 * w + 1, 1, color)
        }
      }
      const border = (n, color) => {
        for (const y of [n, 67 - n]) sq(n, y, 96 - 2 * n, 1, color)
        for (const x of [n, 95 - n]) sq(x, n, 1, 68 - 2 * n, color)
      }
      sq(0, 0, 96, 68, paper)
      switch (type) {
        case 0:
          sq(0, 0, 96, 68, '#74b4bc')
          circle(22, 14, 9, '#ffdf94')
          for (let i = 0; i < 96; i++) {
            sq(i, 29 + 10 * Math.sin(i / 9), 1, 30, '#356576')
            sq(i, 35 + 7 * Math.cos(i / 13), 1, 22, leaf)
          }
          sq(0, 39, 96, 29, '#3a8599')
          for (let i = 0; i < 17; i++) sq(14 + Math.sin(i * 2) * 5, 40 + i * 1.5, 12, 1, '#f2ce82')
          paintBoat(c, 62, 39, 0.69)
          break
        case 1: {
          sq(0, 0, 96, 68, '#24374e')
          for (let i = 0; i < 120; i++) sq(rnd() * 96, rnd() * 64, 1, 1, '#d3ad77')
          circle(71, 22, 9, '#f8d791')
          circle(74, 20, 8, blue)
          const stars = [
            [10, 25],
            [20, 20],
            [34, 22],
            [43, 28],
            [56, 31],
            [50, 43],
            [36, 38],
            [43, 28],
          ]
          stars.forEach(([x, y], i) => {
            if (i) line(x, y, ...stars[i - 1], '#8b9191')
          })
          for (const [x, y] of stars) {
            sq(x - 2, y, 5, 1, cream)
            sq(x, y - 2, 1, 5, cream)
          }
          for (let i = 0; i < 96; i += 2) sq(i, 55 + 3 * Math.sin(i * 0.09) + 3 * rnd(), 2, 16, '#142837')
          break
        }
        case 2:
          for (const x of [24, 50, 75]) {
            const h = 22 + Math.floor(rnd() * 18)
            line(x - 3, 52, x, h - 7, '#3d654b', 2)
            for (let i = 0; i < 3; i++)
              for (const d of [-1, 1])
                for (let j = 0; j < 10; j++) {
                  const n = Math.round(Math.sin((j / 10) * PI) * 4)
                  sq(x + d * j - 2, 47 - i * 7 - j * 0.7 - n, 2, 2 * n, i === 1 ? '#2b7154' : '#67925b')
                }
            for (let s = 0; s < 5; s++)
              circle(
                x - 1 + Math.cos((tau * s) / 5) * 4,
                h - 8 + Math.sin((tau * s) / 5) * 4,
                3,
                x === 24 ? rust : cream,
              )
            circle(x - 1, h - 8, 2, ochre)
            sq(x - 5, 57, 10, 1, sea)
          }
          break
        case 3:
          sq(0, 0, 96, 68, '#d97e54')
          sq(15, 12, 66, 44, blue)
          sq(18, 15, 60, 31, cream)
          sq(18, 16, 60, 4, ochre)
          sq(18, 21, 60, 4, sea)
          sq(18, 26, 60, 4, '#79a594')
          for (const x of [34, 62]) {
            circle(x, 35, 10, blue)
            circle(x, 35, 5, cream)
            circle(x, 35, 2, sea)
          }
          sq(42, 33, 13, 5, blue)
          sq(23, 50, 49, 3, ochre)
          break
        case 4:
          sq(0, 0, 96, 68, '#476b70')
          for (let k = 0; k < 7; k++) {
            const x = 14 + Math.floor(rnd() * 11),
              w = 43 + Math.floor(rnd() * 17),
              y = 54 - 7 * k
            sq(x, y, w, 8, [blue, rust, '#905951'][k % 3])
            sq(x + 2, y + 2, w - 4, 4, paper)
            sq(x + 9, y + 3, 17, 1, '#b8946e')
          }
          sq(54, 27, 6, 16, rust)
          sq(72, 21, 2, 31, blue)
          circle(73, 21, 7, cream)
          break
        case 5:
          sq(0, 0, 96, 68, sea)
          for (let x = 0; x < 96; x += 6) for (let y = 0; y < 68; y += 6) sq(x, y, 1, 1, '#9cbaa4')
          for (const [x, y, r] of [
            [39, 32, 19],
            [66, 47, 11],
            [71, 18, 9],
          ]) {
            for (let i = 0; i < 10; i++)
              sq(x + r * Math.cos((i * tau) / 10) - 2, y + r * Math.sin((i * tau) / 10) - 2, 5, 5, paper)
            circle(x, y, r, paper)
            circle(x, y, r - 3, sea)
            circle(x, y, 3, paper)
            for (let i = 0; i < 4; i++)
              line(
                x,
                y,
                x + (r - 3) * Math.cos((i * PI) / 2 + 0.4),
                y + (r - 3) * Math.sin((i * PI) / 2 + 0.4),
                paper,
                2,
              )
          }
          break
        case 6:
          sq(0, 0, 96, 68, '#f6ce7b')
          for (let i = 0; i < 6; i++) sq(0, i * 12, 96, 3, '#e8a55c')
          circle(49, 33, 27, cream)
          circle(49, 33, 23, '#659f91')
          circle(49, 33, 21, cream)
          for (let i = -10; i <= 10; i++) {
            const width = Math.round(17 * Math.sqrt(1 - (i * i) / 106))
            sq(49 - width, 33 + i, width * 2, 1, Math.abs(i) > 7 ? rust : '#de8b39')
          }
          for (let x = 39; x <= 59; x += 9) line(x + 2, 27, x - 3, 37, paper, 2)
          break
        default:
          for (const [x, y, r] of [
            [23, 19, 15],
            [74, 48, 19],
            [43, 35, 9],
            [18, 48, 6],
            [68, 14, 7],
          ]) {
            for (let i = -r; i <= r; i++) {
              const n = Math.sqrt(r * r - i * i)
              sq(x - n, y + i, 2 * n, 2, '#538b80')
              sq(x - n + 2, y + i, 2 * n - 4, 2, '#83ae8a')
            }
          }
          for (let i = 0; i < 68; i += 4) sq(14 + i, 43 + 18 * Math.sin(i / 14), 2, 2, rust)
          circle(76, 13, 9, blue)
          line(76, 5, 76, 21, cream)
          line(68, 13, 84, 13, cream)
          sq(75, 11, 3, 3, ochre)
      }
      border(2, type === 0 || type === 1 || type === 5 ? paper : '#9a683d')
    }),
  )
}

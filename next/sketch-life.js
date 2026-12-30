import { DAY, pick, record, remember, roll } from './events.js'
import { habitScore, valueWeight } from './habits.js'
import { weatherAt } from './life.js'
import { turnInk } from './ink.js'
import { SKETCHES, extendInk } from './sketches.js'
import { addLines, pinPrint, pullPrint, takePrint, held, pierPrint } from './postcards.js'

// A loose drawing lying on a bench can turn into a picture, or just go
// back into a pocket. Looking at it, drawing, and letting others see it
// are separate choices on the ordinary clock. No designated artist.
const motifs = {
  航海: '小船',
  木工: '小船',
  种植: '树',
  烹饪: '屋顶',
  摄影: '窗',
  天文: '星空',
  编程: '浪花',
  写作: '窗',
  阅读: '窗',
  绘画: '浪花',
  音乐: '星空',
}

const titles = {
  小船: ['过海', '再远一点', '靠岸之前'],
  树: ['向着有光的地方', '先长出叶子', '在风里'],
  窗: ['一扇亮着的窗', '把月亮留在窗边', '今晚的灯'],
  屋顶: ['歇脚的地方', '有人在家', '留一间小屋'],
  浪花: ['这一次涨潮', '听见海', '白浪'],
  星空: ['晚一点的天空', '向北', '夜航图'],
}

const canDraw = (w, p) =>
  p.card &&
  p.id >= 0 &&
  !p.sleeping &&
  !p.away &&
  p.island === p.location &&
  p.energy > 21 &&
  p.routine.bed > w.min + 8

export function subject(w, p) {
  const imagined = roll(w, p.id, 705) < 0.05 + habitScore(p, 'station') * 0.009
  const weather = weatherAt(w, p.island)
  const cue = motifs[p.project?.theme]
  const late = (w.min + w.startMinute) % DAY >= 18 * 60
  const real = weather === '小雨' ? ['屋顶', '窗'] : late ? ['窗', '星空'] : ['小船', '浪花', '树']
  const options = imagined ? [...SKETCHES, '星空', '窗'] : [...real, ...real, ...SKETCHES]
  if (cue) options.push(cue, cue, cue)
  const theme = pick(options, roll(w, p.id, 706))
  // Favor a valley for a hull and a peak for a roof. No claim that we
  // recognized the drawing: this is only the bend of a broad stroke.
  const line = p.card.ink
    .map((s) => s.points)
    .find((pts) => pts.length > 2 && Math.abs(pts[0][0] - pts.at(-1)[0]) > 70)
  const bend = line ? line[Math.floor(line.length / 2)][1] - (line[0][1] + line.at(-1)[1]) / 2 : 0
  const tilt = theme === '小船' ? 1 : ['屋顶', '窗'].includes(theme) ? -1 : 0
  const turn =
    p.card.ink.length > 0 && (tilt && Math.abs(bend) > 5 ? tilt * bend < 0 : roll(w, p.id, 707) < 0.3)
  const title = pick(titles[theme], roll(w, p.id, 708))
  const color = Math.floor(roll(w, p.id, 709) * 6)
  const variant = roll(w, p.id, 710)
  return { theme, title, turn, color, variant }
}

function finish(c) {
  c.phase = 'settled'
  c.revisit = null
}

function keep(w, p, blank = false) {
  const c = p.card
  p.activity = '收起明信片'
  const detail = blank
    ? c.ink.length
      ? '看了一会儿出发前那几笔，照原样塞回信封。'
      : '纸一直空着。用手把折角压平，放回了信封。'
    : c.board
      ? '把新画夹进自己的本子。码头上还是先前那一张。'
      : '把画夹进自己的本子，暂时不想拿给人看。'
  const e = record(w, p.id, 'postcard', blank ? '把画纸留在原样' : '只给自己看', detail, {
    activity: p.activity,
    cause: c.source,
    milestone: true,
  })
  remember(p, e)
  finish(c)
  return 6
}

// A color is a visible fact on a held impression. Its maker's plans,
// preference scores and reasons for putting it there are not.
export function noticePrint(w, p) {
  if (!p.card || p.id < 0) return
  const found = pierPrint(w, p)
  if (!found || found.owner === p.id || held(p, found)) return
  const seen = (p.card.seen ??= {})
  if (seen[found.owner] === found.version) return
  seen[found.owner] = found.version
  const interest =
    0.12 +
    p.traits.novelty * 0.003 +
    valueWeight(p, '好奇') * 0.22 +
    (p.interests.includes('绘画') ? 0.24 : 0) +
    p.energy * 0.001
  if (roll(w, p.id, 711) >= interest) return
  const e = takePrint(w, p, found.edition)
  if (!e) return
  p.activity = '翻看明信片'
  const c = p.card
  if (
    !c.prompt &&
    !c.borrowed &&
    roll(w, p.id, 712) < 0.2 + p.traits.novelty * 0.004 + valueWeight(p, '创造') * 0.2
  ) {
    e.milestone = true
    const chosen = pick(found.ink, roll(w, p.id, 713))
    c.prompt = { source: e.id, color: chosen.color, island: found.island }
    if (c.phase !== 'decide') c.revisit = w.min + 45
  }
}

// Small response in the emptiest corner. A second edition never erases the
// first. Each author can make one such reply after personally seeing a print.
function accent(ink, color) {
  const dots = ink.flatMap((s) => s.points)
  const space = ([x, y]) => Math.min(...dots.map(([u, v]) => (x - u) ** 2 + (y - v) ** 2))
  const [x, y] = [
    [55, 45],
    [425, 45],
    [55, 254],
    [425, 254],
  ].sort((a, b) => space(b) - space(a))[0]
  return [-1, 1].map((side, i) => ({
    color,
    points: [
      [x + side * 7 - 10, y - 6 + i * 13],
      [x + side * 7 - 3, y - 3 + i * 13],
      [x + side * 7, y + 1 + i * 13],
      [x + side * 7 + 4, y - 4 + i * 13],
      [x + side * 7 + 12, y - 6 + i * 13],
    ],
  }))
}

function draw(w, p) {
  const c = p.card
  const prompt = c.prompt
  const motif = subject(w, p)
  const turn = !c.version && motif.turn
  const color = prompt?.color ?? motif.color
  const strokes = c.version
    ? accent(c.ink, color)
    : extendInk(turn ? turnInk(c.ink) : c.ink, { ...motif, color })
  p.place = p.place === '码头' ? '码头' : '住处'
  p.activity = '在明信片上画画'
  const lead = prompt ? '借了在' + prompt.island + '带回来的那张画上的一种颜色，' : ''
  const detail =
    lead +
    (c.version
      ? '在空处添了两只小鸟。'
      : (turn ? '转过画纸，' : '') +
        (c.ink.length ? '顺着原来的笔迹画下' : '在空白的画纸上画下') +
        motif.theme +
        '。')
  const e = addLines(w, p, turn, strokes, detail, prompt?.source)
  if (!e) throw Error('画纸放不下这些笔迹。')
  remember(p, e)
  if (prompt) {
    c.borrowed = prompt.source
    c.prompt = null
  }
  c.title = c.version > 1 ? c.title + ' · 归鸟' : motif.title
  c.phase = 'decide'
  c.revisit = w.min + 4
  return 4 + Math.floor(roll(w, p.id, 714) * 10)
}

function considerSharing(w, p) {
  const c = p.card
  const share =
    0.09 +
    habitScore(p, 'milestone') * 0.005 +
    p.mood * 0.001 +
    valueWeight(p, '创造') * 0.14 +
    valueWeight(p, '亲密') * 0.12 +
    (c.borrowed ? 0.08 : 0)
  if (roll(w, p.id, 715) >= share) return keep(w, p)
  p.place = '码头'
  p.activity = '夹好明信片'
  const e = pinPrint(w, p, c.title)
  if (!e) throw Error('纸页和码头记录不符。')
  remember(p, e)
  finish(c)
  c.reviewAt = w.min + (2 + Math.floor(roll(w, p.id, 716) * 10)) * DAY
  return 8
}

export function decideCard(w, p) {
  if (!canDraw(w, p)) return 0
  const c = p.card
  if (w.min < c.revisit) return 0
  if (c.phase === 'decide') return considerSharing(w, p)
  if (c.prompt && !c.borrowed) return draw(w, p)
  if (c.phase === 'settled') {
    if (c.board && c.reviewAt != null && w.min >= c.reviewAt) {
      c.reviewAt = null
      if (roll(w, p.id, 717) < 0.04 + p.traits.autonomy * 0.002) {
        p.place = '码头'
        p.activity = '收起明信片'
        const e = pullPrint(w, p)
        remember(p, e)
        return 8
      }
    }
    return 0
  }
  const curious =
    0.16 +
    p.traits.novelty * 0.002 +
    valueWeight(p, '好奇') * 0.08 +
    valueWeight(p, '创造') * 0.12 +
    (p.interests.includes('绘画') ? 0.22 : 0)
  if (roll(w, p.id, 701) > curious) {
    c.revisit = w.min + 90 + Math.floor(roll(w, p.id, 702) * 240)
    return 0
  }
  const interest =
    0.41 +
    valueWeight(p, '创造') * 0.14 +
    p.mood * 0.002 +
    (p.interests.includes('绘画') ? 0.18 : 0) +
    (p.project?.theme === '绘画' ? 0.1 : 0)
  if (roll(w, p.id, 703) >= interest) return keep(w, p, true)
  return draw(w, p)
}

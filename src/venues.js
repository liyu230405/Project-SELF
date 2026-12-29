import { dateAt, hm, price, buy, interactItem, remember } from './sim.js'
import { wares } from './catalog.js'
import { b, strip, row, mini, txt, esc, empty, cap, kv } from './bits.js'
import { symbolItem } from './portal.js'
import { artworkLine } from './workshop.js'

export const cropAge = (w) => (w.garden ? Math.floor(w.min / 1440) - Math.floor(w.garden.at / 1440) : -1)
export function plantSeed(w) {
  const i = w.bag.indexOf('一包种子')
  if (w.locked || w.garden || i < 0) return false
  w.bag.splice(i, 1)
  w.garden = { at: w.min, watered: false }
  interactItem(w, '一包种子', '种在海滨花园')
  return true
}
export function waterPlot(w) {
  if (!w.garden || w.locked || w.garden.watered) return false
  w.garden.watered = true
  interactItem(w, '海滨花园', '给种下的薄荷浇水')
  return true
}
export function harvest(w) {
  if (w.locked || !w.garden?.watered || cropAge(w) < 2 || w.bag.length >= 36) return false
  delete w.garden
  w.bag.push('一盆薄荷')
  interactItem(w, '一盆薄荷', '从花园带回家')
  remember(w, '第一片薄荷', '自己种下、浇过水，隔了两天再来，已经可以带回家。', '我的作品')
  return true
}
export function waterPlant(w, zone) {
  if (w.locked) return false
  const date = dateAt(w)
  if (w.pots?.[zone] === date || (zone === 'home' && w.watered === date)) return false
  w.pots ??= {}
  w.pots[zone] = date
  if (zone === 'home') {
    w.watered = date
    w.clean++
  }
  interactItem(w, zone === 'home' ? '家里的龟背竹' : zone === 'park' ? '花园的盆栽' : '窗边的盆栽', '浇水')
  return true
}
const bread = 5,
  seeds = 2
function offer(a, id, label) {
  const w = a.w,
    amount = price(w, id)
  return a.readOnly
    ? ''
    : b('counterBuy', label + '　' + (amount ? amount + ' 贝' : '免费'), id, 'major', 'bag')
}
export const venues = {
  bakeShop(a) {
    const w = a.w
    return {
      title: '回声面包店',
      cls: 'paper',
      body:
        `<div class="scenePiece">${symbolItem(6)}</div>` +
        txt('“刚出炉。要带一块走吗？”') +
        kv('随身贝币', w.cash) +
        kv('背包里的海盐面包', w.bag.filter((v) => v === wares[bread][0]).length) +
        row('topic', '店铺留言', '岛上三餐', '', 'chat'),
      foot: strip(b('bag', '背包', '', 'text', 'bag'), offer(a, bread, '带走一块')),
    }
  },
  garden(a) {
    const w = a.w,
      age = cropAge(w),
      wet = w.garden?.watered,
      ready = wet && age >= 2
    const title = age < 0 ? '空花盆' : ready ? '薄荷长成了' : wet ? '嫩芽' : '刚种下的薄荷'
    const action =
      age < 0
        ? w.bag.includes(wares[seeds][0])
          ? b('seedNow', '种下种子', '', 'major', 'sun')
          : offer(a, seeds, '买一包种子')
        : !wet
          ? b('waterNow', '浇水', '', 'major', 'rain')
          : ready
            ? b('reapNow', '带回家', '', 'major', 'bag')
            : b('time', '看看时间', '', 'minor', 'clock')
    return {
      title: '海滨花园',
      cls: 'paper',
      body:
        `<div class="scenePiece">${symbolItem(2)}</div>` +
        kv('种植台', title) +
        (age < 0 ? kv('随身贝币', w.cash) : kv('播种日', dateAt(w, w.garden.at))) +
        (wet && !ready ? kv('最早移栽日', dateAt(w, w.garden.at + 2880)) : '') +
        row('topic', '种子交换', '种子交换', '', 'chat'),
      foot: strip(b('bag', '背包', '', 'text', 'bag'), a.readOnly ? '' : action),
    }
  },
  readingRoom(a) {
    const papers = a.w.people
      .flatMap((p) => p.works || [])
      .filter((x) => x.theme === 4 || x.theme === 7 || x.theme === 2)
      .sort((x, y) => y.at - x.at)
      .slice(0, 14)
    return {
      title: '岛民书架',
      body:
        (papers.map((x) => artworkLine(a, x)).join('') || empty('这周还没收到居民的稿子。')) +
        row('topic', '岛屿来信', '岛屿来信', '', 'book'),
      foot: strip(
        b('papers', '读自己的文稿', '', 'text', 'book'),
        b('study', '去自习', '', 'major', 'clock'),
      ),
    }
  },
  tuner(a, x) {
    const w = a.w,
      issue = w.news[Number(x) || 0] || w.news[0]
    if (!issue) return { title: '收音机', body: empty('等下一次播报。') }
    const pos = (a.storyIndex ?? 0) % issue.stories.length,
      v = issue.stories[pos]
    return {
      title: '群岛电台',
      cls: 'paper',
      body:
        `<div class="tunerFace"><div>${esc(issue.title)}<time>${hm(issue.at)}</time></div><div class="tunerLine"><i style="left:${((pos + 0.5) * 100) / issue.stories.length}%"></i></div></div>` +
        `<div class="stationButtons">${mini('turnNews', '上一则', 'back', '-1')}<b>${pos + 1} / ${issue.stories.length}</b>${mini('turnNews', '下一则', 'arrow', '1')}</div>` +
        cap(v.headline) +
        txt(v.text) +
        (w.posts.some((x) => x.id === v.id) ? row('thread', '原帖', v.id, '', 'chat') : ''),
      foot: strip(
        b('radioArchive', '往期', '', 'text', 'list'),
        b('speakNews', a.reading ? '停止朗读' : '本机朗读', '', 'major', a.reading ? 'pause' : 'sound'),
      ),
      mounted() {
        a.onAir = v.headline + '。' + v.text
      },
    }
  },
  radioArchive(a) {
    return {
      title: '往期录音稿',
      body: a.w.news
        .map((n, i) => row('tuner', n.title, i, dateAt(a.w, n.at) + '　' + hm(n.at), 'broadcast'))
        .join(''),
    }
  },
}
export const venueActions = {
  counterBuy(a, x) {
    const item = Number(x)
    if (![bread, seeds].includes(item)) return
    if (!a.mutate((w) => buy(w, item, item === bread ? '从面包店买入' : '从海滨花园买入')))
      return a.note('贝币不够或背包已满。')
    a.refresh()
    a.note('已放进背包。')
  },
  seedNow(a) {
    if (a.mutate(plantSeed)) {
      a.rebuild()
      a.refresh()
      a.note('种子埋进土里了。')
    }
  },
  waterNow(a) {
    if (a.mutate(waterPlot)) {
      a.rebuild()
      a.refresh()
      a.note('土壤湿润了。')
    }
  },
  reapNow(a) {
    if (!a.mutate(harvest)) return a.note('先给背包腾个位置。')
    a.rebuild()
    a.replace('bag')
  },
}

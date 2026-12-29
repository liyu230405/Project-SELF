import { themes } from './catalog.js'

// Rooms remember the last thing their occupant chose to keep.
// No interview answers or private letters take part in the room display.
const workshops = [
  [
    '船坞',
    '木片怕潮，我想在离水最近的地方把它晾干。',
    '有一道歪掉的铅笔线。我从第一次画错的地方重新量。',
    'box',
    '船台',
  ],
  [
    '小天文台',
    '这扇窗正好朝北。关了灯，玻璃上就没有我的影子。',
    '有颗星比上个月亮了一点。我不确定，所以留着两张图。',
    'binoculars',
    '观星镜',
  ],
  [
    '育苗室',
    '靠墙的地方背风。盐吹不进来，小苗才肯长。',
    '上回没发芽的种子，我没舍得扔。换了些土，再等一阵。',
    'plant',
    '育苗盆',
  ],
  [
    '听音室',
    '关上书柜，听得见隔墙的水声。',
    '最喜欢的是那段空白。仔细听，里面有渡船关门的声音。',
    'radio',
    '采样带',
  ],
  [
    '手稿室',
    '这里没有钟。写到没词的时候，就看鱼游过去。',
    '这页我改过七次。第一次写下来的那句，最后还是留着了。',
    'journal',
    '装订台',
  ],
  [
    '装配间',
    '废零件就放在手边，有时候伸手拿错了，反而能用。',
    '我总留一颗多出来的齿轮。装好以后，提醒自己再检查一遍。',
    'server',
    '零件架',
  ],
  [
    '试吃间',
    '烤箱放在上面，楼下只摆两套餐具，等朋友来。',
    '试做的第一盘饼有点焦。有人吃完了，还问我能不能再带一块。',
    'coffee',
    '试吃桌',
  ],
  [
    '海图室',
    '书桌太小，摊不开一整幅海图。地毯倒正好。',
    '地图上有一条我故意没画完的小路。我还想自己走一遍。',
    'drawing',
    '海图架',
  ],
]
export const chairReasons = [
  '椅子靠门，听得见渡船回港的汽笛。',
  '我把灯和椅子一起挪到书架旁了。伸手就能拿到想看的书。',
  '椅子朝向屋子中间。我想，来敲门的人会愿意坐下来。',
]
export function roomTheme(p) {
  const theme = p.corner?.theme ?? p.works?.[0]?.theme ?? p.decor[0] ?? p.interest
  const [name, why, detail, prop, label] = workshops[theme]
  const side = p.corner?.side ?? (p.i + p.decor.length + p.coat) % 3
  return { theme, name, why, detail, prop, label, side, seat: chairReasons[side], thing: themes[theme].thing }
}
export function arrangeHome(p, at, moodSeed) {
  const work = p.works?.[0]
  if (!work || p.corner?.key === work.key) return null
  // A resident keeps an arrangement until a new pursuit or a new bond changes it.
  const connected = p.kin != null || p.bonds.some((b) => b.close >= 30)
  const theme = work.theme
  const side = connected ? 2 : [4, 5, 7].includes(theme) ? 1 : [0, 3].includes(theme) ? 0 : moodSeed % 3
  const old = p.corner
  if (old?.theme === theme && old?.side === side) return null
  p.corner = { at, theme, side, key: work.key, title: work.title }
  const look = roomTheme(p)
  const verb = old?.theme === theme ? '把房间里的椅子换了个方向' : '布置了自己的' + look.name
  return { verb, why: old?.theme === theme ? look.seat : look.why }
}

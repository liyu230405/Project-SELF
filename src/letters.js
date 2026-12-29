// The player receives at most one public-safe note from the other self per day.
// Private letters are never passed to the feed, a different branch, or the radio.
import { themes, sites } from './catalog.js'
export const dueLetters = (w) => (w.letters || []).filter((x) => x.delivery <= w.min)
export const unopened = (w) => dueLetters(w).filter((x) => !x.read)
export const nextLetter = (w) =>
  (w.letters || []).filter((x) => x.delivery > w.min).sort((a, b) => a.delivery - b.delivery)[0]
const titleList = [
  '很晚了，灯还亮着',
  '想留住的一刻',
  '给住在海湾那头的人',
  '今天经过你家门口',
  '听见末班船的汽笛',
]
const greetings = [
  '见字好。',
  '今天睡前想写几句话。',
  '窗户开着，海风吹得纸一直在动。',
  '又到了可以慢慢写信的时间。',
]
function putLetter(w, x) {
  w.letters ??= []
  w.letters.unshift(x)
  const all = w.letters.filter((a) => a.owner === 'island')
  if (all.length > 28) w.letters = w.letters.filter((s) => s !== all.at(-1))
  return x
}
export function sealMail(w, label, body, delay) {
  if (w.locked || typeof label !== 'string' || typeof body !== 'string') return false
  if (![1, 3, 7, 30].includes(delay) || !label.trim() || !body.trim()) return false
  if (w.letters?.filter((x) => x.owner === 'self').length >= 24) return false
  return putLetter(w, {
    key: ++w.seq,
    owner: 'self',
    at: w.min,
    delivery: w.min + 1440 * delay,
    title: label.trim().slice(0, 53),
    body: body.trim().slice(0, 720),
    read: false,
    theme: 4,
  })
}
export function eveningMail(w, p, d, mix) {
  const today = p.memo.filter((x) => Math.floor(x.at / 1440) === d && x.at <= w.min)
  const boat = today.find((x) => /用邻居送的铆钉|用铜丝修好|缺了一颗铆钉|修理红色木船/.test(x.verb))
  const milestone =
    today.find((x) => /自己喝茶|打开了书柜/.test(x.verb)) ||
    boat ||
    today.find((x) => x.verb.includes('完成了'))
  const together = today.find((x) => x.verb.includes('聊起') || x.verb.includes('争执'))
  const e = milestone || together || today.find((x) => !['睡觉', '吃一块海盐面包'].includes(x.verb))
  if (!e) return null
  const work = p.works?.find((x) => x.key === e.seq)
  const t = themes[work?.theme ?? p.interest]
  const seed = mix(w.seed, d, 154)
  const time = String(Math.floor((e.at % 1440) / 60)).padStart(2, '0') + ' 点'
  const before = work
    ? '我把这次的作品叫作《' + work.title + '》。' + work.letter
    : e.verb.includes('书柜')
      ? '今天让你看了我藏在书柜后的地方。以前只有我一个人知道那间屋子。'
      : e.verb.includes('自己喝茶')
        ? '坐在面包店的那个人，和我长得一模一样。我听他把他的生活讲给我听，觉得有点奇妙。'
        : e === boat
          ? w.boat.state === 'friend'
            ? '你递过来的那颗铆钉，刚好填上船头的缺口。它又漂起来了。'
            : w.boat.state === 'self'
              ? '把旧钟拆开，铜丝绕了两圈。今天试过了，小船能下水了。'
              : '小红船还倒扣在桌上，缺一颗铆钉。我看了好久墙上的旧钟。'
          : '大约 ' + time + '，我在' + sites[e.place] + e.verb + '。'
  const end =
    e === boat
      ? w.boat.state === 'wait'
        ? '明早我想再试一次。'
        : '下次涨潮的时候，去码头看看吧。'
      : work
        ? '我把草稿也夹在信里了。'
        : p.mood < 42
          ? '今晚不太想出门。等明天吧。'
          : t.posts[(d + 2) % 3]
  const copy = [greetings[seed % greetings.length], before, end].join('\n\n')
  return putLetter(w, {
    key: ++w.seq,
    at: w.min,
    delivery: w.min,
    source: e.seq,
    owner: 'island',
    title: (e === boat
      ? w.boat.state === 'wait'
        ? '多看了几眼旧钟'
        : '它又漂起来了'
      : work
        ? '寄给你看 · ' + work.title
        : titleList[seed % titleList.length]
    ).slice(0, 53),
    body: copy.slice(0, 740),
    read: false,
    theme: work?.theme ?? (e === boat ? 0 : p.interest),
  })
}

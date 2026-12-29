import { themes } from './catalog.js'
const titles = [
  ['月牙号', '拾潮', '修船人的信', '蓝湾快帆', '一寸海', '慢渡'],
  ['小熊星图', '春天正北', '朝东的窗', '北纬手册', '屋顶天文课', '手指那么近'],
  ['耐风的花', '薄荷日历', '第一片叶', '柠檬树', '向阳的窗台', '堤岸花谱'],
  ['一卷夜航', '旧墙的回声', '早船进港', '竹子风铃', '梅雨时分', '铁轨尽头'],
  ['岛屿邮编', '失物认领', '给从前的信', '白纸码头', '下一次见面', '离岛的船票'],
  ['睡着的表', '自习钟', '再等一分钟', '齿轮与潮汐', '日落闹铃', '潮差'],
  ['一撮盐', '烤到日出', '潮水麦香', '港口的早餐', '柚子和小麦', '第三次发酵'],
  ['旧路重绘', '散步指南', '孤礁小路', '一个人的航海图', '潮线标尺', '大陆以南'],
]
const why = [
  ['想让船多漂一会儿', '海浪会让船头偏航', '缺口要先用蜡封住', '想让隔壁岛也看见它'],
  ['天黑前记下了北方的位置', '得给星星的亮度分级', '昨晚有薄云，担心画错', '想和上一次的观测对照'],
  ['叶子边缘发黄了', '本周海风特别咸', '刚好手边有些旧纸', '要送一盆给邻居'],
  ['潮水退去后才听得清', '旧磁带留下了杂音', '想给雨声留点空白', '希望在开播前剪完'],
  ['不想让一句话消失', '有人来信说记错了人名', '有好几个结尾都拿不准', '约好给读者留一本'],
  ['这只钟每天慢了三秒', '发现一个触点松了', '旧零件还能用', '想让它在涨潮时响起'],
  ['昨天的面团发过头了', '新换了一袋面粉', '烤箱的温度不太稳', '隔壁想尝第一口'],
  ['岛上的路一直在变', '旧的航标倒了', '光靠记忆不够准确', '想把最喜欢的路线留下来'],
]
export function taskReason(p) {
  return why[p.interest][p.work % 4]
}
export function createPiece(w, p, event, mix) {
  const type = p.interest,
    t = themes[type]
  const title = titles[type][mix(w.seed, p.i, p.done) % titles[type].length]
  const steps = []
  for (const item of p.memo) {
    if (item.seq === event.seq) continue
    if (t.verbs.includes(item.verb) && !steps.some((s) => s.text === item.verb))
      steps.unshift({ at: item.at, text: item.verb })
    if (steps.length === 3) break
  }
  p.works ??= []
  const piece = {
    key: event.seq,
    author: p.i,
    theme: type,
    title,
    no: p.done,
    at: event.at,
    steps,
    post: 0,
    letter: t.posts[mix(event.at, p.i, p.done) % t.posts.length],
  }
  p.works.unshift(piece)
  p.works.length = Math.min(p.i ? 2 : 18, p.works.length)
  return piece
}

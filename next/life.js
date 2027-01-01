import { DAY, clamp, dayOf, islandOf, midnight, pick, prepend, record, remember, roll } from './events.js'
import { habitScore, learnHabit, valueWeight } from './habits.js'
import { planOuting } from './visits.js'
import { workBeat } from './threads.js'
import { rememberMethod } from './work-memory.js'
import { rememberGiftUse } from './gifts.js'
import { BREAK, NOTES, TALK, BREAD, BENCH, SEATS, since } from './editions.js'
import { mealCorner } from './bread.js'
import { putOnShelf, forgetPiece } from './shelf-place.js'
import { sorting, photos, exhibitPiece } from './shelf.js'
import {
  planPiece, firstCut, rememberFix, useAdjustment, recordAdjustment, lastCheck, finishPiece, filmedStep,
} from './shelf-work.js'

export const VALUES = ['自由', '安稳', '亲密', '成就', '好奇', '助人', '创造', '诚实']
export const OPPORTUNITIES = [
  '工坊留有待修的小船', '菜园有一块空地', '面包店的旧烤炉还能用', '灯塔留有一盒底片',
  '图书馆有本空白岛志', '电台有一台短波机', '潮汐站开放数据', '码头留有一张夜航图',
]
export const PLACES = ['住处', '码头', '工坊', '菜园', '面包店', '灯塔', '图书馆', '电台', '潮汐站', '海边']

// Each practice has its own raw material, small object, longer works, practical
// and conceptual steps, failure, repair, field test and way to take a break.
const practices = {
  木工: {
    place: '工坊', material: '一截松木', small: '鲸尾书签',
    titles: ['浅滩小艇', '送信的平底船', '带帆的木舟', '会漂的工具箱'],
    hands: ['顺着木纹刨薄侧板', '把铜钉一颗颗敲平', '给接缝压进一层麻丝'],
    ideas: ['画了三种吃水线', '拿纸折了一个缩小的船身', '把船底改成浅弧形'],
    snag: '一下水就往左歪', fix: '拆下偏重的那块侧板重新配平', test: '在水盆里漂了一晚，底舱还是干的',
    off: '捡了块漂木，削出一只拇指大的鸟',
  },
  种植: {
    place: '菜园', material: '一小袋种子', small: '掌心育苗盆',
    titles: ['窗台香草圃', '石缝里的薄荷园', '耐风小花圃', '蓝色雨水花园'],
    hands: ['剪开旧麻袋铺在土底', '把挤在一起的苗分开', '用贝壳压住根部的细土'],
    ideas: ['画下篱笆一天的影子', '在纸上排了几种高低层次', '给集水槽另找了一个坡度'],
    snag: '海风把嫩叶吹卷了', fix: '用半透的旧帆布搭了一道风障', test: '早晨掀开帆布，背风处有了新芽',
    off: '蹲在花盆边，看蚂蚁绕过新发的芽',
  },
  烹饪: {
    place: '面包店', material: '一小罐面粉', small: '船锚饼干',
    titles: ['夜航面包', '海盐小卷', '冷了也松软的餐包', '口袋里的早餐'],
    hands: ['揉到面团能拉出一层薄膜', '把烤盘换到下层', '切开试烤的第一只，摸了摸内芯'],
    ideas: ['试着让盐味迟一点出现', '算了算低温发酵的时间', '给配方画了张温度曲线'],
    snag: '晾凉以后外皮太硬', fix: '把一小块熟面糊揉进下一批', test: '放凉再掰开，里面还有细密的小气孔',
    off: '把切下的面包边烤脆，撒上几粒盐',
  },
  摄影: {
    place: '灯塔', material: '一张空白相纸', small: '海雾明信片',
    titles: ['逆光里的港湾', '蓝调时刻', '没有人的窗', '退潮以前'],
    hands: ['擦掉镜头上的盐霜', '把三脚架又压低两格', '在暗房里重新冲洗底片'],
    ideas: ['想把同一扇窗的四季叠在一起', '给几张横幅找出共同的水平线', '试着让空白占去一半画面'],
    snag: '逆光处只剩一片白', fix: '压低曝光，等云层挡住最亮的光', test: '放大到能看清栏杆上的水珠，暗部还有层次',
    off: '靠在栏杆上，等海鸥的影子落进取景框',
  },
  绘画: {
    place: '海边', material: '一片白贝壳', small: '彩绘贝壳',
    titles: ['潮线手卷', '海玻璃的十二种蓝', '风暴前的颜色', '岛屿背面'],
    hands: ['用干笔扫过纸面', '把纸边重新绷紧', '磨了一小碟贝壳白'],
    ideas: ['沿着浪头试了几条视线', '给画面的空处配了一层灰', '把草图倒过来看轻重'],
    snag: '海水晕开了一大块颜色', fix: '顺着水痕添上了远处的雨', test: '把画挂远一点，近岸和天光终于分开了',
    off: '拿树枝在湿沙上画了张很快会消失的脸',
  },
  写作: {
    place: '图书馆', material: '一叠空白卡纸', small: '折页短笺',
    titles: ['潮水退去之后', '无人岛志', '给明天的便条', '码头夜话'],
    hands: ['删掉三行多余的解释', '核对地名和潮时', '把几页手稿重新编号'],
    ideas: ['让开头和结尾落在同一扇门前', '试着从一只搁浅的鞋写起', '给沉默的那一段换了叙述人'],
    snag: '中间两段怎么读都接不上', fix: '删去过渡，让空白替自己说话', test: '从头念了一遍，没再被那处长句绊住',
    off: '翻到一本书的扉页，抄下喜欢的排版',
  },
  编程: {
    place: '潮汐站', material: '一卷记录纸带', small: '潮时查询卡',
    titles: ['涨潮提醒器', '离线潮表', '靠岸窗口', '潮差日历'],
    hands: ['给缺测的那几行做了标记', '把显示的数字调大一号', '用昨天的记录逐项核对输出'],
    ideas: ['把潮水拆成几条不同周期的曲线', '重画了日期切换的流程', '想了个不用联网也能查的办法'],
    snag: '跨过午夜就把日期读错了', fix: '把换日的边界单列出来重新测试', test: '断开天线，跨过午夜的记录仍能逐条对上',
    off: '合上屏幕，听了一会儿浮标的机械声',
  },
  航海: {
    place: '码头', material: '一段旧缆绳', small: '双环绳结',
    titles: ['避礁航线图', '夜渡手册', '沿岛慢行图', '回港标记册'],
    hands: ['把浮标方位标上海图', '用细绳量过两个岬角的距离', '把容易混淆的礁石重新描黑'],
    ideas: ['在图上推演北风下的转弯', '画了一条雾天也认得出的回程线', '给不同水位各留一条退路'],
    snag: '低潮时有一段路过不了', fix: '沿着外侧浮标重新绕行', test: '对照潮表走完一圈，最窄处也留足了余量',
    off: '坐在系船桩上，练了一个能单手解开的绳结',
  },
  音乐: {
    place: '电台', material: '一截空白磁带', small: '海风声音卡',
    titles: ['窗外的雨声', '海湾声音地图', '浪花的间隙', '夜间频率'],
    hands: ['把麦克风架在背风处', '剪去一小段碰线的杂音', '把左右两路声轨对齐'],
    ideas: ['想用脚步声串起几个地点', '找了两种浪声之间的空隙', '让风声从很远的地方慢慢靠近'],
    snag: '风碰到话筒，盖过了细小的声音', fix: '给话筒罩上一层松软的棉布', test: '闭眼听回放，能分清近处的木板和远处的潮声',
    off: '关掉话筒，辨认窗外同时响着的几种声音',
  },
  天文: {
    place: '灯塔', material: '一张空白相纸', small: '袖珍星图',
    titles: ['北窗星历', '灯塔月相册', '入夜以后', '星光方位手册'],
    hands: ['给望远镜调好焦距', '把观测时间精确到分', '在窗台贴好方位标记'],
    ideas: ['在纸上推算下次月升的位置', '把几晚的轨迹叠到一起', '试着从地平线反推视野的宽度'],
    snag: '两次测出的方位差了好几度', fix: '用灯塔窗框做固定参照，重新校准', test: '翻出上次的记录，校准后的标线刚好相合',
    off: '擦亮观测窗，试着在玻璃上描出月亮的轮廓',
  },
  运动: {
    place: '海边', material: '一片白贝壳', small: '里程标记石',
    titles: ['环岛慢跑图', '潮间带散步线', '晨练小径', '踏浪路线册'],
    hands: ['沿沙地走了一遍，数着步子', '给陡坡两端加上提示', '在转弯处摆了一排小石头'],
    ideas: ['把每段路按体力消耗重新分组', '给不赶时间的人留了一条支线', '想把休息点和看海的位置放在一起'],
    snag: '靠近岸边的路一涨潮就断了', fix: '从高处找了一条绕行的小路', test: '放慢脚步走完全程，沿路的标记都看得见',
    off: '脱了鞋，沿着潮水退下去的痕迹跑了一段',
  },
  阅读: {
    place: '图书馆', material: '一叠空白卡纸', small: '索引书签',
    titles: ['口袋书目', '群岛阅读地图', '窗边借阅册', '从一页到另一页'],
    hands: ['按主题重排索引卡', '校对书架号和页码', '把夹页里散落的便签抚平'],
    ideas: ['在两本毫不相干的书之间画了一条线', '试着从结局反向编一份书单', '把问题当成另一种目录'],
    snag: '一张旧卡片把人引向了空书架', fix: '逐排找过去，补了新的位置和索引', test: '随手抽三张卡，都能循着它们找到原书',
    off: '坐到地板上，把一本薄书从头看完',
  },
}

export const INTERESTS = Object.keys(practices)
const leads = ['木工', '种植', '烹饪', '摄影', '写作', '音乐', '编程', '航海']
export const practice = theme => practices[theme]
// The spelling in a note made under an earlier rule is part of that page.
function snagFor(w, spec) {
  return spec === practices.木工 && !since(w, TALK) ? '一边下水就往左歪' : spec.snag
}
export const opportunityTheme = p => leads[OPPORTUNITIES.indexOf(p.opportunity)]

export function weatherAt(w, island, at = w.min) {
  const half = Math.floor((at + w.startMinute) / 720)
  const r = roll(w, w.islands.indexOf(island), 201, half)
  return r < 0.1 ? '浓雾' : r < 0.32 ? '小雨' : r < 0.55 ? '多云' : r < 0.7 ? '海风' : '晴朗'
}

export function materialAt(place, theme) {
  if (INTERESTS.includes(theme) && practices[theme].place === place) return theme
  return INTERESTS.find(t => practices[t].place === place)
}

export function newItem(w, owner, kind, theme, name, source = null) {
  return {
    id: ++w.objectSeq, kind, theme, name, owner: owner.id, at: w.min, island: islandOf(owner),
    maker: kind === 'material' ? null : owner.id, source,
  }
}

// The same object moves between collections. Its maker and input provenance
// survive transfers. Only a bounded selection of older work stays on display.
export function storeItem(p, item) {
  item.owner = p.id
  p.bag.unshift(item)
  if (p.id !== -1 && p.bag.length > 8) putOnShelf(p, p.bag.pop())
}

export function transfer(giver, recipient, item) {
  forgetPiece(giver, item)
  giver.bag.splice(giver.bag.indexOf(item), 1)
  storeItem(recipient, item)
}

export function inspire(p, theme, event, strength) {
  p.inspiration = { theme, source: event.id, at: event.at, strength }
  remember(p, event)
}

export function has(p, value) {
  return p.values.includes(value)
}

const abstractThemes = new Set(['编程', '音乐', '写作', '绘画', '天文', '阅读'])

function preferredTheme(w, p) {
  const t = p.traits
  const local = opportunityTheme(p)
  let best = -Infinity, choice
  for (const [i, theme] of INTERESTS.entries()) {
    const known = p.skills[theme] > 0
    const familiar = known || p.interests.includes(theme)
    let score = roll(w, p.id, 300 + i) * 44
    // Interests survive a change of island. Experience can compete with them,
    // as can an offered material, an unfinished problem or a recent encounter.
    if (p.interests.includes(theme)) score += 32
    if (theme === local) score += (p.serial === 0 ? 32 : 12) + (t.risk - 50) * 0.3
    if (p.inspiration?.theme === theme) score += p.inspiration.strength
    if (p.bag.some(item => item.theme === theme)) score += 18
    if (familiar) score += (50 - t.novelty) * 0.34 + valueWeight(p, '安稳') * 8
    else score += (t.novelty - 50) * 0.28 + valueWeight(p, '好奇') * 11
    if (known) score += Math.min(15, p.skills[theme] * 2) + valueWeight(p, '成就') * 6
    if (p.project?.theme === theme) score -= t.novelty * 0.4 + valueWeight(p, '自由') * 8
    score += (t.abstraction - 50) * (abstractThemes.has(theme) ? 0.24 : -0.24)
    if (score > best) {
      best = score
      choice = theme
    }
  }
  return choice
}

export function startProject(w, p, first = false) {
  if (!first && p.shelved && (p.shelved.theme === p.inspiration?.theme || roll(w, p.id, 314) < 0.55)) {
    p.project = p.shelved
    p.shelved = null
    p.project.status = '在做'
    p.goal = '再试一次《' + p.project.title + '》'
    p.activity = '摊开旧草稿'
    const e = record(w, p.id, 'project', '重新开工', '把《' + p.project.title + '》从箱底找了出来。这一次想换个办法。', {
      cause: p.project.source, activity: p.activity, milestone: true, thread: workBeat(p, 'resume'),
    })
    p.project.source = e.id
    remember(p, e)
    return
  }
  const prev = p.project
  const theme = preferredTheme(w, p)
  const spec = practices[theme]
  const edition = p.skills[theme]
  const offset = Math.floor(roll(w, p.id, 319, 0) * spec.titles.length)
  const title = spec.titles[(edition + offset) % spec.titles.length] + (edition >= spec.titles.length ? '·第' + (1 + Math.floor(edition / spec.titles.length)) + '辑' : '')
  const fromOpportunity = theme === opportunityTheme(p)
  const past = w.checkpoint.memories?.[p.routine.anniversary] ?? pick(w.checkpoint.memories ?? [], roll(w, p.id, 315))
  const spark = p.inspiration?.theme === theme ? p.inspiration : null
  p.project = {
    id: ++p.serial, theme, title, place: spec.place, startedAt: w.min, progress: 0,
    target: 10 + Math.floor(roll(w, p.id, 316) * 5), status: '在做',
    attempted: false, setback: false, input: null, obstacle: '', source: null, helper: null, steps: [],
  }
  planPiece(w, p.project, (edition + offset) % spec.titles.length)
  p.goal = '完成《' + title + '》'
  const choice = fromOpportunity ? '想借这个机会试试' : '还是想先做'
  const opening = first ? p.opportunity + '。' + choice : spark ? '又想起上次的灵感，决定动手做' : '在纸上圈出了下一个念头，想做'
  p.activity = first ? '记下' + theme + '计划' : '摊开一本新笔记'
  const reason = past?.title && (first || roll(w, p.id, 317) < 0.25)
    ? '翻到记忆里的「' + past.title + '」。' + (past.meaning ?? '')
    : p.interests.includes(theme) ? '一直惦记着' + theme + '，这回终于有了时间。'
    : fromOpportunity ? '手边正好有条件，不妨拿它练习。' : '想试试不熟悉的事。'
  const e = record(w, p.id, first ? 'opportunity' : 'project', first ? '做了第一个决定' : '立了新计划',
    opening + '《' + title + '》，第一步去' + spec.place + '找' + spec.material + '。', {
      cause: spark?.source ?? prev?.source, reason, milestone: true, activity: p.activity, thread: workBeat(p, 'start'),
    })
  p.project.source = e.id
  if (spark || (p.inspiration && dayOf(w) - dayOf(w, p.inspiration.at) >= 7)) p.inspiration = null
  remember(p, e)
}

function shareNews(w, p) {
  const share = 0.22 + habitScore(p, 'milestone') * 0.004 + valueWeight(p, '助人') * 0.22 + valueWeight(p, '创造') * 0.14
  return roll(w, p.id, 320) < share
}

function publish(w, p, item, source) {
  const candid = p.project.setback && roll(w, p.id, 326) < valueWeight(p, '诚实')
  const detail = '我做完了《' + item.name + '》。' + (candid
    ? '中途返工过，连出错的那一页也留下了。' : '做法记在留言册里，想试的人可以拿去用。')
  const event = record(w, p.id, 'public', '留下制作笔记', detail, {
    public: true, cause: source, item: item.id, milestone: true, thread: workBeat(p, 'publish', item),
  })
  const spec = practice(item.theme)
  const test = p.project.finalCheck ?? spec.test
  const excerpt = candid
    ? (item.theme === '木工' && since(w, TALK) ? '' : '中途') + snagFor(w, spec) + '。后来我' + spec.fix + '。'
    : '开头我' + p.project.steps[0] + '。最后，' + test + '。'
  const page = { id: event.id, at: w.min, island: p.location, author: p.id, theme: item.theme, title: item.name, excerpt }
  if (since(w, NOTES)) {
    page.serial = item.workId
    if (!candid) page.excerpt = '我先' + p.project.steps[0] + '。最后，' + test + '。'
  }
  prepend(w.notices, page, 32)
}

function addressObstacle(w, p, spec) {
  const project = p.project
  const freeChoice = !project.helper && !p.shelved
  const pause = freeChoice && roll(w, p.id, 321) * 100 > 20 + habitScore(p, 'receiver') * 0.75 + p.mood * 0.15
  if (pause) {
    delete project.paper
    p.activity = '收好没做完的东西'
    p.goal = '暂时放下《' + project.title + '》'
    project.status = '搁置'
    const e = record(w, p.id, 'project', '把计划搁在一边', '《' + project.title + '》还没解决「' + project.obstacle + '」的问题。今天不想硬撑了。', {
      cause: project.source, activity: p.activity, milestone: true, thread: workBeat(p, 'pause'),
    })
    project.source = e.id
    p.shelved = { ...project, steps: [...project.steps] }
    remember(p, e)
    return
  }
  const lead = project.helper ? '把上次听来的建议试了一遍，' : '拆开来又看了一遍，'
  p.activity = spec.fix
  const e = record(w, p.id, 'project', '找到办法', lead + spec.fix + '。《' + project.title + '》又能往下做了。', {
    cause: project.source, activity: p.activity, milestone: true, thread: workBeat(p, 'fix'),
  })
  rememberFix(p, e, spec)
  project.status = '在做'
  project.obstacle = ''
  project.source = e.id
  project.progress = Math.min(project.target - 1, project.progress + 1)
  p.goal = '完成《' + project.title + '》'
  p.mood = clamp(p.mood + 9)
  remember(p, e)
  if (freeChoice && p.habits?.receiver) learnHabit(p, 'receiver', e, 1, 'helped')
}

const displays = {
  木工: '漂木船展架', 种植: '种苗交换角', 烹饪: '夜航食谱墙', 摄影: '灯塔暗房小展',
  绘画: '防潮画廊', 写作: '岛志阅览角', 编程: '公开潮表台', 航海: '靠岸指南栏',
  音乐: '岛屿试听角', 天文: '观星记录墙', 运动: '步道指引牌', 阅读: '漂流书架',
}

function reserveForDisplay(w, p, item, source) {
  p.bag.splice(p.bag.indexOf(item), 1)
  const title = displays[item.theme]
  const e = record(w, p.id, 'project', '留下第一件展品',
    '没有把《' + item.name + '》收进柜子。想在' + p.place + '做一处' + title + '，让以后路过的人也能用得上。', {
      cause: source, item: item.id, milestone: true, thread: workBeat(p, 'reserve', item),
    })
  p.series = {
    title, theme: item.theme, item, place: p.place, startedAt: w.min, nextAt: w.min + 2 * DAY,
    progress: 1, target: 4, source: e.id,
  }
  remember(p, e)
}

// This separate, slower undertaking spans several ordinary projects. The
// actual first piece leaves inventory; it cannot also be given to a visitor.
export function workOnDisplay(w, p) {
  const s = p.series
  p.place = s.place
  p.energy = clamp(p.energy - 8)
  p.routine.work++
  s.progress++
  if (s.progress < s.target) {
    const planning = s.progress === 2
    p.activity = planning ? '丈量陈列的位置' : '给展品补上说明'
    const e = record(w, p.id, 'project', p.activity, planning
      ? '找到了摆放' + s.title + '的地方，来回走了两趟，确认不会挡住过道。'
      : '把《' + s.item.name + '》的来历写在' + s.title + '旁边，又把字放大了一点。', {
      cause: s.source, item: s.item.id, milestone: true, thread: workBeat(p, planning ? 'measure' : 'label', s.item),
    })
    s.source = e.id
    s.nextAt = w.min + (planning ? 3 : 4) * DAY
    remember(p, e)
    return
  }
  p.activity = '打开' + s.title
  const detail = s.title + '开放了。来' + p.island + '的' + s.place + '，就能看到《' + s.item.name + '》。'
  const e = record(w, p.id, 'public', '向路过的人开放', detail, {
    public: true, cause: s.source, activity: p.activity, item: s.item.id, milestone: true, thread: workBeat(p, 'open', s.item),
  })
  exhibitPiece(p, s.item, e)
  const previous = w.landmarks.findIndex(x => x.island === p.island && x.place === s.place)
  if (previous >= 0) {
    const [old] = w.landmarks.splice(previous, 1)
    putOnShelf(w.people[old.maker], old)
    record(w, p.id, 'item', '收回旧展品', '把上一次陈列的《' + old.name + '》收回家中的架子上。', {
      item: old.id, cause: old.sourceEvent, thread: old.maker === p.id ? workBeat(p, 'retire', old) : null,
    })
  }
  w.landmarks.unshift({ ...s.item, island: p.island, place: s.place, title: s.title, openedAt: w.min, sourceEvent: e.id })
  p.series = null
  p.displays++
  p.mood = clamp(p.mood + 12)
  remember(p, e)
}

// Give an immediate result. A repair this morning cannot have survived
// an overnight test already. A windbreak only exists after a real fix.
function inspectWork(w, project, spec) {
  if (since(w, BENCH)) {
    if (project.theme === '木工')
      project.finalCheck = project.setback
        ? '放回水盆，松开手，这次两边吃水一样深'
        : '两侧的接缝都合严了，透不进一点光'
    if (project.theme === '种植')
      project.finalCheck = project.setback
        ? '掀起挡风的帆布，背风处有了新芽'
        : '轻轻拨开叶子，下面有一小点嫩绿'
  }
  return project.finalCheck ?? spec.test
}

function finishProject(w, p, spec) {
  const project = p.project
  project.progress = project.target
  project.status = '完成'
  project.finishedAt = w.min
  const item = newItem(w, p, 'work', project.theme, project.title, project.input)
  item.workId = project.id
  storeItem(p, item)
  p.skills[project.theme]++
  p.completed++
  p.activity = '完成最后一次检查'
  p.goal = '想想《' + project.title + '》接下来的用处'
  p.mood = clamp(p.mood + 14)
  const announce = shareNews(w, p)
  const quiet = !announce && p.habits?.milestone ? '没急着写进留言册，自己悄悄高兴了一阵。' : ''
  const checked = lastCheck(w, p, item)
  if (checked) p.activity = checked
  const test = inspectWork(w, project, spec)
  const e = record(w, p.id, 'project', '完成作品', (checked ? checked + '。' : '') + '《' + project.title + '》做完了。' + test + '。' + quiet, {
    cause: project.source, activity: p.activity, item: item.id, milestone: true, thread: workBeat(p, 'finish', item),
  })
  finishPiece(p, item, e, checked)
  project.source = e.id
  remember(p, e)
  // Changing course only paid off once the alternative actually worked.
  // Do not keep crediting the same switch for every later completed piece.
  if (p.habits?.receiver && p.shelved?.id === project.id - 1) learnHabit(p, 'receiver', e, -1, 'helped')
  if (announce) publish(w, p, item, e.id)
  if (p.series) return
  // Publishing notes leaves the original in hand. Making it available to
  // visitors instead costs the piece itself and several days of work.
  const previous = p.skills[project.theme] - 1
  const share = 0.14 + p.traits.empathy * 0.0032 + p.traits.social * 0.002 - (p.traits.autonomy - 50) * 0.001 +
    valueWeight(p, '助人') * 0.14 + valueWeight(p, '创造') * 0.06 + (project.helper ? 0.11 : 0) +
    Math.min(previous, 3) * 0.04
  if (roll(w, p.id, 325) < share) reserveForDisplay(w, p, item, e.id)
  else record(w, p.id, 'project', '先把原作留在身边', '小心地收好《' + item.name + '》。这回先不布展了。', {
    cause: e.id, item: item.id, thread: workBeat(p, 'keep', item),
  })
}

const revisions = [
  '在草稿边上标出需要重看的地方', '把先前试过的两种办法摆在一起比较', '只改动一个细节，记下前后的差别',
  '把最费时间的一步分成几个小步骤', '照着手边的记录又走了一遍流程', '补齐上次漏下的细节',
  '换到窗边，从远处重新打量了一遍', '给最后的检查留出一页空白',
]

export function workOnProject(w, p) {
  const project = p.project
  if (project.status === '完成' || project.status === '搁置') {
    startProject(w, p)
    return
  }
  const spec = practices[project.theme]
  p.place = spec.place
  p.routine.work++
  p.energy = clamp(p.energy - 8)
  if (project.obstacle) {
    addressObstacle(w, p, spec)
    return
  }
  let supplied
  if (project.input == null) {
    let item = p.bag.find(i => i.kind === 'material' && i.theme === project.theme)
    if (!item) {
      item = newItem(w, p, 'material', project.theme, spec.material)
      storeItem(p, item)
      p.activity = '备好' + item.name
      const e = record(w, p.id, 'item', '收集材料', '在' + p.place + '找到了' + item.name + '，打算留给《' + project.title + '》。', {
        cause: project.source, activity: p.activity, item: item.id, thread: workBeat(p, 'supply'),
      })
      project.source = e.id
      return
    }
    p.bag.splice(p.bag.indexOf(item), 1)
    project.input = item.id
    if (item.giftFrom === -1) supplied = item
  }
  const t = p.traits
  const skill = p.skills[project.theme]
  const risk = t.risk / 100
  const weather = weatherAt(w, p.location)
  const pressure = 0.3 + risk * 0.37 + (weather === '小雨' ? 0.14 : 0) - Math.min(0.24, skill * 0.05)
  if (!project.attempted && project.progress >= project.target * 0.35) {
    project.attempted = true
    if (roll(w, p.id, 322) < pressure) {
      project.obstacle = snagFor(w, spec)
      project.setback = true
      project.status = '卡住'
      p.activity = '停下来找原因'
      p.goal = '解决《' + project.title + '》遇到的麻烦'
      p.mood = clamp(p.mood - 13)
      const e = record(w, p.id, 'project', '遇到难处', '《' + project.title + '》出了点岔子，' + project.obstacle + '。', {
        cause: project.source, activity: p.activity, milestone: true, thread: workBeat(p, 'block'),
      })
      project.source = e.id
      remember(p, e)
      return
    }
  }
  const speed = t.persistence * 0.002 + risk * 0.14 + Math.min(0.28, skill * 0.055)
  const before = project.progress
  project.progress += roll(w, p.id, 323) < speed ? 2 : 1
  if (project.progress >= project.target) {
    finishProject(w, p, spec)
    return
  }
  const phase = Math.floor(before * 3 / project.target)
  const conceptual = roll(w, p.id, 324) < 0.15 + t.abstraction * 0.007
  const options = [spec.ideas[phase], spec.hands[phase]]
  if (!conceptual) options.reverse()
  const raw = [...options, ...revisions].find(x => !project.steps.includes(x) && x !== project.joint?.spent)
  const step = (revisions.includes(raw) && useAdjustment(w, p, raw, before)) || raw
  project.steps.push(step)
  const ideas = spec.ideas.includes(step)
  p.activity = step
  const verb = ideas ? '推敲方案' : spec.hands.includes(step) ? '动手试做' : '调整细节'
  const prefix = before === 0 ? '《' + project.title + '》开工了。用上' + (supplied ? w.me.name + '带来的' : '') + spec.material + '，'
    : before < project.target / 2 && project.progress >= project.target / 2 ? '《' + project.title + '》过半了。'
      : step !== raw ? '做《' + project.title + '》时，' : ''
  const e = record(w, p.id, 'project', verb, prefix + filmedStep(project, step) + '。', {
    cause: supplied?.giftEvent ?? project.source, item: project.input, activity: p.activity,
    thread: before === 0 ? workBeat(p, 'craft') : null,
  })
  firstCut(p, e, before, spec)
  recordAdjustment(p, e)
  rememberMethod(w,p,e,spec)
  if (supplied) rememberGiftUse(w, p, supplied, e)
  project.source = e.id
}

export function planDay(w, p, day = dayOf(w)) {
  const zero = midnight(w, day)
  const t = p.traits
  // Civil dates use the checkpoint alone, independently of the device zone.
  const civil = new Date((w.firstDay + day) * 86400000)
  const weekend = civil.getUTCDay() === 0 || civil.getUTCDay() === 6
  const monthDay = civil.toISOString().slice(5, 10)
  const anniversary = w.checkpoint.memories?.findIndex(m => m.date?.slice(5, 10) === monthDay) ?? -1
  const jitter = key => Math.round((roll(w, p.id, key, day) - 0.5) * (135 - t.order * 1.1))
  const clock = p.chronotype + (weekend ? Math.round(39 - t.order * 0.35) : 0)
  const wake = zero + clamp(429 + clock + jitter(330), 310, 565)
  const bed = zero + clamp(1342 + clock + jitter(331), 1215, 1435)
  const meals = [wake + 18, zero + 735 + jitter(332), zero + 1105 + jitter(333)]
  const outing = planOuting(w, p, day, { weekend, practice, habitScore, valueWeight, wake, bed, meals })
  return {
    day, weekend, anniversary, wake, bed, meals: meals.filter(at => at >= w.min - 55), outing,
    work: 0, leisure: 0, contacted: false, chores: false, pastimes: [],
  }
}

const breakfasts = ['切开一只热面包', '煎了个边缘焦脆的蛋', '把燕麦煮到冒泡', '揭开锅盖，舀了一碗热粥']
const dishes = ['把番茄煨进一小锅面里', '用剩菜炒了一碗饭', '冲开一碗热汤，慢慢喝完', '烤了几片土豆，撒上一点盐', '给饭团裹上脆海苔']

export function eat(w, p) {
  const planned = p.routine.meals.shift()
  const at = planned - midnight(w)
  const meal = at < 630 ? '早饭' : at < 960 ? '午饭' : '晚饭'
  const weather = weatherAt(w, p.location)
  const outdoors = weather === '晴朗'
  const options = p.location === p.island ? ['住处', '面包店'] : ['面包店', '码头']
  if (outdoors) options.push('海边', '菜园')
  const alone = p.location === p.island && roll(w, p.id, 341) > 0.28 + p.traits.social * 0.006
  p.place = alone ? '住处' : pick(options, roll(w, p.id, 342))
  p.activity = '吃' + meal
  p.energy = clamp(p.energy + 8)
  p.mood = clamp(p.mood + 2)
  const packed = p.place !== '住处' && p.place !== '面包店'
  // Arriving late can change where I dine. It should not re-roll the
  // evening menu if I still eat at the very same table.
  const current = since(w, BREAD)
  const menu = meal === '早饭' ? breakfasts : dishes
  const index = Math.floor(menu.length * roll(w, p.id, 343, current && meal === '晚饭' ? planned : w.min))
  const detail = packed ? pick(['把带来的饭盒搁在膝上，慢慢吃完', '拆开包饭团的纸，折好留着下回用', '坐下来分了几口吃完带来的三明治'], roll(w, p.id, 344))
    : menu[index]
  const event = record(w, p.id, 'activity', p.activity, detail + '。')
  if (current) {
    const soup = !packed && meal === '晚饭' ? (index === 2 ? 'broth' : index === 3 ? 'potato' : null) : null
    const freshRoll = !packed && meal === '早饭' && index === 0
    mealCorner(w, p, event, weather, soup, freshRoll ? 'fresh' : 'other')
  }
}

const household = [
  '把床单晾到窗前，抻平每个褶皱', '将空罐子洗净，按大小排在窗台上', '用旧衣服补好了坐垫的破口',
  '清掉鞋底的细沙，再把门口扫干净', sorting, photos,
  '换了枕套，给空花瓶添了两支野草', '把一个松动的抽屉把手拧紧', '烧了一壶水，洗净桌上的杯子',
]
const distractions = {
  木工: '拾起一把刨花，闻了闻新木头的味道', 种植: '收集了几颗种子，分装在折好的小纸包里',
  烹饪: '试着把果酱抹成岛的轮廓', 摄影: '给今天的云留下了一张照片', 绘画: '用三种颜色画下一道浪',
  写作: '在纸角编了一个六个字的故事', 编程: '在纸上演算一个绕来绕去的小问题', 航海: '比着岸边的标记猜下一次涨潮的时间',
  音乐: '把短波机转到最末端，听了一阵沙沙声', 天文: '把一张旧星图转到今天的方位', 运动: '扶着栏杆，把肩背慢慢伸展开',
  阅读: '随手抽了一本最薄的书，看看扉页有没有题字',
}

// Wanting company changes where the person goes. It cannot summon another
// person or turn an empty seat into a refusal.
function lookForCompany(w, p, id, detail, tired = false) {
  const e = record(w, p.id, 'activity', p.activity, detail)
  if (id === 'unwind' && since(w, BREAK)) e.breakPose = 'wish'
  p.routine.company = { id, at: e.at, source: e.id, island: p.location, place: p.place, activity: p.activity }
  // By the time they actually meet, the person's energy may have changed.
  // Bind a result to the reason for choosing this seat, never to today's mood.
  if (tired) p.routine.company.tired = true
  p.tableQuestion = { topic: id, source: e.id, at: e.at }
}

// Called on both sides of an ordinary conversation, before remembering it.
// Someone met later, after moving on, isn't a result of this break.
export function observeBreak(p, e) {
  const aim = p.routine?.company
  if (!aim || p.sleeping || p.away || p.activity !== aim.activity || p.place !== aim.place) return null
  if (e?.kind !== 'social' || !['碰见另一个自己', '遇到老朋友'].includes(e.verb)) return null
  if (e.id <= aim.source || e.at < aim.at || e.at - aim.at > 75) return null
  if (e.place !== aim.place || e.island !== aim.island || p.location !== aim.island) return null
  if (!e.participants?.some(id => id !== p.id && e.shot?.people?.includes(id))) return null
  const lesson = learnHabit(p, aim.tired ? 'tiredSeat' : aim.id, e, 1, 'helped')
  if (!lesson) return null
  if (p.tableQuestion?.source === aim.source) delete p.tableQuestion
  delete p.routine.company
  if (e.actor === p.id) e.cause ??= aim.source
  if (aim.id === 'reading') e.detail += p.name + '翻到最后一页，跟对方聊起了书里的结尾。'
  else e.detail += p.name + '说，聊了一会儿，刚才的疲惫就散了些。'
  return lesson
}

// Allow either choice even at an extreme score. A missing answer with no
// other evidence leaves these two equally available alternatives at 50/50.
const prefersHigh = (w, p, id, channel) => roll(w, p.id, channel) < 0.05 + habitScore(p, id) * 0.009

function unwind(w, p) {
  p.routine.unwound = true
  // takeBreak has already sent anyone below 29 to sleep and restored one
  // point for everyone else. Use the existing threshold for a tiring day.
  const tired = p.energy <= 55 && !!p.habits?.tiredSeat && since(w, SEATS)
  const habit = tired ? 'tiredSeat' : 'unwind'
  if (prefersHigh(w, p, habit, 356)) {
    p.place = '面包店'
    p.activity = '坐到长桌边'
    lookForCompany(w, p, 'unwind', tired
      ? '手里的活告一段落，有点累了。挑了个靠门的座位，想找人聊两句。'
      : '忙完手里的活，挑了靠门的座位，想遇到人聊上几句。', tired)
    return
  }
  p.place = '住处'
  p.activity = '独自歇一会儿'
  const distracted = !!p.project?.obstacle
  const recovered = !distracted && p.energy <= 55
  const detail = distracted ? '关上门坐了一会儿，脑子里还绕着没解开的难题，越想越烦。'
    : recovered ? '收起工具，安静地坐了一会儿，肩背总算放松了。'
    : '把手里的活搁一搁，独自在窗边慢慢喝完一杯水。'
  const e = record(w, p.id, 'rest', p.activity, (tired ? '忙得有点累了。' : '') + detail)
  if (since(w, BREAK)) e.breakPose = distracted ? 'cost' : recovered ? 'helped' : 'water'
  if (distracted) p.mood = clamp(p.mood - 5)
  if (recovered) p.energy = clamp(p.energy + 5)
  if (distracted || recovered) learnHabit(p, habit, e, -1, distracted ? 'cost' : 'helped')
}

export function finishReading(w, p) {
  if (prefersHigh(w, p, 'reading', 357)) {
    p.place = '图书馆'
    p.activity = '找人聊聊这本书'
    lookForCompany(w, p, 'reading', '读完最后一页，带着书坐到阅览室的长桌边，想听听别人怎么看这个结尾。')
    return
  }
  p.place = '住处'
  p.activity = '独自重读几页'
  const spark = !p.inspiration && roll(w, p.id, 352) < 0.28
  const detail = '读完了，翻回折过角的那一页。' + (spark ? '这回发现开头藏了个伏笔，想给这本书写点旁注。' : '把喜欢的几行又读了一遍。')
  const e = record(w, p.id, 'activity', p.activity, detail)
  if (spark) {
    inspire(p, '阅读', e, 22)
    learnHabit(p, 'reading', e, -1, 'helped')
  }
}

function sketchCard(w, p, theme) {
  const imagined = prefersHigh(w, p, 'station', 358)
  const subject = theme === '摄影'
    ? imagined ? '把相片里的灯塔装上船帆，让它跟着晚潮出海' : '照着眼前的灯塔，描下窗框上剥落的白漆'
    : imagined ? '把贝壳画成一座能住人的小岛，开了几扇窗' : '沿着眼前的贝壳，一圈圈画下细密的纹路'
  p.activity = '画明信片草稿'
  p.routine.sketched = true
  const spark = !p.inspiration && roll(w, p.id, 352) < 0.28
  const e = record(w, p.id, 'activity', p.activity, subject + '。' + (spark ? '想把这个画面用到下件作品里。' : ''))
  if (spark) {
    inspire(p, theme, e, 22)
    learnHabit(p, 'station', e, imagined ? 1 : -1, 'helped')
  }
}

export function takeBreak(w, p) {
  const weather = weatherAt(w, p.location)
  const rest = p.energy < 29
  const familiar = p.interests.length && roll(w, p.id, 350) > p.traits.novelty * 0.008
  const recent = p.routine.pastimes
  const options = (familiar ? p.interests : INTERESTS).filter(t => !recent.includes(t))
  const theme = pick(options.length ? options : INTERESTS.filter(t => !recent.includes(t)), roll(w, p.id, 351))
  const spec = practices[theme]
  if (p.routine.company) delete p.routine.company
  p.routine.leisure++
  p.energy = clamp(p.energy + (rest ? 22 : 1))
  if (!rest && p.habits?.unwind && p.location === p.island && p.routine.work >= 2 && !p.routine.unwound) {
    p.mood = clamp(p.mood + 2)
    return unwind(w, p)
  }
  p.mood = clamp(p.mood + (p.interests.includes(theme) ? 4 : 2))
  if (rest) {
    p.place = p.location === p.island ? '住处' : '图书馆'
    p.activity = '小睡一会儿'
    record(w, p.id, 'rest', p.activity, '先把手里的东西放下，找了个安静的角落闭目养神。')
    return
  }
  if (!p.routine.chores && p.location === p.island && roll(w, p.id, 353) < 0.2 + p.traits.order * 0.004) {
    p.routine.chores = true
    p.place = '住处'
    p.activity = pick(household, roll(w, p.id, 354))
    record(w, p.id, 'activity', '打理住处', p.activity + '。', { activity: p.activity })
    return
  }
  prepend(recent, theme, 6)
  if (weather === '小雨' && ['海边', '菜园', '码头'].includes(spec.place)) {
    p.place = '图书馆'
    p.activity = '翻阅' + theme + '书刊'
    record(w, p.id, 'activity', p.activity, '外头落起雨来，翻了几页和' + theme + '有关的书。')
  } else {
    p.place = spec.place
    if (theme === '阅读' && p.habits?.reading && p.location === p.island) return finishReading(w, p)
    if ((theme === '绘画' || theme === '摄影') && p.habits?.station && !p.routine.sketched) return sketchCard(w, p, theme)
    p.activity = roll(w, p.id, 355) < 0.5 ? spec.off : distractions[theme]
    const e = record(w, p.id, 'activity', '留点空闲', p.activity + '。', { activity: p.activity })
    if (!familiar && !p.inspiration && roll(w, p.id, 352) < 0.28) inspire(p, theme, e, 22)
  }
}

import { arrangeHome, roomTheme } from './residence.js'
import { eveningMail } from './letters.js'
import { createPiece, taskReason } from './creations.js'
import { themes, surnames, names, sites, demoAnswers, questions, wares, islandNames } from './catalog.js'
export const VERSION = 4
const day = 1440
export const clamp = (a, l = 0, h = 100) => Math.max(l, Math.min(h, a))
export const mod = (n, m) => ((n % m) + m) % m
export const pad = (n) => String(n).padStart(2, '0')
export const hm = (m) => pad(Math.floor(mod(m, day) / 60)) + ':' + pad(Math.floor(mod(m, 60)))
export const dateAt = (w, min = w.min) =>
  new Date(Date.parse(w.cp.date + 'T00:00:00Z') + (1 + Math.floor(min / day)) * 86400000)
    .toISOString()
    .slice(0, 10)
export const nowDate = () => {
  const d = new Date()
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
}
export const curTheme = (p) => themes[p.interest]
export const tickTime = (w, at) =>
  Math.floor(at / day) === Math.floor(w.min / day) ? hm(at) : dateAt(w, at).slice(5) + ' ' + hm(at)
export const stamp = (w, at) => dateAt(w, at) + ' ' + hm(at)
export const worldName = (w) => w.cp.name + ' · ' + w.name
export const personName = (w, id) =>
  id === -1 ? 'Myself' : id === 0 ? worldName(w) : w.people[id]?.name || '岛民'
export const dayPhase = (w) => {
  const hr = mod(w.min, day) / 60
  return hr < 5 || hr >= 20 ? 'night' : hr < 7 ? 'dawn' : hr >= 16.5 ? 'dusk' : 'day'
}
export const season = (w) => ['冬', '春', '夏', '秋'][Math.floor((+dateAt(w).slice(5, 7) % 12) / 3)]
export function mix(a, b = 0, c = 0) {
  let n = (a ^ Math.imul(b, 0x9e3779b9) ^ Math.imul(c, 0x85ebca6b)) | 0
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return (n ^ (n >>> 16)) >>> 0
}
export function startSeed() {
  const x = new Uint32Array(1)
  if (globalThis.crypto?.getRandomValues) return crypto.getRandomValues(x)[0]
  return Math.floor(Math.random() * 4294967296)
}
export const roll = (w, a = 0, b = 0) => mix(w.seed, a, b) / 4294967296
export function climate(w) {
  const r = Math.floor(roll(w, Math.floor(w.min / 240), 511) * 100)
  return r < 12 ? '薄雾' : r < 33 ? (season(w) === '冬' ? '飘雪' : '微雨') : r < 62 ? '多云' : '晴'
}
function choose(list, key) {
  return list[mod(key, list.length)]
}
export const habitItems = [
  '红色船漆',
  '手绘海图',
  '一包种子',
  '深蓝色磁带',
  '灯塔明信片',
  '黄铜齿轮',
  '一块海盐面包',
  '手绘海图',
]
export const roomVariants = ['木工室', '观星台', '种子屋', '录音间', '写作室', '实验室', '试吃间', '制图室']
export function originId(cp) {
  return JSON.stringify([cp.name, cp.date, cp.answers, cp.likes, cp.coat, cp.hair, cp.skin, cp.sample])
}
export function greeting(w) {
  const p = w.people[0],
    t = curTheme(p)
  if (w.boat.state === 'wait') return '那艘小红船还缺一颗黄铜铆钉。今晚我在对岸，欢迎来敲门。'
  return '今天把工作台搬到了窗边。最近想做' + t.object + '，有空来坐坐？'
}
const small = (arr, x, n = 12) => {
  arr.unshift(x)
  if (arr.length > n) arr.length = n
  return x
}
const likes = [
  /船|木|模型|拼装|手工|机械/,
  /星|天文|太空|宇宙|物理/,
  /植物|花|自然|树|动物/,
  /唱|歌|音乐|听|声|弹琴/,
  /文|书|画|漫画|阅读|诗|小说/,
  /软件|研究|科技|程序|代码|数学|算法|开发|AI|电脑|编程/i,
  /烤|面包|吃|饭|烹饪|美食/,
  /旅行|走|地理|地图|航海|探险/,
]
function personality(cp) {
  const material = cp.answers.join(' ')
  const weights = likes.map(
    (rx, i) => cp.answers.reduce((n, t) => n + (rx.test(t) ? 1 : 0), 0) + (cp.likes.includes(i) ? 4 : 0),
  )
  const top = Math.max(...weights)
  return {
    interest: top ? weights.indexOf(top) : 4,
    social: /伙伴|朋友|请教|大家|一起/.test(material) ? 70 : 42,
    curious: /研究|为什么|试|好奇|了解/.test(material) ? 76 : 53,
    traits: weights,
  }
}
export function checkpoint(data) {
  let date = String(data.date || '')
  if (
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) !== date ||
    date < '1900-01-01' ||
    date > nowDate()
  )
    throw Error('请选择 1900 年至今天之间的有效日期。')
  const answers = questions.map((_, i) =>
    String(data.answers?.[i] || '')
      .trim()
      .slice(0, 270),
  )
  if (!answers.some(Boolean)) throw Error('至少留下一段你确认的经历，或从示例岛开始。')
  const likes = Array.from(new Set(data.likes || [])).filter((n) => Number.isInteger(n) && !!themes[n])
  return Object.freeze({
    name:
      String(data.name || '')
        .trim()
        .slice(0, 16) || '小屿',
    date,
    answers: Object.freeze(answers),
    likes: Object.freeze(likes),
    coat: clamp(Number(data.coat) || 0, 0, 7),
    hair: clamp(Number(data.hair) || 0, 0, 4),
    skin: clamp(Number(data.skin) || 0, 0, 3),
    sample: !!data.sample,
  })
}
export const sampleCP = () =>
  checkpoint({
    name: '小屿',
    date: '2025-05-16',
    answers: demoAnswers,
    likes: [0, 1],
    coat: 1,
    hair: 0,
    sample: true,
  })
function population(cp, count, seed) {
  const primary = personality(cp)
  const humans = []
  for (let i = 0; i < count; i++) {
    const key = mix(seed, i, 229)
    const f = i ? key % themes.length : primary.interest
    const name = i
      ? ['', '夏禾', '陆遥', '闻烛', '陶宁', '阿澈', '南星', '秋桐'][i] ||
        surnames[(i * 7 + 1) % surnames.length] + names[i % names.length]
      : cp.name
    humans.push({
      i,
      name,
      coat: i ? key % 8 : cp.coat,
      hair: i ? (key >>> 6) % 5 : cp.hair,
      skin: i ? (key >>> 14) % 4 : cp.skin,
      interest: f,
      social: i ? 20 + (key % 78) : primary.social,
      curious: i ? 20 + ((key >>> 8) % 75) : primary.curious,
      energy: 76,
      mood: 60,
      hunger: 22,
      lonely: 22,
      cash: i ? 15 + (key % 22) : 26,
      place: 'neighbor',
      activity: '整理房间',
      why: '新的一天',
      work: 0,
      done: 0,
      rest: 0,
      active: 0,
      trust: i ? 0 : 1,
      bonds: [],
      memo: [],
      decor: [],
      diary: [],
      portrait: 0,
      visits: 0,
      meal: -1,
      kin: null,
      joins: [],
      intro: i > 0 ? true : false,
      site: '',
    })
  }
  return humans
}
function pushEvent(w, actor, verb, where, why, open = false) {
  const item = { seq: ++w.seq, at: w.min, actor, verb, place: where, why, open }
  small(w.events, item, 240)
  if (actor >= 0) small(w.people[actor].memo, item, actor === 0 ? 34 : 6)
  if (actor === 0) small(w.track, item, 160)
  return item
}
function note(w, id, body, role = id) {
  return small(w.dms, { at: w.min, id, role, body, read: role === -1 }, 150)
}
export function unreadDm(w, id) {
  return w.dms.filter(
    (d) =>
      (id === undefined || d.id === id) &&
      d.role >= 0 &&
      (d.read === false || (d.read == null && d.at > (w.readSince ?? -1))),
  ).length
}
export function markChat(w, id) {
  if (w.locked) return
  for (const d of w.dms) if (d.id === id) d.read = true
  if (id === 0) w.fresh = false
}
export function post(w, id, body, forum = '', origin = null) {
  if (id === -1 && w.locked) throw Error('此世界只能观察。')
  const a = {
    id: ++w.seq,
    at: w.min,
    author: id,
    text: body.slice(0, 420),
    forum,
    likes: [],
    comments: [],
    via: origin?.seq || 0,
  }
  return small(w.posts, a, 150)
}
function record(w, person, body) {
  small(person.diary, { at: w.min, body }, person.i === 0 ? 32 : 5)
}
export function remember(w, title, body, category = '纪念物') {
  if (!w.museum.some((x) => x.title === title && x.body === body))
    small(w.museum, { title, body, at: w.min, category }, 100)
}
export const price = (w, i) => (w.abundant ? 0 : Math.max(1, wares[i][1] + Math.floor(w.demand[i] / 3)))
export function interactItem(w, item, verb) {
  small(w.objects, { at: w.min, item, verb }, 50)
}
export function createWorld(cp = sampleCP(), opts = {}) {
  cp = checkpoint(cp)
  const seed = (opts.seed ?? startSeed()) >>> 0,
    count = clamp(Math.floor(opts.count || 64), 50, 100)
  const w = {
    version: VERSION,
    cp,
    look: { i: -1, coat: 0, hair: 0, skin: 0 },
    seed,
    name: opts.name || islandNames[0],
    min: 420,
    seq: 0,
    people: population(cp, count, seed),
    posts: [],
    dms: [],
    events: [],
    track: [],
    museum: [],
    objects: [],
    news: [],
    read: [],
    friends: [0, 1, 2, 4],
    dest: 0,
    bag: ['黄铜铆钉', '手绘海图', '一块海盐面包'],
    placed: [],
    furniture: [],
    furnSeen: false,
    cash: 21,
    clean: 0,
    focus: 0,
    workHour: -1,
    demand: wares.map(() => 0),
    abundant: !!opts.abundant,
    locked: !!opts.locked,
    lights: true,
    shares: [],
    plans: [],
    papers: [],
    cards: [],
    study: [],
    sketches: [],
    likes: [],
    visits: [],
    schedule: [],
    boat: { host: 0, state: 'wait', at: 0, post: 0 },
    latest: [],
    secrets: [],
    perm: {},
    lastAction: -100,
    studyWith: -1,
    shift: 0,
    notices: [],
    lastBroadcast: -1,
    stat: { visits: 0, interactions: 0 },
    fresh: true,
  }
  const hero = w.people[0]
  hero.place = 'other'
  const starter = cp.sample && !opts.branch
  if (!starter) w.boat.state = 'absent'
  w.story = {
    type: starter ? 'skiff' : 'craft',
    need: starter ? '黄铜铆钉' : habitItems[hero.interest],
    offered: false,
    theme: hero.interest,
  }
  // Populate the first morning with fictional island activity, never with a player's interview text.
  for (let i = 8; i >= 1; i--) {
    const person = w.people[i],
      t = curTheme(person)
    const e = pushEvent(w, i, '开始了' + t.object + '的试作', t.at, '来到岛上的第一件事', true)
    const a = post(w, i, t.posts[i % 3], t.topic, e)
    a.comments.push({
      author: (i + 2) % count,
      body: '我会路过' + t.site + '，想听听你对' + t.name + '的想法。',
      at: w.min,
    })
  }
  if (starter) {
    const e = pushEvent(w, 0, '把缺了一颗铆钉的小红船带回家', 'other', '船头在码头松了，想在退潮前修好', true)
    w.boat.post = post(
      w,
      0,
      '谁有多余的黄铜铆钉？刚捡到一艘红色的小木船，船头松了。我想让它再下一次水。',
      '海岛互助',
      e,
    ).id
    w.boat.at = w.min
    advance(w, 630)
    post(w, 0, '晚上我在家修船。有人路过的话，敲门就好。', '', e)
    hero.place = 'other'
    hero.activity = '修理红色木船'
    hero.why = '想赶在下一次涨潮前下水'
    pushEvent(w, 0, hero.activity, 'other', hero.why)
  } else {
    const before = curTheme(hero)
    const e = pushEvent(w, 0, '准备做' + before.object, before.at, '记得小时候好奇的事', true)
    post(
      w,
      0,
      '我刚搬到对岸。有人知道哪里能找到' + w.story.need + '吗？在试做' + before.object + '。',
      before.topic,
      e,
    )
    advance(w, 630)
    if (!hero.intro && hero.done < 1 && hero.work >= 4)
      post(w, 0, '今天的工作还差一点。' + before.posts[0], before.topic)
  }
  note(w, 0, greeting(w))
  news(w, true)
  return w
}
export function fork(w, number, seed) {
  const cp = checkpoint(w.cp)
  const line = createWorld(cp, {
    name: islandNames[number % islandNames.length],
    count: w.people.length,
    abundant: w.abundant,
    seed,
    branch: true,
    locked: w.locked,
  })
  return line
}
export const isSleeping = (p) => p.activity === '睡觉'
function reviseRelation(a, b, n) {
  let r = a.bonds.find((x) => x.id === b.i)
  if (!r) {
    r = { id: b.i, close: 0, why: '' }
    small(a.bonds, r, 10)
  }
  r.close = clamp(r.close + n, -40, 96)
  r.why = n > 0 ? '聊到共同的话题' : '对这件事看法不同'
  return r
}
function connect(w, a, b) {
  if (!b || a.i === b.i || isSleeping(b)) return
  const same = a.interest === b.interest
  const seed = mix(w.seed + a.i, w.min, b.i)
  const nice = same || seed % 12 > 2
  const one = reviseRelation(a, b, nice ? 8 : -5)
  reviseRelation(b, a, nice ? 6 : -3)
  if (one.close >= 50 && a.kin === null && b.kin === null && Math.floor(w.min / day) > 12 && seed % 6 === 0) {
    a.kin = b.i
    b.kin = a.i
    const e = pushEvent(w, a.i, '和' + b.name + '约定一起生活', a.place, '日复一日的陪伴', true)
    post(w, a.i, '从今天开始，家里多摆了一套餐具。谢谢你，' + b.name + '。', '岛屿来信', e)
  }
  const t = curTheme(b)
  a.lonely = clamp(a.lonely - 46)
  b.lonely = clamp(b.lonely - 20)
  const meeting = nice ? '与' + b.name + '聊起' + t.name : '与' + b.name + '对' + t.name + '起了争执'
  a.mood = clamp(a.mood + (nice ? 6 : -7))
  if (!a.i || !b.i || seed % 12 === 0) {
    const ev = pushEvent(w, a.i, meeting, a.place, '两个人恰好在' + sites[a.place], true)
    record(w, b, (nice ? '聊得很投机。' : '其实我只是想换个角度。') + a.name + '今天提到了' + t.name + '。')
    if (seed % 3 === 0) post(w, a.i, meeting + '。还有件事想弄明白，' + t.idea + '？', t.topic, ev)
  }
  if (nice && !same && a.curious > 44 && seed % 10 < 2 && a.work <= 1) {
    a.interest = b.interest
    pushEvent(w, a.i, '开始留意' + t.name, a.place, '受' + b.name + '影响')
  }
}
const weatherOutside = new Set(['park', 'bay', 'hill'])
function hour(w) {
  const h = Math.floor(mod(w.min, day) / 60),
    d = Math.floor(w.min / day),
    rain = ['微雨', '飘雪'].includes(climate(w))
  const spots = new Map()
  if (d > 0) w.fresh = false
  if (h === 0) {
    w.demand = w.demand.map((x) => Math.max(0, x - 2))
    if (d && d % 7 === 0) post(w, 1, '今天是第 ' + d / 7 + ' 次灯会了。晚上来回声港放一盏灯吗？', '岛屿来信')
  }
  for (const p of w.people) {
    const key = mix(w.seed, w.min, p.i),
      t = curTheme(p),
      id = p.i,
      own = id ? 'neighbor' : 'other'
    const prev = p.activity,
      old = p.place
    let verb,
      place,
      why,
      share = false,
      energy = -5
    p.hunger = clamp(p.hunger + 8)
    p.lonely = clamp(p.lonely + 4)
    if (id === 0 && w.visitUntil > w.min) {
      place = 'cafe'
      verb = '与另一条人生线的自己喝茶'
      why = '在共同的故乡赴约'
      energy = 3
    } else if (!id && w.boat.state === 'wait' && d === 0 && h >= 17 && h <= 19) {
      place = 'other'
      verb = '修理红色木船'
      why = '船头缺一颗铆钉'
      energy = -2
    } else if (h < 6 || (h >= 22 && key % 5 !== 0) || h === 23 || p.energy < 10) {
      place = own
      verb = '睡觉'
      why = h < 6 || h >= 22 ? '夜深了' : '累了，想休息一下'
      energy = 18
      p.hunger = clamp(p.hunger - 6)
      p.rest++
    } else if (p.hunger >= 65 || ([7, 12, 18].includes(h) && p.hunger > 32)) {
      verb = '吃一块海盐面包'
      place = rain || p.cash < 2 ? own : 'cafe'
      why = '肚子饿了'
      p.hunger = 4
      p.meal = w.min
      energy = 6
      if (place === 'cafe' && !w.abundant) p.cash -= 2
    } else if (p.lonely > 78 || key % 100 < p.social / 4) {
      place = rain ? 'library' : choose(['park', 'cafe', 'town', 'bay'], key >>> 12)
      verb = '找人聊一会儿'
      why = p.lonely > 78 ? '好久没和朋友说话了' : '想听听别人的近况'
    } else if (p.mood < 32 || p.energy < 28) {
      verb = '读旧日记'
      place = own
      why = '需要独处'
      p.mood = clamp(p.mood + 13)
      energy = 8
    } else if ((!w.abundant && p.cash < 6) || key % 9 === 0) {
      place = choose(['workshop', 'cafe', 'radio'], key >>> 2)
      verb = '帮忙值班'
      why = '攒些钱布置房间'
      p.cash += 5
      energy = -7
    } else if (key % 7 === 0) {
      place = choose(['hill', 'park', 'library', 'bay'], key >>> 5)
      verb = '散步，寻找灵感'
      why = '想换个环境'
      p.mood = clamp(p.mood + 7)
    } else {
      place = (key >>> 8) % 3 ? t.at : own
      verb = t.verbs[p.work % t.verbs.length]
      why = taskReason(p)
      p.work++
      energy = -8
      if (p.work >= 6 + (p.done % 3)) {
        verb = '完成了' + t.object
        share = true
        p.work = 0
        p.done++
        p.mood = clamp(p.mood + 17)
        if (!p.decor.includes(p.interest)) small(p.decor, p.interest, 5)
      }
    }
    if (weatherOutside.has(place) && rain) {
      place = key % 2 ? own : 'library'
      why = '外面' + climate(w) + '，改在屋里'
      if (verb.startsWith('散步')) verb = '翻阅地图'
    }
    p.place = place
    p.activity = verb
    p.why = why
    p.active++
    p.energy = clamp(p.energy + energy)
    p.mood = clamp(p.mood + (key % 7) - 3, 12, 98)
    const publicSpace = !['other', 'neighbor'].includes(place)
    if (publicSpace) {
      if (!spots.has(place)) spots.set(place, [])
      spots.get(place).push(p)
    }
    if ((!id || share || key % 9 === 0 || t.verbs.includes(verb)) && prev !== verb) {
      const e = pushEvent(w, id, verb, place, why, publicSpace || share)
      if (share) {
        const item = createPiece(w, p, e, mix)
        if (id === 0 || key % 6 === 0) {
          const msg = post(
            w,
            id,
            '给' + t.object + '取了个名字，《' + item.title + '》。' + item.letter,
            t.topic,
            e,
          )
          item.post = msg.id
          msg.piece = item.key
          msg.theme = p.interest
        }
        if (!id) remember(w, item.title, t.object + '，完成于' + dateAt(w) + '。' + item.letter, '分身作品')
      }
    }
    if (share && (key >>> 8) % 7 === 0 && p.curious >= 45)
      p.interest = (p.interest + 1 + (key % 7)) % themes.length
    if (h === 21) {
      if (id === 0) eveningMail(w, p, d, mix)
      record(w, p, '这几天我一直在想' + t.idea + '。' + (p.mood < 50 ? '今天有点累。' : '我想再多试一次。'))
      if (id === 0 && w.stat.visits > 1 && d % 4 === 3)
        post(w, 0, '有个熟悉的邻居总在事情发生前出现。有没有人记过岛上的钟什么时候停过？', '岛外猜想')
    }
    if (place === own && !isSleeping(p)) {
      const change = arrangeHome(p, w.min, key)
      if (change) pushEvent(w, id, change.verb, own, change.why)
    }
    if (old !== place || isSleeping(p)) delete w.perm[id]
  }
  for (const arr of spots.values()) {
    arr.sort((a, b) => mix(w.seed, a.i, w.min) - mix(w.seed, b.i, w.min))
    for (let i = 0; i + 1 < arr.length; i += 2) connect(w, arr[i], arr[i + 1])
  }
  if (w.boat.state === 'wait' && w.min >= day + 600) {
    w.boat.state = 'self'
    const hero = w.people[0]
    hero.activity = '给小红船试水'
    hero.place = 'bay'
    hero.why = '修好的船该下水了'
    delete w.perm[0]
    note(w, 0, '我用旧钟里的铜丝把船修好了。涨潮的时候，来码头看看吧。')
    const ev = pushEvent(w, 0, '用铜丝修好小红船', 'workshop', '从废弃的旧钟里取出了铜丝', true)
    post(w, 0, '昨天等的铆钉一直没找到。我拆了一只旧钟，里面的铜丝刚合适。小船已经能漂起来了。', '手工坊', ev)
    remember(w, '小红船', '他用旧钟的铜丝把帆船修好了。', '分身作品')
  }
  // Residents react to public posts only. Private mail and interview answers never enter the feed.
  const p = w.people[mix(w.seed, w.min, 11) % w.people.length],
    t = curTheme(p)
  if (!isSleeping(p) && h % 2 === 0) {
    const next = t.posts.find((text) => !w.posts.slice(0, 65).some((x) => x.text.includes(text)))
    if (next) post(w, p.i, next, t.topic)
  }
  const candidate = w.posts.find(
    (x) => x.author !== p.i && x.comments.length < 4 && (x.forum === t.topic || x.author === -1),
  )
  if (candidate && !isSleeping(p) && !candidate.comments.some((x) => x.author === p.i)) {
    candidate.comments.push({
      author: p.i,
      body: choose(
        ['下次来' + t.site + '聊聊？', '让我想到了' + t.name + '。', '这个可以慢慢来。', '我把这条记下了。'],
        w.min / 60 + p.i,
      ),
      at: w.min,
    })
    if (!candidate.likes.includes(p.i)) candidate.likes.push(p.i)
  }
  for (const a of w.schedule.filter((a) => a.at <= w.min))
    note(w, a.id, '早上好，刚刚看见你的消息。我准备去' + curTheme(w.people[a.id]).site + '看看。')
  w.schedule = w.schedule.filter((a) => a.at > w.min)
  if (h === 8 || h === 19) news(w)
}
export function news(w, preview = false) {
  const prev = w.lastBroadcast
  const stories = w.posts
    .filter((x) => x.id > prev && x.author >= 0 && x.forum)
    .slice(0, 4)
    .map((x) => ({
      id: x.id,
      author: x.author,
      headline: personName(w, x.author) + ' · ' + x.forum,
      text: x.text,
      at: x.at,
      icon: /木船|红船|铆钉|下水/.test(x.text) ? 0 : (x.theme ?? w.people[x.author].interest),
    }))
  if (!stories.length && !(preview && w.boat.state === 'wait')) return
  if (preview && w.boat.state === 'wait') {
    const x = w.posts.find((a) => a.id === w.boat.post)
    if (x)
      stories.unshift({ id: x.id, author: 0, headline: '寻物启事 · 小红船', text: x.text, at: x.at, icon: 0 })
  }
  const issue = {
    seq: ++w.seq,
    at: w.min,
    title: preview ? '港口快讯' : mod(w.min, day) < 720 ? '群岛早间' : '岛屿晚报',
    stories: stories.filter((x, i, a) => a.findIndex((b) => b.id === x.id) === i),
    weather: climate(w),
  }
  w.lastBroadcast = w.seq
  small(w.news, issue, 20)
}
export function advance(w, minutes) {
  const m = clamp(Math.floor(minutes), 0, day * 30)
  if (!m || !Number.isFinite(m)) return 0
  const end = w.min + m
  while (w.min < end) {
    const full = (Math.floor(w.min / 60) + 1) * 60
    const visitEnd = w.visitUntil > w.min ? w.visitUntil : Infinity
    w.min = Math.min(full, visitEnd, end)
    if (w.min === visitEnd) {
      const p = w.people[0]
      p.place = 'other'
      p.activity = '给日记添了一页'
      p.why = '从回声港送走了远道而来的客人'
      pushEvent(w, 0, p.activity, 'other', p.why)
      w.meeting = null
      w.visitUntil = 0
    }
    if (w.min === full) hour(w)
  }
  w.min = end
  return m
}
export function recover(w, last, now, enabled = true) {
  if (!enabled || !Number.isFinite(last) || now <= last) return { passed: 0, used: 0 }
  const passed = Math.floor((now - last) / 60000)
  return { passed, used: advance(w, passed) }
}

export function tell(w, id, body) {
  if (w.locked) throw Error('此世界只能观察。')
  const p = w.people[id]
  if (!p) throw Error('找不到这位居民')
  if (!body.trim()) return ''
  body = body.trim().slice(0, 300)
  note(w, id, body, -1)
  const t = curTheme(p)
  const h = mod(w.min, 1440)
  const prev = p.memo[0]
  const interest = themes.find((x) => body.includes(x.name))
  let r
  if (isSleeping(p)) {
    r = '对方已休息，留了一张晚安便条。醒来再联系吧。'
    w.schedule = w.schedule.filter((a) => a.id !== id)
    w.schedule.push({ id, at: (Math.floor(w.min / 1440) + (h > 720 ? 1 : 0)) * 1440 + 420 })
  } else if (!id && w.story?.type === 'craft' && /你的手作|缺什么|需要什么/.test(body)) {
    r = w.story.offered
      ? '材料已经收到了，谢谢你还记得。'
      : '我正在找' + w.story.need + '。准备试做' + themes[w.story.theme].object + '。'
  } else if (/在哪|哪里|找你|去看|拜访|几点|地点|来玩/.test(body)) {
    r =
      '我在' +
      sites[p.place] +
      '，正' +
      p.activity +
      '。' +
      (p.place === 'other' ? '到门口敲一下吧。' : '出发前记得再确认一下我的位置。')
  } else if (!id && w.boat.state !== 'absent' && /铆钉|木船|红船|修船/.test(body)) {
    r =
      w.boat.state === 'wait'
        ? '船头的木片快散了。要是你手上有黄铜铆钉，来找我时打开背包送给我吧。'
        : w.boat.state === 'self'
          ? '已经修好了。我把旧钟里的铜丝缠在船头，刚好合适。'
          : '你带来的铆钉很合适。下回一起去码头看船？'
  } else if (/布置|房间|摆设|搬家|家具/.test(body)) {
    const room = roomTheme(p)
    r = p.corner
      ? '做完《' + p.corner.title + '》以后，我给自己辟了一间' + room.name + '。' + room.seat
      : room.seat
  } else if (/秘密|书架|书柜|地下|阁楼/.test(body)) {
    r =
      p.trust >= 4
        ? '有些旧东西藏在书柜后面。等我在家时，当面问问我。'
        : '那是我一个人待着的地方。等我们再熟一点吧。'
  } else if (/心情|怎么了|最近|还好|忙什么/.test(body)) {
    r = (p.mood > 55 ? '最近心情还不错。' : '今天想慢一点。') + '正在' + p.activity + '。' + p.why + '。'
  } else if (/新闻|故事|上次|今天|昨天|后来/.test(body) && prev) {
    r = '有件事让我记住了' + sites[prev.place] + '。' + prev.verb + '。' + prev.why + '。'
  } else if (/你是谁|造物主|模拟|世界线|上帝/.test(body)) {
    r = '有时我觉得这座岛有一双看不见的眼睛。你有没有发现，有些钟会一起停下来？'
  } else if (/学习|读书|自习|复习/.test(body)) {
    r = '我可以陪你看一会儿书。我在想，' + t.idea + '？'
  } else if (!id && /以前|从前|过去|那年|小时候|当时|梦想|童年|怎么想的|你记得/.test(body)) {
    const which = /小时候|童年|秘密/.test(body)
      ? [1, 0, 9]
      : /梦想|遗憾/.test(body)
        ? [6, 8, 2]
        : [0, 3, 4, 5, 8, 9]
    const found = which.filter((i) => w.cp.answers[i])
    const rem = w.cp.answers[found[mod(w.dms.length, found.length || 1)]]
    r = rem
      ? '那时我记下过一句话：“' + rem.slice(0, 170) + '” 现在再想想，会想到' + curTheme(p).name + '。'
      : '那段日子，我想不起足够具体的事了。'
  } else if (/谢谢|晚安|再见|下次/.test(body)) {
    r = choose(['下次见。还记得去看海。', '回家路上慢一点。', '愿你今晚做个好梦。'], w.seq + id)
  } else if (interest) {
    r =
      interest.key === t.key
        ? '你也喜欢' + t.name + '？' + choose(t.posts, w.dms.length)
        : '我还不太熟悉' + interest.name + '。你会从哪一步开始？'
  } else {
    r = choose(
      [
        t.posts[w.dms.length % 3],
        '我正打算去' + t.site + '，你今天过得怎样？',
        '我想做' + t.object + '。你会愿意试一下第一版吗？',
        '我一直好奇，' + t.idea + '？',
        '刚才在想一件事。' + p.why + '。',
      ],
      w.dms.length + id * 7 + w.seq,
    )
  }
  if (!isSleeping(p)) {
    if (w.min - (p.lastTalk ?? -120) >= 30) {
      p.trust = clamp(p.trust + 1)
      p.lastTalk = w.min
    }
    note(w, id, r)
  }
  if (!w.friends.includes(id)) w.friends.push(id)
  w.stat.interactions++
  return r
}
export function visit(w, id = 0) {
  if (w.locked) return { yes: false, text: '此世界只允许观察。' }
  const p = w.people[id],
    home = id ? 'neighbor' : 'other'
  if (p.place !== home)
    return {
      yes: false,
      text: '屋里静悄悄的。' + p.name + '最近在' + sites[p.place] + '，正' + p.activity + '。',
      where: p.place,
    }
  if (isSleeping(p)) return { yes: false, text: '灯已经关了。他在睡觉。明天再来吧。' }
  const known = w.perm[id]?.house
  if (
    !known &&
    (p.mood < 26 || roll(w, Math.floor(w.min / 60), id + 725) < 0.13) &&
    !(w.boat.state === 'wait' && !id && w.min < 1200)
  ) {
    return { yes: false, text: '“对不起，今天我想独处。过一会儿在街角见吧。”' }
  }
  if (!known) {
    p.trust = clamp(p.trust + 1)
    p.visits++
    w.stat.visits++
    pushEvent(w, id, '邀请邻居进屋', home, '有人敲门')
  }
  w.perm[id] = { house: true, secret: !!w.perm[id]?.secret }
  if (!w.visits.includes(id)) w.visits.push(id)
  return { yes: true, text: known ? '“门开着，进来吧！”' : '“请进，我把东西都摊开了，小心别绊到。”' }
}
export function askSecret(w, id = 0) {
  if (w.locked) return false
  const p = w.people[id]
  if (!w.perm[id]?.house || isSleeping(p) || p.place !== (id ? 'neighbor' : 'other')) return false
  if (p.trust < 4) return false
  w.perm[id].secret = true
  pushEvent(w, id, '打开了书柜暗门', p.place, '逐渐熟悉了常来拜访的邻居')
  return true
}
export function give(w, id, index) {
  if (w.locked) return ''
  const item = w.bag[index],
    p = w.people[id]
  if (item == null || !p || isSleeping(p)) return ''
  w.bag.splice(index, 1)
  p.trust = clamp(p.trust + 2)
  p.mood = clamp(p.mood + 9)
  interactItem(w, item, '送给了' + p.name)
  let msg = '谢谢你送的' + item + '。我会记得今天的。'
  if (!id && item === '黄铜铆钉' && w.boat.state === 'wait') {
    w.boat.state = 'friend'
    p.activity = '给小红船取名字'
    p.why = '木片钉牢了，趁着退潮去试航'
    w.fresh = false
    msg = '这颗铆钉合适！我给它取名叫“第二次出发”。来码头一起看船吧。'
    const e = pushEvent(w, id, '用邻居送的铆钉修好了船', 'bay', '船头重新固定了', true)
    post(w, 0, '小红船下水了！一位邻居送来一颗黄铜铆钉。我把它命名为“第二次出发”。', '海岛互助', e)
    remember(w, '第二次出发', '一颗黄铜铆钉让小红船回到了海上。', '共同经历')
    news(w, true)
  } else if (id === 0 && !w.story?.offered && w.story?.type === 'craft' && item === w.story.need) {
    w.story.offered = true
    const t = themes[w.story.theme]
    small(p.joins, { item, at: w.min }, 10)
    msg = '真的找到了！我会把它用在' + t.object + '上，做完给你留一份。'
    const ev = pushEvent(w, 0, '收到制作材料' + item, p.place, '邻居带来的礼物', true)
    post(w, 0, '谢谢邻居带来的' + item + '！' + t.posts[1], t.topic, ev)
    if (!p.decor.includes(w.story.theme)) p.decor.unshift(w.story.theme)
    remember(w, '送去的' + item, '对岸房间里又多了一样东西。', '共同经历')
  } else {
    small(p.joins, { item, at: w.min }, 10)
    pushEvent(w, id, '收到了' + item, p.place, '来自一位邻居的礼物')
  }
  note(w, id, msg)
  if (!w.friends.includes(id)) w.friends.push(id)
  return msg
}
export function buy(w, i, where = '从港口买入') {
  if (w.locked || !wares[i] || w.cash < price(w, i) || w.bag.length >= 36) return false
  w.cash -= price(w, i)
  w.demand[i]++
  w.bag.push(wares[i][0])
  interactItem(w, wares[i][0], where)
  return true
}
export function checkTask(w, task) {
  if (w.locked) return false
  if (w.workHour === Math.floor(w.min / 60)) return false
  w.workHour = Math.floor(w.min / 60)
  if (!w.abundant) w.cash += 4
  interactItem(w, task, '港口帮工')
  return true
}
export function replyPost(w, id, body) {
  const entry = w.posts.find((a) => a.id === id)
  if (w.locked || !entry || !body.trim() || entry.comments.length >= 36) return false
  entry.comments.push({ author: -1, body: body.trim().slice(0, 300), at: w.min })
  w.stat.interactions++
  if (entry.author >= 0 && entry.comments.length <= 34 && !isSleeping(w.people[entry.author])) {
    const p = w.people[entry.author]
    entry.comments.push({
      author: entry.author,
      at: w.min,
      body:
        entry.id === w.boat.post
          ? w.boat.state === 'wait'
            ? '一颗小小的黄铜铆钉就够了。谢谢！'
            : '已经修好啦。'
          : choose(
              [
                '谢谢你来留言！',
                '我在想，' + curTheme(p).idea + '？',
                '我会记下这个想法。',
                '我们在' + sites[p.place] + '碰个面吧。',
              ],
              w.stat.interactions,
            ),
    })
  }
  return true
}
export function insertShare(w, from, object) {
  if (w.locked || w.shares.length > 49 || !object) return false
  small(w.shares, { from: from.name, at: w.min, title: object.title, body: object.body }, 50)
  remember(w, object.title + ' · 从' + from.name + '带回', object.body, '跨岛交换')
  return true
}
export function lock(w) {
  if (w.locked) return
  w.locked = true
  pushEvent(w, -1, '封存了世界法则', 'museum', '今后只能旁观')
}
export function working(w, id) {
  const p = w.people[id]
  return p ? sites[p.place] + ' · ' + p.activity : ''
}
export function stepName(w) {
  return '第 ' + (1 + Math.floor(w.min / 1440)) + ' 天'
}
export function nextHour(w, h) {
  const d = mod(w.min, day)
  return h * 60 > d ? h * 60 - d : day + h * 60 - d
}

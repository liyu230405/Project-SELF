import { roomTheme } from './residence.js'
import { sites } from './catalog.js'

export const furniture = {
  desk: [3.05, 1.3, '书桌电脑'],
  bed: [2.12, 3.12, '木床'],
  tv: [1.99, 0.94, '岛屿电视台'],
  shelf: [2.68, 0.85, '旧书柜'],
  exit: [1.84, 0.35, '出门'],
  attic: [1.18, 0.65, '阁楼梯'],
  lamp: [0.56, 0.56, '落地灯'],
  plant: [0.67, 0.67, '龟背竹'],
  rug: [3.7, 2.3, '地毯'],
  chest: [1.45, 0.72, '收藏箱'],
  radio: [1.29, 0.67, '收音机'],
  seat: [1.35, 1.29, '扶手椅'],
  photo: [1, 0.35, '相片墙'],
  journal: [1.4, 0.87, '旧手札'],
  window: [2.4, 0.28, '看海'],
  back: [1.74, 0.35, '返回'],
  box: [2.8, 1.27, '木工台'],
  case: [1.92, 0.9, '展柜'],
  coffee: [1.55, 1.55, '茶桌'],
  clock: [0.65, 0.64, '摆钟'],
  binoculars: [1.1, 1.1, '望远镜'],
  passage: [1.2, 0.36, '暗门'],
  drawing: [1.1, 0.85, '画板'],
  game: [1.55, 0.93, '游戏机'],
  tablet: [1.8, 0.96, '阅读器'],
  server: [1.24, 0.84, '小服务器'],
  laptop: [1.84, 1, '笔记本'],
  gift: [0.76, 0.76, '礼物'],
}
export const movable = [
  'desk',
  'bed',
  'tv',
  'plant',
  'lamp',
  'rug',
  'seat',
  'chest',
  'radio',
  'game',
  'clock',
]
const F = (id, x, z, rot = 0, label = '', key = id) => ({
  id,
  x,
  z,
  rot,
  label: label || furniture[id]?.[2] || sites[id],
  key,
  w: furniture[id]?.[0] || 1,
  d: furniture[id]?.[1] || 1,
})
export const starter = () => [
  F('shelf', -4.69, -4.0),
  F('window', -0.92, -4.32),
  F('desk', -0.61, -3.16),
  F('bed', 4.7, -2.46),
  F('attic', 2.23, -4.03),
  F('tv', -5.64, -0.67, 1),
  F('radio', -5.79, 1.47, 1),
  F('lamp', -3.7, 2.56),
  F('plant', -2.72, -3.5),
  F('chest', 4.78, 2.6),
  F('seat', -2.49, 2.46),
  F('rug', -0.46, 0),
  F('exit', 0.36, 4.26),
  { ...F('mailbox', -1.38, 3.74, 2, '信箱'), w: 0.62, d: 0.57 },
]
const attic = () => [
  F('back', 0.5, 4.22, 0, '下楼'),
  F('case', -3.92, -3.38, 0, '我的收藏'),
  F('journal', -0.5, -3.4),
  F('binoculars', 3.27, -3.36),
  F('photo', -4.1, -4.15),
  F('lamp', -5.6, -0.7),
  F('plant', 5.46, -1.23),
  F('seat', -2.92, 1.48),
  F('drawing', 2.35, 0.52),
  F('chest', 4.59, 2.86),
  F('rug', -0.4, 0.1),
]
const secret = () => [
  F('back', 0.5, 4.22, 0, '穿过暗门'),
  F('box', -3.55, -3.23),
  F('game', -0.02, -3.27, 0, '灯号机'),
  F('server', 4.27, -3.57),
  F('radio', -5.7, -0.5, 1),
  F('laptop', 4.96, -0.86, -1),
  F('lamp', -5.24, 2.41),
  F('chest', -3.68, 2.77),
  F('rug', -0.55, -0.1),
  F('passage', 4.64, 3.96, 2, '通往床下'),
  F('seat', 2.55, 1.24),
]
const tunnel = () => [
  F('back', 0.5, 4.2, 0, '爬回床边'),
  F('passage', 0.5, -4, 0, '去书柜密室'),
  F('gift', -1.8, -1.26, 0, '遗落的铁盒'),
  F('lamp', 2.8, 0.51),
  F('chest', -4.1, 2.1),
  F('radio', -4.6, -2.35, 1),
]
// A venue entry has one label and one action for the scene, the keyboard
// picker and touch. A second potted plant has a different physical key.
const publicRoom = (name, ...entries) => [
  F('back', 0.5, 4.2, 0, '离开' + name),
  ...entries.map(([id, label, action, value], i) => ({
    ...F(id, [-3.4, -0.02, 3.51][i], [-3.35, -3.4, -3.1][i], 0, label),
    action,
    value,
  })),
  F('lamp', -5, 1.6),
  F('plant', 5.58, 0.42, 0, '盆栽', 'pot'),
  F('rug', -0.6, 0.21),
  F('seat', -3, 2.4),
]
export const publicSites = {
  library: [
    ['shelf', '岛民书架', 'readingRoom'],
    ['tablet', '自习桌', 'study'],
    ['laptop', '个人工作区', 'desktop'],
  ],
  workshop: [
    ['box', '木工台', 'workshop'],
    ['journal', '手工坊留言', 'topic', '手工坊'],
    ['server', '居民小站', 'internet'],
  ],
  museum: [
    ['case', '个人展览', 'catalog'],
    ['journal', '人生线', 'timelines'],
    ['photo', '照片墙', 'album'],
  ],
  radio: [
    ['tv', '岛屿放送', 'tv'],
    ['radio', '群岛电台', 'tuner'],
    ['desk', '节目单', 'radioArchive'],
  ],
  cafe: [
    ['coffee', '海盐面包', 'bakeShop'],
    ['journal', '店铺留言', 'topic', '岛上三餐'],
    ['radio', '收音机', 'tuner'],
  ],
  hill: [
    ['binoculars', '俯瞰港口', 'birdView'],
    ['drawing', '拍下星图', 'photoShot'],
    ['laptop', '岛内网', 'internet'],
  ],
  park: [
    ['plant', '种植台', 'garden'],
    ['journal', '种子交换', 'topic', '种子交换'],
    ['chest', '园艺用品', 'garden'],
  ],
}
export function interiors(w, scene, host = 0, guest = false) {
  let objs
  if (scene === 'home') {
    objs = starter()
    for (const transform of w.furniture) {
      const obj = objs.find((o) => o.id === transform.id)
      if (obj && movable.includes(obj.id))
        Object.assign(obj, { x: transform.x, z: transform.z, rot: transform.rot })
    }
  } else if (scene === 'other' || scene === 'neighbor') {
    objs = starter().filter((o) => o.id !== 'mailbox')
    const p = w.people[host] || w.people[0]
    const personal = roomTheme(p).side
    if (personal === 1) {
      Object.assign(
        objs.find((x) => x.id === 'seat'),
        { x: -2.4, z: 0.45, rot: 1 },
      )
      Object.assign(
        objs.find((x) => x.id === 'lamp'),
        { x: -3.8, z: 0.4 },
      )
    } else if (personal === 2) {
      Object.assign(
        objs.find((x) => x.id === 'seat'),
        { x: 2.81, z: 0.3, rot: 3 },
      )
      Object.assign(
        objs.find((x) => x.id === 'lamp'),
        { x: 3.93, z: 0.45 },
      )
    }
    if (p.decor.length > 0) objs.push(F('case', 2.29, 2.98, 0, '他的作品'))
    if (p.decor.length > 2) objs.push(F('drawing', -3.2, -1.36, 0, '新挂的画'))
  } else if (scene === 'attic') objs = attic()
  else if (scene === 'secret' && guest) {
    const room = roomTheme(w.people[host])
    const flip = room.side === 2 ? -1 : 1
    objs = [
      F('back', 0.5, 4.2, 0, '回到房间'),
      F(room.prop, -3.45 * flip, -3.2, 0, room.label),
      F('case', 3.17 * flip, -3.04, 0, '珍藏的' + room.thing),
      F('lamp', -5.36 * flip, 0.41),
      F('seat', -3.97 * flip, 0.61, flip),
      F('chest', 4.84 * flip, 2.74, 0, '上锁的箱子'),
      F('rug', 0, 0.43),
    ]
  } else if (scene === 'secret') objs = secret()
  else if (scene === 'tunnel') objs = tunnel().filter((o) => o.id !== 'gift' || !w.secrets.includes('tin'))
  else if (publicSites[scene]) objs = publicRoom(sites[scene], ...publicSites[scene])
  else objs = starter()
  if (scene === 'museum' || scene === 'library') {
    objs.push(
      ...[-1, 1].map((x) => ({
        ...F('wallBooks', 5.931 * x, -0.25, 0, '侧墙书架', 'wallBooks' + x),
        w: 0.968,
        d: 5.648,
      })),
    )
    Object.assign(
      objs.find((x) => x.id === 'plant'),
      { x: 4.83, z: 3.27 },
    )
    Object.assign(
      objs.find((x) => x.id === 'lamp'),
      { x: -4.63, z: 1.89 },
    )
  }
  if (scene === 'park') {
    const pot = objs.find((o) => o.key === 'plant')
    pot.planted = !!w.garden
    pot.watered = !!w.garden?.watered
    pot.grown = pot.watered && Math.floor(w.min / 1440) - Math.floor(w.garden.at / 1440) >= 2
  }
  if (scene === 'cafe')
    Object.assign(
      objs.find((x) => x.id === 'plant'),
      { x: 2.95, z: 3.67 },
    )
  if (scene === 'cafe')
    objs.push(
      { ...F('bakery', 4.81, 0.52, 0, '烘焙柜台'), w: 1.95, d: 5.42 },
      { ...F('friends', -3.12, -1.86, 0, '靠窗的桌子'), w: 2.74, d: 1.41 },
    )
  if (['home', 'neighbor', 'other'].includes(scene)) {
    const hang = (id, x, y, z, w, h, label) => ({
      ...F(id, x, z, 0, label),
      w,
      d: 0.44,
      hanging: true,
      low: y - h / 2,
      high: y + h / 2,
    })
    objs.push(
      hang('wardrobe', 4.62, 2.153, 4.25, 2.64, 1.74, '衣帽架'),
      hang('wallclock', 4.76, 2.784, -4.12, 1.24, 1.25, '挂钟'),
      hang('artwork', -3.96, 2.58, 4.25, 1.92, 1.32, '门边的画'),
    )
  }
  return objs
}
function land(id, x, z, w, d, extra = {}) {
  return { ...F(id, x, z), id, x, z, w, d, key: id, ...extra }
}
export function portLayout(hostname = '对岸') {
  return [
    land('home', -10.9, -5.42, 4.5, 4.02, { label: '我的家' }),
    land('library', -5.4, -5.4, 4.4, 3.7),
    land('radio', -0.42, -5.55, 3.68, 3.4),
    land('cafe', -11, 2.24, 4.24, 3.44),
    land('museum', -5.4, 3.58, 4.6, 3.87),
    land('bay', 1.8, 1.48, 1.46, 1.22, { label: '开往' + hostname }),
    land('neighbor', 10.62, -4.09, 5.35, 4.05, { label: hostname }),
    land('workshop', 13.4, 2.3, 3.88, 3.23),
    land('hill', 7.77, 3.91, 3.63, 3.2),
    land('pier', 6.2, 1.42, 1, 1, { label: '回到主港' }),
    land('park', -1.53, -0.18, 1.28, 1.24, { label: '海滨花园' }),
    land('harbor', -0.3, 5.88, 1.56, 0.79, { label: '港口市集' }),
  ]
}
export const sideAt = (x) => (x < 4 ? 0 : 1)
export function size(o) {
  return Math.abs(o.rot || 0) % 2 ? [o.d, o.w] : [o.w, o.d]
}
function outside(x, z) {
  if (x < 3.25) {
    if (x > 1.55) return z < 0.25 || z > 2.8
    return x < -13.76 || z < -7.9 || z > 7.35
  }
  if (x > 4.82) {
    if (x < 6.27) return z < 0.25 || z > 2.8
    return x > 15.92 || z < -7.15 || z > 7.1
  }
  return true
}
export function free(objs, open, x, z, pad = 0.25, skip = '') {
  if (open ? outside(x, z) : x < -6.27 + pad || x > 6.27 - pad || z < -4.38 + pad || z > 4.38 - pad)
    return false
  return !objs.some((o) => {
    if (
      o.hanging ||
      o.key === skip ||
      o.id === 'rug' ||
      o.id === 'exit' ||
      o.id === 'back' ||
      o.id === 'window' ||
      o.id === 'pier' ||
      o.id === 'bay' ||
      o.id === 'passage' ||
      o.id === 'photo'
    )
      return false
    const [w, d] = size(o)
    return Math.abs(x - o.x) < w * 0.5 + pad && Math.abs(z - o.z) < d * 0.5 + pad
  })
}
export function pointNear(objs, open, origin, pick, radius = 1) {
  const o = pick,
    wanted = [o.x, o.z]
  let best,
    score = Infinity
  const [w, d] = o.w ? size(o) : [0, 0]
  for (let a = 0; a < 16; a++)
    for (const b of [0, 0.36, 0.7, 1, 1.5]) {
      const rot = (Math.PI * 2 * a) / 16
      const sn = Math.sin(rot),
        cs = Math.cos(rot)
      const dist = Math.min(
        Math.abs((w / 2 + radius + b) / (sn || 0.0001)),
        Math.abs((d / 2 + radius + b) / (cs || 0.0001)),
      )
      const x = wanted[0] + sn * dist,
        z = wanted[1] + cs * dist
      if (!free(objs, open, x, z, 0.28)) continue
      const back = cs < 0 && o.d && o.d > 2 && open ? 15 : 0
      const val = Math.hypot(x - origin[0], z - origin[1]) + b * 3 + back
      if (val < score) {
        score = val
        best = [x, z]
      }
    }
  return best
}
export const homeStart = [0.67, 0.66]
export const waterEnd = [
  [1.87, 1.45],
  [5.9, 1.45],
]
// Integer grid BFS with uncut corners, compressed into straight path sections.
export function pathTo(objs, open, from, to) {
  if (!to) return null
  const step = open ? 0.32 : 0.24
  const grid = (p) => p.map((v) => Math.round(v / step))
  const [sx, sz] = grid(from),
    [tx, tz] = grid(to)
  const id = (x, z) => x + z * 256
  const queue = [[sx, sz]],
    prev = new Map([[id(sx, sz), null]]),
    cache = new Map()
  function ok(x, z) {
    const key = id(x, z)
    if (!cache.has(key)) cache.set(key, free(objs, open, x * step, z * step, 0.2))
    return cache.get(key)
  }
  let end,
    curMax = Infinity
  const off = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ]
  for (let j = 0; j < queue.length && j < 10000; j++) {
    const [x, z] = queue[j]
    const delta = Math.hypot(x - tx, z - tz)
    if (delta < curMax) {
      end = [x, z]
      curMax = delta
    }
    if (delta === 0) break
    for (const [a, b] of off) {
      const nx = x + a,
        nz = z + b
      if (prev.has(id(nx, nz)) || !ok(nx, nz)) continue
      if (a && b && (!ok(x + a, z) || !ok(x, z + b))) continue
      prev.set(id(nx, nz), [x, z])
      queue.push([nx, nz])
    }
  }
  if (!end || curMax * step > 0.7) return null
  const out = []
  let p = end,
    dir = 0
  while (p) {
    const last = prev.get(id(...p))
    if (!last) break
    const k = id(p[0] - last[0], p[1] - last[1])
    if (k !== dir) out.push(p.map((a) => a * step))
    dir = k
    p = last
  }
  return out.reverse()
}
export function canPlace(objs, object, hero) {
  if (!object || !movable.includes(object.id)) return false
  const [a, b] = size(object),
    x = object.x,
    z = object.z
  if (Math.abs(x) + a * 0.5 > 6.12 || Math.abs(z) + b * 0.5 > 4.15) return false
  if (object.id === 'rug') return true
  for (const c of [hero, homeStart, [0.4, 3.65], [-4.69, -2.82], [2.23, -2.97]])
    if (c && Math.abs(x - c[0]) < a * 0.5 + 0.37 && Math.abs(z - c[1]) < b * 0.5 + 0.37) return false
  for (const o of objs) {
    if (o.hanging || o.id === object.id || o.id === 'rug') continue
    const [ow, od] = size(o)
    if (Math.abs(x - o.x) < (a + ow) / 2 + 0.06 && Math.abs(z - o.z) < (b + od) / 2 + 0.06) return false
  }
  const changed = objs.map((o) => (o.id === object.id ? object : o))
  return [object, ...changed.filter((o) => ['shelf', 'attic', 'exit', 'bed', 'desk'].includes(o.id))].every(
    (o) => {
      const to = pointNear(changed, false, homeStart, o, 0.5)
      return to && !!pathTo(changed, false, homeStart, to)
    },
  )
}
export function setFurniture(w, obj) {
  if (w.locked) throw Error('当前世界只允许观察')
  const entry = { id: obj.id, rot: ((obj.rot || 0) + 4) % 4, x: obj.x, z: obj.z }
  const index = w.furniture.findIndex((x) => x.id === obj.id)
  if (index < 0) w.furniture.push(entry)
  else w.furniture[index] = entry
}

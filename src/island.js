import { printTexture } from './prints.js'
import { venues, venueActions, waterPlant } from './venues.js'
import { roomTheme } from './residence.js'
import { furnitureIcon } from './furnish.js'
import {
  esc as e,
  $,
  ic,
  b,
  mini,
  strip,
  cap,
  hint,
  kv,
  txt,
  row,
  note,
  tabs,
  field,
  empty,
  val,
  data,
  toggle,
} from './bits.js'
import { themes, sites, wares } from './catalog.js'
import { face, symbolItem, stylePanel, changeLook } from './portal.js'
import {
  worldName,
  hm,
  stamp,
  dateAt,
  climate,
  personName,
  tickTime,
  curTheme,
  working,
  isSleeping,
  askSecret,
  give,
  buy,
  price,
  checkTask,
  remember,
  interactItem,
  stepName,
  mod,
  lock,
} from './sim.js'
import { movable } from './layout.js'
import { artworkLine } from './workshop.js'
import { meetingNow } from './cross.js'
import { apps, profileLine } from './network.js'
const lenses = [
  ['orbit', '自由旋转'],
  ['trail', '身后跟随'],
  ['eyes', '第一人称'],
  ['above', '俯瞰'],
]
const visiting = (a) => a.zone === 'other' || a.zone === 'neighbor'
const mainActions = {
  wardrobe: '换装',
  artwork: '换画',
  wallclock: '看时间',
  mailbox: '看信',
  desk: '打开电脑',
  tv: '开电视',
  bed: '休息',
  shelf: '查看书柜',
  seat: '坐下',
  attic: '上阁楼',
  exit: '出门',
  back: '返回',
  plant: '浇水',
  rug: '整理',
  lamp: '开关灯',
  chest: '打开箱子',
  radio: '听广播',
  window: '看海',
  journal: '读一读',
  photo: '回顾',
  passage: '穿过去',
  case: '看藏品',
  game: '玩一局',
  drawing: '看看画布',
  coffee: '茶歇',
  server: '逛小站',
  tablet: '自习',
  laptop: '打开电脑',
  binoculars: '看星图',
  box: '动手',
  gift: '打开',
  person: '聊聊',
  neighbor: '敲门',
  bay: '乘船',
  pier: '坐回程船',
  harbor: '逛市集',
}
export function useName(o) {
  return o?.action ? o.label : mainActions[o?.id] || '进入'
}
export const urbanPoints = [
  ['home', '我的家', 13, 23],
  ['library', '图书馆', 32, 18],
  ['radio', '放送所', 50, 23],
  ['park', '花园', 41, 43],
  ['cafe', '面包店', 13, 61],
  ['museum', '展览馆', 31, 68],
  ['harbor', '市集', 48, 79],
  ['bay', '渡口', 56, 49],
  ['neighbor', '对岸住宅', 82, 25],
  ['hill', '观星台', 75, 71],
  ['workshop', '工坊', 89, 57],
]
function selectMenu(a) {
  const verbs = {
    desk: '打开电脑',
    tv: '看电视',
    shelf: '查看书柜',
    bed: '床边',
    attic: '上阁楼',
    radio: '听广播',
    plant: '浇水',
    seat: '坐进扶手椅',
    lamp: a.w.lights ? '关灯' : '开灯',
    chest: '打开收藏箱',
    gift: '打开旧铁盒',
  }
  return a.stage.layout
    .filter((o) => o.id !== 'rug' && o.key !== 'wallBooks-1')
    .map((o) => {
      const nm = a.zone === 'home' ? verbs[o.id] || o.label : o.label
      return row(
        'use',
        nm,
        o.key,
        '',
        o.id === 'desk'
          ? 'monitor'
          : o.id === 'exit'
            ? 'home'
            : o.id === 'tv'
              ? 'tv'
              : o.id === 'radio'
                ? 'broadcast'
                : '',
      )
    })
    .join('')
}
const sceneName = (a) =>
  a.zone === 'other' || a.zone === 'neighbor'
    ? a.w.people[a.host].name + '的家'
    : a.zone === 'secret' && a.guest
      ? roomTheme(a.w.people[a.host]).name
      : sites[a.zone]
export const islandScreens = {
  ...venues,
  near(a) {
    const w = a.w
    return {
      title: sceneName(a),
      body:
        (a.zone === 'cafe' && meetingNow(w) ? row('reunion', '坐下来听听', '', '', 'tea') : '') +
        (a.stage.actors.length
          ? cap('附近') +
            a.stage.actors
              .slice(0, 6)
              .map((t) => profileLine(w, t.p.i))
              .join('')
          : '') +
        selectMenu(a),
    }
  },
  map(a) {
    const dir = urbanPoints
    return {
      title: '回声港',
      cls: 'atlas width',
      bar: mini('timelines', '群岛航线', 'branch'),
      body:
        `<div class="dockMap">
   <svg viewBox="0 0 610 365" preserveAspectRatio="none" aria-hidden="true" class="mapInk"><defs><pattern id="sea" width="56" height="33" patternUnits="userSpaceOnUse"><path d="M3 15q6 4 12 0t12 0" stroke="#82bbb5" stroke-width="1.5" fill="none"/></pattern></defs>
   <rect width="610" height="365" fill="url(#sea)"/><g fill="#e7ce97" stroke="#f9ebc7" stroke-width="7"><path d="M38 51 157 18l92 30 70-9 22 55-25 40 34 45-61 40 48 36-34 63-163 12-93-45-31-106z"/><path d="m445 44 94-4 53 108-12 95-95 76-90-39-4-116z"/></g>
   <g fill="#7ba979"><path d="m48 63 100-33 78 29-8 35-95 26-73 36zM44 169l45-20 123 24 26 41 66 45-15 42-130 14-84-40zM248 65l53-14 26 46-40 45-36-26zM451 56l71-4 38 70-60 4-54-14zM412 189l104-24 55 26-1 54-84 60-81-35z"/></g>
   <path d="M80 86l35 59 83-69 36 83 64-47-7-25m-68 65-97 6-62 76m55-67 69 80 102 22M223 151l87 20m176-63-43 66 91 27-73 48" stroke="#fcf0bf" stroke-width="10" fill="none"/>
   <path d="M308 178Q389 251 467 152" fill="none" stroke="#fff7d4" stroke-width="3" stroke-dasharray="7 5"/></svg>
   ${dir.map(([k, name, x, y]) => `<button style="left:${x}%;top:${y}%" class="placeBtn ${a.zone === k || (k === 'neighbor' && visiting(a)) ? 'here' : ''}" ${data('goPlace', k)}>${e(name)}</button>`).join('')}
  </div>` +
        strip(
          b('findPerson', '找 ' + a.w.cp.name, 0, 'minor', 'pin'),
          b('contacts', '找其他人', '', 'text', 'group'),
          b('near', '身边的东西', '', 'text', 'list'),
        ),
    }
  },
  time(a) {
    const r = a.r,
      w = a.w
    return {
      title: '岛上的时间',
      body:
        `<div class="clockface"><span>${dateAt(w)}　·　${stepName(w)}</span><strong>${hm(w.min)}</strong><span>${e(climate(w))}</span></div>` +
        (!a.readOnly
          ? tabs(
              'setSpeed',
              [
                [0, '暂停'],
                [1, '现实时间'],
                [60, '60 倍'],
                [360, '360 倍'],
              ],
              r.speed,
            ) +
            strip(
              b('skip', '1 小时后', 60, 'minor', 'fast'),
              b('skip', '明早 8 点', 1920 - mod(w.min, 1440), 'minor', 'sun'),
              b('skip', '7 天后', 10080, 'minor', 'fast'),
            )
          : note(w.locked ? '按现实时间推进' : '回到 Myself 可以调时间。')) +
        (a.readOnly ? '' : toggle('away', '离线推进，最长 30 天', r.away)) +
        row('track', w.cp.name + '的一天', '', w.people[0].activity, 'clock'),
    }
  },
  recap(a) {
    const { used, passed, events, title } = a.recap
    const how = [
      [Math.floor(used / 1440), '天'],
      [Math.floor(mod(used, 1440) / 60), '小时'],
      [used % 60, '分钟'],
    ]
      .filter(([n]) => n > 0)
      .map(([n, t]) => n + ' ' + t)
      .join(' ')
    return {
      title: (title ? '向前 ' : '离开了 ') + how,
      cls: 'paper',
      body:
        (passed > used ? hint('已按 30 天上限补算模拟生活。') : '') +
        (events.length
          ? `<ol class="timeline">${events.map((x) => `<li><time>${tickTime(a.w, x.at)}</time><div><b>${e(x.verb)}</b> <span class="whereStamp">${e(sites[x.place])}</span></div></li>`).join('')}</ol>`
          : txt(working(a.w, 0))),
      foot: strip(b('tv', '看新闻', '', 'text', 'tv'), b('close', '回到岛上', '', 'major', 'arrow')),
    }
  },
  view(a) {
    return {
      title: '镜头',
      body:
        lenses
          .map(([k, t]) =>
            row(
              'cameraMode',
              !a.stage.open && k === 'above' ? '俯视平面图' : t,
              k,
              '',
              k === 'eyes' ? 'eye' : k === 'above' ? 'map' : 'camera',
              a.stage.mode === k ? ic('check') : ic('more'),
            ),
          )
          .join('') +
        row('observe', '跟着' + a.w.cp.name, 0, working(a.w, 0), 'person') +
        row(
          'toggleObserver',
          a.watch ? (a.w.locked ? '只读世界' : '回到 Myself') : '切换到观察者',
          '',
          '',
          'eye',
        ),
      foot: strip(
        !a.stage.open && a.stage.mode !== 'above' ? b('reverseView', '转身', '', 'text', 'restart') : '',
        b('zoom', '拉远', 0.8, '', 'minus'),
        b('zoom', '拉近', 1.2, '', 'plus'),
        b('cameraMode', '复位', 'orbit', 'text', 'restart'),
      ),
    }
  },
  menu(a) {
    const w = a.w
    return {
      title: worldName(w),
      body:
        row('timelines', '人生线', '', a.r.lines.length + ' 条', 'branch') +
        row('catalog', '展览馆', '', '', 'photo') +
        row('desktop', '我的电脑', '', '', 'monitor') +
        row('time', '时间', '', stepName(w) + '　' + hm(w.min), 'clock') +
        row('view', '镜头与身份', '', a.watch ? '观察者' : 'Myself', 'eye') +
        row('look', '换装', '', '', 'person') +
        row('options', '偏好设置', '', '', 'gear') +
        row('manual', '操作', '', '', 'help') +
        row('archive', '本机存档', '', a.saveLabel, 'save'),
      foot: strip(b('toTitle', '回到标题', '', 'text', 'back'), b('close', '继续', '', 'major', 'play')),
    }
  },
  options(a) {
    const w = a.w
    return {
      title: '偏好设置',
      body:
        cap('画面') +
        tabs(
          'quality',
          [
            ['smooth', '省电'],
            ['normal', '标准'],
            ['max', '高画质'],
          ],
          a.stage.quality,
        ) +
        toggle('reduce', '减少动态', a.reduced) +
        toggle('setLabels', '显示地点和物品名', a.labels) +
        toggle('sound', '岛上声音', !a.audio.muted) +
        toggle('music', '背景音乐', a.audio.music) +
        toggle('weatherAudio', '环境声', a.audio.ambient) +
        cap('世界法则') +
        row('time', '时间与离线设置', '', '', 'clock') +
        (w.locked
          ? note('这条人生线已永久设为只读观察。')
          : row('lockConfirm', '设为永久观察世界', '', '', 'lock')) +
        hint('4.0 α2　·　本地模拟'),
      foot: b('close', '完成', '', 'major', 'check'),
    }
  },
  lockConfirm(a) {
    return {
      title: '永久限制我的权限？',
      body:
        txt(
          '这条人生线将按现实时间继续。你仍能观察和读公开动态，不能再移动物品、联系居民、改造住宅、快进或复制这条线。',
        ) +
        note('此存档内无法撤销。你可以事先保留一份独立副本。') +
        b('export', '先导出当前世界', 'one', 'text', 'download') +
        field('输入「只观察」', 'lockWord', '', '', 3),
      foot: strip(b('back', '取消'), b('lock', '封存权限', '', 'danger', 'lock')),
    }
  },
  look(a) {
    return {
      title: 'Myself',
      body: stylePanel(a.preview || a.w.look, 'changeLook'),
      foot: strip(b('back', '取消'), b('saveLook', '穿好', '', 'major', 'check')),
    }
  },
  gate(a) {
    const w = a.w,
      id = a.host,
      info = a.gate
    return {
      title: w.people[id].name + '的家',
      body: phead2(w, id) + `<p class="speechText">${e(info.text)}</p>`,
      foot: strip(
        b('dm', '发消息', id, '', 'chat'),
        info.yes
          ? b('enter', '进屋', id, 'major', 'home')
          : info.where
            ? b('findPerson', '去找他', id, 'major', 'pin')
            : b('wait', '等一小时', 60, 'major', 'clock'),
      ),
    }
  },
  talk(a, x) {
    const w = a.w,
      id = +x,
      p = w.people[id],
      t = curTheme(p)
    const message = isSleeping(p)
      ? '嘘……他睡着了。'
      : id === 0 && w.boat.state === 'wait'
        ? '这艘小红船的船头松开了。你有没有黄铜铆钉？'
        : p.trust > 3
          ? '是你啊！今天想到' + t.name + '的事，还想和你聊一会儿。'
          : t.posts[p.active % 3]
    return {
      title: personName(w, id),
      cls: 'conversation',
      body:
        `<div class="dialogueFace">${face(p)}</div><p class="speechText">${e(message)}</p>` +
        strip(
          b('profile', '近况', id, 'text', 'person'),
          b('dm', '聊聊', id, 'text', 'chat'),
          !a.readOnly ? b('gift', '送礼物', id, 'minor', 'gift') : '',
        ) +
        (visiting(a) && p.i === a.host && !a.readOnly
          ? row('askSecret', '能看看书柜后面吗？', id, '', 'book')
          : ''),
    }
  },
  secretAsk(a) {
    return {
      title: '书柜后面',
      body: txt(
        a.permission
          ? '“来。我把灯点上，你看好脚下的台阶。”'
          : '“那是我放私人物品的地方。我们再熟悉一点吧。”',
      ),
      foot: a.permission
        ? b('secretIn', '跟他进去', '', 'major', 'arrow')
        : b('back', '好', '', 'major', 'check'),
    }
  },
  roomStory(a) {
    const p = a.w.people[a.host],
      room = roomTheme(p),
      privateRoom = a.zone === 'secret'
    const work = p.works?.find((x) => x.key === p.corner?.key) || p.works?.find((x) => x.theme === room.theme)
    const record = p.corner ? stamp(a.w, p.corner.at) : ''
    const story = privateRoom ? room.detail : room.seat
    const link = privateRoom && work ? artworkLine(a, work) : ''
    return {
      title: privateRoom ? room.name : p.name + '的家',
      cls: 'paper',
      body:
        `<div class="roomSample">${privateRoom ? symbolItem(room.theme) : furnitureIcon('seat')}<div>${e(p.name)}${record ? `<time>${record}</time>` : ''}</div></div>` +
        txt('“' + story + '”') +
        (privateRoom ? txt(room.why) : '') +
        link,
      foot: strip(
        b('personSite', '看他的手记', p.i, 'text', 'book'),
        privateRoom || a.readOnly
          ? ''
          : a.w.perm[a.host]?.secret
            ? b('secretIn', '走进' + room.name, '', 'major', 'arrow')
            : b('askSecret', '书柜后有什么？', p.i, 'major', 'chat'),
      ),
    }
  },
  privateThing(a) {
    return {
      title: '私人物品',
      body: phead2(a.w, a.host) + txt('“可以看看我做过的东西，个人日记和电脑我想自己保管。”'),
      foot: strip(
        b('personSite', '看他的小站', a.host, '', 'world'),
        b('back', '放回原处', '', 'major', 'check'),
      ),
    }
  },
  closet(a) {
    return {
      title: '书柜',
      body: txt('最下面一排书里，夹着一张画着帆船的旧纸片。地板上有一道浅浅的弧形划痕。'),
      foot: strip(b('past', '看旧纸片', '', 'text', 'book'), b('secretIn', '推开书柜', '', 'major', 'hand')),
    }
  },
  rest() {
    return {
      title: '床边',
      body: txt('床沿下吹出一丝凉风。'),
      foot: strip(b('bedPass', '掀开地板', '', '', 'search'), b('rest', '睡到明早', '', 'major', 'moon')),
    }
  },
  myChest(a) {
    const w = a.w
    return {
      title: '收藏箱',
      body:
        cap('存放的物件') +
        (w.placed.map((s, i) => row('takeBack', s, i, '', 'gift', '取回')).join('') || hint('箱子空着。')) +
        cap('从背包放入') +
        (w.bag.map((s, i) => row('deposit', s, i, '', 'bag', '放入')).join('') || hint('背包是空的。')),
    }
  },
  bag(a) {
    const w = a.w
    return {
      title: '背包',
      body:
        kv('贝币', w.abundant ? '免费市集' : w.cash) +
        (w.bag.map((s, i) => row('showItem', s, i, '', 'gift')).join('') || empty('你现在两手空空。')) +
        cap('物品去向') +
        w.objects
          .slice(0, 6)
          .map((t) => kv(t.item, t.verb))
          .join(''),
      foot: strip(b('map', '港口市集', '', 'text', 'map'), b('myChest', '收藏箱', '', 'minor', 'restore')),
    }
  },
  showItem(a, i) {
    const itm = a.w.bag[+i]
    return {
      title: itm,
      body: txt(
        wares.find((x) => x[0] === itm)?.[2] ||
          (itm === '黄铜铆钉' ? '船头用的铆钉。' : '这件东西跟着你走了很远。'),
      ),
      foot: strip(
        b('deposit', '放进收藏箱', i, '', 'restore'),
        itm === '手绘海图'
          ? b('map', '展开地图', '', 'major', 'map')
          : b('pickReceiver', '送给附近的人', i, 'major', 'gift'),
      ),
    }
  },
  gift(a, x) {
    const w = a.w
    return {
      title: '送给' + personName(w, +x),
      body: w.bag.map((s, i) => row('giftNow', s, x + '-' + i, '', 'gift')).join('') || hint('背包是空的。'),
    }
  },
  pickReceiver(a, x) {
    return {
      title: '送给谁？',
      body:
        a.stage.actors
          .map((p) => row('giftNow', personName(a.w, p.p.i), p.p.i + '-' + x, '', 'person'))
          .join('') || empty('先去找一位邻居。', b('findPerson', '找' + a.w.cp.name, 0, 'link')),
    }
  },
  market(a) {
    const w = a.w
    return {
      title: '港口市集',
      body:
        kv('贝币', w.abundant ? '免费市集' : w.cash) +
        wares
          .map(([n, , desc], i) => row('buy', n, i, desc, 'gift', '<b>' + price(w, i) + ' 贝</b>'))
          .join(''),
      foot: strip(b('earn', '帮工换 4 贝币', '', 'minor', 'tool'), b('bag', '查看背包', '', 'text', 'bag')),
    }
  },
  prints(a) {
    const art = ['归港', '夏夜星座', '野花图鉴', '磁带', '旧书', '齿轮草图', '小圆面包', '岛屿海图']
    return {
      title: '门边的画',
      cls: 'paper',
      body: `<div class="printTray">${art.map((title, k) => `<button ${data('hangPrint', k)} aria-pressed="${a.stage.config?.wallPrint === k}"><img src="${printTexture(k).image.toDataURL()}" width="96" height="68" alt=""><span>${title}</span></button>`).join('')}</div>`,
    }
  },
  furniture(a) {
    return {
      title: '布置我的家',
      cls: 'paper',
      body: `<div class="objectsTray">${a.stage.layout
        .filter((o) => movable.includes(o.id))
        .map(
          (o) =>
            `<button ${data('place', o.id)}>${furnitureIcon(o.id)}<span>${e(o.id === 'tv' ? '电视机' : o.label)}</span></button>`,
        )
        .join('')}</div>`,
      foot: a.w.furniture.length ? b('confirmReset', '恢复原布局', '', 'text', 'restart') : '',
    }
  },
  confirmReset() {
    return {
      title: '恢复原布局？',
      body: txt('家具将回到搬来时的位置。'),
      foot: b('back', '取消') + b('resetHouse', '恢复原布局', '', 'major', 'restart'),
    }
  },
  reading(a) {
    const w = a.w,
      p = w.people[a.host]
    return {
      title: '他的展架',
      body: p.works?.length
        ? p.works.map((x) => artworkLine(a, x)).join('')
        : p.decor.length
          ? `<div class="samples">${p.decor.map((n) => `<span>${symbolItem(n)}${e(themes[n].thing)}</span>`).join('')}</div>`
          : hint('木架还空着。') + txt('他最近在做' + curTheme(p).object + '。'),
      foot: b('personSite', '读他的手记', p.i, 'major', 'book'),
    }
  },
  find(a, x) {
    const w = a.w,
      p = w.people[+x]
    return {
      title: p.name,
      body: phead2(w, p.i) + txt(a.findNote || p.why),
      foot: strip(b('dm', '发消息', p.i, '', 'chat'), b('findPerson', '去找他', p.i, 'major', 'pin')),
    }
  },
  search(a) {
    const items = [
      ...apps,
      ...[
        ['desktop', '电脑'],
        ['time', '暂停时间'],
        ['look', '换装'],
        ['catalog', '展览馆'],
        ['papers', '文稿'],
        ['toDo', '待办'],
        ['study', '自习室'],
        ['manual', '操作'],
        ['menu', '存档'],
        ['track', '他的一天'],
        ['view', '镜头'],
        ['trends', '公共动态'],
        ['contacts', '通讯录'],
        ['past', '访谈记录'],
        ['mail', '信箱'],
      ],
    ]
    return {
      title: '查找',
      body: `<input type="search" class="search" maxlength="48" id="findAction" placeholder="物品、地点、居民" aria-label="查找" autofocus><div id="found"></div>`,
      mounted() {
        const show = () => {
          const s = val('findAction').toLowerCase()
          const results =
            items
              .filter(([k, t]) => [k, t].some((x) => x.toLowerCase().includes(s)))
              .map(([k, t, i]) => row(k, t, '', '', i || 'more'))
              .join('') +
            urbanPoints
              .filter(([k, v]) => v.includes(s))
              .map(([k, t]) => row('goPlace', t, k, '', 'pin'))
              .join('') +
            a.w.people
              .filter((x) => x.name.toLowerCase().includes(s))
              .slice(0, 15)
              .map((x) => profileLine(a.w, x.i))
              .join('')
          $('#found').innerHTML = results || empty('没找到，试试别的词。')
        }
        $('#findAction').oninput = show
        show()
      },
    }
  },
  miniGame(a) {
    const s = a.puzzle
    return {
      title: '灯号机',
      body:
        txt('让每一扇窗都亮起来。按一扇窗，也会切换相邻的窗。') +
        `<div class="lightGame">${s.map((x, i) => `<button class="${x ? 'on' : ''}" aria-label="第 ${i + 1} 扇窗，${x ? '亮' : '暗'}" ${data('hitGame', i)}></button>`).join('')}</div>` +
        kv('步数', a.puzzleMoves) +
        (s.every(Boolean) ? note('海湾的灯亮了。') : ''),
      foot: b('newPuzzle', '再来一局', '', 'minor', 'restart'),
    }
  },
  alone(a) {
    const w = a.w
    return {
      title: '书柜后的旧信',
      cls: 'paper',
      body:
        txt(w.cp.answers[1] || '这封信里只有一张画着空房间的图。') +
        txt('木板上有谁用铅笔刻了一行字。') +
        note('“如果还有一个我，他的秘密基地会在哪里？”'),
      foot: b('catalog', '回展览馆', '', 'text', 'book'),
    }
  },
}
function phead2(w, id) {
  const p = w.people[id]
  return `<div class="identity"><div class="figure">${face(p)}</div><div><h2>${e(p.name)}</h2><p>${e(working(w, id))}</p></div></div>`
}
export const locationName = sceneName

export const islandActions = {
  ...venueActions,
  windowView(a) {
    a.dismiss()
    if (!a.stage.renderer) return a.show('map')
    const s = a.stage
    s.view('eyes')
    s.yaw = Math.atan2(s.me.g.position.x, s.me.g.position.z + 4.52)
    s.pitch = -Math.atan2(0.61, Math.hypot(s.me.g.position.x, s.me.g.position.z + 4.52))
    s.zoom = 1.12
    s.placeCamera(1, true)
    a.setPins()
  },
  birdView(a) {
    a.enter('town')
    a.stage.view('above')
    a.setPins()
  },
  hangPrint(a, x) {
    if (a.readOnly || a.zone !== 'home') return
    a.mutate((w) => (w.print = +x))
    a.dismiss()
    a.rebuild()
  },
  setSpeed(a, x) {
    if (a.w.locked) return
    a.r.speed = +x
    a.updateClock()
    a.persist()
    a.refresh()
  },
  away(a) {
    if (a.readOnly) return a.note('已锁定。')
    a.r.away = !a.r.away
    a.persist()
    a.refresh()
  },
  skip(a, x) {
    if (a.readOnly) return
    a.skip(Number(x))
  },
  wait(a, x) {
    if (a.w.locked) return
    a.skip(Number(x), false)
    a.knock(a.host)
  },
  rest(a) {
    if (a.readOnly) return
    a.skip(1920 - mod(a.w.min, 1440))
  },
  zoom(a, x) {
    a.stage.adjust(+x)
    a.dismiss()
  },
  reverseView(a) {
    a.stage.yaw += Math.PI
    a.stage.pitch = a.stage.mode === 'eyes' ? 0.046 : a.stage.mode === 'trail' ? 0.17 : 0.334
    a.stage.snapCamera = true
    a.dismiss()
    a.hover(null)
    a.stage.placeCamera(1, true)
    a.setPins()
  },
  cameraMode(a, x) {
    a.stage.view(x)
    a.stage.placeCamera(1, true)
    a.setPins()
    a.dismiss()
  },
  toggleObserver(a) {
    if (a.w.locked) return a.note('本世界仅可观察。')
    a.setWatch(!a.watch)
  },
  observe(a, x) {
    a.setWatch(true, +x)
  },
  goPlace(a, x) {
    a.travel(x)
  },
  enter(a, x) {
    if (!a.w.perm[+x]?.house && !a.watch) return a.knock(+x)
    a.enter(+x === 0 ? 'other' : 'neighbor', +x)
  },
  findPerson(a, x) {
    a.locate(+x)
  },
  askSecret(a, x) {
    a.permission = a.mutate((w) => askSecret(w, +x))
    a.show('secretAsk', x)
  },
  secretIn(a) {
    if ((!a.guest && ['home', 'tunnel'].includes(a.zone)) || (a.guest && a.w.perm[a.host]?.secret)) {
      const room = a.zone === 'home' || (a.zone === 'tunnel' && !a.guest) ? 0 : a.host
      if (!a.guest && !a.readOnly && !a.w.secrets.includes('cabinet'))
        a.mutate((w) => {
          w.secrets.push('cabinet')
          remember(w, '书柜上的弧线', '拉开书架，里面亮着一盏灯。', '秘密空间')
        })
      a.passage('shelf', 'secret', room)
    } else a.note('需要屋主邀请。')
  },
  bedPass(a) {
    if (!a.guest && !a.readOnly) {
      a.mutate((w) => {
        if (!w.secrets.includes('bed')) w.secrets.push('bed')
        remember(w, '床下有风', '掀开木板，通道尽头是另一扇门。', '秘密空间')
      })
      a.passage('bed', 'tunnel', 0)
    }
  },
  earn(a) {
    if (a.w.abundant) return a.note('这里的物品都免费。')
    if (!a.mutate((w) => checkTask(w, '整理货箱'))) return a.note('这一小时的货箱都收完了。')
    a.refresh()
    a.note('已收好货箱，得到 4 贝币。')
  },
  buy(a, x) {
    const ok = a.mutate((w) => buy(w, +x))
    if (ok) {
      a.refresh()
      a.note('已放入背包。')
    } else a.note('贝币不足或背包已满。')
  },
  deposit(a, x) {
    if (!a.w.bag[+x]) return
    if (a.w.placed.length >= 80) return a.note('箱子已满。')
    a.mutate((w) => {
      let [v] = w.bag.splice(+x, 1)
      w.placed.push(v)
      interactItem(w, v, '放进收藏箱')
    })
    a.rebuild()
    a.replace('myChest')
  },
  takeBack(a, x) {
    if (!a.w.placed[+x]) return
    if (a.w.bag.length >= 36) return a.note('背包已满。')
    a.mutate((w) => {
      const [v] = w.placed.splice(+x, 1)
      w.bag.push(v)
      interactItem(w, v, '放进背包')
    })
    a.rebuild()
    a.refresh()
  },
  giftNow(a, x) {
    const [id, i] = x.split('-').map(Number)
    if (!a.stage.actors.some((p) => p.p.i === id)) return a.note('他已经离开了。')
    const msg = a.mutate((w) => give(w, id, i))
    if (!msg) return a.note('他没有收下礼物。')
    a.rebuild()
    a.show('dm', id, true)
  },
  changeLook(a, x) {
    if (!a.preview) a.preview = { ...a.w.look }
    changeLook(a.preview, x)
    a.refresh()
  },
  saveLook(a) {
    a.mutate((w) => {
      if (a.preview) w.look = { ...a.preview, i: -1 }
    })
    a.preview = null
    a.rebuild()
    a.dismiss()
  },
  quality(a, x) {
    a.stage.quality = x
    a.stage.resize()
    a.options.quality = x
    a.preferences()
    a.refresh()
  },
  reduce(a) {
    a.reduced = !a.reduced
    a.options.reduced = a.reduced
    a.preferences()
    a.refresh()
  },
  setLabels(a) {
    a.labels = !a.labels
    a.options.labels = a.labels
    a.preferences()
    a.setPins()
    a.refresh()
  },
  music(a) {
    a.audio.music = !a.audio.music
    a.audio.update()
    a.preferences()
    a.refresh()
  },
  weatherAudio(a) {
    a.audio.ambient = !a.audio.ambient
    a.audio.update()
    a.preferences()
    a.refresh()
  },
  lock(a) {
    if (val('lockWord') !== '只观察') return a.note('请按原文填写。')
    a.mutate((w) => {
      lock(w)
      w.perm = {}
    })
    a.studySession = null
    a.watch = true
    a.enter('town')
    a.stage.view('above')
    a.setPins()
    a.persist()
  },
  use(a, x) {
    a.dismiss()
    const target = a.stage.layout.find((v) => v.key === x)
    if (target) a.use(target)
  },
  place(a, x) {
    if (a.readOnly) return
    const o = a.stage.layout.find((t) => t.id === x)
    if (o && movable.includes(o.id) && a.zone === 'home') a.place(o)
  },
  resetHouse(a) {
    a.mutate((w) => (w.furniture = []))
    a.rebuild()
    a.dismiss()
  },
  hitGame(a, x) {
    if (a.puzzle.every(Boolean)) return
    const ix = Number(x)
    for (let i = 0; i < 9; i++)
      if (Math.abs((i % 3) - (ix % 3)) + Math.abs(Math.floor(i / 3) - Math.floor(ix / 3)) <= 1)
        a.puzzle[i] = !a.puzzle[i]
    a.puzzleMoves++
    a.refresh()
    if (a.puzzle.every(Boolean)) {
      if (!a.readOnly)
        a.mutate((w) => remember(w, '灯号机', '用 ' + a.puzzleMoves + ' 步点亮了海湾的每盏灯。', '游戏'))
      a.audio.tone('msg')
    }
  },
  newPuzzle(a) {
    a.puzzle = [true, false, true, false, false, false, true, false, true]
    a.puzzleMoves = 0
    a.replace('miniGame')
  },
}
export function runThing(a, o) {
  const w = a.w,
    at = a.zone,
    k = o.id,
    p = a.host
  if (
    at === 'cafe' &&
    meetingNow(w) &&
    (k === 'coffee' || k === 'friends' || k === 'visitor' || (k === 'person' && !o.personId))
  )
    return a.show('reunion')
  if (o.id === 'person') {
    return a.guest && at === 'secret' ? a.show('roomStory') : a.show('talk', String(o.personId))
  }
  if (at === 'town') {
    if (k === 'bay' || k === 'pier') {
      const other = k === 'bay'
      return a.stage.walkTo(other ? [6.02, 1.42] : [1.85, 1.42], () =>
        a.note(other ? '已经到对岸。' : '回到了主港。'),
      )
    }
    if (k === 'neighbor') {
      if (a.watch) a.enter(w.dest ? 'neighbor' : 'other', w.dest)
      else a.knock(w.dest)
      return
    }
    if (k === 'harbor') return a.show('market')
    a.enter(k)
    return
  }
  if (k === 'back' || k === 'exit') return a.leave()
  if (k === 'wallclock') return a.show('time')
  if (a.guest) {
    if (k === 'artwork') return a.show('roomStory')
    if (k === 'shelf') {
      if (w.perm[p]?.secret) a.act('secretIn')
      else if (a.watch) a.note('书柜上了锁。')
      else a.act('askSecret', String(p))
      return
    }
    if (at === 'secret' && k !== 'chest') return a.show('roomStory')
    if (k === 'seat' || k === 'drawing') return a.show('roomStory')
    if (k === 'case') return a.show('reading')
    if (k === 'tv') return a.show('tv')
    if (k === 'window') return a.act('windowView')
    if (k === 'radio') return a.show('tuner')
    return a.show('privateThing')
  }
  if (o.action && o.action !== 'desktop') return a.act(o.action, o.value ?? '')
  if (k === 'desk' || k === 'laptop') {
    if (a.zone === 'radio') return a.show('tv')
    a.stage.lookAtObject(o, () => a.show('desktop'))
    return
  }
  if (k === 'wardrobe') return a.show('look')
  if (k === 'artwork') return a.readOnly ? a.note('正在观察。') : a.show('prints')
  if (k === 'mailbox') return a.show('mail')
  if (k === 'shelf' || k === 'wallBooks')
    return a.show(at === 'library' ? 'papers' : at === 'museum' ? 'catalog' : 'closet')
  if (k === 'bed') return a.show('rest')
  if (k === 'attic') return a.enter('attic')
  if (k === 'tv') return a.show('tv')
  if (k === 'tablet') return a.show('study')
  if (k === 'radio') return a.show('tuner')
  if (k === 'case') return a.show(at === 'attic' ? 'displayCase' : 'catalog')
  if (k === 'coffee' || k === 'bakery' || k === 'friends') return a.show('bakeShop')
  if (k === 'journal') return a.show(at === 'museum' ? 'timelines' : at === 'attic' ? 'alone' : 'forum')
  if (k === 'passage') return a.enter(at === 'secret' ? 'tunnel' : 'secret')
  if (k === 'chest') return a.show('myChest')
  if (k === 'server') return a.show('internet')
  if (k === 'window') return a.act('windowView')
  if (k === 'photo') return a.show('album')
  if (k === 'drawing') return a.act('photoShot')
  if (k === 'binoculars') return a.act('birdView')
  if (k === 'game') {
    a.puzzle = [true, false, true, false, false, false, true, false, true]
    a.puzzleMoves = 0
    return a.show('miniGame')
  }
  if (k === 'rug') return a.zone === 'home' ? a.show('furniture') : a.note('柔软的手织地毯。')
  if (a.readOnly) return a.note('正在观察。')
  if (k === 'gift') {
    if (w.bag.length >= 36) return a.note('背包已满。')
    if (!w.secrets.includes('tin')) {
      a.mutate((w) => {
        w.secrets.push('tin')
        w.bag.push('旧铁盒')
        remember(w, '旧铁盒', '一张褪色的船票，还能看出回声港三个字。', '秘密空间')
      })
      a.rebuild()
      a.note('找到旧铁盒。')
    } else a.note('铁盒已经带走了。')
    return
  }
  if (k === 'box') return a.show('workshop')
  if (k === 'seat') {
    a.stage.me.pose = 'sit'
    a.stage.me.dir = 0
    a.stage.me.g.position.set(o.x, 0.53, o.z + 0.11)
    return
  }
  if (k === 'lamp') {
    a.mutate((w) => {
      w.lamps ??= {}
      const lit = at === 'home' ? w.lights : w.lamps[at] !== false
      w.lamps[at] = !lit
      if (at === 'home') w.lights = !lit
      interactItem(w, sites[at] + '的落地灯', lit ? '关灯' : '开灯')
    })
    a.rebuild()
    return
  }
  if (k === 'plant') {
    if (!a.mutate((w) => waterPlant(w, at))) return a.note('叶子上还挂着水珠。')
    a.note('土壤湿润了。')
    return
  }
}

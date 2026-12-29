import { pixelIcon } from './marks.js'
import {
  esc as e,
  $,
  $$,
  ic,
  b,
  mini,
  strip,
  cap,
  hint,
  kv,
  txt,
  row,
  tabs,
  field,
  empty,
  val,
  data,
  take,
} from './bits.js'
import { themes, forums } from './catalog.js'
import { unopened } from './letters.js'
import {
  unreadDm,
  markChat,
  hm,
  stamp,
  dateAt,
  climate,
  personName,
  tickTime,
  curTheme,
  working,
  post,
  tell,
  replyPost,
} from './sim.js'
import { face, symbolItem } from './portal.js'
import { artworkLine, findPiece } from './workshop.js'
export const apps = [
  ['inbox', '消息', 'chat', '#14614e'],
  ['circle', '朋友圈', 'group', '#39745b'],
  ['trends', '港口动态', 'broadcast', '#af492b'],
  ['forum', '论坛', 'list', '#71578b'],
  ['tv', '电视台', 'tv', '#a13944'],
  ['internet', '浏览器', 'world', '#236a89'],
  ['contacts', '居民', 'person', '#3e5576'],
  ['map', '航图', 'map', '#47754a'],
  ['album', '相册', 'photo', '#996129'],
  ['bag', '背包', 'bag', '#865131'],
  ['timelines', '人生线', 'branch', '#485c90'],
  ['options', '设置', 'gear', '#4e5c6b'],
]
const netModes = [
  ['circle', '朋友'],
  ['trends', '全岛'],
  ['hot', '热门'],
]
const writer = (w, n) => (n === -1 ? { ...w.look, i: -1 } : w.people[n])
export const profileLine = (w, i, op = 'profile', info) =>
  `<button class="personline" ${data(op, i)}>${face(w.people[i])}<span><b>${e(personName(w, i))}</b><small>${e(info ?? working(w, i))}</small></span>${ic('more', 15)}</button>`
const phead = (w, p, id = p.i) =>
  `<div class="identity"><div class="figure">${face(p)}</div><div><h2>${e(personName(w, id))}</h2><p>${e(working(w, id))}</p></div></div>`
export function feedLine(a, x, detail = false) {
  const w = a.w,
    id = x.author,
    p = writer(w, id)
  const hero = x.id === w.boat.post
  const count = x.likes.length,
    replies = x.comments.length
  return `<article class="post">
  <div class="by"><button ${data(id === -1 ? 'look' : 'profile', id)}>${face(p)}<b>${e(personName(w, id))}</b></button><time>${tickTime(w, x.at)}</time></div>
  <div class="bodycopy">
  ${x.forum ? b('topic', x.forum, x.forum, 'bluelink') : ''}
  ${detail ? txt(x.text) : `<button class="postText" ${data('thread', x.id)}>${e(x.text)}</button>`}
  ${x.piece ? artworkLine(a, findPiece(w, x.piece)) : ''}
  ${hero ? `<button class="boatStamp" ${data('boatStory')}><span>${symbolItem(0)}</span><b>${w.boat.state === 'wait' ? '寻找一颗黄铜铆钉' : '小船已下水'}</b>${ic('arrow')}</button>` : ''}
  <div class="engage">
  ${!a.readOnly ? b('like', count || '喜欢', x.id, 'like' + (x.likes.includes(-1) ? ' yes' : ''), 'heart') : ''}
  ${b('thread', replies ? replies + ' 条回复' : '回复', x.id, 'reply', 'chat')}
  ${id !== -1 ? b('findPerson', '找他', id, 'text', 'pin') : ''}
  </div></div></article>`
}
function feed(a, mode, forum = '') {
  const w = a.w,
    filterCircle = mode === 'circle',
    limit = a.feedLimit || 14
  const list = w.posts.filter((x) =>
    filterCircle ? x.author === -1 || w.friends.includes(x.author) : forum ? x.forum === forum : true,
  )
  if (mode === 'hot')
    list.sort(
      (x, y) => y.comments.length + y.likes.length - x.comments.length - x.likes.length || y.id - x.id,
    )
  let body = forum ? '' : tabs('feedToggle', netModes, mode)
  const anchor = list.find((x) => x.id === w.boat.post && w.boat.state === 'wait')
  if (mode !== 'hot' && anchor) {
    list.splice(list.indexOf(anchor), 1)
    list.unshift(anchor)
  }
  return {
    title: forum || '港口动态',
    bar: a.readOnly ? '' : mini('compose', '新动态', 'pencil', forum),
    cls: 'device net',
    body:
      body +
      (list
        .slice(0, limit)
        .map((x) => feedLine(a, x))
        .join('') || empty('这里还没有新的消息。')) +
      (limit < list.length ? b('older', '更早的动态', '', 'link') : ''),
    foot: strip(b('forum', '逛论坛', '', 'text', 'list'), b('inbox', '消息', '', 'text', 'chat')),
  }
}
const linkTitle = (w, id) => personName(w, id)
function feedRow(x, w) {
  return row('thread', take(x.text, 46), x.id, personName(w, x.author) + ' · ' + tickTime(w, x.at))
}
export const networkScreens = {
  phone(a) {
    const w = a.w
    const unread = unreadDm(w) + unopened(w).length
    return {
      title: 'Myself',
      cls: 'device launcher',
      body: `<div class="phometime"><span>${hm(w.min)}</span>${dateAt(w)}　${e(climate(w))}</div><div class="launchGrid">${apps.map(([key, name, ico]) => `<button ${data(key)}><i>${pixelIcon(key)}${key === 'inbox' && unread ? '<em>' + unread + '</em>' : ''}</i><span>${name}</span></button>`).join('')}</div>`,
      foot: b('search', '在岛上查找', '', 'searchbar', 'search'),
    }
  },
  inbox(a) {
    const w = a.w,
      ids = [...new Set(w.dms.map((d) => d.id))]
    return {
      title: '消息',
      cls: 'device',
      bar: mini('contacts', '找居民', 'pencil'),
      body:
        row('mail', '信箱', '', unopened(w).length ? unopened(w).length + ' 封未读' : '', 'send') +
        ids
          .map((i) => {
            const d = w.dms.find((m) => m.id === i)
            return `<button class="personline" ${data('dm', i)}>${face(w.people[i])}<span><b>${e(personName(w, i))}${unreadDm(w, i) ? ' · 未读' : ''}</b><small>${e((d.role === -1 ? '我 · ' : '') + take(d.body, 35))}</small></span><time>${tickTime(w, d.at)}</time></button>`
          })
          .join('') +
        cap('常联系') +
        w.friends
          .filter((i) => !ids.includes(i))
          .map((i) => profileLine(w, i, 'dm'))
          .join(''),
      foot: b('contacts', '通讯录', '', 'text', 'group'),
    }
  },
  dm(a, value) {
    const w = a.w,
      id = +value,
      p = w.people[id]
    const recent = w.dms.filter((x) => x.id === id).reverse()
    const body =
      `<button class="userBanner" ${data('profile', id)}>${face(p)}<span>${e(working(w, id))}</span>${ic('more')}</button>` +
      (recent
        .map(
          (x) =>
            `<div class="message ${x.role === -1 ? 'own' : ''}"><time>${tickTime(w, x.at)}</time><p>${e(x.body)}</p></div>`,
        )
        .join('') || empty('你们还没说过话。')) +
      (a.readOnly
        ? ''
        : `<div class="phrases">${['你在哪里？', '最近还好吗？', id === 0 ? (w.boat.state === 'absent' ? '你的手作还缺什么？' : '小红船修好了吗？') : '想一起读书吗？', ...(id === 0 ? ['还记得小时候吗？'] : []), '你家怎么布置的？'].map((d) => b('say', d, d, 'quickText')).join('')}</div>`)
    return {
      title: linkTitle(w, id),
      bar: mini('findPerson', '去找他', 'pin', id),
      cls: 'device dm',
      body,
      foot: a.readOnly
        ? ''
        : `<form data-send="say"><input aria-label="输入私信" id="speech" maxlength="300" placeholder="发一条岛内私信" autocomplete="off">${mini('say', '发送消息', 'send', '', 'sendBtn')}</form>`,
      mounted: () => {
        const panel = $('#sheetBody')
        panel.scrollTop = panel.scrollHeight
      },
    }
  },
  circle: (a) => feed(a, 'circle'),
  trends: (a) => feed(a, 'trends'),
  hot: (a) => feed(a, 'hot'),
  topic: (a, x) => feed(a, 'all', x),
  forum(a) {
    const w = a.w
    return {
      title: '论坛',
      cls: 'device',
      body: forums
        .map((x) => {
          const records = w.posts.filter((p) => p.forum === x)
          return `<button ${data('topic', x)} class="forumrow"><b>${e(x)}</b><span>${records.length} 帖</span><small>${records.length ? e(take(records[0].text, 44)) : '暂无帖子'}</small></button>`
        })
        .join(''),
      foot: b('trends', '全岛动态', '', 'text', 'broadcast'),
    }
  },
  compose(a, x) {
    return {
      title: '发动态',
      cls: 'device',
      body:
        field('岛上公开', 'postBody', '', '今天发生了什么？', 420, 6, 'autofocus') +
        `<label class="field"><span>话题</span><select id="forumName">${['', ...forums].map((s) => `<option value="${e(s)}" ${x === s ? 'selected' : ''}>${e(s || '个人动态')}</option>`).join('')}</select></label>`,
      foot: b('publish', '发布到岛内', '', 'major', 'send'),
    }
  },
  thread(a, x) {
    const w = a.w,
      s = w.posts.find((t) => t.id === +x)
    if (!s) return { title: '旧帖', body: empty('这条动态已不在近期列表。') }
    return {
      title: s.forum || '动态',
      cls: 'device',
      body:
        feedLine(a, s, true) +
        cap('回复 · ' + s.comments.length) +
        s.comments
          .map(
            (y) =>
              `<div class="comment"><button ${data(y.author === -1 ? 'look' : 'profile', y.author)}>${face(writer(w, y.author))}</button><div><b>${e(personName(w, y.author))}</b>　<time>${tickTime(w, y.at)}</time><p>${e(y.body)}</p></div></div>`,
          )
          .join(''),
      foot: a.readOnly
        ? ''
        : `<form data-send="reply"><input aria-label="回复" id="reply" maxlength="300" placeholder="写一条回复">${mini('reply', '发送回复', 'send', '', 'sendBtn')}</form>`,
    }
  },
  contacts(a) {
    const w = a.w
    return {
      title: '居民 · ' + w.people.length,
      cls: 'device',
      body: `<input class="search" type="search" id="filterPeople" aria-label="搜索居民" placeholder="名字、地点或兴趣"><div id="roster">${w.people.map((p) => `<div data-find="${e([personName(w, p.i), working(w, p.i), curTheme(p).name].join(' '))}">${profileLine(w, p.i)}</div>`).join('')}</div><p id="none" hidden>没有找到这个人。</p>`,
      mounted() {
        const el = $('#filterPeople')
        el.oninput = () => {
          const nodes = $$('[data-find]')
          for (const line of nodes)
            line.hidden = !line.dataset.find.toLowerCase().includes(el.value.trim().toLowerCase())
          $('#none').hidden = nodes.some((x) => !x.hidden)
        }
      },
    }
  },
  profile(a, x) {
    const w = a.w,
      p = w.people[+x],
      t = curTheme(p),
      my = w.friends.includes(p.i)
    const close = p.bonds
      .slice()
      .sort((u, v) => v.close - u.close)
      .slice(0, 4)
    return {
      title: p.i === 0 ? '另一个我' : '居民',
      cls: 'device',
      body:
        phead(w, p) +
        strip(
          b('findPerson', '去找他', x, 'major', 'pin'),
          b('dm', '私信', x, '', 'chat'),
          a.readOnly ? '' : b('follow', my ? '已关注' : '关注', x, 'plainBtn', my ? 'check' : 'plus'),
        ) +
        row('personSite', p.site || p.name + '的小站', x, 'isle://people/' + x, 'world') +
        (!p.i ? row('track', '他的一天', '', dateAt(w), 'clock') : '') +
        cap('近况', b('observe', a.watch ? '跟随观察' : '切换观察', x, 'link', 'eye')) +
        txt(p.why) +
        kv('眼下的兴趣', t.name) +
        kv('手头在做', t.object) +
        kv('完成作品', p.done + ' 件') +
        (p.kin !== null ? row('profile', '家人 · ' + w.people[p.kin].name, p.kin, '', 'group') : '') +
        (close.length
          ? cap('最近有来往') + close.map((s) => row('profile', w.people[s.id].name, s.id, s.why)).join('')
          : '') +
        cap('发布过的动态') +
        (w.posts
          .filter((z) => z.author === p.i)
          .slice(0, 4)
          .map((t) => feedRow(t, w))
          .join('') || hint('还没发过动态。')),
    }
  },
  personSite(a, x) {
    const w = a.w,
      p = w.people[+x],
      t = curTheme(p)
    return {
      title: 'isle://people/' + p.i,
      cls: 'website',
      body:
        `<div class="mastSite">${face(p)}<h2>${e(p.name)}的${e(t.name)}手记</h2></div>` +
        cap('这阵子在想') +
        txt(t.idea + '？') +
        cap('小展架') +
        (p.works?.length
          ? p.works.map((v) => artworkLine(a, v)).join('')
          : p.decor.length
            ? `<div class="samples">${p.decor.map((k) => `<span>${symbolItem(k)}${e(themes[k].thing)}</span>`).join('')}</div>`
            : hint('还在试做第一件作品。')) +
        cap('岛上来信') +
        (w.posts
          .filter((x) => x.author === p.i)
          .slice(0, 10)
          .map((x) => feedRow(x, w))
          .join('') || hint('等待第一篇文章。')),
      foot: strip(b('dm', '给作者写信', p.i, 'minor', 'chat'), b('profile', '拜访', p.i, 'major', 'person')),
    }
  },
  internet(a, input) {
    const w = a.w,
      q = decodeSafe(input || '')
        .trim()
        .toLowerCase()
    const sitesList = w.people
      .filter(
        (p) => !q || [p.name, curTheme(p).name, 'isle://people/' + p.i].join(' ').toLowerCase().includes(q),
      )
      .slice(0, 14)
    const matches = w.posts
      .filter((p) => q && [p.text, p.forum, personName(w, p.author)].join(' ').toLowerCase().includes(q))
      .slice(0, 14)
    const apps = [
      ['isle://forum', '论坛', 'forum'],
      ['isle://news', '新闻台', 'tv'],
      ['isle://harbor', '全岛动态', 'trends'],
    ]
    const appHits = apps.filter(([url, name]) => !q || (url + name).includes(q))
    const listSites = sitesList
      .map((p) =>
        row('personSite', p.name + '的' + curTheme(p).name + '手记', p.i, 'isle://people/' + p.i, 'world'),
      )
      .join('')
    return {
      title: '群岛浏览器',
      cls: 'webpage',
      body:
        `<form data-send="browse" class="query">${ic('world')}<input id="query" value="${e(q)}" aria-label="在岛内查找" type="search" maxlength="100" placeholder="搜人、站点、动态或输入 isle:// 地址">${mini('browse', '搜索', 'search')}</form>` +
        appHits.map(([url, name, key]) => row(key, name, '', url, 'compass')).join('') +
        (matches.length ? cap('动态') + matches.map((x) => feedRow(x, w)).join('') : '') +
        (listSites ? cap('居民的小站') + listSites : '') +
        (!listSites && !matches.length && !appHits.length ? empty('岛内没找到，换个词试试。') : ''),
    }
  },
  tv(a, n) {
    const w = a.w,
      idx = Number(n) || 0,
      issue = w.news[idx] || w.news[0]
    if (!issue) return { title: '岛屿放送', body: txt('等待开播。') }
    const j = a.storyIndex % issue.stories.length,
      v = issue.stories[j]
    return {
      title: '岛屿放送',
      cls: 'television',
      body:
        `<div class="screenCast">
   <div class="tvHead"><b>SELF TV</b><span>${e(issue.title)}　${hm(issue.at)}</span></div>
   <div class="broadcast"><div class="anchorFace">${face(w.people[(issue.seq % 7) + 1])}</div><div class="propCast">${symbolItem(v.icon ?? (/小红船|船头|铆钉|修船/.test(v.text) ? 0 : w.people[v.author].interest))}</div><div class="newsDesk"></div></div>
   <div class="lowerThird"><b>${e(v.headline)}</b><span>${e(v.text)}</span></div></div>
   <div class="tvRail">${mini('turnNews', '上一条', 'back', '-1')}<strong>${j + 1} / ${issue.stories.length}</strong>${mini('turnNews', '下一条', 'arrow', 1)}${mini('autoNews', a.autoplay ? '暂停轮播' : '自动轮播', a.autoplay ? 'pause' : 'play')}${mini('speakNews', '用本机语音朗读', 'sound')}
   ${w.posts.some((x) => x.id === v.id) ? b('thread', '原帖', v.id, 'link') : b('profile', '当事人', v.author, 'link')}</div>` +
        cap('节目单') +
        w.news
          .map(
            (r, i) =>
              `<button ${data('showIssue', i)} class="issue ${idx === i ? 'active' : ''}"><span>${e(stamp(w, r.at))}</span><b>${e(r.title)}</b>${i === idx ? ic('broadcast') : ic('play', 15)}</button>`,
          )
          .join(''),
      mounted() {
        a.onAir = v.headline + '。' + v.text
        if (a.autoplay) a.timer = setTimeout(() => a.act('turnNews', '1'), 8900)
      },
    }
  },
  boatStory(a) {
    const w = a.w,
      state = w.boat.state
    return {
      title: '第二次出发',
      body:
        `<div class="boatLarge">${symbolItem(0)}</div>` +
        txt(
          state === 'wait'
            ? '小红船的船头还松着。' +
                (w.bag.includes('黄铜铆钉')
                  ? '你的背包里刚好有一颗黄铜铆钉。'
                  : '工坊的工具箱里也许还有铆钉。')
            : state === 'self'
              ? '没人送来铆钉，他就从旧钟里拆下一段铜丝。船已经下水了。'
              : '他用你送的铆钉固定了船头。现在能从码头望见它。',
        ) +
        kv('此刻', working(w, 0)),
      foot: strip(b('dm', '问问他', 0, '', 'chat'), b('findPerson', '去找他', 0, 'major', 'pin')),
    }
  },
}
function decodeSafe(v) {
  try {
    return decodeURIComponent(v)
  } catch {
    return v
  }
}
export const networkActions = {
  feedToggle(a, x) {
    a.feedLimit = 14
    a.replace(x)
  },
  older(a) {
    a.feedLimit = (a.feedLimit || 14) + 15
    a.refresh()
  },
  follow(a, x) {
    a.mutate((w) => {
      const i = +x
      w.friends = w.friends.includes(i) ? w.friends.filter((t) => t !== i) : [...w.friends, i]
    })
    a.refresh()
  },
  say(a, x) {
    const text = String(x || val('speech')).trim()
    if (!text) return
    a.mutate((w) => {
      const id = Number(a.top.value)
      tell(w, id, text)
      markChat(w, id)
    })
    a.audio.tone('msg')
    a.hud()
    a.refresh()
  },
  reply(a) {
    if (!val('reply')) return
    if (!a.mutate((w) => replyPost(w, +a.top.value, val('reply')))) return a.note('回复已满，另开一帖吧。')
    a.refresh()
    $('#sheetBody').scrollTop = $('#sheetBody').scrollHeight
  },
  like(a, x) {
    a.mutate((w) => {
      const p = w.posts.find((v) => v.id === +x)
      if (p) p.likes = p.likes.includes(-1) ? p.likes.filter((v) => v !== -1) : [-1, ...p.likes]
    })
    a.refresh()
  },
  publish(a) {
    const body = val('postBody')
    if (!body) return a.note('先写点什么吧。')
    const p = a.mutate((w) => post(w, -1, body, val('forumName')))
    a.replace('thread', p.id)
  },
  browse(a) {
    const q = val('query'),
      k = q.match(/^isle:\/\/people\/(\d+)$/i)
    if (k && a.w.people[+k[1]]) return a.show('personSite', String(+k[1]))
    const target = { 'isle://news': 'tv', 'isle://forum': 'forum', 'isle://harbor': 'trends' }[
      q.toLowerCase()
    ]
    if (typeof target === 'string') return a.show(target)
    a.replace('internet', encodeURIComponent(q))
  },
  turnNews(a, x) {
    const n = a.w.news[Number(a.top.value) || 0]?.stories.length || 1
    a.storyIndex = (a.storyIndex + Number(x) + n) % n
    a.refresh()
    if (a.reading) a.speak(a.onAir)
  },
  autoNews(a) {
    a.autoplay = !a.autoplay
    a.refresh()
  },
  speakNews(a) {
    if (a.reading) {
      a.stopSpeech()
      a.refresh()
      a.note('朗读已停')
      return
    }
    a.speak(a.onAir)
  },
  showIssue(a, x) {
    a.storyIndex = 0
    a.stopSpeech()
    a.replace('tv', x)
  },
}

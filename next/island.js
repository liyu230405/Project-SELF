import { createCinema } from './cinema.js'
import { createPostOffice } from './post-office.js'
import { localPages, rereadPage } from './bulletin.js'
import { createSillRoom } from './sill-room.js'
import { isPot } from './sill.js'
import { createFairDesk } from './fair-desk.js'
import { createFairAlbum } from './fair-album.js'
import { createBreakRoom } from './break-room.js'
import { createAddressBook } from './address-book.js'
import { deliveredToMe, dateStatus, whileAway } from './returning.js'
import { fairDesk } from './fair.js'
import { $, e, ic, btn, tool, link, row, avatar, dialog, closeDialog, notify } from './ui.js'
import { calendar, hm } from './origin.js'
import { advance, PLACES, weatherAt, visibleEvents, who } from './world.js'
import { materialAt, practice } from './life.js'
import { atOpenDay, openDay } from './visits.js'
import { INTENTS, visitPause } from './letters.js'
import { intervene, minutesAt } from './vault.js'
import { createDiorama } from './diorama.js'
import { makeMap, playState, watchState, siteIcon, selfLook, localPeople } from './scenes.js'
import { review } from './journal.js'

const empty = (text) => `<p class="note">${e(text)}</p>`
const tab = (a, label, icon, shortcut, v = '') =>
  btn(a, label, icon, 'dock-tab', v, `title="${label}　${shortcut}"`)
const select = (id, values, current) =>
  `<select id="${id}">${values.map((name) => `<option ${current === name ? 'selected' : ''}>${e(name)}</option>`).join('')}</select>`
const caption = {
  码头: '小船系在栈桥旁。可以查阅本岛的留言册，也可以乘船去别的岛。',
  住处: '进门的地方有两扇窗，桌上放着出发前的手记。',
  海边: '沿着潮线走，有时会捡到光滑的白贝壳。',
  菜园: '在这里找几颗种子，做成小盆栽，可以带回住处养在窗边。',
  图书馆: '空白的卡片，刚好可以记一点今天的事。',
  工坊: '窗边的木屑还带着松香。',
  电台: '本岛的街巷和其他岛的电台，偶尔会响起你留下的话。',
  面包店: '烤炉边备好了面粉，今天想试试什么？',
  潮汐站: '展开记录纸，看看潮水从哪里来。',
  灯塔: '窗外是整片海。转过身，可以把此刻留在相纸上。',
}
const FORMATTER = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', timeZone: 'UTC' })
export function openIsland(app, record, w, api) {
  const paper = $('#paper')
  const me = w.me
  const cp = w.checkpoint
  let scene,
    flat = false,
    closed = false,
    going = '',
    walkingTo = null,
    playback = null
  let pendingSave = false,
    saveIssue = '',
    lastMark = w.seq,
    lastSaved = record.min,
    gameClock,
    refreshToken
  app.innerHTML = `<section class="game" aria-label="群岛生活">
    <div id="isle" class="game-scene"></div>
    <div class="game-ui">
      <header class="day-plaque" id="game-day"></header>
      <nav class="island-tools">
        ${tool('sound', '环境声', 'mute') + tool('viewMap', '地图视图', 'map') + tool('gameMenu', '手记与存档 (Esc)', 'menu')}
      </nav>
      <div id="scene-nav"></div>
      <aside class="move-tools">
        ${tool('rotate', '左转 (Q)', 'prev', '-1') + tool('rotate', '右转 (E)', 'next', '1') + tool('zoom', '拉近', 'plus', '1.24') + tool('zoom', '拉远', 'minus', '.8') + tool('recenter', '回到身边 (空格)', 'compass')}
      </aside>
      <div id="first-steps"></div>
      <nav class="dock">
        ${tab('places', '去哪里', 'pin', 'G') + tab('cross', '海图', 'boat', 'M') + tab('bag', '背包', 'bag', 'I') + tab('contacts', '来往', 'mail', 'L') + tab('diary', '手记', 'book', 'J')}
        <i></i>${tab('cinema', '另一个我', 'film', 'P')}
      </nav>
      <div class="here" id="here"></div>
    </div>
    <div id="cinema"></div>
  </section>`
  const surface = $('#isle')
  const game = $('.game')
  const day = () => calendar(cp, w.min)
  const stamp = (min) => {
    const time = calendar(cp, min)
    return `第 ${time.day} 天 · ${time.time}`
  }
  const audience = (id) => (me.known.includes(id) ? w.people[id].name : '陌生的自己')
  const atSite = () => !me.away && (flat || scene?.getPosition()?.near === me.place)
  const here = () => (atSite() ? localPeople(w).filter((p) => p.place === me.place) : [])
  function persist() {
    try {
      if (!api.commit()) throw Error('存储不可用')
      pendingSave = false
      saveIssue = ''
      lastSaved = w.min
      return true
    } catch (err) {
      saveIssue = err.name === 'QuotaExceededError' ? '空间已满，请导出备份。' : err.message
      return false
    }
  }
  function updateHUD() {
    const t = day()
    const weather = weatherAt(w, me.island)
    $('#game-day').innerHTML = `<button data-a="diary" title="查看日期与手记">
        ${ic(t.minute >= 360 && t.minute < 1080 ? 'sun' : 'moon', 26)}
        <span><b>${e(me.island)}<time>${t.time}</time></b><small>${e(FORMATTER.format(Date.parse(t.date)))} · 第 ${t.day} 天 · ${weather}</small></span>
      </button>`
    const people = here()
    $('#here').innerHTML = atSite()
      ? `<button data-a="here">
      ${ic(siteIcon(me.place), 24)}<span>${e(me.place)}<small>${people.length ? people.length + ' 人在这里' : '在这里做点什么'}</small></span>${ic('next', 17)}</button>`
      : `<button data-a="places">${ic('pin', 24)}<span>散步中<small>找个地方停下</small></span>${ic('next', 17)}</button>`
    $('#scene-nav').innerHTML = saveIssue
      ? btn('gameMenu', '未保存 · 请备份', 'info', 'danger')
      : going
        ? `<span class="route">前往 ${e(going)}…</span>`
        : ''
    $('.dock [data-a="contacts"]').classList.toggle(
      'new',
      me.appointments.some((a) => a.status === 'pending') ||
        w.events.some((x) => x.id > lastMark && deliveredToMe(x)),
    )
  }
  function updateScene() {
    if (closed || !scene) return
    scene.update(playback ? watchState(w, playback.current) : playState(w, paper.open))
  }
  function refresh() {
    updateScene()
    updateHUD()
  }
  function tick() {
    const target = minutesAt(record)
    if (closed || target <= w.min) return
    const before = w.seq
    advance(w, target - w.min)
    pendingSave = true
    if (w.min !== lastSaved && !saveIssue) persist()
    if (!playback && w.seq > before && w.events.some((x) => x.id > before && deliveredToMe(x)))
      notify('收到一条新消息，去「来往」看看。')
    refresh()
    if (!playback) {
      windows.update()
      desk.update()
    }
  }
  function perform(action, quiet = false) {
    tick()
    return applyNow(action, quiet)
  }
  function applyNow(action, quiet = false) {
    const result = intervene(record, w, action)
    if (result.ok) {
      pendingSave = true
      if (!saveIssue) persist()
      $('#first-steps').replaceChildren()
      refresh()
      if (me.breakWork?.source === w.seq) rests.tip()
    }
    if (result.message && !quiet) notify(result.message)
    return result
  }
  const selected = (place) => {
    going = place || ''
    if (!place) walkingTo = null
    updateHUD()
  }
  const arrive = (place, meta = {}) => {
    if (closed || playback || paper.open) return
    if (meta.manual && going && going !== place) return
    going = ''
    const focus = walkingTo
    walkingTo = null
    if (place === '住处' && me.island !== me.home) {
      scene.cancelWalk()
      updateHUD()
      notify('这里是私人住处。试着约在公共地点见面吧。')
      return
    }
    if (place !== me.place || me.away) {
      if (!perform({ type: 'travel', place }).ok) {
        scene.focus(me.place, true)
        updateHUD()
        return
      }
    } else updateHUD()
    if (meta.card && place === '码头' && atSite()) return office.pier()
    if (focus !== null) {
      if (here().some((p) => p.id === focus)) person(focus)
      else notify('走近时，对方已经离开了。')
    } else if (!meta.manual) site()
  }
  function approach(id) {
    const p = localPeople(w).find((t) => t.id === id)
    if (!p || playback) return
    closeDialog()
    updateScene()
    if (p.place === me.place && atSite()) return person(id)
    walkingTo = p.id
    scene.focus(p.place)
  }
  function mount(useMap) {
    scene?.destroy()
    const opts = {
      onArrive: arrive,
      onPerson: approach,
      onSelect: selected,
      onProximity: (near) => {
        if (closed || playback || paper.open) return
        if (!flat && !me.away && near !== me.place) {
          const { x, z } = scene.getPosition()
          try {
            if (!perform({ type: 'stepAway', x, z }).ok) scene.focus(me.place, true)
          } catch (error) {
            scene.focus(me.place, true)
            notify(error.message)
          }
        }
        updateHUD()
      },
    }
    try {
      flat = useMap
      scene = (flat ? makeMap : createDiorama)(surface, opts)
      updateScene()
    } catch (err) {
      if (flat) throw err
      flat = true
      surface.replaceChildren()
      scene = makeMap(surface, opts)
      updateScene()
      notify('三维画面暂不可用，已切换到平面地图。')
    }
    game.classList.toggle('use-map', flat)
    const toggle = $('[data-a="viewMap"]')
    toggle.title = toggle.ariaLabel = flat ? '切回三维视图' : '切换平面地图'
    toggle.innerHTML = ic(flat ? 'compass' : 'map')
  }
  function hours(fair) {
    return calendar(cp, fair.start).time + '–' + calendar(cp, fair.end).time
  }
  function almanacRow() {
    const today = openDay(w)
    const tomorrow = w.min >= today.end
    const event = tomorrow ? openDay(w, today.day + 1) : today
    const status = tomorrow ? '明天' : w.min >= event.start ? '进行中' : '今天'
    return row(
      'openDays',
      '群岛开放日 · ' + status,
      event.island + '的' + event.place + '　' + hours(event),
      'calendar',
    )
  }
  function openDays() {
    const today = openDay(w)
    // Expose the rotating public announcement only, never private attendance.
    let home
    for (let i = 0; i <= 2 * w.islands.length; i++) {
      const f = openDay(w, today.day + i)
      if (f.island === me.home && w.min < f.end) {
        home = f
        break
      }
    }
    const fairs = [today, openDay(w, today.day + 1)]
    if (home && home.day > today.day + 1) fairs.push(home)
    dialog(
      '群岛开放日',
      `<p>八处场地，轮流开门。来去自由，告示上只写时间和地方。</p>
      ${fairs
        .map((f) => {
          const date = calendar(cp, f.start).date.slice(5).replace('-', ' 月 ') + ' 日'
          const which = f.day === today.day ? '今天' : f.day === today.day + 1 ? '明天' : '我岛的下一场'
          const active = w.min >= f.start && w.min < f.end
          const onIsland = f.island === me.island
          const same = onIsland && me.place === f.place && atSite()
          const status =
            w.min >= f.end ? '已过时段' : active ? (atOpenDay(w) ? '你在现场' : '正在进行') : '还没开始'
          return `<article class="appointment">
          <small>${which}　·　${date}　${hours(f)}</small>
          <h3>${e(f.island)} · ${e(f.place)}</h3>
          <p>${e(f.activity)}</p>
          <div class="spread"><b>${status}</b>
          ${
            w.min >= f.end
              ? ''
              : same && active
                ? btn('fair', fairDesk(w)?.page ? '去桌边看看' : f.activity, 'pen', 'primary', f.day)
                : onIsland
                  ? btn('go', same ? '看看周围' : '走到' + f.place, siteIcon(f.place), 'secondary', f.place)
                  : btn('sail', '乘船去' + f.island, 'boat', 'secondary', w.islands.indexOf(f.island))
          }
          </div></article>`
        })
        .join('')}
      <small>开放日以前也能去走走。其他人会看天气，也会有自己的打算。</small>`,
      btn('cross', '看看海图', 'compass', 'secondary'),
    )
  }
  function site() {
    if (!atSite()) return places()
    const found = w.landmarks?.find((x) => x.island === me.island && x.place === me.place)
    const th =
      found?.theme ??
      materialAt(
        me.place,
        cp.interests.find((t) => practice(t).place === me.place),
      )
    const done = me.collected.some(
      (x) => x.day === day().day - 1 && x.place === me.place && x.island === me.island,
    )
    const people = here()
    const fair = atOpenDay(w) ? openDay(w) : null
    const content = `<p>${caption[me.place]}</p>
      ${rests.siteLink()}
      ${fair ? row('fair', fairDesk(w)?.page ? '回到开放日的桌边' : '开放日 · ' + fair.activity, '今天 ' + hours(fair) + ' · 和拾取材料分开', 'pen', fair.day) : ''}
      ${people.map((p) => row('person', audience(p.id), p.activity, 'user', p.id)).join('')}
      ${found ? `<article class="print"><small>${e(found.title)} · ${e(audience(found.maker))}</small><h3>《${e(found.name)}》</h3><p>${stamp(found.openedAt)} 留在了这里。</p></article>` : ''}
      ${me.place === '码头' ? office.boardLink() + row('cross', '乘船出发', '打开群岛海图', 'boat') + (me.island !== me.home ? row('seek', '读署名卡片', '翻看码头的公开通信地址', 'mail') : '') : ''}
      ${me.place === '码头' ? almanacRow() : ''}
      ${['码头', '图书馆'].includes(me.place) ? row('pages', '翻翻本岛留言册', localPages(w).length + ' 页公开的制作笔记', 'book') : ''}
      ${me.place === '电台' ? row('broadcast', '给群岛留句话', '公开内容可能被其他自己听到', 'sound') : ''}
      ${me.place === '住处' ? windows.entrance() + row('origin', '翻看共同起点', cp.date + ' · ' + cp.type, 'book') : ''}
      ${th && !done ? row('collect', '拾取' + practice(th).material, '可制作' + practice(th).small, 'shell') : th ? empty(fair ? '今天已找过材料，还可以到开放日的桌边坐坐。' : '今天已经在这里找过材料。明天再来吧。') : ''}
      ${row('bag', '打开背包', me.bag.length + ' 件随身物品', 'bag')}`
    dialog(me.island + ' · ' + me.place, content)
  }
  function browse() {
    const pages = localPages(w)
    dialog(
      me.island + '的留言册',
      '<p>这座岛上有人完成了作品，愿意分享的几步做法就留在这里。读过的会记在手记里。</p>' +
        (pages
          .map((n) =>
            row(
              'readPage',
              '《' + n.title + '》',
              n.by + ' · ' + stamp(n.at) + (n.read ? ' · 已读' : ''),
              'book',
              n.id,
            ),
          )
          .join('') || empty('翻过扉页，后面还没有人写字。')),
      link('here', '合上留言册', 'left'),
    )
  }
  function readPage(id) {
    tick()
    let page = rereadPage(w, id)
    if (!page) {
      const result = perform({ type: 'readPage', item: id }, true)
      if (!result.ok) {
        notify(result.message)
        return browse()
      }
      page = rereadPage(w, id)
    }
    if (!page) return browse()
    dialog(
      '《' + page.title + '》',
      `<article class="print"><small>${stamp(page.at)} · ${e(page.by)}</small><p>${e(page.excerpt)}</p></article>`,
      link('pages', '翻看其他页', 'left') + btn('diary', '我的手记', 'book', 'secondary'),
    )
  }
  function bag() {
    dialog(
      '我的背包',
      `${office.bagLink()}<p>材料可以制作成作品。想赠送东西时，走到对方身边再打开背包。</p>${
        me.bag
          .map((item) =>
            row(
              'item',
              item.name,
              `${item.kind === 'material' ? '材料' : '作品'} · ${item.island} · ${stamp(item.at)}`,
              item.kind === 'material' ? 'shell' : 'star',
              item.id,
            ),
          )
          .join('') || empty('背包空了，去各个地点走走。')
      }`,
      btn('here', '看看周围', 'pin', 'secondary'),
    )
  }
  function item(id) {
    const x = me.bag.find((t) => t.id === id)
    if (!x) return bag()
    const options = here().filter((p) => me.known.includes(p.id) && !p.talkingUntil)
    dialog(
      x.name,
      `<p>${e(x.island)}　·　${stamp(x.at)}</p>
      <p>${x.kind === 'material' ? '在旅途中收集的材料。' : x.maker === -1 ? '亲手做的作品。' : '来自' + e(audience(x.maker)) + '的礼物。'}</p>
      ${x.kind === 'material' ? row('make', '制作' + practice(x.theme).small, '会用掉这份材料', 'pen', x.id) : ''}
      ${windows.itemLink(x)}
      ${options.map((p) => row('give', '送给' + p.name, '他可以接受，也可以拒绝', 'heart', p.id + ':' + id)).join('') || empty('见面时，可以把它送给身边有空的朋友。')}`,
      btn('bag', '返回背包', 'left', 'subtle'),
    )
  }
  function places() {
    const accessible = PLACES.filter((x) => x !== '住处' || me.home === me.island)
    const visiblyHere = localPeople(w)
    dialog(
      '在' + me.island + '走走',
      `<p>选一个地方走过去，或点地面自由散步。</p>
      <div class="site-list">${accessible
        .map((x) => {
          const list = visiblyHere.filter((p) => p.place === x)
          const info =
            x === me.place && atSite()
              ? '在这里'
              : list.length
                ? list.map((p) => audience(p.id)).join('、')
                : ''
          return row('go', x, info, siteIcon(x), x)
        })
        .join('')}</div>`,
      btn('cross', '去别的岛', 'boat', 'primary'),
    )
  }
  function sail() {
    dialog(
      '群岛海图',
      `<p>每一座岛都有自己的生活。到达后，去码头翻翻通信卡片，或走近岸边的身影。</p>
      ${almanacRow()}
      <div class="archipelago">${w.islands
        .map((x, i) => {
          const port = me.known.map((id) => who(w, id)).find((p) => p.island === x)
          const desc = [
            x === me.island
              ? '我在这里'
              : x === me.home
                ? '家'
                : me.visited.includes(x)
                  ? '已到过'
                  : '还没去过',
            port ? '通信地址 · ' + port.name : '',
          ].filter(Boolean)
          return row(x === me.island ? 'places' : 'sail', x, desc.join('　'), i === 0 ? 'home' : 'boat', i)
        })
        .join('')}</div>`,
    )
  }
  // At arrival the waiting person's note replaces the message source,
  // but this is still the same agreed trip.
  const cardKey = (a) =>
    a.status === 'pending' ? a.target + ':' + a.source : [a.target, a.at, a.island, a.place].join(':')
  function appointment(a) {
    if (!a) return ''
    const key = cardKey(a)
    return `<article class="appointment">
      <b>${e(audience(a.target))} · ${dateStatus(w, a)}</b>
      <p>${stamp(a.at)} · ${e(a.island)} · ${e(a.place)}</p>
      ${a.status === 'pending' ? `<div class="inline">${btn('accept', '我会去', 'check', 'primary', key) + btn('decline', '这次不了', '', 'secondary', key)}</div>` : link('toDate', '自己前往', 'compass', key)}
    </article>`
  }
  function answerCard(action, key) {
    // Several days may have passed in a background tab. Bind each control
    // to the exact invitation on the paper, even when the sender is the same.
    tick()
    const card = me.appointments.find((a) => cardKey(a) === key)
    const route = action === 'toDate'
    if (!card || card.status !== (route ? 'agreed' : 'pending')) {
      return dialog(
        '约定有了变化',
        '<p>刚才看的那一约已经过去或有了变化。' + (route ? '这次没有动身。' : '这次没有寄出回复。') + '</p>',
        btn('contacts', '重新查看来往', 'mail', 'secondary'),
      )
    }
    closeDialog()
    if (!route) return applyNow({ type: action, target: card.target })
    if (me.island !== card.island && !applyNow({ type: 'travel', island: card.island, place: '码头' }).ok)
      return
    return changeSite(card.place)
  }
  function contacts() {
    lastMark = w.seq
    updateHUD()
    const all = visibleEvents(w).filter((ev) => ['message', 'meeting'].includes(ev.kind))
    dialog(
      '来往',
      me.appointments.map(appointment).join('') +
        (me.known
          .map((id) => {
            const p = who(w, id)
            const event = all.find((x) => x.participants.includes(id))
            return row(
              'person',
              p.name,
              event
                ? `${stamp(event.at)}　${event.actor === -1 ? '我写道　' : ''}${event.detail.slice(0, 42)}`
                : p.island + ' · 已记下通信地址',
              'mail',
              id,
            )
          })
          .join('') || empty('目前还没有通信地址。乘船到其他岛，在码头读署名卡片，或者亲自走到对方身边。')),
      btn('cross', '去海图看看', 'boat', 'primary'),
    )
  }
  function person(id) {
    const p = who(w, id)
    const near = here().find((q) => q.id === id)
    if (!p && !near) return contacts()
    const first = me.relationships[id]?.firstMet
    const contact = first != null ? stamp(first) + ' 第一次见面' : '还没当面见过'
    const lines = p
      ? visibleEvents(w)
          .filter(
            (x) =>
              x.participants.includes(id) &&
              ['message', 'meeting', 'discovery', 'social', 'item'].includes(x.kind),
          )
          .slice(0, 24)
      : []
    dialog(
      p?.name || '熟悉的身影',
      `<div class="who">
      <div class="portrait mini">${avatar(selfLook(w, id))}</div>
      <p>${near ? '在' + e(me.place) + ' · ' + e(near.activity) : '通信地址 · ' + e(p.island)}<small>${p ? contact : '这张脸有点眼熟。'}</small></p></div>
      ${near?.talkingUntil ? '<p class="note">正在和人说话，过会儿再来吧。</p>' : near ? row('hello', p ? '聊两句' : '打个招呼', me.relationships[id]?.firstMet != null ? '在这里说说话' : '当面认识彼此', 'user', id) : ''}
      ${
        p
          ? appointment(me.appointments.find((a) => a.target === id)) +
            `
        ${address.note(id)}
        ${rests.itemLink(id)}
        ${row('letter', '写封信', '问候、聊聊过去或说说自己想要的距离', 'pen', id)}
        ${!me.appointments.some((a) => a.target === id) ? row('invite', '约个时间见面', '对方可以拒绝或改约', 'calendar', id) : ''}
        ${near && !near.talkingUntil ? row('bag', '想送点东西', '打开随身背包', 'heart') : ''}
        ${address.settingsLink(id)}
        ${lines.length ? '<h3>最近的来往</h3>' + entries(lines) : ''}`
          : ''
      }`,
      p ? link('contacts', '所有来往', 'left') : '',
    )
  }
  function entries(list) {
    return list
      .map(
        (x) => `<article class="entry">
      <small>${stamp(x.at)}　·　${x.actor === -1 ? '我' : e(audience(x.actor))}</small><b>${e(x.verb)}</b>
      <p>${e(x.detail)}</p></article>`,
      )
      .join('')
  }
  function compose(id) {
    const broadcast = id < 0
    const p = broadcast ? null : who(w, id)
    if (!broadcast && !p) return contacts()
    dialog(
      broadcast ? '留在电台的话' : '写给' + p.name,
      `${broadcast ? '' : address.note(id)}
      <label class="field"><b>${broadcast ? '大家都可能听见，不要留私人信息。' : '写句问候，或聊聊共同经历过的一件事。'}</b>
      <textarea id="letter" rows="5" maxlength="500" placeholder="${broadcast ? '此时此刻，你想说点什么？' : '见字如面。'}"></textarea></label>
      ${
        broadcast
          ? `<label class="field letter-intent"><b>播出后</b>
            <select id="beacon"><option value="no">只播出这段话</option><option value="yes">附上来这座电台的路线</option></select></label>
            <small>听众自己决定来不来。附路线不会约定见面。</small>`
          : `<label class="field letter-intent"><b>想明确告诉他什么？</b>
        <select id="intent"><option value="">按信里的话理解</option>
        ${Object.entries(INTENTS)
          .map(([key, label]) => `<option value="${e(key)}">${e(label)}</option>`)
          .join('')}
        </select></label>
        <p id="mail-effect" role="status" aria-live="polite"></p>
        <small>收信安排不会取消已有约定。需要见面，请单独发出邀约。</small>`
      }
      <p class="quiet">${broadcast ? '广播原文照播。只有你选择附上路线，它才会进入听众的出行考虑。' : '这里只用本地规则理解有限的话题，回信来自预写语句。'}</p>`,
      btn('send', broadcast ? '公开留言' : '寄出', 'mail', 'primary', id),
    )
    $('#letter').focus()
    if (!broadcast) address.observe(id)
  }
  function invite(id) {
    tick()
    const p = who(w, id)
    if (!p) return contacts()
    dialog(
      '约' + p.name + '见面',
      `${visitPause(w, id) ? '<p class="note">你已停收邀约。主动约这一次，会收到这次的同意或婉拒，不会恢复邀约。</p>' : ''}
      <div class="form">
      <label class="field"><b>去哪里</b>${select('a-island', w.islands, me.island)}</label>
      <label class="field"><b>见面地点</b>${select('a-place', PLACES.slice(1), me.place)}</label>
      <label class="field"><b>什么时候</b><select id="a-time">${[5, 15, 30, 60, 180, 480, 720, 1440, 2880]
        .map((n) => `<option value="${w.min + n}" ${n === 15 ? 'selected' : ''}>${stamp(w.min + n)}</option>`)
        .join('')}</select></label>
      <small>现在是 ${stamp(w.min)}。寄出时保留上面选定的时刻。约好后你也要自己过去，对方会等半小时。</small>
    </div>`,
      link('person', '返回', 'left', id) + btn('offer', '发出邀请', 'calendar', 'primary', id),
    )
  }

  function diary() {
    const c = day()
    const list = visibleEvents(w).slice(0, 65)
    dialog(
      '我的手记',
      `<div class="day-overview"><b>${c.date}　${c.time}</b><p>第 ${c.day} 天　·　${e(me.island)}　·　${me.away ? '散步中' : e(me.place)}</p>
      <small>只记录我亲历或获知的事。旁观片段不会写进我的记忆。</small></div>
      ${row('origin', '出发前的我', cp.date + '　' + hm(cp.startMinute) + '　·　' + cp.type, 'user')}
      ${album.entrance()}
      ${rests.diaryLink()}
      <h3>最近发生的事</h3>${entries(list)}`,
    )
  }
  function menu() {
    dialog(
      '群岛生活',
      `<small>本机独立存档　·　${e(cp.name)}　·　${stamp(w.min)}</small>
      ${saveIssue ? `<p class="warning">${e(saveIssue)}</p>` : ''}
      ${row('origin', '我的 Checkpoint', '捏人记录与校准结果', 'book')}
      ${row('saveNow', '保存到本机', !saveIssue ? '行动后自动存档' : '未保存，请检查存储空间或导出', 'check')}
      ${row('backup', '导出备份', '明文 JSON · 请妥善保管', 'save')}
      ${row('screen', '切换全屏', '', 'expand')}
      ${row('help', '玩法与隐私', '', 'info')}
      ${row('leave', '回到扉页', '离开后按实际经过的时间继续', 'fold')}`,
      btn('close', '继续生活', 'right', 'primary'),
    )
  }
  const windows = createSillRoom(w, { perform, stamp, atSite, tick })
  const desk = createFairDesk(w, { perform, stamp, atSite, tick })
  const album = createFairAlbum(w)
  const rests = createBreakRoom(w, { perform, stamp, atSite, tick })
  const address = createAddressBook(w, { tick, applyNow, stamp, person })
  const office = createPostOffice(w, record, {
    perform,
    stamp,
    atSite,
    save() {
      pendingSave = true
      const ok = persist()
      updateHUD()
      return ok
    },
  })
  const cinema = createCinema(w, record, {
    stamp,
    backToBreak: (id) => rests.past(id),
    save() {
      pendingSave = true
      const ok = persist()
      updateHUD()
      return ok
    },
    show(shot) {
      if (!!shot !== !!playback) $('#notice')?.classList.remove('show')
      playback = shot ? { current: shot } : null
      going = ''
      walkingTo = null
      game.classList.toggle('watching', !!shot)
      refresh()
    },
  })
  function startHint() {
    let title, body, controls
    const prior = api.passed
    if (prior >= 2) {
      const summary = whileAway(w, prior, stamp)
      title = '欢迎回来，' + cp.name
      body = summary.text
      controls = link(
        summary.action,
        summary.label,
        { contacts: 'mail', diary: 'book', cinema: 'film' }[summary.action],
      )
      if (me.sill && me.island === me.home)
        controls +=
          atSite() && me.place === '住处'
            ? link('window', '看看窗台', 'sprout')
            : link('go', '回住处', 'home', '住处')
    } else if (!record.log.length && w.min <= 1) {
      title = '你好，' + cp.name
      body =
        '你独自抵达了' + me.island + '。另外 ' + w.people.length + ' 个自己，带着一样的明信片去了别的岛。'
      controls =
        link('cardDesk', '翻开明信片', 'pen') +
        (cp.interests.includes('种植')
          ? link('go', '去菜园', 'sprout', '菜园')
          : link('go', '回住处', 'home', '住处')) +
        link('cinema', '看看他们', 'film')
    } else return
    $('#first-steps').innerHTML =
      `<article><div class="spread"><b>${e(title)}</b>${tool('dismiss', '收起', 'close')}</div>
      <p>${e(body)}</p><div class="inline">${controls}</div></article>`
  }
  function changeSite(place) {
    closeDialog()
    updateScene()
    if (place === me.place && atSite()) {
      scene.cancelWalk?.()
      return site()
    }
    scene.focus(place)
  }
  function commitAndReturn() {
    if (!persist()) {
      updateHUD()
      return api.confirm(
        '当前进度未写入',
        `<p>${e(saveIssue)}</p><p>建议先取消并导出备份。仍要离开吗？</p>`,
        '离开',
        api.leave,
        true,
      )
    }
    api.leave()
  }
  function command(a, v) {
    const id = +v
    if (a === 'cinema' || a === 'window') $('#first-steps').replaceChildren()
    if (
      cinema.command(a, v) ||
      playback ||
      rests.command(a, v) ||
      address.command(a, v) ||
      office.command(a, v) ||
      windows.command(a, v) ||
      album.command(a, v) ||
      desk.command(a, v)
    )
      return
    switch (a) {
      case 'dismiss':
        $('#first-steps').replaceChildren()
        break
      case 'viewMap':
        going = ''
        walkingTo = null
        mount(!flat)
        updateHUD()
        break
      case 'rotate':
        scene.rotate(id)
        break
      case 'zoom':
        scene.zoom(id)
        break
      case 'recenter':
        scene.recenter()
        break
      case 'gameMenu':
        return menu()
      case 'here':
        return site()
      case 'places':
        return places()
      case 'openDays':
        return openDays()
      case 'go':
        return changeSite(v)
      case 'cross':
        return sail()
      case 'sail': {
        closeDialog()
        const target = w.islands[id]
        if (target !== me.island) {
          going = ''
          walkingTo = null
          perform({ type: 'travel', island: target, place: '码头' })
        }
        break
      }
      case 'seek': {
        closeDialog()
        const result = perform({ type: 'seek' })
        if (result.ok)
          refreshToken = setTimeout(() => {
            if (!closed && !playback && !paper.open) contacts()
          }, 850)
        break
      }
      case 'bag':
        return bag()
      case 'pages':
        return browse()
      case 'readPage':
        return readPage(id)
      case 'item':
        return item(id)
      case 'make': {
        closeDialog()
        const result = perform({ type: 'make', item: id }, true)
        if (result.ok && isPot(me.bag[0])) windows.crafted(me.bag[0])
        else notify(result.message)
        break
      }
      case 'collect': {
        closeDialog()
        const result = perform({ type: 'collect' }, true)
        if (result.ok && me.bag[0].theme === '种植') windows.gathered()
        else notify(result.message)
        break
      }
      case 'give': {
        const [target, item] = v.split(':').map(Number)
        closeDialog()
        perform({ type: 'give', target, item })
        break
      }
      case 'contacts':
        return contacts()
      case 'person':
        return person(id)
      case 'hello': {
        const result = perform({ type: 'greet', target: id })
        if (result.ok)
          dialog(
            audience(id),
            `<p>${e(result.message)}</p>`,
            btn('close', '先离开', '', 'subtle') +
              (me.known.includes(id) ? btn('person', '查看来往', 'mail', 'primary', id) : ''),
          )
        break
      }
      case 'letter':
        return compose(id)
      case 'broadcast':
        return compose(-1)
      case 'send': {
        const text = $('#letter').value
        const intent = $('#intent')?.value
        const result = perform(
          id < 0
            ? { type: 'post', text, beacon: $('#beacon').value === 'yes' }
            : { type: 'write', target: id, text, ...(intent ? { intent } : {}) },
        )
        if (result.ok) {
          closeDialog()
          notify(result.message)
        }
        break
      }
      case 'invite':
        return invite(id)
      case 'offer': {
        tick()
        const at = Number($('#a-time').value)
        if (at <= w.min) {
          const island = $('#a-island').value,
            place = $('#a-place').value
          invite(id)
          $('#a-island').value = island
          $('#a-place').value = place
          notify('刚才选的时间已经过了。请重新选择。')
          return
        }
        const result = perform({
          type: 'invite',
          target: id,
          island: $('#a-island').value,
          place: $('#a-place').value,
          at,
        })
        if (result.ok) {
          closeDialog()
          notify(result.message)
        }
        break
      }
      case 'accept':
      case 'decline':
      case 'toDate':
        return answerCard(a, v)
      case 'diary':
        return diary()
      case 'origin':
        return dialog(
          '我的 Checkpoint',
          `<p class="quiet">${e(cp.name)} · ${e(cp.date)}　${hm(cp.startMinute)}</p>` + review(record.draft),
          btn('close', '合上手记', '', 'secondary'),
          'archive',
        )
      case 'saveNow':
        closeDialog()
        notify(persist() ? '游戏已保存。' : saveIssue)
        updateHUD()
        break
      case 'backup':
        return api.download()
      case 'leave':
        return commitAndReturn()
    }
  }

  const observer = new MutationObserver(() => updateScene())
  observer.observe(paper, { attributes: true, attributeFilter: ['open'] })
  mount(false)
  api.updateVolume()
  updateHUD()
  startHint()
  gameClock = setInterval(tick, 1000)
  return {
    command,
    flush() {
      if (pendingSave && !closed && !saveIssue) persist()
    },
    key(event) {
      if (event.repeat) return
      const key = event.key.toLowerCase()
      if (playback) {
        if (key === 'escape') cinema.exit()
        if (key === 'arrowleft') command('older')
        if (key === 'arrowright') command('newer')
        return
      }
      const action = {
        escape: 'gameMenu',
        f: 'here',
        i: 'bag',
        l: 'contacts',
        j: 'diary',
        m: 'cross',
        p: 'cinema',
        '/': 'places',
        g: 'places',
      }[key]
      if (action) {
        event.preventDefault()
        command(action)
      }
    },
    destroy() {
      closed = true
      clearInterval(gameClock)
      clearTimeout(refreshToken)
      cinema.destroy()
      office.destroy()
      observer.disconnect()
      scene.destroy()
    },
  }
}

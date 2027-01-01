import { createPocket } from './pocket.js'
import { createLanding, firstSteps, localCraft } from './landing.js'
import { exhibit } from './shelf-room.js'
import { createChestRoom } from './chest-room.js'
import { createFoldRoom } from './fold-room.js'
import { createKnotRoom } from './knot-room.js'
import { isCord } from './knot-table.js'
import { diaryWindow, contactWindow } from './diary.js'
import { createCinema } from './cinema.js'
import { createPostOffice } from './post-office.js'
import { createNotebook } from './notebook.js'
import { createTalkSheet } from './talk-sheet.js'
import { createSillRoom } from './sill-room.js'
import { isPot } from './sill.js'
import { createFairDesk } from './fair-desk.js'
import { createFairAlbum } from './fair-album.js'
import { createBreakRoom } from './break-room.js'
import { createBreadRoom } from './bread-room.js'
import { myTable } from './bread.js'
import { createAddressBook } from './address-book.js'
import { letterHeading, pairedLetters, previousLetter } from './letter-pair.js'
import { besideMe, inPerson } from './greeting-room.js'
import { deliveredToMe, whileAway } from './returning.js'
import { createAgenda } from './agenda.js'
import { currentVisit } from './reunion.js'
import { fairDesk } from './fair.js'
import { $, e, ic, btn, tool, link, row, avatar, dialog, closeDialog, notify } from './ui.js'
import { calendar, hm } from './origin.js'
import { advance, gatheringHere, PLACES, weatherAt, visibleEvents, who } from './world.js'
import { practice } from './life.js'
import { atOpenDay, openDay } from './visits.js'
import { INTENTS } from './letters.js'
import { intervene, minutesAt, recordSpace, storageProblem } from './vault.js'
import { createDiorama } from './diorama.js'
import { makeMap, playState, watchState, siteIcon, selfLook, localPeople } from './scenes.js'
import { review } from './journal.js'

const empty = (text) => `<p class="note">${e(text)}</p>`
const tab = (a, label, icon, shortcut, v = '') =>
  btn(a, label, icon, 'dock-tab', v, `title="${label}　${shortcut}"`)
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
  const returnSince = w.min - (api.passed ?? 0)
  let scene,
    flat = false,
    closed = false,
    going = '',
    walkingTo = null,
    playback = null
  let pendingSave = !!api.saveIssue,
    saveIssue = api.saveIssue || '',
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
      saveIssue = storageProblem(err)
      return false
    }
  }
  function saveStatus() {
    const { near, full } = recordSpace(record, w.min)
    if (!saveIssue && !near) return ''
    const text = saveIssue ? '未保存 · 请备份' : full ? '行动记录已满' : '记录将满'
    return btn(
      'gameMenu',
      text,
      'info',
      saveIssue ? 'ledger unsaved' : 'ledger',
      '',
      `aria-label="${text}，查看存档"`,
    )
  }
  function updateHUD() {
    const t = day()
    const weather = weatherAt(w, me.island)
    $('#game-day').innerHTML = `<button data-a="diary" title="查看日期与手记">
        ${ic(t.minute >= 360 && t.minute < 1080 ? 'sun' : 'moon', 26)}
        <span><b><span class="island-title">${e(me.island)}</span><time>${t.time}</time></b><small>${e(FORMATTER.format(Date.parse(t.date)))} · 第 ${t.day} 天 · ${weather}</small></span>
      </button>${saveStatus()}`
    const people = here()
    const seeing = people.find((p) => currentVisit(w, p.id))
    $('#here').innerHTML = atSite()
      ? seeing
        ? `<button data-a="person" data-v="${seeing.id}">${ic('calendar', 22)}
          <span>见到了${e(seeing.name)}<small>${e(me.place)} · 打开约纸</small></span>${ic('next', 17)}</button>`
        : `<button data-a="here">
        ${ic(siteIcon(me.place), 24)}<span>我在${e(me.place)}<small>${people.length ? people.length + ' 人在这里' : '在这里做点什么'}</small></span>${ic('next', 17)}</button>`
      : `<button data-a="places">${ic('pin', 24)}<span>散步中<small>找个地方停下</small></span>${ic('next', 17)}</button>`
    $('#scene-nav').innerHTML = going ? `<span class="route">前往 ${e(going)}…</span>` : ''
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
    if (
      w.min !== lastSaved &&
      !saveIssue &&
      !persist() &&
      paper.open &&
      paper.classList.contains('ledger-menu')
    ) {
      const focus = document.activeElement?.dataset.a
      menu()
      if (focus)
        Array.from(paper.querySelectorAll('button'))
          .find((b) => b.dataset.a === focus)
          ?.focus()
    }
    const menuStamp = $('[data-save-stamp]', paper)
    if (menuStamp) menuStamp.textContent = stamp(w.min)
    if (!playback && w.seq > before && w.events.some((x) => x.id > before && deliveredToMe(x)))
      notify('收到一条新消息，去「来往」看看。')
    refresh()
    if (!playback) {
      windows.update()
      desk.update()
      agenda.update()
      talk.update()
      table.update()
      refreshPresence()
      refreshGathering()
      if ($('#first-steps [data-return]')) startHint(true)
      landing.refresh(w.min)
    }
  }
  function perform(action, quiet = false) {
    tick()
    return applyNow(action, quiet)
  }
  function applyNow(action, quiet = false) {
    let result
    try {
      result = intervene(record, w, action)
    } catch (err) {
      if (err.code !== 'LEDGER_FULL') throw err
      result = { ok: false, message: err.message }
    }
    if (result.ok) {
      pendingSave = true
      if (!saveIssue) persist()
      refresh()
      const guided = landing.after(w.min, action.type)
      if (!guided) $('#first-steps').replaceChildren()
      if (!guided && me.breakWork?.source === w.seq) rests.tip()
    }
    const arrived = result.ok && action.type === 'travel' && (!action.island || landing.active())
    if (result.message && !quiet && !arrived) notify(result.message)
    return result
  }
  const selected = (place) => {
    going = place || ''
    if (!place) walkingTo = null
    updateHUD()
    landing.refresh(w.min)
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
    const retry = !!scene && !useMap
    let unavailable = false
    scene?.destroy()
    scene = null
    const opts = {
      onArrive: arrive,
      onUnavailable() {
        if (closed || flat) return
        going = ''
        walkingTo = null
        mount(true)
        updateHUD()
        if (!playback) notify('三维画面中断，已切换到平面地图。点右上角指南针可重试。')
      },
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
      scene?.destroy()
      flat = true
      surface.replaceChildren()
      scene = makeMap(surface, opts)
      updateScene()
      unavailable = true
      if (retry) notify('三维画面暂不可用，继续用平面地图。')
    }
    game.classList.toggle('use-map', flat)
    const toggle = $('[data-a="viewMap"]')
    toggle.title = toggle.ariaLabel = unavailable
      ? '已使用平面地图，点此重试三维视图'
      : flat
        ? '切回三维视图'
        : '切换平面地图'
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
  // Two crafts can offer identical sheets of paper. A new exhibit even of
  // the same craft changes the origin of the material. Never auto-accept it.
  const gatherKey = ({ site, theme, day, done }) =>
    JSON.stringify([me.island, me.place, day, site?.id, theme, done])
  const landing = createLanding(me, cp, record, {
    example: api.example,
    passed: api.passed,
    mealAt: () => myTable(w),
    offerAt() {
      if (!atSite() || going) return null
      const offer = gatheringHere(w)
      return {
        theme: offer.theme,
        done: offer.done,
        key: gatherKey(offer),
        knownHere: me.known.some((id) => who(w, id).island === me.island),
      }
    },
  })
  function refreshGathering() {
    const offer = paper.open && $('[data-gather]', paper)
    if (!offer || offer.dataset.gather === gatherKey(gatheringHere(w))) return
    const button = $('[data-a="collect"]', offer)
    if (button) {
      $('b', button).textContent = '这里有变化，再看看'
      $('small', button).textContent = '这次点按不会拾取材料'
    } else offer.innerHTML = row('here', '这里有变化', '重新看看展台和材料', 'eye')
    const title = $('.print > small', paper)
    if (title) title.textContent = '刚才看到的展品'
    delete offer.dataset.gather
  }
  let nearby = ''
  function whoIsHere(people) {
    return people
      .map(
        (p) =>
          agenda.currentLink(p.id) ||
          besideMe(
            p.id,
            !me.known.includes(p.id) && me.passing?.[p.id] ? '见过的身影' : audience(p.id),
            p.activity,
            selfLook(w, p.id),
          ),
      )
      .join('')
  }
  function site(changed = false) {
    if (!atSite()) return places()
    const offer = gatheringHere(w)
    const { site: found, theme: th, done } = offer
    const key = gatherKey(offer)
    nearby = whoIsHere(here())
    const fair = atOpenDay(w) ? openDay(w) : null
    const materials = !th
      ? ''
      : !done
        ? row(
            'collect',
            '拾取' + practice(th).material,
            '可制作' + practice(th).small + ' · 这里一天一次',
            'shell',
            key,
          )
        : empty(fair ? '今天已找过材料，还可以到开放日的桌边坐坐。' : '今天已经在这里找过材料。明天再来吧。')
    const pickup = th ? `<div data-gather="${e(key)}" aria-live="polite">${materials}</div>` : ''
    const guide = !!$('#first-steps article[data-landing]:not([data-evening])')
    const where =
      me.place === '码头' && me.island === me.home && guide
        ? '我住在这座岛上。还有' +
          '零一两三四五六七八'[record.draft.count] +
          '个我，各住一座岛。可以坐船去看看。'
        : caption[me.place]
    const content = `<p>${changed ? '材料换了，刚才没取东西。' : where}</p>
      ${guide ? pickup : ''}
      ${rests.siteLink()}
      ${table.siteLink()}
      ${fair ? row('fair', fairDesk(w)?.page ? '回到开放日的桌边' : '开放日 · ' + fair.activity, '今天 ' + hours(fair) + ' · 和拾取材料分开', 'pen', fair.day) : ''}
      <div data-nearby aria-live="polite">${nearby}</div>
      ${found ? `<article class="print"><small>${e(found.title)} · ${e(audience(found.maker))}</small><h3>《${e(found.name)}》</h3>${exhibit(found)}<p>${stamp(found.openedAt)} 留在了这里。</p></article>` : ''}
      ${me.place === '码头' ? office.boardLink() + row('cross', '乘船出发', '打开群岛海图', 'boat') + (me.island !== me.home ? row('seek', '读署名卡片', '翻看码头的公开通信地址', 'mail') : '') : ''}
      ${me.place === '码头' ? knots.siteLink() : ''}
      ${me.place === '码头' ? almanacRow() : ''}
      ${['码头', '图书馆'].includes(me.place) ? notebook.localLink() : ''}
      ${me.place === '电台' ? row('broadcast', '给群岛留句话', '公开内容可能被其他自己听到', 'sound') : ''}
      ${me.place === '住处' ? windows.entrance() + chest.entrance() + row('origin', '翻看共同起点', cp.name + ' · ' + cp.date, 'book') : ''}
      ${guide ? '' : pickup}
      ${row('bag', '打开背包', me.bag.length + ' 件随身物品' + (me.supper?.packet ? '　·　另有一个纸包' : ''), 'bag')}`
    dialog(me.island + ' · ' + me.place, content)
  }
  function places() {
    const accessible = PLACES.filter((x) => x !== '住处' || me.home === me.island)
    const visiblyHere = localPeople(w)
    dialog(
      '在' + me.island + '走走',
      `<p>${flat ? '点地图上的地名也能到。' : '点地面散步，点地名走过去。'}</p>
      <div class="site-list">${accessible
        .map((x) => {
          const list = visiblyHere.filter((p) => p.place === x)
          const info =
            x === me.place && atSite()
              ? '在这里'
              : list.length
                ? list.map((p) => audience(p.id)).join('、')
                : ''
          const here = x === me.place && atSite() && gatheringHere(w)
          const craft =
            x === '住处'
              ? '窗台和木箱'
              : here?.done
                ? '今天已取过材料'
                : here?.theme
                  ? practice(here.theme).small
                  : localCraft(cp, x)
          return row('go', x, [info, craft].filter(Boolean).join(' · '), siteIcon(x), x)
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
  function contacts() {
    tick()
    lastMark = w.seq
    updateHUD()
    const all = visibleEvents(w).filter((ev) => ['message', 'meeting', 'conversation'].includes(ev.kind))
    dialog(
      '来往',
      agenda.calendar() +
        (me.known
          .map((id) => {
            const p = who(w, id)
            const event = all.find((x) => x.participants.includes(id))
            return row(
              'person',
              p.name,
              event
                ? `${stamp(event.at)}　${event.withdrawn ? '已收回　' : event.actor === -1 && event.shot.people.length === 1 ? '我写道　' : letterHeading(event) ? letterHeading(event) + '　' : ''}${event.detail.slice(0, 42)}`
                : p.island +
                    (me.relationships[id]?.firstMet == null
                      ? me.passing?.[id]
                        ? ' · 点过头，还没交谈'
                        : ' · 已记下通信地址，尚未见面'
                      : ' · 已当面见过'),
              'mail',
              id,
            )
          })
          .join('') || empty('目前还没有通信地址。乘船到其他岛，在码头读署名卡片，或者亲自走到对方身边。')),
      btn('cross', '去海图看看', 'boat', 'primary'),
    )
  }
  // A contact sheet may outlive the encounter that opened it. Leave
  // drafts and other controls intact, and never follow someone who left.
  function refreshPresence() {
    if (!paper.open) return
    const entries = here()
    const board = $('[data-nearby]', paper)
    if (board) {
      const html = whoIsHere(entries)
      if (nearby !== html) {
        const old = board.contains(document.activeElement) && document.activeElement.dataset
        board.innerHTML = html
        nearby = html
        if (old) {
          const keep = Array.from(board.querySelectorAll('button')).find(
            (b) => b.dataset.a === old.a && b.dataset.v === old.v,
          )
          const focus = keep || $('[data-a="close"]', paper)
          focus?.focus({ preventScroll: true })
        }
      }
    }
    const head = $('[data-in-person]', paper)
    if (head) {
      const id = Number(head.dataset.inPerson)
      const near = entries.find((p) => p.id === id)
      const busy = near && (near.talkingUntil || near.withFriendUntil > w.min)
      const visiting = near && currentVisit(w, id)
      if (!near || busy || visiting) {
        $('[data-a="hello"]', paper)?.remove()
        if (!visiting) $('[data-a="bag"]', paper)?.remove()
      }
      const title = $('.present-activity', head)
      const status = near ? '在' + me.place + ' · ' + near.activity : '刚才在这里见过'
      if (title.textContent !== status) title.textContent = status
      if (!near) delete head.dataset.inPerson
      if (!busy) $('.waiting-on-talk', paper)?.remove()
    }
    for (const button of paper.querySelectorAll('[data-a="give"]')) {
      const id = Number(button.dataset.v.split(':')[0])
      const near = entries.find((p) => p.id === id)
      if (near && !near.talkingUntil && !(near.withFriendUntil > w.min)) continue
      const status = document.createElement('small')
      status.textContent = '这会儿不方便交给' + audience(id) + '了。东西还在我这里。'
      status.setAttribute('role', 'status')
      button.replaceWith(status)
    }
  }
  function person(id) {
    tick()
    const p = who(w, id)
    const near = here().find((q) => q.id === id)
    if (!p && !near) return contacts()
    const first = me.relationships[id]?.firstMet
    const paper = agenda.currentPaper(id)
    const fresh = !paper && near && talk.entrance(id)
    const card = agenda.first(id)
    const choosing = card?.overlap && near && w.min >= card.at
    const busy = near && (near.talkingUntil || near.withFriendUntil > w.min)
    const passed = me.passing?.[id]
    const contact =
      first != null
        ? stamp(Math.min(first, passed?.since ?? first)) + ' 第一次见面'
        : passed
          ? stamp(passed.at) + ' 点过头，还没交谈'
          : p
            ? '还没当面见过'
            : '这张脸有点眼熟。'
    const lines = p ? contactWindow(visibleEvents(w), id) : []
    dialog(
      p?.name || (passed ? '见过的身影' : '熟悉的身影'),
      `<div class="who${paper ? ' prior-contact' : ''}" ${near ? 'data-in-person="' + id + '"' : ''}>
      <div class="portrait mini">${avatar(selfLook(w, id))}</div>
      <p><span class="present-activity">${near ? '在' + e(me.place) + ' · ' + e(near.activity) : '通信地址 · ' + e(p.island)}</span><small>${contact}</small></p></div>
      ${paper || fresh || (busy ? '<p class="note waiting-on-talk">正在和人说话，过会儿再来吧。</p>' : near && !choosing ? row('hello', '打个招呼', first != null ? '看看现在方不方便聊聊' : '停下来说话就交换署名卡', 'user', id) : '')}
      ${
        p
          ? agenda.personal(id) +
            `
        ${address.note(id)}
        ${notebook.personLink(id)}
        ${rests.itemLink(id)}
        ${row('letter', '写封信', '问候、聊聊过去或说说自己想要的距离', 'pen', id)}
        ${!paper && !card ? row('invite', '约个时间见面', '对方可以拒绝或改约', 'calendar', id) : ''}
        ${near && !busy ? row('bag', '想送点东西', '打开随身背包', 'heart') : ''}
        ${address.settingsLink(id)}
        ${lines.length ? '<h3>最近的来往</h3>' + entries(lines, id) : ''}`
          : ''
      }`,
      p ? link('contacts', '所有来往', 'left') : '',
    )
  }
  function entries(list, id = -1) {
    const clip = folds.entryButtons(id)
    const pairs = pairedLetters(list)
    return list
      .map(
        (x) => `<article class="entry">
      <div class="entry-when"><small>${stamp(x.at)}　·　${x.actor === -1 ? '我' : e(audience(x.actor))}</small>${clip(x)}</div><b>${e(letterHeading(x) || x.verb)}${x.withdrawn ? ' · 已收回' : ''}</b>
      <p>${e(x.detail)}</p>${previousLetter(pairs.get(x.id), stamp)}</article>`,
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
  function diary() {
    tick()
    const c = day()
    const list = diaryWindow(visibleEvents(w))
    dialog(
      '我的手记',
      `<div class="day-overview"><b>${c.date}　${c.time}</b><p>第 ${c.day} 天　·　${e(me.island)}　·　${me.away ? '散步中' : e(me.place)}</p>
      <small>只记录我亲历或获知的事。旁观片段不会写进我的记忆。</small></div>
      ${row('origin', '出发前的我', cp.date + '　' + hm(cp.startMinute), 'user')}
      ${folds.indexLink()}
      ${album.entrance()}
      ${rests.diaryLink()}
      ${table.diaryLink()}
      ${agenda.diaryLink()}
      ${notebook.indexLink()}
      <h3>最近发生的事</h3>${entries(list)}`,
    )
  }
  function menu() {
    const { rows, units, near, full } = recordSpace(record, w.min)
    const usage = near
      ? `<p class="warning">${
          full
            ? '行动记录已满。仍能旁观、看手记和导出备份。'
            : '行动记录将满。最多再记 ' +
              rows +
              ' 笔，文字空间还剩约 ' +
              units +
              ' 个字符。步行一次常要记两笔。长信会多占些地方。'
        }
      导出能保留经历，重新导入仍有相同上限。</p>`
      : ''
    const backup = row('backup', '导出备份', '明文 JSON · 请妥善保管', 'save')
    dialog(
      '群岛生活',
      `<small>${saveIssue ? '最新进度只在此窗口' : '本机独立存档'}　·　${e(cp.name)}　·　<span data-save-stamp>${stamp(w.min)}</span></small>
      ${saveIssue ? `<p role="alert" class="warning">还没保存。${e(saveIssue)}</p>` : ''}${usage}
      ${saveIssue ? backup : ''}
      ${row('origin', '出发前的我', '习惯、选择和往事', 'book')}
      ${row('saveNow', saveIssue ? '重试保存' : '保存到本机', saveIssue ? '成功后继续自动存档' : '行动后自动存档', 'check')}
      ${saveIssue ? '' : backup}
      ${row('screen', '切换全屏', '', 'expand')}
      ${row('openArrival', '登岛提示', '接着做自己的事，或旁观另一个我', 'compass')}
      ${row('help', '玩法与隐私', '', 'info')}
      ${row('leave', '回到扉页', '离开后按实际经过的时间继续', 'fold')}`,
      btn('close', '继续生活', 'right', 'primary'),
      'ledger-menu',
    )
  }
  const windows = createSillRoom(w, { perform, stamp, atSite, tick })
  const desk = createFairDesk(w, { perform, stamp, atSite, tick })
  const album = createFairAlbum(w)
  const rests = createBreakRoom(w, { perform, stamp, atSite, tick })
  const table = createBreadRoom(w, { tick, applyNow, atSite, stamp })
  const notebook = createNotebook(w, { tick, applyNow, atSite, stamp, changeSite })
  const talk = createTalkSheet(w, { tick, applyNow, atSite, stamp })
  const address = createAddressBook(w, { tick, applyNow, stamp, person })
  const agenda = createAgenda(w, { tick, applyNow, atSite, stamp, changeSite, person, talk })
  function savePaper() {
    pendingSave = true
    const ok = persist()
    updateHUD()
    return ok
  }
  const folds = createFoldRoom(w, record, { stamp, tick, save: savePaper, diary, person })
  const office = createPostOffice(w, record, { perform, stamp, atSite, save: savePaper })
  const knots = createKnotRoom(w, record, { atSite, tick, stamp, office, save: savePaper })
  const chest = createChestRoom(w, record, {
    atSite,
    stamp,
    audience,
    tick,
    applyNow,
    unsaved: () => !!saveIssue,
  })
  const pocket = createPocket(w, { stamp, audience, here, windows, office, table, chest, knots })
  const cinema = createCinema(w, record, {
    stamp,
    backToBreak: (id) => rests.past(id),
    backToBread: table.diary,
    backToMeet: agenda.pages,
    save: savePaper,
    show(shot) {
      if (!!shot !== !!playback) $('#notice')?.classList.remove('show')
      playback = shot ? { current: shot } : null
      going = ''
      walkingTo = null
      game.classList.toggle('watching', !!shot)
      refresh()
      if (!shot) landing.refresh(w.min)
    },
  })
  function startHint(again = false) {
    let title, body, controls
    const prior = api.passed
    const summary = prior >= 2 ? whileAway(w, prior, stamp, returnSince) : null
    if (
      !again &&
      firstSteps(record.log) &&
      (!summary || (summary.action === 'cinema' && !me.sill && !me.supper?.packet))
    )
      return landing.draw(w.min)
    if (prior >= 2) {
      title = '欢迎回来，' + cp.name
      body = summary.text
      controls = link(
        summary.action,
        summary.label,
        { contacts: 'mail', diary: 'book', cinema: 'film', person: 'calendar' }[summary.action],
        summary.target ?? '',
      )
      if (me.sill && me.island === me.home)
        controls +=
          atSite() && me.place === '住处'
            ? link('window', '看看窗台', 'sprout')
            : link('go', '回住处', 'home', '住处')
      if (me.supper?.packet) controls += link('breadTable', '看看纸包', 'bread')
    } else return
    const hint = $('#first-steps')
    const article = `<article ${prior >= 2 ? 'data-return' : ''}><div class="spread"><b>${e(title)}</b>${tool('dismiss', '收起', 'close')}</div>
      <p>${e(body)}</p><div class="inline">${controls}</div></article>`
    if (again && (!hint.firstChild || hint.querySelector('p')?.textContent === body)) return
    const before = hint.contains(document.activeElement) ? document.activeElement.dataset.a : ''
    hint.innerHTML = article
    if (before)
      (
        Array.from(hint.querySelectorAll('button')).find((b) => b.dataset.a === before) || $('button', hint)
      )?.focus({ preventScroll: true })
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
    if (!landing.active() && (a === 'cinema' || a === 'window' || a === 'peekNext'))
      $('#first-steps').replaceChildren()
    if (
      cinema.command(a, v) ||
      playback ||
      knots.command(a, v) ||
      folds.command(a, v) ||
      chest.command(a, v) ||
      table.command(a, v) ||
      rests.command(a, v) ||
      agenda.command(a, v) ||
      talk.command(a, v) ||
      notebook.command(a, v) ||
      address.command(a, v) ||
      office.command(a, v) ||
      windows.command(a, v) ||
      album.command(a, v) ||
      desk.command(a, v)
    )
      return
    switch (a) {
      case 'openArrival':
      case 'foldArrival':
        closeDialog()
        landing.toggle(a === 'openArrival', w.min)
        break
      case 'dismiss':
        $('#first-steps').replaceChildren()
        break
      case 'viewMap':
        going = ''
        walkingTo = null
        mount(!flat)
        updateHUD()
        landing.refresh(w.min)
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
        tick()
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
        return pocket.bag()
      case 'bagBack':
        return pocket.bag(id)
      case 'item':
        return pocket.item(id)
      case 'make': {
        closeDialog()
        const result = perform({ type: 'make', item: id }, true)
        if (result.ok && isPot(me.bag[0])) windows.crafted(me.bag[0])
        else if (result.ok && isCord(me.bag[0]) && !$('#first-steps article[data-landing]'))
          knots.crafted(me.bag[0])
        else if (!result.ok || !$('#first-steps .landing-kept')) notify(result.message)
        break
      }
      case 'collect': {
        tick()
        if (!atSite() || v !== gatherKey(gatheringHere(w))) {
          if (atSite()) return site(true)
          return notify('已经走开了，没取到材料。')
        }
        closeDialog()
        const result = applyNow({ type: 'collect' }, true)
        if (result.ok && me.bag[0].theme === '种植') windows.gathered()
        else if (!result.ok || !$('#first-steps .landing-kept')) notify(result.message)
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
            inPerson(selfLook(w, id), result) + talk.entrance(id),
            btn('close', '先到这里', '', 'subtle') +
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
      case 'diary':
        return diary()
      case 'origin':
        return dialog(
          '出发前的我',
          review(record.draft),
          btn('close', '合上手记', '', 'secondary'),
          'archive',
        )
      case 'saveNow':
        if (persist()) {
          closeDialog()
          notify('游戏已保存。')
        } else {
          menu()
          $('#paper [data-a="saveNow"]')?.focus()
        }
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
      knots.destroy()
      observer.disconnect()
      scene.destroy()
    },
  }
}

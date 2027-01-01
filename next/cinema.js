import { $, e, ic, btn, link, row, avatar, dialog, closeDialog, notify } from './ui.js'
import { calendar } from './origin.js'
import { markFrame, noteScreening } from './vault.js'
import { opening, cover, catalogue, ownScene, tablePeer, besidePeer, firstProject } from './glimpse.js'
import { savedFilmMark } from './film-marks.js'
import { windowCaption, windowPicture } from './sill-room.js'
import { fairPicture } from './fair-album.js'
import { myBreakFrames, pauseCuts } from './break-frame.js'
import { mealPages } from './bread-frame.js'
import { mealRows } from './bread-room.js'
import { benchRows, deskView } from './shelf-room.js'
import { meetingPages } from './meet-frame.js'
import { visibleEvents } from './events.js'
import { selfLook, reels } from './scenes.js'
import { collection, highlights } from './threads.js'

// The film only joins lines people actually spoke to each other. It cannot
// look up a private friendship, a plan for tomorrow or an unsent question.
function conversationsWith(shots, owner) {
  const pairs = new Map()
  for (const shot of shots) {
    const peer = tablePeer(shot, owner)
    if (peer === null) continue
    if (!pairs.has(peer)) pairs.set(peer, [])
    pairs.get(peer).push(shot)
  }
  const groups = []
  for (const [peer, moments] of pairs) {
    const here = new Set(moments.map((s) => s.id))
    const first = moments.find((s) => here.has(s.recalledId))
    const latest = moments.at(-1)
    const use = new Set([moments[0].id, first?.id, first?.recalledId, latest.id, latest.recalledId])
    groups.push({ peer, recalled: !!first, steps: moments.filter((s) => use.has(s.id)) })
  }
  return groups.sort((a, b) => b.steps.at(-1).id - a.steps.at(-1).id)
}

// The film catalogue contains only displayable snapshots. No plans, private
// reasons, action handlers, message bodies or writable character references.
export function programme(w, owner, marker = null) {
  const shots = reels(w, owner).reverse()
  const days = new Map()
  for (const shot of shots) {
    const number = calendar(w.checkpoint, shot.at).day
    if (!days.has(number)) days.set(number, [])
    days.get(number).push(shot)
  }
  const works = collection(w, owner)
  const origin = shots.find((x) => x.kind === 'opportunity')
  const featured = []
  // Keep the original decision visible even when many later works exist.
  for (const pick of [works[0], works.find((x) => x.firstCompleted), works.find((x) => x.initial)]) {
    if (pick && !featured.includes(pick)) featured.push(pick)
  }
  const after = marker == null ? [] : shots.filter((s) => s.id > marker)
  const paper = shots.filter((s) => s.kind === 'postcard')
  const plant = shots.filter((s) => s.sill || s.sillOrigin)
  const fair = shots.filter((s) => s.fairPage)
  const pauses = shots.filter((s) => s.breakPose)
  const plantTitle = plant.some((s) => s.sill)
    ? '窗台上的一盆苗'
    : plant.some((s) => s.place === '菜园')
      ? '菜园里的种子'
      : '收下的育苗盆'
  const conversations = conversationsWith(shots, owner)
  const bookmarked =
    marker == null ? null : (shots.find((s) => s.id === marker) ?? savedFilmMark(w, owner, marker))
  return {
    owner,
    shots,
    days,
    works,
    featured,
    origin,
    after,
    marker,
    paper,
    plant,
    plantTitle,
    fair,
    pauses,
    meals: mealPages(shots, owner),
    offers: shots.filter((s) => s.peerGift),
    bench: shots.filter((s) => s.bench),
    conversations,
    bookmarked,
  }
}

export function createCinema(w, record, { show, save, stamp, backToBreak, backToMeet, backToBread }) {
  const holder = $('#cinema')
  const caption = (shot) => stamp(shot.at) + ' · ' + shot.verb
  const name = (id) => w.people[id].name
  const dateOf = (shot) => calendar(w.checkpoint, shot.at)
  const at = (id) => record.markers?.[id] ?? null
  const portrait = (id) => `<div class="portrait mini">${avatar(selfLook(w, id))}</div>`
  const dateTitle = (list) => {
    const c = dateOf(list[0])
    return `第 ${c.day} 天　·　${c.date}`
  }
  let session = null,
    timer = null,
    current = null,
    page = null

  function beginStory(id) {
    const start = opening(w, id)
    if (!start) return chooseFilm()
    page = null
    launch(id, start.shots, 0, start.title, { first: true })
  }

  function chooseFilm(all = false) {
    pause()
    const { watched, priorPins, known, next } = catalogue(w, record)
    const count = w.people.length
    const seen = new Set([...watched, ...priorPins])
    const visible = (id) => {
      const seenIt = seen.has(id)
      const marker = at(id)
      const label = marker ? '回到书签' : seenIt ? '最近一幕' : '第一幕'
      const action = marker ? 'peekMarked' : seenIt ? 'showFilm' : 'peekFirst'
      return `<div class="film-row shelf-row">
          <button class="list-row" data-a="${action}" data-v="${id}">
          ${portrait(id)}<span><b>${e(name(id))}</b>
          <small>${marker ? ic('marked', 15) : ''}${label}</small></span>
          ${ic('play', 16)}</button>
          ${btn('filmIndex', '选片', 'book', 'secondary', id, `aria-label="在${e(name(id))}的生活中选片"`)}
        </div>`
    }
    const group = (title, ids) =>
      ids.length ? `<h3>${title}</h3><div class="film-list">${ids.map(visible).join('')}</div>` : ''
    const visiting = !seen.size
    const first =
      next == null
        ? ''
        : visiting
          ? `<button type="button" data-a="peekNext" class="first-reel">${cover(w, true)}</button>`
          : link('peekNext', '再看一个人', 'film')
    const book = group('留下书签的片段', priorPins)
    const familiar = group('有地址，还没看过', known)
    const showAll = next !== null ? link('filmFind', '展开全部 ' + count + ' 位的名字', 'users') : ''
    const hint = `<small class="first-note">片段只有玩家能看。想写信，可以去对方岛上的码头读署名卡。</small>`
    const follow =
      all || current || !watched.length
        ? ''
        : watched.length > 1
          ? row('chooseWork', '最初的打算', '从出发那天看起', 'book')
          : followRow(watched[0])
    const peer = besidePeer(current, session?.owner)
    const nearby = current?.peerGift ? '刚才一起看作品的那一位' : '刚才同桌的那一位'
    const beside =
      peer !== null && !seen.has(peer) && !known.includes(peer)
        ? row('peekBeside', '也看看' + name(peer), nearby + ' · 从第一幕看起', 'user')
        : ''
    const front = `${visiting && !current ? '<p>我们带着同一张明信片靠岸。另一个我先想做什么？</p>' : ''}
      ${beside}${follow}
      ${first}
      ${group('看过的生活', watched.slice().reverse())}
      ${book}${familiar}${hint}
    `
    dialog(
      all ? '按名字找' : '另一个我',
      all ? hint + `<div class="film-list">${w.people.map((p) => visible(p.id)).join('')}</div>` : front,
      (current ? link('resumeFilm', '回到片段', 'left') : '') +
        (all ? link('filmList', '收起名单', 'left') : showAll),
      'film-library film-shelf',
    )
  }

  function followRow(owner) {
    const plan = firstProject(collection(w, owner), owner)
    return plan
      ? row(
          'firstWork',
          name(owner) + '的《' + plan.title + '》',
          plan.steps.length === 1 ? '出发时的打算' : '从出发那天看起',
          'book',
          owner,
        )
      : row('filmIndex', name(owner), '翻看留下的片段', 'film', owner)
  }

  function followOrBookmark(owner) {
    const marker = at(owner)
    const bookmark =
      marker == null
        ? ''
        : btn(
            'peekMarked',
            '回到书签',
            'marked',
            'secondary',
            owner,
            `aria-label="回到${e(name(owner))}的书签"`,
          )
    return `<div class="film-row">${followRow(owner)}${bookmark}</div>`
  }

  function workRow(work) {
    const last = work.steps.at(-1)
    const tag = work.initial
      ? '最初的计划'
      : work.firstCompleted
        ? '第一件作品'
        : work.firstOpened
          ? '第一次开放'
          : work.theme
    return row('filmWork', '《' + work.title + '》', tag + '　·　' + caption(last), 'book', work.id)
  }

  function index(id, day = null) {
    pause()
    page = programme(w, id, at(id))
    const { works, featured, origin, days, marker, after, paper, conversations } = page
    const peers = catalogue(w, record)
    const familiar = new Set([...peers.known, ...peers.priorPins, ...peers.watched])
    const dates = Array.from(days.keys()).reverse()
    const number = day ?? dates[0]
    const more = works.filter((w) => !featured.includes(w))
    const actions = `<div class="film-tabs">
      ${origin ? btn('filmFirst', '第一个决定', 'anchor', 'secondary', id) : ''}
      ${btn('filmDates', '按日翻看', 'calendar', 'secondary', number)}
    </div>`
    const pin = marker
      ? `<div class="watch-pin">
      ${
        after.length
          ? row(
              'filmAfter',
              '从书签接着看',
              after.length + ' 个留存片段 · ' + caption(after.at(-1)),
              'marked',
            )
          : '<p>上回看到的地方还没有新片段。</p>'
      }
      <div class="spread">
        ${page.bookmarked ? link('filmPast', '回到书签', 'bookmark') : `<small>找不到当时的画面了。</small>`}
        ${link('filmUnmark', '取下', 'close', id)}
      </div></div>`
      : ''
    dialog(
      name(id) + '的生活',
      `${actions}${pin}
      <h3>一件事的后来</h3>
      ${paper.length ? row('filmPaper', '候船室的那张纸', caption(paper.at(-1)), 'pen') : ''}
      ${page.plant.length ? row('filmPlant', page.plantTitle, caption(page.plant.at(-1)), 'sprout') : ''}
      ${page.fair.length ? row('fairFilm', '开放日的手记', '选页 · ' + caption(page.fair.at(-1)), 'calendar') : ''}
      ${page.pauses.length ? row('breakFilm', '忙了一阵以后', '歇息选段 · ' + caption(page.pauses.at(-1)), 'sun') : ''}
      ${page.meals.length ? row('breadFilms', '最后一角面包', '从晚饭看起 · ' + stamp(page.meals[0].frames[0].at), 'bread') : ''}
      ${page.offers.length ? row('offerFilms', '递到手边的作品', page.offers.length + ' 幕选段 · ' + stamp(page.offers.at(-1).at), 'bag') : ''}
      ${page.bench.length ? row('benchFilms', '手边的记号', page.bench.length + ' 幕选段 · ' + stamp(page.bench.at(-1).at), 'pen') : ''}
      ${featured.map(workRow).join('') || '<p>等他们留下第一段故事。</p>'}
      ${more.length ? `<details><summary>其他留有片段的作品　${more.length} 件</summary>${more.map(workRow).join('')}</details>` : ''}
      ${
        conversations.length
          ? '<h3>在长桌旁说过的话</h3>' +
            conversations
              .map(({ peer, steps, recalled }) =>
                row(
                  'filmTalk',
                  '和' +
                    (familiar.has(peer) ? name(peer) : '另一位自己') +
                    (recalled ? '又聊起了那天的事' : '聊了十分钟'),
                  steps.length + ' 幕选段　·　' + stamp(steps.at(-1).at),
                  'user',
                  peer,
                ),
              )
              .join('')
          : ''
      }
      <p class="quiet">近期可按日翻看，更久以前只保留选段。片段只记录发生过的动作。</p>`,
      link('filmList', '换个人', 'left') + btn('showFilm', '最近一刻', 'play', 'primary', id),
      'film-library',
    )
  }

  function dates(number) {
    const { days, owner } = page
    const selected = days.get(number)
    if (!selected?.length) return index(owner)
    const groups = [...days.values()].reverse()
    const position = groups.indexOf(selected)
    const select = `<label class="field"><b>选择有留存片段的日子</b>
      <select id="reel-date">${groups
        .map((group) => {
          const day = dateOf(group[0]).day
          return `<option value="${day}" ${day === number ? 'selected' : ''}>${dateTitle(group)} · ${group.length} 段</option>`
        })
        .join('')}</select></label>`
    page.number = number
    const adjacent = (offset, label, icon) => {
      const g = groups[position + offset]
      const to = g && dateOf(g[0]).day
      const text = g && Math.abs(to - number) > 1 ? '到第 ' + to + ' 天' : label
      return btn('filmDates', text, icon, 'link', to ?? '', g ? '' : 'disabled')
    }
    dialog(
      name(owner) + '的日历',
      select +
        `<div class="spread film-days">
      ${adjacent(1, '上一天', 'prev')}${adjacent(-1, '下一天', 'next')}</div>
      ${selected.map((shot, i) => row('filmDayShot', dateOf(shot).time + '　' + shot.verb, shot.island + ' · ' + shot.place, 'play', i)).join('')}`,
      link('filmIndex', '作品和书签', 'left', owner) + btn('filmDayPlay', '从这天开始看', 'play', 'primary'),
      'film-library',
    )
    $('#reel-date').onchange = (event) => dates(+event.target.value)
  }

  function work(id) {
    const entry = page.works.find((x) => x.id === id)
    if (!entry) return index(page.owner)
    page.entry = entry
    const short = highlights(entry)
    const play =
      short.length < entry.steps.length
        ? '精选 ' + short.length + ' 幕'
        : short.length > 1
          ? '连看 ' + short.length + ' 幕'
          : '看这一幕'
    dialog(
      '《' + entry.title + '》',
      `<div class="film-origin">${portrait(page.owner)}<span><b>${e(name(page.owner))}的${e(entry.theme)}</b>
        <small>从 ${stamp(entry.startedAt)} 开始 · 已留下 ${entry.steps.length} 段</small></span></div>
        ${entry.steps.map((step, i) => row('filmWorkStep', step.verb, stamp(step.at) + '　' + step.place, 'play', i)).join('')}
        ${entry.initial && entry.steps.length === 1 ? '<p class="quiet">这件事只拍到了出发时的打算。</p>' : ''}`,
      link('filmIndex', '选片', 'left', page.owner) +
        (entry.steps.length > 1
          ? btn('filmWorkStep', '最近一幕', '', 'secondary', entry.steps.length - 1)
          : '') +
        btn('filmShort', play, 'play', 'primary'),
      'film-library',
    )
  }
  function launch(owner, list, start = 0, title = '', { auto = false, first = false } = {}) {
    if (!list[start]) return
    pause()
    closeDialog()
    session = { owner, list, index: start, title, auto, remaining: 5, first }
    showFrame(true)
  }
  function showFrame(start = false) {
    clearTimeout(timer)
    const previous = holder.contains(document.activeElement) ? document.activeElement : null
    const action = previous?.dataset.a
    const { owner, list, index, title } = session
    const shot = list[index]
    current = shot
    if (list.length === 1 || index === list.length - 1 || session.remaining <= 1) session.auto = false
    const { before, after } = pauseCuts(list, index)
    const skip = (gap, side) =>
      gap === 0 ? '' : gap === null ? side + '间隔未记' : side + '略去 ' + gap + ' 回'
    const cut = [skip(before, '此前'), skip(after, '此后')].filter(Boolean).join('　·　')
    // Stop before a gap. An edited reel that goes straight to the first
    // change of seat can make that change look like a daily event.
    if (after !== 0) session.auto = false
    const startOver = index === list.length - 1
    const mine = owner === -1
    const solo =
      (session.first || shot.kind === 'opportunity') &&
      ownScene(shot, owner) &&
      !shot.fairPage &&
      !shot.meetingPose &&
      !shot.sill &&
      !shot.breakPose
    holder.classList.toggle('single-scene', solo || !!shot.bread || !!shot.bench)
    const back = shot.meetingPose ? 'backToMeet' : shot.bread ? 'backToBread' : 'backToBreak'
    const longName = !mine && name(owner).length > 5
    holder.innerHTML = `<header class="cinema-head${longName ? ' long-name' : ''}">
      ${mine ? btn(back, '翻手记', 'left', 'secondary') : btn('filmList', '换个人', 'left', 'secondary')}
      <div tabindex="-1" role="heading" aria-level="2" aria-describedby="film-detail">${mine ? '<span>我的手记</span><small>回看那天的我</small>' : `<span>旁观　/　${e(name(owner))}</span><small>岛上的我看不到这段回放</small>`}</div>
      ${btn('returnHere', mine ? '回到此刻' : '回到我身边', 'close', 'secondary')}</header>
      <article class="subtitle${shot.meetingPose || shot.peerGift ? ' meeting-subtitle' : shot.breakPose ? ' rest-subtitle' : shot.bread ? ' bread-subtitle' : ''}">
        <div class="film-strip">
        ${mine ? ic('book', 18) : btn('filmIndex', '选片', 'book', 'link', owner)}
        <small>${e(title || stamp(shot.at))}</small>
        ${mine ? ic('sun', 18) : btn('filmMark', at(owner) === shot.id ? '已标记' : '放书签', at(owner) === shot.id ? 'marked' : 'bookmark', 'link')}
        </div>
        <h2>${e(shot.verb)}</h2><small>${title ? stamp(shot.at) + '　·　' : ''}${e(shot.island)}，${e(shot.place)}</small>
        ${shot.sill ? btn('filmWindow', '凑近看', 'eye', 'sill-zoom') : ''}
        ${shot.fairPage ? btn('fairZoom', '看这一页', 'eye', 'sill-zoom') : ''}
        ${shot.bench ? btn('benchZoom', '看细节', 'eye', 'sill-zoom') : ''}
        <p id="film-detail">${e(shot.detail)}</p>
        ${cut ? `<div class="pause-cut" role="status">${e(cut)}</div>` : ''}
        <footer>
        ${btn('older', '更早', 'prev', '', 0, index === 0 ? 'disabled' : '')}
        <div class="inline">
          <span>${index + 1} / ${list.length}</span>
          ${
            list.length > 1
              ? btn(
                  'filmRun',
                  session.auto ? '暂停' : startOver ? '重看' : after !== 0 ? '续看' : '连看',
                  session.auto ? 'pause' : startOver ? 'reset' : 'play',
                )
              : mine
                ? ''
                : btn('filmThisDay', '按日看', 'calendar', '', dateOf(shot).day)
          }</div>
        ${btn('newer', '后来', 'next', '', 0, startOver ? 'disabled' : '')}
        </footer>
      </article>`
    show(shot)
    const detail = $('#film-detail', holder)
    if (detail.scrollHeight > detail.clientHeight) detail.tabIndex = 0
    // Replacing the control bar must not strand a keyboard user on the
    // page body. Preserve their button, or read the new scene at an edge.
    if (start || previous) {
      const button =
        !start && action
          ? Array.from(holder.querySelectorAll('button')).find((b) => b.dataset.a === action && !b.disabled)
          : null
      const focused = button ?? $('.cinema-head > div', holder)
      focused.focus({ preventScroll: true })
    }
    if (ownScene(shot, owner)) {
      try {
        if (noteScreening(record, owner, w) && !save()) notify('旁观暂留在这里，请导出备份。')
      } catch (err) {
        notify(err.message)
      }
    }
    if (session.auto)
      timer = setTimeout(
        () => {
          if (!session?.auto || document.hidden || $('#paper').open) return pause()
          session.index++
          session.remaining--
          showFrame()
        },
        Math.min(14000, Math.max(4400, shot.detail.length * 155)),
      )
  }
  function pause() {
    clearTimeout(timer)
    if (session?.auto) {
      session.auto = false
      const run = $('[data-a="filmRun"]', holder)
      if (run) run.innerHTML = ic('play') + '连看'
    }
  }
  function exit() {
    pause()
    closeDialog()
    session = null
    current = null
    page = null
    holder.classList.remove('single-scene')
    holder.replaceChildren()
    show(null)
    $('.dock [data-a="cinema"]')?.focus({ preventScroll: true })
  }
  function marker(owner, id) {
    markFrame(record, owner, id, w)
    const saved = save()
    notify(
      saved
        ? id
          ? '放好书签了。每位自己可以留一处。'
          : '已取下书签。'
        : '书签暂存于本次游戏，记得导出备份。',
    )
  }
  function changeMark(owner, next, fromIndex = false, confirmed = false) {
    const previous = at(owner)
    const old = previous && savedFilmMark(w, owner, previous)
    const onlyCopy = old && !reels(w, owner).some((s) => s.id === previous)
    if (onlyCopy && !confirmed) {
      const action = fromIndex ? 'filmForget' : 'filmReplace'
      dialog(
        next ? '移动书签？' : '取下书签？',
        `<p>「${e(caption(old))}」只留在这枚书签里。取下后就看不到那一幕了。</p>`,
        (fromIndex ? link('filmIndex', '保留', 'left', owner) : link('resumeFilm', '保留', 'left')) +
          btn(action, next ? '移到这一幕' : '仍然取下', 'bookmark', 'secondary', owner),
      )
      return
    }
    marker(owner, next)
    const lostCurrent = onlyCopy && current?.id === previous && session?.owner === owner
    if (lostCurrent) exit()
    if (fromIndex || lostCurrent) return index(owner)
    closeDialog()
    showFrame()
  }
  function command(a, v) {
    const id = Number(v)
    switch (a) {
      case 'peekNext': {
        const { next } = catalogue(w, record)
        if (next === null) chooseFilm()
        else beginStory(next)
        break
      }
      case 'peekFirst':
        beginStory(id)
        break
      case 'chooseWork':
        pause()
        dialog(
          '接着旁观',
          `<div class="film-list">${catalogue(w, record).watched.map(followOrBookmark).join('')}</div>`,
          link('filmList', '看别的片段', 'left'),
          'film-library',
        )
        break
      case 'firstWork': {
        if (!record.glimpses?.includes(id)) {
          chooseFilm()
          break
        }
        pause()
        page = programme(w, id, at(id))
        const entry = firstProject(page.works, id)
        if (entry) work(entry.id)
        else index(id)
        break
      }
      case 'peekBeside': {
        const peer = besidePeer(current, session?.owner)
        if (peer !== null) beginStory(peer)
        break
      }
      case 'filmFind':
        chooseFilm(true)
        break
      case 'peekMarked': {
        const chosen = programme(w, id, at(id)).bookmarked
        if (chosen) launch(id, [chosen], 0, '书签里的那一刻')
        else index(id)
        break
      }
      case 'cinema':
      case 'filmList':
        chooseFilm()
        break
      case 'resumeFilm':
        closeDialog()
        break
      case 'showFilm': {
        const shots = reels(w, id).slice(0, 5).reverse()
        page = null
        launch(id, shots, shots.length - 1)
        break
      }
      case 'filmIndex':
        index(id)
        break
      case 'filmPaper':
        launch(page.owner, page.paper, 0, '候船室的那张纸', { auto: true })
        break
      case 'filmPlant':
        launch(page.owner, page.plant, 0, page.plantTitle)
        break
      case 'fairFilm':
        launch(page.owner, page.fair, 0, '开放日的手记 · 选页')
        break
      case 'breakFilm':
        launch(page.owner, page.pauses, 0, '忙完后 · 歇息选段')
        break
      case 'offerFilms': {
        if (!page?.offers.length) break
        const { known, priorPins, watched } = catalogue(w, record)
        const seen = new Set([...known, ...priorPins, ...watched, page.owner])
        const who = (id) => (seen.has(id) ? name(id) : '另一位自己')
        const rows = page.offers
          .slice()
          .reverse()
          .map((s) => {
            const [from, to] = s.shot.people
            return row('offerFilm', who(from) + '递给' + who(to), stamp(s.at) + ' · ' + s.place, 'play', s.id)
          })
        dialog(
          '递到手边的作品',
          '<p>一件亲手做的东西，对方会收下吗？</p>' + rows.join(''),
          link('filmIndex', '选片', 'left', page.owner),
          'film-library',
        )
        break
      }
      case 'offerFilm': {
        const i = page?.offers.findIndex((s) => s.id === id)
        if (i >= 0) launch(page.owner, page.offers, i, '递到手边 · 选段')
        break
      }
      case 'benchFilms':
        if (page?.bench.length)
          dialog(
            name(page.owner) + '的手边',
            '<p>做东西时，习惯在哪儿留个记号？</p>' + benchRows(page.bench, stamp),
            link('filmIndex', '选片', 'left', page.owner),
            'film-library',
          )
        break
      case 'benchFilm': {
        const i = page?.bench.findIndex((s) => s.id === id)
        if (i >= 0) launch(page.owner, page.bench, i, '手边的记号 · 选段')
        break
      }
      case 'benchZoom': {
        if (current?.bench) {
          pause()
          dialog(
            name(session.owner) + '的手边',
            deskView(current, stamp, selfLook(w, session.owner)),
            link('resumeFilm', '回到片段', 'left'),
            'shelf-room',
          )
        }
        break
      }
      case 'breadFilms':
        if (page?.meals.length)
          dialog(
            name(page.owner) + '的最后一角面包',
            '<p>有热汤，有面包。那一角，是趁热吃掉，还是留到明天？</p>' + mealRows(page.meals, stamp),
            link('filmIndex', '选片', 'left', page.owner),
            'film-library',
          )
        break
      case 'breadFilm': {
        const meal = page?.meals.find((x) => x.source === id)
        if (meal) launch(page.owner, meal.frames, 0, '最后一角面包')
        break
      }
      case 'myBreadFilm': {
        if (current) break
        const meal = mealPages(visibleEvents(w), -1).find((x) => x.source === id)
        if (meal) launch(-1, meal.frames, 0, '最后一角面包')
        break
      }
      case 'backToBread': {
        if (!current?.bread || session?.owner !== -1) break
        const source = current.bread.source
        exit()
        backToBread(source)
        break
      }
      case 'myBreakFilm': {
        if (current) break
        const frames = myBreakFrames(w)
        const index = frames.findIndex((frame) => frame.id === id)
        if (index >= 0) launch(-1, frames, index, '忙完后 · 歇息选段')
        break
      }
      case 'backToBreak': {
        if (current?.actor !== -1 || current?.meetingPose || current?.bread) break
        const previous = current.id
        exit()
        backToBreak(previous)
        break
      }
      case 'myMeetingFilm': {
        if (current) break
        const page = meetingPages(visibleEvents(w)).find((p) => p.id === id)
        if (page) launch(-1, page.frames, 0, '和' + name(page.owner) + '见面')
        break
      }
      case 'backToMeet': {
        if (!current?.meetingPose || session?.owner !== -1) break
        const previous = current.appointment
        exit()
        backToMeet(previous)
        break
      }
      case 'fairZoom':
        if (current?.fairPage) {
          pause()
          dialog(
            name(session.owner) + '的开放日手记',
            fairPicture(w, current.fairPage, 'film-page'),
            link('resumeFilm', '回到片段', 'left'),
            'fair-album',
          )
        }
        break
      case 'filmWindow':
        if (current?.sill) {
          pause()
          dialog(
            name(session.owner) + '的窗台',
            windowPicture(w, current.sill, stamp, 'film-window') +
              `<p class="sill-info">${e(current.detail)}</p><p class="quiet">${e(windowCaption(current.sill))}</p>`,
            link('resumeFilm', '回到片段', 'left'),
            'sill-room',
          )
        }
        break
      case 'filmTalk': {
        const topic = page.conversations.find((c) => c.peer === id)
        if (topic) launch(page.owner, topic.steps, 0, '和' + name(id) + '说过的话 · 选段', { auto: true })
        break
      }
      case 'filmFirst':
        beginStory(id)
        break
      case 'filmThisDay':
        page = programme(w, session.owner, at(session.owner))
        if (!page.days.has(id) && page.bookmarked?.id === current?.id) {
          dialog(
            name(session.owner) + '的第 ' + id + ' 天',
            '<p>这一天只剩书签里的这一幕。取下书签后，就看不到了。</p>',
            link('resumeFilm', '回到片段', 'left') +
              btn('filmIndex', '看别的日子', 'book', 'secondary', session.owner),
          )
          break
        }
        dates(id)
        break
      case 'filmDates':
        dates(id)
        break
      case 'filmWork':
        work(v)
        break
      case 'filmShort': {
        const shots = highlights(page.entry)
        const cut = shots.length < page.entry.steps.length ? '选段' : ''
        launch(page.owner, shots, 0, '《' + page.entry.title + '》' + cut, { auto: true })
        break
      }
      case 'filmWorkStep':
        launch(page.owner, page.entry.steps, id, '《' + page.entry.title + '》')
        break
      case 'filmDayShot':
      case 'filmDayPlay': {
        const shots = page.days.get(page.number)
        launch(page.owner, shots, a === 'filmDayShot' ? id : 0, '这一天', { auto: a === 'filmDayPlay' })
        break
      }
      case 'filmAfter':
        launch(page.owner, page.after, 0, '上次放下书签之后')
        break
      case 'filmPast': {
        const position = page.shots.indexOf(page.bookmarked)
        if (position >= 0) launch(page.owner, page.shots, position)
        else if (page.bookmarked) launch(page.owner, [page.bookmarked], 0, '书签里的那一刻')
        break
      }
      case 'filmReplace':
      case 'filmMark': {
        if (!session || session.owner === -1) break
        pause()
        const { owner } = session
        changeMark(owner, at(owner) === current.id ? null : current.id, false, a === 'filmReplace')
        break
      }
      case 'filmForget':
      case 'filmUnmark':
        changeMark(id, null, true, a === 'filmForget')
        break
      case 'filmRun': {
        if (session.auto) pause()
        else {
          if (session.index + 1 === session.list.length) session.index = 0
          else if (pauseCuts(session.list, session.index).after !== 0) session.index++
          session.remaining = 5
          session.auto = true
          showFrame()
        }
        break
      }
      case 'older':
      case 'newer': {
        const i = session.index + (a === 'older' ? -1 : 1)
        if (session.list[i]) {
          pause()
          session.index = i
          showFrame()
        }
        break
      }
      case 'returnHere':
        exit()
        break
      default:
        return false
    }
    return true
  }
  function hidden() {
    if (document.hidden) pause()
  }
  document.addEventListener('visibilitychange', hidden)
  return {
    command,
    exit,
    destroy() {
      pause()
      document.removeEventListener('visibilitychange', hidden)
    },
  }
}

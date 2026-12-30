import { $, e, ic, btn, link, row, avatar, dialog, closeDialog, notify } from './ui.js'
import { calendar } from './origin.js'
import { markFrame } from './vault.js'
import { savedFilmMark } from './film-marks.js'
import { windowCaption, windowPicture } from './sill-room.js'
import { fairPicture } from './fair-album.js'
import { myBreakFrames } from './break-frame.js'
import { meetingPages } from './meet-frame.js'
import { visibleEvents } from './events.js'
import { selfLook, reels } from './scenes.js'
import { collection, highlights } from './threads.js'

// The film only joins lines people actually spoke to each other. It cannot
// look up a private friendship, a plan for tomorrow or an unsent question.
function conversationsWith(shots, owner) {
  const pairs = new Map()
  for (const shot of shots) {
    if (!shot.tableMoment || shot.shot.people.length !== 2) continue
    const peer = shot.shot.people.find((other) => other !== owner)
    if (!Number.isInteger(peer) || peer < 0) continue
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
    conversations,
    bookmarked,
  }
}

export function createCinema(w, record, { show, save, stamp, backToBreak, backToMeet }) {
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

  function chooseFilm() {
    pause()
    const links = w.people
      .map((p) => {
        const list = reels(w, p.id)
        const last = list[0]
        const marker = at(p.id)
        const after = marker && list.filter((x) => x.id > marker)
        const action = after?.length ? '︱ 书签后还有 ' + after.length + ' 段' : ''
        return `<div class="film-row">
        <button class="list-row" data-a="showFilm" data-v="${p.id}" ${last ? '' : 'disabled'}>
          ${portrait(p.id)}
          <span><b>${e(p.name)}</b>${marker ? ic('marked', 16) : ''}
          <small>${last ? e(caption(last)) : '还没留下片段'}${action}</small></span>
          ${ic('play', 16)}
        </button>
        ${btn('filmIndex', '选片', 'book', 'secondary', p.id, `aria-label="在${e(p.name)}的生活中选片"`)}
      </div>`
      })
      .join('')
    dialog(
      '另一个我',
      `<p>从同一个起点，他们把日子过成了什么样？</p>
      <div class="film-list">${links}</div>
      <p class="note">这是给玩家看的生活片段。书签只在这里使用。旁观不会给岛上的我增加见闻或通信地址。</p>`,
      current ? link('resumeFilm', '回到片段', 'left') : '',
      'film-library',
    )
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
      ${page.fair.length ? row('fairFilm', '开放日的手记', caption(page.fair.at(-1)), 'calendar') : ''}
      ${page.pauses.length ? row('breakFilm', '忙了一阵以后', caption(page.pauses.at(-1)), 'sun') : ''}
      ${featured.map(workRow).join('') || '<p>等他们留下第一段故事。</p>'}
      ${more.length ? `<details><summary>其他作品　${more.length} 件</summary>${more.map(workRow).join('')}</details>` : ''}
      ${
        conversations.length
          ? '<h3>在长桌旁说过的话</h3>' +
            conversations
              .map(({ peer, steps, recalled }) =>
                row(
                  'filmTalk',
                  '和' + name(peer) + (recalled ? '又聊起了那天的事' : '聊了十分钟'),
                  steps.length + ' 幕　·　' + stamp(steps.at(-1).at),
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
      return btn('filmDates', label, icon, 'link', g ? dateOf(g[0]).day : '', g ? '' : 'disabled')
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
    dialog(
      '《' + entry.title + '》',
      `<div class="film-origin">${portrait(page.owner)}<span><b>${e(name(page.owner))}的${e(entry.theme)}</b>
        <small>从 ${stamp(entry.startedAt)} 开始 · 已留下 ${entry.steps.length} 段</small></span></div>
        ${entry.steps.map((step, i) => row('filmWorkStep', step.verb, stamp(step.at) + '　' + step.place, 'play', i)).join('')}
        <p class="quiet">按事情发生的先后排列。还没有的结果，留给以后。</p>`,
      link('filmIndex', '选片', 'left', page.owner) +
        btn('filmShort', short.length > 1 ? '连看 ' + short.length + ' 幕' : '看这一幕', 'play', 'primary'),
      'film-library',
    )
  }
  function launch(owner, list, start = 0, title = '', auto = false) {
    if (!list[start]) return
    pause()
    closeDialog()
    session = { owner, list, index: start, title, auto, remaining: 5 }
    showFrame()
  }
  function showFrame() {
    clearTimeout(timer)
    const { owner, list, index, title } = session
    const shot = list[index]
    current = shot
    if (list.length === 1 || index === list.length - 1 || session.remaining <= 1) session.auto = false
    const startOver = index === list.length - 1
    const mine = owner === -1
    const back = shot.meetingPose ? 'backToMeet' : 'backToBreak'
    holder.innerHTML = `<header class="cinema-head">
      ${mine ? btn(back, '翻手记', 'left', 'secondary') : btn('filmList', '换个人', 'left', 'secondary')}
      <div>${mine ? '<span>我的手记</span><small>回看那天的我</small>' : `<span>旁观　/　${e(name(owner))}</span><small>岛上的我不会获得这段见闻</small>`}</div>
      ${btn('returnHere', mine ? '回到此刻' : '回到我身边', 'close', 'secondary')}</header>
      <article class="subtitle${shot.meetingPose ? ' meeting-subtitle' : ''}">
        <div class="film-strip">
        ${mine ? ic('book', 18) : btn('filmIndex', '选片', 'book', 'link', owner)}
        <small>${e(title || stamp(shot.at))}</small>
        ${mine ? ic('sun', 18) : btn('filmMark', at(owner) === shot.id ? '已标记' : '放书签', at(owner) === shot.id ? 'marked' : 'bookmark', 'link')}
        </div>
        <h2>${e(shot.verb)}</h2><small>${title ? stamp(shot.at) + '　·　' : ''}${e(shot.island)}，${e(shot.place)}</small>
        ${shot.sill ? btn('filmWindow', '凑近看', 'eye', 'sill-zoom') : ''}
        ${shot.fairPage ? btn('fairZoom', '看这一页', 'eye', 'sill-zoom') : ''}
        <p>${e(shot.detail)}</p>
        <footer>
        ${btn('older', '更早', 'prev', '', 0, index === 0 ? 'disabled' : '')}
        <div class="inline">
          <span>${index + 1} / ${list.length}</span>
          ${
            list.length > 1
              ? btn(
                  'filmRun',
                  session.auto ? '暂停' : startOver ? '重看' : '连看',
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
    holder.replaceChildren()
    show(null)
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
        launch(page.owner, page.paper, 0, '候船室的那张纸', true)
        break
      case 'filmPlant':
        launch(page.owner, page.plant, 0, page.plantTitle)
        break
      case 'fairFilm':
        launch(page.owner, page.fair, 0, '开放日的手记')
        break
      case 'breakFilm':
        launch(page.owner, page.pauses, 0, '忙了一阵以后')
        break
      case 'myBreakFilm': {
        if (current) break
        const frames = myBreakFrames(w)
        const index = frames.findIndex((frame) => frame.id === id)
        if (index >= 0) launch(-1, frames, index, '忙了一阵以后')
        break
      }
      case 'backToBreak': {
        if (current?.actor !== -1 || current?.meetingPose) break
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
        if (topic) launch(page.owner, topic.steps, 0, '和' + name(id) + '说过的话', true)
        break
      }
      case 'filmFirst': {
        const i = page.shots.indexOf(page.origin)
        launch(id, page.shots, i)
        break
      }
      case 'filmThisDay':
        page = programme(w, session.owner, at(session.owner))
        dates(id)
        break
      case 'filmDates':
        dates(id)
        break
      case 'filmWork':
        work(v)
        break
      case 'filmShort':
        launch(page.owner, highlights(page.entry), 0, '《' + page.entry.title + '》', true)
        break
      case 'filmWorkStep':
        launch(page.owner, page.entry.steps, id, '《' + page.entry.title + '》')
        break
      case 'filmDayShot':
      case 'filmDayPlay': {
        const shots = page.days.get(page.number)
        launch(page.owner, shots, a === 'filmDayShot' ? id : 0, '这一天', a === 'filmDayPlay')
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

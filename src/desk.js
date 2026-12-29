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
  take,
  download,
} from './bits.js'
import { themes, questions, sites } from './catalog.js'
import {
  isSleeping,
  originId,
  hm,
  stamp,
  dateAt,
  climate,
  personName,
  tickTime,
  curTheme,
  tell,
  remember,
  insertShare,
  worldName,
  stepName,
} from './sim.js'
import { face, symbolItem } from './portal.js'
import { related, meetingNow } from './cross.js'
import { branch, change, MAX_LINES } from './storage.js'
export const workApps = [
  ['papers', '文稿', 'book'],
  ['toDo', '待办', 'check'],
  ['study', '自习', 'clock'],
  ['cards', '自测', 'list'],
  ['internet', '群岛浏览器', 'world'],
  ['inbox', '岛内通信', 'chat'],
  ['catalog', '展览馆', 'photo'],
  ['timelines', '人生线', 'branch'],
]
const itemCard = (item, w, n) =>
  `<div class="memento">${symbolItem(item.title.includes('船') || item.title.includes('出发') ? 0 : (n % 7) + 1)}<div><b>${e(item.title)}</b><p>${e(item.body)}</p><time>${e(item.category)}　·　${dateAt(w, item.at)}</time></div></div>`
const showRecords = (w, items) => items.map((x, i) => itemCard(x, w, i)).join('')
const workTools = (a) =>
  strip(
    ...[
      ['papers', '文稿', 'book'],
      ['cards', '自测', 'list'],
      ['study', '自习', 'clock'],
    ]
      .filter(([k]) => a.top.key !== k)
      .map(([k, t, i]) => b(k, t, '', 'plainBtn', i)),
  )
export function clockText(a) {
  const s = a.studySession
  if (!s) return '25:00'
  let left = Math.max(0, Math.ceil((s.until - Date.now()) / 1000))
  return String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0')
}
function savePaper(a) {
  const raw = $('#noteText').value,
    title = val('paperTitle')
  if (!raw.trim() && !title) {
    a.note('写下内容或标题。')
    return false
  }
  const w = a.w,
    index = Number(a.top.value),
    isNew = index < 0
  const page = { title: title || take(raw.trim(), 28), body: raw, at: w.min }
  if (page.body.length > 50000) return a.note('单篇最多 5 万字。')
  if (isNew && w.papers.length >= 40) return a.note('最多保留 40 篇，请先导出文稿。')
  a.mutate((w) => {
    if (!isNew) w.papers.splice(index, 1)
    w.papers.unshift(page)
  })
  a.top.value = '0'
  a.unsaved = !!a.saveFailed
  if (a.saveFailed) {
    a.note('文稿暂时只在内存中，请先导出。')
    return false
  }
  return true
}
export const deskScreens = {
  desktop(a) {
    const w = a.w
    return {
      title: 'Myself 的电脑',
      cls: 'desktop',
      body: `<div class="screenDesktop"><div class="desktopIcons">${workApps.map(([k, t, i]) => `<button ${data(k)}><span>${ic(i, 25)}</span><b>${e(t)}</b></button>`).join('')}</div>
   <div class="deskClock">${hm(w.min)}<small>${dateAt(w)}　${e(climate(w))}</small></div></div>
   <div class="deskline">${b('toDo', '待办 ' + w.plans.filter((x) => !x.done).length, '', 'text', 'check')}${b('papers', w.papers.length + ' 篇文稿', '', 'text', 'book')}${mini('options', '偏好设置', 'gear')}</div>`,
    }
  },
  papers(a) {
    const w = a.w
    return {
      title: '我的文稿',
      cls: 'docs',
      body:
        (!a.readOnly
          ? strip(
              b('addPaper', '新文稿', '', 'major', 'pencil'),
              b('localText', '读入文本', '', '', 'upload'),
              b('pdfPick', '临时阅读 PDF', '', 'plainBtn', 'book'),
            )
          : '') +
        cap('最近修改') +
        (w.papers
          .map((p, i) => row('editPaper', p.title, i, stamp(w, p.at) + '　' + p.body.length + ' 字', 'book'))
          .join('') || empty('这张书桌还是空的。')) +
        (a.documentFile ? row('reader', a.documentFile.name, '', '仅本次打开', 'book') : ''),
      foot: workTools(a),
    }
  },
  reader(a) {
    const l = a.documentFile
    return {
      title: l?.name || 'PDF',
      cls: 'reader',
      body: l
        ? `<object data="${e(a.documentUrl)}" type="application/pdf"><p>当前浏览器没有内嵌阅读器。</p><a class="btn" target="_blank" rel="noopener" href="${e(a.documentUrl)}">打开这份 PDF</a></object>`
        : '',
      foot: strip(
        hint('本次阅读，原件不进存档。'),
        !a.readOnly ? b('addPaper', '写笔记', '', 'major', 'pencil') : '',
      ),
    }
  },
  editPaper(a, data) {
    const w = a.w,
      p = w.papers[Number(data)] || { body: '', title: a.noteTitle || '' }
    const title = a.tempNote?.title ?? p.title,
      body = a.tempNote?.body ?? p.body
    return {
      title: '文稿',
      cls: 'docs paper writing',
      body: `<input id="paperTitle" maxlength="100" placeholder="无标题" value="${e(title)}" aria-label="文稿标题" ${a.readOnly ? 'readonly' : ''}><textarea id="noteText" rows="14" aria-label="文稿正文" placeholder="写下去。" maxlength="50000" ${a.readOnly ? 'readonly' : ''}>${e(body)}</textarea>`,
      foot: strip(
        b('exportText', '导出', '', 'text', 'download'),
        !a.readOnly ? b('cloze', '选段出题', '', 'text', 'pencil') : '',
        !a.readOnly ? b('saveText', '保存', '', 'major', 'save') : '',
      ),
      mounted() {
        const edit = () => {
          a.unsaved = true
        }
        $('#paperTitle').oninput = edit
        $('#noteText').oninput = edit
        a.tempNote = null
      },
    }
  },
  toDo(a) {
    const w = a.w
    return {
      title: '桌上的便签',
      cls: 'paper',
      body:
        `<div class="tasks">${w.plans.map((p, i) => `<div><button class="task ${p.done ? 'done' : ''}" ${data('markTask', i)} aria-pressed="${p.done}"><i>${p.done ? ic('check', 15) : ''}</i><span>${e(p.label)}</span></button>${!a.readOnly ? mini('dropTask', '移除待办', 'close', i) : ''}</div>`).join('')}</div>` +
        (!a.readOnly
          ? `<form data-send="newTask" class="query"><input id="taskLabel" maxlength="180" placeholder="下一件事" aria-label="添加待办">${mini('newTask', '添加', 'plus')}</form>`
          : ''),
      foot: workTools(a),
    }
  },
  study(a) {
    const w = a.w,
      s = a.studySession
    const activity = s?.with != null && s.with >= 0 ? personName(w, s.with) + ' 一起自习' : '独自学习'
    return {
      title: '自习室',
      body:
        `<div class="stopwatch"><strong id="studyClock">${clockText(a)}</strong>${s ? e(activity) : ''}</div>` +
        (s
          ? strip(b('abortStudy', '提前结束', '', 'plainBtn'), b('papers', '去看文稿', '', 'major', 'book'))
          : `<label class="field"><span>同伴</span><select id="studyPal"><option value="-1">自己</option>${w.friends.map((id) => `<option value="${id}">${e(personName(w, id))}</option>`).join('')}</select></label>` +
            strip(...[5, 25, 50].map((t) => b('startStudy', t + ' 分钟', t, t === 25 ? 'major' : '')))) +
        cap('完成记录') +
        (w.study
          .slice(0, 12)
          .map((s) =>
            kv(dateAt(w, s.at), s.mins + ' 分钟 · ' + (s.id < 0 ? '独自学习' : personName(w, s.id))),
          )
          .join('') || hint('计时完成后记入展览馆。')),
      foot: workTools(a),
    }
  },
  cards(a) {
    const w = a.w
    return {
      title: '自测卡',
      bar: !a.readOnly ? mini('makeCard', '添加卡片', 'plus') : '',
      body:
        w.cards
          .map((x, i) => row('reviewCard', take(x.question, 55), i, '复习 ' + x.n + ' 次', 'list'))
          .join('') || empty('还没有卡片。', !a.readOnly ? b('makeCard', '写一张', '', 'link', 'plus') : ''),
      foot: workTools(a),
    }
  },
  makeCard(a) {
    const c = a.newCard || {}
    return {
      title: '写一张卡',
      body:
        field('问题', 'cardQ', c.question || '', '', 420, 4) +
        field('答案', 'cardA', c.answer || '', '', 1000, 4),
      foot: b('createCard', '保存自测卡', '', 'major', 'check'),
    }
  },
  reviewCard(a, x) {
    const p = a.w.cards[+x]
    return {
      title: '自测',
      body:
        txt(p.question) +
        `<details class="reveal"><summary>看答案</summary>${txt(p.answer)}${strip(b('againCard', '再看一次', x), b('okCard', '记住了', x, 'major', 'check'))}</details>`,
    }
  },
  catalog(a) {
    const w = a.w
    return {
      title: '人生展览馆',
      cls: 'paper width',
      body:
        `<div class="wallTitle">${face(w.people[0])}<div><h2>${e(w.cp.name)}</h2><small>${w.cp.date} · ${w.cp.sample ? '虚构示例' : '本人确认的起点'}</small></div></div>` +
        row('past', '来时的路', '', w.cp.answers.filter(Boolean).length + ' 段访谈', 'book') +
        row('track', '分岔以后', '', stepName(w) + ' · ' + e(w.name) + '岛', 'branch') +
        row('album', '岛屿相册', '', w.sketches.length + ' 张照片', 'photo') +
        row('timelines', '其他人生线', '', a.r.lines.length + ' 条', 'compass') +
        cap('岛上留下的物件', !a.readOnly ? b('addMemory', '记一件事', '', 'link', 'pencil') : '') +
        (showRecords(w, w.museum) || empty('展柜里还没有纪念物。')),
    }
  },
  past(a) {
    const w = a.w
    return {
      title: '存档日 · ' + w.cp.date,
      cls: 'paper',
      body:
        `<h2>${e(w.cp.name)}</h2>` +
        hint(w.cp.sample ? '虚构示例访谈' : '本人在起点确认过的内容 · 仅你可见') +
        w.cp.answers.map((s, i) => (s ? cap(questions[i][1]) + txt(s) : '')).join('') +
        (w.cp.likes.length ? kv('当时的兴趣', w.cp.likes.map((i) => themes[i].name).join('、')) : ''),
      foot: !w.locked ? b('forkConfirm', '从这天再出发', '', 'major', 'branch') : '',
    }
  },
  addMemory() {
    return {
      title: '给展柜留件纪念物',
      body: field('展品名', 'memTitle', '', '', 70) + field('那天发生了什么？', 'memBody', '', '', 720, 4),
      foot: b('addMemo', '放进展柜', '', 'major', 'check'),
    }
  },
  track(a, idx) {
    const i = idx === '' ? a.r.index : +idx,
      w = a.r.lines[i]
    const events = w.track,
      active = a.trackPage >= 0 ? a.trackPage : 0
    const days = [...new Set(events.map((x) => dateAt(w, x.at)))]
    const d = days[active] || days[0]
    return {
      title: worldName(w),
      cls: 'width track',
      body:
        `<div class="between">${face(w.people[0])}<div class="right"><h2>${e(w.people[0].activity)}</h2>${e(w.people[0].why)}</div></div>` +
        `<div class="timelineDates">${days.map((v, j) => b('trackDay', v.slice(5), j, d === v ? 'chosen' : '')).join('')}</div>` +
        `<ol class="timeline">${events
          .filter((x) => dateAt(w, x.at) === d)
          .map(
            (t) =>
              `<li><time>${hm(t.at)}</time><div><b>${e(t.verb)}</b><span class="whereStamp">${e(sites[t.place] || t.place)}</span>${t.why ? `<details><summary>缘由</summary>${e(t.why)}</details>` : ''}</div></li>`,
          )
          .join('')}</ol>` +
        kv('共同起点', w.cp.date),
      foot:
        i === a.r.index
          ? strip(b('past', '访谈', '', 'text', 'book'), b('findPerson', '去找他', 0, 'major', 'pin'))
          : b('switch', '登岛', i, 'major', 'boat'),
    }
  },
  timelines(a) {
    const r = a.r,
      w = a.w
    return {
      title: '群岛航线',
      body: (meetingNow(w) ? row('goPlace', '去面包店赴约', 'cafe', '', 'tea') : '') + branchList(a),
      foot: strip(
        b('compare', '对照人生线', '', 'text', 'branch', r.lines.length < 2 ? 'disabled' : ''),
        !w.locked ? b('forkConfirm', '从起点分岔', '', 'major', 'plus') : '',
      ),
    }
  },
  lineDetail(a, x) {
    const i = +x,
      w = a.r.lines[i],
      p = w.people[0],
      mine = i === a.r.index
    return {
      title: w.name + '岛',
      body:
        `<div class="between">${face(p)}<div class="right">${e(p.name)}<br>${dateAt(w)}　${hm(w.min)}</div></div>` +
        kv('从这一天分岔', w.cp.date) +
        kv('此刻', p.activity) +
        kv('兴趣', curTheme(p).name) +
        kv('邻居', w.people.length - 1 + ' 人') +
        kv('世界法则', w.locked ? '仅观察' : w.abundant ? '免费市集' : '自由生活') +
        row('track', '此后经历', i, stepName(w), 'branch') +
        (!mine && related(a.w, w) && !a.readOnly && !w.locked
          ? row('meetInvite', '约两个我见一面', i, '', 'tea')
          : '') +
        (!mine && w.museum.some((m) => m.category === '分身作品') && !a.readOnly
          ? row('importWork', '带回一份公开作品记录', i, '', 'download')
          : ''),
      foot: mine
        ? b('findPerson', '去找他', 0, 'major', 'pin')
        : b('switch', '进入这条人生线', i, 'major', 'boat'),
    }
  },
  compare(a, x) {
    const w = a.w,
      index = x === '' ? (a.r.index + 1) % a.r.lines.length : +x,
      other = a.r.lines[index]
    return {
      title: '此刻，两个自己',
      cls: 'width',
      body:
        (a.r.lines.length > 2
          ? tabs(
              'pickCompare',
              a.r.lines.map((s, i) => [i, s.name]).filter(([k]) => k !== a.r.index),
              index,
            )
          : '') +
        `<div class="compare">${[w, other]
          .map((l) => {
            const p = l.people[0]
            return `<div>${face(p)}<h3>${e(worldName(l))}</h3><time>${dateAt(l)}　${hm(l.min)}</time>${kv('起点', l.cp.date) + kv('正在', p.activity) + kv('兴趣', curTheme(p).name) + kv('作品', p.done) + kv('来往', p.bonds.length + ' 人')}${txt(p.diary[0]?.body || p.why)}</div>`
          })
          .join('')}</div>`,
      foot: strip(
        b('track', '回顾另一条线', index, 'text', 'clock'),
        b('switch', '登岛', index, 'major', 'boat'),
      ),
    }
  },
  forkConfirm(a) {
    const w = a.w
    return {
      title: '再给那天一次机会',
      body:
        `<div class="fork"><span>${e(w.cp.name)} · ${w.cp.date}</span>${ic('branch', 43)}<div><b>${e(w.name)}岛</b><b>新人生线</b></div></div>` +
        txt('只带走存档日的访谈和当时的兴趣。现有的房间、朋友和作品留在原来的岛。') +
        (a.r.lines.length >= MAX_LINES ? note('当前存档已到 8 条线的上限。') : ''),
      foot: strip(
        b('back', '再想想'),
        b('fork', '让他出发', '', 'major', 'branch', a.r.lines.length >= MAX_LINES ? 'disabled' : ''),
      ),
    }
  },
  album(a) {
    const w = a.w
    return {
      title: '岛屿相册',
      cls: 'width',
      body: w.sketches.length
        ? `<div class="photos">${w.sketches.map((im, i) => `<button ${data('photoView', i)}><img src="${e(im.url)}" alt="${e(im.name)}"><span>${e(im.name)}　${tickTime(w, im.at)}</span></button>`).join('')}</div>`
        : empty('还没拍过照片。'),
      foot: strip(b('photoShot', '拍一张', '', 'major', 'camera')),
    }
  },
  photoView(a, x) {
    const f = a.w.sketches[+x]
    return {
      title: f.name,
      cls: 'width',
      body: `<img class="photoView" src="${e(f.url)}" alt="${e(f.name)}">` + hint(stamp(a.w, f.at)),
      foot: strip(b('removePhoto', '移除', x, 'text'), b('savePhoto', '保存照片', x, 'major', 'download')),
    }
  },
}
export const deskActions = {
  addPaper(a) {
    a.noteTitle = a.top.key === 'reader' ? a.documentFile?.name + ' · 笔记' : ''
    a.show('editPaper', '-1')
  },
  saveText(a) {
    if (savePaper(a)) a.note('文稿已保存。')
  },
  exportText(a) {
    download(
      'SELF-文稿.md',
      '# ' + val('paperTitle') + '\n\n' + $('#noteText').value,
      'text/markdown;charset=utf-8',
    )
  },
  cloze(a) {
    const input = $('#noteText'),
      s = input.selectionStart,
      t = input.selectionEnd,
      all = input.value
    if (s === t) return a.note('请先选中一段需要记住的文字。')
    if (t - s > 1000) return a.note('一次选段请控制在 1,000 字内。')
    a.newCard = {
      question: all.slice(Math.max(0, s - 72), s) + ' ______ ' + all.slice(t, t + 72),
      answer: all.substring(s, t),
    }
    if (!savePaper(a)) return
    a.show('makeCard')
  },
  localText() {
    $('#load-text').click()
  },
  pdfPick() {
    $('#load-pdf').click()
  },
  newTask(a) {
    const label = val('taskLabel')
    if (!label) return
    if (a.w.plans.length >= 120) return a.note('待办已满，整理一下已完成的条目。')
    a.mutate((w) => w.plans.push({ label, at: w.min, done: false }))
    a.refresh()
  },
  markTask(a, x) {
    a.mutate((w) => (w.plans[+x].done = !w.plans[+x].done))
    a.refresh()
  },
  dropTask(a, x) {
    a.mutate((w) => w.plans.splice(+x, 1))
    a.refresh()
  },
  startStudy(a, x) {
    const id = +val('studyPal')
    if (id >= 0 && isSleeping(a.w.people[id])) return a.note('他在睡觉。换个同伴或独自开始吧。')
    a.mutate((w) => {
      if (id >= 0) tell(w, id, '一起自习 ' + x + ' 分钟吧。')
    })
    a.studySession = { with: id, mins: +x, until: Date.now() + Number(x) * 60000, seed: a.w.seed }
    a.refresh()
  },
  abortStudy(a) {
    a.studySession = null
    a.refresh()
  },
  makeCard(a) {
    a.newCard = null
    a.show('makeCard')
  },
  createCard(a) {
    const question = val('cardQ'),
      answer = val('cardA')
    if (!question || !answer) return a.note('问题和答案都要填。')
    if (a.w.cards.length >= 160) return a.note('自测卡已满。')
    a.mutate((w) => w.cards.unshift({ question, answer, n: 0 }))
    a.newCard = null
    a.replace('cards')
  },
  okCard(a, x) {
    a.mutate((w) => w.cards[+x].n++)
    a.back()
    a.note('这次记住了。')
  },
  againCard(a, x) {
    a.mutate((w) => {
      const [v] = w.cards.splice(+x, 1)
      v.n++
      w.cards.push(v)
    })
    a.back()
  },
  addMemo(a) {
    const t = val('memTitle'),
      s = val('memBody')
    if (!t || !s) return a.note('还缺展品名或内容。')
    a.mutate((w) => remember(w, t, s, '我的记录'))
    a.back()
  },
  trackDay(a, x) {
    a.trackPage = +x
    a.refresh()
  },
  pickCompare(a, x) {
    a.replace('compare', x)
  },
  switch(a, x) {
    a.lineChange(() => change(a.r, +x))
  },
  fork(a) {
    if (!a.readOnly) a.lineChange(() => branch(a.r))
  },
  importWork(a, x) {
    const from = a.r.lines[+x],
      p = from.museum.find((v) => v.category === '分身作品')
    if (!p) return
    a.mutate((w) => insertShare(w, from, p))
    a.note('已带回展览馆。')
  },
  savePhoto(a, x) {
    const file = a.w.sketches[+x],
      link = document.createElement('a')
    link.href = file.url
    link.download = 'SELF-' + file.at + '.jpg'
    link.click()
  },
  removePhoto(a, x) {
    a.mutate((w) => w.sketches.splice(+x, 1))
    a.back()
  },
}

function branchList(a) {
  const r = a.r
  const groups = new Map()
  r.lines.forEach((w, i) => {
    const key = originId(w.cp)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push([w, i])
  })
  return [...groups.values()]
    .map((list) => {
      const w = list[0][0]
      return `<div class="worldRoot"><time>${w.cp.date}</time>${ic('branch')}<strong>${e(w.cp.name)}</strong></div><div class="routes">${list
        .map(([l, i]) => {
          const p = l.people[0]
          return `<button class="routeLine" ${data('lineDetail', i)}><div class="avatarPin">${face(p)}</div><div><b>${e(l.name)}岛　<time>${stepName(l)}</time></b><p>${e(p.activity)}</p></div>${ic(i === r.index ? 'pin' : 'more')}</button>`
        })
        .join('')}</div>`
    })
    .join('')
}

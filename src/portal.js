import { wordmark } from './marks.js'
import { ic, b, esc, mini, field, hint, note, cap, row, $, data, val, txt, toggle } from './bits.js'
import { colors, themes, questions } from './catalog.js'
import { nowDate, sampleCP, checkpoint, hm, stamp, worldName, stepName } from './sim.js'
import { newSave, readStore, save, isolatedSlots, branch, removeCurrentLine } from './storage.js'
import { avatarData } from './people.js'
export const slots = isolatedSlots()
export function inspectSlot(sample) {
  try {
    return readStore(slots.get(sample))
  } catch {
    return 'broken'
  }
}
export function cover(a) {
  const active = inspectSlot(false),
    demo = inspectSlot(true)
  a.audio?.exit()
  a.stage?.shutdown()
  a.r = null
  a.draft = null
  a.queue = []
  document.body.removeAttribute('data-live')
  $('#hud').hidden = true
  $('#room').hidden = true
  $('#wheel').hidden = true
  const banner = active && active !== 'broken' ? active.lines[active.index] : null
  const off = demo && demo !== 'broken'
  const el = $('#title')
  el.hidden = false
  el.innerHTML = `<section class="coverPanel">
 <h1><span class="titleEn">${wordmark()}</span><span class="titleCn">回声群岛</span></h1>
 <div class="startcopy">
 ${banner ? `<button class="resume" ${data('resume', 'mine')}><div class="actorCover"><img alt="" src="${avatarData(banner.people[0])}"></div><span><b>回到${esc(banner.name)}岛</b><small>${esc(banner.cp.name)}　·　${stepName(banner)}　${hm(banner.min)}</small></span>${ic('arrow', 24)}</button>` : ''}
 ${active === 'broken' || demo === 'broken' ? note('有存档未能打开，已保留原件。') : slots.temporary ? note('临时游玩，关页前请导出存档。') : ''}
 ${b('interview', banner ? '新建人生线' : '从访谈开始', '', banner ? 'startLink' : 'startMain', 'pencil')}
 ${b(off ? 'resume' : 'openDemo', off ? '继续试住' : '先逛示例岛', 'demo', 'startLink', 'boat')}
 ${b('loadFile', '读入存档', '', 'startLink', 'upload')}
 </div></section><div class="coverFoot">${mini('sound', '切换音乐', a.audio.muted ? 'mute' : 'sound', '', 'coverSound')}${b('manual', '操作', '', 'low', 'help')}<span>4.0　α2</span></div>`
}
export function face(p, n = '') {
  return `<img class="face ${n}" src="${avatarData(p)}" alt="">`
}
const toneNames = ['柿子橙', '潮汐蓝', '蕨叶绿', '莓果红', '鸢尾紫', '麦穗黄', '暮色蓝', '咖啡棕']
export function stylePanel(p, action) {
  return `<div class="tailor"><div class="previewLook">${face(p)}</div>
 <div><div class="swatches">${colors.map((c, i) => `<button class="swatch" style="--ink:${c}" ${data(action, 'coat-' + i)} aria-pressed="${i === p.coat}" aria-label="${toneNames[i]}">${i === p.coat ? ic('check', 18) : ''}</button>`).join('')}</div>
 ${['hair', 'skin'].map((key, i) => `<div class="lookbar">${mini(action, '上一种' + (i ? '肤色' : '发型'), 'back', key + '-prev')}${i ? ['浅杏', '奶油', '小麦', '褐色'][p.skin] : ['短发', '栗色短发', '披肩发', '金色刘海', '蓝帽子'][p.hair]}${mini(action, '下一种' + (i ? '肤色' : '发型'), 'arrow', key + '-next')}</div>`).join('')}</div></div>`
}
export function changeLook(p, str) {
  const [tag, v] = str.split('-'),
    n = tag === 'hair' ? 5 : 4
  p[tag] = tag === 'coat' ? +v : (p[tag] + n + (v === 'next' ? 1 : -1)) % n
}
export function interview(a) {
  const t = a.draft,
    p = t.page,
    d = t.cp
  let body,
    foot = '',
    title =
      p === 0 ? '从哪一天开始？' : p === 11 ? '那时喜欢什么？' : p === 12 ? '封存这一天' : '关于' + d.name
  const num = questions.length
  if (p === 0) {
    body =
      stylePanel(d, 'draftStyle') +
      field('那时的你叫什么？', 'iname', d.name, '给自己一个岛上的名字', 16) +
      field('存档日', 'iday', d.date, '', 10, 0, 'type="date" min="1900-01-01" max="' + nowDate() + '"') +
      hint('截至这天的本人经历会留在本机。分岔以后，由他自己生活。')
    foot = b('nextInterview', '开始访谈', '', 'major', 'arrow')
  } else if (p <= num) {
    const q = questions[p - 1]
    body = `<div class="ask"><div class="trace">${questions.map((_, i) => `<button ${data('askJump', i + 1)} aria-label="第 ${i + 1} 题" class="${p === i + 1 ? 'active' : d.answers[i] ? 'filled' : ''}"></button>`).join('')}</div><h2>${esc(q[0])}</h2>
  <textarea maxlength="270" id="answer" rows="4" aria-label="${esc(q[1])}" placeholder="${esc(q[2])}">${esc(d.answers[p - 1])}</textarea>
  <div class="between"><span>${p} / 10</span>${b('askJump', '到这里就好', 11, 'link')}</div></div>`
    foot =
      b('askJump', '上一题', p - 1, 'plainBtn', 'back') +
      b('askJump', '跳过', p + 1, 'plainBtn') +
      b('nextInterview', p === num ? '回看' : '下一题', '', 'major', 'arrow')
  } else if (p === 11) {
    body = `<div class="hobbies">${themes.map((x, i) => `<button ${data('hobby', i)} aria-pressed="${d.likes.includes(i)}"><span class="artifact art-${i}">${symbolItem(i)}</span>${esc(x.name)}${d.likes.includes(i) ? ic('check') : ''}</button>`).join('')}</div>`
    foot = b('askJump', '返回', 10, 'plainBtn', 'back') + b('nextInterview', '核对存档', '', 'major', 'arrow')
  } else {
    const filled = d.answers.filter(Boolean)
    body =
      `<div class="between">${face(d)}<div class="right"><strong>${esc(d.name)}</strong><p>${esc(d.date)}　·　${filled.length} 段记忆</p></div></div>` +
      d.answers.map((s, i) => (s ? row('askJump', s, i + 1, questions[i][1], 'pencil') : '')).join('') +
      (!filled.length
        ? note('还没有写下经历。请先回答至少一个问题。') + b('askJump', '写一段经历', 1, 'minor', 'pencil')
        : '') +
      (d.likes.length
        ? row('askJump', d.likes.map((i) => themes[i].name).join('、'), 11, '兴趣', 'heart')
        : '') +
      `<label class="field"><span>岛上常住人数</span><select id="pop">${[50, 64, 80, 100].map((n) => `<option value="${n}" ${t.count === n ? 'selected' : ''}>${n} 人</option>`).join('')}</select></label>` +
      toggle('rich', '免费领取市集物品', t.abundant) +
      hint('只封存你核对过的内容。访谈原文不会出现在岛内动态或新闻里。')
    foot =
      b('askJump', '修改', 0, 'plainBtn', 'back') +
      b('seal', '确认并上岛', '', 'major', 'check', filled.length ? '' : 'disabled')
  }
  return { title, body, foot, cls: 'paper interview', flat: true }
}
export function symbolItem(i) {
  const shapes = [
    '<path fill="#b96939" d="M14 4h2v17h-2z"/><path fill="#c5482d" d="M13 5v14H3l4-6 3-1v-3zM2 21h26l-5 5H6z"/><path fill="#e7ad57" d="M17 8v11h9l-4-7z"/>',
    '<path fill="#91542e" d="M13 15h3v14h-3zM10 17h3v5h-3v4H7v-5h3zm6 1h3v4h3v5h-3v-4h-3z"/><path fill="#336e83" d="M3 12h6v-2h5V8h6V5h4v9h-6v2h-6v2H8v2H4z"/><path fill="#dfa04e" d="M21 4h4v10h-4zM6 12h2v7H6z"/>',
    '<path fill="#488651" d="M14 12h2v11h-2zM3 5h8v3h3v8H8v-2H5v-3H3zm14 6V8h5V5h6v6h-2v3h-3v2h-6z"/><path fill="#cb6e3d" d="M7 19h16v4h-2v5H9v-5H7z"/>',
    '<path fill="#995338" d="M3 9h24v18H3z"/><path fill="#203c4c" d="M5 12h12v12H5zM9 3h2v3H9zm2 3h2v4h-2z"/><path fill="#ffcc6c" d="M19 12h6v4h-6zM20 19h4v4h-4zM7 14h8v1H7zm0 4h8v1H7zm0 4h8v1H7z"/>',
    '<path fill="#236c73" d="M4 5h22v22H4z"/><path fill="#fff5db" d="M6 3h7v3h2v18h-2v-2H6zm10 3h3V3h5v19h-5v2h-3z"/><path fill="#cf6039" d="M8 3h3v12H8z"/>',
    '<path fill="#32405a" d="M3 4h24v18H3zm10 18h4v3h6v2H7v-2h6z"/><path fill="#5da1af" d="M6 7h18v12H6z"/><path fill="#fff2cf" d="M9 10h2v2H9zm2 2h2v2h-2zm-2 2h2v2H9zm6 1h6v1h-6z"/>',
    '<path fill="#b46333" d="M3 11h3V8h4V6h10v2h4v3h3v10h-3v3H6v-3H3z"/><path fill="#ed9a42" d="M4 12h3V9h5V7h7v2h4v3h3v7H4z"/><path fill="#ffe39c" d="M8 13h3v6H8zm6-4h3v8h-3zm6 3h3v6h-3z"/>',
    '<path fill="#d2a264" d="M2 6h8V4h9v3h9v19h-9v-3h-9v3H2z"/><path fill="#418586" d="M4 9h5v5h5v4H9v5H4zm13 1h4v2h5v9h-3v-6h-6z"/><path fill="#ca4736" d="M16 5h6v5h-2v3h-2v-3h-2z"/>',
  ]
  return `<svg viewBox="0 0 30 30" width="42" height="42" shape-rendering="crispEdges" aria-hidden="true">${shapes[i % 8]}</svg>`
}
function keep(a, go) {
  const d = a.draft
  if (!d) return
  if (d.page === 0) {
    d.cp.name = val('iname').slice(0, 16)
    d.cp.date = val('iday')
  } else if (d.page <= 10) d.cp.answers[d.page - 1] = val('answer')
  if (d.page === 12) d.count = +val('pop') || 64
  if (go != null) {
    if (
      d.page === 0 &&
      go > 0 &&
      (!d.cp.name || !d.cp.date || d.cp.date > nowDate() || d.cp.date < '1900-01-01')
    )
      return a.note('请填写代号和有效的存档日。')
    d.page = go
    a.refresh(true)
  }
}
export const portalScreens = {
  interview,
  archive(a) {
    const w = a.w,
      r = a.r
    return {
      title: '本机存档',
      body:
        cap(
          w.cp.sample ? '示例岛' : '个人岛',
          slots.temporary ? '' : b('manualSave', '保存', '', 'link', 'save'),
        ) +
        hint(a.saveLabel) +
        row('export', '导出全部', 'full', r.lines.length + ' 条人生线', 'download') +
        (r.lines.length > 1 ? row('export', '只导出' + w.name + '岛', 'one', '', 'download') : '') +
        row('loadFile', '读入存档', '', '', 'upload') +
        note('文件含明文访谈、信件和文稿。换浏览器或换版本前，请先导出。'),
      foot: b('removeLine', '从本机移除' + w.name + '岛', '', 'text', 'close'),
    }
  },
  removeLine(a) {
    const w = a.w
    return {
      title: '移除' + w.name + '岛？',
      body:
        txt('这条人生线的存档会从当前浏览器删除。已导出的文件和其他岛上的副本会保留。') +
        b('export', '先导出这座岛', 'one', 'link', 'download') +
        field('输入「移除」确认', 'eraseName', '', '', 2),
      foot: b('back', '取消') + b('eraseLine', '移除存档', '', 'danger'),
    }
  },
  manual() {
    return {
      title: '岛上操作',
      body: `<div class="tips">${[
        ['走路', '点地面，或用 WASD、方向键。按住 Shift 快走。'],
        ['使用物品', '点物品走过去，或按 F。右键或长按打开动作轮盘。'],
        ['布置', '点地面或方向键移动家具，R 旋转，回车摆好。'],
        ['看世界', '拖动旋转，滚轮或双指缩放。Q、E 转向，V 切换镜头。'],
        ['手机与地图', 'P 打开手机，M 打开航图。Tab 查看附近，Esc 返回。'],
        ['手柄', '左摇杆移动，右摇杆转向。A 互动，B 返回，Y 手机，X 地图。'],
        [
          '存档',
          slots.temporary
            ? '当前浏览器禁止存储。关页前请从菜单导出。'
            : '当前浏览器自动存档。升级或清缓存前请在菜单的本机存档中导出。',
        ],
        ['隐私', '访谈与笔记在本机。岛内居民和节目均为本地模拟。关闭网页不会执行真实工作。'],
      ]
        .map(([k, v]) => `<p><b>${k}</b><span>${v}</span></p>`)
        .join('')}</div>`,
      foot: b('back', '知道了', '', 'major', 'check'),
    }
  },
  importConfirm(a) {
    const r = a.candidate,
      w = r.lines[r.index]
    return {
      title: '读入群岛存档',
      body:
        cap(w.cp.sample ? '示例岛' : '个人岛') +
        txt(worldName(w) + '　' + stamp(w, w.min)) +
        txt(r.lines.length + ' 条人生线，' + w.people.length + ' 位居民。') +
        note('读入会替换这一类存档的所有世界线。现有存档请先导出保存。'),
      foot: b('back', '取消') + b('importAll', '替换并读入', '', 'danger'),
    }
  },
  discardDraft() {
    return {
      title: '离开访谈？',
      body: txt('还没封存的回答会丢失。'),
      foot: b('back', '继续填写') + b('discard', '离开', '', 'danger'),
    }
  },
}
export const portalActions = {
  resume(a, x) {
    const r = inspectSlot(x === 'demo')
    if (!r || r === 'broken') return a.note('存档没有打开，原件已保留。')
    a.start(r, false)
  },
  openDemo(a) {
    if (inspectSlot(true) === 'broken') return a.note('原示例存档损坏，未替换。')
    a.start(newSave(sampleCP(), { seed: 4201781 }), true)
  },
  interview(a) {
    a.draft = {
      page: 0,
      abundant: false,
      count: 64,
      cp: {
        name: '',
        date: nowDate(),
        answers: questions.map(() => ''),
        likes: [],
        hair: 0,
        coat: 1,
        skin: 0,
      },
    }
    a.show('interview', '', true)
  },
  draftStyle(a, x) {
    keep(a)
    changeLook(a.draft.cp, x)
    a.refresh()
  },
  hobby(a, v) {
    const x = +v,
      d = a.draft.cp
    d.likes = d.likes.includes(x) ? d.likes.filter((t) => t !== x) : [...d.likes, x]
    a.refresh()
  },
  nextInterview(a) {
    keep(a, a.draft.page + 1)
  },
  askJump(a, x) {
    keep(a, +x)
  },
  rich(a) {
    keep(a)
    a.draft.abundant = !a.draft.abundant
    a.refresh()
  },
  seal(a) {
    keep(a)
    const { cp, count, abundant } = a.draft,
      c = checkpoint(cp)
    const prev = inspectSlot(false)
    if (prev === 'broken') return a.note('本机档案损坏，已保护现有文件。请换一个存档位置。')
    if (prev) {
      branch(prev, undefined, Date.now(), c, { count, abundant })
      a.start(prev, true)
    } else a.start(newSave(c, { count, abundant }), true)
    a.draft = null
  },
  eraseLine(a) {
    if (val('eraseName') !== '移除') return a.note('请输入“移除”确认。')
    const next = removeCurrentLine(a.r, slots.get(a.w.cp.sample))
    a.dismiss()
    a.clearTemp()
    a.r = null
    if (next) a.start(next, true)
    else cover(a)
    a.note('已从本机移除。')
  },
  discard(a) {
    a.draft = null
    a.dismiss()
  },
  loadFile(a) {
    $('#load-save').click()
  },
  importAll(a) {
    const r = a.candidate
    const w = r.lines[r.index]
    r.saved = Date.now()
    for (const line of r.lines) line.leftAt = r.saved
    save(r, slots.get(w.cp.sample), r.saved, true)
    a.candidate = null
    a.start(r, true)
  },
}

import { $, e, ic, logo, btn, link, tool, row, dialog, closeDialog, notify } from './ui.js'
import { blank, sample, hm } from './origin.js'
import {
  MAX_FILE,
  nonce,
  vault,
  startRecord,
  parseRecord,
  pack,
  restore,
  baseWorld,
  archivedOrigin,
  canContinue,
  continueRecord,
  storageProblem,
} from './vault.js'
import { openJournal } from './journal.js'
import { openIsland } from './island.js'

const app = $('#app')
const paper = $('#paper')
const importInput = $('#import')
let db, active, volume, ambient, ask, promptAfter
try {
  db = vault(window.localStorage)
  db.list()
} catch {
  db = null
}

const failure = (err) => {
  console.error(err?.name || '操作失败') // never dump a world or private text
  notify(
    err?.name === 'QuotaExceededError' ? '本机空间不足，请导出档案备份。' : err?.message || '暂时不能完成。',
  )
}
function confirmation(title, content, label, fn, danger = false) {
  ask = fn
  dialog(
    title,
    content,
    btn('close', '取消', '', 'subtle') + btn('confirm', label, 'check', danger ? 'danger' : 'primary'),
  )
}

function showTitle() {
  if (active?.destroy) active.destroy()
  active = null
  ask = null
  if (paper.open) closeDialog()
  let saves = [],
    draft,
    error = false
  try {
    saves = db?.list() ?? []
    draft = db?.readDraft()
  } catch {
    error = true
  }
  const first = saves.find((s) => !s.broken && !s.archived)
  const previous = !first && saves.find((s) => s.archived && canContinue(s.rules))
  const start = draft
    ? btn('draft', '继续捏人', 'pen', 'primary hero-action')
    : first
      ? btn('resume', '继续生活', 'boat', 'primary hero-action', first.id)
      : previous
        ? btn('historical', '继续上次的生活', 'boat', 'primary hero-action', previous.id)
        : error
          ? btn('library', '检查草稿', 'info', 'primary hero-action')
          : btn('new', '开始捏人', 'pen', 'primary hero-action')
  app.innerHTML = `<section class="home" aria-label="回声群岛">
    <header class="home-tools">
      <div class="home-caption">${logo}<span>SELF STUDIO</span></div>
      <nav>${tool('sound', '环境声', 'mute') + tool('screen', '切换全屏', 'expand') + tool('help', '玩法与隐私', 'info')}</nav>
    </header>
    <div class="landing">
      <h1>回声群岛</h1>
      <p>我们有同一段过去，住在不同的岛。<br>另一个我会把日子过成什么样？</p>
      <div class="home-actions">${start}
        ${draft || first || previous ? btn('new', '新建人生', 'plus', 'secondary') : btn('sample', '试玩示例', 'compass', 'secondary')}
      </div>
      <nav class="home-files">
        ${draft || first || previous ? link('sample', '体验示例', 'compass') : ''}
        ${saves.length || error ? link('library', saves.length ? '本机档案 · ' + saves.length : '本机档案', 'book') : ''}
        ${link('import', '导入存档', 'load')}
      </nav>
      ${draft ? `<small class="draft-note">草稿 · ${e(draft.data.name || '未署名')}　${e(draft.data.date)}</small>` : first ? `<small class="draft-note">${e(first.name)}　·　从 ${e(first.date)} 出发</small>` : previous ? `<small class="draft-note">${e(previous.name)}　·　可在副本里继续，原档保留</small>` : ''}
      ${error ? '<p class="warning">草稿暂时读不出来，原文已保留。请到本机档案检查。</p>' : !db ? '<p class="warning">本机存储暂不可用。游玩后请导出存档。</p>' : ''}
    </div>
    <footer class="edition">${ic('wave', 18)} <span>CHECKPOINT　/　预览版</span></footer>
  </section>`
  updateVolume()
}

function library() {
  const saves = db?.list() || []
  function damaged(id) {
    return `<div class="library-row warning"><span>${id === 'draft' ? '捏人草稿' : '档案 · ' + e(id.slice(-6))}暂时无法读取，已保留原文。</span>
      ${tool('backupBad', '导出原文', 'save', id)}${tool('removeBad', '移除无法读取的记录', 'trash', id)}</div>`
  }
  function older(r) {
    if (r.raw)
      return `<div class="library-row"><span>其他版本 · 仅可备份原文</span>
      ${tool('exportLegacy', '备份原文', 'save', r.id)}</div>`
    if (r.draft)
      return `<div class="library-row">${row('copyOldDraft', r.draft, '早期捏人草稿 · 只读原件', 'pen', r.id)}
      ${tool('exportLegacy', '备份原文', 'save', r.id)}</div>`
    const label = canContinue(r.rules) ? ' · 可接续进度 · 原档只读' : ' · 其他版本 · 查看起点'
    return `<div class="library-row">${row('historical', r.name, r.date + label, 'book', r.id)}
              ${tool('exportArchive', '导出原档', 'save', r.id)}</div>`
  }
  let badDraft = ''
  try {
    db?.readDraft()
  } catch {
    badDraft = damaged('draft')
  }
  dialog(
    '本机档案',
    `<p>各份人生独立保存在此浏览器。旧版档案仍在 Alpha 2 中打开。</p>
    ${badDraft}
    ${
      saves
        .map((r) =>
          r.broken
            ? damaged(r.id)
            : r.archived
              ? older(r)
              : `<div class="library-row">${row('resume', r.name, r.date + ' 出发 · ' + r.count + ' 位自己 · ' + new Date(r.last).toLocaleDateString(), 'book', r.id)}
      ${tool('exportFile', '导出备份', 'save', r.id)}${tool('erase', '移除此档案', 'trash', r.id)}</div>`,
        )
        .join('') || '<p>没有已启程的档案。</p>'
    }`,
    link('import', '导入存档', 'load') + btn('close', '返回', '', 'subtle'),
  )
}

function help() {
  dialog(
    '从同一天出发',
    `<p>你是岛上的 Myself。还有几位自己，带着相同的过去，在别处开始了新生活。你们能互相影响，各自决定要过怎样的日子。</p>
    <h3>捏人 · 出发前</h3>
    <p>从过去选一天。想想那时爱干什么，给大家留一两件小习惯。平常把最后一角面包留到明早，碰到新吃法时，却也想试试。这样的细节会影响每个人在岛上的决定。</p>
    <p>想捏得更细，可以在「看看我」里再选几个场景。食堂试吃也在里面，选过就算。另有 8 次猜想，只用来和你的选择对照。</p>
    <h3>候船室的明信片</h3>
    <p>开船前可以画几笔，也可以留白。上岛后在背包里翻开纸袋，给自己的原件添几笔，或在自己岛的码头夹一份摹本。别人也许会带走一张，甚至借用你画里的一种颜色。</p>
    <p>去别的岛时，看看码头的小画板。把摹本放到光下，找找你们共同的笔迹。画只在这份游戏内流转。用键盘时，聚焦画纸后按空格落笔，方向键作画，再按空格收笔。</p>
    <h3>认识彼此</h3>
    <p>出发后真实一分钟就是岛上一分钟。点地面或按 WASD 走路，按 F 与身旁的人和物互动。也可以按 G 选地点，乘船去别处，看留言、写信、送礼或邀约。</p>
    <p>按 Q、E 旋转视角，用滚轮缩放，按空格回正。按 M 看海图，按 P 回看人生，按 Esc 返回。</p>
    <p>片段是给玩家看的。Myself 不会因此得到地址、联络权或别人的记忆。关掉游戏后，他们的日子照样过，回来时才按实际经过的时间补算。</p>
    <h3>留给明天的那一角</h3>
    <p>傍晚五点后，回家或去面包店吃晚饭。包好的一角跟着你走，在背包里能找到。第二天 04:00 起到中午 12:00 前，想吃就拆开。错过了，回家或去店里亲手收拾。</p>
    <p>要是另一位自己也遇到这份晚饭，去「另一个我」里选片，看他如何处理最后一角。每个人的那一份只由本人决定。</p>
    <h3>离线与隐私</h3>
    <p>不联网，不需要真实姓名。资料和导出的 JSON 都是明文。请不要向他人发送私人存档。换设备、清理浏览器或移动文件前请导出。建议只开一个窗口。</p>
    <p>日期旁出现「未保存」时，请先导出备份，在关闭窗口前重试保存。「记录将满」说的是这份人生还能记下多少行动。导出再导入也有同样的上限。记满后，仍能看别人的生活。</p>
    <p>内测期间请连同存档保留当时的游戏文件。标有「可接续进度」的档案能从副本继续。更早的版本可能只支持从共同起点重新出发。原档留给原版本。</p>`,
    btn('close', '知道了', 'check', 'primary'),
  )
}
function launchJournal(d, revision) {
  active?.destroy?.()
  closeDialog()
  active = openJournal(app, d, {
    leave: showTitle,
    confirm: confirmation,
    save(data) {
      if (!db) return false
      revision = db.saveDraft(data, revision)
      return true
    },
    depart(data) {
      const r = startRecord(data)
      const w = baseWorld(r)
      startSession(r, w, () => {
        if (db && revision) db.clearDraft(revision)
      })
    },
  })
}
function newGame() {
  let draft
  try {
    draft = db?.readDraft()
  } catch {
    return library()
  }
  if (draft)
    confirmation(
      '另写一份草稿？',
      '<p>新建会替换当前捏人草稿，已出发的档案不会改变。</p>',
      '替换草稿',
      () => launchJournal(blank(), draft.revision),
      true,
    )
  else launchJournal(blank(), null)
}
function startSession(r, w, afterSave = null, passed = 0, example = false) {
  // Importing or opening a new copy can succeed in memory even when a
  // browser is out of space. Retry against the same revision. Retire the
  // source draft only once its voyage actually has a durable first copy.
  let saveIssue = ''
  const commit = () => {
    db ??= vault(window.localStorage)
    db.write(r, w)
    const done = afterSave
    afterSave = null
    if (done) {
      try {
        done()
      } catch {
        notify('已保存出发的进度。捏人草稿仍在本机。')
      }
    }
    return true
  }
  try {
    commit()
  } catch (err) {
    saveIssue = storageProblem(err)
  }
  closeDialog()
  active?.destroy?.()
  active = openIsland(app, r, w, {
    leave: showTitle,
    commit,
    saveIssue,
    confirm: confirmation,
    passed,
    example,
    download: () => offerDownload(pack(r, w)),
    help,
    updateVolume,
  })
  if (saveIssue) notify('进度还没写入本机。请从菜单导出备份，或重试保存。')
}

async function resume(r, imported = false, priorText = null) {
  const controller = new AbortController()
  const cancel = () => controller.abort()
  promptAfter = cancel
  dialog('翻开手记', '<p data-progress>正在整理离开后的日子…</p>', btn('close', '取消', '', 'subtle'))
  try {
    const progress = async (min, end, actions, total) => {
      if (controller.signal.aborted) throw Error('已取消读取。')
      $('[data-progress]').textContent =
        (end ? '正在重现岛上的生活　' + Math.floor((100 * min) / end) + '%' : '正在翻阅手记') +
        (total && actions < total ? '　·　' + actions + ' / ' + total + ' 笔' : '')
      await new Promise((resolve) => setTimeout(resolve, 0))
      if (controller.signal.aborted) throw Error('已取消读取。')
    }
    const continuation = priorText !== null ? await continueRecord(priorText, Date.now(), progress) : null
    if (continuation) r = continuation.record
    const w = continuation?.world ?? (await restore(r, Date.now(), progress))
    if (controller.signal.aborted) return
    if (imported) {
      r.id = nonce()
      r.revision = null
    }
    startSession(r, w, null, continuation?.passed ?? Math.max(0, w.min - r.min))
    if (promptAfter === cancel) promptAfter = null
  } catch (err) {
    if (controller.signal.aborted || promptAfter !== cancel) return
    promptAfter = null
    showTitle()
    failure(err)
  }
}
function showArchive(origin, text) {
  const d = origin.draft
  if (text && canContinue(origin.rules)) {
    confirmation(
      '把日子接着过下去',
      `<p>${e(d.name)} · ${e(d.date)} ${hm(d.startMinute)} 启程 · ${d.count} 位自己</p>
      <p>先按当时的生活规则补完离开的时间。手记、约定和书签都带到新副本里，从此刻起用这一版的规则。</p>
      <p>原档「${e(origin.rules)}」仍在原处。两份人生独立，之后的经历各自保留。</p>
      <button type="button" class="link" id="archive-restart">${ic('book')}我只想沿用起点</button>`,
      '在副本中继续',
      () => resume(null, false, text),
    )
    $('#archive-restart').onclick = () => showArchive(origin)
    return
  }
  confirmation(
    '这段生活属于另一版游戏',
    `<p>${e(d.name)} · ${e(d.date)} ${hm(d.startMinute)} · ${d.count} 位自己</p>
    <p>原档用的是「${e(origin.rules)}」。请用当时的游戏继续那段生活。这里不会改写原档。</p>
    <p>也可以沿用原来的捏人手记和分岔，在本版从出发日重新启程。会新增一份独立存档，后来的经历、行动与书签都不会带过来。</p>`,
    '从共同起点新建',
    () => {
      const fresh = startRecord(d, Date.now(), origin.seed)
      startSession(fresh, baseWorld(fresh))
    },
  )
}
function offerDownload(text, raw = false) {
  confirmation(
    '导出到这台设备',
    '<p>备份可能含你的明文经历、测评回答和信件。请保存在私人目录。</p>' +
      (raw ? '<p>这是无法读取的原文，可能需要修复才能重新导入。</p>' : ''),
    raw ? '保存原文' : '保存 JSON',
    () => {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
      const a = document.createElement('a')
      a.download = 'SELF-Checkpoint-' + Date.now() + (raw ? '-recovery.txt' : '.json')
      a.href = url
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 30000)
    },
  )
}
importInput.addEventListener('change', async () => {
  const file = importInput.files?.[0]
  importInput.value = ''
  if (!file) return
  try {
    if (file.size > 3 * MAX_FILE) throw Error('文件太大，请核对新版存档。')
    const text = await file.text()
    const archive = archivedOrigin(text)
    if (archive) return showArchive(archive, text)
    const r = parseRecord(text)
    confirmation(
      '在此设备上继续？',
      `<p>${e(r.draft.name)} · ${e(r.draft.date)} ${hm(r.draft.startMinute)} 启程 · ${r.draft.count} 位自己</p>
      <p>将新增一份独立存档。补算从上次存档到现在的时间，原有档案不会被覆盖。</p>`,
      '导入副本',
      () => resume(r, true),
    )
  } catch (err) {
    failure(err)
  }
})

function updateVolume() {
  document.querySelectorAll('[data-a="sound"]').forEach((node) => {
    const on = !!ambient && ambient.state === 'running'
    node.innerHTML = ic(on ? 'sound' : 'mute')
    node.title = node.ariaLabel = on ? '关闭海浪声' : '开启海浪声'
    node.setAttribute('aria-pressed', String(on))
  })
}
async function sound() {
  // Wind and surf only. No external files or musical sequence.
  if (!ambient) {
    ambient = new AudioContext()
    const count = ambient.sampleRate * 9
    const noise = ambient.createBuffer(1, count, ambient.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < count; i++) {
      const t = i / count
      data[i] =
        (Math.random() - 0.5) * (0.5 + Math.sin(t * 2 * Math.PI) * 0.21 + Math.sin(t * 4 * Math.PI) * 0.12)
    }
    const source = ambient.createBufferSource(),
      low = ambient.createBiquadFilter()
    source.buffer = noise
    source.loop = true
    volume = ambient.createGain()
    volume.gain.value = 0.25
    low.type = 'lowpass'
    low.frequency.value = 850
    source.connect(low).connect(volume).connect(ambient.destination)
    source.start()
    await ambient.resume()
  } else if (ambient.state === 'running') await ambient.suspend()
  else await ambient.resume()
  updateVolume()
}

async function command(a, v, node) {
  switch (a) {
    case 'confirm': {
      const fn = ask
      ask = null
      closeDialog()
      return fn?.()
    }
    case 'close':
      promptAfter?.()
      promptAfter = null
      ask = null
      closeDialog()
      return
    case 'screen':
      return document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
    case 'sound':
      return sound()
    case 'library':
      return library()
    case 'help':
      return help()
    case 'import':
      importInput.click()
      return
    case 'exportFile':
      return offerDownload(JSON.stringify(db.read(v)))
    case 'historical': {
      const { origin, text } = db.archive(v)
      return showArchive(origin, text)
    }
    case 'exportArchive':
      return offerDownload(db.archive(v).text)
    case 'exportLegacy':
      return offerDownload(db.legacyText(v))
    case 'copyOldDraft': {
      if (db.readDraft()) return notify('当前还有一份捏人草稿。完成后再来取这份早期草稿。')
      const { data } = db.oldDraft(v)
      return confirmation(
        '用这份草稿捏人？',
        '<p>将在本版建立副本。原草稿仍保留在早期版本。</p>',
        '打开副本',
        () => launchJournal(data, db.saveDraft(data, null)),
      )
    }
    case 'backupBad':
      return offerDownload(db.backupBad(v), true)
    case 'removeBad': {
      const raw = db.backupBad(v)
      const label = v === 'draft' ? '捏人草稿' : '档案 · ' + e(v.slice(-6))
      return confirmation(
        '移除无法读取的记录？',
        `<p>将从这个浏览器移除「${label}」。可能是设备日期或版本不一致，请先检查日期并导出原文。移除后无法撤销。</p>`,
        '确认移除',
        () => {
          db.discardBad(v, raw)
          showTitle()
        },
        true,
      )
    }
    case 'erase': {
      const r = db.read(v)
      return confirmation(
        '移除本机档案？',
        `<p>将移除 ${e(r.draft.name)} 的这份本机档案。请先导出备份。该操作无法撤销。</p>`,
        '确认移除',
        () => {
          db.remove(v, r.revision)
          showTitle()
        },
        true,
      )
    }
    case 'new':
      return newGame()
    case 'draft': {
      const draft = db.readDraft()
      return launchJournal(draft.data, draft.revision)
    }
    case 'sample': {
      const a = sample()
      return confirmation(
        '体验虚构的「小满」',
        '<p>这次你是小满，喜欢画画、读书和航海。还有三个小满从同一天出发，去了别的岛。上岛后，你可以找件事做，也可以先看他们的生活。示例会单独存档。</p>',
        '上岛看看',
        () => {
          const r = startRecord(a, Date.now(), 4201781)
          startSession(r, baseWorld(r), null, 0, true)
        },
      )
    }
    case 'resume':
      return resume(db.read(v))
    default:
      return active?.command(a, v, node)
  }
}
document.addEventListener('click', (event) => {
  const b = event.target.closest('[data-a]')
  if (b && !b.disabled) command(b.dataset.a, b.dataset.v, b).catch(failure)
})
paper.addEventListener('cancel', (event) => {
  event.preventDefault()
  command('close').catch(failure)
})
document.addEventListener('keydown', (event) => {
  // After a button changes the view, holding Enter must not also choose
  // the next action (notably spending the material I just picked up).
  if (event.repeat && event.key === 'Enter' && !event.isComposing && event.target.closest?.('button')) {
    event.preventDefault()
    return
  }
  if (
    paper.open ||
    event.defaultPrevented ||
    event.isComposing ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey
  )
    return
  if (event.target.matches('textarea,input,select')) return
  try {
    active?.key?.(event)
  } catch (err) {
    failure(err)
  }
})
window.addEventListener('pagehide', () => active?.flush?.())
document.addEventListener('visibilitychange', () => {
  if (document.hidden) active?.flush?.()
})
window.addEventListener('error', (event) => {
  if (event.error) failure(event.error)
})
showTitle()

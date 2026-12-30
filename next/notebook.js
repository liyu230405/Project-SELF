import { btn, closeDialog, dialog, e, ic, link, notify, row } from './ui.js'
import { localPages, myPages, references, rereadPage, savedLine } from './bulletin.js'
import { wordArt } from './word-art.js'

// The letter and publication travel together in the button value. Do not
// bind by list position. A new letter can replace the second one mid-click.
const idFor = (leaf) => [leaf.target, leaf.letter, leaf.id].join(':')
const clipKey = (target, page, line, old) => [target, page, line, old?.source ?? 0].join(':')
const removeKey = (line) => [line.target, line.source].join(':')

export function createNotebook(w, { tick, applyNow, atSite, stamp, changeSite }) {
  const me = w.me
  const atDesk = () => atSite() && ['图书馆', '码头'].includes(me.place)
  const book = (target) => myPages(w).find((x) => x.target === target)
  const leafFor = (v) => references(w, Number(v.split(':')[0])).find((leaf) => idFor(leaf) === v)
  const picture = (theme, source, quoted) =>
    wordArt({ theme, source, open: true, quoted }, { id: 'notebook-' + source, label: '' })
  function indexLink() {
    const list = myPages(w)
    return list.length
      ? row(
          'myLines',
          '留给我的页与摘句',
          list
            .map((b) => b.by)
            .slice(0, 3)
            .join('、') + (list.length > 3 ? ' 等 ' + list.length + ' 人' : ''),
          'bookmark',
        )
      : ''
  }
  function personLink(target) {
    const item = book(target)
    if (!item) return ''
    const { line, letters } = item
    const hint = line ? '“' + line.text + '”' : '来信提过《' + letters.at(-1).title + '》'
    return row('savedPages', line ? '我的摘句' : '留给我的制作笔记', hint, 'bookmark', target)
  }
  function index() {
    tick()
    const books = myPages(w)
    dialog(
      '留给我的页与摘句',
      books
        .map(({ by, target, letters, line }) =>
          row(
            'savedPages',
            by,
            (letters.length ? letters.length + ' 页笔记　' : '') +
              (line ? '“' + line.text + '”' : '来信提过《' + letters.at(-1).title + '》'),
            'book',
            target,
          ),
        )
        .join('') || '<p>还没有收下的页。到了码头或图书馆，可以亲手抄下一行。</p>',
      link('diary', '我的手记', 'left'),
      'notebook',
    )
  }
  function clipCard(line) {
    return `<article class="clipping">
      ${picture(line.theme, line.page, true)}
      <small>${ic('bookmark', 15)} 我的摘句　·　${e(line.island)}</small>
      <blockquote>${e(line.text)}</blockquote>
      <p>${e(line.by)}　《${e(line.title)}》</p>
      <small>${stamp(line.posted)} 发表　·　${stamp(line.at)} 摘下</small>
      ${link('removeLinePlan', '取下这一句', '', removeKey(line))}
    </article>`
  }
  function sourceLetter(leaf) {
    const rightHere = atDesk() && me.island === leaf.island
    const key = idFor(leaf)
    return `<article class="notebook-post">
      <small>${ic('mail', 16)} ${stamp(leaf.posted)}　${e(leaf.by)}写来</small>
      <p>“${e(leaf.message)}”</p>
      <small>${e(leaf.island)} · 码头或图书馆　${stamp(leaf.at)} 发表</small>
      ${leaf.read ? '<small>我已经读过这一页。</small>' : ''}
      ${
        rightHere
          ? btn('readLetterPage', leaf.read ? '再翻一遍' : '翻到这一页', 'book', 'secondary', key)
          : btn(
              'visitBook',
              (me.island === leaf.island ? '去' : '乘船去' + leaf.island) + '码头',
              'compass',
              'secondary',
              key,
            )
      }
    </article>`
  }
  function owner(target) {
    tick()
    const item = book(target)
    if (!item) return index()
    const { by, letters, line } = item
    dialog(
      by + ' · 纸上的几行字',
      (line ? clipCard(line) : '') +
        (letters.length
          ? '<h3>来信里提到的笔记</h3><small>原岛的留言册替我留着第一份和最近的一份。中间的页可能已换过。</small>' +
            letters.map(sourceLetter).join('')
          : ''),
      link('person', '查看来往', 'left', target) + link('myLines', '我的摘句', 'book'),
      'notebook',
    )
  }
  function stale(message) {
    dialog(
      '这一页有了变化',
      '<p>' + e(message) + '</p>',
      link('myLines', '再翻手记', 'book') + (atDesk() ? link('pages', '看看留言册', 'left') : ''),
      'notebook',
    )
  }
  function visit(v) {
    tick()
    const leaf = leafFor(v)
    if (!leaf) return stale('来信里那一页已经换过。这次没有动身。')
    closeDialog()
    if (me.island !== leaf.island && !applyNow({ type: 'travel', island: leaf.island, place: '码头' }).ok)
      return
    changeSite('码头')
  }
  function localLink() {
    const list = localPages(w)
    const held = myPages(w)
      .flatMap((b) => b.letters)
      .filter((p) => p.island === me.island)
    return row(
      'pages',
      '翻翻本岛留言册',
      list.length + ' 页可读的制作笔记' + (held.length ? ' · 其中 ' + held.length + ' 页来信提过' : ''),
      'book',
    )
  }
  function browse() {
    tick()
    if (!atDesk()) return stale('要在码头或图书馆才能翻阅。')
    const list = localPages(w)
    const held = myPages(w)
      .flatMap((b) => b.letters)
      .filter((p) => p.island === me.island)
    const ordinary = list.filter((p) => !held.some((n) => n.id === p.id))
    const notice = (n) =>
      row(
        'readPage',
        '《' + n.title + '》',
        n.by + ' · ' + stamp(n.at) + (n.read ? ' · 已读' : ''),
        'book',
        n.id,
      )
    dialog(
      me.island + '的留言册',
      '<p>岛上有人完成了作品，愿意分享的几步做法就留在这里。</p>' +
        (held.length
          ? '<h3>来信提过的页</h3>' +
            held
              .map((leaf) =>
                row(
                  'readLetterPage',
                  '《' + leaf.title + '》',
                  leaf.by + ' · ' + stamp(leaf.at) + (leaf.read ? ' · 已读' : ''),
                  'mail',
                  idFor(leaf),
                ),
              )
              .join('') +
            (ordinary.length ? '<h3>其他的笔记</h3>' : '')
          : '') +
        ordinary.map(notice).join('') +
        (!list.length ? '<p class="note">翻过扉页，后面还没有人写字。</p>' : ''),
      link('here', '合上留言册', 'left'),
      'notebook',
    )
  }
  function openPage(id, saved = false) {
    if (!atDesk()) return stale('这会儿没有站在留言册前。')
    let page = rereadPage(w, id)
    if (!page) {
      const result = applyNow({ type: 'readPage', item: id }, true)
      if (!result.ok) return stale(result.message)
      page = rereadPage(w, id)
    }
    if (!page) return stale('这一页已经翻过去了。')
    const { clip } = page
    const prior = clip && savedLine(w, clip.target)
    const rows = clip
      ? clip.lines
          .map((line, i) => {
            const chosen = prior?.page === id && prior.text === line
            return row(
              'clipPlan',
              line,
              chosen ? '已夹在手记里' : '摘下这句…',
              chosen ? 'marked' : 'bookmark',
              clipKey(clip.target, id, i, prior),
            )
          })
          .join('')
      : ''
    dialog(
      '《' + page.title + '》',
      `<article class="notebook-page">
       ${clip ? picture(clip.theme, id, prior?.page === id) : ''}
       <small>${stamp(page.at)}　·　${e(page.by)}</small>
       ${clip ? rows : '<p>' + e(page.excerpt) + '</p>'}
      </article>
      ${
        clip
          ? '<small>可以抄一句留给自己。每人夹一行，换之前可以再看看。</small>'
          : page.readOnly
            ? '<small>这是早年的一页，作品记录不全。可以重读，不能摘句。</small>'
            : ''
      }`,
      link('pages', '翻看其他页', 'left') +
        (prior
          ? btn('savedPages', '看看我的摘句', 'marked', 'secondary', clip.target)
          : btn('diary', '我的手记', 'book', 'secondary')),
      'notebook',
    )
    if (saved && prior) notify('从《' + page.title + '》里摘了一行。')
  }
  function clipPlan(key) {
    tick()
    const [target, page, line, replace] = key.split(':').map(Number)
    const open = atDesk() && rereadPage(w, page)
    const old = savedLine(w, target)
    const next = open?.clip?.lines?.[line]
    if (!next || open.clip.target !== target || replace !== (old?.source ?? 0))
      return stale('没有换掉手记里的话。请重新选一行。')
    if (old?.page === page && old.text === next) return owner(target)
    dialog(
      old ? '换掉原来的摘句吗？' : '把这句夹进手记？',
      `<article class="clipping"><small>${e(open.by)}《${e(open.title)}》</small>
        <small>${stamp(open.at)} 发表</small>
        <blockquote>${e(next)}</blockquote></article>
      ${
        old
          ? '<section class="clip-before"><small>将取下 ' +
            e(old.by) +
            '《' +
            e(old.title) +
            '》</small><small>' +
            stamp(old.posted) +
            ' 发表</small><p>' +
            e(old.text) +
            '</p>' +
            (old.text === next && old.page !== page ? '<strong>字句相同，来自不同的两页。</strong>' : '') +
            '<small>原页可能轮换，取下后未必找得到。</small></section>'
          : '<p>只夹进我的手记。原页换了，这句还在。</p>'
      }`,
      link('readPage', '先不摘', 'left', page) +
        btn('copyLine', old ? '换成这一句' : '夹进手记', 'bookmark', 'primary', key),
      'notebook',
    )
  }
  function copy(key) {
    tick()
    const [target, page, line, replace] = key.split(':').map(Number)
    if (!atDesk()) return stale('已经离开了原页。')
    if (!rereadPage(w, page)) return stale('这一页刚从留言册里换下，没能摘下那行字。手记没有变化。')
    const result = applyNow({ type: 'copyLine', target, page, line, replace }, true)
    if (!result.ok) return stale(result.message)
    openPage(page, true)
  }
  function remove(key, confirm) {
    tick()
    const [target, source] = key.split(':').map(Number)
    const line = savedLine(w, target)
    if (line?.source !== source) return stale('手记里那句已经换过了。')
    if (!confirm)
      return dialog(
        '取下这一句吗？',
        `<article class="clipping"><small>${e(line.by)}　《${e(line.title)}》</small><small>${stamp(line.posted)} 发表</small><blockquote>${e(line.text)}</blockquote></article>
       <p>取下以后，要去原岛重抄。留言册里的页可能已经换过。</p>`,
        link('savedPages', '继续留着', 'left', target) +
          btn('putLineBack', '确认取下', 'check', 'secondary', key),
        'notebook',
      )
    const result = applyNow({ type: 'putLineBack', target, source }, true)
    if (result.ok) {
      owner(target)
      notify(result.message)
    } else stale(result.message)
  }
  function command(a, v) {
    switch (a) {
      case 'pages':
        browse()
        break
      case 'readPage':
        tick()
        openPage(+v)
        break
      case 'readLetterPage': {
        tick()
        const current = leafFor(v)
        if (current) openPage(current.id)
        else stale('当时的页已经换过了。没有翻开新的那页。')
        break
      }
      case 'visitBook':
        visit(v)
        break
      case 'myLines':
        index()
        break
      case 'savedPages':
        owner(+v)
        break
      case 'clipPlan':
        clipPlan(v)
        break
      case 'copyLine':
        copy(v)
        break
      case 'removeLinePlan':
        remove(v, false)
        break
      case 'putLineBack':
        remove(v, true)
        break
      default:
        return false
    }
    return true
  }
  return { localLink, indexLink, personLink, command }
}

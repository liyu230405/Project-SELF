import { dueLetters, nextLetter, sealMail } from './letters.js'
import { b, empty, field, row, txt, esc, cap, val, hint, strip, ic } from './bits.js'
import { dateAt, stamp, personName, remember } from './sim.js'
import { artworkLine } from './workshop.js'
import { symbolItem } from './portal.js'
const author = (w, x) => (x.owner === 'self' ? '过去的我' : personName(w, 0))
export const letterViews = {
  mail(a) {
    const w = a.w
    const ready = dueLetters(w).sort((a, b) => b.delivery - a.delivery),
      list = (w.letters || []).filter((x) => x.delivery > w.min).sort((a, b) => a.delivery - b.delivery),
      next = nextLetter(w)
    return {
      title: '家门口的信箱',
      cls: 'paper',
      body:
        (ready
          .map((l) =>
            row(
              'readLetter',
              l.title,
              l.key,
              author(w, l) + '　' + dateAt(w, l.at),
              l.read ? 'book' : 'bell',
              l.read ? ic('more', 16) : '<b>未读</b>',
            ),
          )
          .join('') || (list.length ? '' : empty('邮差还没来。'))) +
        (list.length
          ? cap('在路上') +
            list
              .map(
                (l) =>
                  `<div class="unopened">${ic('lock')}<span>${esc(l.title)}</span><time>${stamp(w, l.delivery)} 拆封</time></div>`,
              )
              .join('')
          : ''),
      foot: strip(
        next && !a.readOnly
          ? b('openAt', '等到投递时', next.key, 'text', 'fast')
          : b('time', '看看时间', '', 'text', 'clock'),
        a.readOnly ? '' : b('writeLetter', '写给以后的我', '', 'major', 'pencil'),
      ),
    }
  },
  openAt(a, k) {
    const w = a.w,
      x = nextLetter(w)
    if (!x || x.key !== +k) return { title: '信已送到', body: b('mail', '去信箱') }
    return {
      title: '快进到 ' + stamp(w, x.delivery) + '？',
      body: txt('这段时间，岛上的居民也会继续生活。'),
      foot: strip(b('back', '暂时不等'), b('skip', '快进', x.delivery - w.min, 'major', 'fast')),
    }
  },
  readLetter(a, k) {
    const w = a.w,
      l = dueLetters(w).find((q) => q.key === +k)
    if (!l) return { title: '未到投递日', body: hint('信还在路上。') }
    const work = l.owner === 'island' && w.people[0].works?.find((q) => q.key === l.source)
    const kept = w.museum.some((x) => x.title === l.title && x.body === l.body)
    return {
      title: l.title,
      cls: 'paper letterSheet',
      body:
        `<div class="mailHead">${symbolItem(l.theme)}<span>${esc(w.name)}岛<br>${stamp(w, l.at)}</span></div><div class="letterBody">${esc(l.body)}</div><div class="signed">${esc(author(w, l))}</div>` +
        (work ? artworkLine(a, work) : ''),
      foot: strip(
        !a.readOnly
          ? b(kept ? 'catalog' : 'keepLetter', kept ? '查看收藏' : '收入展览馆', l.key, 'text', 'book')
          : '',
        l.owner !== 'self' && !a.readOnly
          ? b('dm', '回私信', '0', 'major', 'send')
          : b('mail', '其他信件', '', 'major', 'back'),
      ),
    }
  },
  writeLetter(a) {
    return {
      title: '写给以后的我',
      cls: 'paper',
      body:
        field('信封上的字', 'mailTitle', '', '给下次涨潮时的我', 53) +
        field('信纸', 'mailText', '', '有一件事，我怕以后会忘记。', 720, 7) +
        `<label class="field"><span>开封日 · 按岛上的时间</span><select id="mailDay">${[1, 3, 7, 30].map((n) => `<option value="${n}">${dateAt(a.w, a.w.min + 1440 * n)}　${n} 天后</option>`).join('')}</select></label>` +
        hint('归入这条人生线，导出的本地存档会包含明文。'),
      foot: b('mailSend', '封好', '', 'major', 'send'),
    }
  },
}
export const letterActions = {
  readLetter(a, key) {
    const l = dueLetters(a.w).find((q) => q.key === +key)
    if (!l) return
    if (!l.read && !a.readOnly) {
      a.mutate(() => (l.read = true))
      if (a.zone === 'home') a.rebuild()
      else a.hud()
    }
    a.show('readLetter', key)
  },
  mailSend(a) {
    if (!val('mailTitle') || !val('mailText')) return a.note('请写下信封和内容。')
    const r = a.mutate((w) => sealMail(w, val('mailTitle'), val('mailText'), Number(val('mailDay'))))
    if (!r) return a.note('这条人生线可存 24 封个人信件。')
    a.audio.tone('msg')
    a.replace('mail')
  },
  keepLetter(a, key) {
    const l = dueLetters(a.w).find((t) => t.key === +key)
    if (!l) return
    a.mutate((w) => remember(w, l.title, l.body, '信件'))
    a.refresh()
    a.note('展柜里添了一封信。')
  },
}

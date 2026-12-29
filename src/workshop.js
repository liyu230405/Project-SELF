import { esc as e, b, cap, row, strip, hint, ic, txt, empty, data } from './bits.js'
import { themes } from './catalog.js'
import { personName, stamp, dateAt, remember, interactItem, tickTime } from './sim.js'
import { symbolItem } from './portal.js'
export const findPiece = (w, key) => w.people.flatMap((p) => p.works || []).find((item) => item.key === +key)
export function artworkLine(a, obj) {
  if (!obj) return ''
  return `<button class="workpiece" ${data('piece', obj.key)}>${symbolItem(obj.theme)}<span><b>${e(obj.title)}</b><small>${e(personName(a.w, obj.author))}　·　${dateAt(a.w, obj.at)}</small></span>${ic('more', 16)}</button>`
}
export const pieceScreens = {
  piece(a, v) {
    const w = a.w,
      obj = findPiece(w, v)
    if (!obj) return { title: '展品', body: empty('作者把旧作收进了库房。') }
    const t = themes[obj.theme]
    return {
      title: '作品 · ' + obj.title,
      cls: 'paper',
      body:
        `<div class="scenePiece">${symbolItem(obj.theme)}</div>` +
        row('personSite', personName(w, obj.author), obj.author, stamp(w, obj.at), 'person') +
        txt('“' + obj.letter + '”') +
        `<ol class="timeline">${[...obj.steps, { at: obj.at, text: '完成了' + t.object }].map((s) => `<li><time>${tickTime(w, s.at)}</time><div>${e(s.text)}</div></li>`).join('')}</ol>` +
        (w.posts.some((x) => x.id === obj.post)
          ? row('thread', '回到发布那天', obj.post, '', 'broadcast')
          : ''),
      foot: strip(
        b('findPerson', '去找作者', obj.author, '', 'pin'),
        !a.readOnly
          ? b(
              'collectPiece',
              w.collected?.includes(obj.key) ? '已收藏' : '带回阁楼',
              v,
              'major',
              'gift',
              w.collected?.includes(obj.key) ? 'disabled' : '',
            )
          : '',
      ),
    }
  },
  displayCase(a) {
    const w = a.w
    const works = w.people[0].works || []
    return {
      title: '阁楼收藏',
      cls: 'paper',
      body:
        (w.placed.length ? strip(...w.placed.map((s, i) => b('takeBack', s, i, '', 'gift'))) : '') +
        ((w.library || [])
          .map((x) =>
            findPiece(w, x.key)
              ? artworkLine(a, x)
              : `<div class="workpiece">${symbolItem(x.theme)}<span><b>${e(x.title)}</b><small>${e(x.letter)}</small></span></div>`,
          )
          .join('') || hint('还没有带回来的作品。')) +
        cap('对岸来作') +
        (works
          .slice(0, 5)
          .map((p) => artworkLine(a, p))
          .join('') || hint('窗边的木架还空着。')),
      foot: b('myChest', '打开收藏箱', '', 'minor', 'restore'),
    }
  },
  workshop(a) {
    const w = a.w
    return {
      title: '木工台',
      body:
        `<div class="scenePiece">${symbolItem(w.story?.theme ?? 0)}</div>` +
        (w.boat.state === 'absent'
          ? txt('另一座岛在找' + (w.story?.need || '材料') + '。')
          : row('boatStory', '第二次出发', '', w.boat.state === 'wait' ? '船头松动' : '已下水', 'boat')) +
        cap('手作') +
        row('craft', '旧木片做一只小船', 'skiff', '黄铜铆钉 × 1', 'tool') +
        row('craft', '做一只潮汐钟', 'clock', '黄铜齿轮 × 1', 'clock') +
        row('craft', '画一张海湾明信片', 'card', '灯塔明信片 × 1', 'pencil') +
        row('craft', '编一盆绿植', 'green', '一包种子 × 1', 'heart') +
        cap('工具箱') +
        row(
          'makeRivet',
          '磨一颗黄铜铆钉',
          '',
          w.bag.includes('黄铜铆钉') ? '背包里还有一颗' : '需要 10 分钟',
          'tool',
        ),
      foot: strip(b('market', '去市集', '', 'text', 'bag'), b('bag', '打开背包', '', 'minor', 'bag')),
    }
  },
}
const recipes = {
  skiff: ['黄铜铆钉', '掌心木船', 0],
  clock: ['黄铜齿轮', '潮汐钟', 5],
  card: ['灯塔明信片', '海湾手绘明信片', 7],
  green: ['一包种子', '一盆薄荷', 2],
}
export function makeObject(w, k) {
  const recipe = recipes[k]
  if (w.locked || !recipe) return false
  const [from, to] = recipe,
    idx = w.bag.indexOf(from)
  if (idx < 0) return false
  w.bag.splice(idx, 1, to)
  interactItem(w, to, '亲手做成')
  remember(w, to, '在木工台用' + from + '做成的作品。', '我的作品')
  return to
}
export const pieceActions = {
  collectPiece(a, x) {
    const obj = findPiece(a.w, x)
    if (!obj || a.w.collected?.includes(obj.key)) return
    a.mutate((w) => {
      w.collected ??= []
      w.library ??= []
      if (w.library.length >= 24) throw Error('木架已满，最多放 24 件。')
      w.collected.push(obj.key)
      w.library.unshift({ ...obj })
      remember(w, obj.title, obj.letter, '阁楼收藏')
    })
    a.rebuild()
    a.refresh()
    a.note('作品副本放在阁楼了。')
  },
  makeRivet(a) {
    if (a.w.bag.includes('黄铜铆钉')) return a.note('背包里还有一颗。')
    if (a.w.bag.length >= 36) return a.note('背包已满。')
    a.mutate((w) => {
      w.bag.push('黄铜铆钉')
      interactItem(w, '黄铜铆钉', '木工台打磨')
    })
    a.skip(10, false)
    a.refresh()
    a.note('黄铜铆钉放进了背包。')
  },
  craft(a, k) {
    const item = a.mutate((w) => makeObject(w, k))
    if (item) {
      a.audio.tone('msg')
      a.note('做好了' + item + '。')
      a.replace('bag')
    } else a.note('还差' + recipes[k][0] + '。')
  },
}

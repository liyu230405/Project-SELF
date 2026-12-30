import { islandOf, record, remember } from './events.js'
import { turnInk, validateInk } from './ink.js'

// The original belongs to its author. A pinned impression and each print
// someone took away are separate snapshots. Neither ordinary storage nor
// inventory transfers have access to them.
export const EXTRA_INK = 24
export const CARD_ACTIONS = ['drawCard', 'issueCard', 'pullCard', 'copyCard']
const safe = (n) => Number.isSafeInteger(n) && n >= 0
const exact = (a, ...fields) => {
  const keys = Object.keys(a)
  return (
    keys.length === fields.length + 1 && Object.hasOwn(a, 'type') && fields.every((k) => Object.hasOwn(a, k))
  )
}

export function validCardAction(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return false
  switch (a.type) {
    case 'drawCard':
      return (
        exact(a, 'version', 'turn', 'strokes') &&
        safe(a.version) &&
        typeof a.turn === 'boolean' &&
        validateInk(a.strokes, EXTRA_INK) &&
        a.strokes.length > 0
      )
    case 'issueCard':
      return (
        exact(a, 'version', 'title') &&
        safe(a.version) &&
        typeof a.title === 'string' &&
        a.title.length <= 24 &&
        a.title === a.title.trim() &&
        !/[\u0000-\u001f\u007f]/u.test(a.title)
      )
    case 'pullCard':
    case 'copyCard':
      return exact(a, 'edition') && safe(a.edition) && a.edition > 0
    default:
      return false
  }
}

export function handOut(w) {
  const strokes = w.checkpoint.ink
  if (!validateInk(strokes)) throw Error('出发日的画纸不完整。')
  for (const p of [w.me, ...w.people]) {
    p.card = {
      owner: p.id,
      version: 0,
      at: 0,
      source: null,
      turned: false,
      ink: structuredClone(strokes),
      left: EXTRA_INK,
      board: null,
      prints: [],
    }
  }
}

const denied = (message) => ({ ok: false, message })
const accepted = (message, outcome) => ({ ok: true, message, outcome })
const pier = (p) => p.place === '码头' && !p.away && !p.sleeping
const home = (p) => (p.id === -1 ? p.home : p.island)
const onOwnPier = (p) => pier(p) && islandOf(p) === home(p)
const owns = (p) => p?.card && p.card.owner === p.id
const host = (w, island) => (island === w.me.home ? w.me : w.people.find((p) => p.island === island))

// This is the only board lookup for a visitor. An unsigned print gives a
// port and a date. Never reveal its maker's private identity or address.
export function pierPrint(w, p) {
  if (!pier(p)) return null
  const owner = host(w, islandOf(p))
  return owner?.card?.board ?? null
}

export function held(p, print) {
  return !!print && p.card.prints.some((old) => old.owner === print.owner && old.version === print.version)
}

export function localPrint(w) {
  const print = pierPrint(w, w.me)
  return print ? { ...structuredClone(print), held: held(w.me, print) } : null
}

export function myAlbum(w) {
  if (!owns(w.me)) return null
  const { version, ink, left, board, turned, at, prints } = w.me.card
  return structuredClone({ version, ink, left, board, turned, at, prints, first: w.checkpoint.ink })
}

export function addLines(w, p, turn, strokes, detail, cause = null) {
  const c = p.card
  if (
    !owns(p) ||
    p.away ||
    p.sleeping ||
    !validateInk(strokes, c.left) ||
    !strokes.length ||
    typeof turn !== 'boolean'
  )
    return null
  if (turn) {
    c.ink = turnInk(c.ink)
    c.turned = !c.turned
  }
  c.ink.push(...structuredClone(strokes))
  c.left -= strokes.length
  c.at = w.min
  c.version++
  const verb = turn ? '把画纸转了半圈' : c.version === 1 ? '在明信片上落了笔' : '又添了几笔'
  const event = record(w, p.id, 'postcard', verb, detail, {
    activity: '在明信片上画画',
    cause: cause ?? c.source,
    milestone: true,
  })
  c.source = event.id
  return event
}

export function pinPrint(w, p, title) {
  if (!owns(p) || !onOwnPier(p)) return null
  const c = p.card
  if (
    !c.ink.length ||
    c.board?.version === c.version ||
    !validCardAction({ type: 'issueCard', version: c.version, title })
  )
    return null
  const action = c.board ? '换了一张摹本' : '在码头夹了一张画'
  const event = record(
    w,
    p.id,
    'postcard',
    action,
    (title ? '给这张画取名《' + title + '》。' : '') + '原件留在身边。路过码头的人可以带走一份摹本。',
    {
      cause: c.source,
      activity: '夹好明信片',
      milestone: true,
    },
  )
  c.board = {
    edition: event.id,
    owner: p.id,
    version: c.version,
    at: w.min,
    island: islandOf(p),
    title,
    ink: structuredClone(c.ink),
    turned: c.turned,
  }
  // The director can replay only impressions an autonomous author actually
  // exhibited. No hidden working ink goes into the film collection.
  if (p.id >= 0) {
    c.issued ??= []
    c.issued.push(structuredClone(c.board))
  }
  return event
}

export function pullPrint(w, p) {
  if (!owns(p) || !onOwnPier(p) || !p.card.board) return null
  const cause = p.card.board.edition
  p.card.board = null
  return record(w, p.id, 'postcard', '收起码头的画', '取下了那张摹本。已经被人带走的，仍旧留在各自手里。', {
    cause,
    activity: '收起明信片',
    milestone: true,
  })
}

export function takePrint(w, p, edition) {
  const print = pierPrint(w, p)
  if (!owns(p) || !print || print.edition !== edition || print.owner === p.id || held(p, print)) return null
  // One impression per author and page version. Even when the same art is
  // re-hung hundreds of times, the reader never accumulates duplicates.
  const item = structuredClone(print)
  item.takenAt = w.min
  const event = record(
    w,
    p.id,
    'postcard',
    '带走一张摹本',
    '从' +
      print.island +
      '的码头拿了' +
      (print.title ? '《' + print.title + '》的摹本' : '一张没有题名的画') +
      '，小心地夹进纸页里。',
    {
      cause: print.edition,
      activity: '翻看明信片',
    },
  )
  item.source = event.id
  p.card.prints.unshift(item)
  if (p.id !== -1) remember(p, event)
  return event
}

// Operations from a save or the UI can never name an actor or a target.
// The current edition guards against acting on a stale open dialog.
export function cardAction(w, a) {
  const p = w.me
  if (!owns(p) || !validCardAction(a)) return denied('这张纸有些地方对不上，重新打开看看。')
  if (p.away) return denied('先找个地方停下来吧。')
  const c = p.card
  switch (a.type) {
    case 'drawCard': {
      if (a.version !== c.version) return denied('原件已经变了，重新打开画纸再添笔。')
      const detail =
        '给出发日的明信片添了 ' +
        a.strokes.length +
        ' 笔。' +
        (c.board ? '码头上的摹本还留着先前的样子。' : '把画纸收回了信封。')
      const e = addLines(w, p, a.turn, a.strokes, detail)
      return e ? accepted('原件收好了。', 'drawn') : denied('这张纸的空处不够了。')
    }
    case 'issueCard': {
      if (!onOwnPier(p)) return denied('要在自己岛的码头才能夹画。')
      if (a.version !== c.version) return denied('这张画已经添了新笔，请再看一眼。')
      const e = pinPrint(w, p, a.title)
      return e
        ? accepted('摹本已经夹在码头，原件还在你这里。', 'issued')
        : denied(c.ink.length ? '这版摹本已经在码头了。' : '画纸还是空的。')
    }
    case 'pullCard': {
      if (a.edition !== c.board?.edition) return denied('码头上的画已经换了。')
      return pullPrint(w, p)
        ? accepted('已收下。别人带回家的那一份会留在他们手里。', 'withdrawn')
        : denied('到了自己岛的码头再取吧。')
    }
    case 'copyCard': {
      return takePrint(w, p, a.edition)
        ? accepted('带回了一张摹本。可以放到光下，和自己的画比一比。', 'copied')
        : denied('请在码头看看有没有还没带走的画。')
    }
  }
}

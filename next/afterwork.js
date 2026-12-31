import { DAY, record, dayOf, roll, remember, clamp } from './events.js'
import { valueWeight, habitScore } from './habits.js'
import { mailAtHand, mailPause } from './letters.js'
import { CROSSING, DISTANCE, GLIMPSE, MEETING, since } from './editions.js'
import { trimPauses } from './break-frame.js'
import { wantsToWrite } from './correspondence.js'
import { fairKit } from './fair-kit.js'

const presets = {
  sitDown: ['type', 'work'],
  askBreak: ['type', 'target', 'seat'],
  answerBreak: ['type', 'target', 'question', 'seat'],
  declineBreak: ['type', 'target', 'question'],
  closeBreak: ['type', 'target', 'question'],
}
export const AFTER_ACTIONS = Object.freeze(Object.keys(presets))
const reject = (message) => ({ ok: false, message })
const done = (message, outcome = 'done') => ({ ok: true, outcome, message })
const fresh = (w, x) => x && x.at <= w.min && x.at + DAY > w.min
const active = (w, q) => q && !q.answer && !q.closed && q.opened <= w.min && w.min < q.expires
const again = (q) => q.opened + 7 * DAY
export function validAfterAction(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a) || !AFTER_ACTIONS.includes(a.type)) return false
  const proto = Object.getPrototypeOf(a)
  if (proto !== Object.prototype && proto !== null) return false
  const keys = presets[a.type]
  return (
    keys.length === Reflect.ownKeys(a).length &&
    keys.every(
      (k) =>
        Object.hasOwn(a, k) &&
        (k === 'type' ||
          (Number.isSafeInteger(a[k]) &&
            (k === 'target' ? a[k] >= 0 && a[k] < 8 && !Object.is(a[k], -0) : a[k] > 0))),
    )
  )
}

// Keep the wording about the confirmed action. Never attach artwork, the
// title of a drawing, a stamp someone else lent, or any words from a diary.
export function markWork(w, a) {
  const me = w.me,
    e = w.events[0]
  if (!e || e.at !== w.min || e.actor !== -1) return
  let text
  if (a.type === 'make' && e.kind === 'item' && e.verb === '动手制作') {
    const item = me.bag.find((i) => i.id === e.item && i.maker === -1 && i.kind === 'work')
    if (item) text = '做好' + item.name + '以后'
  }
  if (a.type === 'drawCard' && e.kind === 'postcard') text = '搁下画明信片的笔后'
  if (a.type === 'placePot' && e.kind === 'sill' && e.sillAction === 'placePot' && e.cause == null)
    text = '安顿好窗台的那盆苗'
  if (a.type === 'fairPage' && e.kind === 'fair' && e.fairPage) {
    const right = e.fairPage.right
    const object = fairKit(right.place).objects[right.kind]
    text = '把' + object + '的样子收进手记以后'
  }
  if (text) me.breakWork = { source: e.id, at: e.at, text }
}

function seatAt(w) {
  const p = w.me
  if (p.away) return null
  if (p.place === '住处' && p.home === p.island) return 'window'
  if (p.place === '面包店') return 'table'
  return null
}

export function recentBreak(w) {
  const me = w.me,
    last = me.breaks?.[0]
  const work = fresh(w, me.breakWork) && me.breakWork.source > (last?.id ?? 0) ? { ...me.breakWork } : null
  return {
    work,
    at: seatAt(w),
    last: last ? { ...last } : null,
    notes: (me.breaks ?? []).map((s) => ({ ...s })),
  }
}
function sitDown(w, work) {
  const state = recentBreak(w)
  if (!state.work || state.work.source !== work) return reject('先亲手做点什么吧。')
  if (!state.at) return reject('到自己的住处，或到面包店，才能坐一会儿。')
  const table = state.at === 'table'
  const detail =
    state.work.text + '，' + (table ? '我在长桌靠门的一端坐了会儿。' : '我在窗边安静地坐了一会儿。')
  const e = record(w, -1, 'rest', table ? '坐到长桌边' : '独自歇一会儿', detail, { cause: work })
  e.breakPose = state.at
  w.me.activity = e.verb
  const seats = (w.me.breaks ??= [])
  const note = { id: e.id, at: e.at, island: e.island, where: state.at, text: detail }
  if (since(w, GLIMPSE)) {
    e.pauseNo = (seats[0]?.pauseNo ?? 0) + 1
    note.pauseNo = e.pauseNo
  }
  seats.unshift(note)
  if (since(w, GLIMPSE)) trimPauses(seats, true)
  else if (seats.length > 8) seats.splice(7, 1)
  delete w.me.breakWork
  return done(detail)
}

const question = '你呢？下回歇过了，愿意写两句给我吗？'
export const declined = '这一回，想把那一刻留给自己。'
const line = (s, q) =>
  q ? (s.where === q.where ? '这回刚好一样。' : '这回我们选得不一样。') + s.text : s.text + question

export function breakStatus(w, target) {
  if (!Number.isInteger(target) || !w.me.known.includes(target)) return null
  const relation = w.me.relationships[target]
  const q = relation.breakHistory?.[0]
  const seat = w.me.breaks?.[0]
  const ready = fresh(w, seat) && !seat.used && !mailPause(w, target)
  const pending = !!active(w, q)
  const canAsk = !!ready && (!q || w.min >= again(q))
  const canAnswer = !!ready && pending && q.from === target && seat.id > q.source
  return {
    latest: q ? structuredClone(q) : null,
    history: structuredClone(relation.breakHistory ?? []),
    nextAt: q ? again(q) : 0,
    pending,
    canAsk,
    canAnswer,
    seat: canAsk || canAnswer ? seat.id : null,
    text: canAsk ? line(seat) : canAnswer ? line(seat, q) : '',
  }
}

function keep(w, target, e, where) {
  const history = (w.me.relationships[target].breakHistory ??= [])
  history.unshift({
    source: e.id,
    opened: e.at,
    expires: e.at + 2 * DAY,
    from: e.actor,
    text: e.detail,
    where,
  })
  if (history.length > 8) {
    const firstReply = history.findLast((x) => x.answer?.where != null)
    const remove = history.findLastIndex((x, i) => i !== history.length - 1 && x !== firstReply)
    history.splice(remove, 1)
  }
}

export function cancelForPause(w, target) {
  const q = w.me.relationships[target]?.breakHistory?.[0]
  if (!active(w, q) || !mailPause(w, target)) return
  q.closed = 'pause'
}

function close(w, q) {
  const incoming = q.from !== -1
  q.closed = incoming ? 'putAway' : 'withdraw'
  const note = incoming ? '这一回，先把问句夹进本子里。' : '不再等这一回的答复。之前寄出的话仍留在信里。'
  record(w, -1, 'message', incoming ? '收好这个问题' : '取消这次问答', note, { cause: q.source })
  return done(note)
}

function finish(w, p, e, seat) {
  const q = w.me.relationships[p.id].breakHistory[0]
  q.answer = { id: e.id, at: e.at, text: e.detail, where: seat.where }
}

// A letter which was put away or expired before the recipient ever had a
// chance to open it remains in my notebook only. Never issue a read receipt.
function openShortLetter(w, id) {
  const e = w.events.find((e) => e.id === id) ?? w.personal.find((e) => e.id === id)
  if (e?.sealedBreak) delete e.sealedBreak
}

export function afterAction(w, a, send) {
  if (!validAfterAction(a)) return reject('这一回的话对不上了。')
  if (a.type === 'sitDown') return sitDown(w, a.work)
  const target = a.target
  const view = breakStatus(w, target)
  if (!view) return reject('先记下对方的通信地址。')
  const q = w.me.relationships[target].breakHistory?.[0]
  if (a.type !== 'askBreak' && (!view.pending || q.source !== a.question))
    return reject('这一轮问答已经收好了。')
  if (a.type === 'closeBreak') return close(w, q)
  if (a.type === 'declineBreak') {
    if (q.from !== target || mailPause(w, target)) return reject('只能回复对方寄来的问句。')
    const p = w.people[target]
    const e = send(w, p, 'message', declined, q.source, false)
    if (since(w, MEETING)) e.sealedBreak = true
    finish(w, p, e, { where: null })
    return done('已经寄出。这一回，不用说你在哪里歇过。', 'declined')
  }
  if (a.type === 'askBreak' ? !view.canAsk : !view.canAnswer) return reject('这次先留给自己吧。')
  if (a.seat !== view.seat) return reject('刚才的位置已经换了。请看一眼新的一行。')
  const p = w.people[target],
    seat = w.me.breaks[0],
    asking = a.type === 'askBreak'
  const e = send(w, p, 'message', view.text, asking ? seat.id : q.source, false)
  if (since(w, MEETING)) e.sealedBreak = true
  seat.used = e.id
  if (asking) keep(w, target, e, seat.where)
  else finish(w, p, e, seat)
  return done('寄给' + p.name + '了。', 'sent')
}

// Called once after the actual break, before subsequent encounters. The
// evidence of how it felt is a result, not a guess from a personality score.
export function noticeBreak(w, p, first) {
  const e = w.events[0]
  if (
    !e ||
    e.id <= first ||
    p.id < 0 ||
    w.people[p.id] !== p ||
    e.actor !== p.id ||
    e.at !== w.min ||
    p.location !== p.island ||
    !p.routine.unwound ||
    e.place !== p.place ||
    e.island !== p.location
  )
    return
  const table = e.verb === '坐到长桌边' && e.kind === 'activity' && p.place === '面包店'
  if (!table && !(e.verb === '独自歇一会儿' && e.kind === 'rest' && p.place === '住处')) return
  if (table ? e.breakPose !== 'wish' : !['helped', 'cost', 'water'].includes(e.breakPose)) return
  if (since(w, GLIMPSE)) {
    p.pauseCount = (p.pauseCount ?? 0) + 1
    e.pauseNo = p.pauseCount
  }
  p.recentBreak = { id: e.id, at: e.at, where: table ? 'table' : 'window', result: e.breakPose }
  // Ordinary letters or a conversation may still be taking up the next
  // decision. Save the first real pause, not the next one convenient to tell.
  const heard = p.breakLetter
  if (!heard || heard.first || heard.at >= e.at) return
  const q = w.me.relationships[p.id]?.breakHistory?.[0]
  if (active(w, q) && heard.source === q.source) heard.first = { ...p.recentBreak }
}

function choice(w, p, s, q, b) {
  const item = s.where === 'table' ? '我坐到长桌边，想找人说说话。' : '我独自坐了一会儿。'
  const old = b.sharedBreak
  // Only compare with words still available on both sides of the exchange.
  const compare =
    old &&
    w.me.relationships[p.id].breakHistory?.some(
      (pair) => pair.source === old.id || pair.answer?.id === old.id,
    ) &&
    roll(w, p.id, 987, dayOf(w, s.at)) < 0.52
  const prev = old?.where === 'table' ? '挑了长桌' : '独自歇了一会儿'
  const head = compare
    ? old.where === s.where
      ? '和上回写给你的一样。'
      : '上回和你说，我' + prev + '。这回换了个办法。'
    : q
      ? s.where === q.where
        ? '刚好，这回我们选得一样。'
        : '这回我们选得不一样。'
      : '忙了一阵，'
  // Volunteering an outcome is a separate choice. Never disclose what the
  // unresolved work was, the date of a break or who might have been present.
  const tell =
    roll(w, p.id, 985, dayOf(w, s.at)) < clamp(0.15 + b.trust * 0.006 + p.traits.empathy * 0.004, 0.06, 0.94)
  const extra = tell
    ? {
        cost: '没想出办法的事还在脑子里打转。',
        helped: '肩背松下来了一点。',
        water: '慢慢喝完一杯水。',
        wish: '挑了个靠门的座位。',
      }[s.result]
    : ''
  return head + item + extra + (q ? '' : question)
}

function sendAnswer(w, p, b, seat, q, { send, affect }) {
  const text = seat ? choice(w, p, seat, q, b) : declined
  const e = send(w, p, 'message', text, q?.source ?? seat.id)
  if (since(w, CROSSING)) e.letterKind = q ? 'reply' : 'new'
  if (q) finish(w, p, e, seat ?? { where: null })
  else keep(w, p.id, e, seat.where)
  if (seat) b.sharedBreak = { where: seat.where, id: e.id }
  p.routine.contacted = true
  affect(w, p, -1, e, 0)
  b.replyAfter = w.min + 180
}

// One real opportunity to respond, never rerolled when the person chose
// silence. No fields belonging to Myself change unless there is actual mail.
export function settle(w, p, io) {
  if (p.withMeUntil > w.min || p.withFriendUntil > w.min || p.visitInbox) return
  const q = w.me.relationships[p.id]?.breakHistory?.[0]
  if (!q || p.sleeping || p.talkingUntil || mailAtHand(w, p) || w.min < q.opened + 15 || mailPause(w, p.id)) return
  if (q.from === p.id) {
    if (q.answer && w.min >= q.answer.at + 15 && p.receivedAnswer !== q.answer.id) {
      p.receivedAnswer = q.answer.id
      openShortLetter(w, q.answer.id)
      if (q.answer.where) io.bond(w, p, -1).lastBreakLetter = q.answer.at
      remember(p, { id: q.answer.id, at: w.min, kind: 'message' }, q.answer.text)
    }
    return
  }
  if (!active(w, q)) return
  const b = io.bond(w, p, -1)
  if (p.breakLetter?.source !== q.source) {
    p.breakLetter = { source: q.source, at: w.min }
    openShortLetter(w, q.source)
    remember(p, { id: q.source, at: w.min, kind: 'message' }, q.text)
    b.last = w.min
    b.source = q.source
    b.lastBreakLetter = q.opened
    return
  }
  const heard = p.breakLetter
  const first = heard.first
  if (heard.tried || !first) return
  if (w.min < first.at + 60 || inSameSeat(p, first)) return
  if (w.min < (b.replyAfter ?? 0) || w.min < (b.aloneUntil ?? 0) || p.invitation) return
  heard.tried = true
  if (!since(w, DISTANCE) && (b.quietUntil === null || w.min < (b.quietUntil ?? 0))) return
  const willingness = clamp(
    0.32 +
      p.traits.empathy * 0.003 +
      habitScore(p, 'milestone') * 0.003 +
      b.trust * 0.004 +
      valueWeight(p, '亲密') * 0.08 -
      p.traits.autonomy * 0.003 -
      b.missed * 0.08 +
      (p.energy - 40) * 0.002,
    0.03,
    0.95,
  )
  if (roll(w, p.id, 984, dayOf(w, first.at)) < willingness) sendAnswer(w, p, b, first, q, io)
  else if (
    roll(w, p.id, 988, dayOf(w, first.at)) <
    0.05 + p.traits.autonomy * 0.002 + p.traits.empathy * 0.001
  )
    sendAnswer(w, p, b, null, q, io)
}

const inSameSeat = (p, s) => p.location === p.island && p.place === (s.where === 'table' ? '面包店' : '住处')

// A generic reachOut slot exists already. Replace a vague line only when
// the sender has something of their own to mention.
export function askOrSkip(w, p, b, io) {
  const q = w.me.relationships[p.id]?.breakHistory?.[0]
  if (mailPause(w, p.id) || w.min < (b.aloneUntil ?? 0)) return true
  if (q && !q.answer && w.min < q.expires) return true
  const lastDirect = Math.max(b.lastLetter, b.lastHello, b.lastGift, b.lastAcceptedGift ?? -DAY)
  // A private 'put away' is indistinguishable from no answer. A decline
  // or silence never prompts a reminder of the same question.
  const seat = p.recentBreak
  const renewed = Math.max(lastDirect, b.lastBreakLetter ?? -DAY)
  if (q && !q.answer?.where && renewed <= (q.answer?.at ?? q.opened)) return true
  if (
    fresh(w, seat) &&
    w.min >= seat.at + 60 &&
    !inSameSeat(p, seat) &&
    (!q || w.min >= again(q)) &&
    renewed >= 0 &&
    (!b.sharedBreak || b.sharedBreak.where !== seat.where) &&
    roll(w, p.id, 986, dayOf(w, seat.at)) < 0.5
  ) {
    sendAnswer(w, p, b, seat, null, io)
    return true
  }
  if (
    lastDirect < 0 ||
    (since(w, DISTANCE) && !wantsToWrite(w, p, 'hello', lastDirect)) ||
    (b.lastHelloNote != null && lastDirect <= b.lastHelloNote) ||
    w.min - (b.lastHelloNote ?? -7 * DAY) < 7 * DAY
  )
    return true
  b.lastHelloNote = w.min
  return false
}

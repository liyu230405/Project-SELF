import {
  originId,
  personName,
  worldName,
  dateAt,
  stamp,
  curTheme,
  isSleeping,
  remember,
  post,
  mix,
} from './sim.js'
import { themes } from './catalog.js'
import { esc as e, ic, b, strip, row, note, txt, kv } from './bits.js'
import { face } from './portal.js'

// A meeting exchanges public details only. Observers can reopen the resulting
// history without retaining access to the other save or its private notes.
export const related = (a, b) => !!a && !!b && a !== b && originId(a.cp) === originId(b.cp)
export const meetingNow = (w) =>
  w?.meeting && w.meeting.at <= w.min && w.meeting.until > w.min ? w.meeting : null
const outfit = (p, i) => ({ i, coat: p.coat, hair: p.hair, skin: p.skin })
function description(w) {
  const p = w.people[0],
    t = curTheme(p)
  const event = w.track.find((x) => x.open && /完成|修好|开始|放弃|约定|邀请|试作/.test(x.verb))
  const object = p.decor[0] != null ? themes[p.decor[0]] : t
  return {
    title: w.name + '岛',
    speaker: personName(w, 0),
    day: dateAt(w),
    origin: w.name,
    topic: p.interest,
    project: object.object,
    object: object.thing,
    question: t.idea,
    seen: event?.verb || p.activity,
    story: t.posts[mix(w.seed, w.min, p.done) % t.posts.length],
    angle: themes.indexOf(object),
  }
}
export function inviteStatus(a, b) {
  if (!related(a, b)) return '他们来自不同的起点。'
  if (a.locked || b.locked) return '有一条人生线只允许观察。'
  if (meetingNow(a) || meetingNow(b)) return '面包店已经有约了。'
  const prev = a.reunions?.find((v) => v.from === b.name)
  if (prev && a.min - prev.at < 240) return '刚刚见过面。给他们留四个岛上小时吧。'
  for (const w of [a, b]) {
    const p = w.people[0],
      name = worldName(w)
    if (isSleeping(p)) return name + '还在睡觉。'
    if (p.energy < 16 || p.mood < 23) return name + '想一个人安静一会儿。'
  }
  return ''
}
function rememberMeeting(w, from, subject) {
  w.reunions ??= []
  w.reunions.unshift({ from: from.name, at: w.min, subject })
  w.reunions = w.reunions.slice(0, 20)
  const p = w.people[0]
  const scene = {
    seq: ++w.seq,
    at: w.min,
    actor: 0,
    verb: '在面包店见到来自' + from.name + '岛的自己',
    place: 'cafe',
    open: false,
    why: subject,
  }
  w.track.unshift(scene)
  w.track.length = Math.min(160, w.track.length)
  p.memo.unshift(scene)
  p.memo.length = Math.min(34, p.memo.length)
  p.diary.unshift({ at: w.min, body: '今天碰见了一个长得和我很像的人。' + subject })
  p.diary.length = Math.min(32, p.diary.length)
  remember(w, '两张相似的脸 · ' + from.name + '岛', subject, '跨岛相遇')
}
export function meet(a, b) {
  const reason = inviteStatus(a, b)
  if (reason) throw Error(reason)
  const one = description(a),
    two = description(b)
  const match = one.topic === two.topic
  const answers = [
    {
      left: '我那边是 ' + one.day + '。最近我' + one.seen + '。',
      right: '我那边是 ' + two.day + '。我倒是' + two.seen + '。',
    },
    {
      left: one.story,
      right: two.story === one.story ? '这句话我也想过。可惜这段时间我一直没机会说出来。' : two.story,
    },
    {
      left: '如果可以重新来一次，我还想知道，' + one.question + '？',
      right: match
        ? '原来你也在想同一个问题。下次带上各自的答案来吧。'
        : '我在想一件不同的事。' + two.question + '？',
    },
  ]
  const guest = outfit(b.people[0], -2)
  // A visitor wears a scarf in the other island's color for the meeting.
  if (guest.coat === a.people[0].coat) guest.coat = (guest.coat + 4) % 8
  const m = {
    from: b.name,
    at: a.min,
    until: a.min + 90,
    guest,
    own: one,
    other: two,
    answers,
    topics: [],
    met: false,
  }
  a.meeting = m
  const invited = outfit(a.people[0], -2)
  if (invited.coat === b.people[0].coat) invited.coat = (invited.coat + 4) % 8
  b.meeting = {
    ...m,
    at: b.min,
    until: b.min + 90,
    from: a.name,
    guest: invited,
    own: two,
    other: one,
    topics: [],
    answers: answers.map((pair) => ({ left: pair.right, right: pair.left })),
  }
  rememberMeeting(
    a,
    b,
    match
      ? '我们在两个地方，都对' + themes[one.topic].name + '着迷。'
      : '他带来的问题是“' + two.question + '”。',
  )
  rememberMeeting(b, a, '我记住了他提到的' + one.project + '。')
  for (const w of [a, b]) {
    const p = w.people[0]
    p.lonely = 0
    p.mood = Math.min(99, p.mood + 9)
    p.place = 'cafe'
    p.activity = '与另一条人生线的自己喝茶'
    p.why = '在共同的故乡赴约'
    w.visitUntil = w.min + 90
    delete w.perm[0]
  }
  return m
}
export function talkAtCafe(w, idx) {
  const m = meetingNow(w)
  if (!m || m.topics.includes(idx) || !m.answers[idx] || w.locked) return false
  m.topics.push(idx)
  m.met = true
  if (m.topics.length === m.answers.length) {
    const friend = w.people[0]
    friend.curious = Math.min(100, friend.curious + 3)
    const t = themes[m.other.topic]
    const msg = '今天在面包店遇见一个也爱提问的人。下一次，想一起聊聊' + t.name + '。'
    post(w, 0, msg, '岛屿来信')
    remember(w, '来自' + m.other.title + '的约定', m.answers[2].right, '关于故乡')
  }
  return true
}
export function sceneMeeting(a) {
  const m = meetingNow(a.w)
  if (!m) return { title: '面包店', body: txt('他已经坐船回去了。') }
  const prompts = ['你们最近过得怎么样？', '在各自的岛上看到了什么？', '再来一次，会想知道什么？']
  return {
    title: '同一张桌上',
    cls: 'reunion width',
    body:
      `<div class="twoFaces">${face(a.w.people[0])}<div>${ic('tea', 26)}<time>${Math.max(1, m.until - a.w.min)} 分钟后散场</time></div>${face(m.guest)}</div>` +
      m.topics
        .map(
          (i) => `<div class="chime"><strong>${e(prompts[i])}</strong>
   <div><b>${e(m.own.title)}</b><p>${e(m.answers[i].left)}</p></div>
   <div><b>${e(m.other.title)}</b><p>${e(m.answers[i].right)}</p></div></div>`,
        )
        .join('') +
      (m.topics.length === 3
        ? note('桌上留下一张写给下次见面的便条。')
        : prompts.map((s, i) => (m.topics.includes(i) ? '' : row('cafeTopic', s, i, '', 'chat'))).join('')),
    foot: strip(b('close', '随他们聊', '', 'plainBtn'), b('catalog', '展览馆', '', 'minor', 'book')),
  }
}
export const crossUI = {
  meetInvite(a, v) {
    const w = a.w,
      bw = a.r.lines[+v],
      error = inviteStatus(w, bw)
    return {
      title: '渡船邀约',
      cls: 'paper',
      body:
        `<div class="twoFaces">${face(w.people[0])}${ic('boat', 28)}${face(bw.people[0])}</div>` +
        kv(w.name + '岛', stamp(w, w.min)) +
        kv(bw.name + '岛', stamp(bw, bw.min)) +
        (error ? note(error) : txt('想约两条人生线的自己到回声港吃点东西吗？这次见面会写进两边的经历。')),
      foot: strip(
        !error
          ? b('meetNow', '约在面包店', v, 'major', 'tea')
          : b('switch', '去另一座岛', v, 'minor', 'boat'),
      ),
    }
  },
  reunion: sceneMeeting,
}
export const crossActions = {
  meetNow(a, x) {
    if (a.readOnly) return
    a.mutate((w) => meet(w, a.r.lines[+x]))
    a.enter('cafe')
    a.note('渡船到了，靠窗坐。')
  },
  cafeTopic(a, x) {
    a.mutate((w) => talkAtCafe(w, +x))
    a.refresh()
    const body = document.getElementById('sheetBody')
    body.scrollTop = body.scrollHeight
  },
}

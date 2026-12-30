import {
  DAY, clamp, coPresent, dayOf, islandOf, midnight, pick, prepend, record, remember, roll,
} from './events.js'
import {
  INTERESTS, OPPORTUNITIES, PLACES, VALUES, eat, inspire, materialAt, newItem, planDay, observeBreak,
  practice, startProject, storeItem, takeBreak, transfer, weatherAt, workOnDisplay, workOnProject,
} from './life.js'
import { INTENTS, contactPause, readLetter } from './letters.js'
import { considerGift } from './gifts.js'
import { readPage } from './bulletin.js'
import { SILL_ACTIONS, sillAction } from './sill.js'
import { tendSill } from './sill-life.js'
import { FAIR_ACTIONS, fairAction, visitFair } from './fair.js'
import { SILL, FAIR, BREAK, currentEdition, since, useEdition } from './editions.js'
import {
  AFTER_ACTIONS, afterAction, askOrSkip, cancelForPause, markWork, noticeBreak, settle,
} from './afterwork.js'
import { stepOuting } from './visits.js'
import { seatAtTable, tryTableTalk, availableToMeet, recallTableTalk, finishTableTalks } from './table-talk.js'
import { CARD_ACTIONS, cardAction, handOut } from './postcards.js'
import { decideCard, noticePrint } from './sketch-life.js'
import { workBeat } from './threads.js'
import { habitScore, learnHabit, valueWeight } from './habits.js'
import { bookingFit, bookingStyle, trouble, visitGallery } from './companions.js'

export { INTENTS, contactPause, INTERESTS, OPPORTUNITIES, PLACES, VALUES, weatherAt }
export { sceneAt, visibleEvents, who } from './events.js'

const axes = ['social', 'abstraction', 'empathy', 'order', 'risk', 'persistence', 'autonomy', 'novelty']
const respond = (message, outcome = 'done') => ({ ok: true, message, outcome })
const reject = message => ({ ok: false, message })
const cleanText = value => typeof value === 'string' ? value.trim().slice(0, 500) : ''
const known = (w, p) => w.me.known.includes(p.id)
const appointment = (w, p) => w.me.appointments.find(a => a.target === p.id)
const noteVisit = (p, island) => {
  if (!p.visited.includes(island)) p.visited.push(island)
}

function newSelf(cp, start, id) {
  return {
    id, name: start.name, island: start.island, location: start.island,
    opportunity: start.opportunity ?? OPPORTUNITIES[id], place: '码头',
    traits: { ...cp.traits }, type: cp.type ?? 'XXXX', interests: [...cp.interests], values: [...cp.values],
    habits: structuredClone(cp.habits ?? {}), lessons: [],
    activity: '', goal: '', energy: 80, mood: 62, sleeping: false, nextAt: 0, lastDecision: 0,
    skills: Object.fromEntries(INTERESTS.map(t => [t, 0])), serial: 0, completed: 0,
    project: null, series: null, displays: 0, shelved: null, inspiration: null, bag: [], shelf: [], seenDisplays: [],
    memory: [], relationships: {}, visited: [start.island], lastNotice: 0, signal: null,
    mail: null, invitation: null, promise: null,
  }
}

export function createWorld(checkpoint, starts, seed = 42, edition = currentEdition) {
  if (!Array.isArray(starts) || starts.length < 2 || starts.length > 8) throw RangeError('请从同一个起点出发，设定 2 至 8 位自己。')
  const cp = JSON.parse(JSON.stringify(checkpoint))
  cp.island = cp.island?.trim() || '起点岛'
  cp.startMinute ??= 480
  if (!Number.isInteger(cp.startMinute) || cp.startMinute < 0 || cp.startMinute >= DAY) throw RangeError('请检查出发时间。')
  cp.traits = Object.fromEntries(axes.map(k => [k, Number.isFinite(cp.traits?.[k]) ? clamp(cp.traits[k]) : 50]))
  cp.interests = [...new Set((cp.interests ?? []).filter(t => INTERESTS.includes(t)))]
  cp.values = [...new Set((cp.values ?? []).filter(t => VALUES.includes(t)))]
  const entries = starts.map(s => ({ ...s, island: s.island?.trim(), name: s.name?.trim() }))
  const islands = [cp.island, ...entries.map(s => s.island)]
  if (entries.some(s => !s.island || !s.name) || new Set(islands).size !== islands.length) throw Error('每一位自己都需要称呼和不同的起始岛。')
  const firstDay = Math.floor(Date.parse(cp.date + 'T00:00:00Z') / 86400000) || 0
  const w = {
    min: 0, firstDay, startMinute: cp.startMinute, checkpoint: cp, seed: seed >>> 0, islands,
    seq: 0, objectSeq: 0, events: [], personal: [], milestones: [], origins: [], notices: [], landmarks: [],
    me: {
      id: -1, name: cp.name || 'Myself', home: cp.island, island: cp.island, place: '码头',
      activity: '靠岸', goal: '', relationships: {}, bag: [], known: [], visited: [cp.island],
      appointments: [], collected: [], lastPost: -DAY,
    },
    people: entries.map((s, id) => newSelf(cp, s, id)),
  }
  useEdition(w, edition)
  if (cp.ink) handOut(w)
  storeItem(w.me, newItem(w, w.me, 'work', '绘画', '印着港口风景的书签'))
  record(w, -1, 'travel', '抵达码头', '把出发日的明信片收进口袋。海图上标着' + entries.length + '座别的岛，暂时还没有谁的地址。')
  for (const p of w.people) {
    p.chronotype = Math.floor(roll(w, p.id, 1) * 81) - 40
    p.routine = planDay(w, p)
    const night = w.min < p.routine.wake || w.min >= p.routine.bed
    // Every crossing follows the same rule. A berth is not a duty roster:
    // nobody has to wait at a pier to be a tutorial encounter.
    if (night) p.place = '住处'
    startProject(w, p, true)
    if (night) sleepUntilMorning(w, p)
    else p.nextAt = 1 + Math.floor(roll(w, p.id, 3) * 5)
  }
  return w
}

function bond(w, p, other) {
  return p.relationships[other] ??= {
    trust: 28 + Math.round(p.traits.empathy * 0.14), since: w.min, meetings: 0,
    last: -DAY, lastInvite: -DAY, lastLetter: -DAY, lastGift: -DAY, lastHello: -DAY,
    source: null, missed: 0, declined: 0,
  }
}

function affect(w, p, other, event, delta) {
  const b = bond(w, p, other)
  b.trust = clamp(b.trust + delta)
  b.last = w.min
  b.source = event.id
  remember(p, event)
  return b
}

function introduction(w, p, viaCard) {
  if (!viaCard && !coPresent(w.me, p)) return reject('要当面打招呼，得先在同一处遇见。')
  if (!viaCard && p.talkingUntil) return reject('对方正在谈话，稍后再来吧。')
  const familiar = known(w, p)
  if (viaCard && familiar) return reject('已经抄下这里的地址了。')
  if (!viaCard && w.min - (p.relationships[-1]?.lastHello ?? -DAY) < 5) return reject('刚刚才打过招呼，留一点时间给彼此吧。')
  if (!familiar) {
    w.me.known.push(p.id)
    w.me.relationships[p.id] = { since: w.min, firstMet: null }
  }
  if (viaCard) {
    const detail = '码头有一张署名卡片。“我是' + p.name + '，住在' + p.island + '。想说的话可以投进这里的信箱。”'
    record(w, -1, 'discovery', '记下通信地址', detail, { target: p.id })
    return respond(detail)
  }
  const b = bond(w, p, -1)
  const firstMeeting = w.me.relationships[p.id].firstMet == null
  w.me.relationships[p.id].firstMet ??= w.min
  const reserved = p.energy < 28 || p.traits.autonomy - p.traits.social > 38 || w.min < b.aloneUntil
  const reply = !reserved && !contactPause(w, p.id) && b.lastReply
  const opening = (firstMeeting ? '头一回见到' : '又碰见了') + p.name + '。'
  const shared = reply?.memory
  const detail = opening + (reserved
    ? '“你好。现在想自己待会儿，有事可以给我写信。”'
    : shared ? '“看到你，我又想起回信里说的「' + shared + '」了。”'
    : reply && firstMeeting ? '“一直在想，给你回信的时候要是能看到你的表情就好了。”'
    : !firstMeeting ? pick(['“又见面了。你也在这儿散步吗？”', '“今天过得怎么样？”', '“你好呀，正巧碰到你。”'], roll(w, p.id, 405))
    : familiar ? '“你好。终于当面见到了。”'
    : '“原来你也是从同一天出发的。我在' + p.island + '安顿下来了。”')
  const e = record(w, -1, 'discovery', '当面打招呼', detail, {
    target: p.id, with: [p.id], cause: reply && (firstMeeting || shared) ? reply.id : null,
  })
  if (shared) e.shot.summary = opening + '聊起两人信里提过的一件往事。'
  if (reply) delete b.lastReply
  // Repeating the greeting does not create another introduction. When a
  // person asks for a little time alone that also applies to an immediate gift.
  const increase = b.lastHello < 0 && !reserved ? 5 : 0
  if (reserved) b.aloneUntil = Math.max(w.min + 15, Math.min(w.min + 90, p.nextAt))
  b.lastHello = w.min
  b.meetings++
  affect(w, p, -1, e, increase)
  return respond(detail, reserved ? 'declined' : 'accepted')
}

// Crossing the edge of a place changes who can see the player, even if they
// never reach another place. One action per exit keeps offline replay exact
// without recording a trace of every footstep.
export function validStep({ x, z }) {
  return [x, z].every(n => Number.isFinite(n) && Math.abs(n) <= 16)
}

function stepAway(w, a) {
  if (!validStep(a) || w.me.away) return reject('已经离开了原来的位置。')
  w.me.away = { x: a.x, z: a.z }
  w.me.activity = '散步'
  return respond('')
}

function travel(w, a) {
  const island = a.island ?? w.me.island
  const place = a.place ?? '码头'
  if (!w.islands.includes(island) || !PLACES.includes(place)) return reject('海图上没有这个地点。')
  if (island !== w.me.home && place === '住处') return reject('住处是私人空间，可以在公共地点相见。')
  const sailing = w.me.island !== island
  if (!sailing && place === w.me.place && !w.me.away) return reject('已经在这里了。')
  delete w.me.away
  const from = w.me.island
  w.me.island = island
  w.me.place = place
  w.me.activity = sailing ? '渡海抵达' : '散步'
  noteVisit(w.me, island)
  const detail = (sailing ? '从' + from + '乘船到' + island + '，来到' : '走到') + place + '。'
  record(w, -1, 'travel', w.me.activity, detail)
  const site = landmark(w, w.me)
  if (site) {
    const who = w.me.known.includes(site.maker) ? w.people[site.maker].name + '留下的' : ''
    record(w, -1, 'discovery', '发现' + site.title, '这里陈列着' + who + '《' + site.name + '》。', {
      item: site.id, cause: site.sourceEvent,
    })
  }
  for (const date of [...w.me.appointments]) {
    if (date.arrived && date.island === island && date.place === place) attend(w, date)
  }
  return respond(detail)
}

function collect(w) {
  const p = w.me
  if (p.away) return reject('先走近要寻找材料的地点。')
  const site = landmark(w, p)
  const theme = site?.theme ?? materialAt(p.place, w.checkpoint.interests.find(t => practice(t).place === p.place))
  if (!theme) return reject('可以到码头、工坊或其他公共地点找材料。')
  const day = dayOf(w)
  const samePlace = r => r.day === day && r.island === p.island && r.place === p.place
  if (p.collected.some(samePlace)) return reject('今天已经在这里取过材料了，明天再来。')
  if (p.bag.length >= 32) return reject('背包满了，可以先把东西用掉或送给朋友。')
  const item = newItem(w, p, 'material', theme, practice(theme).material, site?.id)
  storeItem(p, item)
  p.collected = p.collected.filter(r => r.day === day)
  p.collected.push({ day, island: p.island, place: p.place })
  p.activity = '收集材料'
  const detail = '在' + p.place + '找到了' + item.name + '，可以用来做' + practice(theme).small + '。'
  record(w, -1, 'item', p.activity, detail, { item: item.id })
  return respond(detail)
}

function make(w, a) {
  const p = w.me
  const input = p.bag.find(i => i.kind === 'material' && (a.item == null || String(i.id) === String(a.item)))
  if (!input) return reject('先收集一份可用的材料。')
  const spec = practice(input.theme)
  p.bag.splice(p.bag.indexOf(input), 1)
  const item = newItem(w, p, 'work', input.theme, spec.small, input.id)
  storeItem(p, item)
  p.activity = '制作' + item.name
  const detail = '用' + input.name + '做了一件' + item.name + '，放进背包里。'
  record(w, -1, 'item', '动手制作', detail, { item: item.id })
  return respond(detail)
}

function give(w, p, a) {
  if (!coPresent(w.me, p)) return reject('要当面送出这份心意。')
  if (p.talkingUntil) return reject('对方正在谈话，稍后再来吧。')
  const item = w.me.bag.find(i => String(i.id) === String(a.item))
  if (!item) return reject('背包里没有这件东西。')
  if (w.min - (p.relationships[-1]?.lastGift ?? -DAY) < 60) return reject('刚送过一件了，等一小时再送吧。')
  w.me.relationships[p.id].firstMet ??= w.min
  const { accepted, line, interest } = considerGift(w, p, item)
  const detail = (accepted ? '把' + item.name + '送给了' + p.name + '。'
    : p.name + '把' + item.name + '轻轻推回来。') + '“' + line + '”'
  const e = record(w, -1, 'item', accepted ? '当面赠送' : '礼物被婉拒', detail, { target: p.id, with: [p.id], item: item.id })
  const b = affect(w, p, -1, e, 0)
  b.lastGift = w.min
  if (accepted) {
    transfer(w.me, p, item)
    item.giftFrom = -1
    item.giftEvent = e.id
    b.lastAcceptedGift = w.min
    b.receivedGift = item.id
    p.inspiration = { theme: item.theme, source: e.id, at: w.min, strength: interest ? 40 : 22 }
    p.mood = clamp(p.mood + (interest ? 8 : 3))
  }
  return respond(detail, accepted ? 'accepted' : 'declined')
}

function post(w, a) {
  const text = cleanText(a.text)
  if (!text) return reject('写一点想公开的话。')
  if (w.me.away || w.me.place !== '电台') return reject('去电台才能向群岛广播。')
  if (w.min - w.me.lastPost < 30) return reject('广播还在轮播，半小时以后再来。')
  w.me.lastPost = w.min
  w.me.activity = '在电台留言'
  const beacon = a.beacon === true
  const e = record(w, -1, 'public', beacon ? '广播并附上电台路线' : '向群岛广播', text, { public: true })
  prepend(w.notices, { id: e.id, at: w.min, island: w.me.island, author: -1, theme: null, title: text, beacon }, 32)
  return respond('话留在电台了。有人听到时，也许会记住。')
}

// The contact address is the home pier. Correspondence never gives away a
// sender's current whereabouts, thoughts, live project state or private log.
function send(w, p, kind, detail, cause, incoming = true) {
  const actor = incoming ? p.id : -1
  const target = incoming ? -1 : p.id
  const verb = kind === 'message' ? '寄出一封信' : '商量见面'
  return record(w, actor, kind, verb, detail, {
    target, with: [target], cause, remote: true, island: incoming ? p.island : w.me.home, place: '码头',
  })
}

function reply(w, p) {
  const { text, source, topic, pause, silent, posted } = p.mail
  p.mail = p.postbag?.shift() ?? null
  if (!p.postbag?.length) delete p.postbag
  const b = bond(w, p, -1)
  // Only an opened letter can affect the recipient. A null deadline means
  // an explicit request for silence until the sender chooses to reopen.
  b.quietUntil = pause ? pause.until : 0
  b.last = w.min
  b.source = source
  if (topic === 'apology' && b.missed && !appointment(w, p) && b.apology?.missed !== b.missed) {
    b.apology = { at: w.min, source, missed: b.missed }
  }
  // Keep the correspondence in the shared event history, without letting
  // frequent notes evict the rest of this person's short-term memories.
  if (w.min - (b.lastMailMemory ?? -DAY) >= DAY) {
    remember(p, { id: source, at: posted ?? b.lastLetter, kind: 'message' }, '收到' + w.me.name + '的来信。')
    b.lastMailMemory = w.min
  }
  // Earlier letters can still be read, but a second envelope may carry a
  // request for silence. Do not answer over it, even on the same morning.
  if (silent || p.mail || w.min < (b.replyAfter ?? 0)) return null

  const t = p.traits
  const reserved = t.autonomy > 74 && b.trust < 45
  let message, memory
  if (topic === 'space') {
    message = '好，这七天我不主动写信，也不约你。'
  } else if (topic === 'resume') {
    message = '收到。等有话想说的时候，我再写给你。'
  } else if (topic === 'apology' && b.missed) {
    message = '我读到你的道歉了。那天我确实等了很久，还想给自己一点时间。'
  } else if (topic === 'pressure') {
    message = t.autonomy >= 50 ? '我想按自己的步子走。这件事请让我自己决定。' : '我会想想你的话，可我现在不能答应你。'
  } else if (reserved) {
    message = '信收到了。今天想自己待会儿，等我有话想说的时候再写。'
  } else if (topic === 'memory' && w.checkpoint.memories?.length) {
    const memories = w.checkpoint.memories
    const m = memories.find(m => text.includes(m.title)) ?? pick(memories, roll(w, p.id, 420))
    memory = m.title
    message = '读到你的信，我先想起的是「' + m.title + '」。'
  } else if (topic === 'listen') {
    message = habitScore(p, 'setback') > 54 ? '我把你的信读了两遍。你愿意再讲讲的话，我在听。'
      : '我在想，最让你为难的是哪一步？你想一起理一理，或者只要我听着，都可以。'
  } else if (topic === 'thanks') {
    message = '谢谢你特地跟我说这句话。我把信夹在本子里了。'
  } else {
    message = pick([
      '信收到了。有几句话，我想再读一读。',
      '你的信我读过了。还没想好怎么回，先给你捎个平安。',
      '读到你的字，想到我们刚出发的时候。你在那边还习惯吗？',
    ], roll(w, p.id, 421))
  }
  b.replyAfter = reserved ? midnight(w) + DAY : w.min + 180
  b.source = send(w, p, 'message', message, source).id
  b.lastReply = memory ? { id: b.source, memory } : { id: b.source }
  return message
}

function write(w, p, a) {
  const text = cleanText(a.text)
  if (!text) return reject('信纸还是空的。')
  if ('intent' in a && (typeof a.intent !== 'string' || !Object.hasOwn(INTENTS, a.intent))) return reject('请检查这封信的用意。')
  if (!since(w, BREAK) && p.mail) return reject('上一封信还在等对方拆开。')
  if (w.min - (p.relationships[-1]?.lastLetter ?? -DAY) < 5) return reject('刚刚才寄过信，过几分钟再写吧。')
  const letter = readLetter(text, a.intent, contactPause(w, p.id), w.min)
  // A free-form note never quotes a private last-read pointer.
  const cause = since(w, BREAK) ? null : p.relationships[-1]?.source
  const event = send(w, p, 'message', text, cause, false)
  if (a.intent) event.intent = a.intent
  w.me.relationships[p.id].pause = letter.pause && { ...letter.pause }
  if (p.mail) p.mail.posted ??= p.relationships[-1].lastLetter
  bond(w, p, -1).lastLetter = w.min
  const delivery = coPresent(w.me, p) ? 0 : 4 + Math.floor(roll(w, p.id, 422) * 12)
  const delay = Math.max(delivery, (p.talkingUntil ?? w.min) - w.min)
  const envelope = { text, source: event.id, due: p.sleeping ? p.nextAt : w.min + delay, ...letter }
  if (since(w, BREAK)) envelope.posted = w.min
  if (p.mail) {
    // The sender can see their own last posting time, never whether anyone
    // has opened a previous envelope. A burst is limited to one per 5 min.
    ;(p.postbag ??= []).push(envelope)
    return respond('已寄给' + p.name + '。', 'sent')
  }
  p.mail = envelope
  if (!delay && !p.sleeping) {
    const answer = reply(w, p)
    if (answer) return respond(p.name + '回信说：“' + answer + '”', 'sent')
  }
  return respond('已寄给' + p.name + '。', 'sent')
}

function when(w, at) {
  const n = at + w.startMinute
  const d = dayOf(w, at) - dayOf(w)
  const day = d === 0 ? '今天' : d === 1 ? '明天' : d + '天后'
  return day + String(Math.floor(n / 60) % 24).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0')
}

function alternative(w, p) {
  const at = midnight(w) + 975 + Math.floor(roll(w, p.id, 430) * 80)
  const planAhead = habitScore(p, 'booking') > 50 && roll(w, p.id, 433) < (habitScore(p, 'booking') - 50) / 60
  const free = at > w.min + 90 && !planAhead ? at : at + DAY
  return p.promise && Math.abs(p.promise.at - free) < 90 ? free + 90 : free
}

function propose(w, p, cause, counter = false) {
  const at = alternative(w, p)
  const place = counter ? '海边' : p.project.place
  const prefix = counter ? '这个时间不太合适。换到' : '想听听你对《' + p.project.title + '》的想法。'
  const detail = prefix + when(w, at) + '，在' + p.island + '的' + place + '见，可以吗？'
  const e = send(w, p, 'meeting', detail, cause)
  w.me.appointments.push({ target: p.id, island: p.island, place, at, style: bookingStyle(w,at), status: 'pending', source: e.id })
  affect(w, p, -1, e, 0).lastInvite = w.min
  return respond(p.name + '：“' + detail + '”', 'countered')
}

function invite(w, p, a) {
  const island = a.island ?? w.me.island
  const place = a.place ?? (w.me.place === '住处' ? '码头' : w.me.place)
  const at = a.at ?? w.min + 15
  if (!w.islands.includes(island) || !PLACES.includes(place) || place === '住处') return reject('约在双方都能去的公共地点吧。')
  if (!Number.isSafeInteger(at) || at <= w.min || at > w.min + 7 * DAY) return reject('请选择接下来七天里的时间。')
  if (appointment(w, p) || p.invitation) return reject('已经有一份见面约定或邀约了。')
  if (w.min - (p.relationships[-1]?.lastInvite ?? -DAY) < 90) return reject('刚商量过见面的事，给彼此留点时间。')
  const b = bond(w, p, -1)
  b.lastInvite = w.min
  const where = when(w, at) + '，在' + island + '的' + place
  const e = send(w, p, 'meeting', where + '见一面，好吗？', b.source, false)
  const request = { island, place, at, source: e.id }
  if (p.sleeping || p.talkingUntil) {
    p.invitation = request
    return respond('邀约已投进信箱，等对方看过以后再答复。', 'sent')
  }
  return answerInvite(w, p, request)
}

function answerInvite(w, p, { island, place, at, source }) {
  const b = bond(w, p, -1)
  const where = when(w, at) + '，在' + island + '的' + place
  const t = p.traits
  const score = b.trust * 0.55 + t.social * 0.3 + t.empathy * 0.2 - t.autonomy * 0.2 +
    valueWeight(p, '亲密') * 10 + (coPresent(w.me, p) ? 12 : 0) - b.missed * 10 + bookingFit(p,bookingStyle(w,at))
  const uncertainty = roll(w, p.id, 431) * 60
  const hour = (at + w.startMinute) % DAY
  const inconvenient = at <= w.min || hour < 420 || hour >= 1320 || p.energy < 22 ||
    (p.talkingUntil && at <= p.talkingUntil) ||
    (p.promise && Math.abs(p.promise.at - at) < 90) ||
    (p.routine.outing && Math.abs(p.routine.outing.at - at) < 60)
  if (b.missed > 1 || uncertainty > score + 9) {
    const message = b.missed > 1 ? '前两回等了很久，暂时不想再约了。'
      : t.autonomy > 60 ? '这次就不了，我想保留一段自己的时间。' : '最近有些事想先忙完，这回就不去了。'
    const response = send(w, p, 'meeting', message, source)
    affect(w, p, -1, response, 0)
    return respond(p.name + '：“' + message + '”', 'declined')
  }
  if (inconvenient || uncertainty > score - 9) return propose(w, p, source, true)
  const message = '好，' + where + '见。我会留出半小时。'
  const response = send(w, p, 'meeting', message, source)
  w.me.appointments.push({ target: p.id, island, place, at, style: bookingStyle(w,at), status: 'agreed', source: response.id })
  affect(w, p, -1, response, 1)
  return respond(p.name + '：“' + message + '”', 'accepted')
}

function closeAppointment(w, date) {
  w.me.appointments.splice(w.me.appointments.indexOf(date), 1)
}

function respondToOffer(w, p, yes) {
  const date = appointment(w, p)
  if (!date || date.status !== 'pending') return reject('没有待回复的邀约。')
  const detail = yes ? '好，' + when(w, date.at) + '在' + date.island + '的' + date.place + '见。' : '谢谢你想着我，这次先不了。'
  const e = send(w, p, 'meeting', detail, date.source, false)
  const b = affect(w, p, -1, e, yes ? 1 : 0)
  if (yes) {
    date.status = 'agreed'
    date.source = e.id
  } else {
    b.declined++
    closeAppointment(w, date)
  }
  return respond(yes ? '已约好。到时候记得自己赴约。' : '已婉拒这次邀请。')
}

function attend(w, date) {
  const p = w.people[date.target]
  const detail = p.name + '走过来打招呼。' + (p.project.obstacle
    ? '聊起《' + p.project.title + '》中途出了什么岔子，约好下次再说进展。'
    : '在' + date.place + '坐了一会儿，谈起各自离开起点后的日子。')
  p.activity = '和' + w.me.name + '见面'
  const e = record(w, p.id, 'meeting', '如约相见', detail, {
    with: [-1], target: -1, cause: date.source, activity: p.activity, milestone: true,
  })
  const b = affect(w, p, -1, e, 11)
  learnHabit(p, 'booking', e, date.style, 'helped')
  w.me.relationships[p.id].firstMet ??= w.min
  b.meetings++
  b.missed = Math.max(0, b.missed - 1)
  p.mood = clamp(p.mood + 8)
  p.nextAt = w.min + 25
  closeAppointment(w, date)
  const gift = p.bag.find(i => i.kind === 'work' && i.maker === p.id)
  if (gift && b.receivedGift && w.me.bag.length < 32 &&
      roll(w, p.id, 432) < 0.18 + p.traits.empathy * 0.004 + b.trust * 0.003) {
    transfer(p, w.me, gift)
    b.receivedGift = null
    const thanks = record(w, p.id, 'item', '留下一份回礼',
      p.name + '递来《' + gift.name + '》。“上回收了你的礼物，这次带来一件我做的。”', {
        with: [-1], target: -1, cause: e.id, item: gift.id,
      })
    affect(w, p, -1, thanks, 3)
  }
}

function dueAppointment(w, date) {
  const p = w.people[date.target]
  if (date.status === 'pending') {
    send(w, p, 'meeting', '没等到回复，今天我先按自己的安排走了。', date.source)
    closeAppointment(w, date)
  } else if (date.arrived) {
    const e = send(w, p, 'meeting', '等了半小时，没能见到你。我先走了。', date.source)
    const b = affect(w, p, -1, e, -9)
    b.missed++
    p.mood = clamp(p.mood - 7)
    closeAppointment(w, date)
  } else {
    // Keep a promise even when a separate routine decision fell on this minute.
    p.sleeping = false
    const trip = p.routine.outing
    if (trip && !trip.appointment && trip.at <= w.min + 55) p.routine.outing = null
    p.location = date.island
    noteVisit(p, date.island)
    p.place = date.place
    p.activity = '等' + w.me.name + '来见面'
    date.arrived = true
    date.until = w.min + 30
    p.nextAt = date.until
    if (coPresent(p, w.me)) attend(w, date)
    else date.source = send(w, p, 'meeting', '我到' + date.island + '的' + date.place + '了，等你半小时。', date.source).id
  }
}

export function act(w, a) {
  if (!a || typeof a !== 'object') return reject('没有这项行动。')
  if (!since(w, BREAK)) return perform(w, a)
  if (AFTER_ACTIONS.includes(a.type)) return afterAction(w, a, send)
  const result = perform(w, a)
  if (result.ok) {
    if (a.type === 'write') cancelForPause(w, a.target)
    if (['make', 'drawCard', 'placePot', 'fairPage'].includes(a.type)) markWork(w, a)
  }
  return result
}

function perform(w, a) {
  if (CARD_ACTIONS.includes(a.type)) return cardAction(w, a)
  if (since(w, SILL) && SILL_ACTIONS.includes(a.type)) return sillAction(w, a)
  if (since(w, FAIR) && FAIR_ACTIONS.includes(a.type)) return fairAction(w, a)
  if ('beacon' in a && (a.type !== 'post' || typeof a.beacon !== 'boolean')) return reject('只有广播时才能附上电台路线。')
  if ('intent' in a && a.type !== 'write') return reject('只有写信时才能选择用意。')
  if ('actor' in a || 'target' in a && ['stepAway', 'travel', 'collect', 'make', 'post', 'seek'].includes(a.type)) return reject('只能替自己行动。')
  switch (a.type) {
    case 'readPage': return Object.keys(a).length === 2 ? readPage(w, a.item) : reject('请选一页阅读。')
    case 'stepAway': return stepAway(w, a)
    case 'travel': return travel(w, a)
    case 'collect': return collect(w)
    case 'make': return make(w, a)
    case 'post': return post(w, a)
    case 'seek': {
      if (w.me.away || w.me.place !== '码头') return reject('通信卡夹在码头的留言册里。')
      const host = w.people.find(p => p.island === w.me.island)
      return host ? introduction(w, host, true) : reject('这是自己的起点。试着去另一座岛的码头看看。')
    }
  }
  const p = Number.isInteger(a.target) && w.people[a.target]
  if (!p) return reject('没有这个联系人。')
  if (a.type === 'greet') return introduction(w, p, false)
  if (!known(w, p)) return reject('先见面认识，或到对方岛上的码头读署名卡片。')
  switch (a.type) {
    case 'give': return give(w, p, a)
    case 'write': return write(w, p, a)
    case 'invite': return invite(w, p, a)
    case 'accept': return respondToOffer(w, p, true)
    case 'decline': return respondToOffer(w, p, false)
    default: return reject('只能替自己行动。')
  }
}

// Autonomous life. Two people need a shared physical location to hear each
// other. A director's knowledge is never a source of a resident's choices.
function suggestVisit(w, host, guest, previous) {
  const b = host.relationships[guest.id]
  if (host.promise || guest.promise || w.min - b.lastInvite < 3 * DAY ||
      roll(w, host.id, 505) > 0.18 + host.traits.social * 0.004 + b.trust * 0.003) return
  const day = dayOf(w) + 1
  const at = midnight(w, day) + 930
  const title = host.project.title
  const place = host.project.place
  const busy = [guest, host].some(p => Math.abs((appointment(w, p)?.at ?? -DAY) - at) < 90)
  const wants = guest.traits.social + guest.traits.empathy + b.trust - guest.traits.autonomy + bookingFit(guest,1)
  const yes = !busy && roll(w, guest.id, 506) * 150 < wants
  const detail = host.name + '约' + guest.name + '明天下午到' + host.island + '的' + place + '看看《' + title + '》。' +
    (yes ? '两人把时间记在了各自的日历上。' : guest.name + '想留点空闲，婉拒了这次邀请。')
  const event = record(w, host.id, 'social', yes ? '约好回访' : '没约成', detail, {
    with: [guest.id], target: guest.id, cause: previous.id,
  })
  affect(w, host, guest.id, event, 0).lastInvite = w.min
  affect(w, guest, host.id, event, 0).lastInvite = w.min
  if (!yes) {
    if (!busy) learnHabit(host, 'booking', event, 1, 'declined')
    return
  }
  const visit = {
    at, day, place, title, island: host.island, host: host.id, guest: guest.id,
    theme: host.project.theme, source: event.id,
  }
  host.promise = { ...visit }
  guest.promise = { ...visit }
}

function keepPromise(w, p) {
  const v = p.promise
  const host = w.people[v.host]
  const guest = w.people[v.guest]
  p.promise = null
  p.location = v.island
  p.place = v.place
  noteVisit(p, v.island)
  p.energy = clamp(p.energy - (p === host ? 3 : 8))
  p.activity = p === host ? '等一位朋友来看作品' : '来拜访一位朋友'
  record(w, p.id, p === host ? 'activity' : 'travel', p.activity,
    (p === host ? '提前到了' : '如约来到') + v.place + '，还记着昨天说好的《' + v.title + '》。', { cause: v.source })
  // The second arrival creates one shared scene. The first arrival alone
  // cannot result in a meeting, even if both chose the same destination.
  if (host.promise || guest.promise || !coPresent(host, guest)) return
  const e = record(w, host.id, 'social', '朋友如约来访',
    host.name + '和' + guest.name + '聊起《' + v.title + '》。两人把各自想试的办法画在了同一张纸上。', {
      with: [guest.id], target: guest.id, cause: v.source, milestone: true,
    })
  recallTableTalk(w, host, guest, e)
  affect(w, host, guest.id, e, 8).meetings++
  affect(w, guest, host.id, e, 7).meetings++
  learnHabit(host, 'booking', e, 1, 'helped')
  learnHabit(guest, 'booking', e, 1, 'helped')
  guest.inspiration = { theme: v.theme, source: e.id, at: w.min, strength: 36 }
}

function encounter(w, p) {
  if (p.place === '住处' || p.sleeping) return
  const others = w.people.filter(q => q !== p && availableToMeet(w,p,q) && !q.sleeping && q.promise?.at !== w.min && coPresent(p, q) &&
    w.min - (p.relationships[q.id]?.last ?? -DAY) > 180)
  if (!others.length) return
  const q = pick(others, roll(w, p.id, 500))
  if (roll(w, p.id, 501) > 0.27 + (p.traits.social + q.traits.social) * 0.004) return
  const first = !p.relationships[q.id]
  const b = bond(w, p, q.id)
  const struggling = p.project.obstacle ? p : q.project.obstacle ? q : null
  const friend = struggling === p ? q : p
  const offer = struggling && trouble(w, p, struggling, friend)
  const helps = offer?.accepted
  const item = p.bag.find(i => i.kind === 'work' && i.maker === p.id)
  const share = !offer && !first && item && b.trust > 36 &&
    roll(w, p.id, 503) < 0.1 + p.traits.empathy * 0.0035
  const verb = helps ? '一起想办法' : offer ? '想自己试试' : share ? '交换心意' : first ? '碰见另一个自己' : '遇到老朋友'
  let detail
  if (offer) {
    detail = offer.detail
  } else if (share) {
    transfer(p, q, item)
    detail = p.name + '把《' + item.name + '》送给了' + q.name + '。两人谈了很久，才想好放在哪里。'
  } else {
    detail = p.name + '和' + q.name + '在' + p.place + (first ? '认出了彼此。' : '又碰面了。') + pick([
      '两人把各自岛上的天气对了一遍。', '互相说起刚来岛上的第一件事。', '交换了回程的路线。',
      '聊起' + p.project.theme + '，一个说起来没完，另一个听得入了神。',
    ], roll(w, p.id, 504))
  }
  const e = record(w, p.id, 'social', verb, detail, {
    with: [q.id], target: q.id, cause: helps ? struggling.project.source : b.source,
    thread: helps ? workBeat(struggling, 'help') : null,
    item: share ? item.id : null, milestone: first || !!helps || !!share,
  })
  if (!offer && !share) {
    recallTableTalk(w, p, q, e)
    observeBreak(p, e)
    observeBreak(q, e)
  }
  affect(w, p, q.id, e, helps ? 9 : 5).meetings++
  affect(w, q, p.id, e, share ? 9 : 6).meetings++
  if (offer) {
    learnHabit(friend, 'setback', e, offer.mode, helps ? 'helped' : 'neutral')
    if (!helps) return
    learnHabit(struggling, 'poster', e, offer.style, 'helped')
  }
  if (helps) {
    struggling.project.helper = friend.name
    struggling.project.source = e.id
    struggling.mood = clamp(struggling.mood + 7)
    suggestVisit(w, struggling, friend, e)
  } else {
    q.inspiration = { theme: share ? item.theme : p.project.theme, source: e.id, at: w.min, strength: share ? 41 : 18 }
    if (!first) suggestVisit(w, p, q, e)
  }
}

function landmark(w, p) {
  return w.landmarks.find(x => x.island === islandOf(p) && x.place === p.place)
}

function checkBulletin(w, p) {
  const site = landmark(w, p)
  if (site && site.maker !== p.id && !p.seenDisplays.includes(site.id)) {
    return visitGallery(w, p, site, inspire)
  }
  const notice = w.notices.find(n => n.id > p.lastNotice && n.author !== p.id &&
    w.min - n.at < DAY * 4 && (n.island === p.location || n.author === -1 && p.place === '电台'))
  if (!notice) return
  p.lastNotice = notice.id
  if (notice.author === -1) {
    const route = notice.beacon ? '播音结束时还附上了去' + notice.island + '电台的路线。' : ''
    const e = record(w, p.id, 'public', '听到一段广播', '电台里有人说：“' + notice.title + '”' + route, { cause: notice.id })
    if (notice.beacon && notice.island !== p.island) p.signal = { at: w.min, island: notice.island, id: e.id }
    remember(p, e)
    p.mood = clamp(p.mood + 3)
  } else {
    const e = record(w, p.id, 'public', '读到制作笔记', '在公开留言册里读到了《' + notice.title + '》的做法。', { cause: notice.id })
    inspire(p, notice.theme, e, 26)
  }
}

const breakIO = { send, affect, bond }

function reachOut(w, p) {
  const b = p.relationships[-1]
  if (!b || !known(w, p) || p.mail || p.invitation || appointment(w, p) || w.min - b.last < 180 ||
      b.quietUntil === null || w.min < (b.quietUntil ?? 0) || w.min < (b.replyAfter ?? 0) || p.routine.contacted) return
  const t = p.traits
  const want = 0.008 + t.social * 0.0015 + valueWeight(p, '亲密') * 0.05 +
    b.trust * 0.001 - t.autonomy * 0.0006 - b.declined * 0.025
  if (roll(w, p.id, 510) > want) return
  p.routine.contacted = true
  // An apology can reopen the possibility of a visit. Only actually showing
  // up repairs a missed meeting. Repeating the apology doesn't reroll a choice.
  const apology = b.apology?.missed === b.missed ? b.apology : null
  const willing = apology ? w.min - apology.at >= DAY : b.missed < 2
  if (willing && w.min - b.lastInvite > 2 * DAY && roll(w, p.id, 511) < 0.25 + t.social * 0.003) {
    propose(w, p, apology?.source ?? null)
    delete b.apology
    return
  }
  const help = b.usedGift
  const note = !help && w.notices.find(n => n.author === p.id && n.id > (b.lastSharedNote ?? 0))
  if (!help && !note && since(w, BREAK) && askOrSkip(w, p, b, breakIO)) return
  const detail = help ? '你带来的' + help.name + '，我用在《' + help.title + '》上了。想让你也知道。'
    : note ? '我把《' + note.title + '》的做法写在公开留言册里了。写完才发现，原来已经走了这么远。'
    : pick([
      '我有点好奇，你最近有没有换一种过日子的办法？',
      '想给你寄一张只写两行的明信片。第一行是问好，第二行留给你。',
      '总觉得我们会做一样的选择。今天忽然有点好奇，你那边过得怎样？',
    ], roll(w, p.id, 512))
  if (note) b.lastSharedNote = note.id
  const e = send(w, p, 'message', detail, help?.id ?? note?.id ?? null)
  if (help) delete b.usedGift
  affect(w, p, -1, e, 0)
}

function goHome(w, p) {
  const from = p.location
  p.location = p.island
  p.place = '码头'
  p.activity = '回到熟悉的码头'
  p.energy = clamp(p.energy - 4)
  record(w, p.id, 'travel', '返航', '离开' + from + '，回到了' + p.island + '。')
}

function sleepUntilMorning(w, p) {
  if (p.location !== p.island) goHome(w, p)
  if (w.min >= p.routine.wake) p.routine = planDay(w, p, dayOf(w) + 1)
  p.sleeping = true
  p.place = '住处'
  p.activity = '睡觉'
  p.nextAt = p.routine.wake
  if (p.mail) p.mail.due = Math.max(p.mail.due, p.nextAt)
  record(w, p.id, 'rest', '熄了灯', pick([
    '关好窗户，给明天留了一杯水。', '把手边的本子合上，听着潮声睡着了。',
    '睡前又理了一遍明天要用的东西。', '没看完的书还摊在枕边，人先睡着了。',
  ], roll(w, p.id, 520)), { activity: p.activity })
}

function decide(w, p) {
  const beforeDecision = w.seq
  if (p.routine.day !== dayOf(w)) p.routine = planDay(w, p)
  const day = p.routine
  const inTransit = day.outing && day.outing.at <= w.min
  const meetingFriend = inTransit && day.outing.appointment && p.promise?.at === w.min
  if (!p.sleeping) {
    p.energy = clamp(p.energy - Math.round((w.min - p.lastDecision) / 14))
    p.mood = Math.round(0.9 * p.mood + 5.5)
  }
  p.lastDecision = w.min
  if (w.min < day.wake || w.min >= day.bed) {
    sleepUntilMorning(w, p)
    return
  }
  let duration = 40 + Math.floor(roll(w, p.id, 521) * 34)
  if (p.sleeping) {
    p.sleeping = false
    p.energy = 94
    p.mood = Math.round(0.75 * p.mood + 0.25 * 60)
    p.activity = '起床'
    const memory = w.checkpoint.memories?.[day.anniversary]
    if (memory) {
      p.activity = '翻到日历上圈出的一天'
      const e = record(w, p.id, 'activity', '记起一个日子', '今天的日历上画了一个圈。把以前的事写了几行，折好收进抽屉。', {
        activity: p.activity, reason: '想起「' + memory.title + '」。' + (memory.meaning ?? ''),
      })
      remember(p, e)
    } else {
      record(w, p.id, 'activity', '拉开窗帘', '窗外' + weatherAt(w, p.location) + '。' +
        (p.project.obstacle ? '醒来又想起了昨天没解决的麻烦。' : '坐在床沿，把今天的打算过了一遍。'))
    }
    duration = 18
  } else if (inTransit) {
    const trip = day.outing
    const before = w.seq
    duration = stepOuting(w, p, { weatherAt, keepPromise, onPier:noticePrint })
    const entry = w.events[0]
    if (since(w, FAIR) && entry?.id > before && entry.verb === '参加开放日') visitFair(w, p, entry)
    seatAtTable(w, p, trip, duration)
  } else if (p.location !== p.island) {
    goHome(w, p)
    duration = 25
  } else if (day.meals.length && w.min >= day.meals[0]) {
    eat(w, p)
    duration = 28 + Math.floor(roll(w, p.id, 522) * 20)
  } else {
    const t = p.traits
    const desire = (day.weekend ? 0.16 : 0.25) + t.persistence * 0.0022 + t.order * 0.001 + p.mood * 0.001 +
      valueWeight(p, '成就') * 0.09 + valueWeight(p, '创造') * 0.07 - day.work * 0.052
    const sketch = decideCard(w,p)
    if (sketch) duration = sketch
    else if (p.energy >= 29 && p.series && w.min >= p.series.nextAt &&
      roll(w, p.id, 524) < 0.25 + t.order * 0.003 + t.persistence * 0.002) {
      workOnDisplay(w, p)
      duration += 22
    } else if (p.energy >= 29 && (roll(w, p.id, 523) < desire || !day.work && w.min > midnight(w) + 800)) {
      workOnProject(w, p)
      duration += 28
    } else takeBreak(w, p)
  }
  if (since(w, BREAK)) noticeBreak(w, p, beforeDecision)
  if (since(w, SILL)) tendSill(w, p)
  if (p.place !== '住处') {
    if (!meetingFriend && !tryTableTalk(w, p)) encounter(w, p)
    if (!p.talkingUntil) checkBulletin(w, p)
  }
  if (since(w, BREAK)) settle(w, p, breakIO)
  if (!p.talkingUntil) reachOut(w, p)
  const deadline = Math.min(day.bed, day.outing?.at ?? Infinity, day.meals[0] > w.min ? day.meals[0] : Infinity)
  p.nextAt = inTransit ? Math.min(deadline, w.min + duration)
    : deadline <= w.min + duration + 14 ? deadline : w.min + duration
}

// Only fixed appointments, letters and individual decisions wake the world.
// A run split at any integer minute has exactly the same next deadlines. Even
// an arbitrarily long catch-up processes every one, without a hidden day cap.
export function advance(w, minutes) {
  if (!Number.isSafeInteger(minutes) || minutes < 0 || !Number.isSafeInteger(w.min + minutes)) {
    throw RangeError('只能向前推进非负整数分钟。')
  }
  const end = w.min + minutes
  while (w.min < end) {
    let next = Infinity
    for (const p of w.people) next = Math.min(next, p.nextAt, p.mail?.due ?? Infinity)
    for (const date of w.me.appointments) next = Math.min(next, date.until ?? date.at)
    for (const c of w.tableTalks ?? []) next = Math.min(next, c.at)
    if (next > end) break
    if (next <= w.min) throw Error('岛上的日程出现了无效时间。')
    w.min = next
    for (const date of [...w.me.appointments]) if ((date.until ?? date.at) === next) dueAppointment(w, date)
    finishTableTalks(w, affect, suggestVisit)
    for (const p of w.people) {
      if (p.nextAt === next) decide(w, p)
      // Letters can arrive out of order. Read in posting order at the
      // first free moment, without creating a decision or waking the reader.
      while (p.mail && p.mail.due <= next) {
        if (p.sleeping || p.talkingUntil) {
          p.mail.due = p.sleeping ? p.nextAt : p.talkingUntil
          break
        }
        reply(w, p)
      }
      if (!p.sleeping && !p.talkingUntil && p.invitation) {
        answerInvite(w, p, p.invitation)
        p.invitation = null
      }
    }
  }
  w.min = end
  return w
}

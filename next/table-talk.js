import { DAY, coPresent, dayOf, pick, record, roll } from './events.js'
import { habitScore, seatQuestion, publicCompany } from './habits.js'
import { openDay } from './visits.js'
import { occupiedUntil, waitingOnMe } from './schedule.js'
import { MEETING, SEATS, since } from './editions.js'

const minutes = 10
const talking = '在长桌聊十分钟'

// The first line is a question. Each possible answer has two ways of picking
// up that particular conversation later, one for each speaker.
const topics = {
  reading: [
    {
      question: '如果你来写结尾，船该回头吗？',
      answers: [
        ['船要是回去，等它的人可能已经出发了。', '你说等船的人也出发了。那两个人会在海上碰面吗？', '那艘船的结尾，我还想让两个人在海上碰面。'],
        ['让它往灯塔那边再开一晚吧。', '你说让船驶向灯塔，我想给它留盏灯。', '那天说起灯塔，我一直在想是谁在守灯。'],
      ],
    },
    {
      question: '要是故事里那封信一直没拆，你想知道写了什么吗？',
      answers: [
        ['想，哪怕只让我看看落款呢。', '你说想看落款。万一签名是收信人自己呢？', '上回说的那封信，我连落款的字迹都想好了。'],
        ['我更想知道，为什么一直不拆。', '你问为什么不拆，我猜是舍不得读完。', '那封信，也许等到想念谁的时候才舍得拆。'],
      ],
    },
    {
      question: '要是书里只能留一幅插图，你会画开头还是结尾？',
      answers: [
        ['开头。头一页就让人想走进去。', '你说想走进第一幅画。画面上得有扇门吧？', '说到开头的插图，我想在画里留一扇门。'],
        ['结尾，留点东西让人合上书还能想起来。', '你说把画留到最后，我想起书合上那一声响。', '上次聊起最后一幅插图，我又觉得留白也挺好。'],
      ],
    },
  ],
  unwind: [
    {
      question: '要是今天能早一点收工，你想去哪儿？',
      answers: [
        ['我想去看最后一班船离岸。', '上次你说想看末班船，是想看谁出发吗？', '我还惦记着上回说的末班船。'],
        ['找一块晒过太阳的石头，坐到它慢慢凉下来。', '你说那块会慢慢变凉的石头，我一想就觉得很舒服。', '你上回问我收工去哪儿，我还是想找块暖石头坐坐。'],
      ],
    },
    {
      question: '忙了一天，你最想把哪件小事留到明天？',
      answers: [
        ['给东西起名字。睡一觉也许就有想法了。', '上次你说起名字得睡一觉，我觉得好主意真的急不来。', '上回我说起名得睡一觉，有时候一晚还不够。'],
        ['收桌子。第二天才知道哪些纸还能用。', '你说先别收桌上的纸，我倒想听听你怎么挑。', '我又想到上次说的桌子，也许该先腾个放杯子的地方。'],
      ],
    },
    {
      question: '忙完想听点什么，才知道这一天快过完了？',
      answers: [
        ['风停以后，绳结轻轻敲船舷。', '你说的绳结敲船舷，听着像不像敲门？', '我说的那个绳结，敲起来也许有点像钟。'],
        ['有人隔着窗子喊吃饭。', '你提到那声吃饭，我连屋里飘出来的香味都能想到。', '那天说起隔窗喊吃饭，我又想起碗筷碰在一起的声音。'],
      ],
    },
  ],
}

// Called after an actual outing stop. A question can travel in its owner's
// pocket, but can never change their destination or cause anyone else to sail.
export function seatAtTable(w, p, trip, duration) {
  if (!trip || trip.appointment || trip.cause || trip.returning || trip.at !== w.min ||
      p.id < 0 || p.sleeping || p.away || p.routine.table || duration < minutes) return
  const fair = openDay(w)
  if (w.min < fair.start || w.min >= fair.end || p.location !== fair.island || p.place !== fair.place ||
      p.activity !== fair.activity || trip.island !== fair.island || trip.place !== fair.place) return
  const until = Math.min(w.min + duration, fair.end, trip.end)
  if (!Number.isSafeInteger(until) || until < w.min + minutes) return
  const table = p.routine.table = { until, island: p.location, place: p.place, activity: p.activity }
  const note = p.tableQuestion
  if (!note || !Object.hasOwn(topics, note.topic) || note.at > w.min) return
  if (w.min - note.at > DAY * 1.5) {
    delete p.tableQuestion
    return
  }
  // The real visit can leave a question behind. Reading it aloud on a
  // different day is a fresh decision, not another vote for the same seat.
  const willingness = since(w, SEATS) && seatQuestion(note.topic) ? publicCompany(p, note.topic) : habitScore(p, note.topic)
  if (p.energy < 29 || roll(w, p.id, 740) >= 0.3 + willingness * 0.0065) return
  delete p.tableQuestion
  const index = Math.floor(roll(w, p.id, 741) * topics[note.topic].length)
  const prompt = topics[note.topic][index]
  const card = record(w, p.id, 'activity', '摆出一张小纸条', '在长桌上放下一张纸条，写着“' + prompt.question + '”', {
    cause: note.source,
  })
  table.offer = { topic: note.topic, index, source: card.id }
}

function seated(w, p) {
  const table = p.routine.table
  return table && table.until > w.min && !table.tried && !p.away && !p.sleeping &&
    p.place === table.place && p.location === table.island && p.activity === table.activity
}

// A refusal concerns this pair at this table. It is not a day-long ban on
// meeting somebody else. A conversation in progress really occupies both.
export function availableToMeet(w, p, q) {
  if (p.talkingUntil || q.talkingUntil) return false
  if (since(w,MEETING) && [p,q].some(a => occupiedUntil(a) > w.min || waitingOnMe(w,a))) return false
  const table = p.routine.table
  return !table || table.declined !== q.id || w.min >= table.until
}

function canStay(w, p) {
  const end = w.min + minutes
  if (since(w,MEETING) && (occupiedUntil(p) > w.min || waitingOnMe(w,p) ||
      w.me.appointments.some(a => a.target === p.id && a.landing <= end))) return false
  return p.energy >= 20 && p.routine.table.until >= end && p.routine.bed > end &&
    (p.routine.meals[0] ?? Infinity) > end && (p.routine.outing?.at ?? Infinity) >= end &&
    (p.promise?.at ?? Infinity) > end &&
    !w.me.appointments.some(a => a.target === p.id && a.status === 'agreed' && a.at <= end)
}

function accepts(w, listener, asker, topic) {
  const t = listener.traits
  const interested = listener.routine.table.offer?.topic === topic ||
    (topic === 'reading' && listener.interests.includes('阅读'))
  const known = listener.relationships[asker.id]?.lastTalk
  const odds = 0.39 + t.social * 0.004 + t.empathy * 0.001 - t.autonomy * 0.0015 +
    (interested ? 0.17 : 0) + (known ? 0.09 : 0)
  return roll(w, listener.id, 750 + asker.id, dayOf(w)) < Math.min(0.95, odds)
}

// Choose among people actually present, before asking about availability or
// willingness. An unanswered note and an interrupted talk earn no relationship.
export function tryTableTalk(w, p) {
  if (p.talkingUntil) return true
  if (!seated(w, p)) return false
  const here = w.people.filter(q => q !== p && coPresent(p, q) && seated(w, q) &&
    (p.routine.table.offer || q.routine.table.offer))
  if (!here.length) return false
  const q = pick(here, roll(w, p.id, 742))
  const [asker, listener] = q.routine.table.offer ? [q, p] : [p, q]
  if (!canStay(w, asker) || !canStay(w, listener) || q.nextAt < w.min + minutes ||
      w.min - (asker.relationships[listener.id]?.last ?? -DAY) <= 180) return false
  const offer = asker.routine.table.offer
  const yes = accepts(w, listener, asker, offer.topic)
  const detail = asker.name + '指了指纸条，问能不能聊十分钟。' + listener.name +
    (yes ? '把凳子拉了过来。' : '摆了摆手，想先忙完手里的事。')
  const start = record(w, asker.id, 'activity', yes ? '拉过一把椅子' : '这回先不了', detail, {
    with: [listener.id], target: listener.id, cause: offer.source,
  })
  asker.routine.table.tried = listener.routine.table.tried = true
  if (!yes) {
    asker.routine.table.declined = listener.id
    listener.routine.table.declined = asker.id
    return true
  }

  const at = w.min + minutes
  for (const person of [asker, listener]) {
    person.talkingUntil = at
    person.activity = talking
  }
  const talks = w.tableTalks ??= []
  talks.push({ at, asker: asker.id, listener: listener.id, source: start.id })
  return true
}

// The speaker's own memory chooses the line, never another person's old log.
// Both people heard it. A later meeting can bring it up only once.
export function recallTableTalk(w, p, q, event) {
  const last = p.relationships[q.id]?.lastTalk
  if (!last || last.recalled || dayOf(w, last.at) >= dayOf(w) || !coPresent(p, q) ||
      p.sleeping || q.sleeping || event?.kind !== 'social' || event.actor !== p.id ||
      event.target !== q.id || event.at !== w.min || event.island !== p.location || event.place !== p.place ||
      !event.participants?.includes(q.id) || !event.shot?.people?.includes(p.id) || !event.shot.people.includes(q.id) ||
      !['遇到老朋友', '朋友如约来访', '长桌聊了十分钟'].includes(event.verb)) return
  const answer = topics[last.topic][last.index].answers[last.answer]
  const line = answer[p.id === last.asker ? 1 : 2]
  event.detail += p.name + '又提起上次聊过的事，“' + line + '”'
  event.tableMoment ??= 'recall'
  event.recalledId = last.id
  if (event.verb === '遇到老朋友') event.cause = last.id
  last.recalled = true
  const other = q.relationships[p.id]?.lastTalk
  if (other?.id === last.id) other.recalled = true
}

function release(p, at) {
  if (p.talkingUntil !== at) return false
  delete p.talkingUntil
  if (p.activity !== talking) return false
  const table = p.routine.table
  const stayed = !p.sleeping && !p.away && p.location === table?.island && p.place === table.place && table.until >= at
  p.activity = stayed ? table.activity : '离开长桌'
  return stayed
}

export function finishTableTalks(w, affect, suggestVisit) {
  if (!w.tableTalks?.length) return
  const due = w.tableTalks.filter(c => c.at <= w.min)
  if (!due.length) return
  w.tableTalks = w.tableTalks.filter(c => c.at > w.min)
  for (const c of due) {
    const p = w.people[c.asker]
    const q = w.people[c.listener]
    const stayed = release(p, c.at)
    const listened = release(q, c.at)
    if (w.min !== c.at || !stayed || !listened || !coPresent(p, q)) continue
    const { topic, index } = p.routine.table.offer
    const prompt = topics[topic][index]
    const answer = roll(w, q.id, 743, dayOf(w)) < 0.15 + q.traits.novelty * 0.007 ? 0 : 1
    const detail = p.name + '问，“' + prompt.question + '”' + q.name + '想了想，“' + prompt.answers[answer][0] + '”'
    const e = record(w, p.id, 'social', '长桌聊了十分钟', detail, {
      with: [q.id], target: q.id, cause: c.source, milestone: !p.relationships[q.id]?.lastTalk,
    })
    e.tableMoment = 'talk'
    recallTableTalk(w, p, q, e)
    for (const [speaker, other] of [[p, q], [q, p]]) {
      const b = affect(w, speaker, other.id, e, 4)
      b.meetings++
      b.lastTalk = { id: e.id, at: e.at, asker: p.id, topic, index, answer }
    }
    // Do not retroactively teach yesterday's failed attempt. A real new
    // conversation is a separate memory and the listener can invite in turn.
    suggestVisit(w, q, p, e)
  }
}

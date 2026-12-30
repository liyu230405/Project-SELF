import { DAY, sceneAt, visibleEvents, who } from './events.js'
import { currentVisit } from './reunion.js'
import { overlapping } from './schedule.js'

export const deliveredToMe = (e) =>
  e.actor >= 0 && e.target === -1 && ['message', 'meeting'].includes(e.kind) && e.shot?.people?.length === 1

// Being free to receive invitations again says nothing about where somebody
// is. Show the arrival only if that particular message reached my address.
export function dateStatus(w, card) {
  if (card.status === 'asked') return '已寄出，等答复'
  if (card.status === 'pending') return '等待你的回复'
  if (w.min < card.at) return '约好了'
  const arrived = sceneAt(w, card.source)
  return arrived &&
    deliveredToMe(arrived) &&
    arrived.kind === 'meeting' &&
    arrived.actor === card.target &&
    arrived.at === card.at
    ? '有抵达消息'
    : '到了约定时间'
}

export function elapsedText(minutes) {
  const days = Math.floor(minutes / DAY)
  const hours = Math.floor((minutes % DAY) / 60)
  const rest = minutes % 60
  return (
    [days && days + ' 天', hours && hours + ' 小时', rest && rest + ' 分钟'].filter(Boolean).join(' ') ||
    '不到一分钟'
  )
}

export function whileAway(w, minutes, stamp, since = w.min - minutes) {
  const byTime = w.me.appointments.slice().sort((a, b) => a.at - b.at)
  const promised = byTime.find((a) => a.status === 'agreed')
  const card =
    (promised?.at <= w.min + 60 && promised) || byTime.find((a) => a.status === 'pending') || promised
  const events = visibleEvents(w).filter((e) => e.at > since)
  const prefix = '这次过了 ' + elapsedText(minutes) + '。'
  for (const target of w.me.known) {
    const visit = currentVisit(w, target)
    if (visit)
      return {
        text:
          prefix +
          '在' +
          visit.island +
          '的' +
          visit.place +
          '见到了' +
          who(w, target).name +
          '。' +
          (visit.offer && !visit.offer.result ? '对方递来了一份回礼。' : ''),
        action: 'person',
        label: '看看这一面',
        target,
      }
  }
  if (card) {
    const title = who(w, card.target)?.name
    if (title) {
      const when = stamp(card.at)
      const where = card.island + '的' + card.place
      if (overlapping(w, card))
        return {
          text:
            prefix + '旧约的时间有重叠。' + title + '约在' + when + '，' + where + '。到了以后自己选先见谁。',
          action: 'contacts',
          label: '核对约纸',
        }
      if (card.status === 'pending')
        return {
          text: prefix + title + '约你 ' + when + ' 在' + where + '见，还可以答复。',
          action: 'contacts',
          label: '看看邀约',
        }
      const detail =
        w.min < card.at
          ? '和' + title + '约好 ' + when + ' 在' + where + '见。'
          : (dateStatus(w, card) === '有抵达消息'
              ? title + '写来说已到' + where + '。'
              : '和' + title + '在' + where + '的约定到时间了。') +
            '约定留到 ' +
            stamp(card.at + 30) +
            '。'
      return { text: prefix + detail, action: 'contacts', label: '查看约定' }
    }
  }
  const letter = events.find(deliveredToMe)
  const met = events.find((e) => e.verb === '如约相见')
  if (met && (!letter || met.at >= letter.at))
    return {
      text: prefix + '在' + met.island + '的' + met.place + '见到了' + who(w, met.actor).name + '。',
      action: 'diary',
      label: '看看手记',
    }
  if (letter) {
    const recent = events.filter(deliveredToMe)
    const count = new Set(recent.map((e) => e.actor)).size
    return {
      text: prefix + (count > 1 ? '有几个人写过来。' : who(w, letter.actor).name + '给你捎了消息。'),
      action: 'contacts',
      label: '查看来信',
    }
  }
  return { text: prefix + '也去看看他们的今天吧。', action: 'cinema', label: '看一段生活' }
}

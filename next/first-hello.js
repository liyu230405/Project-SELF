import { sceneAt } from './events.js'
import { mailPause, visitPause } from './letters.js'
import { reference } from './schedule.js'

// A pier card, a letter I mailed and a film I watched prove nothing
// about how the person I see knows me. Both sides need the same signed
// agreement in hand before a chance encounter can allude to it.
export function laterMeeting(w, p) {
  if (mailPause(w, p.id) || visitPause(w, p.id)) return null
  const card = w.me.appointments.find((a) => a.target === p.id)
  if (!card?.signed || card.status !== 'agreed' || card.at <= w.min || card.arrived || card.overlap)
    return null
  const id = reference(card)
  const heard = sceneAt(w, id, p.id)
  if (
    !heard ||
    heard.kind !== 'meeting' ||
    heard.verb !== '商量见面' ||
    !sceneAt(w, id, -1) ||
    heard.withdrawn
  )
    return null
  if (!((heard.actor === p.id && heard.target === -1) || (heard.actor === -1 && heard.target === p.id)))
    return null
  return id
}

export function firstHello(p, reserved, reply, date) {
  if (reserved) return '“你好。现在想自己待会儿。”'
  if (reply?.memory) return '“看到你，我又想起回信里说的「' + reply.memory + '」了。”'
  if (reply) return '“写回信的时候，还在想你读到会是什么表情呢。”'
  if (date) return '“真巧。约好的时间还没到，先在这里碰上了。”'
  return '“原来你也是从同一天出发的。我在' + p.island + '安顿下来了。”'
}

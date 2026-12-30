import { coPresent, record } from './events.js'
import { affect } from './social.js'
import { transfer } from './life.js'
import { considerGift } from './gifts.js'
import { offerVerbs } from './offer-frame.js'
import { availableToMeet } from './table-talk.js'
import { KEPT, since } from './editions.js'
import { rememberRefusal } from './gift-memory.js'

// The maker remembers the piece this particular person returned. They
// don't inspect the other person's shelf or decide how that person feels.
export function workFor(maker, recipient) {
  if (!maker.relationships[recipient.id] || !recipient.relationships[maker.id]) return
  const kept = maker.relationships[recipient.id].keptWorks
  return maker.bag.find(
    (i) => i.owner === maker.id && i.kind === 'work' && i.maker === maker.id && !kept?.includes(i.id),
  )
}

// Called only after a real encounter and a decision to offer the work.
// A refusal is a shared experience. Neither the item nor the recipient's
// current plans have to change, and no third person learns of the exchange.
export function offerWork(w, maker, recipient, item) {
  if (
    !item ||
    maker === recipient ||
    w.people[maker.id] !== maker ||
    w.people[recipient.id] !== recipient ||
    maker.sleeping ||
    recipient.sleeping ||
    !coPresent(maker, recipient) ||
    !availableToMeet(w, maker, recipient) ||
    recipient.promise?.at === w.min ||
    workFor(maker, recipient) !== item
  )
    return null
  const reply = considerGift(w, recipient, item, maker.id)
  const result = reply.accepted ? 'take' : 'decline'
  const start = maker.name + '递出《' + item.name + '》。'
  const detail =
    start +
    recipient.name +
    (reply.accepted ? '双手接了过去。' : '把手放在胸口。') +
    '“' +
    reply.line +
    '”' +
    (reply.accepted ? '' : maker.name + '把作品收了回来。')
  const e = record(w, maker.id, 'social', offerVerbs[result], detail, {
    target: recipient.id,
    with: [recipient.id],
    item: item.id,
    cause: maker.relationships[recipient.id].source,
    milestone: true,
  })
  e.peerGift = result
  const giving = affect(w, maker, recipient.id, e, 0)
  const receiving = affect(w, recipient, maker.id, e, 0)
  giving.meetings++
  receiving.meetings++
  receiving.lastGift = w.min
  if (!reply.accepted) {
    if (since(w, KEPT)) rememberRefusal(w, maker, recipient.id, item.id)
    else {
      // The earlier rule forgot an answer when a work moved to the shelf.
      const carried = new Set(maker.bag.map((i) => i.id))
      giving.keptWorks = [...(giving.keptWorks ?? []).filter((id) => carried.has(id)), item.id]
    }
    return e
  }
  transfer(maker, recipient, item)
  item.giftFrom = maker.id
  item.giftEvent = e.id
  receiving.lastAcceptedGift = w.min
  receiving.receivedGift = item.id
  recipient.inspiration = { theme: item.theme, source: e.id, at: w.min, strength: reply.interest ? 40 : 22 }
  return e
}

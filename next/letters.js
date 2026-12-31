import { DAY } from './events.js'

// An unopened envelope in transit cannot compete with somebody's own
// plans. Older letters occupied the inbox from the time of posting. The
// meaning of an envelope already on its way survives a change of rules.
export function mailAtHand(w, p) {
  return !!p.mail && (!p.mail.sealedInTransit || p.mail.due <= w.min)
}

export const INTENTS = Object.freeze({
  space: '七天内请别主动联系或邀约',
  quiet: '请勿回信或主动联系，直到我恢复联络',
  resume: '恢复联络',
  memory: '聊共同的过去',
  thanks: '表达感谢',
  apology: '为失约道歉',
})

// This is the sender's own instruction, not a read receipt. Never inspect the
// recipient's routine, willingness to reply, or relationship score here.
function channelPause(w, target, key) {
  if (!Number.isInteger(target) || !w.me.known.includes(target)) return null
  const address = w.me.relationships[target]
  // A previously issued all-contact pause continues on both channels.
  // Never reinterpret the text of past letters during an upgrade.
  const pause = address?.limits ? address.limits[key] : address?.pause
  if (!pause || (pause.until !== null && w.min >= pause.until)) return null
  return { intent: pause.intent, until: pause.until }
}

export const mailPause = (w, id) => channelPause(w, id, 'mail')
export const visitPause = (w, id) => channelPause(w, id, 'visit')

// Aggregate for the original public API. Use the matching channel when
// deciding whether a specific letter or invitation can be sent.
export function contactPause(w, id) {
  const mail = mailPause(w, id)
  const visit = visitPause(w, id)
  if (!mail || !visit) return mail ?? visit
  if (mail.until === null) return mail
  return visit.until === null || visit.until > mail.until ? visit : mail
}

// Strip a greeting or polite preface only at the start of a clause. For
// example, "你想静一静吗" asks about the reader, not the writer.
const preface = /^(?:这几天|这阵子|这封信|这次|最近|今天|现在|暂时|暂且|以后|再也|先|麻烦|希望|请|让|我们|我|你(?=请|先|别|勿|不要|不必|不用|暂时)){1,8}/u
const refusal = /^(?:别|勿|拒绝|不(?:要|用|必|许|想|愿意?|希望|方便|打算))(?:再|主动|被|你|跟我|跟你|和你|和我|给我|来|去){0,5}/u

function boundaries(clauses, intent) {
  let quiet = intent === 'quiet'
  let space = intent === 'space'
  let noReply = false
  for (const clause of clauses) {
    const request = clause.replace(preface, '')
    if (/^(?:想要?|需要)(?:一个人|自己)?(?:静静|静一静|安静|独处|待|呆)(?:几天|一阵子?|一会儿?|会儿|一下|一段时间)?[了吧]?$/u.test(request)) space = true
    if (!refusal.test(request)) continue
    const what = request.replace(refusal, '')
    const stopReply = /^(?:回信|回复|答复|回我|回这封|回了?$)/u.test(what)
    if (stopReply) noReply = true
    const stopContact = /^(?:联系|联络|打扰|写信|寄信|来信|找我)(?:我|给我)?[了吧]?$/u.test(what)
    if (stopContact || (stopReply && /再|以后/u.test(clause))) {
      noReply = true
      if (/这几天|这阵子|最近|暂时|暂且|先别|今天/u.test(clause) ||
          (intent === 'space' && !/再也|以后|永远/u.test(clause))) space = true
      else quiet = true
    }
    if (/^(?:邀请|邀约|约我|约你|相约|见面|见你|见我|见一面|一起去|过来)/u.test(what)) space = true
  }
  return { quiet, space, noReply }
}

function subject(clauses, intent) {
  const plain = clauses.join('。')
  if (clauses.some(s => /^(?:你必须|必须照我说|我命令你|照我说的|马上给我|不许你)/u.test(s))) return 'pressure'
  if (intent === 'resume') {
    return /(?:不|没|拒绝|勿|别|未)[^。]{0,8}(?:恢复|联系|联络|见面|写信|打扰|准备好)/u.test(plain) ? '' : 'resume'
  }
  const apologises = clauses.some(s => /^(?:真的|很|实在|非常)?(?:对不起|抱歉)|^我(?:向你|为失约)道歉/u.test(s))
  const ownsMiss = /我(?:失约|迟到|没到|没去|没来|没能赴约)|让你(?:白等|久等)/u.test(plain)
  if (intent === 'apology' || (!intent && apologises && ownsMiss)) {
    return /(?:不|没|拒绝|无需)[^。]{0,8}(?:道歉|对不起|抱歉)|没有失约|你失约|道歉的是你/u.test(plain) ? '' : 'apology'
  }
  if (!intent && clauses.some(s => /^(?:有点|很|真的)?(?:难过|好累|孤单|撑不住)/u.test(s.replace(preface, '')))) return 'listen'
  if (/[不没勿别未]|无需|拒绝|并非/u.test(plain)) return ''
  if (intent) return intent
  if (clauses.some(s => /^(?:你|还|以前|我们){0,4}记得.*(?:吗|么|什么)$/u.test(s))) return 'memory'
  if (clauses.some(s => /^(?:谢谢|多谢|感谢你)/u.test(s))) return 'thanks'
  return ''
}

// The original letter stays verbatim in the log. Only a narrow set of direct
// statements has consequences. No text alone grants permission to resume.
export function readLetter(text, intent, previous, at) {
  const plain = text.normalize('NFKC').replace(/“[^”]*”|「[^」]*」|‘[^’]*’|"[^"]*"/gu, '')
  const clauses = plain.split(/[,。.!?;:、\n\r]/u).map(s => s.replace(/\s/gu, '')).filter(Boolean)
  const { quiet, space, noReply } = boundaries(clauses, intent)
  const topic = quiet ? 'quiet' : space ? 'space' : subject(clauses, intent)
  let pause = previous
  if (topic === 'quiet') pause = { intent: 'quiet', until: null }
  if (topic === 'space' && previous?.intent !== 'quiet') pause = { intent: 'space', until: at + 7 * DAY }
  if (topic === 'resume' && !noReply) pause = null
  return { topic, pause, silent: noReply || pause?.intent === 'quiet' }
}

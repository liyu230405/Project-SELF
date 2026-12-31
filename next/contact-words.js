// A deliberately small grammar for direct requests between the two correspondents.
// Preserve a gap where somebody else's words were. Joining the two halves of a
// sentence can turn a quotation into an instruction. Quotes can be nested.
const pairs = {
  '“': '”',
  '‘': '’',
  '「': '」',
  '『': '』',
  '《': '》',
  '〈': '〉',
  '"': '"',
  "'": "'",
  '(': ')',
  '[': ']',
  '【': '】',
}

function outsideQuotes(text) {
  let plain = ''
  const stack = []
  for (const c of text.normalize('NFKC')) {
    if (c === stack.at(-1)) stack.pop()
    else if (Object.hasOwn(pairs, c)) {
      if (!stack.length) plain += '□'
      stack.push(pairs[c])
    } else if (!stack.length) plain += c
  }
  return plain.replace(/[^\S\n\r]/gu, '')
}

// Only complete clauses qualify. A restriction on one place, event, topic
// or third party must not silently become a restriction on the whole channel.
const reported =
  /说|提到|告诉|转告|转达|转述|写道|写着|问(?!候)|如果|要是|万一|假如|假设|比如|例如|故事|意思|:/u
const contrast = /^(?:但是?|不过|可是|然而|至于我|我自己|我这边)/u
const question = /[?吗]|会不会|能不能|要不要|好不好|行不行|可不可以|对不对|[么呢][呀啊]?$/u
const intro =
  /^(?:这封信?|这一封信?|麻烦|希望|请|也|就|我们|我|你(?=请|先|别|勿|不要|不必|不用|暂时|以后|今后|再也))/u
const time =
  /^(?:(?:这|接下来)?(?:(?:七|7)天|一周)内|这几天|这阵子|这段时间|这次|最近|今天|现在|暂时|暂且|先|以后|今后|永远|再也)/u
const lasting = /以后|今后|永远|再/u
const negative = /^(?:别|勿|无需|不(?:要|用|必|许|想|愿意?|希望|方便|需要))你?(?:主动再?|再主动|再)?/u
const alone =
  /^(?:想要?|需要|让我)先?(?:(?:一个人|自己)?(?:静静|静一静|安静|独处)|(?:一个人|自己)(?:待|呆))(?:几天|一阵子?|一?会儿?|一下|一段时间)?$/u
const mail = /^(?:(?:给我)?(?:写信|寄信|发信)|(?:写信|寄信|发信)给我|来信)$/u
const reply = /^(?:回信|回复|答复|回)(?:我|这封信?|这一封信?)?$/u
// "收到以后" describes this envelope, never a permanent pause.
// Only accept the complete clause. In particular, receiving a notice
// titled "不用回信" is not a request to ignore this letter.
const uponReceipt =
  /^(?:这(?:一)?封信?)?你?收到(?:这(?:一)?封信?|信)?(?:以后|之后|后|了)?(?:就|也|请)?(?:不用|不必|无需|别|不要)(?:回信|回复|答复|回)(?:我|这(?:一)?封信?)?了?吧?$/u
const personalIntro = /^(?:今天|现在)?我?只?想(?:和|跟|对)你说(?:一?句|几句)话$/u
const visit = /^(?:邀请我?(?:见面)?|邀约我?|约我|相约|(?:跟我|跟你|和你|和我)?见(?:一)?面|见你|来见我)$/u
const contact = /^(?:联[络系]我?|(?:被)?打扰我?|来?找我)$/u
const refusesResume = /[不没勿别未]|无需|拒绝|并非/u
const reopening = /恢复|联系|联络|见面|写信|打扰|准备好|再约/u
const stricter = (a, b) => (a === 'off' ? a : b)

function interpret(clause, result) {
  let request = clause.replace(/了?吧?$/u, '')
  let short = false
  while (request) {
    const when = time.exec(request)?.[0]
    const prefix = when || intro.exec(request)?.[0]
    if (!prefix) break
    if (when && !lasting.test(when)) short = true
    request = request.slice(prefix.length)
  }
  if (alone.test(request)) {
    result.mail = stricter(result.mail, 'week')
    result.visit = stricter(result.visit, 'week')
    return
  }
  if (!negative.test(request)) return
  const what = request.replace(negative, '')
  // "我不想写信" describes what I plan to do. It says nothing about
  // my correspondent. Meeting each other always requires both of us.
  if (
    /^(?:不想|不希望|不愿意?|不方便)(?!你)/u.test(request) &&
    !/^(?:被打扰|(?:和你|跟你)?见一?面|见你)$/u.test(what)
  )
    return
  const repeat = lasting.test(clause)
  if (reply.test(what)) {
    result.noReply = true
    if (/这(?:一)?(?:次|封)/u.test(clause) || (!repeat && !short)) return
  } else if (visit.test(what)) {
    result.visit = stricter(result.visit, short || !repeat ? 'week' : 'off')
    return
  } else if (!mail.test(what) && !contact.test(what)) return
  const duration = short ? 'week' : 'off'
  result.mail = stricter(result.mail, duration)
  if (contact.test(what)) result.visit = stricter(result.visit, duration)
  result.noReply = true
}

// Return only what this letter requests. The caller owns the earlier
// limits and dates. A positive phrase alone never grants permission.
export function contactWords(text, intent, recognizeReceipt = true) {
  const limit = intent === 'quiet' ? 'off' : intent === 'space' ? 'week' : null
  const result = { mail: limit, visit: limit, noReply: intent === 'quiet', resume: false }
  const plain = outsideQuotes(typeof text === 'string' ? text : '')
  let resume = intent === 'resume'
  for (const sentence of plain.match(/[^!。.;?]+[?]?/gu) ?? []) {
    if (refusesResume.test(sentence) && reopening.test(sentence)) resume = false
    if (question.test(sentence)) continue
    // "这几天，请别再来信" is temporary even with a comma after 这几天.
    let when = ''
    let indirect = false
    let afterIntro = false
    for (const raw of sentence.split(/[、,\n\r]+/u)) {
      const clause = raw.replace(contrast, '')
      if (clause !== raw) indirect = false
      const direct = !indirect || afterIntro
      afterIntro = false
      if (recognizeReceipt && direct && uponReceipt.test(clause)) {
        result.noReply = true
        indirect = false
        when = ''
        continue
      }
      // Reported speech can span commas. A closed quote or explicit
      // change back to the author's own words ends that scope.
      if (reported.test(clause) || indirect) {
        afterIntro = !indirect && personalIntro.test(clause)
        indirect = !clause.endsWith('□')
        when = ''
      } else if (time.exec(clause)?.[0] === clause) when = clause
      else {
        interpret(when + clause, result)
        when = ''
      }
    }
  }
  result.resume = resume && !result.mail && !result.visit && !result.noReply
  return result
}

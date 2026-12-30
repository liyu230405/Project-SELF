import { btn, dialog, e, ic, link, row } from './ui.js'
import { meetArt } from './meet-art.js'
import { sceneAt } from './events.js'
import { calendar } from './origin.js'
import { watchState } from './scenes.js'
import { tableTopics, possibleLines, speechDraft } from './conversation.js'
import { wordArt } from './word-art.js'

const topicKey = (t) => [t.target, t.moment, t.source].join(':')
const proof = (a) => [a.target, a.moment, a.paper, a.voice, a.clip, a.page].join(':')
const title = {
  ask: '问问那一步',
  imagine: '说说题名给我的感觉',
  differ: '我可能会走另一条路',
  quote: '把这句念给对方听',
  contrast: '读到这句，我有不同想法',
}

export function createTalkSheet(w, { tick, applyNow, atSite, stamp }) {
  const nearby = (target) => (atSite() ? tableTopics(w, target) : [])
  const fromKey = (token) => nearby(+token.split(':')[0]).find((t) => topicKey(t) === token)
  const participant = (id) => w.people[id].name
  const which = (t) => stamp(t.posted) + ' 寄来'
  const print = (t, open, quoted) =>
    wordArt({ theme: t.theme, source: t.source, open, quoted }, { id: 'words-' + t.source, label: '' })
  function entrance(id) {
    const topics = nearby(id)
    if (!topics.length) return ''
    return topics
      .map(
        (t) => `<div class="talk-link" data-topic="${topicKey(t)}">
      ${row(
        'talkSheet',
        (t.arranged ? '聊聊' : '还记得') + '《' + t.title + '》' + (t.arranged ? '' : '吗？'),
        (t.arranged ? '' : which(t) + ' · ') +
          (t.line ? '手记里有这一件的摘句' : '先想想要说什么') +
          ' · 还没开口',
        'pen',
        topicKey(t),
      )}
      </div>`,
      )
      .join('')
  }
  function changed() {
    dialog(
      '没说出口',
      '<p>刚才那一面或手里的摘句有了变化。我把约纸收了起来。</p>',
      link('contacts', '回到来往', 'left'),
      'talk-room',
    )
  }
  function fold(token) {
    tick()
    const topic = fromKey(token)
    if (!topic) return changed()
    const lines = possibleLines(topic)
    const label = topic.arranged ? '今天的约纸' : '从前的约纸'
    const intro = topic.arranged ? '' : '<p>原先约在' + stamp(topic.at) + '。这回碰见，可以再提起它。</p>'
    const printLine = topic.line
      ? `<article class="talk-clipping">
      <small>${ic('bookmark', 15)} 我夹下的一行　·　${stamp(topic.line.posted)} 发表</small>
      <q>${e(topic.line.text)}</q></article>`
      : ''
    const body = `<section class="talk-fold" data-topic="${token}">
      <header class="talk-source">
        ${print(topic, false, false)}
        <div><small>${stamp(topic.posted)}　·　${e(participant(topic.target))}写来</small>
        <details><summary>《${e(topic.title)}》</summary><p>“${e(topic.message)}”</p></details></div>
      </header>
      ${intro}${printLine}
      <p class="quiet">选一句先看看。也可以把约纸收好，什么都不说。</p>
      <div class="talk-lines">${lines.map((a) => btn('talkPreview', title[a.voice], a.clip ? 'bookmark' : 'pen', 'secondary', proof(a))).join('')}</div>
      </section>`
    dialog(label, body, link('person', '先不说', 'left', topic.target), 'talk-room')
  }
  // Resolve from the actual available options. The DOM supplies neither
  // words to send nor the name or private answer of the person speaking.
  function prepare(token) {
    const topic = fromKey(token.split(':').slice(0, 3).join(':'))
    const action = possibleLines(topic).find((a) => proof(a) === token)
    const draft = action && speechDraft(w, action)
    return draft ? { topic, draft, action } : null
  }
  function preview(token) {
    tick()
    const option = prepare(token)
    if (!option) return changed()
    const { topic, draft } = option
    const target = participant(topic.target)
    const body = `<section class="talk-fold" data-topic="${topicKey(topic)}">
      <div class="talk-preview">
      ${print(topic, true, draft.quoted)}
      <div>
        <small>${e(target)}就在这里　·　还没说出口</small>
        ${topic.arranged ? '' : '<small class="talk-issued">这张约纸 · ' + which(topic) + '</small>'}
        <blockquote>“${e(draft.text)}”</blockquote>
        <small>对方可以不接话。两人还在一起时，${calendar(w.checkpoint, draft.until).time} 前可以说这一次。</small>
        <div class="inline">
        ${btn('speak', '当面说这句', 'user', 'primary', token)}
        ${link('talkSheet', '换一句', 'pen', topicKey(topic))}
        </div>
      </div></div></section>`
    dialog('说给' + target + '听', body, link('person', '先不说', 'left', topic.target), 'talk-room')
  }
  function speak(token) {
    tick()
    const option = prepare(token)
    if (!option) return changed()
    const { action } = option
    const result = applyNow(action, true)
    if (!result.ok) return changed()
    const q = sceneAt(w, result.question)
    const reply = sceneAt(w, result.reply)
    const art = meetArt(watchState(w, reply), { id: 'answer-' + reply.id, label: '' })
    const body = `<section class="talk-result">
       ${art}<div>
         <small>${stamp(q.at)} · ${e(q.island)} · ${e(q.place)}</small>
         <p>${e(q.detail)}</p>
         <blockquote>${e(reply.detail)}</blockquote>
         ${link('myMeetingFilm', '再看这一面', 'play', result.visit)}
       </div></section>`
    dialog(
      '和' + participant(action.target) + '说的话',
      body,
      link('person', '回到来往', 'left', action.target) + btn('close', '收好约纸', 'check', 'primary'),
      'talk-room',
    )
  }
  function update() {
    for (const box of document.querySelectorAll('#paper [data-topic]')) {
      if (fromKey(box.dataset.topic)) continue
      const held = box.contains(document.activeElement)
      box.innerHTML = '<p role="status">刚才说话的时机已经过去。我还没有开口。</p>'
      delete box.dataset.topic
      if (held) {
        box.tabIndex = -1
        box.focus({ preventScroll: true })
      }
    }
  }
  function command(a, v) {
    if (a === 'talkSheet') fold(v)
    else if (a === 'talkPreview') preview(v)
    else if (a === 'speak') speak(v)
    else return false
    return true
  }
  return { command, entrance, update }
}

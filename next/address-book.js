import { $, btn, dialog, e, ic, link, notify, row } from './ui.js'
import { who } from './world.js'
import { addressLimits, prepareLetter } from './correspondence.js'
import { breakStatus } from './afterwork.js'

const name = { mail: '来信和短笺', visit: '邀约' }
const modes = { week: '停收七天', off: '等我恢复', open: '重新接收' }
const icon = { mail: 'mail', visit: 'calendar' }

export function createAddressBook(w, { tick, applyNow, stamp, person }) {
  const until = (value) => (value.until === null ? '等我恢复' : stamp(value.until) + ' 前')
  function state(limits, channel) {
    const limit = limits[channel]
    if (limit) return '已停收，' + until(limit)
    if (channel === 'visit' && limits.skipped + limits.withdrawn >= 2)
      return '两次没有成行，等我主动约或点「愿意再约」'
    if (channel === 'visit' && limits.later)
      return '这一回没约成，' + stamp(limits.later) + ' 后有了新由头再说'
    return '正常接收'
  }
  function note(id) {
    const limits = addressLimits(w, id)
    if (!limits) return ''
    const { mail, visit } = limits
    if (!mail && !visit) return ''
    const line =
      mail && visit && mail.until === visit.until
        ? '我请对方先别主动来找我，' + until(mail) + '。'
        : (mail ? '来信和短笺停收，' + until(mail) + '。' : '') +
          (visit ? '邀约停收，' + until(visit) + '。' : '')
    return `<p class="note">${e(line)}之前的约定仍然保留。</p>`
  }
  function settingsLink(id) {
    const prefs = addressLimits(w, id)
    if (!prefs) return ''
    const hint = !prefs.visit && prefs.skipped + prefs.withdrawn >= 2 ? '我愿意时再约' : '分别安排来信和邀约'
    return row('address', '收信安排', hint, 'lock', id)
  }
  function instructions(id) {
    tick()
    const limits = addressLimits(w, id)
    const p = who(w, id)
    if (!p || !limits) return
    const group = (channel) => {
      const prior = limits[channel]
      const menu = prior?.until === null ? ['open'] : ['week', 'off']
      if (prior?.until != null || (!prior && channel === 'visit' && (limits.skipped || limits.withdrawn)))
        menu.push('open')
      const options = menu
        .map((setting) => {
          const label =
            setting === 'open' && !prior
              ? '愿意再约'
              : setting === 'off'
                ? '暂停至我恢复'
                : prior && setting === 'week'
                  ? '从现在停七天'
                  : modes[setting]
          return btn('addressPlan', label, '', 'secondary', [id, channel, setting].join(':'))
        })
        .join('')
      return `<section class="post-rule"><h3>${ic(icon[channel])}${name[channel]}</h3>
       <p>${e(state(limits, channel))}</p><div class="inline">${options}</div></section>`
    }
    dialog(
      '收信安排 · ' + p.name,
      group('mail') +
        group('visit') +
        '<small>只管这个地址。以前写过的话和已经说好的约定都会留下。岛上遇见时，彼此仍可以打招呼。</small>',
      link('person', '回到来往', 'left', id),
      'address-book',
    )
  }
  function plan(key) {
    tick()
    const [raw, channel, setting] = key.split(':')
    const id = Number(raw)
    const limits = addressLimits(w, id)
    const p = who(w, id)
    if (!p || !limits || !name[channel] || !modes[setting]) return
    const accept = setting === 'open'
    const label = setting === 'week' ? '从现在起停收七天' : accept ? '重新接收' : '停收，直到我主动恢复'
    const which = p.name + '的' + name[channel]
    const effect = accept
      ? '从这一刻往后生效。过去的信件和邀约不会补寄。'
      : channel === 'mail'
        ? '普通信和短笺都会停下。自己仍能写信，收到回复要先恢复。' +
          (breakStatus(w, id).pending ? '正在等答复的这一封短笺也会收好。' : '')
        : '不会收到新的邀请或改约。之前说好的约定还在，请自己留意时间。你主动约一次，仍会收到那次的答复。'
    dialog(
      '确认收信安排',
      `<section class="post-rule"><h3>${ic(icon[channel])}${e(which)}</h3>
      <p>${label}。</p><small>${e(effect)}</small></section>`,
      link('address', '再想想', 'left', id) +
        btn('addressSet', accept ? '愿意接收' : '确认停收', 'check', 'primary', key),
      'address-book',
    )
  }
  function set(key) {
    tick()
    const [raw, channel, setting] = key.split(':')
    const id = Number(raw)
    const answer = applyNow({ type: 'setContact', target: id, channel, setting }, true)
    if (answer.ok) instructions(id)
    else person(id)
    notify(answer.message)
  }
  function observe(id) {
    const field = $('#letter'),
      intent = $('#intent'),
      preview = $('#mail-effect')
    if (!field || !intent || !preview) return
    const show = () => {
      const value = prepareLetter(w, id, field.value, intent.value || undefined)
      if (!value) return
      const { words, limits } = value
      const sentences = []
      if (words.resume) sentences.push('重新接收来信和邀约。以前的消息不会补寄。')
      if (intent.value === 'resume' && !words.resume) sentences.push('信里有保留意见，这次不会恢复联络。')
      if (words.noReply) sentences.push('这一封不用回。')
      if (words.mail && words.visit && limits.mail?.until === limits.visit?.until)
        sentences.push('来信和邀约停收，' + until(limits.mail) + '。')
      else
        for (const channel of ['mail', 'visit']) {
          if (words[channel]) sentences.push(name[channel] + '停收，' + until(limits[channel]) + '。')
        }
      if (words.mail && breakStatus(w, id)?.pending) sentences.push('也会收好尚未答复的短笺。')
      preview.textContent = sentences.length ? '寄出后　' + sentences.join('') : '收信安排不变。'
      preview.classList.toggle('changed', sentences.length > 0)
    }
    field.addEventListener('input', show)
    intent.addEventListener('change', show)
    show()
  }
  function command(action, key) {
    if (action === 'address') instructions(Number(key))
    else if (action === 'addressPlan') plan(key)
    else if (action === 'addressSet') set(key)
    else return false
    return true
  }
  return { note, settingsLink, command, observe }
}

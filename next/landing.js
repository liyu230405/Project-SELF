import { calendar } from './origin.js'
import { practice, materialAt } from './life.js'
import { itemTrail } from './item-trail.js'
import { isPot } from './sill.js'
import { recentBreak } from './afterwork.js'
import { pocketArt } from './pocket-art.js'
import { $, e, avatar, ic } from './ui.js'
import { elapsedText } from './returning.js'
import { fitsActions } from './vault.js'

const step = (action, value, text, note, art = '') => ({ action, value, text, note, art })

// The island guide only sees my own pockets, the place within reach and
// the number of a film the player already watched. Nothing from a film
// becomes an address, a meeting, or a destination for my character.
export function firstSteps(log) {
  let made = false
  let supper = false
  let rested = false
  return log.every(({ action }) => {
    if (action.type === 'make' && !made) {
      made = true
      return true
    }
    if (action.type === 'breadSupper' && !supper) {
      supper = true
      return true
    }
    if (action.type === 'breadPacket' && supper) return true
    if (action.type === 'sitDown' && made && !rested) {
      rested = true
      return true
    }
    return ['travel', 'stepAway', 'collect'].includes(action.type) && (!made || action.type !== 'collect')
  })
}

export function localCraft(cp, place) {
  const interest = cp.interests.find((theme) => practice(theme).place === place)
  const theme = materialAt(place, interest)
  return theme && practice(theme).small
}

function visit(me, atSite) {
  if (me.known.length) return step('contacts', '', '翻开来往', '看看能写信给谁', ic('mail'))
  if (me.island === me.home) return step('cross', '', '去别的岛', '到码头找地址', ic('boat'))
  if (!atSite || me.place !== '码头') return step('go', '码头', '去码头', '找一张署名卡', ic('boat'))
  return step('seek', '', '读署名卡', '记下通信地址', ic('mail'))
}

function watch(watched, later, markers) {
  if (markers?.some((m, i) => m != null && !watched?.includes(i)))
    return step('cinema', '', '接着旁观', '找人或翻书签', ic('film'))
  const first = watched?.[0]
  if (first == null) return step('peekNext', '', '看另一个我', '旁观他的选择', ic('film'))
  if (watched.length > 1) return step('chooseWork', '', '接着旁观', '选一个人', ic('film'))
  if (markers?.[first] != null) return step('chooseWork', '', '接着旁观', '打算或书签', ic('film'))
  return later
    ? step('firstWork', first, '最初的打算', '从出发那天看', ic('film'))
    : step('peekFirst', first, '重看第一幕', '看看他怎么选', ic('film'))
}

function hands(me, cp, record, at, offer, made, found) {
  const last = record.log.at(-1)?.action
  if (
    me.island !== me.home &&
    me.place === '码头' &&
    offer &&
    !offer.knownHere &&
    last?.type === 'travel' &&
    last.island === me.island
  )
    return step('seek', '', '读署名卡', '记下通信地址', ic('mail'))
  if (found) {
    if (!fitsActions(record, at, { type: 'make', item: found.id }))
      return step('gameMenu', '', '查看存档', '行动记不下了', ic('save'))
    return step('make', found.id, '做' + practice(found.theme).small, '用掉这份材料', ic('pen'))
  }
  if (!made && me.sill && me.island === me.home && me.place === '住处' && offer)
    return step('window', '', '看看窗台', '去看我的苗', ic('sprout'))
  if (isPot(made) && !me.sill && me.island === me.home)
    return me.place === '住处' && offer
      ? step('tryPot', made.id + ':1', '试摆在窗边', '选一扇窗', ic('sprout'))
      : step('go', '住处', '带回住处', '摆到窗台才会长', ic('home'))
  if (made) return visit(me, !!offer)
  if (me.bag.length >= 32) return step('bag', '', '整理背包', '背包装满了', ic('bag'))
  if (!fitsActions(record, at, { type: 'collect' }))
    return step('gameMenu', '', '查看存档', '行动记不下了', ic('save'))
  const goal = practice(cp.interests[0] || '航海')
  // A suggestion to visit a site never inspects a distant exhibit.
  // When I arrive the currently offered material takes precedence.
  if (offer && offer.theme && (me.place === goal.place || record.log.length)) {
    if (offer.done) return step('places', '', '去别处走走', '今天在这儿取过了', ic('pin'))
    const spec = practice(offer.theme)
    const sample = { kind: 'material', theme: offer.theme, name: spec.material, maker: null }
    return step('collect', offer.key, '拾' + spec.material, '这里一天一次', pocketArt(sample))
  }
  return step('go', goal.place, '去' + goal.place, '试做' + goal.small, ic('pin'))
}

export function landingPlan(me, cp, record, at, offer, { elapsed = 0, meal } = {}) {
  const first = record.glimpses?.[0]
  const seen = first != null
  const kept = me.bag.find(
    (x) =>
      (x.kind === 'material' && itemTrail(x)?.kind === 'found') ||
      (x.kind === 'work' && itemTrail(x)?.kind === 'made'),
  )
  const found = kept?.kind === 'material' ? kept : undefined
  const made = kept?.kind === 'work' ? kept : undefined
  const hold = hands(me, cp, record, at, offer, made, found)
  const looked = watch(record.glimpses, at > 0, record.markers)
  const away = elapsed >= 2 ? '离开了 ' + elapsedText(elapsed) + '。' : ''
  const breakfast = meal?.phase === 'morning' && meal.options.length > 0
  if (breakfast || (!kept && meal && hold.action !== 'seek')) {
    const dinner = firstDinner(me, cp, offer, meal, record)
    if (dinner)
      return {
        body: away + dinner.line,
        evening: meal.phase === 'evening',
        actions: [dinner.action, looked],
        made,
        found,
      }
  }
  const follow = made && hold.action === 'cross' && (!seen || elapsed >= 2)
  const actions = follow ? [looked, hold] : [hold, looked]
  let body
  if (hold.action === 'seek') body = made ? '' : '码头留着一张署名卡。'
  else if (found || made) body = ''
  else if (hold.action === 'collect')
    body =
      (!record.log.length && me.island === me.home && !away ? openingLine(cp, record.draft.count) : '') +
      practice(offer.theme).material +
      '能做' +
      practice(offer.theme).small +
      '。'
  else if (seen) body = '在' + me.island + '，你想先做什么？'
  else if (!record.log.length && !away) body = openingLine(cp, record.draft.count)
  else body = '想先做点什么？也可以去看看另一个我。'
  return { body: away + body, actions, made, found }
}

function firstDinner(me, cp, offer, meal, record) {
  if (meal.packet) {
    const expired = meal.phase === 'late'
    const morning = meal.phase === 'morning'
    return {
      line: expired
        ? '错过了早饭，包里的面包已经硬了。'
        : morning
          ? '昨晚留给自己的一角，想怎么吃？'
          : '我把最后一角包好了，留作早饭。',
      action: step(
        'breadTable',
        '',
        morning ? '拆开看看' : '看看纸包',
        expired ? '回家或去店里收拾' : morning ? '中午前可以吃' : '在随身提袋里',
        ic('bread'),
      ),
    }
  }
  if (meal.phase === 'finished' && record.log.at(-1)?.action.type === 'breadSupper')
    return {
      line: '这次，最后一角蘸着热汤吃完了。',
      action: step('breadDiary', '', '翻开手记', '刚才的晚饭', ic('book')),
    }
  const habit = cp.table?.known
  if (!habit || meal.phase !== 'evening') return
  const seat = !!offer && meal.options.length > 0
  if (!seat && (me.place !== '码头' || record.log.length)) return
  return {
    line:
      habit === 'save'
        ? '以前常把最后一角面包留给明早。今晚呢？'
        : '以前常把最后一角面包蘸着热汤吃完。今晚呢？',
    action: seat
      ? step('breadTable', '', '坐下来吃', '热汤和小餐包', ic('bread'))
      : step('go', '面包店', '去面包店', '坐下来吃晚饭', ic('bread')),
  }
}

function openingLine(cp, count) {
  const first = cp.interests[0]
  const home = '我住在' + cp.island + '。'
  const rest = '另外' + '零一两三四五六七八'[count] + '个我'
  return home + rest + (first ? '也爱' + (first === '绘画' ? '画画' : first) + '。' : '去了别的岛。')
}

function kept(cp, item) {
  if (!item) return ''
  const trace = itemTrail(item)
  const place = trace.place
  const verb = trace.kind === 'found' ? '拾到' : '做好'
  const when = calendar(cp, trace.at)
  const line = `第 ${when.day} 天 ${when.time} · ${trace.island}${place}${verb}`
  return `<button class="landing-kept" data-a="item" data-v="${item.id}" type="button">
   ${pocketArt(item)}<span><b>${e(item.name)}</b>　背包里<small>${e(line)}</small></span>${ic('next', 15)}</button>`
}

function button({ action, value, text, note, art }, index) {
  return `<button type="button" data-a="${e(action)}" data-v="${e(value)}" data-route="${index}">
    ${art}<span><b>${e(text)}</b><small>${e(note)}</small></span>
  </button>`
}

export function createLanding(me, cp, record, { example, offerAt, mealAt, passed }) {
  const box = $('#first-steps')
  const key = 'self.checkpoint.guide.fold.' + record.id
  let folded = false
  let elapsed = passed
  let previous = ''
  let reopened = false
  let inspect = false
  const active = () => !!$('[data-landing]', box)
  try {
    folded = sessionStorage.getItem(key) === '1'
  } catch {}
  const portrait = `<span class="landing-face" aria-hidden="true">${avatar(cp.look)}</span>`
  const who = `<b class="landing-name">我是${e(cp.name)}</b>`
  function draw(at, focus = false, checkOffer = false) {
    const current = box.contains(document.activeElement) ? document.activeElement : null
    let html
    if (folded)
      html = `<button data-landing class="landing-fold" type="button" data-a="openArrival" aria-expanded="false">${portrait}${who}<span>登岛提示</span></button>`
    else {
      const offer = offerAt()
      const plan = landingPlan(me, cp, record, at, offer, { elapsed, meal: mealAt() })
      const prior = $('[data-a="collect"]', box)
      if (checkOffer && prior && offer && prior.dataset.v !== offer.key) inspect = true
      if (inspect && plan.actions[0].action === 'collect') {
        plan.body = '这里的材料变了。'
        plan.actions[0] = step('here', '', '看看材料', me.place, ic('eye'))
      }
      const extras = []
      if (plan.made?.theme === '航海' && me.place === '码头' && offer)
        extras.push(`<button data-a="knotStart" data-v="${plan.made.id}">拿绳结试船</button>`)
      if (!me.breaks?.length && recentBreak({ me, min: at }).work)
        extras.push('<button data-a="breakPick">歇一会儿</button>')
      html = `<article data-landing ${plan.evening ? 'data-evening' : ''} class="landing-guide" tabindex="-1" aria-label="登岛提示">
          <header>${portrait}${who}${example ? '<small>示例</small>' : ''}
          <button type="button" data-a="foldArrival" title="收起登岛提示">自己逛</button></header>
          <div role="status">${plan.body ? `<p>${e(plan.body)}</p>` : ''}${kept(cp, plan.found || plan.made)}</div>
          <div class="landing-choices">${plan.actions.map(button).join('')}</div>
          ${extras.length ? '<div class="landing-extra">' + extras.join('') + '</div>' : ''}
        </article>`
    }
    if (!focus && active() && html === previous) return
    previous = html
    box.innerHTML = html
    if (focus || current) {
      const previousRoute = current?.dataset.route
      const item = current?.dataset.a === 'collect' && $('.landing-kept', box)
      const target =
        !focus &&
        current &&
        (previousRoute != null
          ? $('button[data-route="' + previousRoute + '"]', box)
          : $('button[data-a="' + current.dataset.a + '"]', box))
      // A clock tick can replace a trip to supper with a daily pickup.
      // A focused button must never silently inherit that commitment.
      const changed =
        checkOffer &&
        previousRoute != null &&
        current &&
        (!target || current.dataset.a !== target.dataset.a || current.dataset.v !== target.dataset.v)
      const reset = changed && $('article', box)
      ;(reset || item || target || $('[data-route="0"]', box) || $('button', box))?.focus({
        preventScroll: true,
      })
    }
  }
  function toggle(open, at) {
    folded = !open
    if (open) reopened = true
    inspect = false
    try {
      if (folded) sessionStorage.setItem(key, '1')
      else sessionStorage.removeItem(key)
    } catch {} // This preference is independent of the save.
    draw(at, true)
  }
  function after(at, type) {
    elapsed = 0
    if (
      !active() ||
      !['travel', 'stepAway', 'collect', 'make', 'breadSupper', 'breadPacket', 'sitDown'].includes(type)
    )
      return false
    if (!reopened && !firstSteps(record.log)) return false
    inspect = false
    draw(at)
    return true
  }
  return {
    active,
    draw,
    toggle,
    after,
    refresh(at) {
      if (active()) draw(at, false, true)
    },
  }
}

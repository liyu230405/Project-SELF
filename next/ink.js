// The sealed page and every later impression use the same integer paper space.
const width = 480, height = 300, maxPoints = 64, maxPage = 32
export const INK_COLORS = Object.freeze(['#105956', '#ba4926', '#c18724', '#3e608e', '#895b82', '#303e43'])
const names = ['海松', '陶红', '蜜黄', '靛蓝', '藤紫', '石墨']
const integer = (n, upper) => Number.isInteger(n) && n >= 0 && n <= upper

// Reject sparse arrays, named properties on arrays and unknown stroke fields.
// An empty page is meaningful. An empty stroke is not.
function list(a, max) {
  if (!Array.isArray(a) || a.length > max) return false
  const keys = Reflect.ownKeys(a)
  return keys.length === a.length + 1 && keys.every((k, i) => k === (i === a.length ? 'length' : String(i)))
}

export function validateInk(strokes, max = 8) {
  if (!Number.isSafeInteger(max) || max < 0 || !list(strokes, Math.min(max, maxPage))) return false
  return strokes.every(s =>
    s !== null && typeof s === 'object' &&
    (Object.getPrototypeOf(s) === Object.prototype || Object.getPrototypeOf(s) === null) &&
    Reflect.ownKeys(s).length === 2 && Object.hasOwn(s, 'color') && Object.hasOwn(s, 'points') &&
    integer(s.color, 5) && list(s.points, maxPoints) && s.points.length > 0 &&
    s.points.every(p => list(p, 2) && p.length === 2 && integer(p[0], width) && integer(p[1], height))
  )
}

function checked(ink, max = maxPage) {
  if (!validateInk(ink, max)) throw new TypeError('请核对明信片的笔数、颜色和坐标。')
  return ink
}
const copy = ink => ink.map(({ color, points }) => ({ color, points: points.map(([x, y]) => [x, y]) }))

export function turnInk(strokes) {
  return checked(strokes).map(({ color, points }) => ({
    color, points: points.map(([x, y]) => [width - x, height - y]),
  }))
}

// Sparse fibres are fixed in paper space. No global SVG ids or random state:
// several cards can be printed on one page without affecting one another.
function fibres() {
  let seed = 181
  function next(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return (seed >>> 8) % n
  }
  let d = ''
  for (let i = 0; i < 380; i++) d += `M${next(width)} ${next(height)}l${1 + next(5)} ${next(3) - 1}`
  return d
}
const sheet = `<rect width="480" height="300" fill="#fff9e9"/>
  <path d="${fibres()}" fill="none" stroke="#bc9559" stroke-opacity=".19" stroke-width=".7"/>
  <rect x=".75" y=".75" width="478.5" height="298.5" fill="none" stroke="#a98d5d" stroke-opacity=".2" stroke-width="1.5"/>`
const svg = body => `<svg class="ink-art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 300" width="100%" style="display:block" aria-hidden="true">${body}</svg>`

function path(points) {
  let d = 'M' + points[0].join(' ')
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i], [u, v] = points[i + 1]
    d += `Q${x} ${y} ${(x + u) / 2} ${(y + v) / 2}`
  }
  return d + 'L' + points.at(-1).join(' ')
}

// A translucent broad edge, broken dry pigment and a narrower central line.
function mark({ color, points }, tint, dashed) {
  const paint = tint || INK_COLORS[color]
  if (points.length === 1) {
    const [x, y] = points[0]
    return `<g fill="${paint}"><circle cx="${x}" cy="${y}" r="5.1" opacity=".18"/><circle cx="${x}" cy="${y}" r="3.7" opacity=".92"/></g>`
  }
  const d = path(points)
  return `<g fill="none" stroke="${paint}" stroke-linecap="round" stroke-linejoin="round"${dashed ? ' stroke-dasharray="7 10"' : ''}>
    <path d="${d}" stroke-width="8" opacity=".16"/>
    <path d="${d}" stroke-width="5.6" opacity=".81"/>
    <path d="${d}" stroke-width="2.7" opacity=".42" transform="translate(.45 -.75)"${dashed ? '' : ' stroke-dasharray="3 4 10 3 1 4 6 4"'}/>
  </g>`
}
const marks = (ink, tint, dashed) => ink.map(s => mark(s, tint, dashed)).join('')

export function inkArt(strokes, { paper = true } = {}) {
  return svg((paper ? sheet : '') + marks(checked(strokes)))
}

function mount(host, className, content) {
  const root = host.ownerDocument.createElement('div')
  root.className = 'ink-widget ' + className
  root.innerHTML = content
  host.replaceChildren(root)
  const abort = new AbortController()
  // Pointer capture handles the gesture. Suppress the synthetic fling on the
  // paper only, or a quick swipe can swallow the next tap on a tool.
  root.querySelector('.ink-board').addEventListener('touchstart', e => {
    if (e.cancelable && e.touches.length === 1) e.preventDefault()
  }, { passive: false, signal: abort.signal })
  return {
    root,
    get: s => root.querySelector(s),
    listen: (el, kind, fn) => el.addEventListener(kind, fn, { signal: abort.signal }),
    destroy() {
      abort.abort()
      root.remove()
    },
  }
}

const clamp = (n, upper) => Math.round(Math.min(upper, Math.max(0, n)))
function point(e, board) {
  const r = board.getBoundingClientRect()
  return [clamp(width * (e.clientX - r.left) / r.width, width), clamp(height * (e.clientY - r.top) / r.height, height)]
}

// Preserve both endpoints and the sharper corners of long gestures. Drop a
// nearly straight interior sample when needed, never the rest of the gesture.
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
function extend(points, p) {
  if (points.length && !distance(points.at(-1), p)) return
  points.push(p)
  if (points.length <= maxPoints) return
  let lowest = Infinity, index = 1
  for (let i = 1; i < maxPoints; i++) {
    const a = points[i - 1], b = points[i], c = points[i + 1]
    const cost = distance(a, b) + distance(b, c) - .999 * distance(a, c)
    if (cost < lowest) {
      lowest = cost
      index = i
    }
  }
  points.splice(index, 1)
}

export function mountInk(host, { base = [], draft = [], max = 8, onChange = () => {} } = {}) {
  checked(base)
  draft = copy(checked(draft, max))
  max = Math.min(max, maxPage - base.length)
  checked(draft, max)
  const { root, get, listen, destroy } = mount(host, 'ink-editor', `
    <div class="ink-palette" role="group" aria-label="选笔色">
      ${INK_COLORS.map((c, i) => `<button type="button" aria-label="${names[i]}" title="${names[i]}" style="--ink-pigment:${c}"><span></span></button>`).join('')}
    </div>
    <div class="ink-board" tabindex="0" role="application" aria-label="画纸，方向键移动，空格落笔或收笔，Esc 取消这一笔">
      ${svg(sheet + marks(base) + '<g class="ink-draft"></g><g class="ink-live"></g>')}
      <span class="ink-nib" hidden></span>
    </div>
    <div class="ink-tools">
      <span class="ink-count" role="status"></span>
      <button type="button" class="ink-undo">撤回</button>
      <button type="button" class="ink-redo">重做</button>
      <button type="button" class="ink-clear">${base.length ? '清空新笔' : '清空'}</button>
    </div>
    <div class="ink-help"></div>`)
  const board = get('.ink-board'), nib = get('.ink-nib'), live = get('.ink-live')
  const undo = get('.ink-undo'), redo = get('.ink-redo'), clear = get('.ink-clear')
  const colors = [...root.querySelectorAll('.ink-palette button')]
  let color = 0, cursor = [240, 150], active = null
  const previous = draft.map((_, i) => draft.slice(0, i)), future = []
  const keyboard = () => active?.id === 'keys'
  const full = () => draft.length >= max
  const value = () => copy(draft)

  function refresh() {
    get('.ink-count').textContent = `${draft.length} / ${max} 笔${full() ? ' · 已满' : ''}`
    undo.disabled = !previous.length && !active
    redo.disabled = !future.length || !!active
    clear.disabled = !draft.length || !!active
    board.classList.toggle('ink-full', full())
    colors.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(i === color))
      b.disabled = !!active || full()
    })
    const help = get('.ink-help')
    if (full()) help.textContent = max ? '纸上已画满，撤回一笔就能重画。' : '这张纸已画满。'
    else if (!nib.hidden) help.textContent = keyboard() ? '方向键作画，空格收笔，Esc 取消。' : '方向键移动，空格落笔。按住 Shift 微调。'
    else help.textContent = '拖动画线，轻点落墨。' + (base.length ? '只改新笔，底稿保留。' : '也可以留白。')
  }
  function draw() {
    get('.ink-draft').innerHTML = marks(draft)
    refresh()
  }
  function apply(next) {
    draft = next
    draw()
    onChange(value())
  }
  function edit(next) {
    previous.push(draft)
    if (previous.length > 48) previous.shift()
    future.length = 0
    apply(next)
  }
  function finish(commit) {
    if (!active) return
    const { stroke } = active
    active = null
    live.replaceChildren()
    if (commit) edit([...draft, stroke])
    else refresh()
  }
  function move(from, to) {
    if (active) return finish(false)
    if (!from.length) return
    to.push(draft)
    apply(from.pop())
  }
  function locate() {
    nib.style.left = cursor[0] / width * 100 + '%'
    nib.style.top = cursor[1] / height * 100 + '%'
    nib.style.borderColor = INK_COLORS[color]
  }
  function begin(id) {
    active = { id, stroke: { color, points: [cursor] } }
    live.innerHTML = mark(active.stroke)
    refresh()
  }

  colors.forEach((b, i) => listen(b, 'click', () => {
    color = i
    refresh()
  }))
  listen(undo, 'click', () => move(previous, future))
  listen(redo, 'click', () => move(future, previous))
  listen(clear, 'click', () => edit([]))
  listen(board, 'pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary || active || full()) return
    e.preventDefault()
    board.focus({ preventScroll: true })
    board.setPointerCapture(e.pointerId)
    nib.hidden = true
    cursor = point(e, board)
    begin(e.pointerId)
  })
  listen(board, 'pointermove', e => {
    if (active?.id !== e.pointerId) return
    cursor = point(e, board)
    extend(active.stroke.points, cursor)
    live.innerHTML = mark(active.stroke)
  })
  listen(board, 'pointerup', e => {
    if (active?.id !== e.pointerId) return
    extend(active.stroke.points, point(e, board))
    finish(true)
  })
  for (const kind of ['pointercancel', 'lostpointercapture']) {
    listen(board, kind, e => {
      if (active?.id === e.pointerId) finish(false)
    })
  }
  listen(board, 'focus', () => {
    nib.hidden = !board.matches(':focus-visible')
    locate()
    refresh()
  })
  listen(board, 'blur', () => {
    nib.hidden = true
    if (keyboard()) finish(true)
    else refresh()
  })
  listen(root, 'keydown', e => {
    if (e.isComposing || e.altKey) return
    const key = e.key
    if (e.ctrlKey || e.metaKey) {
      if (key.toLowerCase() !== 'z' && key.toLowerCase() !== 'y') return
      e.preventDefault()
      if (key.toLowerCase() === 'y' || e.shiftKey) move(future, previous)
      else move(previous, future)
      return
    }
    if (e.target !== board) return
    if (key === 'Escape' && active) {
      e.preventDefault()
      finish(false)
      return
    }
    if (active && !keyboard()) return
    const arrow = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[key]
    if (!arrow && key !== ' ' && key !== 'Enter') return
    e.preventDefault()
    if (full()) return
    nib.hidden = false
    if (arrow) {
      const step = e.shiftKey ? 1 : 6
      cursor = [clamp(cursor[0] + step * arrow[0], width), clamp(cursor[1] + step * arrow[1], height)]
      if (active) {
        extend(active.stroke.points, cursor)
        live.innerHTML = mark(active.stroke)
      }
    } else if (!e.repeat) {
      if (keyboard()) finish(true)
      else begin('keys')
    }
    locate()
    refresh()
  })
  draw()
  return { destroy, value }
}

// Compare the exact marks, including colour and duplicate strokes. The cards
// may share a page history even when neither person added anything.
function paired(first, second) {
  const shared = [], left = [], right = second.slice()
  for (const s of first) {
    const i = right.findIndex(t => t.color === s.color && t.points.length === s.points.length &&
      t.points.every(([x, y], j) => x === s.points[j][0] && y === s.points[j][1]))
    if (i < 0) left.push(s)
    else shared.push(...right.splice(i, 1))
  }
  return { shared, left, right }
}

export function mountCompare(host, { first = [], second = [], firstLabel = '第一张', secondLabel = '第二张' } = {}) {
  const { shared, left, right } = paired(checked(first), checked(second))
  const { get, listen, destroy } = mount(host, 'ink-compare', `
    <div class="ink-switch">
      <button type="button" class="ink-first"></button>
      <button type="button" class="ink-stack">对光</button>
      <button type="button" class="ink-second"></button>
    </div>
    <div class="ink-board" tabindex="0" role="slider" aria-label="对照画纸，方向键移动分界，空格叠看" aria-valuemin="0" aria-valuemax="100">
      <div class="ink-both">${svg(sheet + marks(shared, '#495454') + marks(left, INK_COLORS[0]) + marks(right, INK_COLORS[1], true))}</div>
      <div class="ink-split">
        ${inkArt(second)}
        <div class="ink-cover">${inkArt(first)}</div>
        <span class="ink-handle" aria-hidden="true"></span>
      </div>
    </div>
    <div class="ink-help" role="status"></div>`)
  const board = get('.ink-board'), stack = get('.ink-stack'), a = get('.ink-first'), b = get('.ink-second')
  a.textContent = firstLabel
  b.textContent = secondLabel
  let amount = 50, overlay = false, pointer = null
  function set(value, together = false) {
    overlay = together
    amount = clamp(value, 100)
    board.style.setProperty('--ink-amount', amount + '%')
    board.setAttribute('aria-valuenow', amount)
    board.setAttribute('aria-valuetext', overlay ? '两张重叠' : `${firstLabel} ${amount}%，${secondLabel} ${100 - amount}%`)
    get('.ink-split').hidden = overlay
    get('.ink-both').hidden = !overlay
    stack.setAttribute('aria-pressed', String(overlay))
    a.setAttribute('aria-pressed', String(!overlay && amount === 100))
    b.setAttribute('aria-pressed', String(!overlay && amount === 0))
    get('.ink-help').textContent = overlay
      ? `相同的 ${shared.length} 笔为灰色。海松 ${left.length} 笔，陶红 ${right.length} 笔。拖动分开看。`
      : '左右拖动或按方向键看原画，按空格对光。'
  }
  const toggle = () => set(overlay ? 50 : amount, !overlay)
  listen(a, 'click', () => set(100))
  listen(b, 'click', () => set(0))
  listen(stack, 'click', toggle)
  const drag = e => {
    if (e.pointerId === pointer) set(point(e, board)[0] / width * 100)
  }
  listen(board, 'pointerdown', e => {
    if (pointer !== null || !e.isPrimary || e.button !== 0) return
    e.preventDefault()
    board.focus({ preventScroll: true })
    pointer = e.pointerId
    board.setPointerCapture(pointer)
    drag(e)
  })
  listen(board, 'pointermove', drag)
  for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    listen(board, kind, e => {
      if (kind === 'pointerup') drag(e)
      if (pointer === e.pointerId) pointer = null
    })
  }
  listen(board, 'keydown', e => {
    if (e.isComposing || e.altKey || e.metaKey || e.ctrlKey) return
    const step = e.shiftKey ? 1 : 5
    switch (e.key) {
      case 'ArrowRight': case 'ArrowUp': set(amount + step); break
      case 'ArrowLeft': case 'ArrowDown': set(amount - step); break
      case 'Home': set(0); break
      case 'End': set(100); break
      case ' ': case 'Enter': if (!e.repeat) toggle(); break
      default: return
    }
    e.preventDefault()
  })
  set(50)
  return { destroy }
}

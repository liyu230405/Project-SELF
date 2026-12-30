import { e, btn, ic } from './ui.js'
import { knotArt, boatTransform } from './knot-art.js'
import { MAX_LENGTH } from './knot-course.js'

const names = ['海松', '陶红', '蜜黄', '靛蓝', '藤紫', '石墨']
export const inkName = (color) => names[color]
export function outcome(route) {
  if (route.tooLong) return `绳短了 ${Math.ceil(route.length - MAX_LENGTH)} 格。把桩往中间挪一挪。`
  if (route.okay)
    return route.spans.length ? `过了 ${route.spans.length} 座桥，靠岸了。` : '一路没有遇到墨，靠岸了。'
  return `在第 ${route.loops + 1} 处墨迹前停下了。`
}
const peg = (id, label, min = 24, max = 274) => `<label class="knot-control">
  <span>${label}</span>
  <input type="range" data-peg="${id}" min="${min}" max="${max}" aria-label="${label}">
  <output></output></label>`

export function boardMarkup(sheet, caption, prior) {
  return `<div class="knot-work">
    <div class="knot-paper">
      <div class="knot-swap">
        <button type="button" data-a="knotSheets" aria-label="换张纸 · ${e(caption)}">${ic('book', 17)}<span>${e(caption)}</span>${ic('down', 15)}</button>
        ${btn('knotTurn', sheet.reverse ? '转回来' : '转半圈', 'reset', '', '', `aria-pressed="${sheet.reverse}"`)}
      </div>
      <div class="knot-canvas" role="img"></div>
      <p class="knot-status" role="status" aria-atomic="true"></p>
    </div>
    <div class="knot-pins">
      <strong class="knot-guide">沿纸试一试</strong>
      <div class="knot-controls">${peg('left', '左桩')}${peg('right', '右桩')}</div>
      <div class="knot-hooks"><label><input type="checkbox" id="knot-hook">留锚</label>
        <span id="knot-bridges"></span></div>
      <div class="knot-anchor">${peg('anchor', '锚点', 65, 415)}</div>
      <div class="knot-tools">
        <div class="knot-meter"><span></span><small></small></div>
        <div class="knot-links">
        ${btn('knotReset', '拉直绳', 'reset', 'link')}
        ${prior ? btn('knotRecall', '上次的摆法', 'book', 'link') : ''}
        </div>
      </div>
    </div>
  </div>`
}

// The stable capture target stays in place while the strokes are redrawn.
// Map from *paper* coordinates so scroll, zoom, font size and device pixel
// ratio cannot move a peg independently of its visible head.
export function playBoard(root, { table, pose, paper, ran, rememberAnchor, onReady, onRun, onDone }) {
  const get = (q) => root.querySelector(q)
  const canvas = get('.knot-canvas')
  const controls = Array.from(root.querySelectorAll('[data-peg]'))
  const hook = get('#knot-hook')
  const status = get('.knot-status')
  const signal = new AbortController()
  let route,
    frame = 0,
    moveFrame = 0,
    drag = null,
    pending = null,
    stage = 'setup'
  let anchor = pose.anchor ?? rememberAnchor
  const listen = (node, kind, fn, options) =>
    node.addEventListener(kind, fn, { ...options, signal: signal.signal })
  function describe(done) {
    const hits = route.spans.length
    const detail = `${hits} 处墨迹，${route.loops} 座桥`
    const eyes = done
      ? outcome(route)
      : route.tooLong
        ? outcome(route)
        : hits > route.loops
          ? `碰到 ${hits} 处墨，缺 ${hits - route.loops} 座桥。`
          : hits
            ? `碰到 ${hits} 处墨，桥够用了。`
            : '拖着两根桩，给小船铺一条路。'
    canvas.setAttribute(
      'aria-label',
      `纸上从左往右。左桩 ${pose.left}，右桩 ${pose.right}，${pose.anchor === null ? '无锚' : '锚点 ' + pose.anchor}，${detail}。${eyes}`,
    )
    status.textContent = eyes
    status.classList.toggle('short', route.tooLong)
    root.classList.toggle('knot-done', done)
    get('#knot-bridges').textContent = pose.anchor === null ? '用两个环搭桥' : '留一环给锚，另一环搭桥'
    hook.checked = pose.anchor !== null
    get('.knot-anchor').hidden = !hook.checked
    for (const node of controls) {
      const key = node.dataset.peg
      const value = pose[key] ?? anchor
      node.value = value
      node.nextElementSibling.textContent = value
      node.setAttribute('aria-valuetext', (key === 'anchor' ? '从左往右 ' : '从上往下 ') + value)
    }
    const meter = get('.knot-meter')
    meter.classList.toggle('short', route.tooLong)
    meter.firstElementChild.style.setProperty(
      '--used',
      Math.min(100, (100 * route.length) / MAX_LENGTH) + '%',
    )
    meter.lastElementChild.textContent = `用绳 ${Math.ceil(route.length)} / ${MAX_LENGTH}`
  }
  function image(done = false) {
    canvas.innerHTML = knotArt({ ink: paper.ink, pose, route, x: done ? route.stop : 25, done })
  }
  function reset() {
    cancelAnimationFrame(frame)
    stage = 'setup'
    route = table.tryPose(pose)
    image()
    describe(false)
    onReady(route)
  }

  function finish() {
    if (stage !== 'sailing') return
    cancelAnimationFrame(frame)
    stage = 'arrived'
    image(true)
    describe(true)
    onDone(route)
  }
  function run() {
    if (stage === 'sailing') return finish()
    if (route.tooLong || drag) return
    route = table.run(pose).route
    image()
    stage = 'sailing'
    onRun()
    const boat = get('[data-knot-boat]')
    if (!boat || !root.isConnected || matchMedia('(prefers-reduced-motion: reduce)').matches) return finish()
    status.textContent = '小船正沿着绳子走……'
    const started = performance.now()
    const duration = 400 + 2.6 * (route.stop - 25)
    function sail(now) {
      if (!root.open || !canvas.isConnected || stage !== 'sailing') return
      const t = Math.max(0, (now - started) / duration)
      if (t >= 1) return finish()
      const x = 25 + (route.stop - 25) * (t * t * (3 - 2 * t))
      boat.setAttribute('transform', boatTransform(pose, x))
      frame = requestAnimationFrame(sail)
    }
    frame = requestAnimationFrame(sail)
  }
  function alter(key, value) {
    if (value === pose[key]) return
    if (key === 'anchor' && value != null) anchor = value
    pose[key] = value
    reset()
  }
  function pointer(event) {
    const bounds = canvas.getBoundingClientRect()
    return [
      ((event.clientX - bounds.left) * 480) / bounds.width,
      ((event.clientY - bounds.top) * 300) / bounds.height,
    ]
  }
  listen(canvas, 'pointerdown', (ev) => {
    if (!ev.isPrimary || ev.button !== 0 || drag) return
    const [x, y] = pointer(ev)
    const peg = x < 240 ? 'left' : 'right'
    const distance = Math.hypot(x - (peg === 'left' ? 160 : 320), y - pose[peg])
    // Hit the painted charm, including when it hangs away from the rope.
    // A hidden attachment a pixel from the peg must never steal a pull.
    const charm = get('[data-knot-anchor]')
    const hookDistance = charm ? Math.hypot(x - charm.dataset.x, y - charm.dataset.y) : Infinity
    const key = distance > 16 && hookDistance < Math.min(33, distance) ? 'anchor' : peg
    const start = key === 'anchor' ? x : y
    const offset = key === 'anchor' || distance < 28 ? start - pose[key] : 0
    drag = { id: ev.pointerId, key, offset }
    canvas.setPointerCapture(ev.pointerId)
    canvas.dataset.moving = key
    ev.preventDefault()
    if (!offset) update(ev)
  })
  function update(ev) {
    if (!drag || drag.id !== ev.pointerId) return
    const [x, y] = pointer(ev)
    const { key, offset } = drag
    const n =
      key === 'anchor' ? Math.max(65, Math.min(415, x - offset)) : Math.max(24, Math.min(274, y - offset))
    alter(key, Math.round(n))
  }
  listen(canvas, 'pointermove', (ev) => {
    if (!drag || drag.id !== ev.pointerId) return
    pending = ev
    if (!moveFrame)
      moveFrame = requestAnimationFrame(() => {
        moveFrame = 0
        if (pending) update(pending)
        pending = null
      })
  })
  function end(ev) {
    if (!drag || drag.id !== ev.pointerId) return
    if (ev.type === 'pointerup') update(ev)
    pending = drag = null
    delete canvas.dataset.moving
  }
  for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(canvas, kind, end)
  listen(hook, 'change', () => alter('anchor', hook.checked ? anchor : null))
  for (const node of controls) {
    const key = node.dataset.peg
    listen(node, 'input', () => alter(key, +node.value))
    if (key !== 'anchor')
      listen(node, 'keydown', (ev) => {
        if (!['ArrowUp', 'ArrowDown'].includes(ev.key)) return
        ev.preventDefault()
        alter(key, Math.max(24, Math.min(274, pose[key] + (ev.key === 'ArrowUp' ? -1 : 1))))
      })
  }
  if (ran) {
    stage = 'arrived'
    route = table.run(pose).route
    image(true)
    describe(true)
    onDone(route)
  } else reset()
  return {
    run,
    get stage() {
      return stage
    },
    get anchor() {
      return anchor
    },
    destroy() {
      cancelAnimationFrame(frame)
      cancelAnimationFrame(moveFrame)
      signal.abort()
    },
  }
}

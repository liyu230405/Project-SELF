// A pointer gesture is optional. The real buttons remain available to
// touch, mouse, keyboard and switch input, with identical save semantics.
export function seatGestures(root, { begin, drop, cancel, icon, signal }) {
  let held
  let suppress
  const on = (name, fn) => root.addEventListener(name, fn, { signal, capture: true })
  function release() {
    if (!held) return
    const { id, ghost, target } = held
    held = null
    ghost?.remove()
    target?.classList.remove('seat-hover')
    if (root.hasPointerCapture(id)) root.releasePointerCapture(id)
  }
  function stop() {
    if (!held) return
    const moved = !!held.ghost
    suppress = held.id
    release()
    if (moved) cancel()
  }
  function hit(x, y) {
    const target = document.elementFromPoint(x, y)?.closest('[data-a="seatChair"]')
    return target && root.contains(target) && ['window', 'table'].includes(target.dataset.v) ? target : null
  }
  on('pointerdown', (e) => {
    suppress = null
    if (!e.isPrimary || e.button !== 0 || held) return
    const button = e.target.closest('[data-a="seatTopic"]')
    if (!button || !root.contains(button)) return
    held = { id: e.pointerId, topic: button.dataset.v, x: e.clientX, y: e.clientY }
  })
  on('pointermove', (e) => {
    if (!held || e.pointerId !== held.id) return
    const x = e.clientX,
      y = e.clientY
    if (!held.ghost) {
      if (Math.hypot(x - held.x, y - held.y) < 7) return
      root.setPointerCapture(held.id)
      held.ghost = document.createElement('span')
      held.ghost.className = 'seat-float'
      held.ghost.setAttribute('aria-hidden', 'true')
      held.ghost.innerHTML = icon(held.topic)
      document.body.append(held.ghost)
      begin(held.topic)
    }
    held.ghost.style.transform = `translate(${x}px,${y}px) translate(-50%,-75%)`
    const target = hit(x, y)
    if (held.target !== target) {
      held.target?.classList.remove('seat-hover')
      held.target = target
      target?.classList.add('seat-hover')
    }
  })
  on('pointerup', (e) => {
    if (!held || e.pointerId !== held.id) return
    if (!held.ghost) return release()
    const target = hit(e.clientX, e.clientY)
    suppress = held.id
    release()
    if (target) drop(target.dataset.v)
    else cancel()
  })
  on('click', (e) => {
    if (suppress != null && e.detail && (e.pointerId == null || e.pointerId === suppress)) {
      e.preventDefault()
      e.stopPropagation()
    }
    suppress = null
  })
  for (const name of ['lostpointercapture', 'pointercancel'])
    on(name, (e) => {
      if (held?.id === e.pointerId) stop()
    })
  // Changing from the cup to the book repaints the buttons. The focused
  // one may have disappeared before Escape reaches the journal.
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && held) {
        e.preventDefault()
        e.stopPropagation()
        stop()
      }
    },
    { signal, capture: true },
  )
  signal.addEventListener('abort', release, { once: true })
  window.addEventListener('blur', stop, { signal })
  return release
}

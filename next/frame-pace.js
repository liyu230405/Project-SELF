// This clock belongs to the camera only. The island keeps its separate
// minute clock, even when a modal covers the scene for a whole night.
export function framePace(software) {
  let pressure = 0
  let lastDraw = null
  let slow = software
  let lastMotion = -Infinity
  let resting = false

  function plan(now, { mode, paused, moving, still }) {
    // Sample only the very next animation callback after a draw. Measuring
    // successive *draws* would mistake our deliberate idle gaps for GPU lag.
    if (lastDraw !== null && !paused) {
      const cost = now - lastDraw
      if (cost >= 42) pressure = Math.min(18, pressure + 2)
      else if (cost > 0 && cost < 26) pressure = Math.max(0, pressure - 1)
      if (pressure >= 12) slow = true
      if (!pressure) slow = software
    }
    lastDraw = null
    const live = mode === 'play' && !paused
    if (live && moving) lastMotion = now
    const settling = live && now - lastMotion < 600
    const idle = live && !settling
    const starting = resting && settling
    const stopping = !resting && idle
    resting = idle
    // Never make walking, rotating or a historical gesture wait behind
    // the budget for decorative water, weather and idle character motion.
    let interval = 16
    if (paused || (idle && still)) interval = Infinity
    else if (idle) interval = slow ? 125 : 50
    else if (mode === 'intro') interval = 50
    return { interval, slow, settling, starting, stopping }
  }
  function drawn(now) {
    lastDraw = now
  }
  return { plan, drawn }
}

// No network voice service. Local speech synthesis is used only on a user gesture.
export class AudioDeck {
  constructor(opts) {
    this.music = opts.music !== false
    this.ambient = opts.ambient !== false
    this.muted = opts.muted !== false
    this.loop = document.querySelector('#score')
    this.loop.volume = 0.2
    this.loop.loop = true
  }
  start() {
    if (this.muted) return
    try {
      if (!this.ctx) {
        const C = window.AudioContext || window.webkitAudioContext
        if (!C) return
        const c = (this.ctx = new C()),
          buf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate)
        const a = buf.getChannelData(0)
        for (let i = 0; i < a.length; i++) a[i] = Math.random() - 0.5
        const noise = c.createBufferSource()
        noise.buffer = buf
        noise.loop = true
        const filter = c.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.value = 850
        const level = (this.level = c.createGain())
        level.gain.value = 0
        noise.connect(filter).connect(level).connect(c.destination)
        noise.start()
      }
      this.ctx.resume().catch(() => {})
    } catch {}
    this.update()
  }
  tick(wet, outside) {
    this.wet = wet
    this.outside = outside
    if (this.ctx)
      this.level.gain.setTargetAtTime(
        !this.muted && this.ambient ? (wet ? 0.081 : outside ? 0.028 : 0.008) : 0,
        this.ctx.currentTime,
        0.26,
      )
  }
  update() {
    if (this.muted || !this.music || document.hidden) this.loop.pause()
    else this.loop.play().catch(() => {})
    this.tick(this.wet, this.outside)
  }
  exit() {
    this.loop.pause()
    this.ctx?.suspend().catch(() => {})
  }
  tone(kind = 'click') {
    const ctx = this.ctx
    if (!ctx || this.muted) return
    try {
      const s = ctx.createOscillator(),
        g = ctx.createGain(),
        t = ctx.currentTime
      const [p, q, d] = {
        open: [230, 95, 0.18],
        boat: [190, 153, 0.54],
        click: [490, 250, 0.044],
        msg: [570, 800, 0.15],
        walk: [133, 73, 0.05],
      }[kind] || [260, 122, 0.06]
      s.frequency.setValueAtTime(p, t)
      s.frequency.exponentialRampToValueAtTime(q, t + d)
      g.gain.setValueAtTime(0.0001, t)
      g.gain.linearRampToValueAtTime(kind === 'walk' ? 0.017 : 0.049, t + 0.009)
      g.gain.exponentialRampToValueAtTime(0.0001, t + d)
      s.connect(g).connect(ctx.destination)
      s.start(t)
      s.stop(t + d + 0.006)
    } catch {}
  }
}

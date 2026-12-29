import * as T from 'three'
import { windowWeather } from './weather.js'
import { roomPose, interiorPitch, interiorPoint } from './room-camera.js'
import { colors } from './catalog.js'
import { roomTheme } from './residence.js'
import { Batch, PI, tau, v3, group, dispose, halo, pool, randomGen } from './shapes.js'
import { loft, setBayWindow, skyTexture } from './habitat.js'
import { harbor, house, sea } from './harbor.js'
import { prepareActivity, perform, takeSeat } from './perform.js'
import { bakery } from './collection.js'
import { meetingNow } from './cross.js'
import { decorate, devicePicture } from './decor.js'
import { makePerson, animatePerson, kitty } from './people.js'
import { mod, clamp, climate, dayPhase, mix, isSleeping, personName } from './sim.js'

import {
  portLayout,
  interiors,
  pathTo,
  pointNear,
  free,
  sideAt,
  homeStart,
  waterEnd,
  size,
} from './layout.js'

export const heroStyle = () => ({ coat: 0, skin: 0, hair: 0, i: -1 })
const insideHome = ['other', 'neighbor']
const district = new Set(['town', 'bay', 'radio', 'museum', 'cafe', 'library', 'workshop', 'park', 'hill'])
const glowPower = { night: 0.17, dusk: 0.51, dawn: 0.7, day: 1 }
const sq = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const keyOf = (p) => [p.g.position.x, p.g.position.z]
const onlyNear = (x, z, xx, zz) => Math.hypot(x - xx, z - zz)
const weatherPieces = 450
function skySpecks(stage) {
  const points = new Float32Array(weatherPieces * 3),
    rnd = randomGen(298)
  for (let i = 0; i < points.length; i += 3) {
    points[i] = rnd() * 44 - 22
    points[i + 1] = rnd() * 14 - 0.4
    points[i + 2] = rnd() * 37 - 19
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(points, 3))
  const m = new T.PointsMaterial({
    color: 0xffd985,
    size: 0.059,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  })
  const s = new T.Points(geo, m)
  stage.world.add(s)
  stage.weather = s
}
export class Stage {
  constructor(canvas, handlers) {
    this.canvas = canvas
    this.hooks = handlers
    this.canvas.tabIndex = 0
    this.scene3 = new T.Scene()
    this.camera = new T.PerspectiveCamera(32, 1, 0.1, 200)
    this.ray = new T.Raycaster()
    this.nd = new T.Vector2()
    this.ground = new T.Plane(v3(0, 1, 0), 0)
    this.mobile = innerWidth < 740
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    })
    if (gl) {
      this.renderer = new T.WebGLRenderer({
        canvas,
        context: gl,
        antialias: true,
        preserveDrawingBuffer: true,
      })
      this.renderer.shadowMap.enabled = true
      this.renderer.shadowMap.type = T.PCFSoftShadowMap
      this.renderer.shadowMap.autoUpdate = false
    } else this.ctx = canvas.getContext('2d')
    this.nextScene = null
    this.mode = 'orbit'
    this.quality = 'normal'
    this.yaw = 0.28
    this.pitch = 0.61
    this.zoom = 1
    this.animated = null
    this.frame = 0
    this.keys = new Set()
    this.wallNow = performance.now()
    this.goal = v3()
    this.pos = v3()
    this.active = false
    this.dirty = true
    this.mode2d = !gl
    this.input()
    this.resize()
  }
  resize() {
    const rect = this.canvas.getBoundingClientRect()
    this.vw = Math.round(rect.width || innerWidth)
    this.vh = Math.round(rect.height || innerHeight)
    this.mobile = this.vw < 740
    const factor =
      this.quality === 'smooth'
        ? 0.88
        : this.quality === 'max'
          ? Math.min(2, devicePixelRatio)
          : Math.min(this.mobile ? 1.46 : 1.5, devicePixelRatio)
    if (this.renderer) {
      this.renderer.setPixelRatio(factor)
      this.renderer.setSize(this.vw, this.vh, false)
    } else {
      this.canvas.width = this.vw
      this.canvas.height = this.vh
    }
    this.camera.aspect = this.vw / this.vh
    this.camera.updateProjectionMatrix()
    this.dirty = true
  }
  input() {
    const el = this.canvas
    let drag = null,
      lastPinch = 0
    const fingers = new Map()
    el.oncontextmenu = (e) => e.preventDefault()
    el.onpointerdown = (e) => {
      if (!this.active || this.hooks.busy()) return
      el.setPointerCapture(e.pointerId)
      el.focus({ preventScroll: true })
      fingers.set(e.pointerId, [e.clientX, e.clientY])
      if (fingers.size === 2) {
        lastPinch = sq(...fingers.values())
        drag = null
        return
      }
      if (fingers.size > 2) return
      const hit = this.pick(e.clientX, e.clientY)
      drag = {
        x: e.clientX,
        y: e.clientY,
        x0: e.clientX,
        y0: e.clientY,
        start: performance.now(),
        hit,
        mode: 'wait',
        pointer: e.pointerId,
        button: e.button,
      }
    }
    el.onpointermove = (e) => {
      if (!this.active || this.hooks.busy() || this.ferry) return
      if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY])
      if (fingers.size === 2) {
        const len = sq(...fingers.values())
        if (lastPinch > 1) this.adjust(len / lastPinch)
        lastPinch = len
        return
      }
      if (!drag || drag.pointer !== e.pointerId) {
        if (!e.buttons && e.pointerType === 'mouse') {
          const hovered = this.pick(e.clientX, e.clientY)
          this.hooks.hover(hovered?.o || null)
          el.style.cursor = hovered?.o ? 'pointer' : this.hooks.placing() ? 'copy' : 'grab'
        }
        return
      }
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y
      if (drag.mode === 'wait' && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 7) {
        drag.mode = this.hooks.placing() ? 'move' : 'orbit'
      }
      if (drag.mode === 'orbit') {
        this.hooks.hover(null)
        this.yaw -= dx * 0.008
        if (!this.open) this.pitch = interiorPitch(this.mode, this.pitch + dy * 0.005)
        else
          this.pitch =
            this.mode === 'eyes'
              ? clamp(this.pitch + dy * 0.005, -1.2, 1.2)
              : clamp(this.pitch + dy * 0.005, 0.19, 1.29)
        this.followId = null
        this.focusPoint = null
      } else if (drag.mode === 'move') this.hooks.moveItem(this.groundPoint(e.clientX, e.clientY), false)
      drag.x = e.clientX
      drag.y = e.clientY
      this.dirty = true
    }
    const done = (e) => {
      fingers.delete(e.pointerId)
      if (!drag || drag.pointer !== e.pointerId) return
      const d = drag
      drag = null
      if (!this.active || e.type === 'pointercancel' || this.hooks.busy() || this.ferry) return
      if (this.hooks.placing()) return this.hooks.moveItem(this.groundPoint(e.clientX, e.clientY), true)
      if (d.mode === 'wait') {
        const hit = this.pick(e.clientX, e.clientY)
        const long = e.button === 2 || performance.now() - d.start >= 430
        if (hit?.o) this.hooks.select(hit.o, long, e.clientX, e.clientY)
        else if (this.mode === 'eyes' || this.mode === 'trail') {
          this.yaw -= (e.clientX / this.vw - 0.5) * 0.72
          if (hit?.point) this.walkTo(hit.point)
        } else if (hit?.point) this.walkTo(hit.point)
      }
    }
    el.onpointerup = done
    el.onpointercancel = done
    el.onpointerleave = () => this.hooks.hover(null)
    el.onwheel = (e) => {
      e.preventDefault()
      this.adjust(Math.exp(-e.deltaY * 0.0014))
    }
    el.ondblclick = (e) => e.preventDefault()
  }
  adjust(a) {
    this.zoom = clamp(this.zoom * a, 0.43, 3.2)
    this.dirty = true
  }
  rotate(n) {
    this.yaw += n * 0.43
    this.dirty = true
  }
  view(mode = 'orbit') {
    this.mode = mode
    this.zoom = 1
    this.focusPoint = null
    this.followId = null
    this.hooks.hover(null)
    this.pitch =
      mode === 'eyes' ? 0.054 : mode === 'above' ? 1.12 : mode === 'trail' ? 0.295 : this.open ? 0.871 : 0.571
    if (!this.open)
      this.pitch = mode === 'above' ? 1.3 : mode === 'eyes' ? 0.026 : mode === 'trail' ? 0.17 : 0.334
    this.snapCamera = true
    this.turnSide = 1
    const inside = !this.open
    this.yaw =
      mode === 'eyes' || mode === 'trail'
        ? inside
          ? Math.atan2(this.me?.g.position.x || 0, (this.me?.g.position.z || 0) + 4.5)
          : (this.me?.dir ?? PI) + PI
        : this.open
          ? -0.13
          : mode === 'above'
            ? this.vw < this.vh
              ? PI / 2
              : 0
            : 0.109
    if (['eyes', 'trail'].includes(mode) && inside && this.me) this.me.dir = this.yaw + PI
    this.camera.fov = mode === 'eyes' ? 67 : mode === 'trail' ? 47 : 32
    this.camera.updateProjectionMatrix()
    this.pan = [0, 0]
    this.dirty = true
  }
  clear() {
    if (this.world) dispose(this.world)
    this.world = new T.Group()
    this.scene3.add(this.world)
    this.ceiling = null
    this.paneWeather = null
    this.obstacles = []
    this.placement = null
    this.actors = []
    this.objects = []
    this.roofs = []
    this.windows = []
    this.walls = []
    this.water = null
    this.weather = null
    this.ride = null
    this.mini = null
    this.fish = []
    this.submerged = false
    this.mooring = null
    this.hourHand = null
    this.minuteHand = null
    this.cat = null
    this.focusPoint = null
    this.followId = null
    this.ferry = null
    this.walkGoal = null
    this.nextScene = null
    this.hovered = null
    this.path = []
    this.after = null
    this.mouse = null
    this.bubbleAt = -1
    this.skip = 0
    this.dirty = true
  }
  build(w, scene = 'home', host = 0, at = null, style = heroStyle(), preserve = false) {
    this.w = w
    this.key = dayPhase(w)
    this.clear()
    this.open = scene === 'town'
    this.zone = scene
    this.host = host
    this.active = true
    const g = this.world
    this.layout = this.open
      ? portLayout(w.people[w.dest]?.name + '的家')
      : interiors(w, scene, host, this.hooks.guest())
    const where = at || (this.open ? [-9.34, -1.59] : homeStart)
    let start = free(this.layout, this.open, ...where, 0.137)
      ? where
      : pointNear(this.layout, this.open, where, { x: where[0], z: where[1] }, 0.4)
    if (!start) start = this.open ? [-9.34, -1.59] : homeStart
    this.posArr = [...start]
    const resident = w.people[host] || w.people[0]
    const locale = { library: 4, museum: 7, workshop: 0, radio: 3, cafe: 6, hill: 1, park: 2 }
    const theme = this.hooks.guest() ? resident.coat : (locale[scene] ?? 0)
    const chestType = (x) =>
      /船/.test(x)
        ? 0
        : /钟|齿轮/.test(x)
          ? 5
          : /种子|薄荷/.test(x)
            ? 2
            : /面包/.test(x)
              ? 6
              : /片|图/.test(x)
                ? 7
                : 3
    const guest = this.hooks.guest()
    this.config = {
      scene,
      coat: colors[guest ? resident.coat : style.coat],
      issue: w.news[0],
      wallPrint: guest ? roomTheme(resident).theme : (locale[scene] ?? w.print ?? w.library?.[0]?.theme ?? 0),
      hasMail: (w.letters || []).some((x) => !x.read && x.delivery <= w.min),
      display: guest ? roomTheme(resident).theme : (locale[scene] ?? w.library?.[0]?.theme ?? 0),
      stored: guest ? resident.joins.length : w.placed.length,
      chestType: chestType(guest ? resident.joins[0]?.item || '' : w.placed[0] || ''),
      lit: scene === 'home' ? w.lights : w.lamps?.[scene] !== false,
      theme,
      accent: [0x237c80, 0x32679a, 0x45865f, 0xc54c48, 0x88548a, 0xd59139, 0x425d98, 0x875441][theme],
    }
    if (this.renderer) {
      this.scene3.background = this.open ? skyTexture(this.key) : new T.Color(0x253241)
      this.scene3.fog = new T.FogExp2(0x677f98, 0.012)
      const hemi = new T.HemisphereLight(0xffecd4, 0xb79a99, 1.66)
      g.add(hemi)
      this.hemi = hemi
      const sun = new T.DirectionalLight(0xffe1b3, 2.03)
      sun.position.set(6, 15, 8)
      sun.castShadow = true
      sun.shadow.mapSize.set(this.mobile ? 1024 : 2048, this.mobile ? 1024 : 2048)
      const a = this.open ? 19 : 10
      Object.assign(sun.shadow.camera, { left: -a, right: a, top: a, bottom: -a, near: 0.5, far: 65 })
      sun.shadow.camera.updateProjectionMatrix()
      sun.shadow.normalBias = 0.024
      sun.shadow.bias = -0.00048
      sun.shadow.radius = 2.4
      g.add(sun)
      this.sun = sun
      if (this.open) sea(g, this)
      if (this.open) harbor(g, w, this)
      else {
        loft(g, scene, w, theme, this)
        if (scene === 'cafe') bakery(g, this)
        if (scene === 'home' || scene === 'attic') {
          this.cat = kitty(g)
          this.cat.position.set(-1.68, 0.035, -0.45)
        }
      }
      for (const [j, o] of this.layout.entries())
        this.objects.push(this.open ? house(g, o, this, j) : decorate(g, o, this.config))
      if (this.windows.length) this.paneWeather = windowWeather(g, this.windows[0])
      this.weatherKey = null
      this.light(this.key)
      if (this.open) skySpecks(this)
      this.renderer.shadowMap.needsUpdate = true
    } else this.objects = this.layout.map((o) => ({ o, height: 1.4 }))
    this.obstacles = this.objects
      .filter(
        ({ o, height }) =>
          height >= 1.35 && !o.hanging && !['exit', 'back', 'passage', 'window', 'photo'].includes(o.id),
      )
      .map(({ o, height }) => {
        const [w, d] = size(o)
        return { x: o.x, z: o.z, h: height, halfX: w * 0.5, halfZ: d * 0.5 }
      })
    this.me = makePerson(g, style)
    this.me.g.position.set(start[0], 0.06, start[1])
    this.me.dir = PI * 0.14
    this.marker = pool(g, 0, 0, 0.671, 0.671, 0.93, 0.119, 0xffd76b, true)
    this.marker.visible = false
    this.syncPeople()
    this.view(preserve ? this.mode : 'orbit')
    this.placeCamera(1, true)
    this.updateUi()
    this.dirty = true
  }
  light(key) {
    if (!this.renderer) return
    const weather = climate(this.w),
      lightFactor = weather === '晴' ? 1 : weather === '多云' ? 0.89 : 0.71
    const s = glowPower[key] * lightFactor
    const underground = ['secret', 'tunnel'].includes(this.zone)
    this.scene3.background = this.open
      ? skyTexture(key, weather)
      : new T.Color(underground ? 0x142333 : 0x2f3742)
    setBayWindow(this, key, weather)
    this.climate = weather
    this.sun.intensity = (this.open ? 0.84 : 0.72) + 1.74 * s
    this.sun.color.set(key === 'night' ? 0x96b3eb : key === 'dusk' ? 0xffc28b : 0xffebcf)
    this.hemi.intensity = (this.open ? 1.37 : 1.56) + s * 0.62
    this.hemi.color.set(key === 'night' ? 0xb4cbff : key === 'day' ? 0xf6f9ff : 0xffe4d6)
    this.hemi.groundColor.set(!this.open ? 0xc49c94 : 0xc0c7c9)
    if (underground) {
      this.hemi.color.set(0x94bccb)
      this.sun.intensity = 0.541
      this.sun.color.set(0xbecade)
    }
    if (this.water) {
      this.water.uniforms.light.value = s
      this.water.uniforms.evening.value = 1 - s
    }
    this.key = key
  }
  previewPlacement(item, valid) {
    if (!this.renderer) {
      this.placement = { item, valid }
      return
    }
    if (!this.placement) {
      const b = new Batch(this.world)
      for (const k of [-1, 1]) {
        b.box(0, 0, k * 0.5, 1.025, 0.026, 0.034, 0xffffff)
        b.box(k * 0.5, 0, 0, 0.031, 0.026, 1.025, 0xffffff)
        for (const j of [-1, 1]) {
          b.box(k * 0.5, 0, j * 0.431, 0.06, 0.048, 0.174, 0xffffff)
          b.box(k * 0.431, 0, j * 0.5, 0.174, 0.048, 0.06, 0xffffff)
        }
      }
      const edges = (this.placement = b.finish({ flat: true }))
      edges.material.depthWrite = false
      edges.material.depthTest = false
      edges.renderOrder = 1200
    }
    const [w, d] = size(item)
    const shape = this.placement
    shape.position.set(item.x, 0.11, item.z)
    shape.scale.set(w + 0.19, 1, d + 0.19)
    shape.material.color.set(valid ? 0x9ff6c6 : 0xff7358)
  }
  adjustHour() {
    if (!this.active) return
    this.light(dayPhase(this.w))
    this.weatherKey = null
    this.syncPeople()
    this.dirty = true
    const tv = this.getObject('tv')?.screen
    if (tv) tv.material.map = devicePicture('tv', this.w.news[0])
  }
  syncPeople() {
    for (const a of this.actors) dispose(a.g)
    if (this.visitor) dispose(this.visitor.g)
    this.visitor = null
    this.actors = []
    const h = this.host
    const people = this.w.people
    let crowd = []
    if (this.open) {
      const eligible = people.filter((p) => district.has(p.place))
      crowd = [
        ...eligible.filter((p) => p.i === 0 || p.i === this.w.dest),
        ...eligible.filter((p) => p.i !== 0 && p.i !== this.w.dest),
      ].slice(0, this.mobile ? 12 : 21)
    } else if (insideHome.includes(this.zone)) {
      const a = people[h]
      if (a.place === this.zone) crowd = [a]
    } else if (this.zone === 'secret' && this.hooks.guest() && this.w.perm[h]?.secret) {
      const p = people[h]
      if (!isSleeping(p) && p.place === (h ? 'neighbor' : 'other')) crowd = [p]
    } else if (!['attic', 'secret', 'tunnel', 'home'].includes(this.zone)) {
      crowd = people
        .filter((p) => p.place === this.zone)
        .sort((a, b) => Number(b.i === this.w.dest) - Number(a.i === this.w.dest))
        .slice(0, 5)
    }
    const meeting = this.zone === 'cafe' ? meetingNow(this.w) : null
    if (meeting) {
      this.visitor = makePerson(this.world, meeting.guest)
      this.visitor.g.position.set(-4.068, 0.577, -2.138)
      this.visitor.dir = 1.48
      this.visitor.pose = 'sit'
      crowd = crowd.filter((p) => p.i !== 0 && p.i !== 1).slice(0, 2)
      crowd.unshift(people[0])
    }
    for (const p of crowd) {
      const a = makePerson(this.world, p, this.open ? 0.84 : 1)
      const idx = this.actors.length
      const t = this.open ? this.anchorFor(p) : null
      let pos = this.open
        ? [t[0], t[1]]
        : insideHome.includes(this.zone)
          ? isSleeping(p)
            ? [4.5, -2.3]
            : [-1.27, -1.56]
          : [-4 + 2 * (idx % 5), idx % 2 ? 1.35 : -0.56]
      if (meeting && !p.i) pos = [-2.139, -2.138]
      if (this.zone === 'secret') pos = [-1.1, -0.75]
      if (!free(this.layout, this.open, ...pos) && !isSleeping(p))
        pos = pointNear(this.layout, this.open, pos, { x: pos[0], z: pos[1] }, 0.42) || [0, 1]
      a.g.position.set(pos[0], 0.063, pos[1])
      a.walkOrigin = pos.slice()
      a.dir = (idx % 2 ? 1 : -1) * 0.42
      a.schedule = 1.6 + (mix(p.i, this.w.min) % 899) * 0.005
      if (isSleeping(p)) {
        a.pose = 'sleep'
        takeSeat(a, 'sleep')
      }
      if (meeting && !p.i) {
        a.schedule = Infinity
        a.dir = -1.32
        a.pose = 'sit'
        a.g.position.set(-2.139, 0.577, -2.138)
      }
      if (this.zone === 'secret') {
        a.schedule = Infinity
        a.dir = Math.PI * 0.21
      } else if (!meeting || p.i !== 0) prepareActivity(this, a, idx)
      this.actors.push(a)
    }
  }
  anchorFor(p) {
    const dest = this.layout.find((o) => o.id === p.place),
      k = p.i
    const pos = dest ? [dest.x, dest.z + dest.d / 2 + 0.9] : [-5, -1.4]
    const dx = (((k * 13) % 11) - 5) * 0.331
    if (dest?.id === 'bay') return [0.65 + (k % 3) * 0.36, 0.81 + (k % 4) * 0.437]
    const x = pos[0] + dx,
      z = pos[1] + ((k * 137) % 7) * 0.16
    if (free(this.layout, true, x, z)) return [x, z]
    return pointNear(this.layout, true, pos, { x, z }, 0.49) || pos
  }
  getObject(key) {
    return this.objects.find((x) => x.o.key === key)
  }
  posOf(o) {
    if (o.id === 'person') {
      const person = this.actors.find((a) => a.p.i === o.personId)
      if (person) return keyOf(person)
    }
    return [o.x, o.z]
  }
  forPerson(a) {
    return {
      id: 'person',
      key: 'i' + a.p.i,
      personId: a.p.i,
      label: personName(this.w, a.p.i),
      x: a.g.position.x,
      z: a.g.position.z,
      w: 0.56,
      d: 0.56,
    }
  }
  nearest() {
    const all = [...this.actors.map((a) => this.forPerson(a)), ...this.layout.filter((o) => o.id !== 'rug')]
    const [x, z] = keyOf(this.me)
    const distance = (a) =>
      Math.max(0, Math.hypot(x - a.x, z - a.z) - Math.max(a.w, a.d) * 0.38) + (a.id === 'rug' ? 1.37 : 0)
    if (!this.renderer || this.open || this.mode === 'above')
      return all.sort((a, b) => distance(a) - distance(b))[0]
    // Prefer the object the player can actually see. In particular the exit
    // behind them must never win just because its trigger is wide.
    let best = null,
      value = Infinity
    for (const o of all) {
      if (o.id === 'wallBooks') continue
      const height = o.hanging
        ? (o.low + o.high) / 2
        : o.id === 'person'
          ? 1.04
          : (this.getObject(o.key)?.height || 1) * 0.59
      const [px, py, off] = this.screen([o.x, height, o.z])
      if (off || px < 2 || px >= this.vw - 2 || py < 2 || py >= this.vh - 2) continue
      const dist = distance(o)
      const angle = Math.hypot((px / this.vw - 0.5) * 1.6, py / this.vh - 0.5)
      const penalty = o.id === 'person' ? -0.74 : o.id === 'window' ? 1.31 : 0
      const score = dist * 0.35 + angle * (this.mode === 'eyes' ? 5.76 : 3.26) + penalty
      if (score < value) {
        best = o
        value = score
      }
    }
    return best
  }
  screen(pos) {
    const pt = v3(...pos).project(this.camera)
    return [((pt.x + 1) * this.vw) / 2, ((1 - pt.y) * this.vh) / 2, pt.z > 1 || pt.z < -1]
  }
  groundPoint(x, y) {
    if (!this.renderer) return this.flatCoord(x, y)
    const r = this.canvas.getBoundingClientRect()
    this.nd.set(((x - r.left) / r.width) * 2 - 1, (-(y - r.top) / r.height) * 2 + 1)
    this.ray.setFromCamera(this.nd, this.camera)
    const pt = this.ray.ray.intersectPlane(this.ground, v3())
    return pt ? [pt.x, pt.z] : null
  }
  pick(x, y) {
    if (!this.me) return null
    const point = this.groundPoint(x, y)
    if (!this.renderer) return this.flatPick(x, y, point)
    const ray = this.ray.ray
    let best = Infinity,
      n = null
    function test(o, lo, hi, penalty = 0) {
      const target = ray.intersectBox(new T.Box3(lo, hi), v3())
      if (!target) return
      const d = target.distanceTo(ray.origin) + penalty
      if (d < best) {
        best = d
        n = o
      }
    }
    for (const a of this.actors) {
      const [i, k] = keyOf(a)
      test(this.forPerson(a), v3(i - 0.393, 0.04, k - 0.33), v3(i + 0.39, 1.97, k + 0.34), -0.56)
    }
    if (this.visitor) {
      test(
        { id: 'visitor', key: 'visitor', x: -4.32, z: -2.16, label: '来访的分身', w: 0.4, d: 0.4 },
        v3(-4.74, 0, -2.49),
        v3(-3.95, 2, -1.86),
      )
    }
    for (const { o, height } of this.objects) {
      const [w, d] = size(o)
      const lo = o.hanging ? o.low : o.id === 'window' ? 1.53 : o.id === 'photo' ? 1.36 : 0
      const hw = w / 2 + 0.047,
        hd = o.id === 'back' || o.id === 'exit' ? 0.474 : d / 2 + 0.062
      test(o, v3(o.x - hw, lo, o.z - hd), v3(o.x + hw, height, o.z + hd), o.id === 'rug' ? 9 : 0)
    }
    return n?.id === 'rug' && !this.hooks.placing() ? { o: null, point } : { o: n, point }
  }
  walkTo(to, cb = null) {
    if (!to || !this.me || this.ferry) return
    const origin = keyOf(this.me)
    if (this.open && sideAt(origin[0]) !== sideAt(to[0])) return this.crossWater(to, cb)
    const path = pathTo(this.layout, this.open, origin, to)
    if (!path) {
      this.hooks.note('那里走不过去，换个落脚点。')
      return false
    }
    this.followId = null
    this.me.pose = ''
    this.path = path
    this.after = cb
    this.marker.position.set(...[to[0], 0.112, to[1]])
    this.marker.visible = !!path.length
    if (!path.length) {
      this.after = null
      cb?.()
    }
    return true
  }
  approach(o, cb) {
    if (!o) return
    if (o.hanging) {
      cb?.()
      return
    }
    const [x, z] = this.posOf(o)
    const oc = { ...o, x, z }
    const to = pointNear(this.layout, this.open, keyOf(this.me), oc, this.open ? 0.79 : 0.56)
    if (!to) return this.hooks.note('找不到通路，试试从另一侧靠近。')
    this.walkTo(to, () => {
      if (o.id === 'person' && !this.actors.some((a) => a.p.i === o.personId))
        return this.hooks.note('对方刚刚去了别处。')
      this.me.dir = Math.atan2(x - this.me.g.position.x, z - this.me.g.position.z)
      cb()
    })
  }
  crossWater(to, cb) {
    const from = sideAt(this.me.g.position.x),
      toX = waterEnd[1 - from]
    this.walkTo(waterEnd[from], () => {
      this.ferry = { from, to, goal: toX, cb, at: 0 }
      this.hooks.tone('boat')
      this.hooks.note(from ? '回声港快到了。' : '渡船驶向对岸。')
    })
  }
  openPassage(kind, fn) {
    const door = this.getObject(kind)
    if (!door?.g || !this.renderer || this.hooks.reduced()) {
      fn()
      return
    }
    const x = door.g.position.x,
      z = door.g.position.z
    const scene = group(this.world, x, 0, z, door.g.rotation.y)
    const light = new Batch(scene)
    const bed = kind === 'bed'
    if (!bed) {
      light.box(0, 1.34, -0.34, 1.96, 2.59, 0.072, 0x1d393e)
      for (let j = 0; j < 6; j++)
        light.box(0, 0.11 + j * 0.141, 0.04 - j * 0.057, 1.81 - j * 0.12, 0.063, 0.19, 0xb6d6a2)
      for (let d of [-1, 1]) light.box(0.989 * d, 1.349, -0.291, 0.023, 2.592, 0.033, 0xfec063)
      halo(scene, 0, 1, -0.23, 2.54, 0x5edbe5, 0.68)
    } else {
      light.box(0, 0.026, 0, 1.59, 0.071, 2.62, 0x152338)
      for (let j = 0; j < 7; j++) light.box(0, 0.061, 1.21 - j * 0.313, 1.291, 0.041, 0.115, 0xd4984c)
    }
    light.finish({ flat: true })
    this.nextScene = { t: 0, kind, door, fn, x, z }
  }
  lookAtObject(o, cb) {
    if (!this.renderer || this.hooks.reduced()) return cb()
    const v = this.getObject(o.key)
    if (!v) return cb()
    const to = v.g.localToWorld(v3(0, v.height * 0.78, 2.56))
    if (!this.open) to.set(...interiorPoint(to.x, to.y, to.z))
    this.focusPoint = {
      from: this.camera.position.clone(),
      target: v.g.localToWorld(v3(0, v.height * 0.69, 0)),
      to,
      t: 0,
      cb,
    }
  }
  unFocus() {
    this.focusPoint = null
    this.dirty = true
  }
  placeCamera(delta, force = false) {
    const player = this.me.g.position
    let target =
      this.followId == null ? player : this.actors.find((a) => a.p.i === this.followId)?.g.position || player
    const { yaw, pitch } = this,
      dir = v3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
    const aspect = this.camera.aspect
    const open = this.open
    let dist,
      aim = v3()
    if (!this.open) {
      const pose = roomPose({
        target: target.toArray(),
        yaw,
        pitch,
        zoom: this.zoom,
        aspect,
        mode: this.mode,
        items: this.obstacles,
        turn: this.turnSide,
      })
      this.turnSide = pose.turn ?? this.turnSide
      const k =
        force || this.snapCamera || this.hooks.reduced() || this.mode === 'eyes' || this.mode === 'above'
          ? 1
          : 1 - Math.exp(-0.013 * delta)
      this.snapCamera = false
      this.pos.lerp(v3(...pose.eye), k)
      this.goal.lerp(v3(...pose.look), k)
      this.camera.position.copy(this.pos)
      aim.copy(this.goal)
      this.me.g.visible = this.mode !== 'eyes' && !this.hooks.watch()
      if (this.ceiling) this.ceiling.visible = this.mode !== 'above'
      if (this.camera.fov !== pose.fov) {
        this.camera.fov = pose.fov
        this.camera.updateProjectionMatrix()
      }
    } else if (this.mode === 'eyes') {
      const eye = target.clone().add(v3(0, 1.5, 0))
      this.camera.position.copy(eye)
      aim.copy(eye).sub(dir)
      this.me.g.visible = false
    } else {
      this.me.g.visible = !(this.hooks.watch() && insideHome.includes(this.zone))
      if (this.mode === 'trail') {
        dist = 6.42 / this.zoom
        aim.set(target.x, 1.03, target.z)
      } else {
        const high = this.mode === 'above'
        const wide = high ? (open ? 19.5 : 8.13) : open ? 12.12 : 9.45
        const long = high ? (open ? 13 : 6.51) : open ? 9.08 : 6.99
        const d = Math.max(wide / aspect, long) / 0.291
        dist = (this.mobile ? Math.min(d, open ? 43 : 32) : d) / this.zoom
        const follow = this.followId != null || (open && !high) || this.mobile || this.zoom > 1.29
        const off = this.pan || [0, 0]
        const ratio = follow ? (open || this.followId != null || this.zoom > 1.29 ? 1 : 0.79) : 0
        const portX =
          open && !this.mobile && this.zoom <= 1.29 && this.followId == null
            ? clamp(target.x, -6.4, 9.5)
            : target.x
        aim.set(portX * ratio + off[0], open ? 0.72 : 0.84, (follow ? target.z * ratio : 0.16) + off[1])
      }
      const want = aim.clone().addScaledVector(dir, dist)
      const k = force || this.hooks.reduced() ? 1 : 1 - Math.exp(-delta * 0.011)
      this.pos.lerp(want, k)
      this.goal.lerp(aim, k)
      this.camera.position.copy(this.pos)
      aim.copy(this.goal)
    }
    const f = this.focusPoint
    if (f) {
      f.t = clamp(f.t + delta / 586, 0, 1)
      const k = f.t * f.t * (3 - 2 * f.t)
      this.camera.position.lerpVectors(f.from, f.to, k)
      aim.lerp(f.target, k)
      if (f.t >= 1 && f.cb) {
        const fn = f.cb
        f.cb = null
        fn()
      }
    }
    this.camera.lookAt(aim)
    this.camera.updateMatrixWorld()
    if (this.mode === 'eyes' || this.hooks.watch()) this.me.g.visible = false
    if (!this.renderer) return
    if (this.open) {
      this.me.s.material.depthTest = false
      this.me.s.renderOrder = 111
    }
    // Every wall stays in place. A floor plan lifts the ceiling only.
    for (const a of this.roofs) {
      const near = onlyNear(target.x, target.z, a.x, a.z)
      a.g.visible = near > 2.61 || this.mode === 'above'
    }
  }
  move(a, points, delta, speed) {
    const curr = a.g.position
    const [tx, tz] = points[0],
      dx = tx - curr.x,
      dz = tz - curr.z,
      d = Math.hypot(dx, dz)
    a.dir = Math.atan2(dx, dz)
    a.walking = true
    if (d < speed * delta) {
      curr.x = tx
      curr.z = tz
      points.shift()
    } else {
      curr.x += (dx * speed * delta) / d
      curr.z += (dz * speed * delta) / d
    }
  }
  update(delta, axes = [0, 0]) {
    if (!this.me || !this.active) return
    const a = this.me,
      p = a.g.position
    a.walking = false
    if (this.ferry) {
      const ride = this.ferry
      ride.at += delta
      const t = clamp(ride.at / (this.hooks.reduced() ? 100 : 1640), 0, 1)
      p.x = waterEnd[ride.from][0] + (ride.goal[0] - waterEnd[ride.from][0]) * t
      p.z = ride.goal[1]
      p.y = 0.145 + Math.sin(t * PI) * 0.136
      if (this.ride) this.ride.position.x = p.x
      if (t >= 1) {
        this.ferry = null
        p.y = 0.062
        this.walkTo(ride.to, ride.cb)
      }
    } else if (!this.hooks.busy()) {
      const k = this.keys
      let dx = Number(k.has('d') || k.has('arrowright')) - Number(k.has('a') || k.has('arrowleft')) + axes[0]
      let dz = Number(k.has('s') || k.has('arrowdown')) - Number(k.has('w') || k.has('arrowup')) + axes[1]
      if (k.has('q') || k.has('e')) {
        this.yaw += delta * 0.00182 * (k.has('e') ? 1 : -1)
        this.hooks.hover(null)
      }
      if (Math.hypot(dx, dz) > 0.064) {
        this.hooks.hover(null)
        a.pose = ''
        this.path = []
        this.marker.visible = false
        this.after = null
        this.followId = null
        const bearing =
          !this.open && this.mode !== 'above' && this.mode !== 'eyes'
            ? Math.atan2(this.pos.x - this.goal.x, this.pos.z - this.goal.z)
            : this.yaw
        const a0 = Math.atan2(dx, dz) + bearing
        if (this.open && this.mode === 'above' && this.hooks.watch()) {
          this.pan[0] = clamp(this.pan[0] + Math.sin(a0) * delta * 0.009, -23, 23)
          this.pan[1] = clamp(this.pan[1] + Math.cos(a0) * delta * 0.009, -16, 16)
        } else {
          a.dir = a0
          const gain = delta * (this.open ? 0.0058 : 0.0041) * (k.has('shift') ? 1.68 : 1)
          const x = p.x + Math.sin(a0) * gain,
            z = p.z + Math.cos(a0) * gain
          if (free(this.layout, this.open, x, p.z, 0.215)) p.x = x
          if (free(this.layout, this.open, p.x, z, 0.215)) p.z = z
          a.walking = true
        }
      } else if (this.path.length) {
        this.move(a, this.path, delta, this.open ? 0.0094 : 0.00629)
        if (this.path.length === 0) {
          this.marker.visible = false
          const fn = this.after
          this.after = null
          fn?.()
        }
      }
    }
    for (const npc of this.actors) {
      npc.walking = false
      if (npc.pose === 'sleep' || this.hooks.busy() || this.hooks.reduced()) continue
      npc.schedule -= delta * 0.001
      if (npc.schedule < 0 && !npc.target.length) {
        const [x, z] = npc.walkOrigin
        const nx = x + (Math.random() - 0.5) * (this.open ? 3.12 : 4.25),
          nz = z + (Math.random() - 0.5) * 2.33
        if (free(this.layout, this.open, nx, nz) && (!this.open || sideAt(nx) === sideAt(x)))
          npc.target = pathTo(this.layout, this.open, keyOf(npc), [nx, nz]) || []
        npc.schedule = 3 + Math.random() * 5.3
      }
      if (npc.target.length) this.move(npc, npc.target, delta, 0.00146)
    }
  }
  updateUi() {
    this.hooks.ui?.(this)
  }
  draw(time, delta, axes) {
    if (!this.active || !this.me) return
    this.update(delta, axes)
    this.placeCamera(delta)
    if (this.nextScene) {
      const n = this.nextScene
      n.t += delta
      const m = 1 - (1 - clamp(n.t / 642, 0, 1)) ** 3
      if (n.kind === 'bed') {
        n.door.g.position.y = 1.234 * m
        n.door.g.rotation.x = -0.605 * m
      } else n.door.g.position.x = n.x + 1.89 * m
      this.renderer.shadowMap.needsUpdate = true
      if (n.t >= 825) {
        this.nextScene = null
        n.fn()
        return
      }
    }
    const t = this.hooks.reduced() ? 1800 : time
    if (this.visitor) animatePerson(this.visitor, t, delta, this.yaw)
    for (const a of [this.me, ...this.actors]) {
      perform(a, t, this.yaw, this.hooks.reduced())
      animatePerson(a, t, delta, this.yaw)
    }
    if (this.renderer) {
      for (const [p, k, y, vel] of this.fish) {
        const x = Math.sin(t * 0.00045 * vel + k)
        p.position.set(3.21 * x - 0.29, y + 0.1 * Math.cos(t * 0.001 + k), -4.036)
        p.rotation.y = Math.cos(t * 0.00045 * vel + k) > 0 ? 0 : PI
      }
      if (this.mooring) this.mooring.position.y = -1.252 + Math.sin(t * 0.0024) * 0.043
      if (this.hourHand) this.hourHand.rotation.z = (-tau * this.w.min) / 720
      if (this.minuteHand) this.minuteHand.rotation.z = (-tau * this.w.min) / 60
      if (this.mini) this.mini.position.y = -0.55 + Math.sin(t * 0.0027) * 0.046
      if (this.ride) this.ride.position.y = -0.331 + Math.sin(t * 0.00257) * 0.036
      if (this.cat) {
        this.cat.position.y = 0.043 + Math.sin(t * 0.003) * 0.018
        this.cat.scale.x = Math.sin(t * 0.0006) >= 0 ? 1.02 : -1.02
      }
      if (this.water) this.water.uniforms.time.value = t * 0.001
      const weather = this.climate,
        wet = weather === '微雨' || weather === '飘雪'
      this.paneWeather?.(t, weather)
      if (this.weather && this.weatherKey !== weather) {
        this.weather.visible = this.open && (wet || this.key === 'night' || this.key === 'dusk')
        this.weather.material.color.set(wet ? 0xe5f9ff : 0xffde83)
        this.weather.material.size = weather === '飘雪' ? 0.104 : wet ? 0.043 : 0.066
        this.scene3.fog.density = weather === '薄雾' && this.open ? 0.022 : 0.009
        this.weatherKey = weather
      }
      if (this.weather?.visible) {
        const arr = this.weather.geometry.attributes.position
        for (let i = 0; i < weatherPieces; i++) {
          const k = i * 3 + 1
          arr.array[k] = wet
            ? mod(13 - (i * 2.53 + t * (weather === '微雨' ? 0.014 : 0.0017)), 13)
            : 1.1 + 1.7 * Math.sin(i * 9.48 + t * 0.0018)
        }
        arr.needsUpdate = true
      }
      this.renderer.render(this.scene3, this.camera)
    } else this.drawFlat(t)
    this.frame++
    this.updateUi()
  }
  shutdown() {
    if (this.world) dispose(this.world)
    this.world = null
    this.active = false
    this.me = null
    this.keys.clear()
  }
}

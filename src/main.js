import { Stage } from './stage.js'
import './flat.js'
import { esc as e, $, $$, ic, b, mini, val, data, take, download, kbd } from './bits.js'

import {
  unreadDm,
  markChat,
  hm,
  dayPhase,
  season,
  dateAt,
  climate,
  personName,
  visit,
  remember,
  advance,
  stepName,
  mod,
  clamp,
} from './sim.js'
import { parseSave, openTime, save, serialize } from './storage.js'
import {
  interiors,
  movable,
  canPlace,
  setFurniture,
  pointNear,
  homeStart,
  portLayout,
  free,
} from './layout.js'
import { meetingNow, crossUI, crossActions } from './cross.js'
import { letterActions, letterViews } from './postoffice.js'
import { unopened } from './letters.js'
import { pieceActions, pieceScreens } from './workshop.js'
import { AudioDeck } from './audio.js'
import { cover, face, portalScreens, portalActions, slots } from './portal.js'
import { networkScreens, networkActions } from './network.js'
import { deskScreens, deskActions, clockText } from './desk.js'
import { islandScreens, islandActions, locationName, useName, runThing } from './island.js'
const screens = {
  ...letterViews,
  ...pieceScreens,
  ...crossUI,
  ...islandScreens,
  ...portalScreens,
  ...networkScreens,
  ...deskScreens,
}
const actions = {
  ...letterActions,
  ...pieceActions,
  ...crossActions,
  ...islandActions,
  ...portalActions,
  ...networkActions,
  ...deskActions,
}
const activeOnly = new Set(
  'counterBuy seedNow waterNow reapNow keepLetter mailSend meetNow cafeTopic follow say reply like publish saveLook markTask dropTask setSpeed lock deposit takeBack giftNow askSecret enter fork saveText newTask startStudy createCard okCard againCard newPuzzle hitGame collectPiece makeRivet craft addMemo buy earn abortStudy importWork resetHouse localText photoShot discardStudy removePhoto'.split(
    ' ',
  ),
)
const root = document.body
const byId = (id) => document.getElementById(id)
const pop = $('#sheet')
const spot = () => document.activeElement?.matches('input,select,textarea,[contenteditable]')
const conf = 'self.ui.v4'
const normAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const hideWheel = () => {
  byId('wheel').hidden = true
}
function textAt(id, t) {
  const a = byId(id)
  if (a && a.textContent !== t) a.textContent = t
}
const identity = () => ({ i: -1, coat: 0, skin: 0, hair: 0 })

class Island {
  constructor() {
    try {
      this.options = JSON.parse(localStorage.getItem(conf) || '{}') || {}
    } catch {
      this.options = {}
    }
    this.audio = new AudioDeck(this.options)
    this.reduced = this.options.reduced ?? matchMedia('(prefers-reduced-motion:reduce)').matches
    this.labels = this.options.labels ?? false
    this.r = null
    this.zone = 'home'
    this.queue = []
    this.moving = null
    this.host = 0
    this.guest = false
    this.storyIndex = 0
    this.autoplay = false
    this.hovered = null
    this.studySession = null
    this.reading = false
    this.unsaved = false
    this.axes = [0, 0]
    this.lastTap = 0
    this.lastSave = 0
    this.meter = 0
    this.timer = 0
    this.saveLabel = '本机'
    this.bind()
    cover(this)
  }
  get w() {
    return this.r?.lines[this.r.index]
  }
  get top() {
    return this.queue.at(-1) || { key: '', value: '' }
  }
  get readOnly() {
    return this.w?.locked || this.watch
  }
  get busy() {
    return pop.open || !byId('wheel').hidden || !!this.transition
  }
  preferences() {
    try {
      localStorage.setItem(
        conf,
        JSON.stringify({
          ...this.options,
          muted: this.audio.muted,
          music: this.audio.music,
          ambient: this.audio.ambient,
        }),
      )
    } catch {}
  }
  clearTemp() {
    this.studySession = null
    if (this.documentUrl) URL.revokeObjectURL(this.documentUrl)
    this.documentFile = null
    this.documentUrl = null
    this.tempNote = null
    this.unsaved = false
    this.newCard = null
    this.noteTitle = ''
    this.audio.tick(false, false)
    this.feedLimit = 14
    this.preview = null
    this.candidate = null
    this.trackPage = 0
    this.autoplay = false
    this.storyIndex = 0
  }
  start(r, fresh) {
    this.dismiss()
    this.clearTemp()
    this.r = r
    this.guest = false
    this.watch = this.w.locked
    if (!this.w.look) this.w.look = identity()
    const last = this.w.min
    const x = fresh ? { used: 0 } : openTime(r)
    this.meter = 0
    this.lastSave = Date.now()
    this.lastClock = performance.now()
    byId('room').hidden = false
    byId('hud').hidden = false
    if (!this.stage) {
      const stage = (this.stage = new Stage(byId('room'), {
        busy: () => this.busy,
        guest: () => this.guest,
        watch: () => this.watch,
        reduced: () => this.reduced,
        select: (...x) => this.select(...x),
        moveItem: (...x) => this.moveItem(...x),
        placing: () => !!this.moving,
        hover: (o) => this.hover(o),
        tone: (k) => this.audio.tone(k),
        ui: (s) => this.overlay(s),
        note: (m) => this.note(m),
      }))
      stage.quality = this.options.quality || 'normal'
      requestAnimationFrame((t) => this.render(t))
    }
    this.stage.resize()
    this.audio.start()
    root.dataset.live = '1'
    byId('title').hidden = true
    this.restoreStep()
    this.persist()
    if (slots.temporary) this.note('关页前请导出存档。')
    if (x.used >= 60) this.openRecap(x, last)
    else if (this.stage.mode2d) this.note('当前使用平面视图。')
  }
  lineChange(f) {
    this.rememberStep()
    this.dismiss()
    this.clearTemp()
    f()
    const w = this.w
    this.guest = false
    this.watch = w.locked
    if (!w.look) w.look = identity()
    this.restoreStep()
    this.persist()
    this.note('抵达' + w.name + '岛 · ' + stepName(w))
  }
  rememberStep() {
    const s = this.stage,
      w = this.w
    if (!s?.active || s.w !== w || this.watch || s.ferry || this.moving || this.guest) return
    const m = s.me.g.position
    w.step = {
      zone: this.zone,
      x: m.x,
      z: m.z,
      zoom: s.zoom,
      mode: s.mode,
      yaw: normAngle(s.yaw),
      pitch: s.pitch,
    }
  }
  restoreStep() {
    const w = this.w
    if (w.locked) {
      this.enter('town')
      this.stage.view('above')
      this.setPins()
      return
    }
    const p = w.step
    if (!p) {
      this.enter('home')
      return
    }
    this.enter(p.zone, 0, [p.x, p.z])
    this.stage.view(p.mode)
    this.stage.zoom = p.zoom
    this.stage.yaw = p.yaw
    this.stage.pitch = p.pitch
    this.stage.placeCamera(1, true)
    this.setPins()
  }
  persist() {
    if (!this.r) return false
    this.rememberStep()
    try {
      save(this.r, slots.get(this.w.cp.sample))
      this.warned = false
      this.saveFailed = false
      this.lastSave = Date.now()
      this.saveLabel = slots.temporary
        ? '临时游玩，关页前请导出存档。'
        : '已保存　' + new Date().toLocaleTimeString('zh-CN', { hour12: false })
      return true
    } catch (err) {
      this.saveFailed = true
      let warn = String(err.message || err)
      this.saveLabel = /存档|窗口/.test(warn) ? warn : '未能保存到浏览器，请导出存档。'
      if (!this.warned) {
        this.warned = true
        this.note(this.saveLabel)
      }
      return false
    }
  }
  mutate(fn) {
    if (this.readOnly) throw new Error('观察中，回到 Myself 才能操作。')
    const out = fn(this.w)
    this.persist()
    this.updateClock()
    return out
  }
  note(message) {
    const el = byId('toast')
    el.textContent = String(message)
    el.hidden = false
    try {
      el.showPopover()
    } catch {}
    clearTimeout(this.toastTimer)
    this.toastTimer = setTimeout(() => {
      try {
        el.hidePopover()
      } catch {}
      el.hidden = true
    }, 2800)
  }
  show(key, value = '', fresh = false) {
    if (!Object.hasOwn(screens, key)) return
    this.stage?.keys.clear()
    hideWheel()
    this.hovered = null
    if (fresh) this.queue = []
    if (this.top.key === key && String(this.top.value) === String(value)) return this.refresh()
    if (key === 'track') this.trackPage = 0
    if (key === 'tv' || key === 'tuner') {
      this.storyIndex = 0
      this.autoplay = false
    }
    if (key === 'look') this.preview = { ...this.w.look }
    if (key === 'dm' && !this.readOnly) {
      markChat(this.w, Number(value))
      this.hud()
      this.persist()
    }
    if (key === 'editPaper') this.unsaved = false
    if (this.top.key === 'tv' || this.top.key === 'tuner') this.stopSpeech()
    this.queue.push({ key, value: String(value ?? '') })
    if (this.queue.length > 28) this.queue.shift()
    this.refresh(true)
  }
  replace(key, value = '') {
    this.queue.pop()
    this.show(key, value)
  }
  refresh(start = false) {
    clearTimeout(this.timer)
    if (!this.queue.length) return
    const { key, value } = this.top
    const screen = screens[key](this, value)
    const body = byId('sheetBody')
    const old = body.scrollTop
    pop.className = 'sheet ' + (screen.cls || '')
    pop.dataset.screen = key
    byId('sheetHeader').innerHTML =
      `<div class="leftHead">${this.queue.length > 1 && !screen.flat ? mini('back', '返回', 'back') : ''}<h2 id="sheetTitle">${e(screen.title)}</h2></div><div class="strip">${screen.bar || ''}${mini('close', '关闭', 'close')}</div>`
    body.innerHTML = screen.body || ''
    const foot = byId('sheetFoot')
    foot.innerHTML = screen.foot || ''
    foot.hidden = !screen.foot
    if (!pop.open) pop.showModal()
    body.scrollTop = start ? 0 : old
    screen.mounted?.()
    if (start && innerWidth > 800) $('[autofocus]', body)?.focus({ preventScroll: true })
  }
  dismiss() {
    clearTimeout(this.timer)
    this.stopSpeech()
    this.queue = []
    hideWheel()
    if (pop.open) pop.close()
    byId('sheetBody').replaceChildren()
    byId('sheetFoot').replaceChildren()
    this.stage?.unFocus()
    this.lastClock = performance.now()
  }
  back(all = false) {
    if (this.top.key === 'interview') {
      if (this.draft?.cp?.answers?.some(Boolean) || val('answer')) {
        this.oldAnswer = val('answer')
        return this.show('discardDraft')
      }
      this.draft = null
      this.dismiss()
      return
    }
    if (this.top.key === 'editPaper' && this.unsaved) {
      if (!val('noteText') && !val('paperTitle') && this.top.value === '-1') this.unsaved = false
      else if (!this.saveUnfinished()) return
    }
    if (this.top.key === 'discardDraft') {
      all = false
      if (this.draft?.page > 0 && this.draft.page <= 10)
        this.draft.cp.answers[this.draft.page - 1] = this.oldAnswer || ''
    }
    this.stopSpeech()
    if (all || this.queue.length < 2) return this.dismiss()
    this.queue.pop()
    this.refresh(true)
  }
  saveUnfinished() {
    if (this.top.key !== 'editPaper' || !this.unsaved) return true
    deskActions.saveText(this)
    return !this.unsaved
  }
  act(key, value = '', target = null) {
    try {
      if (this.transition || this.stage?.ferry) return
      const oldNote = byId('toast')
      if (!oldNote.hidden) {
        clearTimeout(this.toastTimer)
        try {
          oldNote.hidePopover()
        } catch {}
        oldNote.hidden = true
      }
      if (this.readOnly && activeOnly.has(key)) return this.note('观察中，无法更改岛上生活。')
      if (!['sound', 'moveRotate', 'moveAccept', 'moveStop'].includes(key)) this.audio.tone()
      if (Object.hasOwn(actions, key)) actions[key](this, value, target)
      else if (Object.hasOwn(screens, key)) this.show(key, value)
      else
        switch (key) {
          case 'close':
            this.back(true)
            break
          case 'back':
            this.back()
            break
          case 'toTitle':
            if (!this.persist()) return this.note('还没有写入本机。请先导出档案。')
            this.dismiss()
            this.clearTemp()
            cover(this)
            break
          case 'manualSave':
            if (this.persist()) this.note(this.saveLabel)
            this.refresh()
            break
          case 'export':
            this.rememberStep()
            download(
              'SELF-' + dateAt(this.w) + '-' + (this.w.cp.sample ? '示例' : '个人') + '.json',
              serialize(this.r, Date.now(), value === 'one'),
            )
            this.note('存档含访谈和作品明文，请自己妥善保管。')
            break
          case 'sound':
            this.audio.muted = !this.audio.muted
            if (this.audio.muted) {
              this.audio.update()
              this.stopSpeech()
            } else this.audio.start()
            this.preferences()
            if (this.w) {
              this.hud()
              if (pop.open) this.refresh()
            } else {
              const audioButton = $('.coverSound')
              if (audioButton) {
                audioButton.innerHTML = ic(this.audio.muted ? 'mute' : 'sound', 20)
                audioButton.setAttribute('aria-label', this.audio.muted ? '开启音乐' : '静音')
              }
            }
            break
          case 'walk':
            this.useSelected()
            break
          case 'wheelAct':
            hideWheel()
            this.use(this.wheelTarget)
            break
          case 'wheelHide':
            hideWheel()
            break
          case 'wheelMove':
            hideWheel()
            this.act('place', this.wheelTarget.id)
            break
          case 'moveRotate':
            this.moveRotate()
            break
          case 'moveAccept':
            this.endPlace(true)
            break
          case 'moveStop':
            this.endPlace(false)
            break
          case 'pose':
            hideWheel()
            this.stage.me.pose = value
            this.note(value === 'wave' ? '挥了挥手。' : '坐下歇一会儿。')
            break
          case 'photoShot':
            this.photoShot()
            break
          case 'clearMessage':
            this.w.fresh = false
            this.persist()
            this.hud()
            break
          case 'meet':
            this.use(this.stage.forPerson(this.stage.actors.find((t) => t.p.i === +value)))
            break
          case 'pinThing':
            this.use(this.stage.layout.find((t) => t.key === value))
            break
          case 'return':
            this.leave()
            break
          case 'goNext':
            this.stepView()
            break
          case 'fastMap':
            this.show('map')
            break
        }
    } catch (err) {
      this.note(err.message || String(err))
      console.warn(String(err.message || err).slice(0, 160))
    }
  }
  bind() {
    document.addEventListener('click', (ev) => {
      const btn = ev.target.closest('button[data-do]')
      if (btn && !btn.disabled) {
        ev.preventDefault()
        this.act(btn.dataset.do, btn.dataset.val || '', btn)
        return
      }
      if (ev.target === pop) {
        const r = pop.getBoundingClientRect()
        if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom)
          this.back()
      } else if (!ev.target.closest('#wheel') && ev.target.id !== 'room') hideWheel()
    })
    pop.oncancel = (ev) => {
      ev.preventDefault()
      this.back()
    }
    pop.onsubmit = (ev) => {
      ev.preventDefault()
      this.act(ev.target.dataset.send || '')
    }
    pop.onkeydown = (ev) => {
      if (!ev.isComposing && ev.key === 'Enter' && ev.target.matches('form[data-send] input')) {
        ev.preventDefault()
        this.act(ev.target.closest('form').dataset.send)
      }
    }
    document.addEventListener('keydown', (ev) => {
      const k = ev.key.toLowerCase()
      if ((ev.metaKey || ev.ctrlKey) && k === 's' && this.w) {
        ev.preventDefault()
        if (this.top.key === 'editPaper') this.act('saveText')
        else if (this.persist()) this.note(this.saveLabel)
        return
      }
      if (
        spot() ||
        pop.open ||
        !this.r ||
        ev.isComposing ||
        ev.metaKey ||
        ev.ctrlKey ||
        ev.altKey ||
        this.transition
      )
        return
      if (ev.target.tagName === 'BUTTON' && ['enter', ' '].includes(k)) return
      if (k === 'escape') {
        if (this.moving) this.endPlace(false)
        else if (!byId('wheel').hidden) hideWheel()
        else this.show('menu')
        return
      }
      if (this.moving) {
        const steps = { arrowdown: [0, 1], arrowup: [0, -1], arrowleft: [-1, 0], arrowright: [1, 0] }
        if (steps[k]) {
          ev.preventDefault()
          const [dx, dz] = steps[k]
          this.moveItem([this.moving.x + dx * 0.25, this.moving.z + dz * 0.25])
        }
        if (k === 'r') this.moveRotate()
        if (k === 'enter') this.endPlace(true)
        return
      }
      if (
        ['w', 'a', 's', 'd', 'e', 'q', 'shift', 'arrowup', 'arrowleft', 'arrowright', 'arrowdown'].includes(k)
      ) {
        ev.preventDefault()
        this.stage.keys.add(k)
        return
      }
      if (ev.repeat) return
      const acts = {
        f: 'walk',
        ' ': 'walk',
        m: 'map',
        p: 'phone',
        v: 'goNext',
        i: 'bag',
        tab: 'near',
        c: 'photoShot',
        '?': 'manual',
        '/': 'search',
        t: 'time',
      }
      if (acts[k]) {
        ev.preventDefault()
        this.act(acts[k])
      }
      if (k === '-' || k === '=') this.stage.adjust(k === '-' ? 0.87 : 1.14)
    })
    window.addEventListener('keyup', (ev) => this.stage?.keys.delete(ev.key.toLowerCase()))
    window.addEventListener('blur', () => {
      this.stage?.keys.clear()
      this.axes = [0, 0]
    })
    window.addEventListener('resize', () => {
      this.stage?.resize()
      hideWheel()
    })
    document.addEventListener('visibilitychange', () => {
      if (!this.r) return
      if (document.hidden) {
        this.awayAt = Date.now()
        this.persist()
        this.audio.exit()
        this.stopSpeech()
        this.stage.keys.clear()
      } else {
        this.lastClock = performance.now()
        const delta = Math.floor((Date.now() - (this.awayAt || Date.now())) / 60000)
        if (delta > 0 && ((this.r.away && this.r.speed) || this.w.locked)) this.skip(delta, !pop.open)
        this.awayAt = null
        this.audio.start()
      }
    })
    window.addEventListener('pagehide', () => this.persist())
    window.addEventListener('beforeunload', (ev) => {
      if (!this.r) return
      if (slots.temporary || this.unsaved || !this.persist()) {
        ev.preventDefault()
        ev.returnValue = true
      }
    })
    const load = async (el, fn, cap) => {
      const file = el.files[0]
      el.value = ''
      if (!file) return
      try {
        if (file.size > cap) throw Error('文件超过上限。')
        await fn(file)
      } catch (e) {
        this.note('读入失败。' + (e.name === 'SyntaxError' ? '文件格式不正确。' : e.message))
      }
    }
    byId('load-save').onchange = (e) =>
      load(
        e.target,
        async (f) => {
          const r = parseSave(await f.text())
          if (!r.lines.every((t) => t.cp.sample === r.lines[0].cp.sample))
            throw Error('不同类别的岛不能混在同一个存档。')
          this.candidate = r
          this.show('importConfirm')
        },
        12000000,
      )
    byId('load-text').onchange = (e) =>
      load(
        e.target,
        async (f) => {
          const body = await f.text()
          if (body.includes('\0') || body.length > 50000) throw Error('请选择 5 万字内的 UTF-8 文本。')
          this.tempNote = { title: f.name.slice(0, 100), body }
          this.show('editPaper', '-1')
          this.unsaved = true
        },
        240000,
      )
    byId('load-pdf').onchange = (e) =>
      load(
        e.target,
        async (f) => {
          if ((await f.slice(0, 5).text()) !== '%PDF-') throw Error('请选一份 PDF。')
          if (this.documentUrl) URL.revokeObjectURL(this.documentUrl)
          this.documentFile = f
          this.documentUrl = URL.createObjectURL(new Blob([f], { type: 'application/pdf' }))
          this.show('reader')
        },
        42000000,
      )
    const joy = byId('joystick')
    const set = (ev) => {
      const rect = joy.getBoundingClientRect(),
        x = ev.clientX - rect.left - rect.width / 2,
        y = ev.clientY - rect.top - rect.height / 2
      const l = Math.max(33, Math.hypot(x, y))
      this.axes = [x / l, y / l]
      $('i', joy).style.transform = `translate(${(x / l) * 26}px,${(y / l) * 26}px)`
    }
    joy.onpointerdown = (ev) => {
      joy.setPointerCapture(ev.pointerId)
      set(ev)
    }
    joy.onpointermove = (ev) => {
      if (joy.hasPointerCapture(ev.pointerId)) set(ev)
    }
    joy.onpointerup =
      joy.onpointercancel =
      joy.onlostpointercapture =
        () => {
          this.axes = [0, 0]
          $('i', joy).style.transform = ''
        }
  }

  passage(kind, room, id) {
    this.dismiss()
    this.audio.tone('open')
    this.transition = true
    this.stage.openPassage(kind, () => {
      this.transition = false
      this.enter(room, id)
      this.persist()
    })
  }
  enter(zone, host = 0, from) {
    this.dismiss()
    this.endPlace(false)
    if (!this.r) return
    const old = this.zone
    if (
      this.guest &&
      ['home', 'town', 'library', 'museum', 'park', 'workshop', 'cafe', 'hill', 'radio'].includes(zone)
    )
      delete this.w.perm[this.host]
    if (['home', 'town', 'library', 'museum', 'park', 'workshop', 'cafe', 'hill', 'radio'].includes(zone))
      this.guest = false
    if (['other', 'neighbor'].includes(zone)) this.guest = true
    this.zone = zone
    this.host = host
    const w = this.w
    if (!w.look) w.look = identity()
    let at = from
    if (!at && this.stage.active && this.stage.w === w && ['home', 'neighbor', 'other'].includes(zone)) {
      const exit = { secret: 'shelf', attic: 'attic', tunnel: 'bed' }[old]
      if (exit) {
        const layout = interiors(w, zone, host)
        const door = layout.find((o) => o.id === exit)
        if (door) at = pointNear(layout, false, homeStart, door, 0.77)
      }
    }
    if (zone === 'town' && !at) {
      const objs = portLayout(),
        o = objs.find((i) => i.id === (['neighbor', 'other'].includes(old) ? 'neighbor' : old)) || objs[0]
      const origin = [o.x, o.z + o.d / 2 + 0.85]
      at = free(objs, true, ...origin) ? origin : pointNear(objs, true, origin, o, 0.82)
    }
    this.stage.build(w, zone, host, at || null, w.look)
    this.hud()
    this.audio.tone('open')
    this.updateClock()
    byId('room').focus({ preventScroll: true })
  }
  rebuild() {
    const p = this.stage.me.g.position,
      cam = this.stage,
      { pitch, yaw, mode, zoom } = cam
    this.stage.build(this.w, this.zone, this.host, [p.x, p.z], this.w.look, true)
    Object.assign(cam, { pitch, yaw, mode, zoom })
    cam.placeCamera(1, true)
    this.hud()
  }
  leave() {
    if (['attic', 'secret', 'tunnel'].includes(this.zone)) {
      if (this.guest) this.enter(this.host ? 'neighbor' : 'other', this.host)
      else this.enter('home')
    } else if (this.zone === 'town') this.travel('home')
    else this.enter('town')
  }
  goKey(k, cb) {
    const obj = this.stage.layout.find((x) => x.id === k)
    if (!obj) return this.note('没找到这个地方。')
    this.stage.approach(obj, cb || (() => runThing(this, obj)))
  }
  travel(k, cb) {
    if (this.stage.ferry) return
    this.dismiss()
    if (this.zone === k) {
      if (cb) cb()
      else if (k === 'cafe' && meetingNow(this.w)) this.show('reunion')
      return
    }
    if (this.zone !== 'town') this.enter('town')
    if (k === 'town') {
      cb?.()
      return
    }
    this.goKey(k, cb)
  }
  locate(id) {
    this.dismiss()
    const w = this.w,
      p = w.people[id]
    if (!p) return
    w.dest = id
    if (['other', 'neighbor'].includes(p.place)) {
      if (this.guest && this.host === id && this.zone === p.place) return this.show('talk', id)
      if (this.zone === 'town') this.rebuild()
      this.travel('neighbor', () => {
        if (this.watch) this.enter(id ? 'neighbor' : 'other', id)
        else this.knock(id)
      })
    } else {
      const k = p.place
      const find = () => {
        const a = this.stage.actors.find((t) => t.p.i === id)
        if (a) {
          this.stage.followId = id
          this.stage.zoom = 1.11
          this.setPins()
          this.show('talk', id)
        } else this.show('profile', id)
      }
      if (k === 'bay' || k === 'town') {
        if (this.zone !== 'town') this.enter('town')
        this.stage.syncPeople()
        if (k === 'bay') this.goKey('bay', find)
        else find()
      } else
        this.travel(k, () => {
          this.enter(k)
          find()
        })
    }
  }
  knock(id) {
    if (this.watch) {
      this.enter(id ? 'neighbor' : 'other', id)
      return
    }
    this.host = id
    this.gate = this.mutate((w) => visit(w, id))
    this.audio.tone('open')
    this.show('gate', id, true)
  }
  setWatch(on, id = null) {
    if (!on && this.w.locked) return
    this.dismiss()
    this.watch = on
    if (on && id != null) {
      const p = this.w.people[id]
      this.w.dest = id
      let key = ['bay', 'town'].includes(p.place) ? 'town' : p.place
      this.enter(key, id)
      this.stage.followId = id
      this.stage.zoom = 1.37
      this.setPins()
      if (this.stage.mode2d) this.note('观察 ' + personName(this.w, id))
    } else {
      if (
        !on &&
        this.guest &&
        (!this.w.perm[this.host]?.house || (this.zone === 'secret' && !this.w.perm[this.host]?.secret))
      )
        this.enter('town')
      this.stage.view(on ? 'above' : 'orbit')
    }
    this.hud()
  }
  stepView() {
    if (!this.stage.renderer) return this.note('平面模式不支持切换镜头。')
    const modes = ['orbit', 'trail', 'eyes', 'above']
    const i = (modes.indexOf(this.stage.mode) + 1) % 4
    this.stage.view(modes[i])
    this.setPins()
    this.note(['自由旋转', '身后跟随', '第一人称', '俯瞰'][i])
  }
  useSelected() {
    if (this.stage?.ferry) return
    const selected = this.hovered || this.stage.nearest()
    if (selected) this.use(selected)
    else this.show('near')
  }
  use(o) {
    if (!o || this.moving || this.busy || this.stage.ferry) return
    this.hover(null)
    const p = this.stage.me
    if (p.pose === 'sit') this.stand()
    if (this.watch) return runThing(this, o)
    this.stage.approach(o, () => runThing(this, o))
  }
  stand() {
    const p = this.stage.me
    const t = p.g.position
    if (!free(this.stage.layout, this.stage.open, t.x, t.z)) {
      const r =
        pointNear(this.stage.layout, this.stage.open, [t.x, t.z + 0.7], { x: t.x, z: t.z }, 0.92) || homeStart
      t.x = r[0]
      t.z = r[1]
    }
    p.pose = ''
    t.y = 0.062
  }
  select(o, long, x, y) {
    if (!o) return
    if (!long) {
      hideWheel()
      this.use(o)
      return
    }
    this.wheelTarget = o
    this.hover(null)
    const wheel = byId('wheel')
    const el = (k, title, sym, v = '') =>
      `<button ${data(k, v)}>${ic(sym, 21)}<span>${e(title)}</span></button>`
    const move = this.zone === 'home' && movable.includes(o.id) && !this.readOnly
    wheel.innerHTML =
      el('wheelAct', useName(o), 'hand') +
      (move
        ? el('wheelMove', '挪动', 'move')
        : o.id === 'person'
          ? el('profile', '近况', 'person', o.personId)
          : el('near', '附近', 'list')) +
      el('pose', '挥手', 'person', 'wave') +
      el('bag', '背包', 'bag') +
      mini('wheelHide', '取消', 'close')
    wheel.hidden = false
    wheel.style.left = clamp(x, 122, Math.max(122, innerWidth - 122)) + 'px'
    wheel.style.top = clamp(y, 119, Math.max(119, innerHeight - 119)) + 'px'
    this.stage.path = []
    this.stage.after = null
    this.stage.marker.visible = false
  }
  hover(o) {
    this.hovered = o
    const n = byId('cursorHint')
    if (!o || this.moving || this.busy || !this.stage.renderer) {
      n.hidden = true
      return
    }
    n.textContent = o.label
    n.hidden = false
  }
  place(obj) {
    if (this.readOnly || this.zone !== 'home' || !movable.includes(obj.id)) return
    this.dismiss()
    this.hover(null)
    this.stage.path = []
    this.stage.after = null
    this.stage.marker.visible = false
    this.stand()
    this.moving = { ...obj }
    this.stage.keys.clear()
    byId('room').focus({ preventScroll: true })
    const s = this.stage
    this.furnishView = { mode: s.mode, zoom: s.zoom, pitch: s.pitch, yaw: s.yaw }
    s.view('above')
    s.placeCamera(1, true)
    byId('placing').hidden = false
    root.dataset.arrange = '1'
    this.moveTools()
  }
  moveItem(pt) {
    if (!pt || !this.moving) return
    const x = clamp(Math.round(pt[0] * 4) / 4, -6.25, 6.25),
      z = clamp(Math.round(pt[1] * 4) / 4, -4.25, 4.25)
    if (this.moving.x === x && this.moving.z === z) return
    Object.assign(this.moving, { x, z })
    this.moveTools()
  }
  moveRotate() {
    if (this.moving) {
      this.moving.rot = mod(this.moving.rot + 1, 4)
      this.moveTools()
    }
  }
  moveTools() {
    const m = this.moving,
      p = this.stage.me.g.position
    const ok = (this.validPlace = canPlace(this.stage.layout, m, [p.x, p.z]))
    this.stage.previewPlacement(m, ok)
    const obj = this.stage.getObject(m.id)
    if (obj.g) {
      obj.g.position.set(m.x, 0.06, m.z)
      obj.g.rotation.y = (m.rot * Math.PI) / 2
      this.stage.renderer.shadowMap.needsUpdate = true
    } else Object.assign(obj.o, m)
    if (byId('placing').dataset.state === m.id + ok) return
    byId('placing').dataset.state = m.id + ok
    byId('placing').innerHTML =
      `<span>${ok ? e(m.label) : '这里会挡路'}</span>${mini('moveStop', '取消', 'close')}${b('moveRotate', '旋转', '', '', 'restart')}${b('moveAccept', '摆好', '', 'major', 'check', ok ? '' : 'disabled')}`
  }
  endPlace(save) {
    if (!this.moving) return
    if (save && !this.validPlace) return
    if (save) this.mutate((w) => setFurniture(w, this.moving))
    this.moving = null
    byId('placing').hidden = true
    delete root.dataset.arrange
    if (this.furnishView) {
      Object.assign(this.stage, this.furnishView)
      this.furnishView = null
    }
    this.rebuild()
    this.stage.placeCamera(1, true)
  }
  photoShot() {
    if (this.readOnly) return this.note('观察时不能把私人场景拍进相册。')
    if (this.guest) return this.note('在别人家里，收起了相机。')
    this.dismiss()
    const canvas = byId('room'),
      c = document.createElement('canvas')
    c.width = Math.min(520, Math.round((470 * canvas.width) / canvas.height))
    c.height = Math.round((c.width * canvas.height) / canvas.width)
    c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height)
    const url = c.toDataURL('image/jpeg', 0.76)
    if (url.length > 150000) return this.note('照片过大，试试缩小窗口。')
    if (this.w.sketches.length >= 12) return this.note('相册已满。请导出后整理。')
    this.mutate((w) => w.sketches.unshift({ name: locationName(this), url, at: w.min }))
    this.show('photoView', '0')
  }
  speak(s) {
    if (!('speechSynthesis' in window)) return this.note('浏览器没有本机朗读功能。')
    const synth = window.speechSynthesis,
      voice = synth.getVoices().find((v) => v.localService && /^zh/i.test(v.lang))
    if (!voice) return this.note('未找到本机中文语音，请阅读字幕。')
    this.stopSpeech()
    const msg = new SpeechSynthesisUtterance(s)
    msg.lang = voice.lang
    msg.voice = voice
    msg.rate = 0.96
    this.reading = true
    this.speech = msg
    msg.onend = msg.onerror = () => {
      if (this.speech !== msg) return
      this.reading = false
      if (this.top.key === 'tuner') this.refresh()
    }
    synth.speak(msg)
    if (this.top.key === 'tuner') this.refresh()
  }
  stopSpeech() {
    this.speech = null
    if (this.reading) window.speechSynthesis?.cancel()
    this.reading = false
  }
  skip(amount, show = true) {
    const before = this.w.min
    const used = advance(this.w, amount)
    this.onClockAdvance()
    this.persist()
    if (show) {
      this.dismiss()
      this.openRecap({ passed: amount, used, title: '时间向前走了' }, before)
    }
  }
  openRecap(x, last) {
    const all = this.w.track.filter((v) => v.at > last),
      top = [
        ...new Set(
          all.filter((v) => v.open || /完成|邀请|修好|开始留意|决定/.test(v.verb)).map((v) => v.verb),
        ),
      ].slice(0, 6)
    const unique = top.map((k) => all.find((t) => t.verb === k))
    this.recap = { ...x, events: unique.length >= 2 ? unique : all.slice(0, 3) }
    this.show('recap', '', true)
  }
  onClockAdvance() {
    const w = this.w
    if (this.guest && (!this.watch || this.zone === 'secret') && !w.perm[this.host]?.house) {
      this.enter('town')
      this.note('屋主出门了。')
    } else if (this.watch && this.stage.followId != null) this.setWatch(true, this.stage.followId)
    else if (
      this.zone === 'town' ||
      this.zone === 'park' ||
      this.guest ||
      (this.zone === 'home' && !!unopened(w).length !== this.stage.config.hasMail)
    )
      this.rebuild()
    else this.stage.adjustHour()
    this.hud()
    this.updateClock()
  }
  updateClock() {
    if (!this.r) return
    const w = this.w,
      tm = hm(w.min),
      sea = season(w),
      weather = climate(w)
    const clock = byId('worldClock')
    const t = stepName(w) + ' · ' + sea + ' · ' + weather
    if (clock.dataset.old !== t + dayPhase(w) || !clock.firstChild) {
      clock.innerHTML = `<button ${data('time')} aria-label="时间与速度"><span class="weatherGlyph">${ic({ 微雨: 'rain', 飘雪: 'snow', 薄雾: 'mist', 多云: 'cloud' }[weather] || (dayPhase(w) === 'night' ? 'moon' : 'sun'), 23)}</span><div><b id="hourDigits">${tm}</b><span id="speed"></span><small>${t}</small></div></button>`
      clock.dataset.old = t + dayPhase(w)
    }
    textAt('hourDigits', tm)
    textAt('speed', w.locked || this.r.speed === 1 ? '' : this.r.speed === 0 ? ' 暂停' : ' ×' + this.r.speed)
    this.audio.tick(weather === '微雨' || weather === '飘雪', this.zone === 'town')
  }
  hud() {
    if (!this.w) return
    const w = this.w,
      canMove = this.zone === 'home' && !this.readOnly
    byId('corner').innerHTML =
      mini('sound', this.audio.muted ? '开启声音' : '静音', this.audio.muted ? 'mute' : 'sound') +
      mini('view', '镜头', 'camera') +
      mini('menu', '菜单', 'menu')
    byId('dock').innerHTML =
      mini('map', '航图', 'map') +
      mini('bag', '背包', 'bag') +
      (canMove ? mini('furniture', '布置房间', 'move') : '') +
      mini(
        'phone',
        '手机',
        'phone',
        '',
        'primaryDock' + (unreadDm(w) || unopened(w).length ? ' unread' : ''),
      ) +
      `<button class="interact" ${data('walk')} aria-label="互动">${ic('hand', 19)}<span id="actionName"></span>${kbd('F')}</button>`
    byId('barLeft').innerHTML =
      `<button ${data('near')}>${ic('pin')}<span>${e(locationName(this))}</span>${ic('more', 14)}</button>
  ${w.cp.sample ? '<span class="virtual">示例</span>' : ''}
  ${this.watch ? b('toggleObserver', w.locked ? '只观察' : '回到 Myself', '', 'observeBtn', 'eye') : ''}`
    byId('noticeBar').innerHTML =
      w.fresh && !this.watch
        ? `<div class="incoming"><button ${data('dm', 0)}>${face(w.people[0])}<span><b>${e(w.cp.name)}</b>${e(take(w.dms.find((x) => x.id === 0 && x.role === 0)?.body, 48))}</span></button>${mini('clearMessage', '收起消息', 'close')}</div>`
        : ''
    this.hover(null)
    this.updateClock()
    this.setPins()
  }
  setPins() {
    const target = byId('sceneLabels')
    target.innerHTML = ''
    this.pins = []
    if (!this.stage?.renderer) return
    for (const { o, height } of this.stage.objects) {
      if (o.id === 'mailbox' && unopened(this.w).length) {
        const btn = document.createElement('button')
        btn.dataset.do = 'mail'
        btn.className = 'pinlabel mainTag'
        btn.textContent = '新信 · ' + unopened(this.w).length
        target.append(btn)
        this.pins.push([btn, [o.x, 1.72, o.z]])
        continue
      }
      if (o.id === 'wallBooks') continue
      const listed = this.labels || (this.stage.mode === 'above' && this.stage.open)
      if (!listed) continue
      const btn = document.createElement('button')
      btn.dataset.do = 'pinThing'
      btn.dataset.val = o.key
      btn.className = 'pinlabel'
      btn.textContent = o.label
      target.append(btn)
      this.pins.push([btn, [o.x, height + 0.38, o.z]])
    }
    const actor = this.stage.actors.find((a) => a.p.i === (this.stage.followId ?? 0))
    if (this.zone === 'cafe' && meetingNow(this.w)) {
      const btn = document.createElement('button')
      btn.dataset.do = 'reunion'
      btn.className = 'pinlabel mainTag'
      btn.textContent = '坐下来听听'
      target.append(btn)
      this.pins.push([btn, [-2.96, 2.74, -1.95]])
    } else if (actor) {
      const btn = document.createElement('button')
      btn.dataset.do = 'meet'
      btn.dataset.val = String(actor.p.i)
      btn.className = 'pinlabel mainTag'
      btn.textContent = this.watch ? actor.p.name + ' · ' + actor.p.activity : actor.p.name
      target.append(btn)
      this.pins.push([btn, actor])
    }
  }
  overlay(s) {
    if (!this.w) return
    const o = this.hovered || s.nearest()
    textAt('actionName', o ? take(o.label, 10) : '附近')
    if (!s.renderer) return
    const put = (el, pos) => {
      const [x, y, out] = s.screen(pos)
      const off = out || x < 27 || x > s.vw - 23 || y < 32 || y > s.vh - 30
      el.style.visibility = off ? 'hidden' : 'visible'
      if (!off) el.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-100%)`
    }
    for (const [el, p] of this.pins || []) {
      if (Array.isArray(p)) put(el, p)
      else {
        const v = p.g.position
        put(el, [v.x, v.y + 2.52, v.z])
      }
    }
    const cursor = byId('cursorHint')
    if (o && this.hovered && !cursor.hidden) {
      const [x, z] = s.posOf(o)
      put(cursor, [x, (s.getObject(o.key)?.height || 2.08) + 0.32, z])
    }
  }

  pad(delta) {
    const v = navigator.getGamepads?.()?.[0]
    if (!v) return this.axes
    const buttons = v.buttons.map((x) => x.pressed),
      last = this.lastPad || []
    this.lastPad = buttons
    const just = (i) => buttons[i] && !last[i]
    if (pop.open) {
      if (just(1)) this.back()
      const ctrls = $$('button:not([disabled]),input,textarea,select', pop).filter(
        (n) => !n.hidden && n.offsetWidth > 0,
      )
      if (just(12) || just(13))
        ctrls[mod(ctrls.indexOf(document.activeElement) + (just(13) ? 1 : -1), ctrls.length)]?.focus()
      if (just(0)) document.activeElement?.click()
    } else {
      if (just(0)) this.act('walk')
      if (just(1)) this.act('near')
      if (just(2)) this.act('map')
      if (just(3)) this.act('phone')
      if (just(9)) this.act('menu')
      if (Math.abs(v.axes[2]) > 0.2) this.stage.yaw += v.axes[2] * delta * 0.0021
    }
    return v.axes.slice(0, 2).map((x) => (Math.abs(x) > 0.16 ? x : 0))
  }
  render(t) {
    requestAnimationFrame((tm) => this.render(tm))
    if (!this.r || document.hidden) return
    const dt = Math.min(100, t - (this.lastPaint || t))
    if (dt < 1000 / (this.reduced ? 30 : this.stage.quality === 'smooth' ? 33 : 61) && this.lastPaint) return
    this.lastPaint = t
    const real = Math.max(0, Math.min(60000, t - (this.lastClock || t)))
    this.lastClock = t
    const axes = this.moving ? [0, 0] : this.pad(dt)
    if (!this.busy && !this.moving && !this.stage.ferry) {
      this.meter += real * (this.w.locked ? 1 : this.r.speed)
      if (this.meter >= 60000) {
        const elapsed = Math.floor(this.meter / 60000)
        this.meter %= 60000
        const old = this.w.min,
          phase = dayPhase(this.w),
          inMeeting = !!meetingNow(this.w)
        advance(this.w, elapsed)
        if (
          phase !== dayPhase(this.w) ||
          Math.floor(old / 60) !== Math.floor(this.w.min / 60) ||
          inMeeting !== !!meetingNow(this.w) ||
          this.w.letters?.some((l) => l.delivery > old && l.delivery <= this.w.min)
        )
          this.onClockAdvance()
        else this.updateClock()
        if (Date.now() - this.lastSave > 7000) this.persist()
      }
    }
    if (this.studySession) {
      const ss = this.studySession
      textAt('studyClock', clockText(this))
      if (Date.now() >= ss.until) {
        this.studySession = null
        if (!this.w.locked && ss.seed === this.w.seed) {
          this.w.study.unshift({ id: ss.with, mins: ss.mins, at: this.w.min })
          this.w.study.length = Math.min(90, this.w.study.length)
          remember(
            this.w,
            ss.mins + ' 分钟自习',
            ss.with >= 0 ? '和' + personName(this.w, ss.with) + '一起自习' : '独自完成。',
            '自习',
          )
          this.persist()
          if (this.top.key === 'study') this.refresh()
          this.note('自习时间到了。')
          this.audio.tone('msg')
        }
      }
    }
    if (pop.open && t - this.lastScreen < 280) return
    this.lastScreen = t
    if (
      this.stage.me.pose === 'sit' &&
      (this.stage.path.length || this.stage.keys.size || axes.some((x) => x))
    )
      this.stand()
    this.stage.draw(t, dt, axes)
    if (this.stage.me.walking && t - this.lastTap > 310) {
      this.lastTap = t
      this.audio.tone('walk')
    }
  }
}
new Island()

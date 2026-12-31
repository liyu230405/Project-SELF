import * as T from 'three'
import { framePace } from './frame-pace.js'
import { clamp, disposeScene, paintedMaterial } from './scenery-kit.js'
import { floorY, islandScene, radius } from './scenery-island.js'
import { publicPrint } from './scenery-post.js'
import { sites } from './scenery-village.js'
import { makePerson, removePerson } from './scenery-people.js'
import { directShot, poseFor, sillOnScreen } from './poses.js'
import { liveSill, sillHeight } from './scenery-sill.js'
import { breakLayout } from './scenery-break.js'
import { breadLayout, breadMark, breadStill } from './scenery-bread.js'
import { benchLayout, benchRest, benchStill, benchWindow } from './scenery-shelf.js'
import { indoors } from './bread-frame.js'
import { meetingCenter, meetingLayout, meetingMark, meetingStill } from './scenery-meet.js'
import { nearbyDoor, proximity, standingSpot, walkMap, yieldPosition } from './scenery-walk.js'

const placeAt = (name) => sites.find((s) => s.name === name) ?? sites[0]
const deskPoses = new Set(['write', 'paint', 'drawCard', 'plane', 'hammer', 'plant', 'knead', 'type', 'fair'])
const byBoard = (pose) => pose === 'pinCard' || pose === 'pullCard'
// Frame the subject from the open side of each street. A shot can also
// include a friend without putting a wall between either person and the lens.
const shots = {
  住处: [-0.29, 0.47],
  码头: [-0.37, 0.52],
  工坊: [-0.15, 0.53],
  菜园: [0.05, 0.58],
  面包店: [0.26, 0.47],
  灯塔: [0.26, 0.62],
  图书馆: [0.475, 0.595],
  电台: [0.34, 0.52],
  潮汐站: [0.09, 0.54],
  海边: [-0.39, 0.54],
}
function shotAngle(shot, place) {
  if (shot.action === 'break') return breakLayout(shot.breakPose).angle
  if (shot.action === 'bread') return breadLayout.angle
  if (shot.action === 'bench') return benchLayout.angle
  if (shot.action === 'meet') return meetingLayout.angles[place]
  if (shot.action === 'sill') return 0.239
  if (shot.action === 'wake') return -0.124
  if (byBoard(shot.action)) return -0.174
  return shots[place]?.[0] ?? -0.21
}

const keyCodes = [
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyQ',
  'KeyE',
  'Space',
  'ShiftLeft',
  'ShiftRight',
]
const formTarget = (el) => el?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName)
const vector = new T.Vector3(),
  mouse = new T.Vector2(),
  ray = new T.Raycaster()
const plane = new T.Plane(new T.Vector3(0, 1, 0), -0.58)
const opposite = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))

function lighting(sun, sky, minute, night, dusk) {
  const t = (Number(minute) || 0) / 60
  const k = Math.min(t, 24 - t)
  night.value = 1 - T.MathUtils.smoothstep(k, 4.75, 6.42)
  dusk.value = 1 - T.MathUtils.smoothstep(Math.abs(k - 5.95), 0.16, 1.6)
  const d = dusk.value,
    n = night.value
  sky.color.set(0xfffaff).lerp(new T.Color(0xffcac5), d).lerp(new T.Color(0x87aaf9), n)
  sky.groundColor.set(0xf6d2a2).lerp(new T.Color(0xea9c91), d).lerp(new T.Color(0x826caa), n)
  sky.intensity = 1.82 - 0.15 * d - 0.27 * n
  sun.color.set(0xffedc6).lerp(new T.Color(0xffa14d), d).lerp(new T.Color(0xa6c9ff), n)
  sun.intensity = 2.05 - 0.18 * d - 1.37 * n
}

// Probe once before allocating the antialiasing buffers. Multisampled depth
// maps are very expensive in a browser running entirely on the CPU.
let software
function checkRenderer() {
  if (software !== undefined) return
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl) throw new Error('此浏览器未提供 WebGL 2')
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const device = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
  software = /swiftshader|llvmpipe|software|softpipe|swrast/i.test(device)
  gl.getExtension('WEBGL_lose_context')?.loseContext()
}

export function createDiorama(container, opts = {}) {
  checkRenderer()
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const renderer = new T.WebGLRenderer({ antialias: !software, alpha: false, powerPreference: 'low-power' })
  const canvas = renderer.domElement
  Object.assign(canvas.style, {
    position: 'absolute',
    inset: '0',
    display: 'block',
    width: '100%',
    height: '100%',
    touchAction: 'none',
    userSelect: 'none',
    cursor: 'crosshair',
  })
  canvas.setAttribute('aria-hidden', 'true')
  const overlay = document.createElement('div')
  Object.assign(overlay.style, {
    position: 'absolute',
    inset: '0',
    overflow: 'hidden',
    pointerEvents: 'none',
  })
  container.append(canvas, overlay)
  renderer.shadowMap.enabled = !software
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  const scene = new T.Scene()
  scene.background = new T.Color(0x1a9eb9)
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 160)
  const sun = new T.DirectionalLight(),
    sky = new T.HemisphereLight()
  sun.position.set(-14, 23, 10)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 60 })
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.normalBias = 0.019
  sun.shadow.bias = -0.00028
  scene.add(sun, sky)
  const time = { value: 0 },
    night = { value: 0 },
    dusk = { value: 0 }
  const breeze = { value: 1 },
    cloud = { value: 0 },
    mist = { value: 0 }
  const fog = new T.Fog(0xd7ebec, 45, 80)
  const painted = paintedMaterial(time, night, breeze)
  const cutaway = paintedMaterial(time, night, breeze)
  const dark = paintedMaterial(time, night, breeze, true)
  Object.assign(cutaway, { transparent: true, depthWrite: true, opacity: 0.105 })
  const marker = new T.Mesh(
    new T.RingGeometry(0.24, 0.292, 32),
    new T.MeshBasicMaterial({ color: 0xfffae0, transparent: true, depthWrite: false }),
  )
  marker.rotation.x = -Math.PI / 2
  marker.visible = false
  marker.renderOrder = 2
  scene.add(marker)
  const abort = new AbortController()
  const listen = (target, event, fn, opt = {}) =>
    target.addEventListener(event, fn, { ...opt, signal: abort.signal })
  const keys = new Set(),
    actors = new Map(),
    labels = new Map(),
    pointers = new Map()
  let state = null,
    island = null,
    map = null,
    player = null,
    target = null,
    place = null,
    returnView = null,
    shot = null,
    shotKey = '',
    shotStart = 0
  const door = proximity()
  let width = 0,
    height = 0,
    azimuth = -0.31,
    wantedAngle = -0.31,
    scale = 1,
    wantedScale = 1
  let pan = false,
    lastPinch = 0,
    stamp = 0,
    frame = 0,
    closed = false,
    snap = true
  let reduced = false
  let lost = false,
    recovery
  const pace = framePace(software)
  const center = new T.Vector3(),
    destination = new T.Vector3()
  const mask = new T.Raycaster(),
    maskedAt = new T.Vector3(),
    maskHits = []
  let maskedAngle = NaN
  let windowFrame
  const playable = () =>
    !closed && !lost && state?.mode === 'play' && !state.paused && !document.querySelector('dialog[open]')
  function inputLayer() {
    const show = playable()
    overlay.hidden = !show
    canvas.style.pointerEvents = show ? 'auto' : 'none'
  }
  function wake() {
    if (!frame && !closed && !lost && !document.hidden) frame = requestAnimationFrame(tick)
  }
  function repaint() {
    stamp = 0
    windowFrame = null
    wake()
  }
  const resize = () => {
    width = container.clientWidth
    height = container.clientHeight
    repaint()
    if (!width || !height) return
    const pixels = reduced ? 315000 : software ? 1080000 : 2140000
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(pixels / (width * height)))
    if (
      canvas.width !== Math.floor(width * ratio) ||
      canvas.height !== Math.floor(height * ratio) ||
      renderer.getPixelRatio() !== ratio
    )
      renderer.setDrawingBufferSize(width, height, ratio)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(container)
  listen(canvas, 'webglcontextlost', (event) => {
    event.preventDefault()
    lost = true
    inputLayer()
    clearMotion()
    cancelAnimationFrame(frame)
    frame = 0
    // A brief interruption can restore the same camera. If it lasts,
    // switch to the existing paper view without completing a hidden walk.
    clearTimeout(recovery)
    recovery = setTimeout(() => {
      if (lost && !closed) opts.onUnavailable?.()
    }, 1200)
  })
  listen(canvas, 'webglcontextrestored', () => {
    clearTimeout(recovery)
    lost = false
    inputLayer()
    renderer.shadowMap.needsUpdate = true
    resize()
  })
  listen(motion, 'change', repaint)
  resize()

  function tag(key, text, callback, person = false) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'cp-marker'
    button.textContent = text
    button.setAttribute('aria-label', (person ? '找' : '走到') + text)
    Object.assign(button.style, {
      position: 'absolute',
      left: '0',
      top: '0',
      display: 'none',
      alignItems: 'center',
      maxWidth: '128px',
      height: 'auto',
      minHeight: '0',
      padding: '5px 10px',
      borderRadius: '14px',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      cursor: 'pointer',
      pointerEvents: 'auto',
      font: '600 12px/1.3 system-ui, sans-serif',
      letterSpacing: '.04em',
      background: person ? '#155756f2' : '#fffdf3ed',
      color: person ? '#fffdf1' : '#165455',
      border: person ? '1px solid #fffff7b0' : '1px solid #ffffffb8',
      boxShadow: '0 2px 7px #153f4633',
    })
    button.addEventListener('click', () => {
      if (playable()) callback()
    })
    overlay.append(button)
    labels.set(key, button)
    return button
  }
  function clearPointer() {
    pointers.clear()
    pan = false
    lastPinch = 0
    canvas.style.cursor = 'crosshair'
  }
  function clearMotion() {
    keys.clear()
    clearPointer()
  }
  function stopNavigation(notify = false) {
    if (player) player.path = []
    marker.visible = false
    const prior = target
    target = null
    if (notify && prior && playable()) opts.onSelect?.(null)
  }
  function cancelWalk() {
    clearMotion()
    stopNavigation(true)
  }
  function setPosition(actor, x, z) {
    actor.root.position.set(x, floorY(x, z) + 0.009, z)
  }
  function moveTo(x, z, name = null, card = false) {
    if (!player || !playable()) return false
    keys.clear()
    const p = player.root.position
    const path = map.plan(p.x, p.z, x, z)
    if (!path.length) {
      stopNavigation()
      opts.onSelect?.(null)
      return false
    }
    player.path = path
    target = name ? { name, card } : null
    const [a, b] = path[path.length - 1]
    marker.position.set(a, floorY(a, b) + 0.037, b)
    marker.visible = true
    opts.onSelect?.(name)
    return true
  }
  function relocate(site) {
    stopNavigation()
    setPosition(player, ...site.door)
    player.root.rotation.y = player.facing = azimuth
    door.sample(...site.door)
    if (door.near !== '码头') island.post.clear()
    door.enter()
    place = site.name
    snap = true
  }
  function focus(name, instant = false) {
    if (!player || !playable()) return false
    const site = sites.find((s) => s.name === name)
    if (!site) {
      cancelWalk()
      return false
    }
    if (!instant) return moveTo(...site.door, site.name)
    clearMotion()
    relocate(site)
    door.publish(opts.onProximity)
    return true
  }
  function rotate(delta = 1) {
    if (playable()) wantedAngle += (Number(delta) * Math.PI) / 4
  }
  function zoom(factor = 1) {
    if (playable()) wantedScale = clamp(wantedScale * factor, 0.48, 2.35)
  }
  function recenter() {
    if (!playable()) return
    wantedAngle = azimuth + opposite(-0.31, azimuth)
    wantedScale = 1
    snap = true
  }
  function getPosition() {
    if (!player && returnView) return { ...returnView.position }
    const p = player?.root.position ?? center
    return { x: p.x, z: p.z, place, near: player ? door.near : null }
  }
  function forget(actor) {
    labels.get(actor)?.remove()
    labels.delete(actor)
    removePerson(actor.root)
    actors.delete(actor.id)
  }
  function person(p, self = false) {
    const requested = self ? 'idle' : (p.pose ?? poseFor(p.activity, p.place))
    // Do not create workbenches across the live walking paths.
    const pose =
      !shot && (deskPoses.has(requested) || byBoard(requested) || requested === 'wake') ? 'idle' : requested
    const key = JSON.stringify([
      p.look,
      self ? '' : p.place,
      pose,
      pose === 'sill' ||
      pose === 'fair' ||
      pose === 'break' ||
      pose === 'bread' ||
      pose === 'bench' ||
      shot?.action === 'meet'
        ? shotKey
        : '',
    ])
    let actor = actors.get(p.id)
    if (actor?.key === key) return actor
    const prev = actor?.root.position.clone(),
      facing = actor?.facing
    if (actor) forget(actor)
    actor = {
      ...makePerson(painted, p.look, pose, shot),
      pose,
      id: p.id,
      key,
      path: [],
      facing: facing ?? azimuth,
    }
    actor.root.rotation.y = actor.facing
    if (prev) actor.root.position.copy(prev)
    scene.add(actor.root)
    actors.set(p.id, actor)
    if (!self && state.mode === 'play') tag(actor, p.name, () => opts.onPerson?.(p.id), true)
    return actor
  }
  function update(next) {
    if (closed) return
    wake()
    maskedAngle = NaN
    windowFrame = null
    const previous = state
    const newIsland = !previous || previous.seed !== next.seed || previous.island !== next.island
    const reset = newIsland || previous.mode !== next.mode
    // Watching reconstructs a historical cast which can include person -1.
    // Store only the live view, never copy a shot's location into the player.
    if (previous?.mode === 'play' && next.mode === 'watch' && player) {
      returnView = {
        island: previous.island,
        seed: previous.seed,
        position: getPosition(),
        facing: player.facing,
        yaw: player.root.rotation.y,
        azimuth,
        wantedAngle,
        scale,
        wantedScale,
        center: center.clone(),
        snap,
      }
    }
    const key =
      next.mode === 'watch'
        ? JSON.stringify([
            next.place,
            next.minute,
            next.direction,
            next.people,
            next.sillAction,
            next.sill,
            next.fairPage,
            next.breakPose,
            next.meetingPose,
            next.peerGift,
            next.bread,
            next.bench,
          ])
        : ''
    const newShot = key && (reset || key !== shotKey)
    shotKey = key
    if (!key) shot = null
    else if (newShot) shot = directShot(next)
    state = { ...next, print: null, sill: null, fairPage: null, breakPose: null, bread: null, bench: null }
    if (state.paused || reset) clearMotion()
    if (
      reset ||
      state.paused ||
      previous.paused !== state.paused ||
      (motion.matches && state.mode === 'play')
    )
      stamp = 0
    if (reset) {
      stopNavigation()
      for (const actor of actors.values()) forget(actor)
      player = null
      if (newIsland) {
        if (island) {
          island.post.clear()
          disposeScene(island.group)
        }
        island = islandScene(next.seed ?? 0, painted, time, night, dusk, software, { cloud, mist, breeze })
        scene.add(island.group)
        map = walkMap(island.obstacles)
        renderer.shadowMap.needsUpdate = true
        for (const prop of island.occluders) prop.userData.box = new T.Box3().setFromObject(prop)
        island.cottage = island.buildings.find((m) => m.userData.place === '住处')
        island.sill = liveSill(island.cottage, placeAt('住处'), painted)
      } else {
        // The scenery only depends on the island seed. Reuse its geometry and
        // baked ground on a local cut, but never reuse a performer or a fade.
        for (const prop of island.occluders) {
          prop.visible = true
          prop.material = painted
          prop.renderOrder = 0
        }
      }
      labels.clear()
      overlay.replaceChildren()
      if (next.mode === 'play') for (const s of sites) tag(s, s.name, () => focus(s.name))
      scale = wantedScale = 1
      azimuth = wantedAngle = next.mode === 'watch' ? -0.21 : -0.31
      if (next.mode === 'play') place = next.place
      snap = true
    }
    if (newShot) {
      azimuth = wantedAngle = shotAngle(shot, next.place)
      shotStart = time.value
      snap = true
    }
    inputLayer()
    lighting(sun, sky, next.minute ?? 690, night, dusk)
    breeze.value = next.weather === '海风' ? 1.85 : next.weather === '小雨' ? 1.3 : 1
    cloud.value = { 多云: 0.45, 小雨: 1, 浓雾: 0.81 }[next.weather] ?? 0
    mist.value = next.weather === '浓雾' ? 1 : 0
    island.rain.visible = next.weather === '小雨'
    sun.intensity *= 1 - 0.58 * cloud.value
    sky.color.lerp(new T.Color(0xc6e2f1), cloud.value * (1 - night.value) * 0.65)
    fog.color.set(0xd5e9eb).lerp(new T.Color(0x354a6c), night.value)
    scene.fog = mist.value ? fog : null
    if (next.mode === 'play') {
      const isNew = !player
      player = person({ id: -1, look: next.look, place: next.place }, true)
      if (
        returnView &&
        returnView.island === next.island &&
        returnView.seed === next.seed &&
        returnView.position.place === next.place
      ) {
        const saved = returnView
        setPosition(player, saved.position.x, saved.position.z)
        player.facing = saved.facing
        player.root.rotation.y = saved.yaw
        azimuth = saved.azimuth
        wantedAngle = saved.wantedAngle
        scale = saved.scale
        wantedScale = saved.wantedScale
        center.copy(saved.center)
        snap = saved.snap
        door.sample(saved.position.x, saved.position.z)
      } else if (isNew && next.away) {
        // The saved point is the first step outside the door, never a live
        // instruction to steer the player back there on subsequent updates.
        const { x, z } = next.away
        const valid = map.clear(x, z) && !nearbyDoor(x, z) && map.plan(x, z, ...placeAt('码头').door).length
        const [a, b] = valid ? [x, z] : [0, 2.17]
        setPosition(player, a, b)
        door.sample(a, b)
      } else if (isNew || (next.place !== previous.place && next.place !== place)) {
        relocate(placeAt(next.place))
      }
      returnView = null
    }
    // In the maker's line of sight the table fills the entire picture.
    // Leave the roof, rain and outdoor props outside that indoor shot.
    if (!island.group.visible && !shot?.bench) renderer.shadowMap.needsUpdate = true
    island.group.visible = !shot?.bench
    island.post.show(publicPrint(next, door.near))
    island.sill.show(next.mode === 'play' ? sillOnScreen(next, door.near) : null)
    // A live clock refresh underneath the player must not restart a recorded walk.
    if (shot && !newShot) return
    const people = next.mode === 'intro' ? [] : (shot?.cast ?? next.people ?? [])
    const wanted = new Set(people.map((p) => p.id))
    for (const actor of actors.values()) if (actor !== player && !wanted.has(actor.id)) forget(actor)
    const occupied = new Map()
    const pair = shot?.action === 'talk' && people.length === 2
    // Reserve each doorway for the player, and use the nearest remaining
    // walkable position for each other person at this destination.
    const reserved = next.mode === 'play' ? sites.map((s) => s.door) : []
    if (player) reserved.push([player.root.position.x, player.root.position.z])
    for (const p of people) {
      const site = placeAt(p.place)
      const existing = actors.has(p.id)
      const actor = person(p)
      const index = occupied.get(site.name) ?? 0
      occupied.set(site.name, index + 1)
      const [x, z] = site.door
      if (shot?.bench) {
        setPosition(actor, site.x, site.z)
        actor.root.position.y += 0.82
        actor.facing = actor.root.rotation.y = 0
        actor.tableLight.intensity = 0.24 + 1.35 * night.value + 0.29 * cloud.value
        continue
      }
      if (shot?.action === 'bread') {
        const [a, b, floor] = breadMark(site)
        setPosition(actor, a, b)
        actor.root.position.y += floor
        actor.facing = actor.root.rotation.y = 0
        actor.tableLight.intensity =
          (indoors(site.name) ? 0.72 : 0.12) + 3.46 * night.value + 0.6 * cloud.value
        continue
      }
      if (shot?.action === 'meet') {
        const [a, b, yaw] = meetingMark(meetingCenter(site), azimuth, p.pose !== 'meet')
        setPosition(actor, a, b)
        actor.facing = actor.root.rotation.y = yaw
        continue
      }
      // Keep both faces at the same depth, even at an oblique camera angle.
      const offset = index ? 0.644 : -0.644
      const beach = site.name === '海边'
      const spot = [
        x + Math.cos(azimuth) * offset + (beach ? 0.23 : 0),
        z - Math.sin(azimuth) * offset + (beach ? 0.33 : 0),
      ]
      const [a, b] =
        pair && map.clear(...spot) ? spot : standingSpot(site, map, reserved, next.mode === 'watch' && !index)
      reserved.push([a, b])
      const side = Math.sign(a - site.door[0])
      if (!existing || reset || next.mode === 'watch') {
        setPosition(actor, a, b)
        const work = shot && deskPoses.has(actor.pose)
        const profile = actor.pose === 'telescope' ? 0.86 : actor.pose === 'fair' ? 0.055 : work ? 0.32 : 0
        actor.facing = actor.root.rotation.y =
          azimuth + (pair ? (index ? -1.08 : 1.08) : profile - side * 0.23)
        if (shot && byBoard(actor.pose)) {
          const anchor = island.post.frame.position
          setPosition(actor, anchor.x + 1.139, anchor.z + 0.35)
          actor.facing = actor.root.rotation.y = -1.173
        }
        if (shot && actor.pose === 'break') {
          const seat = breakLayout(shot.breakPose)
          if (seat.indoor) {
            actor.root.position.copy(island.cottage.position)
            actor.root.position.y += seat.floor
          } else setPosition(actor, x + seat.dx, z + seat.dz)
          actor.facing = actor.root.rotation.y = 0
        }
        if (shot && (actor.pose === 'wake' || actor.pose === 'sill')) {
          actor.root.position.copy(island.cottage.position)
          actor.root.position.x += 0.94 * (actor.pose === 'sill' ? shot.sill.side : -1)
          actor.root.position.y += actor.pose === 'sill' ? sillHeight : 1.25
          actor.root.position.z += (site.d - 0.37) / 2 + 0.125
          actor.facing = actor.root.rotation.y = 0
        }
        if (shot && actor.pose === 'walk') {
          // The shore path is on the sand, in front of the parasol and trees.
          // Stay behind the mooring posts on the narrow part of the quay.
          const z0 = site.name === '海边' ? 7.64 : b
          setPosition(actor, a, z0)
          const end = (sign) => {
            for (let distance = 1.48; distance >= 0.23; distance -= 0.1) {
              const u = a + (site.name === '码头' ? 0 : sign * distance)
              const v = z0 + (site.name === '码头' ? sign * distance : 0)
              if (map.openLine(a, z0, u, v)) return [u, v]
            }
            return [a, z0]
          }
          actor.stroll = [end(-1), end(1)]
          actor.nextStop = site.name === '码头' || azimuth > 0 ? 1 : 0
          actor.path = []
        }
      } else if (a !== actor.gotoX || b !== actor.gotoZ) {
        const pos = actor.root.position
        actor.path = map.plan(pos.x, pos.z, a, b)
      }
      actor.gotoX = a
      actor.gotoZ = b
      actor.place = site.name
      actor.name = p.name
      const label = labels.get(actor)
      if (label && label.textContent !== p.name) {
        label.textContent = p.name
        label.setAttribute('aria-label', '找' + p.name)
      }
    }
    if (playable()) door.publish(opts.onProximity)
  }

  function arrive(name, manual, card = false) {
    if (!name || !playable() || door.near !== name) return
    door.enter()
    place = name
    opts.onArrive?.(name, card ? { manual, card: true } : { manual })
  }
  function visitPost() {
    if (!playable() || !player) return
    cancelWalk()
    if (!playable()) return
    if (door.near === '码头' && state.place === '码头' && !state.away) arrive('码头', false, true)
    else moveTo(...placeAt('码头').door, '码头', true)
  }
  function checkEntry() {
    if (door.near !== door.entered) arrive(door.near, true)
  }
  function separatePeople() {
    if (!player || !playable()) return
    const p = player.root.position,
      occupied = [[p.x, p.z]]
    for (const actor of actors.values()) {
      if (actor === player) continue
      const pos = actor.root.position
      const offset = yieldPosition(pos.x, pos.z, occupied, map)
      if (offset) {
        setPosition(actor, ...offset)
        if (actor.path.length && !map.openLine(...offset, ...actor.path[0])) {
          actor.path = map.plan(...offset, actor.gotoX, actor.gotoZ)
        }
      }
      occupied.push([pos.x, pos.z])
    }
  }
  function advance(actor, dt, still) {
    const p = actor.root.position
    if (shot && actor.stroll && !actor.path.length) {
      actor.path = [actor.stroll[actor.nextStop]]
      actor.nextStop = 1 - actor.nextStop
    }
    const keyboard = actor === player && playable()
    const k = (key) => (keys.has(key) ? 1 : 0)
    const x = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft')
    const z = k('KeyS') + k('ArrowDown') - k('KeyW') - k('ArrowUp')
    const manual = keyboard && (x || z)
    const speed =
      actor !== player
        ? shot?.action === 'walk'
          ? 1.01
          : 1.76
        : manual
          ? keys.has('ShiftLeft') || keys.has('ShiftRight')
            ? 5.5
            : 3.45
          : 4.25
    let budget = speed * dt,
      moving = false
    if (state.mode === 'play' && !playable()) budget = 0
    const route = actor.path
    while (budget > 0.00001 && (manual || actor.path.length)) {
      let dx, dz
      if (manual) {
        dx = Math.cos(azimuth) * x + Math.sin(azimuth) * z
        dz = Math.cos(azimuth) * z - Math.sin(azimuth) * x
      } else {
        dx = actor.path[0][0] - p.x
        dz = actor.path[0][1] - p.z
      }
      const length = Math.hypot(dx, dz)
      const step = Math.min(0.075, budget, length)
      if (length > 0) {
        actor.facing = Math.atan2(dx, dz)
        dx *= step / length
        dz *= step / length
        if (manual && !map.openLine(p.x, p.z, p.x + dx, p.z + dz)) {
          if (map.openLine(p.x, p.z, p.x + dx, p.z)) dz = 0
          else if (map.openLine(p.x, p.z, p.x, p.z + dz)) dx = 0
          else break
        }
        const a = p.x + dx,
          b = p.z + dz
        setPosition(actor, a, b)
        moving = true
        if (actor === player) {
          door.sample(a, b)
          if (door.near !== '码头' && island.post.paper.material.map) island.post.clear()
          if (door.near !== '住处') island.sill.clear()
          door.publish(opts.onProximity)
          if (manual) checkEntry()
          // Callbacks may open a modal, cancel the route or move the player.
          if (actor !== player || route !== actor.path || !playable()) break
        }
      }
      budget -= step
      if (!manual && length <= step + 0.00001) {
        actor.path.shift()
        if (!actor.path.length) {
          actor.facing = azimuth
          if (actor === player) {
            marker.visible = false
            const goal = target
            target = null
            if (goal) arrive(goal.name, false, goal.card)
            else checkEntry()
            break
          }
        }
      }
    }
    const delta = opposite(actor.facing, actor.root.rotation.y)
    actor.root.rotation.y += delta * (1 - Math.exp(-dt * 13))
    let t = shot ? time.value - shotStart : time.value + (Number(actor.id) || 0) * 0.721
    // A slow frame can span the instant of contact with the soup or a pencil stroke.
    // Show that instant once without shifting any later action or the clock.
    if ((shot?.bread || shot?.bench) && dt > 0.05) {
      const contact = shot.bench ? benchStill[shot.bench.beat] : breadStill[shot.bread.stage]
      if (t >= contact && t - dt < contact) t = contact
    }
    actor.animate(still ?? t, dt, moving)
  }

  // Long subtitles and landscape phones leave different amounts of room
  // for the hands. Measure on resize or cut, never per animation frame.
  function frameWindow(aspect, fair, layout) {
    const cinema = container.parentElement?.querySelector('#cinema')
    const header = cinema?.querySelector('.cinema-head')
    const top = header ? header.offsetTop + header.offsetHeight : 0
    const sub = cinema?.querySelector('.subtitle')
    const beside =
      (layout === meetingLayout || layout === breadLayout || layout === benchLayout) &&
      sub &&
      getComputedStyle(sub)
        .getPropertyValue(layout === benchLayout ? '--first-side' : '--beside')
        .trim() === '1'
    if (layout === benchLayout) layout = benchWindow(shot.bench)
    const bottom = beside ? height : sub?.offsetTop || height
    const roomAspect = beside ? Math.max(1, sub.offsetLeft - 12) / height : aspect
    const room = Math.max(height * 0.31, bottom - top - 12)
    const span = layout
      ? Math.max(layout.minimum ?? 2.1, layout.width / roomAspect, (layout.height * height) / room)
      : fair
        ? Math.max(2.08, 1.41 / aspect, (1.6 * height) / room)
        : Math.max(1.54, 1.25 / aspect, (1.03 * height) / room)
    const elevation = layout?.elevation ?? (fair ? 0.344 : 0.194)
    const y =
      (layout?.y ?? (fair ? 0.93 : -0.025)) +
      ((top + bottom - height) * span) / (2 * height * Math.cos(elevation))
    const x = beside ? ((width - sub.offsetLeft) * span) / (2 * height) : 0
    return { span, elevation, x, y }
  }

  function positionCamera(dt) {
    const aspect = width / height
    const intro = state.mode === 'intro',
      watch = state.mode === 'watch'
    const sleeping = shot?.action === 'sleep'
    const waking = shot?.action === 'wake'
    const tending = shot?.action === 'sill'
    const fair = shot?.action === 'fair'
    const seat = shot?.action === 'break' ? breakLayout(shot.breakPose) : null
    const meeting = shot?.action === 'meet'
    const meal = shot?.action === 'bread'
    const layout = meeting ? meetingLayout : meal ? breadLayout : shot?.bench ? benchLayout : seat
    const close = tending || fair || !!layout
    if (close && !windowFrame) {
      windowFrame = frameWindow(aspect, fair, layout)
      if (meeting || meal || shot?.bench) snap = true
    }
    const posting = byBoard(shot?.action)
    const follow = 1 - Math.exp(-dt * 10)
    azimuth += (wantedAngle - azimuth) * follow
    scale += (wantedScale - scale) * follow
    const viewH = intro
      ? Math.max(22, 43 / aspect)
      : watch
        ? sleeping
          ? Math.max(6.25, 4.85 / aspect)
          : close
            ? windowFrame.span
            : waking
              ? Math.max(2.15, 1.89 / aspect)
              : posting
                ? Math.max(3.55, 3.14 / aspect)
                : Math.max(4.15, 3.05 / aspect)
        : clamp(16.8 / aspect, 9.3, 15.5) / scale
    const viewW = viewH * aspect,
      elevation = close
        ? windowFrame.elevation
        : waking
          ? 0.267
          : posting
            ? 0.456
            : watch
              ? (shots[state.place]?.[1] ?? 0.5)
              : intro
                ? 0.744
                : 0.72
    if (intro) {
      const shift = viewW * (aspect < 0.92 ? 0.04 : 0.182)
      destination.set(-Math.cos(azimuth) * shift, 1.28, Math.sin(azimuth) * shift)
    } else if (watch) {
      const site = placeAt(state.place)
      const [x, z] = meeting ? meetingCenter(site) : site.door
      if (sleeping) destination.set(site.x, floorY(site.x, site.z) + 1.12, site.z + 0.3)
      else if (meeting) {
        destination.set(
          x + Math.cos(azimuth) * windowFrame.x,
          floorY(x, z) + windowFrame.y,
          z - Math.sin(azimuth) * windowFrame.x,
        )
      } else if (posting) {
        const anchor = island.post.frame.position
        destination.set(anchor.x + 0.374, 1.224, anchor.z + 0.102)
      } else if ((waking || close || shot.action === 'walk') && actors.size) {
        const p = actors.get(shot.cast.find((p) => p.pose === shot.action).id).root.position
        if (seat) destination.set(p.x + seat.x, p.y + windowFrame.y, p.z + seat.z)
        else if (meal || shot?.bench)
          destination.set(
            p.x + Math.cos(azimuth) * windowFrame.x,
            p.y + windowFrame.y,
            p.z + layout.z - Math.sin(azimuth) * windowFrame.x,
          )
        else if (fair)
          destination.set(p.x + 0.36 * Math.sin(azimuth), p.y + windowFrame.y, p.z + 0.36 * Math.cos(azimuth))
        else if (tending) destination.set(p.x, p.y + windowFrame.y, p.z + 0.22)
        else destination.set(p.x, p.y + (waking ? -0.18 : 0.51), p.z)
      } else destination.set(x, floorY(x, z) + 0.51, z)
    } else {
      destination.copy(player.root.position)
      destination.y += 0.87
      // Look slightly inland at the quay so that the paths stay in sight.
      const coastal = clamp((radius(destination.x, destination.z) - 0.68) * 1.86, 0, 1)
      const pull = (coastal * 0.189) / scale
      destination.x *= 1 - pull
      destination.z *= 1 - pull
    }
    center.lerp(destination, snap ? 1 : follow)
    snap = false
    // In the short opening vignette only, move the frame around the
    // subject. Don't move actors, their evidence or the live camera.
    if (watch && !close && !windowFrame) {
      const cinema = container.parentElement?.querySelector('#cinema.single-scene')
      const panel = cinema?.querySelector('.subtitle')
      const header = cinema?.querySelector('.cinema-head')
      windowFrame = {}
      if (panel && header) {
        const aside = getComputedStyle(panel).getPropertyValue('--first-side').trim() === '1'
        const top = header.offsetTop + header.offsetHeight
        const targetX = aside ? panel.offsetLeft / 2 : width / 2
        const targetY = aside
          ? (height + top) / 2
          : Math.max(top + (height * 1.15) / viewH + 8, (top + panel.offsetTop) / 2 + 6)
        windowFrame.shiftX = (0.5 - targetX / width) * viewW
        windowFrame.shiftY = (targetY / height - 0.5) * viewH
      }
    }
    const shiftX = windowFrame?.shiftX ?? 0,
      shiftY = windowFrame?.shiftY ?? 0
    Object.assign(camera, {
      left: shiftX - viewW / 2,
      right: shiftX + viewW / 2,
      top: shiftY + viewH / 2,
      bottom: shiftY - viewH / 2,
    })
    camera.position.set(Math.sin(azimuth) * 40, Math.tan(elevation) * 40, Math.cos(azimuth) * 40).add(center)
    // Frame the window from just outside the sill so street lamps,
    // their halos and the beach parasol cannot hide the actor's hands.
    camera.near = tending || meal ? camera.position.distanceTo(center) - (meal ? 1.61 : 1) : 0.1
    if (mist.value) {
      const distance = camera.position.distanceTo(center)
      fog.near = distance - 1.16
      fog.far = distance + 13
    }
    camera.lookAt(center)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    if (intro || shot?.bench) return
    const at = player?.root.position ?? center
    if (Math.abs(maskedAngle - azimuth) < 0.001 && maskedAt.distanceToSquared(at) < 0.0001) return
    maskedAngle = azimuth
    maskedAt.copy(at)
    const subject = player ? [player] : Array.from(actors.values())
    // The silhouette of a pitched roof or a tree occupies much less than
    // its box. Only cut an object once a ray hits an actual visible surface.
    mask.ray.direction.copy(center).sub(camera.position).normalize()
    mask.far = camera.position.distanceTo(center)
    const samples = layout
      ? layout.samples
      : fair
        ? [
            [0, 1.11],
            [-0.34, 0.71, 0.4],
            [0.34, 0.71, 0.4],
            [0, 0.72, 0.4],
            [-0.44, 0.5, 0.77],
            [0.44, 0.5, 0.77],
            [0, 0.5, 0.77],
            [-0.22, 0.36, 0.9],
            [0.22, 0.36, 0.9],
            [0, 0.36, 0.9],
          ]
        : waking
          ? [[0, 0]]
          : watch
            ? [
                [0, 1.11],
                [0, 0.36],
                [-0.27, 0.78],
                [0.27, 0.78],
                [0, 0.09],
              ]
            : [
                [0, 1.11],
                [0, 0.36],
              ]
    for (const prop of island.occluders) {
      const fade =
        (seat?.indoor && prop === island.cottage) ||
        (meal && indoors(state.place) && prop.userData.place === state.place) ||
        (!tending &&
          subject.some((actor) =>
            samples.some(([dx, dy, dz = 0]) => {
              const origin = mask.ray.origin
                .copy(actor.root.position)
                .addScaledVector(mask.ray.direction, -mask.far)
              origin.y += dy
              origin.x += dx * Math.cos(azimuth) + dz * Math.sin(azimuth)
              origin.z += dz * Math.cos(azimuth) - dx * Math.sin(azimuth)
              if (!mask.ray.intersectsBox(prop.userData.box)) return false
              maskHits.length = 0
              prop.raycast(mask, maskHits)
              return maskHits.length > 0
            }),
          ))
      prop.visible = !(watch && fade)
      prop.material = fade ? cutaway : sleeping && prop.userData.place === state.place ? dark : painted
      prop.renderOrder = fade ? 3 : 0
    }
    island.sill.reveal(island.cottage.material !== cutaway)
    const { frame, paper } = island.post
    paper.visible = !!paper.material.map && frame.material !== cutaway
    paper.material.color.setScalar(1 - 0.41 * night.value)
    maskHits.length = 0
  }
  function positionLabels() {
    if (!playable()) return
    const playerPos = player.root.position
    vector.copy(playerPos).project(camera)
    const footX = (vector.x + 1) * width * 0.5,
      footY = (1 - vector.y) * height * 0.5
    vector.copy(playerPos)
    vector.y += 1.77
    vector.project(camera)
    const headY = (1 - vector.y) * height * 0.5
    const used = []
    const placeLabel = (key, x, y, z, maxDist) => {
      const node = labels.get(key)
      if (!node) return
      const dist = Math.hypot(center.x - x, center.z - z)
      vector.set(x, y, z).project(camera)
      const left = Math.round((vector.x + 1) * width * 0.5),
        top = Math.round((1 - vector.y) * height * 0.5)
      const hide =
        dist > maxDist ||
        left < 38 ||
        left > width - 38 ||
        top < 36 ||
        top > height - 90 ||
        (left < 232 && top < 137) ||
        (left > width - 138 && top < 114) ||
        (Math.abs(footX - left) < 55 && top > headY && top < footY + 25) ||
        used.some(([a, b]) => Math.abs(a - left) < 79 && Math.abs(b - top) < 32)
      if (hide) {
        node.style.display = 'none'
        return
      }
      node.style.display = 'block'
      node.style.transform = 'translate(' + left + 'px,' + top + 'px) translate(-50%,-100%)'
      used.push([left, top])
    }
    for (const a of actors.values())
      if (a !== player) {
        const p = a.root.position
        placeLabel(a, p.x, p.y + 1.84, p.z, 14)
      }
    for (const s of sites) {
      const prop = island.buildings.find((m) => m.userData.place === s.name)
      if (prop?.material === cutaway) {
        labels.get(s).style.display = 'none'
        continue
      }
      placeLabel(s, s.x, floorY(s.x, s.z) + s.h + 0.1, s.z, Math.max(7, 11 / scale))
    }
  }
  function tick(now) {
    if (closed) return
    frame = 0
    if (!state || !width || !height || document.hidden) return
    // Reuse an exposure until a new shot, resize, context restore or
    // motion change. The bench fills the screen, with no sea or weather
    // left to animate once the hands are at rest.
    if (windowFrame?.held && (motion.matches || shot?.bench)) {
      if (shot?.bench) stamp = 0
      return
    }
    const paused = state.mode === 'play' && state.paused
    if (!paused) wake()
    const moving =
      !paused &&
      state.mode === 'play' &&
      (keys.size ||
        pan ||
        (snap && stamp) ||
        Math.abs(wantedScale - scale) > 0.001 ||
        Math.abs(wantedAngle - azimuth) > 0.001 ||
        (!snap && center.distanceToSquared(destination) > 0.000004) ||
        Array.from(actors.values()).some((a) => a.path.length))
    const { interval, slow, settling, starting, stopping } = pace.plan(now, {
      mode: state.mode,
      paused,
      moving,
      still: motion.matches,
    })
    if (stamp && !starting && !stopping && now - stamp < interval) return
    // An input after a long still frame should not spend idle time walking.
    const dt = stamp && !starting ? Math.min(slow && shot?.bread ? 0.34 : 0.22, (now - stamp) / 1000) : 1 / 60
    // Don't switch resolution repeatedly within the same walk when the
    // cheaper buffer itself relieves the pressure that triggered it.
    // Restore a full-resolution image before the last pose is held,
    // including on software renderers that skip much of a gesture.
    const elapsed = time.value - shotStart
    const gesture =
      (shot?.bread && elapsed < 3.4) ||
      (shot?.bench && shot.bench.beat !== 'show' && elapsed < benchRest - 0.3)
    const economize = (slow || reduced) && (settling || (!!gesture && !motion.matches))
    if (economize !== reduced) {
      reduced = economize
      resize()
    }
    stamp = now
    const still = !motion.matches
      ? null
      : shot?.meetingPose
        ? meetingStill[shot.meetingPose]
        : shot?.bread
          ? breadStill[shot.bread.stage]
          : shot?.bench
            ? benchStill[shot.bench.beat]
            : null
    if (still == null) time.value += dt
    if (state.mode === 'play' && !playable()) keys.clear()
    for (const actor of actors.values()) advance(actor, dt, still)
    if (closed) return
    separatePeople()
    const hideWindow =
      shot?.action === 'sleep' ||
      (shot?.action === 'break' && breakLayout(shot.breakPose).indoor) ||
      (shot?.action === 'bread' && indoors(state.place))
    island.animate(time.value, hideWindow ? state.place : null, shot?.action)
    marker.scale.setScalar(1 + Math.sin(time.value * 6) * 0.13)
    positionCamera(dt)
    positionLabels()
    renderer.render(scene, camera)
    if (!paused) pace.drawn(now)
    if (shot?.bench && windowFrame)
      windowFrame.held = motion.matches || shot.bench.beat === 'show' || time.value - shotStart >= benchRest
    else if ((shot?.meetingPose || shot?.bread) && windowFrame) windowFrame.held = motion.matches
  }

  function pick(event) {
    const r = canvas.getBoundingClientRect()
    mouse.set(((event.clientX - r.left) * 2) / r.width - 1, 1 - ((event.clientY - r.top) * 2) / r.height)
    ray.setFromCamera(mouse, camera)
    const stand = island.post.frame
    const board =
      stand.visible && stand.material !== cutaway
        ? ray.intersectObject(stand, false).find((h) => h.point.y > 1.04)
        : null
    for (const actor of actors.values())
      if (actor !== player) {
        const p = actor.root.position
        vector.set(p.x, p.y + 0.87, p.z).project(camera)
        // A generous touch target around a person mustn't steal a tap on
        // the timber behind them. Use the actual nearest surface there.
        const close =
          Math.hypot((vector.x - mouse.x) * r.width * 0.5, (vector.y - mouse.y) * r.height * 0.5) < 23
        if (
          (!board && close) ||
          ray.intersectObject(actor.root, true)[0]?.distance < (board?.distance ?? Infinity)
        ) {
          opts.onPerson?.(actor.id)
          return
        }
      }
    const hit = ray.intersectObjects(island.buildings, false).find((h) => h.object.material !== cutaway)
    if (board && (!hit || board.distance < hit.distance)) {
      visitPost()
      return
    }
    if (hit) {
      focus(hit.object.userData.place)
      return
    }
    if (!ray.ray.intersectPlane(plane, vector)) return
    const { x, z } = vector
    if (z > 10.6 && z < 13.62 && Math.abs(x) < 2.2) focus('码头')
    else if (radius(x, z) < 1.12 || (z > 7 && z < 13.5 && Math.abs(x) < 1.2)) moveTo(x, z)
  }
  listen(canvas, 'contextmenu', (e) => e.preventDefault())
  listen(
    canvas,
    'wheel',
    (e) => {
      if (!playable()) return
      e.preventDefault()
      zoom(Math.exp(-clamp(e.deltaY, -250, 250) * 0.00128))
    },
    { passive: false },
  )
  listen(canvas, 'pointerdown', (e) => {
    if (!playable()) return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY })
    pan = e.button !== 0 || pointers.size > 1
    lastPinch = pinchDistance()
  })
  function pinchDistance() {
    const [a, b] = pointers.values()
    return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }
  listen(canvas, 'pointermove', (e) => {
    const p = pointers.get(e.pointerId)
    if (!playable() || !p) return
    const dx = e.clientX - p.x
    p.x = e.clientX
    p.y = e.clientY
    if (Math.hypot(e.clientX - p.startX, e.clientY - p.startY) > 6) pan = true
    if (pan) {
      canvas.style.cursor = 'grabbing'
      if (pointers.size === 1) wantedAngle -= dx * 0.007
      else {
        const distance = pinchDistance()
        if (distance > 5 && lastPinch > 5) zoom(distance / lastPinch)
        lastPinch = distance
      }
    }
  })
  listen(canvas, 'pointerup', (e) => {
    if (playable() && pointers.has(e.pointerId) && !pan && e.button === 0) pick(e)
    pointers.delete(e.pointerId)
    if (!pointers.size) clearPointer()
    else lastPinch = pinchDistance()
  })
  listen(canvas, 'pointercancel', clearPointer)
  listen(document, 'visibilitychange', () => {
    clearMotion()
    repaint()
  })
  listen(document, 'focusin', (e) => {
    if (formTarget(e.target)) clearMotion()
  })
  listen(window, 'blur', clearMotion)
  listen(window, 'keydown', (e) => {
    if (
      !playable() ||
      e.defaultPrevented ||
      e.isComposing ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      formTarget(e.target) ||
      !keyCodes.includes(e.code)
    )
      return
    if (e.code === 'Space' && e.target.closest?.('button,a')) return
    e.preventDefault()
    if (e.repeat) return
    if (e.code === 'KeyQ') return rotate(-1)
    if (e.code === 'KeyE') return rotate(1)
    if (e.code === 'Space') return recenter()
    if (!e.code.startsWith('Shift')) stopNavigation(true)
    keys.add(e.code)
  })
  listen(window, 'keyup', (e) => keys.delete(e.code))
  function destroy() {
    if (closed) return
    closed = true
    clearTimeout(recovery)
    cancelAnimationFrame(frame)
    abort.abort()
    observer.disconnect()
    island?.post.clear()
    disposeScene(scene)
    dark.dispose()
    cutaway.dispose()
    painted.dispose()
    renderer.dispose()
    if (!lost) renderer.forceContextLoss()
    canvas.remove()
    overlay.remove()
  }
  wake()
  return { update, focus, rotate, zoom, recenter, cancelWalk, getPosition, destroy }
}

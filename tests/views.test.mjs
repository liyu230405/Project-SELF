import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newSave, branch } from '../src/storage.js'
import { interiors } from '../src/layout.js'
import { advance, post, sampleCP } from '../src/sim.js'
import { crossUI, crossActions, meet } from '../src/cross.js'
import { portalScreens, portalActions } from '../src/portal.js'
import { networkScreens, networkActions } from '../src/network.js'
import { deskScreens, deskActions } from '../src/desk.js'
import { pieceScreens, pieceActions } from '../src/workshop.js'
import { islandScreens, islandActions } from '../src/island.js'
import { letterViews, letterActions } from '../src/postoffice.js'
import { readFileSync } from 'node:fs'
const screens = {
  ...letterViews,
  ...networkScreens,
  ...islandScreens,
  ...portalScreens,
  ...crossUI,
  ...deskScreens,
  ...pieceScreens,
}
const acts = {
  ...letterActions,
  ...networkActions,
  ...islandActions,
  ...portalActions,
  ...crossActions,
  ...deskActions,
  ...pieceActions,
}
const builtins = new Set(
  Array.from(
    readFileSync(new URL('../src/main.js', import.meta.url), 'utf8').matchAll(/case\s+['"]([^'"]+)['"]/g),
    (v) => v[1],
  ),
)
const setup = () => {
  const r = newSave(sampleCP(), { seed: 12 }),
    w = r.lines[0]
  const other = branch(r, 777)
  r.index = 0
  advance(w, 1440)
  for (const line of r.lines) {
    line.people[0].mood = 70
    line.people[0].energy = 65
    line.people[0].activity = '准备去码头'
  }
  meet(w, other)
  w.cards.push({ question: 'card', answer: 'answer', n: 1 })
  w.sketches.push({ name: 'photo', url: 'data:image/jpeg;base64,YQ==', at: 20 })
  w.plans.push({ label: 'todo', at: w.min, done: false })
  w.papers.push({ title: 'article', body: 'document', at: w.min })
  return {
    r,
    w,
    host: 0,
    zone: 'home',
    readOnly: false,
    gate: { yes: true, text: 'hello' },
    recap: { title: '变化', events: w.track.slice(0, 3), used: 1430, passed: 1430 },
    stage: { layout: interiors(w, 'home'), quality: 'normal', mode: 'orbit', actors: [] },
    audio: { muted: true, music: true, ambient: true },
    candidate: r,
    draft: { page: 0, count: 64, cp: sampleCP() },
    top: { key: 'phone', value: '0' },
    puzzle: [true, false, true, false, false, false, true, false, true],
    puzzleMoves: 0,
    storyIndex: 0,
    saveLabel: '0',
  }
}
// The renderer needs only a pixel surface to build an avatar URL in a template.
globalThis.document = {
  createElement(k) {
    assert.equal(k, 'canvas')
    return {
      width: 0,
      height: 0,
      getContext: () => ({ fillRect() {}, save() {}, restore() {}, translate() {}, scale() {} }),
      toDataURL: () => 'data:image/png;base64,AA==',
    }
  },
}
function check(view) {
  assert.equal(typeof view.title, 'string')
  assert.equal(typeof view.body, 'string')
  const markup = [view.body, view.foot || '', view.bar || ''].join('\n')
  assert(!markup.includes('[object Object]'))
  assert(!markup.includes('undefined'))
  for (const [, k] of markup.matchAll(/data-do="([^"]+)"/g)) {
    assert(Object.hasOwn(screens, k) || Object.hasOwn(acts, k) || builtins.has(k), 'missing action ' + k)
  }
}
for (const [key, view] of Object.entries(screens)) {
  test('render / ' + key, () => {
    const a = setup()
    const values = {
      readLetter: a.w.letters[0].key,
      thread: a.w.posts[0].id,
      profile: 0,
      topic: '手工坊',
      dm: 0,
      personSite: 0,
      compare: 1,
      lineDetail: 1,
      meetInvite: 1,
      track: 0,
      piece: a.w.people[0].works?.[0]?.key,
      reviewCard: 0,
      photoView: 0,
      gift: 0,
      showItem: 0,
      editPaper: 0,
    }
    const v = String(values[key] ?? '')
    a.top = { key, value: v }
    check(view(a, v))
  })
}
test('interview / every step and text escaping', () => {
  const a = setup()
  for (let n = 0; n < 13; n++) {
    a.draft.page = n
    check(screens.interview(a))
  }
  const dangerous = '<img src=x onerror=1>'
  const item = post(a.w, -1, dangerous)
  const view = screens.thread(a, item.id)
  assert(!view.body.includes(dangerous))
  assert(view.body.includes('&lt;img'))
})

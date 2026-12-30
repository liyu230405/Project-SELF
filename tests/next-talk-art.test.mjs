import assert from 'node:assert/strict'
import { test } from 'node:test'
import { meetArt } from '../next/meet-art.js'
import { blank, freezeTree } from '../next/origin.js'
import { watchState } from '../next/scenes.js'
import { baseWorld, startRecord } from '../next/vault.js'

const epoch = Date.UTC(2024, 5, 1, 9)
const w = baseWorld(startRecord({ ...blank(epoch), name: '初冬', date: '2024-06-01', count: 2 }, epoch, 38))
const words = {
  ask: '提起那件作品',
  quote: '念出摘句',
  tell: '讲起这件作品',
  pass: '婉拒这个话题',
  quiet: '没有接话',
}
const options = { id: 'today' }

// Synthetic exposures at the same place, on the same visit. Only the
// person's gesture and the speaker change between these five drawings.
function exposure(pose, changes = {}) {
  const verb = words[pose]
  const mine = pose === 'ask' || pose === 'quote'
  const [actor, target] = mine ? [-1, 1] : [1, -1]
  const island = w.islands[2]
  const place = '图书馆'
  return watchState(w, {
    id: mine ? 101 : 102,
    appointment: 100,
    at: 6390,
    kind: 'conversation',
    meetingPose: pose,
    actor,
    target,
    island,
    place,
    verb,
    shot: { island, place, people: [actor, target], activity: verb },
    ...changes,
  })
}

test('谁开口就只画谁开口，念完以后纸条也没有换到另一人手里', () => {
  const drawings = new Set()
  const places = new Set()
  for (const pose of Object.keys(words)) {
    const state = freezeTree(exposure(pose))
    const svg = meetArt(state, options)
    assert.ok(svg.includes(`data-pose="${pose}"`))
    assert.ok(svg.includes(pose === 'quote' ? '念出手里的摘句' : words[pose]))
    const [setting, people] = svg.split('class="meet-other"')
    const [left, right] = people.split('class="meet-myself"')
    places.add(setting.slice(setting.indexOf('class="meet-place"')))
    drawings.add(people)
    assert.match(right, /translate\(500 0\) scale\(-1 1\)/)
    assert.equal(left.includes('class="meet-voice"'), pose === 'tell' || pose === 'pass')
    assert.equal(right.includes('class="meet-voice"'), pose === 'ask' || pose === 'quote')
    assert.doesNotMatch(left, /meet-slip/)
    assert.equal((right.match(/class="meet-slip"/g) ?? []).length, Number(pose === 'quote'))
    assert.doesNotMatch(svg, /meet-(parcel|wave|nod|thanks)|<text|<image|<foreignObject|NaN|undefined/)
    for (const p of state.people) {
      const side = p.id < 0 ? 'myself' : 'other'
      const own = svg.split(`-${side}-cloth"`)[1].split('</linearGradient>')[0]
      assert.ok(own.includes(p.look.coat))
    }
  }
  assert.equal(places.size, 1)
  assert.equal(drawings.size, 5)
  const quiet = meetArt(exposure('quiet'))
  assert.match(quiet, /另一个我没有接话/)
  assert.doesNotMatch(quiet, /生气|难过|拒绝|犹豫|婉拒|不想|不愿/)
})

test('镜头不依赖正文、作品、书签、尚未答复的回礼和现在的行踪', () => {
  const hidden = {
    get() {
      assert.fail('需要镜头以外的信息')
    },
  }
  for (const pose of Object.keys(words)) {
    const state = exposure(pose)
    const expected = meetArt(state, options)
    for (const source of [state, ...state.people]) {
      for (const key of [
        'detail',
        'project',
        'clipping',
        'readPages',
        'markers',
        'offer',
        'item',
        'bag',
        'memory',
        'relationships',
        'reason',
        'location',
        'name',
      ])
        Object.defineProperty(source, key, hidden)
    }
    assert.equal(meetArt(state, options), expected)
    assert.match(meetArt(state, { ...options, label: '' }), /aria-hidden="true"/)
  }
})

test('动作与镜头不符不补画。不能把未发出的草稿、沉默或别人的手势当作本人念出摘句', () => {
  for (const pose of Object.keys(words)) {
    const state = exposure(pose)
    for (const wrong of Object.keys(words)) {
      if (wrong !== pose) assert.equal(meetArt({ ...state, meetingPose: wrong }), '')
    }
    const [lead, peer] = state.people
    for (const change of [
      { mode: 'play' },
      { meetingPose: null },
      { direction: { ...state.direction, kind: 'message' } },
      { direction: { ...state.direction, activity: '读到制作笔记' } },
      { people: [peer, lead] },
      { people: [lead, { ...peer, place: '住处' }] },
      { people: [lead, { ...peer, activity: '写草稿' }] },
      { people: [lead] },
    ])
      assert.equal(meetArt({ ...state, ...change }), '')
    assert.equal(meetArt(exposure(pose, { actor: peer.id, target: lead.id })), '')
  }
})

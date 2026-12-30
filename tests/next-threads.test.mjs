import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sample, seal } from '../next/origin.js'
import { advance, createWorld, sceneAt, visibleEvents } from '../next/world.js'
import { record, roll } from '../next/events.js'
import { workOnProject } from '../next/life.js'
import { collection, highlights, workBeat } from '../next/threads.js'
import { pack, parseRecord, restore, startRecord } from '../next/vault.js'

const day = 1440
const epoch = Date.UTC(2026, 11, 30)
const works = (w, owner) => collection(w, owner).filter(t => t.kind === 'work')

function draft(count) {
  return { ...sample(), count, date: '2023-01-03' }
}

function run(count, seed = 1, days = 30) {
  const { checkpoint, starts } = seal(draft(count), seed)
  const w = createWorld(checkpoint, starts, seed)
  const history = [...w.events].reverse()
  for (let d = 0; d < days; d++) {
    const seq = w.seq
    advance(w, day)
    // Capture actual scenes daily before the rolling window drops them.
    assert.ok(w.seq - seq < w.events.length)
    history.push(...w.events.filter(e => e.id > seq).reverse())
  }
  return { w, history }
}

function checkStory(w, history, story) {
  // A title, date or island can be shared. The producer and project number
  // must still identify precisely one history, even after a friend helped.
  const actual = history.filter(e => e.thread?.kind === story.kind && e.thread.owner === story.owner &&
    e.thread.serial === story.serial)
  const lastOccurrence = new Map(actual.map(e => [e.thread.stage, e.id]))
  assert.deepEqual(new Map(story.steps.map(s => [s.stage, s.id])), lastOccurrence)
  assert.equal(story.startedAt, actual[0].at)
  assert.equal(story.updatedAt, actual.at(-1).at)
  assert.equal(story.steps[0].stage, 'start')
  const clips = highlights(story)
  assert.ok(clips.length > 0 && clips.length <= 5)
  assert.equal(clips[0].id, story.steps[0].id)
  assert.equal(clips.at(-1).id, story.steps.at(-1).id)
  if (lastOccurrence.has('help')) assert.ok(clips.some(s => s.stage === 'help'))
  for (const [i, step] of story.steps.entries()) {
    const original = sceneAt(w, step.id, 'all')
    assert.ok(!i || step.id > story.steps[i - 1].id)
    assert.equal(step.detail, original.detail)
    assert.deepEqual(step.shot, original.shot)
    assert.ok(!('cause' in step || 'reason' in step || 'target' in step))
  }
}

test('两人和八人同时生活一个月，每位自己都能找回实际完成首作的片段', () => {
  for (const count of [2, 8]) {
    const { w, history } = run(count)
    for (const p of w.people) {
      const first = history.find(e => e.actor === p.id && e.verb === '完成作品')
      assert.ok(first)
      const retained = sceneAt(w, first.id, 'all')
      assert.ok(retained, p.name + '的首作已经被冲掉')
      assert.equal(retained.detail, first.detail)
      assert.deepEqual(retained.shot, first.shot)
      const story = works(w, p.id).find(s => s.firstCompleted)
      assert.ok(story.steps.some(s => s.id === first.id))
      checkStory(w, history, story)
    }
  }
})

test('首作去向受本人意愿和经历影响，收藏、写制作笔记和布展分别决定', () => {
  // Use a decision near the margin. Change only the help received, or only
  // the owner's priorities. Never depend on a particular day's route.
  const seed = Array.from({ length: 128 }, (_, i) => i).find(i => {
    const choice = roll({ seed: i }, 0, 325, 0)
    return choice >= 0.41 && choice <= 0.5
  })
  assert.notEqual(seed, undefined)
  const { w } = run(2, seed, 0)
  const p = w.people[0]
  p.values = []
  Object.assign(p.traits, { social: 50, empathy: 50, autonomy: 50 })
  p.project.target = 1
  workOnProject(w, p)
  const helped = structuredClone(w)
  const generous = structuredClone(w)
  helped.people[0].project.helper = helped.people[1].name
  generous.people[0].values = ['助人']
  for (const world of [w, helped, generous]) workOnProject(world, world.people[0])
  assert.equal(p.completed, 1)
  assert.equal(p.series, null)
  assert.equal(p.bag[0].workId, p.project.id)
  assert.equal(works(w, 0)[0].steps.at(-1).stage, 'keep')
  for (const alternative of [helped, generous]) {
    assert.equal(alternative.people[0].series.item.workId, p.project.id)
    assert.ok(!alternative.people[0].bag.some(item => item.id === p.bag[0].id))
    assert.equal(works(alternative, 0)[0].steps.at(-1).stage, 'reserve')
  }
})

test('求助镜头属于真正遇到难处的作品，同名不串线，私信和决定理由不进入旁观', () => {
  const { w } = run(2, 18, 0)
  const [p, q] = w.people
  const root = w.events.find(e => e.actor === p.id && e.kind === 'opportunity')
  const secret = '只能在个人笔记里看到的细节'
  root.reason = secret
  const help = record(w, q.id, 'social', '一起想办法', '听过建议，准备再试一次。', {
    with: [p.id], thread: workBeat(p, 'help'), cause: root.id,
  })
  record(w, p.id, 'message', '寄信', secret, { thread: workBeat(p, 'craft'), remote: true })
  record(w, p.id, 'public', '电台留言', secret, { thread: workBeat(p, 'start') })
  record(w, p.id, 'project', '又想到一个办法', '同名的新计划。', {
    thread: { ...workBeat(p, 'start'), serial: p.project.id + 1 },
  })
  const before = structuredClone(w)
  const stories = works(w, p.id)
  assert.equal(stories.length, 2)
  assert.notEqual(stories[0].id, stories[1].id)
  assert.equal(stories[0].title, stories[1].title)
  assert.deepEqual(stories[1].steps.map(e => e.id), [root.id, help.id])
  assert.equal(stories[1].steps.at(-1).actor, q.id)
  assert.equal(works(w, q.id)[0].steps.some(s => s.id === help.id), false)
  assert.ok(!JSON.stringify(stories).includes(secret))
  assert.deepEqual(collection(w, -1), [])
  assert.deepEqual(collection(w, 'all'), [])
  assert.equal(sceneAt(w, help.id), null)
  assert.ok(!('thread' in sceneAt(w, help.id, q.id)))
  stories[1].steps[1].shot.people.push(-1)
  visibleEvents(w, 'all').find(e => e.id === help.id).thread.title = secret
  assert.deepEqual(w, before)
  assert.deepEqual(w.me.known, [])
})

test('两人与八人一年后的故事仍然有界，保留开端、首作、首展、搁置和在做的作品，分段重开完全相同', async () => {
  for (const count of [2, 8]) {
    const { w, history } = run(count, 1, 365)
    const entries = visibleEvents(w, 'all')
    assert.equal(new Set(entries.map(e => e.id)).size, entries.length)
    const archive = w.threadArchive.filter(t => t.kind === 'work')
    assert.ok(archive.length <= count)
    for (const group of archive) {
      assert.ok(group.stories.length <= 8)
      for (const story of group.stories) assert.ok(story.steps.length <= 16)
    }
    for (const p of w.people) {
      const all = works(w, p.id)
      assert.equal(all.filter(t => t.initial).length, 1)
      assert.equal(all.filter(t => t.firstCompleted).length, 1)
      assert.equal(all.filter(t => t.firstOpened).length, Number(p.displays > 0))
      assert.ok(all.some(t => t.serial === p.project.id))
      if (p.shelved) assert.ok(all.some(t => t.serial === p.shelved.id))
      if (p.series) assert.ok(all.some(t => t.serial === p.series.item.workId))
      for (const story of all.filter(s => s.initial || s.firstCompleted || s.firstOpened || s.serial === p.project.id)) {
        checkStory(w, history, story)
      }
    }
    // Compare day-by-day play to a save made after a month and reopened
    // offline eleven months later. Restoring uses the game's real archive.
    const r = startRecord(draft(count), epoch, 1)
    const month = epoch + 30 * day * 60000
    const monthWorld = await restore(r, month)
    const saved = pack(r, monthWorld, month)
    const restored = await restore(parseRecord(saved, month), epoch + 365 * day * 60000)
    assert.deepEqual(restored, w)
    assert.deepEqual(collection(restored, count - 1), collection(w, count - 1))
  }
})

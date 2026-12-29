import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sampleCP, checkpoint, lock } from '../src/sim.js'
import {
  isolatedSlots,
  newSave,
  readStore,
  removeCurrentLine,
  save,
  branch,
  change,
  parseSave,
  serialize,
} from '../src/storage.js'

function sandbox() {
  const store = new Map()
  return isolatedSlots(() => ({
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
    removeItem: (k) => store.delete(k),
  }))
}
const demo = () => newSave(sampleCP(), { seed: 4201781 })
const mine = () =>
  newSave(checkpoint({ name: '访客', date: '2023-11-17', answers: ['在车窗上画过星星。'] }), { seed: 24 })
test('a stale tab cannot overwrite a change or resurrect a removed save', () => {
  const db = sandbox(),
    file = db.get(true),
    r = demo()
  save(r, file)
  const second = readStore(file)
  save(r, file)
  assert.throws(() => removeCurrentLine(second, file), /另一个窗口/)
  const stale = readStore(file)
  assert.equal(removeCurrentLine(r, file), null)
  assert.throws(() => save(stale, file), /已移除/)
  assert.equal(readStore(file), null)
})
test('restricted storage stays playable, visibly temporary and isolated', () => {
  const db = isolatedSlots(() => {
    throw Error('Unavailable')
  })
  assert(db.temporary)
  const r = demo(),
    p = mine()
  save(r, db.get(true))
  save(p, db.get(false))
  assert(readStore(db.get(true)).lines[0].cp.sample)
  assert(!readStore(db.get(false)).lines[0].cp.sample)
  const exported = parseSave(serialize(p))
  assert.deepEqual(exported.lines[0], p.lines[0])
  removeCurrentLine(r, db.get(true))
  assert(!readStore(db.get(true)))
  assert.equal(readStore(db.get(false)).revision, p.revision)
})
test('removing a line leaves other islands, their names, and observation mode intact', () => {
  const db = sandbox(),
    file = db.get(false),
    r = mine()
  assert(!db.temporary)
  branch(r, 205)
  branch(r, 73)
  lock(r.lines[2])
  change(r, 1)
  r.lines[1].papers.push({ at: 20, title: 'private', body: 'only in this island' })
  save(r, file)
  const packed = parseSave(serialize(r, Date.now(), true))
  assert.equal(packed.lines.length, 1)
  assert.equal(packed.lines[0].seed, 205)
  const next = removeCurrentLine(r, file)
  assert.equal(next.lines.length, 2)
  assert.deepEqual(
    next.lines.map((x) => x.seed),
    [24, 73],
  )
  assert(next.lines[1].locked)
  assert(!JSON.stringify(readStore(file)).includes('only in this island'))
  change(next, 0)
  branch(next, 218)
  assert.equal(new Set(next.lines.map((w) => w.name)).size, 3)
})
test('storage exhaustion never loses a previous save or records a new revision', () => {
  const r = mine(),
    storage = sandbox().get(false)
  save(r, storage)
  const old = readStore(storage)
  const fail = {
    ...storage,
    setItem: () => {
      throw Error('storage full')
    },
  }
  r.lines[0].name = '夜航'
  assert.throws(() => save(r, fail), /storage full/)
  assert.equal(r.revision, old.revision)
  assert.deepEqual(readStore(storage), old)
})

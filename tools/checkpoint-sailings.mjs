// Eight fictional people can all want the same thing. What actually happens next?
// node tools/checkpoint-sailings.mjs [--full]
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { blank } from '../next/origin.js'
import { OPPORTUNITIES, opportunityTheme } from '../next/life.js'
import { advance } from '../next/world.js'
import { collection } from '../next/threads.js'
import { DAY } from '../next/events.js'
import { baseWorld, startRecord, pack, parseRecord, restore } from '../next/vault.js'
import { epoch, when } from './checkpoint-folds.mjs'

const themeOf = (opportunity) => opportunityTheme({ opportunity })
export function eightPorts(index = 2) {
  const opportunity = OPPORTUNITIES[index]
  const d = {
    ...blank(epoch),
    name: '舒文',
    date: '2023-06-01',
    startMinute: 500,
    count: 8,
    custom: true,
    interests: [themeOf(opportunity)],
  }
  for (const b of d.branches) b.opportunity = opportunity
  return d
}

export function curiosity(shift) {
  return {
    values: ['好奇'],
    memories: [
      {
        date: '2017-06-04',
        title: '一条错路',
        meaning: '迷路以后找到了一家很喜欢的书店。',
        axis: 'novelty',
        shift: 10,
      },
      {
        date: '2021-03-21',
        title: '拉开一扇门',
        meaning: '那天第一次独自进了没去过的地方。现在我想多试些陌生的事。',
        axis: 'novelty',
        shift,
      },
    ],
  }
}

export const intentions = (world) => world.people.map((p) => p.project.theme)
export const original = (world, id) => collection(world, id).find((t) => t.initial)

async function oneWeek(record, world, tally) {
  advance(world, DAY * 7)
  const now = when(world.min)
  const load = await restore(parseRecord(pack(record, world, now), now), now)
  assert.deepEqual(load, world)
  const stories = world.people.map((p) => original(world, p.id))
  assert.ok(stories.every((t) => t?.steps[0].stage === 'start'))
  const endings = stories.map((t) => t.steps.at(-1).stage)
  const times = stories.map((t) => t.steps.find((s) => s.stage === 'finish')?.at ?? null)
  tally.weeks++
  if (new Set(endings).size > 1) tally.differentStages++
  if (new Set(times).size > 1) tally.differentFinishTimes++
}

async function survey(first, length, weeks) {
  const tally = {
    first,
    length,
    worlds: 0,
    people: 0,
    same: 0,
    moved: 0,
    stayed: 0,
    noInterest: 0,
    twoInterests: 0,
    curious: 0,
    corrected: 0,
    weeks: 0,
    differentStages: 0,
    differentFinishTimes: 0,
  }
  for (let seed = first; seed < first + length; seed++) {
    for (const [i, o] of OPPORTUNITIES.entries()) {
      const d = eightPorts(i)
      const record = startRecord(d, epoch, seed)
      const world = baseWorld(record)
      const same = intentions(world)
      const aligned = (themes) => themes.filter((t) => t === themeOf(o)).length
      tally.worlds++
      tally.people += same.length
      tally.same += aligned(same)
      const initial = (changes) => intentions(baseWorld(startRecord({ ...d, ...changes }, epoch, seed)))
      const next = OPPORTUNITIES[(i + 1) % OPPORTUNITIES.length]
      const branches = structuredClone(d.branches)
      branches[0].opportunity = next
      const changed = initial({ branches })
      assert.deepEqual(
        changed.slice(1),
        same.slice(1),
        'One new opportunity changed another island at departure',
      )
      if (changed[0] !== same[0]) tally.moved++
      else tally.stayed++
      tally.noInterest += aligned(initial({ interests: [] }))
      tally.twoInterests += aligned(initial({ interests: [themeOf(o), themeOf(next)] }))
      const open = curiosity(15)
      const curious = initial(open)
      tally.curious += aligned(curious)
      const corrected = initial({ ...open, overrides: { novelty: 50 } })
      tally.corrected += aligned(corrected)
      open.memories[1].meaning = '没有写别的。'
      assert.deepEqual(initial(open), curious, 'Private prose changed an initial decision')
      if (seed < first + weeks) await oneWeek(record, world, tally)
    }
  }
  // A change in circumstances sometimes matters and sometimes does not.
  assert.ok(tally.moved > 0 && tally.stayed > 0)
  assert.ok(tally.differentFinishTimes > 0)
  console.log(JSON.stringify(tally))
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const full = process.argv.includes('--full')
  await survey(1, full ? 64 : 4, full ? 16 : 1)
  if (full) await survey(201, 16, 16)
}

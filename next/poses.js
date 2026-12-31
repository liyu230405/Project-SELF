import { fairKit } from './fair-kit.js'
import { seatPose } from './break-frame.js'
import { breadPose } from './bread-frame.js'
import { benchPose } from './shelf-frame.js'
import { meetAction } from './meet-frame.js'
import { offerAnswer } from './offer-frame.js'
import { PLACES } from './life.js'

// This module deliberately accepts only information present in the recorded
// shot. A person's current project, inventory or whereabouts are not evidence
// that a prop was present in an earlier scene.
export function poseFor(activity = '', place = '', verb = '') {
  if (/^(睡觉|睡着了|入睡|打盹|熄灯|熄了灯|小睡一会儿|闭目养神)$/.test(activity) || verb === '熄了灯')
    return 'sleep'
  // Exhibition and project titles may themselves contain action words.
  if (/^(打开|制作|收回|收好|留下第一件展品)/.test(activity)) return 'idle'
  // A visit on the street does not say who did what. The earlier editions
  // embedded a name in this line, which could itself contain an action.
  if (/^(和.+见面|见面中|如约相见)$/.test(activity)) return 'idle'
  if (place === '住处' && /^(起床|拉开窗帘)$/.test(activity)) return 'wake'
  if (activity === '在明信片上画画') return 'drawCard'
  if (activity === '翻看明信片') return 'viewCard'
  if (place === '码头' && activity === '夹好明信片') return 'pinCard'
  if (place === '码头' && activity === '收起明信片') return 'pullCard'
  if (activity === '在长桌聊十分钟' || activity === '长桌聊了十分钟') return 'talk'
  if (activity === '摆出一张小纸条') return 'write'
  if (activity === '拉过一把椅子' || activity === '这回先不了') return 'wave'
  if (/^记下.+计划$/.test(activity)) return 'write'
  if (/^吃(早|午|晚)?饭$|^吃(早|午|晚)餐$/.test(activity)) return 'eat'
  if (/^等.+来见面$|等一位朋友|在岸边等雾散/.test(activity)) return 'wait'
  if (/打招呼|碰见另一个自己|遇到老朋友|朋友如约来访/.test(activity)) return 'wave'
  if (
    /^散步$|^慢跑$|沿沙地走|跑了一段|丈量陈列的位置|走完全程|沿海滩捡拾|回到熟悉的码头|^返航$/.test(activity)
  )
    return 'walk'
  if (/旧借阅卡|重排索引卡|翻出压在抽屉里的旧照片|空白卡纸|空白相纸/.test(activity)) return 'cards'
  if (
    /^翻阅|翻书|扉页|薄书|校对书架号|整理索引|夹页|读书/.test(activity) ||
    /读到制作笔记|翻到日历|摊开旧草稿|旧星图/.test(activity)
  )
    return 'read'
  if (
    /^写计划$|^写信|新笔记|写在|补上说明|留下制作笔记|在纸|草稿边上|手稿|记下前后/.test(activity) ||
    /画了三种吃水线|画下篱笆|画了张温度曲线|标上海图|重新描黑|推演北风|在图上/.test(activity) ||
    /画了一条雾天|登记远处的帆影|删掉三行|从一只搁浅的鞋写起|换了叙述人|把问题当成另一种目录/.test(activity)
  )
    return 'write'
  if (/停下来找原因|想办法|重新打量|完成最后一次检查|比较|推敲方案/.test(activity)) return 'think'
  if (/把肩背慢慢伸展开/.test(activity)) return 'stretch'
  if (/听了一会儿浮标|辨认窗外同时响着/.test(activity)) return 'hear'
  if (/比着岸边的标记猜|试着从地平线反推/.test(activity)) return 'think'
  if (place === '工坊') {
    if (/削出一只拇指大的鸟/.test(activity)) return 'carving'
    if (/一把刨花/.test(activity)) return 'shavings'
    if (/敲平|铜钉|钉钉/.test(activity)) return 'hammer'
    if (/刨薄|刨木|加工木材|刨侧板/.test(activity)) return 'plane'
    if (/一截松木|拆下偏重的那块侧板|把船底改成浅弧形|接缝压进/.test(activity)) return 'timber'
  }
  if (place === '菜园' && /种子/.test(activity)) return 'seeds'
  if (place === '菜园' && /挤在一起的苗|根部的细土|蹲在花盆/.test(activity)) return 'plant'
  if (place === '面包店' && /揉到面团|面糊揉进|揉面/.test(activity)) return 'knead'
  if (place === '灯塔') {
    if (/镜头|三脚架|取景框|留下了一张照片|压低曝光|拍照/.test(activity)) return 'camera'
    if (/望远镜/.test(activity)) return 'telescope'
  }
  if (place === '海边' && /干笔|画下一道浪|把纸边|草图|配了一层灰|顺着水痕/.test(activity)) return 'paint'
  if (place === '电台' && /试听|声轨|回放|剪去一小段|听到一段广播|听了一阵/.test(activity)) return 'listen'
  if (place === '潮汐站' && /数字调大|逐项核对输出|重新测试|缺测/.test(activity)) return 'type'
  return 'idle'
}

const potActions = new Set(['placePot', 'turnPot', 'markPot', 'keepPot', 'takePot'])
const sign = (v) => v === 1 || v === -1

// The home has two windows, but at most one actual seedling. Do not infer
// a pot from a title, or show today's growth behind a historical action.
export function sillOnScreen(state, near) {
  const { mode, place, sill, sillAction, direction, people } = state
  if (place !== '住处' || !sill?.item || sill.island !== state.island) return null
  if (mode === 'play') {
    if (near !== '住处' || state.away || sill.item.owner !== -1) return null
  } else if (
    mode !== 'watch' ||
    direction?.kind !== 'sill' ||
    !potActions.has(sillAction) ||
    !Number.isInteger(direction.actor) ||
    direction.actor !== sill.item.owner ||
    people?.length !== 1 ||
    people[0]?.id !== direction.actor ||
    people[0].place !== place
  )
    return null
  // The mesh interpolates between successive points. Reject missing or
  // degenerate segments rather than inventing a straight stem.
  const { item, side, face, points, height, marks } = sill
  if (!Number.isSafeInteger(item.id) || item.id < 1 || !sign(side) || !sign(face)) return null
  if (
    !Array.isArray(points) ||
    points[0]?.[0] !== 0 ||
    points[0]?.[1] !== 0 ||
    points.at(-1)?.[1] !== height ||
    height > 157.5
  )
    return null
  for (const [i, p] of points.entries()) {
    if (
      !Array.isArray(p) ||
      !Number.isFinite(p[0]) ||
      Math.abs(p[0]) > 90 ||
      !Number.isFinite(p[1]) ||
      (i && p[1] <= points[i - 1][1])
    )
      return null
  }
  if (!Array.isArray(marks)) return null
  for (const m of marks) if (!Number.isFinite(m?.height) || m.height < 0 || m.height > height) return null
  if (sillAction === 'markPot' && marks.at(-1)?.height !== height) return null
  return sill
}

// Attendance is not a finished page. The lead may keep their notebook
// private. Sharing concerns only a second impression at the live desk.
function pageOnScreen({ mode, direction, place, people, island, fairPage: page }) {
  if (
    mode !== 'watch' ||
    direction?.kind !== 'fair' ||
    !page ||
    !Number.isInteger(direction.actor) ||
    people?.length !== 1 ||
    people[0]?.id !== direction.actor ||
    people[0].place !== place ||
    !fairKit(place) ||
    page.place !== place ||
    page.island !== island
  )
    return false
  if (
    !Number.isSafeInteger(page.at) ||
    page.at < 0 ||
    !Number.isSafeInteger(page.day) ||
    page.day < 0 ||
    typeof page.shared !== 'boolean'
  )
    return false
  const { left, right } = page
  const bit = (v) => v === 0 || v === 1
  if (
    !left ||
    !right ||
    !bit(left.kind) ||
    !bit(right.kind) ||
    !bit(right.mode) ||
    right.side !== 'right' ||
    right.place !== place
  )
    return false
  if (left.from === 'local') return left.place === place && left.side === 'left' && left.mode === 0
  return (
    (left.from === 'table' || left.from === 'mine') &&
    left.side === 'right' &&
    bit(left.mode) &&
    !!fairKit(left.place)
  )
}

// A wish for company has no second performer. A meal title says nothing
// about the last piece. Only the recorded actor can perform this gesture.
function soloAction({ mode, people, place, direction, bread, breakPose }) {
  if ((!bread && !breakPose) || mode !== 'watch' || !direction || people?.length !== 1) return null
  const lead = people[0]
  if (
    !lead ||
    lead.id !== direction.actor ||
    lead.place !== place ||
    lead.activity !== direction.activity ||
    direction.activity !== direction.verb
  )
    return null
  return { ...direction, place, bread, breakPose }
}

// Only the shared, historical shot can put these two hands together. The
// order records the speaker, while screen left and right follow identity.
export function meetingOnScreen({ mode, people, place, island, direction, meetingPose, peerGift }) {
  if (
    (!meetingPose && !peerGift) ||
    (meetingPose && peerGift) ||
    mode !== 'watch' ||
    !direction ||
    !PLACES.includes(place) ||
    place === '住处' ||
    !Array.isArray(people) ||
    people.length !== 2 ||
    people[0]?.id !== direction.actor ||
    direction.activity !== direction.verb ||
    !people.every((p) => p?.place === place && p.activity === direction.verb)
  )
    return null
  if (peerGift)
    return offerAnswer({
      ...direction,
      place,
      island,
      peerGift,
      shot: { people: people.map((p) => p.id), place, island, activity: direction.activity },
    })
  const peer = people[1]?.id
  if (!Number.isInteger(peer) || peer < -1 || peer > 7 || (peer === -1) === (direction.actor === -1))
    return null
  return meetAction({ ...direction, meetingPose })
}

// Only a single recorded pair of hands can work on this piece. A label
// like "调整细节" says nothing about which side of the board was marked.
function workbench(state) {
  const { mode, people, place, direction, bench } = state
  if (
    mode !== 'watch' ||
    !direction ||
    !Array.isArray(people) ||
    people.length !== 1 ||
    typeof direction.activity !== 'string' ||
    !direction.activity ||
    state.bread ||
    state.breakPose ||
    state.meetingPose ||
    state.peerGift ||
    state.sill ||
    state.fairPage ||
    state.print
  )
    return null
  const lead = people[0]
  if (!lead || lead.id !== direction.actor || lead.place !== place || lead.activity !== direction.activity)
    return null
  return benchPose({ ...direction, place, bench })
}

export function directShot(state) {
  const { people = [], place, direction = {} } = state
  if (state.bench) {
    const bench = workbench(state)
    if (bench) return { action: 'bench', cast: [{ ...people[0], pose: 'bench' }], bench }
    return { action: 'idle', cast: Array.isArray(people) ? people.map((p) => ({ ...p, pose: 'idle' })) : [] }
  }
  const meetingPose = meetingOnScreen(state)
  if (meetingPose) {
    const cast = people.map((p, i) => ({
      ...p,
      pose: p.id === -1 ? 'myMeet' : state.peerGift && i === 1 ? 'receive' : 'meet',
    }))
    return { action: 'meet', cast, meetingPose }
  }
  // A silent departure, an incomplete shot or an invitation is not a
  // conversation. Legacy meetings had a separate recorded activity.
  if (
    state.meetingPose ||
    state.peerGift ||
    direction.kind === 'conversation' ||
    (direction.kind === 'meeting' && direction.activity === direction.verb)
  )
    return { action: 'idle', cast: people.map((p) => ({ ...p, pose: 'idle' })) }
  const lead = people.find((p) => p.id === direction.actor) ?? people[0]
  const solo = soloAction(state)
  const bread = solo && breadPose(solo)
  if (bread) return { action: 'bread', cast: [{ ...lead, pose: 'bread' }], bread }
  const breakPose = solo && seatPose(solo)
  if (breakPose) {
    return { action: 'break', cast: [{ ...lead, place, pose: 'break' }], breakPose }
  }
  if (pageOnScreen(state)) {
    return { action: 'fair', cast: [{ ...lead, place, pose: 'fair' }], fairPage: state.fairPage }
  }
  if (state.mode === 'watch' && sillOnScreen(state)) {
    return {
      action: 'sill',
      cast: [{ ...lead, place, pose: 'sill' }],
      sill: state.sill,
      sillAction: state.sillAction,
    }
  }
  const activity = direction.activity ?? lead?.activity ?? direction.verb ?? ''
  const action = poseFor(activity, place, direction.verb)
  if (action === 'sleep') return { action, cast: [] }
  const conversation =
    people.length > 1 &&
    (['social', 'meeting'].includes(direction.kind) ||
      /见面|打招呼|交谈|聊天|碰见|遇到|朋友如约来访|交换心意|一起想办法/.test(activity))
  const cast = people.map((p) => {
    const main = p === lead
    const pose = conversation ? (main ? 'talk' : 'reply') : main ? action : 'idle'
    return { ...p, place, pose }
  })
  return { action: conversation ? 'talk' : action, cast }
}

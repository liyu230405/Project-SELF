import { BENCH, since } from './editions.js'
import { chooseMark, liveNote, useAtFinish } from './shelf-choices.js'
import { lineName } from './shelf-item.js'

// Two compatible actions, not a material assigned from a title. Record
// the shape when the project is chosen. A continuation never invents an
// edge on a project whose first steps it did not witness.
export function planPiece(w, j, shape) {
  if (since(w, BENCH) && (j.theme === '木工' || j.theme === '阅读')) j.shape = shape
}

export function surface(p) {
  const j = p?.project,
    edge = j?.edge
  if (
    !edge ||
    edge.owner !== p.id ||
    j.id !== edge.serial ||
    !j.input ||
    j.input !== edge.material ||
    j.theme !== edge.theme ||
    !Number.isInteger(j.shape) ||
    j.shape < 0 ||
    j.shape > 3
  )
    return
  if (edge.worked || (edge.kind === 'wood' && edge.fixed)) return edge
}

export function workbook(p) {
  return (p.workbook ??= { own: {}, first: {} })
}

export function firstCut(p, event, before, spec) {
  const j = p.project
  if (
    !Number.isInteger(j.shape) ||
    p.id < 0 ||
    !j.input ||
    event.item !== j.input ||
    event.actor !== p.id ||
    event.place !== spec.place ||
    event.kind !== 'project'
  )
    return
  if (before === 0 && event.thread?.stage === 'craft' && event.thread.serial === j.id) {
    j.edge = {
      owner: p.id,
      serial: j.id,
      material: event.item,
      theme: j.theme,
      kind: j.theme === '木工' ? 'wood' : 'cards',
      opened: event.id,
    }
  }
  if (j.edge && event.shot.activity === spec.hands[0]) j.edge.worked = event.id
}

export function rememberFix(p, event, spec) {
  const j = p.project
  if (
    !j.edge ||
    j.edge.material !== j.input ||
    event.actor !== p.id ||
    event.shot.activity !== spec.fix ||
    event.thread?.stage !== 'fix' ||
    event.thread.serial !== j.id
  )
    return
  j.edge.fixed = event.id
  // An earlier drawing of the *new* piece could no longer show how the
  // pieces fit after taking it apart. The halfway gate prevents this.
  if (j.joint) delete j.joint
}

export function closeup(kind, piece, beat, mark = 0, touch = 0) {
  return { kind, piece, beat, mark, touch }
}

function edgeAction(kind, mark) {
  if (kind === 'wood') return mark ? '在侧板接缝处用铅笔画了' + lineName(mark) : '把侧板的朝向画在草稿边'
  return mark ? '把索引卡叠齐，在卡边画了' + lineName(mark) : '在草稿边画下索引卡的次序'
}

// Only an ordinary adjustment may be traded for making a mark. A repair,
// a first try or the check at the end can never be exchanged for it.
// Storing the displaced slot prevents the old step being done next time.
export function useAdjustment(w, p, raw, before) {
  const j = p.project
  const edge = surface(p)
  if (
    !edge ||
    j.joint ||
    before * 2 < j.target ||
    j.status !== '在做' ||
    !j.attempted ||
    j.obstacle ||
    j.progress >= j.target ||
    !raw
  )
    return
  const b = workbook(p)
  const note = liveNote(w, p)
  if (!note && b.first[edge.kind]) return
  b.first[edge.kind] = true
  // Even a decision to continue with the original task uses up this
  // opportunity. A home visit takes precedence over the initial gesture.
  const decision = chooseMark(w, p, note, note ? undefined : w.checkpoint.marking)
  if (note) {
    const old = b.own[note.old]
    if (old && note.checked && old.finish === note.check) old.spent = true
    delete j.paper
  }
  if (!decision) return
  const { method, mark, repeat } = decision
  const gesture = edgeAction(edge.kind, mark)
  const step = (repeat ? '翻开手边的纸，' : '') + gesture
  const joint = { method, mark, spent: raw, input: j.input, step }
  if (repeat) joint.note = note.home
  j.joint = joint
  return step
}

// A passer-by can see a sheet being unfolded. Only the private film
// can say it is the one the maker brought from home.
export function filmedStep(j, step) {
  const h = j.joint
  if (!h?.note || h.source || h.step !== step) return step
  return '翻开从家里带来的纸，' + edgeAction(j.edge.kind, h.mark)
}

export function recordAdjustment(p, e) {
  const j = p.project
  const h = j.joint
  if (!h || h.source || h.step !== e.shot.activity || h.input !== e.item || e.verb !== '调整细节') return
  h.source = e.id
  if (h.note) e.cause = h.note
  e.bench = closeup(j.edge.kind, j.shape, h.mark ? 'cut' : 'paper', h.mark, h.mark ? 2 : 1)
}

// Choosing where to put a mark does not guarantee using it. A pencil
// line is visible on the object either way. A sketch stays private.
export function lastCheck(w, p, item) {
  const j = p.project
  delete j.paper
  const edge = surface(p)
  const h = j.joint
  if (
    !edge ||
    !h?.source ||
    h.input !== item.source ||
    item.workId !== j.id ||
    item.owner !== p.id ||
    item.maker !== p.id
  )
    return ''
  if (h.mark) item.edgeMark = h.mark
  if (!useAtFinish(w, p)) return ''
  const wood = edge.kind === 'wood'
  if (h.mark) return wood ? '沿着接缝处的线，核对侧板有没有挪动' : '把卡片靠齐，沿着边上的线核对次序'
  return wood ? '展开草稿，照着图核对侧板朝向' : '翻开草稿，核对索引卡的次序'
}

export function finishPiece(p, item, event, checked) {
  const edge = surface(p)
  const j = p.project
  if (
    Number.isInteger(j.shape) &&
    item.workId === j.id &&
    item.source === j.input &&
    item.maker === p.id &&
    item.owner === p.id
  )
    item.craftShape = j.shape
  if (
    !edge ||
    item.source !== edge.material ||
    item.workId !== edge.serial ||
    item.maker !== p.id ||
    item.owner !== p.id ||
    event.item !== item.id ||
    event.thread?.stage !== 'finish' ||
    event.thread.serial !== edge.serial
  )
    return
  const old = {
    owner: p.id,
    item: item.id,
    at: item.at,
    work: item.workId,
    title: item.name,
    theme: item.theme,
    material: item.source,
    kind: edge.kind,
    piece: j.shape,
    opened: edge.opened,
    finish: event.id,
    mark: item.edgeMark ?? 0,
  }
  if (edge.worked) old.worked = edge.worked
  if (edge.fixed) old.fixed = edge.fixed
  if (checked) {
    old.checked = j.joint.method
    event.bench = closeup(edge.kind, j.shape, 'check', old.mark, old.mark ? 2 : 1)
  }
  workbook(p).own[item.id] = old
}

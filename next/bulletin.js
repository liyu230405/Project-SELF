import { prepend, record } from './events.js'

// Every island has its own copy of its public notebook at the pier and the
// library. A published page is available to a visitor, not pushed to everyone
// who has ever visited. Use signed attributions only for known authors.
export function localPages(w) {
  const me = w.me
  if (me.away || !['码头', '图书馆'].includes(me.place)) return []
  return w.notices
    .filter((n) => n.author >= 0 && n.island === me.island)
    .map((n) => ({
      id: n.id,
      at: n.at,
      title: n.title,
      by: me.known.includes(n.author) ? w.people[n.author].name : '一位岛民',
      read: !!me.readPages?.includes(n.id),
    }))
}

export function readPage(w, id) {
  const page = localPages(w).find((n) => n.id === id)
  if (!page) return { ok: false, message: '这页不在手边的留言册里。' }
  if (page.read) return { ok: false, message: '读过这一页了。' }
  const notice = w.notices.find((n) => n.id === id)
  const message = page.by + '在《' + page.title + '》里写道，“' + notice.excerpt + '”'
  w.me.activity = '读到制作笔记'
  record(w, -1, 'discovery', w.me.activity, message, { cause: id })
  // Notices are retired in insertion order at 32. This is enough to avoid a
  // duplicate entry even if hundreds of other events fill the recent window.
  prepend((w.me.readPages ??= []), id, 32)
  return { ok: true, message, outcome: 'read' }
}

export function rereadPage(w, id) {
  const page = localPages(w).find((n) => n.id === id && n.read)
  if (!page) return null
  const notice = w.notices.find((n) => n.id === id)
  return { ...page, excerpt: notice.excerpt }
}

// IDs and even seeds can repeat in different books. Continuations and
// normal revision writes keep the log belonging to this restored world.
const books = new WeakMap()
export function bindBook(w, record) {
  books.set(w, record.log)
}
export function sameBook(w, record) {
  return books.has(w) && books.get(w) === record.log
}

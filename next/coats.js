// Clothing differs by port, never by temperament. A person can describe
// visible clothing without knowing a name or a home address.
const colours = [
  ['#de7444', '橘红'],
  ['#416f84', '海蓝'],
  ['#b55159', '莓红'],
  ['#658448', '苔绿'],
  ['#9c754d', '浅棕'],
  ['#856294', '藤紫'],
  ['#b6882b', '姜黄'],
  ['#485477', '靛蓝'],
]

const outfit = (id) => colours[(id + 1) % colours.length]
export const coatName = (id) => outfit(id)[1]
export function selfLook(w, id) {
  const look = w.checkpoint.look
  return id === -1 ? look : { ...look, coat: outfit(id)[0] }
}

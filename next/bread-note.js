import { ITEMS } from './identity.js'
import { btn, e } from './ui.js'
import { tableOrigin } from './bread-choice.js'

const habit = { warm: '蘸着汤，趁热吃完', save: '用纸包好，留给明早' }

// A small margin drawing for the questionnaire. No plate, packet, dated
// memory or action is created in the game by picking the familiar option.
function note(choice) {
  const corner = `<path fill="#cb7334" d="M10 60Q9 34 28 26T60 28L72 59Q33 73 10 60Z"/>
    <path fill="#fff3c2" d="M28 62Q33 34 55 31L68 56Q43 65 28 62Z"/>
    <path stroke="#ffda8d" stroke-width="5" stroke-linecap="round" fill="none" d="M17 44q1-9 10-11m2 8q2-9 9-11"/>
    <path fill="none" stroke="#b88652" stroke-width="3" stroke-linecap="round" d="M51 46h.3M43 54h.3M57 53h.3"/>`
  const bowl = `<path fill="#286366" d="M37 47Q40 76 66 79H76Q100 76 105 47"/>
    <ellipse fill="#ffedc5" cx="71" cy="46" rx="34" ry="13"/>
    <ellipse fill="#eda94f" cx="71" cy="47" rx="29" ry="10"/>
    <path stroke="#669564" stroke-width="4" stroke-linecap="round" d="m79 44 6-2m-19 8 5 1"/>
    <path stroke="#fffdf3" stroke-width="3" fill="none" d="M83 33c9-15-8-10 0-24M70 29c6-10-5-11 0-17"/>`
  const parcel = `<path fill="#d8a86e" d="M13 44 55 20 93 36 54 63Z"/>
    <path fill="#bb7d46" d="M13 44 54 63 93 36 91 59 54 82 15 65Z"/>
    <path fill="#895832" d="M54 63 93 36 91 59 54 82Z"/>
    <path fill="none" stroke="#1d7779" stroke-width="4" d="M32 33 73 50V70M72 28 34 54 35 74M54 41q-27-21-12-20q8-2 12 20q17-31 22-22t-22 22q-6 2-17 1m17-1 7 13"/>`
  return `<svg viewBox="0 0 116 92" aria-hidden="true">
    <rect x="1" y="1" width="114" height="90" rx="16" fill="#e4dfbe"/>
    <path d="M2 14H114M2 43H114M2 71H114" stroke="#c1ab7d" opacity=".4"/>
    <ellipse cx="57" cy="71" rx="44" ry="12" fill="#7c4c35" opacity=".18"/>
    ${choice === 'save' ? parcel : choice === 'warm' ? bowl + '<g transform="rotate(19 59 44) translate(16 -7) scale(.78)">' + corner + '</g>' : bowl + '<g transform="translate(0 27) scale(.76)">' + corner + '</g>'}
    </svg>`
}

export function usualBread(d) {
  return habit[d.bread] ?? ''
}

const supper = ITEMS.find((q) => q.id === 'supper')
function tasting(d) {
  const answer = d.answers.supper
  const options = supper.choices
    .map(({ label }, index) =>
      btn(
        'taste',
        label,
        answer === index ? 'check' : '',
        'chip',
        index,
        `aria-pressed="${answer === index}"`,
      ),
    )
    .join('')
  return `<div class="tasting">
    <p>${e(supper.prompt)}你想尝哪一种？</p>
    <div class="chips" role="group" aria-label="食堂试吃">${options}</div>
    <small role="status">${answer != null ? '试吃这一题已记在「更多选择」里。' : '这道试吃也在「更多选择」里，挑一次就好。'}</small>
  </div>`
}

export function breadNote(d, question = false) {
  const choice = usualBread(d)
  const { taste } = tableOrigin(d)
  if (!question && !choice && !taste) return ''
  const options = Object.entries(habit)
    .map(([key, label]) =>
      btn(
        'breadHabit',
        label,
        d.bread === key ? 'check' : '',
        'chip',
        key,
        `aria-pressed="${d.bread === key}"`,
      ),
    )
    .join('')
  const appetite =
    taste > 0 ? '有新菜试吃时，我想尝尝没吃过的。' : taste < 0 ? '有新菜试吃时，我还是喜欢熟悉的做法。' : ''
  const caption = question
    ? '汤还热着，餐包剩下最后一角。平常你会怎么吃？'
    : choice
      ? '餐包剩下一角，我会' + choice + '。'
      : appetite
  return `<section class="bread-note">
    ${note(d.bread)}
    <div><b>晚饭时的小习惯${question ? '　·　可留空' : ''}</b>
    <p>${caption}</p>
    ${
      question
        ? `<div class="chips" role="group" aria-label="晚饭最后一角">${options}</div>
      <small>${choice ? '这是大家惯常的吃法。再点一次可以取消。' : '这份习惯会跟着每个自己上岛。'}</small>${tasting(d)}`
        : choice && appetite
          ? `<small>${appetite}</small>`
          : ''
    }
    </div>
  </section>`
}

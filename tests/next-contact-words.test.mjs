import test from 'node:test'
import assert from 'node:assert/strict'
import { contactWords } from '../next/contact-words.js'

function expectWords(lines, changes, intent) {
  const expected = { mail: null, visit: null, noReply: false, resume: false, ...changes }
  for (const line of lines) assert.deepEqual(contactWords(line, intent), expected, line)
}

test('只识别本人在信里直接提出的限制。拒绝邀约与拒收来信可以分开', () => {
  expectWords(
    [
      '请不要再邀约。',
      '请不要再约我。',
      '不要再邀请我见面。',
      '别再邀约我了。',
      '今后请别主动约我。',
      '我不想再和你见面。',
      '希望你别再约我。',
    ],
    { visit: 'off' },
  )
  expectWords(
    [
      '不要再写信。',
      '请不要再写信给我。',
      '以后不要再来信了。',
      '请别寄信给我。',
      '不用再回信。',
      '谢谢你的问候，今后别再给我写信了。',
    ],
    { mail: 'off', noReply: true },
  )
  expectWords(
    [
      '别再联系我。',
      '今天谢谢你，以后请不要再联系我。',
      '你以后别再打扰我了。',
      '请不要再联络我。',
      '不要约我了，也别再写信。别再邀约。',
    ],
    { mail: 'off', visit: 'off', noReply: true },
  )
})

test('暂时拒绝与明确独处沿用一周。安静一会儿仍允许对方确认', () => {
  expectWords(
    [
      '阿澜\n请 先 别 约 我。',
      '请暂时不要再邀约。',
      '我不想和你见面。',
      '我们先不要见面。',
      '我先不想见你。',
      '今天不要再邀请我见面。',
      '请这几天别再约我。',
    ],
    { visit: 'week' },
  )
  expectWords(['请暂时不要再给我写信。', '这阵子不用再寄信给我。', '这几天，请别再来信。'], {
    mail: 'week',
    noReply: true,
  })
  expectWords(['这几天先别联系我。', '先别打扰我。'], { mail: 'week', visit: 'week', noReply: true })
  expectWords(
    [
      '阿澜，这几天我想一个人安静，请暂时不要邀请我见面。小满 敬上。',
      '想一个人安静。',
      '我想静一静。',
      '我需要自己待会儿。',
      '请让我独处一会儿。',
      '想先自己待一会。',
    ],
    { mail: 'week', visit: 'week' },
  )
})

test('单封免回不给将来的信设限，明确同时拒绝见面时分别处理', () => {
  expectWords(
    [
      '这封不用回。',
      '这封信不用回。',
      '这一封信你不必回我。',
      '请不用回复这封信。',
      '这次不必答复。',
      '无需回复。',
      '这封请不要再回。',
      '这封就不用回了。',
    ],
    { noReply: true },
  )
  expectWords(['这封信不用回，我不想见面。'], { visit: 'week', noReply: true })
  expectWords(['别再约我，这几天先别写信。'], { mail: 'week', visit: 'off', noReply: true })
  expectWords(['别再联系我。请先别约我。'], { mail: 'off', visit: 'off', noReply: true })
})

test('七天内暂停来往即使明确选了暂缓，也不覆盖原信免回的意思', () => {
  const direct = [
    '七天内请先不要联系我。',
    '一周内请先不要联系我。',
    '7天内请勿联系我。',
    '接下来七天内，请别再联系我。',
    '这 ７ 天内，请暂时不要联络我。',
  ]
  for (const intent of [undefined, 'space', 'resume']) {
    expectWords(direct, { mail: 'week', visit: 'week', noReply: true }, intent)
  }
  expectWords(['一周内请不要再给我写信。'], { mail: 'week', noReply: true })
  expectWords(['七天内请不要再邀约。'], { visit: 'week' })
  expectWords(['我想一个人安静，请暂时不要邀请我见面。'], { mail: 'week', visit: 'week' }, 'space')
})

test('转述和双重否定不遮住后面的直述，也不能把别人的话拼进来', () => {
  expectWords(
    [
      '他说，别再联系我，也别再约我。但请先别约我。',
      '阿澜说：「别再联系我」，我这边请先别约我。',
      '他说“不要再写信”，请先别约我。',
      '我并不是不想见面，但请先别约我。',
    ],
    { visit: 'week' },
  )
  expectWords(['我不是不想见面，请不要再写信。', '小屿说，别再邀约，别联系我。请不要再写信。'], {
    mail: 'off',
    noReply: true,
  })
  expectWords(['他说，不要再写信，别再约我。', '我不是说，先别写信。'], {})
})

test('自己不写、不去某个地方、第三人、条件句、反问、转述都不替人关闭联络', () => {
  expectWords(
    [
      '我不想写信。',
      '我不想再给你写信。',
      '我不想打扰你。',
      '我想安静地读完这本书。',
      '我今天必须早些回去。',
      '我们不想邀请她。',
      '别再给大家写信。',
      '请别再联络小林。',
      '今天不要约我去搬桌子了。',
      '别再邀约我回来搬桌子了。',
      '不要再约我和别人一起去。',
      '我并不是不想见面。',
      '我没有要你离开。',
      '我想知道你有没有时间。',
      '我不喜欢。',
      '你不想见面吗？',
      '不想见面吗？',
      '不想见面？',
      '你想静一静吗？',
      '一起去吗？',
      '别再约我，好不好',
      '你说，先别约我？',
      '不要再联系我，行不行？',
      '假如有一天我说，不要再约我。会怎样？',
      '如果累了，先别约我。',
      '他说：别再联系我。',
      '她说，别再写信。',
      '阿澜问我，想一个人安静吗？',
      '他在明信片上写着，别再约我。',
      '请转告小屿，别再写信给我。',
      '你能转达一句，别再联系我吗？',
    ],
    {},
  )
})

test('中英文嵌套引语、括号、书名和不完整引语不能拼成写信人的指令', () => {
  expectWords(
    [
      '“别再联系我”是故事里的一句话。',
      '「别再联系我」',
      '《别再约我》',
      '“你看，『先别写信！』。别再联系我。”',
      '「阿澜，‘别再约我。’。别再联系我。」',
      '“甲：‘乙：「不要再联络我！」’。后来又写，别再联系我。”',
      '这本书叫《一段往事。别再邀约。》',
      '请“先”别再联系我。',
      '别再「跟他」联系我。',
      '“先别联系我。别再约我。',
      '"她说，别再联系我。"',
      '记录（别再约我。请先不要写信。）',
    ],
    {},
  )
  expectWords(['「别再联系我。」是书名。请先别约我。'], { visit: 'week' })
})

test('明确选项只能加强限制。仅选择恢复且不含冲突要求才会重开', () => {
  expectWords(['想换个节奏。'], { mail: 'week', visit: 'week' }, 'space')
  expectWords(['不要再邀约。'], { mail: 'week', visit: 'off' }, 'space')
  expectWords(['不要再写信。'], { mail: 'off', visit: 'week', noReply: true }, 'space')
  expectWords(['这次先别约我。', '可以再写信了。'], { mail: 'off', visit: 'off', noReply: true }, 'quiet')
  expectWords(['我愿意恢复联络。', '想再聊聊。'], {})
  expectWords(['我愿意恢复联络。', '想再聊聊。'], { resume: true }, 'resume')
  expectWords(
    ['我还不想恢复联络。', '我没准备好。', '还没有准备好见面。', '并非想恢复。', '联系暂时不能恢复。'],
    {},
    'resume',
  )
  expectWords(['这封不用回。'], { noReply: true }, 'resume')
  expectWords(['请先别约我。'], { visit: 'week' }, 'resume')
  expectWords(['别再联系我。'], { mail: 'off', visit: 'off', noReply: true }, 'resume')
})

test('收到后不用回只管这一封。转述、题名、未完句与询问不能替对方关掉信箱', () => {
  for (const line of [
    '收到不用回信。',
    '你收到信后就不用回复我。',
    '这封信收到以后不必回。',
    '今天想和你说句话，收到不用回信。',
    '想跟你说几句话，收到这一封信之后无需答复。',
    '她说早点走，不过我只想跟你说句话，收到也不用回。',
  ]) {
    expectWords([line], { noReply: true })
    assert.equal(contactWords(line, undefined, false).noReply, false)
  }
  expectWords(
    [
      '你收到不用回信了吗？',
      '你收到了《不用回信》。',
      '收到不用回信的通知。',
      '收到不用回信这几个字后，我很失落。',
      '收到你说的“不用回信”了。',
      '她说，收到不用回信。',
      '她说，今天想和你说句话，收到不用回信。',
      '今天她想和你说句话，收到不用回信。',
      '如果收到不用回信，那我就不写了。',
      '收到不是不用回信。',
      '收到以后先看，记得回信。',
      '听说有封信写着：收到不用回信。',
    ],
    {},
  )
  expectWords(['请不要再写信，收到这封信不用回复。'], { mail: 'off', noReply: true })
  expectWords(['收到后不用回信。'], { noReply: true }, 'resume')
})

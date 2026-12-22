const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { webcrypto } = require('node:crypto')

const page = readFileSync(join(__dirname, '..', 'index.html'), 'utf8')
function code(start, end) {
  const a = page.indexOf(start)
  const b = page.indexOf(end, a + start.length)
  assert.ok(a >= 0 && b > a, start)
  return page.slice(a, b)
}
const cards = JSON.parse(code('const cards=', ',stock=').slice('const cards='.length))
const engine = new Function('cards', 'crypto', [
  code('function drawWords(', 'function initShelf('),
  code('const lessonBank=', 'function readCollection('),
  'return { lessonBank, vocabularyTask, answerFits, spellingClue, createDrill, turnOf, advanceDrill, validDrill, nextRecall }'
].join('\n'))(cards, webcrypto)
const { lessonBank, vocabularyTask, answerFits, createDrill, turnOf, advanceDrill, validDrill, nextRecall } = engine
const words = new Set(cards.map(c => c.w))
const profile = () => ({ recall: false, version: 0 })

test('all cards have one keyed answer and two separate, translated recall prompts', () => {
  const sentences = new Set()
  const pairs = new Set()
  assert.deepEqual(Object.keys(lessonBank).sort(), [...words].sort())
  for (const c of cards) {
    if (words.has(c.other)) pairs.add([c.w, c.other].sort().join('/'))
    const token = new RegExp('\\b' + c.w + '\\b', 'i')
    for (let v = 0; v < 2; v++) {
      const question = vocabularyTask(c, 'match', v)
      assert.ok([2, 4].includes(question.choices.length))
      assert.equal(new Set(question.choices).size, question.choices.length)
      assert.equal(question.choices.filter(t => answerFits(question, t)).length, 1)
      assert.equal(answerFits(question, null), false)
      assert.ok(question.parts.length >= 3, c.w)
      if (question.mode === 'CONTEXT') {
        assert.ok(token.test(question.parts.join('')))
        assert.ok(!question.cn)
        assert.ok(!question.choices.some(x => /[()（）]/.test(x)))
      } else if (['MATERIAL', 'WEATHER', 'GEOMETRY', 'ANIMAL', 'LANDFORM'].includes(question.mode)) {
        assert.equal(c[question.mode.toLowerCase()], true)
        assert.equal(question.cn, '')
        assert.ok(!token.test(question.parts.join(' ')), c.w)
        assert.equal(question.translation, c.zh)
      } else {
        assert.ok(!token.test(question.parts.join(' ')), c.w)
        assert.match(question.cn, /[\u4e00-\u9fff]/)
      }
      const q = vocabularyTask(c, 'spell', v)
      assert.equal(q.parts.length, 3, c.w)
      assert.equal(q.parts[1], '_')
      assert.ok(!token.test(q.parts.join(' ')))
      assert.match(q.cn, /[\u4e00-\u9fff]/)
      const full = q.parts.join('').replace('_', c.w).toLowerCase()
      assert.notEqual(full, c.example.toLowerCase(), c.w)
      assert.ok(!full.includes(c.phrase.toLowerCase()), c.w)
      assert.ok(!sentences.has(full), full)
      sentences.add(full)
      assert.equal(answerFits(q, c.w + '?'), false)
      assert.equal(answerFits(q, ' ' + c.w + ' '), true)
    }
  }
  assert.equal(sentences.size, cards.length * 2)
  assert.equal(pairs.size, 204)
})

test('contrast drills use a specific foil, not an unrelated random translation', () => {
  const group = cards.filter(c => c.other || lessonBank[c.w][5])
  assert.equal(group.length, 955)
  for (const card of group) {
    const foil = card.other || lessonBank[card.w][5]
    const question = vocabularyTask(card, 'match', 0, true)
    assert.equal(question.mode, 'WORD PAIR')
    assert.equal(question.answer, card.w)
    assert.deepEqual(question.choices.sort(), [card.w, foil].sort())
    assert.ok(!question.parts.join(' ').toLowerCase().split(/[^a-z]+/).includes(foil.toLowerCase()))
    if (!card.other) assert.ok(question.contrast.includes(foil))
  }
})

test('storey, spelling conventions, proper names, grammar and colour clues', () => {
  const question = (word, kind, n) => vocabularyTask(cards.find(c => c.w === word), kind, n)
  assert.deepEqual(question('storey').choices.sort(), ['楼层', '楼梯', '阳台', '屋顶'].sort())
  assert.deepEqual(question('storey', 'match', 1).choices.sort(), ['storey', 'story'])
  for (const [a, b] of [['affect', 'effect'], ['rise', 'raise'], ['adopt', 'adapt']]) {
    assert.ok(question(a).choices.includes(b))
    assert.ok(question(b).choices.includes(a))
  }
  assert.equal(answerFits(question('China', 'spell'), 'china'), false)
  assert.equal(answerFits(question('China', 'spell'), 'China'), true)
  assert.equal(answerFits(question('storey', 'spell'), 'story'), false)
  assert.match(engine.spellingClue('storey', 'story'), /美式/)
  assert.match(engine.spellingClue('China', 'china'), /大写/)
  for (const c of cards.filter(c => c.swatch)) assert.ok(vocabularyTask(c).cn)
})

test('a pack spaces both directions of retrieval and survives a round trip at every turn', () => {
  const sample = cards.slice(0, 10).map(c => c.w)
  for (let size = 1; size <= 10; size++) {
    for (const recall of [false, true]) {
      let drill = createDrill(sample.slice(0, size), 'pack', () => ({ recall, version: 1 }))
      const last = new Map()
      for (let turn = 0; turn < 2 * size; turn++) {
        drill = JSON.parse(JSON.stringify(drill))
        assert.ok(validDrill('pack.open.9', drill, words))
        const { row, step } = turnOf(drill)
        const i = last.get(row.w)
        if (i === undefined) {
          assert.equal(step, recall ? 'spell' : 'match')
          last.set(row.w, turn)
        } else {
          assert.equal(step, recall ? 'match' : 'spell')
          assert.ok(turn - i >= Math.min(3, size))
        }
        assert.equal(advanceDrill(drill, true), i !== undefined)
      }
      assert.equal(turnOf(drill), null)
      assert.equal(advanceDrill(drill, true), false)
      assert.ok(drill.rows.every(r => r.pass === 3))
    }
  }
})

test('wrong answers cannot pass, and invalid or duplicate session data is rejected', () => {
  const drill = createDrill(['storey', 'adapt', 'affect'], 'pack', profile)
  assert.equal(advanceDrill(drill, false), false)
  assert.equal(drill.rows[0].pass, 0)
  assert.equal(turnOf(drill).row.w, 'adapt')
  assert.equal(advanceDrill(drill, true), false)
  assert.equal(turnOf(drill).row.w, 'affect')
  assert.equal(advanceDrill(drill, true), false)
  assert.equal(turnOf(drill).row.w, 'storey')
  assert.equal(turnOf(drill).trial, 1)
  const solo = createDrill(['storey'], 'solo', profile)
  assert.equal(advanceDrill(solo, true), false)
  assert.equal(advanceDrill(solo, false), false)
  assert.equal(turnOf(solo).step, 'spell')
  assert.ok(validDrill('solo.storey', solo, words))
  assert.equal(advanceDrill(solo, true), true)
  assert.equal(advanceDrill(solo, true), false)
  for (const queue of [[0, 0], [99], [], [-1]]) {
    assert.equal(validDrill('pack.open.9', { ...drill, queue }, words), false)
  }
})

test('review scheduling handles leap days, same-day replays and lapses', () => {
  let m = nextRecall(null, '2028-02-28', true, 0)
  assert.equal(m.version, 1)
  assert.equal(m.due, '2028-02-29')
  for (const date of ['2028-03-02', '2028-03-06', '2028-03-13', '2028-03-29', '2028-04-28']) {
    m = nextRecall(m, m.due, true, m.version)
    assert.equal(m.due, date)
  }
  m = nextRecall(m, m.last, true, 0)
  assert.equal(m.due, '2028-04-28')
  m = nextRecall(m, '2028-04-28', false, 1)
  assert.equal(m.due, '2028-04-29')
  assert.equal(m.step, 0)
  assert.ok(m.rough)
  assert.ok(nextRecall(m, m.last, true, 0).rough)
  assert.equal(nextRecall(m, m.due, true, 0).rough, false)
})

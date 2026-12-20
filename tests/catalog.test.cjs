const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { webcrypto } = require('node:crypto')

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8')
function section(start, end) {
  const from = html.indexOf(start)
  const to = html.indexOf(end, from + start.length)
  assert.ok(from >= 0 && to > from, 'Missing section ' + start)
  return html.slice(from, to)
}

// Exercise the actual release code without running the browser bootstrap.
const cards = JSON.parse(section('const cards=', ',stock=').slice('const cards='.length))
const source = [
  section('const scenes={"', 'const painters=['),
  section('const packSize=', 'function initShelf('),
  section('function vocabularyTask(', 'function studyUI('),
  section('const foilEditions=', 'const daysKey='),
  'return { scenes, dealEdition, foilEditions, packSize, vocabularyTask, questList }'
].join('\n')
const game = new Function('cards', 'crypto', source)(cards, webcrypto)

test('the release parses and all 1,000 cards have distinct words and artwork entries', () => {
  assert.doesNotThrow(() => new Function(section('<script>', '</script>').slice(8)))
  assert.equal(cards.length, 1000)
  for (const key of ['w', 'num', 'title']) {
    assert.equal(new Set(cards.map(c => String(c[key]).toLowerCase())).size, cards.length, key)
  }
  const ranks = ['N', 'R', 'SR', 'SSR', 'UR', 'SP']
  const originals = ['drift', 'comic', 'motion', 'cosmic', 'compete', 'glance']
  for (const [id, card] of cards.entries()) {
    assert.equal(card.id, id)
    assert.equal(card.batch, 1 + Math.floor(id / 100))
    assert.equal(card.pack, 1 + Math.floor(id / 10))
    assert.equal(card.code, ranks[card.i])
    assert.match(card.w, /^[a-z]+$/)
    for (const key of ['title', 'action', 'ipa', 'label', 'phrase', 'meaning', 'example', 'zh', 'note']) {
      assert.ok(card[key]?.trim(), card.w + ' missing ' + key)
    }
    if (card.key === -1) assert.equal(typeof game.scenes[card.w], 'function', card.w)
    if (card.key >= 0 && card.key < 6) assert.equal(card.w, originals[card.key])
  }
  assert.deepEqual(ranks.map(code => cards.filter(c => c.code === code).length), [443, 252, 153, 93, 38, 21])
  assert.equal(cards[699].w, 'enough')
  assert.equal(cards[999].w, 'thousand')
  assert.equal(cards[999].code, 'SP')
  assert.equal(cards[999].commemorative, true)
})

test('all exercises gate collection and the new cards use a second context', () => {
  for (const card of cards) {
    const task = game.vocabularyTask(card)
    assert.equal(new Set(task.choices).size, 4, card.w)
    assert.ok(task.phrase.length >= 3 && task.gaps.length >= 2, card.w)
    assert.equal(task.gaps.join(card.w).toLowerCase(), card.example.toLowerCase())
    if (card.id >= 700) assert.ok(!card.example.toLowerCase().includes(card.phrase.toLowerCase()), card.w)
    assert.equal(task.spell(card.w), false)
    assert.equal(task.choose(task.choices.find(v => v !== card.meaning)), false)
    assert.equal(task.choose(card.meaning), true)
    assert.equal(task.spell(card.w + '?'), false)
    assert.equal(task.spell(card.w.toUpperCase()), true)
    assert.equal(task.spell(card.w), false)
  }
})

test('all six pack types draw ten unique words and respect the rarity guarantee', () => {
  const order = cards.map(c => c.w)
  assert.equal(game.packSize, 10)
  assert.equal(game.foilEditions.length, 6)
  for (const [index, { tier }] of game.foilEditions.entries()) {
    for (let trial = 0; trial < 100; trial++) {
      const pack = game.dealEdition(index)
      assert.equal(pack.length, 10)
      assert.equal(new Set(pack.map(c => c.w)).size, 10)
      assert.ok(pack.some(c => c.i >= tier))
    }
  }
  assert.deepEqual(cards.map(c => c.w), order)
})

test('the original 700-card award and the 1,000-card award have separate claim keys', () => {
  const targets = new Map(game.questList.lifetime.map(([id, , , count]) => [id, count]))
  assert.equal(targets.get('complete'), 700)
  assert.equal(targets.get('complete1000'), 1000)
})

const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const page = readFileSync(join(__dirname, '..', 'index.html'), 'utf8')
const section = (a, b) => page.slice(page.indexOf(a), page.indexOf(b, page.indexOf(a)))
const cards = JSON.parse(section('const cards=', ',stock=').slice(12))
const words = cards.map(c => c.w)
const fixed = (arr, n) => arr.slice(0, n)
const { cases, core } = new Function('cards', 'draw',
  section('const arcadeCases=', 'function drawArcadeCover(') +
  '\nreturn { cases: arcadeCases, core: makeArcadeCore(cards,arcadeCases,draw) }'
)(cards, fixed)

function start(kind, owned, priority) {
  const data = core.blank()
  const r = data[kind].run = core.start(kind, data, owned, priority)
  assert(core.valid(data))
  return { r, data }
}
function saved(r) {
  const saved = JSON.parse(JSON.stringify(r))
  assert.ok(core.validRun(saved, r.kind), JSON.stringify(r))
  return saved
}

test('Flip Line chooses owned words first and offers a playable practice board with an empty collection', () => {
  assert.equal(start('line').r.cells.length, 9)
  assert.equal(start('line', words.slice(0, 2)).r.trial, true)
  for (const n of [3, 8, 9, 10, 40, 1018, words.length]) {
    const owned = words.slice(0, n)
    const { r } = start('line', owned, [owned.at(-1)])
    assert.equal(r.trial, false)
    assert.equal(r.cells.length, n < 9 ? 3 : 9)
    assert.equal(new Set(r.cells.map(c => c.w)).size, r.cells.length)
    assert(r.cells.every(c => owned.includes(c.w)))
    assert(r.cells.some(c => c.w === owned.at(-1)))
  }
})

test('all eight winning lines count once, including four lines through the centre', () => {
  const { r, data } = start('line')
  for (const n of [0, 1, 2, 3, 5, 6, 7, 8, 4]) {
    assert(core.pick(r, n))
    assert(!core.pick(r, (n + 1) % 9))
    saved(r)
    assert(core.respond(r, true))
    assert(!core.respond(r, true))
    saved(r)
    assert.equal(core.next(r), n !== 4)
    assert(!core.selectable(r, n))
  }
  assert.equal(core.won(r).length, 8)
  assert.equal(r.answers.at(-1).points, 800)
  assert.equal(r.score, 2700)
  const result = core.settle(data, r)
  assert.deepEqual(result, { pure: 9, stars: 3, high: true })
  assert.equal(data.line.run, undefined)
  assert.equal(data.line.best, r.score)
  assert(core.valid(data))
})

test('an alternate word is recognised only in the sentence it fits', () => {
  assert(core.alternative('book', 1, 'reserve'))
  assert(!core.alternative('book', 0, 'reserve'))
  assert(core.alternative('centre', 0, 'center'))
  assert(!core.alternative('book', 1, ''))
})

test('a miss defers a cell, changes the sentence, and cannot deadlock the last tile', () => {
  const { r, data } = start('line', words.slice(0, 3))
  assert(core.pick(r, 0))
  const version = r.version
  assert(core.respond(r, false))
  saved(r)
  core.next(r)
  assert(!core.pick(r, 0))
  for (const n of [1, 2]) {
    assert(core.pick(r, n))
    core.respond(r, true)
    core.next(r)
    saved(r)
  }
  assert(core.pick(r, 0))
  assert.notEqual(r.version, version)
  core.respond(r, false)
  core.next(r)
  assert(core.pick(r, 0))
  core.respond(r, true)
  assert.equal(r.cells[0].medal, 1)
  assert.equal(r.stage, 'line')
  assert.equal(core.settle(data, r).pure, 2)
  assert.deepEqual(data.missed, [words[0]])
})

test('Word Shift never offers a dead end or a repeated card and ends with full recall in a different sentence', () => {
  assert.equal(core.starts.length, 214)
  let branches = 0
  function walk(path, limit) {
    if (path.length === limit) return
    const exits = core.viable(path, limit)
    assert(exits.length)
    if (exits.length > 1) branches++
    for (const w of exits) {
      const prev = path.at(-1)
      assert.equal(prev.length, w.length)
      assert.equal([...w].filter((v, i) => prev[i] !== v).length, 1)
      assert(!path.includes(w))
      walk([...path, w], limit)
    }
  }
  for (const first of core.starts) {
    const { r } = start('shift', [], [first])
    assert.deepEqual(r.path, [first])
    walk(r.path, r.limit)
    while (r.stage === 'shift') {
      const w = core.word(r)
      core.respond(r, true)
      assert.equal(r.path.at(-1), w)
      saved(r)
      core.next(r)
    }
    assert.equal(r.stage, 'recall')
    const last = core.word(saved(r))
    assert(r.path.slice(1).includes(last))
    assert.notEqual(r.answers.find(a => a.w === last).version, r.version)
    core.respond(r, false)
    core.next(saved(r))
    core.next(r)
    core.respond(r, true)
    assert(r.answers.at(-1).assisted)
    assert(!core.next(saved(r)))
  }
  assert.ok(branches > 0)
})

test('Double Take has 60 distinct bilingual cases and never reveals a target word inside its own clue', () => {
  assert.equal(Object.keys(cases).length, 60)
  for (const [w, { clues, other }] of Object.entries(cases)) {
    assert.ok(words.includes(w) && words.includes(other) && other !== w)
    assert.equal(new Set(clues.map(row => row[0])).size, 3)
    assert.notEqual(clues[0][2], clues[1][2])
    for (const [en, cn, meaning] of clues) {
      assert.equal(en.split('_').length, 2)
      assert(!en.toLowerCase().split(/[^a-z]+/).includes(w))
      assert.match(cn, /[\u4e00-\u9fff]/)
      assert.ok(meaning.length)
    }
    const { r } = start('double', [], [w])
    assert.equal(core.word(r), w)
    assert(!core.respond(r, true))
    for (let i = 0; i < 3; i++) {
      r.marked = [2, 1]
      assert(!core.join(r))
      assert.equal(r.stage, 'pair')
      r.marked = [1, 0]
      assert(core.join(r))
      saved(r)
      assert(core.respond(r, true))
      assert(r.answers.at(-1).assisted)
      assert.equal(core.next(r), i !== 2)
    }
  }
})

test('all three sessions can coexist in a save and invalid imported board data is rejected', () => {
  const data = core.blank()
  for (const k of core.kinds) data[k].run = core.start(k, data)
  assert(core.valid(JSON.parse(JSON.stringify(data))))
  for (const spoil of [
    d => { d.line.run.cells[0].w = 'missing-key' },
    d => { d.line.run.cells[0].wait = 3 },
    d => { d.line.run.stage = 'hit' },
    d => { d.shift.run.options = [d.shift.run.path[0]] },
    d => { d.double.run.order = [2, 2, 0] },
    d => { d.double.run.targets = ['book', 'bear', 'book'] },
    d => { d.double.run.score = 5000 }
  ]) {
    const copy = structuredClone(data)
    spoil(copy)
    assert.equal(core.valid(copy), false)
  }
})

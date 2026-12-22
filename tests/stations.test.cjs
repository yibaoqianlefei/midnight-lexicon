const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8')
function source(start, end) {
  const a = html.indexOf(start)
  const b = html.indexOf(end, a + start.length)
  assert(a >= 0 && b > a, start)
  return html.slice(a, b)
}
const json = (key, end) => JSON.parse(source(key, end).slice(key.length))
const cards = json('const cards=', ',stock=')
const lessons = json('const lessonBank=', ';\n')
const clips = json('const echoClips=', ';\nhomeUI()')
let seed = 90210
function sample(pool, n) {
  assert(n <= pool.length)
  const a = pool.slice()
  for (let i = 0; i < n; i++) {
    seed = seed * 48271 % 2147483647
    const j = i + (seed % (a.length - i))
    const old = a[j]
    a[j] = a[i]
    a[i] = old
  }
  return a.slice(0, n)
}
const { core, book } = new Function('cards', 'draw',
  source('const arcadeCases=', 'function drawArcadeCover(') +
  '\nreturn {core:makeArcadeCore(cards,arcadeCases,draw), book:stationBook}'
)(cards, sample)
const api = core.stations
const makeStore = new Function('cards', 'arcadeCore', 'localStorage', 'min', 'study',
  source('function createQuestStore()', 'function focusClock(') +
  '\nreturn createQuestStore()')
function storage() {
  let value = '', count = 0
  const local = {
    getItem: () => value,
    setItem: (_key, text) => { count++; value = text }
  }
  return {
    open: () => makeStore(cards, core, local, Math.min, { list: () => [] }),
    writes: () => count,
    value: () => JSON.parse(value)
  }
}
function save(data) {
  const copy = JSON.parse(JSON.stringify(data))
  assert(core.valid(copy))
  return copy
}
function right(r, ok = true) {
  if (r.kind === 'radio') r.heard = true
  if (r.stage === 'pair') {
    r.marked = [0, 1]
    assert(core.join(r))
  }
  if (r.stage === 'pick') assert(core.pick(r, r.answers.length))
  if (r.stage === 'route') r.choice = api.lines(r).indexOf(core.word(r))
  assert(core.respond(r, ok))
  assert(!core.respond(r, ok))
  assert(core.validRun(r, r.kind))
}
function clear(r) {
  for (let i = 0; i < 10; i++) {
    right(r)
    if (core.complete(r)) return
    assert(core.next(r))
  }
  assert.fail('round did not finish')
}

test('all 24 routes have 192 unique bilingual prompts and a separate spelling finish', () => {
  const sentences = new Set()
  assert.equal(book.rails.length, 24)
  for (const pair of book.rails) {
    for (const w of pair) {
      const c = cards.find(card => card.w === w)
      const [tip, closing, zh] = book.finals[w]
      const [, a, x, b, y] = lessons[w]
      assert(tip && x && y && c.zh && zh)
      const examples = [a, b, c.example.replace(new RegExp('\\b' + w + '\\b', 'i'), '_'), closing]
      for (const line of examples) {
        assert.equal(line.split('_').length, 2)
        assert(!sentences.has(line), line)
        sentences.add(line)
        for (const key of pair) assert(!line.toLowerCase().split(/[^a-z]+/).includes(key), key)
      }
      const r = core.start('rail', core.blank(), [], [w])
      assert(api.lines(r).includes(w))
      right(r, false)
      assert.equal(r.stage, 'miss')
      core.next(r)
      const recall = core.word(r)
      for (let i = 0; i < 6; i++) {
        assert(api.lines(r).includes(core.word(r)))
        right(r)
        assert(!core.complete(r))
        assert(core.next(r))
      }
      assert.equal(r.stage, 'recall')
      assert.equal(core.word(r), recall)
      right(r)
      assert(core.complete(r))
      assert(!core.next(r))
    }
  }
  assert.equal(sentences.size, 192)
  const moves = new Set()
  for (let j = 0; j < 240; j++) {
    const d = core.blank()
    d.rail.wins = 2
    const r = core.start('rail', d)
    moves.add(r.targets.slice(0, 3).map(w => r.routes[0].indexOf(w)).join(''))
    for (let i = 0; i <= 3; i += 3) {
      const patterns = r.targets.slice(i, i + 3).map((w, j) => w + r.versions[i + j])
      assert.equal(new Set(patterns).size, 3)
    }
  }
  assert.equal(moves.size, 8)
})

test('Echo has all 1,089 offline cues, gives the same audio for homophones and never grades silence', () => {
  assert.deepEqual(Object.keys(clips).sort(), cards.map(c => c.w).sort())
  assert.equal(api.peers.size, 43)
  assert.deepEqual(api.peers.get('bee'), ['be'])
  assert.deepEqual(api.peers.get('wood'), ['would'])
  assert.equal(new Set(Object.values(clips)).size, 1067)
  for (const c of cards) {
    const mp3 = Buffer.from(clips[c.w], 'base64')
    assert.equal(mp3[0], 255)
    assert.equal(mp3[1] & 224, 224)
    assert(mp3.length > 3500)
    for (const w of api.peers.get(c.w) || []) {
      assert(api.needsContext(c.w) && api.needsContext(w))
      assert.equal(clips[c.w], clips[w])
    }
  }
  const r = core.start('radio', core.blank())
  assert.equal(core.word(r), 'hello')
  assert.equal(core.respond(r, true), false)
  assert.equal(core.respond(r, false), false)
  assert.equal(r.targets[1], 'bear')
  assert.equal(r.targets[4], 'bare')
  for (let i = 0; i < 40; i++) {
    const fresh = core.start('radio', core.blank(), [], ['two', 'answer'])
    assert(fresh.targets.includes('answer'))
    assert.equal(new Set(fresh.targets).size, 5)
    assert(api.peers.get(fresh.targets[1]).includes(fresh.targets[4]))
  }
})

test('audio and text rounds keep independent high scores and share the same wallet', () => {
  const db = storage()
  const store = db.open()
  store.bank()
  const data = core.blank()
  for (const written of [true, false]) {
    const r = data.radio.run = core.start('radio', data)
    r.text = r.written = written
    clear(r)
    store.writeArcade(save(data))
    const result = store.finishArcade(r)
    assert.equal(result.paid, 7)
    Object.assign(data, db.value().arcade)
  }
  assert.equal(data.radio.wins, 1)
  assert.equal(data.radio.written.wins, 1)
  assert.equal(store.bank().coins, 14)
  assert.equal(store.bank().history.length, 2)
})

test('all 1,872 orders handle zero, one, plurals and irregular endings', () => {
  const phrases = new Set()
  for (const [n, number] of book.numbers.entries()) {
    assert.equal(cards.find(c => c.w === number).digit, n)
    for (const color of Object.keys(book.shades)) {
      assert(cards.find(c => c.w === color).swatch)
      for (const [item, [plural]] of Object.entries(book.goods)) {
        assert(cards.some(c => c.w === item))
        const order = [n, color, item]
        assert.deepEqual(api.phrase(order), [number, color, n === 1 ? item : plural])
        assert(!api.describe(order).includes('undefined'))
        phrases.add(api.phrase(order).join(' '))
      }
    }
  }
  assert.equal(phrases.size, 1872)
  assert(phrases.has('zero violet leaves'))
  assert(phrases.has('one orange brush'))
  assert(phrases.has('eleven purple brushes'))
  for (let j = 0; j < 75; j++) {
    const d = core.blank()
    d.order.wins = j
    const r = d.order.run = core.start('order', d)
    for (let i = 0; i < 6; i++) {
      const goal = api.order(r)
      if (i % 2) {
        const blocks = api.pieces(r)
        const text = api.phrase(goal)
        assert.equal(new Set(blocks).size, 7)
        r.selected = text.map(v => blocks.indexOf(v))
        assert(api.checkOrder(r, '  ' + text.join('   ').toUpperCase()))
        assert(!api.checkOrder(r, text.join(' ') + ' extra'))
        assert(!api.checkOrder(r, text.slice(0, 2).join(' ')))
      } else {
        assert(!api.checkOrder(r))
        r.selected = r.orders[i / 2].rack.map((choices, k) => choices.indexOf(goal[k]))
      }
      assert(api.checkOrder(r))
      save(d)
      right(r)
      assert.equal(core.next(r), i !== 5)
    }
    assert(r.orders[2].counts.includes(0))
    assert(core.complete(r))
  }
})

test('committing a win credits exactly once per finished game, including a short line', () => {
  const db = storage()
  const store = db.open(), secondTab = db.open()
  const untouched = () => {
    const { arcade, bank, ...rest } = db.value()
    return rest
  }
  store.bank()
  const before = untouched()
  let paid = 0
  for (const k of core.kinds) {
    const d = core.restore(store.read().arcade)
    const r = d[k].run = core.start(k, d)
    store.writeArcade(save(d))
    assert.equal(store.finishArcade(r), null)
    assert.equal(store.bank().coins, paid)
    if (k === 'line') assert(core.pick(r, 0))
    r.help = true
    clear(r)
    if (k === 'line') assert.equal(r.answers.length, 3)
    assert.equal(store.finishArcade(r), null)
    store.writeArcade(save(d))
    const reloaded = secondTab.read().arcade[k].run
    const writes = db.writes()
    const done = store.finishArcade(r)
    assert.equal(db.writes(), writes + 1)
    assert.equal(done.paid, r.answers.length + 1)
    paid += done.paid
    assert.equal(secondTab.finishArcade(reloaded), null)
    assert.equal(store.finishArcade(r), null)
    assert.equal(db.open().bank().coins, paid)
    assert.equal(store.bank().history[0].balance, paid)
    assert.equal(store.read().arcade[k].run, undefined)
    assert.equal(store.read().arcade[k].wins, 1)
    assert.deepEqual(untouched(), before)
  }
  assert.equal(store.bank().history.length, 6)
})

test('the three-game format upgrades without changing existing runs and rejects corrupted checkpoints', () => {
  const d = core.blank()
  for (const k of ['line', 'shift', 'double']) d[k].run = core.start(k, d)
  d.double.best = 360
  d.double.wins = 1
  const { v, line, shift, double, missed } = d
  const old = { v, line, shift, double, missed }
  assert.deepEqual(core.restore(save(old)), d)
  assert(!Object.hasOwn(old, 'rail'))
  for (const k of api.kinds) d[k].run = core.start(k, d)
  save(d)
  for (const corrupt of [
    x => { x.rail.run.routes[0][1] = 'hello' },
    x => { x.rail.run.choice = 4 },
    x => { x.radio.run.targets[4] = 'star' },
    x => { x.radio.run.text = true },
    x => { x.radio.run.heard = 1 },
    x => { x.order.run.orders[0].counts[0] = -1 },
    x => { x.order.run.orders[0].rack[1][1] = '<not a colour>' },
    x => { x.order.run.orders[0].item = 'starship' },
    x => { x.order.run.selected = [9, 1, 2] },
    x => { x.order.run.stage = 'hit' },
    x => { delete x.radio }
  ]) {
    const broken = structuredClone(d)
    corrupt(broken)
    assert.equal(core.valid(broken), false)
  }
})

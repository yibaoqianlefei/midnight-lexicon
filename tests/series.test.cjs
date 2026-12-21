const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { webcrypto } = require('node:crypto')

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8')
function section(start, end) {
  const a = html.indexOf(start)
  const b = html.indexOf(end, a + start.length)
  assert.ok(a >= 0 && b > a, start)
  return html.slice(a, b)
}
const cards = JSON.parse(section('const cards=', ',stock=').slice(12))
function fixture() {
  const db = new Map()
  const storage = { getItem: key => db.get(key), setItem: (key, value) => db.set(key, value) }
  const create = new Function('cards', 'crypto', 'localStorage', 'study', [
    'const {min,max,floor,round}=Math',
    section('const packSize=', 'function initShelf('),
    section('function createDrill(', 'function turnOf('),
    section('const foilEditions=', 'function focusClock('),
    'return {seriesBook, seriesQuery, stockItems, createDrill, validDrill, dealEdition, store:createQuestStore()}'
  ].join('\n'))
  return () => create(cards, webcrypto, storage, { list: () => cards.slice(0, 200) })
}

const expected = [
  ['weather', 6, 24, 'eclipse', 120],
  ['geometry', 7, 24, 'sphere', 120],
  ['materials', 8, 12, 'silver', 160],
  ['colors', 9, 12, 'black', 160],
  ['numbers', 10, 13, 'twelve', 160]
]

test('five series have one stable SP cover each, without excluding other SP cards', () => {
  const { seriesBook, seriesQuery, stockItems } = fixture()()
  assert.deepEqual([...seriesBook.values()].map(q => [q.series, q.edition, q.pool.length, q.cover, q.price]), expected)
  assert.deepEqual([...seriesBook.values()].map(q => q.pool.filter(c => c.code === 'SP').length), [1, 1, 2, 2, 2])
  const words = new Set()
  for (const q of seriesBook.values()) {
    assert.equal(q.pool.filter(c => c.w === q.cover && c.code === 'SP').length, 1)
    assert.equal(stockItems.find(v => v.edition === q.edition).price, q.price)
    for (const w of q.words) words.add(w)
  }
  assert.equal(words.size, 85)
  assert.equal(seriesQuery('天气').words.has('bad'), false)
  assert.equal(seriesQuery('weather').words.has('though'), false)
  assert.deepEqual(seriesQuery('数字').pool.map(c => c.digit), Array.from({ length: 13 }, (_, i) => i))
})

test('series draws keep one guaranteed slot, allow extra series cards and shuffle the full deck', () => {
  const { seriesBook, dealEdition } = fixture()()
  for (const q of seriesBook.values()) {
    const seen = new Set()
    const slots = new Set()
    let extra = false
    for (let i = 0; i < 500; i++) {
      const deck = dealEdition(q.edition)
      assert.equal(deck.length, 10)
      assert.equal(new Set(deck.map(c => c.w)).size, 10)
      const hits = deck.filter(c => q.words.has(c.w))
      assert.ok(hits.length > 0)
      if (hits.length === 1) slots.add(deck.indexOf(hits[0]))
      else extra = true
      for (const c of hits) seen.add(c.w)
    }
    assert.ok(extra)
    assert.equal(slots.size, 10)
    assert.deepEqual(seen, q.words)
  }
})

test('buying stores a ticket, opening debits it once and resuming retains all ten words', () => {
  const reload = fixture()
  const { store } = reload()
  assert.equal(store.supplies().ordinary, 3)
  assert.equal(store.bank().coins, 1000)
  for (const [, id, , , price] of expected) {
    const coins = store.bank().coins
    assert.ok(store.purchase('pack' + id))
    assert.equal(store.bank().coins, coins - price)
    assert.equal(store.ticketList(id).length, 1)
  }
  assert.equal(reload().store.supplies().total, 8)
  assert.equal(store.purchase('pack4'), false)
  for (const [, id] of expected) {
    const ticket = store.ticketList(id)[0]
    const packet = store.begin(ticket)
    assert.equal(store.begin(ticket), null)
    assert.equal(reload().store.ticketList(id).length, 0)
    assert.deepEqual(reload().store.resume(packet.id).deck, packet.deck)
    assert.equal(store.read().packs[packet.id].tier, id)
  }
  assert.equal(store.supplies().total, 3)
  assert.equal(store.supplies().ordinary, 3)
  assert.equal(store.bank().coins, 280)
  assert.equal(store.begin().deck.length, 10)
  assert.equal(store.supplies().free, 2)
})

test('a saved series exercise cannot resume in another series or overwrite a global session', () => {
  const reload = fixture()
  const { store, createDrill, validDrill } = reload()
  const dict = new Set(cards.map(c => c.w))
  const run = words => createDrill(words, 'pending', () => ({ recall: false, version: 0 }))
  const weather = run(['sky', 'mist'])
  assert.ok(validDrill('shelf.weather.pending', weather, dict))
  assert.equal(validDrill('shelf.geometry.pending', weather, dict), false)
  assert.equal(validDrill('shelf.weather.pending', run(['sky', 'line']), dict), false)
  assert.equal(validDrill('shelf.unknown.pending', weather, dict), false)
  store.checkpoint('shelf.pending', run(['line']))
  store.checkpoint('shelf.weather.pending', weather)
  assert.deepEqual(reload().store.resumeDrill('shelf.weather.pending'), weather)
  assert.deepEqual(reload().store.resumeDrill('shelf.pending'), run(['line']))
})

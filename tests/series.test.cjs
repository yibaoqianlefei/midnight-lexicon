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
function fixture(owned = cards.slice(0, 200)) {
  const db = new Map()
  const storage = { getItem: key => db.get(key), setItem: (key, value) => db.set(key, value) }
  const create = new Function('cards', 'crypto', 'localStorage', 'study', [
    'const {min,max,floor,round}=Math',
    section('const packSize=', 'function initShelf('),
    section('function createDrill(', 'const calendarPlus='),
    section('const foilEditions=', 'function focusClock('),
    'return {seriesBook, seriesQuery, seriesGoals, questPeriod, stockItems, createDrill, advanceDrill, validDrill, dealEdition, store:createQuestStore()}'
  ].join('\n'))
  return () => create(cards, webcrypto, storage, { list: () => owned })
}

const expected = [
  ['weather', 6, 24, 'eclipse', 120],
  ['geometry', 7, 24, 'sphere', 120],
  ['materials', 8, 12, 'silver', 160],
  ['colors', 9, 12, 'black', 160],
  ['numbers', 10, 13, 'twelve', 160],
  ['animals', 11, 36, 'tiger', 120],
  ['landforms', 12, 24, 'volcano', 120]
]

test('seven series have one stable SP cover each, without excluding other SP cards', () => {
  const { seriesBook, seriesQuery, stockItems } = fixture()()
  assert.deepEqual([...seriesBook.values()].map(q => [q.series, q.edition, q.pool.length, q.cover, q.price]), expected)
  assert.deepEqual([...seriesBook.values()].map(q => q.pool.filter(c => c.code === 'SP').length), [1, 1, 2, 2, 2, 2, 1])
  const words = new Set()
  for (const q of seriesBook.values()) {
    assert.equal(q.pool.filter(c => c.w === q.cover && c.code === 'SP').length, 1)
    assert.equal(stockItems.find(v => v.edition === q.edition).price, q.price)
    for (const w of q.words) words.add(w)
  }
  assert.equal(words.size, 145)
  assert.equal(seriesQuery('地貌卡').pool.length, 24)
  assert.equal(seriesQuery('山川地貌').cover, 'volcano')
  assert.equal(seriesQuery('动物').pool.length, 36)
  assert.equal(seriesQuery('动物邮票').cover, 'tiger')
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
  assert.equal(reload().store.supplies().total, 10)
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
  assert.equal(store.bank().coins, 40)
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

test('intro trials resume without awarding cards, coins, review credit or other quest progress', () => {
  const reload = fixture([])
  const { store, seriesGoals, questPeriod, createDrill, advanceDrill } = reload()
  const period = questPeriod()
  const groups = seriesGoals(store.read(), period, [])
  assert.equal(groups.length, 7)
  for (const { q, tasks } of groups) {
    const [intro] = tasks
    const key = 'shelf.' + q.series + '.intro'
    const words = intro.pool.map(c => c.w)
    assert.equal(new Set(words).size, 6)
    assert(words.every(w => q.words.has(w)))
    assert.equal(store.claimSeries(q.series, [intro.id]), 0)
    const run = createDrill(words, 'intro', () => ({ recall: false, version: 0 }))
    advanceDrill(run, false)
    store.checkpoint(key, run, { ok: false, w: words[0] })
    assert.deepEqual(reload().store.resumeDrill(key), run)
    while (run.queue.length) {
      const word = run.rows[run.queue[0]].w
      if (advanceDrill(run, true)) store.trialWord(key, run, word)
    }
    assert.equal(reload().store.resumeDrill(key), null)
    assert.deepEqual(new Set(store.read().seriesTrials[q.series]), new Set(words))
    assert.equal(store.claimSeries(q.series, [intro.id, intro.id]), 1)
    assert.equal(reload().store.claimSeries(q.series, [intro.id]), 0)
    assert.equal(store.ticketList(q.edition).length, 1)
    const packet = store.begin(intro.id)
    assert(packet.deck.some(c => q.words.has(c.w)))
    assert.equal(store.claimSeries(q.series, [intro.id]), 0)
    assert.equal(store.read().tickets[intro.id], 0)
    assert.equal(store.bank().coins, 0)
    assert.equal(store.supplies().free, 3)
  }
  assert.deepEqual(store.read().days, {})
  assert.deepEqual(store.read().mistakes, {})
  assert.equal(store.read().results, undefined)
  assert.equal(store.read().memory, undefined)
})

test('existing collections, borrowed words and past learning days count once per distinct word', () => {
  const owned = cards.filter(c => c.weather).slice(0, 4)
  const { store, seriesGoals, questPeriod } = fixture(owned)()
  const state = store.read()
  const words = owned.map(c => c.w)
  const period = questPeriod(new Date(2026, 11, 25))
  state.days['2026-12-10'] = { perfect: [...words, 'doesnotexist'], spaced: words }
  state.days['2026-12-11'] = { perfect: words, spaced: words }
  state.seriesTrials = { weather: [words[0], 'eclipse'] }
  const g = seriesGoals(state, period, owned)
  assert.deepEqual(g[0].tasks.map(t => t.count), [5, 4, 4, 0])
  assert.equal(g[0].tasks[0].pool.length, 1)
  assert.ok(!words.includes(g[0].tasks[0].pool[0].w))
  assert.ok(g.slice(1).every(x => x.tasks.every(t => t.count === 0)))
})

test('21 lifetime rewards backfill separately, while a weekly choice survives reload and consumption', () => {
  const reload = fixture(cards)
  const { store, seriesGoals, questPeriod } = reload()
  const period = questPeriod(new Date(2026, 11, 27))
  const next = questPeriod(new Date(2027, 0, 1))
  assert.equal(next.week, '2026-12-28')
  const words = cards.map(c => c.w)
  const state = store.read()
  for (const day of ['21', '22', '23']) state.days['2026-12-' + day] = { perfect: words, spaced: words }
  const balance = store.bank().coins
  const groups = seriesGoals(state, period, cards)
  for (const { q, tasks } of groups) {
    assert.equal(tasks.length, 4)
    assert.ok(tasks.every(t => t.ready))
    assert.equal(store.claimSeries(q.series, tasks.map(t => t.id), period), 3)
    assert.equal(store.ticketList(q.edition).length, 3)
    assert.equal(store.claimSeries(q.series, tasks.map(t => t.id), period), 0)
  }
  const id = groups[0].tasks[3].id
  assert.equal(store.claimSeries('numbers', [id], period), 1)
  assert.equal(reload().store.claimSeries('weather', [id], period), 0)
  const pack = store.begin(id)
  assert.ok(pack.deck.some(c => c.digit !== undefined))
  assert.equal(reload().store.claimSeries('geometry', [id], period), 0)
  assert(seriesGoals(store.read(), period, cards).every(g => g.tasks[3].chosen === 10))
  assert(seriesGoals(store.read(), next, cards).every(g => !g.tasks[3].claimed && !g.tasks[3].ready))
  assert.equal(store.claimSeries('weather', [id], next), 0)
  assert.equal(store.bank().coins, balance)
})

test('weekly progress requires three eligible days and four distinct previously earned words', () => {
  const { store, seriesGoals, questPeriod } = fixture(cards)()
  const state = store.read()
  const period = questPeriod(new Date(2026, 11, 25))
  const row = () => seriesGoals(state, period, cards)[0].tasks[3]
  for (const day of [21, 22, 23]) state.days['2026-12-' + day] = { spaced: ['rain', 'wind'] }
  state.days['2026-12-24'] = { spaced: ['fog', 'fog', 'point'] }
  assert.equal(row().count, 3)
  assert.equal(row().words, 2)
  assert.equal(row().ready, false)
  state.days['2026-12-24'].spaced.push('sky')
  assert.equal(row().ready, true)
  assert.equal(row().words, 4)
})

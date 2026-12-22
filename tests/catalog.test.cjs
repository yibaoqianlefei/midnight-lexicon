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
  section('const TAU=', 'const bell='),
  section('function cut(', 'const outline='),
  section('const foilInks=', 'function getArt('),
  section('const scenes={"', 'const painters=['),
  section('const packSize=', 'function initShelf('),
  section('const lessonBank=', 'function readCollection('),
  section('const foilEditions=', 'const daysKey='),
  'return { scenes, dealEdition, foilEditions, packSize, vocabularyTask, questList, lessonBank, digitQuery, numeralPrint, helloPrint, penScripts, materialPrint }'
].join('\n')
// The gallery renderers build outlines at load time. Node only needs their SVG path strings here.
const game = new Function('cards', 'crypto', 'Path2D', source)(cards, webcrypto, String)

test('the release parses and all 1,089 cards have distinct words and artwork entries', () => {
  assert.doesNotThrow(() => new Function(section('<script>', '</script>').slice(8)))
  assert.equal(cards.length, 1089)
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
    assert.match(card.w, /^(China|[a-z]+)$/)
    for (const key of ['title', 'action', 'ipa', 'label', 'phrase', 'meaning', 'example', 'zh', 'note']) {
      assert.ok(card[key]?.trim(), card.w + ' missing ' + key)
    }
    if (card.key === -1) assert.equal(typeof game.scenes[card.w], 'function', card.w)
    if (card.key >= 0 && card.key < 6) assert.equal(card.w, originals[card.key])
  }
  assert.deepEqual(ranks.map(code => cards.filter(c => c.code === code).length), [453, 270, 169, 112, 52, 33])
  assert.equal(cards[0].w, 'China')
  assert.equal(cards[0].code, 'SP')
  assert.equal(cards[1009].w, 'drift')
  assert.equal(cards[699].w, 'enough')
  assert.equal(cards[999].w, 'thousand')
  assert.equal(cards[999].code, 'SP')
  assert.equal(cards[999].commemorative, true)
})

test('the twelve swatches have different inks and two cards per tier', () => {
  const inks = cards.filter(c => c.swatch)
  assert.equal(new Set(inks.map(c => c.swatch)).size, 12)
  for (let i = 0; i < 6; i++) assert.equal(inks.filter(c => c.i === i).length, 2)
  for (const ink of inks) {
    const task = game.vocabularyTask(ink)
    assert.equal(task.mode, 'COLOUR')
    assert.equal(task.answer, ink.w)
  }
})

test('material cards keep the appended sequence, two per tier and a texture-only first task', () => {
  const names = 'wood stone cotton clay steel ice marble silk jade diamond silver gold'.split(' ')
  const series = cards.filter(c => c.material)
  assert.deepEqual(series.map(c => c.w), names)
  for (const [index, card] of series.entries()) {
    assert.equal(card.id + 1, 1019 + index)
    assert.equal(card.i, Math.floor(index / 2))
    assert.equal(game.scenes[card.w], game.materialPrint)
    const task = game.vocabularyTask(card)
    assert.equal(task.mode, 'MATERIAL')
    assert.equal(task.answer, card.w)
    assert.equal(task.cn, '')
    assert.equal(new Set(task.choices).size, 4)
    assert.ok(task.choices.every(w => names.includes(w)))
    assert.ok(task.choices.includes(card.w))
    assert.equal(game.vocabularyTask(card, 'match', 1).mode, 'WORD PAIR')
    assert.equal(game.vocabularyTask(card, 'spell').answer, card.w)
  }
})

test('weather preserves twelve identities, adds twelve words and has only one SP', () => {
  const series = cards.filter(c => c.weather)
  const old = series.slice(0, 12)
  assert.deepEqual(old.map(c => c.id + 1), [2, 40, 47, 48, 73, 74, 212, 317, 347, 365, 855, 959])
  assert.equal(old.map(c => c.w).join(' '), 'wind sky sunrise sunset dawn dusk fog sun dry rain clear climate')
  assert.equal(old.map(c => c.code).join(' '), 'R R N N SR N SR SR R N N SR')
  assert.deepEqual(series.slice(12), cards.slice(1030, 1042))
  assert.equal(series.slice(12).map(c => c.w).join(' '), 'cloud breeze mist dew snow hail frost storm rainbow lightning hurricane eclipse')
  assert.deepEqual(series.filter(c => c.code === 'SP').map(c => c.w), ['eclipse'])
  for (const card of series) {
    const task = game.vocabularyTask(card)
    assert.equal(task.mode, 'WEATHER')
    assert.equal(task.answer, card.w)
    assert.ok(task.choices.includes(card.w))
    assert.equal(new Set(task.choices).size, 4)
    assert.ok(task.choices.every(w => series.some(c => c.w === w)))
    assert.equal(game.vocabularyTask(card, 'spell').answer, card.w)
  }
})

test('geometry redraws twelve existing cards in place and adds only one SP', () => {
  const series = cards.filter(c => c.geometry)
  assert.equal(series.length, 24)
  const old = series.slice(0, 12)
  assert.deepEqual(old.map(c => c.id + 1), [131, 141, 142, 143, 149, 150, 159, 243, 312, 343, 546, 589])
  assert.equal(old.map(c => c.w).join(' '), 'arc length width section horizontal vertical dimension curve angle height line point')
  assert.equal(old.map(c => c.code).join(' '), 'N N R UR N R N R UR N SSR N')
  assert.deepEqual(series.slice(12), cards.slice(1042, 1054))
  assert.equal(series.slice(12).map(c => c.w).join(' '), 'circle square triangle rectangle oval parallel zigzag cylinder spiral cube pyramid sphere')
  assert.deepEqual(series.filter(c => c.code === 'SP').map(c => c.w), ['sphere'])
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(i => series.filter(c => c.i === i).length), [8, 6, 3, 3, 3, 1])
  for (const card of series) {
    const task = game.vocabularyTask(card)
    assert.equal(task.mode, 'GEOMETRY')
    assert.equal(task.answer, card.w)
    assert.equal(task.cn, '')
    assert.ok(task.choices.includes(card.w))
    assert.equal(new Set(task.choices).size, 4)
    assert.ok(task.choices.every(w => series.some(c => c.w === w)))
    assert.equal(game.vocabularyTask(card, 'match', 1).mode, 'WORD PAIR')
    assert.equal(game.vocabularyTask(card, 'spell').answer, card.w)
  }
})

test('wildlife redraws 18 old cards, adds 18 words, and reserves SP for panda and tiger', () => {
  const group = cards.filter(c => c.animal)
  const previous = group.filter(c => c.id < 1054)
  assert.equal(group.length, 36)
  assert.deepEqual(previous.map(c => c.id + 1), [81, 94, 117, 119, 196, 200, 202, 207, 209, 211, 213, 215, 232, 252, 298, 319, 366, 699])
  assert.equal(previous.map(c => c.w).join(' '), 'whale crab shark coral insect butterfly ant swallow bear fox frog owl seal horse sheep cattle deer animal')
  assert.equal(previous.map(c => c.code).join(' '), 'SR SR R N SR N N UR SR R N UR R N N SSR SSR N')
  assert.deepEqual(group.slice(18), cards.slice(1054, 1072))
  assert.equal(group.slice(18).map(c => c.w).join(' '), 'bird fish rabbit dog duck bee squirrel snake cat monkey turtle swan elephant eagle wolf panda lion tiger')
  assert.deepEqual(group.filter(c => c.i === 5).map(c => c.w), ['panda', 'tiger'])
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(i => group.filter(c => c.i === i).length), [9, 8, 7, 6, 4, 2])
  for (const c of group) {
    const q = game.vocabularyTask(c)
    assert.equal(q.mode, 'ANIMAL')
    assert.equal(q.cn, '')
    assert.equal(q.answer, c.w)
    assert.equal(new Set(q.choices).size, 4)
    assert.ok(q.choices.includes(c.w))
    assert.ok(q.choices.every(w => group.some(k => k.w === w)))
    assert.equal(game.vocabularyTask(c, 'match', 1).mode, 'WORD PAIR')
    assert.equal(game.vocabularyTask(c, 'spell').answer, c.w)
  }
  const montage = cards[698]
  assert.equal(montage.title, '草原相会')
  for (const word of ['elephant', 'bird', 'zebra', 'giraffe']) {
    assert.ok(!game.vocabularyTask(montage).choices.includes(word))
  }
  assert.match(cards[206].example, /swallow/i)
  assert.match(cards[231].label, /海豹/)
  assert.match(game.vocabularyTask(cards[206], 'spell', 1).cn, /吞咽/)
  assert.match(game.vocabularyTask(cards[231], 'spell', 0).cn, /封/)
})

test('landform reliefs preserve the seven original slots and have just one SP', () => {
  const group = cards.filter(c => c.landform)
  assert.equal(group.length, 24)
  const previous = group.filter(c => c.id < 1072)
  assert.deepEqual(previous.map(c => [c.id + 1, c.w, c.code]), [
    [113, 'bay', 'N'], [122, 'lake', 'SR'], [217, 'river', 'R'], [288, 'stream', 'UR'],
    [308, 'coast', 'N'], [313, 'island', 'N'], [396, 'desert', 'R']
  ])
  assert.deepEqual(group.slice(7), cards.slice(1072))
  assert.equal(group.slice(7).map(c => c.w).join(' '), 'hill pond slope valley swamp peninsula mountain cave plateau basin ridge cliff peak ocean glacier waterfall volcano')
  assert.deepEqual(group.filter(c => c.i === 5).map(c => c.w), ['volcano'])
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(i => group.filter(c => c.i === i).length), [6, 5, 5, 4, 3, 1])
  for (const c of group) {
    const question = game.vocabularyTask(c)
    assert.equal(question.mode, 'LANDFORM')
    assert.equal(question.answer, c.w)
    assert.equal(new Set(question.choices).size, 4)
    assert.ok(question.choices.includes(c.w))
    assert.ok(question.choices.every(w => group.some(k => k.w === w)))
    assert.equal(game.vocabularyTask(c, 'match', 1).mode, 'WORD PAIR')
    assert.equal(game.vocabularyTask(c, 'spell').answer, c.w)
  }
})

test('landform album and game share 24 height fields, offline plates and unlabelled prompts', () => {
  const group = cards.filter(c => c.landform).sort((a, b) => a.i - b.i || a.id - b.id)
  const art = section('const landformKit=', 'const wildlifeKit=')
  const script = checkAlbum('landforms.html', group)
  assert.ok(script.includes(art))
  assert.ok(script.includes('landformKit.prompt(sample,'))
  const fields = [...art.matchAll(/site\('(\w+)'/g)].map(m => m[1]).sort()
  assert.deepEqual(fields, group.map(c => c.w).sort())
  const baked = JSON.parse(art.split('const prints=')[1].split('\n')[0])
  assert.deepEqual(Object.keys(baked).sort(), fields)
  for (const name of fields) {
    const bytes = Buffer.from(baked[name][0], 'base64')
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
  }
  const prompt = art.slice(art.indexOf('function prompt(ctx,c,t)'), art.indexOf('function enter(c,b,f,q,k)'))
  assert.match(prompt, /render\(specimen\(c\),t\)/)
  assert.doesNotMatch(prompt, /signature|bezel|fillText|serial/)
})

test('animal stamp pages share all 36 drawings and reveal no text or signature in quiz mode', () => {
  const group = cards.filter(c => c.animal).sort((a, b) => a.i - b.i || a.id - b.id)
  const stamp = section('const wildlifeKit=', 'const geometryKit=')
  const script = checkAlbum('animals.html', group)
  assert.ok(script.includes(stamp))
  assert.ok(script.includes('wildlifeKit.prompt(sample,'))
  assert.deepEqual([...stamp.matchAll(/drawer\.(\w+)=/g)].map(m => m[1]).sort(), group.map(c => c.w).sort())
  const prompt = section('function prompt(ctx,c,time)', 'function motion(A,S,rec,time')
  assert.match(prompt, /board\(c,time/)
  assert.doesNotMatch(prompt, /autograph|stockPrint|fillText|serial|signScripts/)
})

test('the geometry quiz shares the renderer and excludes signatures and captions from prompts', () => {
  const series = cards.filter(c => c.geometry).sort((a, b) => a.i - b.i || a.id - b.id)
  const script = checkAlbum('geometry.html', series)
  assert.ok(script.includes(section('const geometryKit=', 'const weatherKit=')))
  assert.ok(script.includes('geometryKit.prompt(sample,'))
  const prompt = section('function prompt(g,c,t)', 'function enter(')
  assert.match(prompt, /action\(g,c.w,c.i/)
  assert.doesNotMatch(prompt, /autograph|chrome\(|fillText|drawImage/)
})

function checkAlbum(file, expected) {
  const album = readFileSync(join(__dirname, '..', file), 'utf8')
  const script = album.split('<script>')[1].split('</script>')[0]
  assert.doesNotThrow(() => new Function(script))
  assert.doesNotMatch(script, /\b(localStorage|sessionStorage|indexedDB|fetch)\b/)
  const entries = JSON.parse(script.split('const cards=')[1].split(',recordings=')[0])
  const voices = JSON.parse(script.split(',recordings=')[1].split(',printFrame=')[0])
  assert.deepEqual(entries, expected)
  assert.deepEqual(Object.keys(voices).sort(), entries.map(c => c.w).sort())
  for (const c of entries) {
    const bytes = Buffer.from(voices[c.w], 'base64')
    assert.ok(bytes.length > 1100 && bytes[0] === 255 && (bytes[1] & 224) === 224, c.w)
  }
  return script
}

test('the offline material album matches the game and keeps the quiz separate from saves', () => {
  const script = checkAlbum('materials.html', cards.filter(c => c.material))
  assert.ok(script.includes(section('const materialKit=', 'const materialPrint=')))
})

test('the offline weather album shares cards and artwork, includes voices and keeps saves separate', () => {
  const series = cards.filter(c => c.weather).sort((a, b) => a.i - b.i || a.id - b.id)
  const script = checkAlbum('weather.html', series)
  assert.ok(script.includes(section('const weatherKit=', 'function getArt(')))
})

test('the number series uses one numeral per card with stable identities and two practice stages', () => {
  const terms = 'zero one two three four five six seven eight nine ten eleven twelve'.split(' ')
  const series = cards.filter(game.digitQuery('数字')).sort((a, b) => a.digit - b.digit)
  assert.deepEqual(series.map(c => c.w), terms)
  assert.deepEqual(series.map(c => c.id + 1), [1011, 481, 518, 554, 537, 724, 1012, 1013, 1014, 1015, 703, 1016, 1017])
  assert.deepEqual(series.map(c => c.code), ['SP', 'N', 'R', 'R', 'SR', 'N', 'SSR', 'UR', 'SR', 'SSR', 'R', 'UR', 'SP'])
  for (const [digit, card] of series.entries()) {
    assert.equal(card.digit, digit)
    assert.deepEqual(cards.filter(game.digitQuery(String(digit))), [card])
    assert.equal(game.scenes[card.w], game.numeralPrint)
    const first = game.vocabularyTask(card)
    assert.equal(first.mode, 'NUMBER')
    assert.equal(first.answer, card.w)
    assert.equal(game.vocabularyTask(card, 'match', 1).mode, 'CLOZE')
    assert.equal(game.vocabularyTask(card, 'spell').answer, card.w)
  }
  for (const serial of ['#1', '0001', 'No. 0012', '1010']) assert.equal(game.digitQuery(serial), null)
})

test('hello reuses the HELLO! reverse and the three signed cards have individual pen paths', () => {
  const hello = cards[1017]
  assert.equal(hello.w, 'hello')
  assert.equal(hello.greeting, true)
  assert.equal(game.scenes.hello, game.helloPrint)
  assert.match(game.helloPrint.toString(), /makeReverse\(\)/)
  assert.equal(game.vocabularyTask(hello).answer, 'hello')
  assert.ok(game.vocabularyTask(hello, 'spell').cn)
  const signatures = new Set()
  for (const w of ['hello', 'zero', 'twelve']) {
    const c = cards.find(card => card.w === w)
    assert.equal(c.code, 'SP')
    const strokes = game.penScripts[w]
    assert.ok(strokes.length >= 4)
    for (const points of strokes) {
      assert.ok(points.every(point => point.length === 3 && point.every(Number.isFinite) && point[2] > 0))
    }
    signatures.add(JSON.stringify(strokes))
  }
  assert.equal(signatures.size, 3)
  assert.match(game.numeralPrint.toString(), /i===5\?foilPen\(card.w\)/)
})

test('every face and caption use the same four-digit serial', () => {
  const serial = new Function(section('const serial=', 'function drawWords(') + '\nreturn serial')()
  assert.equal(new Set(cards.map(serial)).size, 1089)
  assert.equal(serial(cards[0]), 'No. 0001')
  assert.equal(serial(cards[999]), 'No. 1000')
  assert.equal(serial(cards[1009]), 'No. 1010')
  assert.equal(serial(cards[1016]), 'No. 1017')
  assert.equal(serial(cards[1017]), 'No. 1018')
  assert.equal(serial(cards[1018]), 'No. 1019')
  assert.equal(serial(cards[1029]), 'No. 1030')
  assert.equal(serial(cards[1041]), 'No. 1042')
  assert.equal(serial(cards[1053]), 'No. 1054')
  assert.equal(serial(cards[1071]), 'No. 1072')
  assert.equal(serial(cards[1088]), 'No. 1089')
  assert.ok(section('function typeset(', 'const glyphs=').includes('write(serial(card),'))
})

test('all six pack types draw ten unique words and respect the rarity guarantee', () => {
  const order = cards.map(c => c.w)
  assert.equal(game.packSize, 10)
  assert.equal(game.foilEditions.length, 13)
  assert.deepEqual(game.foilEditions.slice(0, 6).map(q => q.tier), [0, 2, 3, 4, 5, 1])
  for (const [index, { tier }] of game.foilEditions.slice(0, 6).entries()) {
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

const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')

const page = readFileSync(join(__dirname, '..', 'index.html'), 'utf8')
const start = page.indexOf('function pocketSky(')
const end = page.indexOf('function installMusic(', start)
assert.ok(start > 0 && end > start)
const { pocketSky, pocketClock } = new Function(
  page.slice(start, end) + '\nreturn { pocketSky, pocketClock }'
)()
const song = pocketSky()

test('Pocket Sky has a full 48-bar score with playable notes in every bar', () => {
  const { duration, beat, events } = song
  assert.equal(duration, 48 * 4 * beat)
  assert.equal(duration, 120)
  const voices = new Set(['keys', 'bass', 'lead', 'chime', 'pick', 'pluck', 'hat', 'rim', 'kick'])
  const bars = Array.from({ length: 48 }, () => new Set())
  const seen = new Set()
  let last = 0
  for (const event of events) {
    const { at, instrument, level, pan, gate, note } = event
    assert.ok(at >= last && at < duration)
    assert.ok(gate > .015 && gate < 2)
    assert.ok(Number.isInteger(note) && note > 0 && note <= 127)
    assert.ok(Math.abs(pan) <= 1 && level > 0 && level <= 1.2)
    bars[Math.floor(at / (4 * beat))].add(instrument)
    seen.add(instrument)
    last = at
  }
  assert.deepEqual(seen, voices)
  assert.ok(bars.every(bar => bar.has('keys') && bar.has('bass')))
})

test('uneven render intervals keep the music on time across loop boundaries', () => {
  const notes = []
  const clock = pocketClock(song, (event, time) => notes.push({ event, time }))
  const cadence = [.183, .6, .252, .109, .811, .02]
  for (let now = 0, i = 0; now < 362; now += cadence[i++ % cadence.length]) clock.fill(now)
  const n = song.events.length
  assert.ok(notes.length > 3 * n)
  for (const [i, note] of notes.entries()) {
    const expected = song.events[i % n]
    assert.equal(note.event, expected)
    const t = notes[0].time + expected.at + song.duration * Math.floor(i / n)
    assert.ok(Math.abs(note.time - t) < 1e-7)
  }
})

test('pausing with the next loop queued retains the current beat and skips stale notes', () => {
  const notes = []
  const clock = pocketClock(song, (event, time) => notes.push({ event, time }))
  clock.fill(0)
  clock.fill(119.43)
  const origin = notes[0].time
  assert.ok(notes.at(-1).time > 120)
  clock.pause(119.43)
  notes.length = 0
  clock.fill(500)
  assert.ok(notes[0].event.at > 119)
  const downbeat = notes.find(n => n.event === song.events[0])
  const remaining = song.duration - (119.43 - origin)
  assert.ok(Math.abs(downbeat.time - (500 + origin + remaining)) < 1e-7)
  notes.length = 0
  clock.fill(1000)
  assert.ok(notes.length > 0 && notes.every(n => n.time >= 1000 && n.time < 1001.25))
  const scheduled = notes.length
  clock.fill(1000)
  assert.equal(notes.length, scheduled)
})

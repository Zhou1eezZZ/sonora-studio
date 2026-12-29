import test from 'node:test'
import assert from 'node:assert/strict'
import { writeMIDI, readMIDI } from '../src/audio/midi.js'
import { Bundle, crc32, planStems } from '../src/audio/stems.js'
import { score } from '../src/audio/graph.js'
import { demo } from '../src/demos.js'
import { newProject, newTrack, newClip, addNote } from '../src/model.js'

const events = (p) => p.tracks.map((t) => score(p, [t]).map(({ tid, ...data }) => data))
test('Standard MIDI export preserves all demo notes, names, clip boundaries, velocity and swing on reimport', () => {
  for (let i = 0; i < 4; i++) {
    const p = demo(i)
    const bytes = writeMIDI(p)
    const { project: q, warnings } = readMIDI(bytes)
    assert.deepEqual(warnings, [])
    for (const key of ['bars', 'title', 'bpm', 'swing']) assert.equal(p[key], q[key])
    assert.deepEqual(events(q), events(p))
    const shape = (p) => p.tracks.map((t) => [t.voice, t.name, t.clips.map((c) => [c.start, c.bars, c.name])])
    assert.deepEqual(shape(q), shape(p))
    p.swing = 60
    assert.deepEqual(events(readMIDI(writeMIDI(p)).project), events(p))
  }
})
test('MIDI loop exports crop and rebase held notes and preserve drum channel', () => {
  const p = newProject('L', 12, 97)
  const t = newTrack('keys')
  const clip = newClip(1, 9, 'C')
  t.clips.push(clip)
  addNote(clip, 11, 74, 55, 103)
  const drums = newTrack('dust')
  drums.clips.push(newClip(0, 8, 'D'))
  addNote(drums.clips[0], 33, 38, 1, 86)
  p.tracks.push(t, drums)
  p.loop = { on: true, from: 2, to: 4 }
  const q = readMIDI(writeMIDI(p, { selection: 'loop' })).project
  assert.equal(q.bars, 2)
  assert.deepEqual(q.tracks[0].clips[0].notes, [{ s: 0, p: 74, d: 32, v: 103 }])
  assert.deepEqual(q.tracks[1].clips[0].notes, [{ s: 1, p: 38, d: 1, v: 86 }])
  assert.equal(q.tracks[1].voice, 'dust')
})
function midi0(events) {
  const data = [...events, 0, 255, 47, 0]
  return Uint8Array.from([
    77,
    84,
    104,
    100,
    0,
    0,
    0,
    6,
    0,
    0,
    0,
    1,
    0,
    96,
    77,
    84,
    114,
    107,
    0,
    0,
    0,
    data.length,
    ...data
  ])
}
test('Format 0 handles running status, velocity-zero releases, separate channels and arbitrary PPQ', () => {
  const data = midi0([
    0, 192, 33, 0, 144, 41, 111, 0, 48, 98, 96, 41, 0, 0, 48, 0, 0, 153, 35, 118, 24, 137, 35, 0
  ])
  const q = readMIDI(data, 'signal.mid').project
  assert.equal(q.title, 'signal')
  assert.equal(q.tracks.length, 2)
  assert.equal(q.tracks[0].voice, 'round')
  assert.equal(q.tracks[1].voice, 'kit')
  assert.deepEqual(q.tracks[1].clips[0].notes, [{ s: 4, p: 36, d: 1, v: 118 }])
  assert.equal(q.tracks[0].clips[0].notes[0].d, 4)
})
test('Truncated, empty, oversized and inconsistent MIDI input is rejected', () => {
  const bytes = writeMIDI(demo())
  for (const n of [0, 4, 14, 60, 500, bytes.length - 2])
    assert.throws(() => readMIDI(bytes.slice(0, n)), /MIDI/)
  for (const data of [
    midi0([]),
    midi0([0, 52, 99]),
    midi0([0, 255, 88, 4, 3, 2, 24, 8]),
    midi0([0, 144, 128, 60]),
    midi0([255, 255, 255, 255, 127, 4]),
    new Uint8Array(2 * 1024 * 1024 + 1)
  ])
    assert.throws(() => readMIDI(data), /MIDI/)
})
test('ZIP stores UTF-8 names, strips path separators and uses standard checksums', async () => {
  const pack = new Bundle()
  const bytes = new TextEncoder().encode('123456789')
  assert.equal(crc32(bytes), 0xcbf43926)
  pack.add('01 - 鼓/组.wav', bytes)
  pack.add('02 - 低音.wav', bytes)
  const data = Buffer.from(await pack.finish().arrayBuffer())
  assert.equal(data.readUInt32LE(0), 0x04034b50)
  assert.equal(data.readUInt16LE(6), 0x800)
  assert.equal(data.readUInt32LE(14), 0xcbf43926)
  assert.equal(data.subarray(30, 30 + data.readUInt16LE(26)).toString(), '01 - 鼓-组.wav')
  assert.equal(data.readUInt32LE(data.length - 22), 0x06054b50)
  assert.equal(data.readUInt16LE(data.length - 12), 2)
  assert.equal(data.readUInt32LE(data.readUInt32LE(data.length - 6)), 0x02014b50)
})
test('Stem budget excludes zero faders and rests, and ignores live solo and mute', () => {
  const p = demo()
  p.tracks[0].muted = true
  p.tracks[2].solo = true
  p.tracks[1].vol = 0
  assert.equal(planStems(p, {}).tracks.length, 5)
  p.bars = 64
  p.bpm = 50
  assert.throws(() => planStems(p, {}), /144 MB/)
  assert.ok(planStems(p, { selection: 'loop' }).estimate < 144 * 1024 * 1024)
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEMOS, demo, blank } from '../src/demos.js'
import {
  allowed,
  atBar,
  addNote,
  cloneClip,
  cloneProject,
  firstFit,
  noteAt,
  parseProject,
  readProject,
  resizeClip,
  splitClip,
  newClip,
  newTrack
} from '../src/model.js'
import { exportPlan, wav } from '../src/audio/render.js'
import { wrap } from '../src/audio/transport.js'
import { score, swung } from '../src/audio/graph.js'
import { encodePCM, decodePCM, toneSample } from '../src/audio/voices.js'
test('all arrangements survive round trips; edits cannot leak across projects', () => {
  for (let index = 0; index < DEMOS.length; index++) {
    const p = demo(index)
    const c = cloneProject(p)
    assert.deepEqual(c, p)
    assert.deepEqual(readProject(JSON.stringify(p)), p)
    assert.ok(exportPlan(p).notes.length > 300)
    assert.ok(p.tracks.every((track) => track.clips.every((c) => c.notes.length > 0)))
    c.tracks[0].clips[0].notes[0].v = 1
    assert.notEqual(p.tracks[0].clips[0].notes[0].v, 1)
  }
})
test('hostile and corrupted inputs never replace live data', () => {
  for (const corrupt of [
    (p) => (p.version = 2),
    (p) => (p.tracks[0].voice = '__proto__'),
    (p) => (p.tracks[0].voice = 'constructor'),
    (p) => (p.tracks[0].vol = Infinity),
    (p) => (p.title = '\x00'),
    (p) => (p.bars = 5000),
    (p) => (p.bpm = 0),
    (p) => (p.loop.from = p.loop.to),
    (p) => (p.tracks[1].id = p.tracks[0].id),
    (p) => p.tracks[2].clips.push(cloneClip(p.tracks[2].clips[0], 0)),
    (p) => (p.tracks[1].clips[0].notes[0].d = 1000),
    (p) => (p.tracks[1].clips[0].notes[0].p = -1),
    (p) => (p.tracks[1].clips[0].notes[0].s = 0.5),
    (p) => (p.tracks[0].clips[0].notes[0].p = 49),
    (p) => (p.tracks[0].voice = 'sample'),
    (p) => p.tracks[0].clips[0].notes.push({ ...p.tracks[0].clips[0].notes[0] })
  ]) {
    const p = demo(0)
    corrupt(p)
    assert.throws(() => parseProject(p))
  }
  assert.throws(() => readProject('!'))
  assert.throws(() => exportPlan(blank()))
})
test('notes trim at attacks and at clip edges, with conservative split and resize', () => {
  const t = newTrack('keys')
  const c = newClip(0, 2)
  t.clips.push(c)
  addNote(c, 0, 64, 7)
  addNote(c, 3, 64, 9, 120)
  addNote(c, 3, 69, 6)
  assert.equal(noteAt(c, 2, 64).d, 3)
  assert.equal(noteAt(c, 3, 64).d, 9)
  addNote(c, 12, 66, 25)
  assert.equal(noteAt(c, 12, 66).d, 20)
  const right = splitClip(t, c, 1)
  assert.equal(noteAt(c, 13, 66).d, 4)
  assert.equal(noteAt(right, 0, 66).d, 16)
  resizeClip(right, 3)
  assert.equal(right.notes.length, 3)
  assert.equal(atBar(t, 3), right)
  assert.equal(firstFit(t, 3, 1, 4), -1)
  assert.equal(allowed(t, 1, 1, 4), false)
  assert.equal(allowed(t, 1, 1, 4, right.id), true)
})
test('swing displaces the off beat but never the down beat or loop length', () => {
  assert.equal(swung(5, 60), 5.6)
  assert.equal(swung(6, 60), 6)
  const p = demo()
  const items = score(p)
  assert.ok(items.every((e, i) => e.duration > 0 && (!i || items[i - 1].step <= e.step)))
  const loop = { on: true, from: 2, to: 5 }
  assert.equal(wrap(10, 8, loop), 10)
  assert.equal(wrap(80, 8, loop), 32)
  assert.equal(wrap(80.75 + 48 * 122, 8, loop), 32.75)
  assert.equal(wrap(144.3, 8, { ...loop, on: false }), 128)
})
test('WAV data, interleaved channels, and sample packing are deterministic', () => {
  const data = [new Float32Array([-0.25, 0, 0.2, 1]), new Float32Array([0.3, -0.5, -1, 0])]
  const bytes = wav({ sampleRate: 44100, length: 4, numberOfChannels: 2, getChannelData: (i) => data[i] })
  const dv = new DataView(bytes.buffer)
  assert.equal(String.fromCharCode(...bytes.slice(0, 4)), 'RIFF')
  assert.equal(dv.getUint32(24, true), 44100)
  assert.equal(dv.getUint32(40, true), 16)
  assert.equal(dv.getInt16(44, true), -8192)
  assert.equal(dv.getInt16(54, true), -32767)
  const samples = toneSample('dust', 38)
  assert.deepEqual(samples, toneSample('dust', 38))
  const values = decodePCM(encodePCM(samples))
  assert.ok(values.every((n, i) => Math.abs(n - Math.min(1, Math.max(-1, samples[i]))) < 0.0001))
})
test('export ignores muted instruments and respects solos, ranges and tails', () => {
  const p = demo()
  p.loop.from = 2
  p.loop.to = 5
  p.tracks[1].solo = true
  const plan = exportPlan(p, { selection: 'loop', tail: false })
  assert.equal(plan.length, Math.ceil((44100 * 3 * 16 * 15) / p.bpm))
  assert.ok(plan.notes.every((n) => n.tid === p.tracks[1].id))
  p.tracks[1].muted = true
  assert.throws(() => exportPlan(p))
  assert.ok(exportPlan(p, { isolated: p.tracks[0].id }).notes.length)
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { SAMPLE_RATE, newProject, newTrack, newClip, addNote } from '../src/model.js'
import { spectrum, BINS, ROWS, scenes } from '../src/stage/signal.js'
import { score } from '../src/stage/cues.js'

test('the signal meter is driven by audio bands, holds history and resets to silence', () => {
  const meter = spectrum()
  const spec = new Uint8Array(1024)
  const audio = { spectrum: spec, peak: 0, analyser: { context: { sampleRate: 48000 } } }
  assert.equal(meter.sample(audio, 1 / 60, 0, 1), 0)
  assert.ok(meter.levels.every((v) => v === 0))
  spec.fill(220, 1, 9)
  const onset = meter.sample(audio, 0.06, 0.06, 1.05)
  assert.ok(onset > 0)
  assert.ok(meter.levels[0] > meter.levels[2])
  assert.equal(meter.data.length, BINS * ROWS)
  assert.ok(meter.data[0] > 0)
  const first = meter.data[0]
  const next = meter.sample(audio, 0.05, 0.11, 1.05)
  assert.equal(meter.data[BINS], first)
  assert.ok(next < onset)
  meter.reset()
  assert.ok(meter.data.every((v) => v === 0))
  spec.fill(0)
  spec.fill(240, 190, 800)
  meter.sample(audio, 0.08, 0.2, 1)
  assert.ok(meter.levels[2] > meter.levels[0])
  meter.sample({ spectrum: spec, analyser: { context: { sampleRate: SAMPLE_RATE } } }, 0.08, 0.3, 0)
  assert.ok(meter.levels.every(Number.isFinite))
})

test('visual cues respect bar, mute and solo boundaries without modifying the music', () => {
  const song = newProject('Phrase structure', 16, 104)
  const bed = newTrack('pad')
  const drums = newTrack('kit')
  for (let i = 0; i < 16; i++) {
    const chord = newClip(i)
    addNote(chord, 0, 57, 16, 88)
    bed.clips.push(chord)
    if (i < 2 || i > 9) continue
    const clip = newClip(i)
    for (let s = 0; s < 16; s += 2) addNote(clip, s, 36, 1, 96)
    drums.clips.push(clip)
  }
  song.tracks.push(bed, drums)
  const input = JSON.stringify(song)
  const colors = scenes.map((s) => s.color)
  const cues = score(song, 4, colors)
  assert.equal(cues.length, song.bars)
  assert.ok(cues.every((cue) => !cue || cue.color === colors[cue.scene]))
  assert.ok(cues[0])
  assert.equal(JSON.stringify(song), input)
  drums.muted = true
  const quiet = score(song, 4, colors)
  assert.notDeepEqual(cues, quiet)
  drums.muted = false
  bed.solo = true
  assert.deepEqual(score(song, 4, colors), quiet)
  assert.equal(score(newProject('One bar', 1, 120), 4, colors).length, 1)
})

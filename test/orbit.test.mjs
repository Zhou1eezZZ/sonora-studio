import assert from 'node:assert/strict'
import test from 'node:test'
import { mapOrbit } from '../src/orbit/sky.js'
import {
  compose,
  restore,
  vary,
  preset,
  distribute,
  rotate,
  pulses,
  head,
  lightAt,
  lanes,
  audible
} from '../src/orbit/score.js'
import { readMIDI, writeMIDI } from '../src/audio/midi.js'
import { parseProject, countNotes } from '../src/model.js'

test('balanced rhythms have the requested number of points and rotate without drift', () => {
  for (let n = 0; n <= 16; n++) {
    const bits = distribute(n)
    assert.equal(pulses(bits), n)
    assert.deepEqual(rotate(rotate(bits, 5), -5), bits)
    assert.deepEqual(rotate(bits, 7), distribute(n, 7))
    const hits = bits.flatMap((bit, i) => (bit ? [i] : []))
    if (n > 0) {
      const gaps = hits.map((at, i) => (hits[i + 1] ?? hits[0] + 16) - at)
      assert.ok(Math.max(...gaps) - Math.min(...gaps) <= 1)
    }
  }
})
test('every projected pad maps back to its voice and step on narrow and wide skies', () => {
  for (const [w, h] of [
    [274, 263],
    [344, 282],
    [504, 401],
    [510, 351]
  ]) {
    const map = mapOrbit(w, h)
    for (let i = 0; i < lanes.length; i++)
      for (let j = 0; j < 16; j++) {
        const { x, y } = map.point(i, j)
        assert.ok(x >= 0 && x < w && y >= 0 && y < h)
        assert.deepEqual(map.closest(x, y), { i, j })
        assert.deepEqual(map.closest(x + 3, y - 3, i), { i, j })
      }
    assert.equal(map.closest(w / 2, h / 2), undefined)
  }
})
test('all twelve roots, four modes, four variations and reverse clocks stay in sync', () => {
  for (let system = 0; system < 4; system++)
    for (let root = 0; root < 12; root++) {
      let state = preset(system)
      for (let v = 0; v < 4; v++) {
        state = vary(state)
        state.root = root
        state.bars = v % 2 ? 8 : 16
        state.rows.forEach((row, i) => {
          row.reverse = (i + v) % 2 === 1
          row.cycle = [1, 2, 4][(v + i) % 3]
        })
        const before = JSON.stringify(state)
        const { song, names } = compose(state)
        assert.equal(JSON.stringify(state), before)
        parseProject(song)
        assert.equal(names.length, state.bars)
        assert.equal(song.tracks.length, 5)
        for (const [i, track] of song.tracks.entries())
          for (const clip of track.clips) {
            const row = state.rows[i],
              steps = new Set(clip.notes.map((n) => n.s))
            for (let j = 0; j < 64; j++) {
              const k = lightAt(row, j)
              if (j % row.cycle === 0) assert.equal(head(row, j), k)
              assert.equal(steps.has(j), j % row.cycle === 0 && !!row.bits[k])
            }
          }
      }
    }
})
test('presets round trip into editable tracks, project JSON and standard MIDI', () => {
  for (let i = 0; i < 4; i++) {
    const state = preset(i)
    const { song } = compose(state)
    const alternate = compose(restore(JSON.stringify(state)), song)
    assert.equal(countNotes(alternate.song), countNotes(song))
    assert.notEqual(alternate.song.id, song.id)
    const decoded = readMIDI(writeMIDI(song)).project
    assert.equal(countNotes(decoded), countNotes(song))
    assert.equal(decoded.bpm, song.bpm)
    const events = (track) =>
      track.clips.flatMap((c) => c.notes.map(({ p, s, d, v }) => [p, c.start * 16 + s, d, v])).sort()
    for (const [j, t] of song.tracks.entries()) {
      assert.equal(alternate.song.tracks[j].id, t.id)
      assert.deepEqual(events(t), events(decoded.tracks[j]))
      assert.deepEqual(events(t), events(alternate.song.tracks[j]))
    }
  }
})
test('malformed local controls cannot create invalid timings, unbounded loops or NaN pitches', () => {
  const state = preset()
  assert.throws(() => restore({ ...state, seed: -1 }))
  assert.throws(() => restore({ ...state, root: 12 }))
  assert.throws(() => restore({ ...state, system: '0' }))
  assert.throws(() => restore({ ...state, bpm: null }))
  state.rows[1].solo = true
  assert.ok(!audible(state, 2))
  assert.ok(audible(state, 1))
  state.rows[1].cycle = 0
  assert.throws(() => restore(state))
  const bad = preset()
  bad.rows[0].bits[2] = 3
  assert.throws(() => restore(bad))
})

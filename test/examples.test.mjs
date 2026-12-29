import { readFile } from 'node:fs/promises'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readProject, countNotes } from '../src/model.js'
import { readMIDI, writeMIDI } from '../src/audio/midi.js'
import { planStems } from '../src/audio/stems.js'
test('The advanced example opens, round-trips as MIDI and fits a nine-stem export', async () => {
  const file = new URL('../examples/Gravity-Garden.sonora.json', import.meta.url)
  const p = readProject(await readFile(file, 'utf8'))
  assert.equal(p.title, '引力花园')
  assert.equal(p.bars, 24)
  assert.equal(p.bpm, 108)
  assert.equal(p.tracks.length, 9)
  assert.equal(p.tracks.flatMap((t) => t.clips).length, 54)
  assert.equal(countNotes(p), 1022)
  assert.equal(countNotes(readMIDI(writeMIDI(p)).project), 1022)
  assert.equal(planStems(p, {}).tracks.length, 9)
})

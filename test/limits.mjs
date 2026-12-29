import assert from 'node:assert/strict'
import {
  newProject,
  newTrack,
  newClip,
  DRUMS,
  VOICES,
  parseProject,
  countNotes,
  SAMPLE_RATE,
  SAMPLE_LIMIT
} from '../src/model.js'
import { writeMIDI, readMIDI } from '../src/audio/midi.js'
import { encodePCM } from '../src/audio/voices.js'

// Produce the boundary case at run time. A long overlapping sample, the
// maximum swing, a fast one-bar loop and 6,000 edits share the same test.
function denseScore() {
  const p = newProject('边界工程', 64, 178)
  p.swing = 60
  p.loop = { on: true, from: 0, to: 1 }
  for (const [i, voice] of Object.keys(VOICES).entries()) {
    const t = newTrack(voice, i % 10)
    if (voice === 'sample') {
      const data = Float32Array.from(
        { length: SAMPLE_RATE * SAMPLE_LIMIT },
        (_, n) => 0.18 * Math.sin((n * 440 * 2 * Math.PI) / SAMPLE_RATE)
      )
      t.sample = { name: '长采样.wav', pcm: encodePCM(data), from: 0, to: data.length, reverse: false }
    }
    for (let bar = 0; bar < 64; bar += 16) {
      const c = newClip(bar, 16, t.name + ' ' + (bar + 1))
      for (let n = 0; n < 125; n++) {
        const pitch = i < 2 ? DRUMS[n % 6][0] : VOICES[voice][3] + (t.sample ? 0 : n % 5)
        c.notes.push({ s: n * 2, p: pitch, d: 1, v: 56 })
      }
      t.clips.push(c)
    }
    p.tracks.push(t)
  }
  return p
}
export async function limits({ p, q, click, act, commit, saved, json, done }) {
  const project = denseScore()
  assert.equal(countNotes(parseProject(project)), 6000)
  assert.equal(countNotes(readMIDI(writeMIDI(project)).project), 6000)
  await click('#project')
  await act('import', '#dialog')
  await q('#inProject input[type=file]').setInputFiles({
    name: 'dense.json',
    buffer: Buffer.from(JSON.stringify(project)),
    mimeType: 'application/json'
  })
  await commit()
  await q('#title:has-text("边界工程")').waitFor()
  assert.equal(await q('.channel').count(), 12)
  await saved()
  await act('play')
  await p.waitForFunction(
    () => parseFloat(document.querySelector('[data-meter=master] i').style.getPropertyValue('--peak')) > 0.1
  )
  await p.waitForTimeout(1650)
  assert.ok((await q('#position').textContent()).startsWith('01'))
  await act('stop')
  const cell = '.step[data-s="1"][data-p="36"]'
  await click(cell)
  assert.equal(await q(cell).getAttribute('aria-pressed'), 'false')
  await saved()
  await p.reload()
  await q('#title:has-text("边界工程")').waitFor()
  const restored = parseProject(await json())
  assert.equal(countNotes(restored), 6000)
  assert.deepEqual(restored.tracks, project.tracks)
  await done()
}

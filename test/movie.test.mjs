import test from 'node:test'
import assert from 'node:assert/strict'
import { inspectAudio } from '../src/stage/analysis.js'
import { visualPlan, renderMovie } from '../src/stage/movie.js'
import { movieFile } from '../src/stage/mp4.js'
import { demo } from '../src/demos.js'

test('the offline FFT resolves the input, handles silence and reads both channels', () => {
  const data = new Float32Array(44100)
  const right = Float32Array.from(data, (_, i) => 0.15 * Math.sin((2 * Math.PI * 47 * i) / 2048))
  const sample = inspectAudio({ sampleRate: 44100, getChannelData: (index) => (index ? right : data) })
  const empty = sample(-1)
  assert.equal(empty.peak, 0)
  assert.ok(empty.spectrum.every((v) => v === 0))
  const heard = sample(0.1)
  assert.ok(heard.peak > 0.14 && heard.peak < 0.16)
  assert.equal(heard.spectrum.indexOf(Math.max(...heard.spectrum)), 47)
  assert.equal(heard.analyser.context.sampleRate, 44100)
  assert.equal(sample(2).peak, 0)
})
test('loop exports inherit the last shot and start automatic cuts at the loop in point', () => {
  const project = { bars: 16, loop: { from: 5, to: 11 } }
  const settings = { scene: 2, auto: true, interval: 2, colors: [0, 1, 2, 3, 4] }
  const cues = Array(16).fill(null)
  cues[3] = { scene: 4, color: 2 }
  cues[7] = { scene: 3, color: 5 }
  cues[11] = { scene: 1, color: 5 }
  const cut = visualPlan(project, 'loop', settings, cues)
  assert.deepEqual(
    cut.map((c) => c.scene),
    [4, 4, 3, 3, 3, 3]
  )
  assert.deepEqual(
    cut.map((c) => c.color),
    [2, 2, 5, 5, 5, 5]
  )
  assert.deepEqual(
    visualPlan(project, 'loop', settings, []).map((c) => c.scene),
    [2, 2, 3, 3, 4, 4]
  )
  assert.equal(visualPlan(project, 'song', settings, cues).length, 16)
  assert.equal(settings.scene, 2)
})
test('export limits, silent scores and abort signals fail before browser allocation', async () => {
  const song = demo(0)
  const signal = AbortSignal.abort()
  await assert.rejects(renderMovie(song, {}, { signal }), { name: 'AbortError' })
  assert.equal(song.bars, 16)
  await assert.rejects(renderMovie({ ...song, bars: 64, bpm: 50 }, {}), /最多/)
  await assert.rejects(renderMovie({ ...song, master: 0 }, {}), /音量/)
})
test('front-loaded MP4 sample tables point at the interleaved packet bytes and compensate priming', async () => {
  // Synthetic packet bytes test the box layout only. Browser tests encode
  // and decode playable H.264 and AAC streams using the real project.
  const packet = (time, byte, key = false) => ({ time, key, bytes: Uint8Array.of(byte, byte + 1) })
  const video = {
    id: 1,
    rate: 90000,
    delta: 3000,
    width: 1280,
    height: 720,
    config: Uint8Array.of(1, 66),
    frames: [packet(0, 22, true), packet(33333, 33)]
  }
  const audio = {
    id: 2,
    rate: 44100,
    delta: 1024,
    skip: 1024,
    config: Uint8Array.of(18, 16),
    frames: [packet(0, 44), packet(23220, 55), packet(46440, 66), packet(69660, 77)]
  }
  const movie = movieFile(video, audio, 2 / 30)
  assert.equal(movie.type, 'video/mp4')
  const data = Buffer.from(await movie.arrayBuffer())
  const top = []
  for (let at = 0; at < data.length; ) {
    const size = data.readUInt32BE(at)
    assert.ok(size >= 8 && at + size <= data.length)
    top.push(data.toString('ascii', at + 4, at + 8))
    at += size
  }
  assert.deepEqual(top, ['ftyp', 'moov', 'mdat'])
  let start = 0
  for (const stream of [video, audio]) {
    start = data.indexOf('stco', start) + 8
    assert.equal(data.readUInt32BE(start), stream.frames.length)
    for (const [i, f] of stream.frames.entries()) {
      const offset = data.readUInt32BE(start + 4 + i * 4)
      assert.deepEqual(new Uint8Array(data.subarray(offset, offset + 2)), f.bytes)
    }
  }
  assert.equal(data.readUInt32BE(data.lastIndexOf('elst') + 16), 1024)
  assert.throws(() => movieFile({ ...video, frames: [] }, audio, 0.1), /编码/)
  assert.throws(() => movieFile({ ...video, config: null }, audio, 0.1), /参数/)
})

import { serve } from '../scripts/serve.mjs'
import { browsers, launch } from './browsers.mjs'
import assert from 'node:assert/strict'

const site = await serve('.')
try {
  for (const engine of browsers()) {
    const browser = await launch(engine)
    try {
      const p = await browser.newPage()
      const errors = []
      p.on('pageerror', (e) => errors.push(e.message))
      await p.goto(site.url + 'test/silence.html')
      const report = await p.evaluate(async () => {
        const { demo, blank, DEMOS } = await import('../src/demos.js')
        const { addNote, parseProject } = await import('../src/model.js')
        const { bounce, wav, sampleTrack, loadSample } = await import('../src/audio/render.js')
        const energy = (data, a, b) => Math.sqrt(data.subarray(a, b).reduce((s, v) => s + v * v, 0) / (b - a))
        const proof = []
        for (let i = 0; i < DEMOS.length; i++) {
          const project = demo(i)
          const b = await bounce(project)
          const raw = b.getChannelData(0)
          let peak = 0
          for (const n of raw) peak = Math.max(Math.abs(n), peak)
          const power = energy(raw, 0, raw.length)
          proof.push({
            name: project.title,
            peak,
            power,
            seconds: b.duration,
            rate: b.sampleRate,
            channels: b.numberOfChannels
          })
        }
        const project = blank('Tone', 120, 1)
        const target = project.tracks[2]
        target.pan = -100
        target.space = target.delay = 0
        addNote(target.clips[0], 4, 60, 2, 112)
        const b = await bounce(project, { tail: false })
        const bytes = wav(b)
        const sample = await loadSample(new File([bytes], 'Acoustic.wav', { type: 'audio/wav' }))
        const c = sampleTrack(sample, project, 0)
        project.tracks = [c]
        const back = await bounce(parseProject(project), { tail: false })
        const mono = b.getChannelData(0)
        const right = b.getChannelData(1)
        const part = (data) => [
          energy(data, 0, 21000),
          energy(data, 24000, 30300),
          energy(data, 60000, 84000)
        ]
        c.sample.reverse = true
        const rev = await bounce(project, { tail: false })
        // Two identical notes prove that the contour mutes one attack only.
        const automated = blank('Envelope', 120, 1)
        const lead = automated.tracks[2]
        lead.space = lead.delay = 0
        for (const s of [0, 8]) addNote(lead.clips[0], s, 84, 4, 112)
        const lane = {
          enabled: true,
          points: [
            { s: 0, v: 0 },
            { s: 6, v: 0 },
            { s: 8, v: 100 }
          ]
        }
        const energies = []
        for (const key of ['level', 'filter', 'bypass', 'reference']) {
          lead.automation = key === 'bypass' ? { level: { ...lane, enabled: false } } : { [key]: lane }
          if (key === 'reference') delete lead.automation
          const channel = (await bounce(parseProject(automated), { tail: false })).getChannelData(0)
          energies.push([energy(channel, 1700, 10700), energy(channel, 45800, 54800)])
        }
        return {
          energies,
          proof,
          bytes: bytes.length,
          frames: b.length,
          left: part(mono),
          right: part(right),
          back: part(back.getChannelData(0)),
          rev: part(rev.getChannelData(0))
        }
      })
      console.log(
        engine,
        JSON.stringify(report.proof.map((i) => [i.name, i.peak.toFixed(3), i.power.toFixed(3)]))
      )
      for (const song of report.proof) {
        assert.ok(song.peak > 0.1 && song.peak <= 1 && song.power > 0.015 && song.power < 0.42)
        assert.equal(song.channels, 2)
        assert.equal(song.rate, 44100)
      }
      assert.equal(report.frames, 88200)
      assert.equal(report.bytes, 352844)
      assert.equal(report.left[0], 0)
      assert.ok(report.left[1] > 0.01 && report.left[2] < 0.0001)
      assert.ok(report.right[1] < 0.001)
      assert.ok(report.back[1] > 0.01)
      assert.ok(report.rev[2] > 0.005)
      console.log('curve RMS', report.energies)
      const [[muted, right], [low, high], bypass, reference] = report.energies
      assert.ok(muted < 1e-7 && right > 0.005)
      assert.ok(low < 0.12 * high && high > 0.005)
      assert.ok(bypass.every((n, i) => n > 0.005 && Math.abs(n - reference[i]) < 1e-5))
      assert.deepEqual(errors, [])
    } finally {
      await browser.close()
    }
  }
} finally {
  site.close()
}

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { serve } from '../scripts/serve.mjs'
import { browsers, launch, silentSpeakers } from './browsers.mjs'

const server = await serve()
try {
  for (const engine of browsers()) {
    const browser = await launch(engine)
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 788 },
        reducedMotion: 'no-preference'
      })
      await silentSpeakers(page)
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.setDefaultTimeout(16000)
      await page.goto(process.env.BASE || server.url, { timeout: 45000 })
      await page.locator('#stage').click()
      const by = (selector) => page.locator('#sonora-stage ' + selector)
      const click = async (selector) => by(selector).click()
      await by('#viewport canvas').waitFor()
      await click('#cue-open')
      await click('#cue-generate')
      await click('#cue-close')
      await by('#movie[data-ready]').waitFor({ state: 'attached' })
      if (!(await by('#movie').isVisible())) {
        assert.ok(!process.env.REQUIRE_MP4, 'An MP4 encoder is required')
        assert.deepEqual(errors, [])
        console.log(engine, 'MP4 encoding unavailable, live stage still available')
        continue
      }
      await click('#movie')
      await by('#film-start').waitFor()
      assert.match(await by('#film-hint').textContent(), /分镜/)
      await page.keyboard.press('Escape')
      await by('#stage-movie').waitFor({ state: 'detached' })
      await click('#movie')
      await click('#film-start')
      await by('#film-progress').waitFor()
      await click('#film-reset')
      await by('#film-start').waitFor()
      if (await by('#film-shape [value=portrait]').count()) await click('#film-shape [value=portrait]')
      await click('#film-range [value=loop]')
      await click('#film-tail')
      await click('#film-start')
      await by('#film-save:not([hidden]),#film-note[data-error]').first().waitFor({ timeout: 180000 })
      assert.equal(
        await by('#film-note').getAttribute('data-error'),
        null,
        await by('#film-note').textContent()
      )
      const media = await by('#film-review').evaluate(async (player) => {
        player.muted = true
        const ok = await player.play()
        if (ok) {
          player.currentTime = player.duration * 0.38
          await new Promise((r) => setTimeout(r, 300))
        }
        player.pause()
        return {
          ok,
          time: player.currentTime,
          duration: player.duration,
          width: player.media.videoWidth,
          height: player.media.videoHeight
        }
      })
      assert.ok(media.ok && media.time > 0 && media.width > 0 && media.height > 0)
      assert.ok(Math.abs(media.duration - (16 * 240) / 112) < 0.04)
      const pending = page.waitForEvent('download')
      await click('#film-save')
      const file = await pending
      assert.match(file.suggestedFilename(), /\.mp4$/)
      const bytes = await readFile(await file.path())
      await file.delete()
      assert.ok(bytes.length > 50000)
      assert.equal(bytes.toString('ascii', 4, 8), 'ftyp')
      assert.ok(bytes.indexOf('moov') > 0 && bytes.indexOf('moov') < bytes.indexOf('mdat'))
      assert.ok(bytes.includes('mp4a') && bytes.includes('avc1'))
      await click('#film-reset')
      await click('#film-reset')
      await by('#stage-movie').waitFor({ state: 'detached' })
      await click('#back')
      await page.locator('#sonora-stage').waitFor({ state: 'detached' })
      assert.deepEqual(errors, [])
      console.log(engine, 'MP4 encode, preview, seek, cancel, download and exit OK', media, bytes.length)
    } finally {
      await browser.close()
    }
  }
} finally {
  server.close()
}

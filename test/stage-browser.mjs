import { browsers, launch, silentSpeakers } from './browsers.mjs'
import { serve } from '../scripts/serve.mjs'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const server = await serve()
try {
  for (const name of browsers()) {
    const browser = await launch(name)
    try {
      for (const narrow of [false, true]) {
        const page = await browser.newPage({
          hasTouch: narrow,
          viewport: narrow ? { width: 375, height: 812 } : { width: 1280, height: 820 },
          reducedMotion: 'no-preference'
        })
        await silentSpeakers(page)
        page.setDefaultTimeout(12000)
        const errors = []
        page.on('pageerror', (error) => errors.push(error.message))
        if (narrow)
          await page.addInitScript(() => {
            const get = HTMLCanvasElement.prototype.getContext
            HTMLCanvasElement.prototype.getContext = function (type, ...args) {
              return type === 'webgl2' ? null : get.call(this, type, ...args)
            }
          })
        await page.goto(process.env.BASE || server.url, { timeout: 45000 })
        const stage = page.locator('#sonora-stage')
        const find = (selector) => stage.locator(selector)
        const click = (selector) => (narrow ? find(selector).tap() : find(selector).click())
        await page.locator('#stage').click()
        await find('#viewport canvas').waitFor()
        const kind = await find('#viewport').getAttribute('data-engine')
        if (narrow) assert.equal(kind, 'canvas2d')
        assert.equal(await find('[data-scene]').count(), 5)
        for (let i = 0; i < 5; i++) {
          await click('[data-scene="' + i + '"]')
          assert.equal(await find('[data-scene][aria-pressed=true]').getAttribute('data-scene'), String(i))
        }
        await click('#cue-open')
        await click('#cue-generate')
        const total = await find('[data-assigned]').count()
        assert.ok(total >= 1)
        await click('#cue-clear')
        assert.equal(await find('[data-assigned]').count(), 0)
        await click('#cue-undo')
        assert.equal(await find('[data-assigned]').count(), total)
        await click('#cue-close')
        await click('#configure')
        await click('[data-color="2"]')
        await find('#zoom input').press('ArrowRight')
        assert.equal(await find('#zoom input').inputValue(), '101')
        await click('#done')
        await click('#toggle')
        await page.waitForFunction(
          () =>
            document.getElementById('sonora-stage').firstElementChild.shadowRoot.getElementById('current')
              .textContent !== '0:00'
        )
        await click('#stop')
        if (!narrow) {
          const pending = page.waitForEvent('download')
          await click('#capture')
          const data = await pending
          assert.match(data.suggestedFilename(), /\.png$/)
          const bytes = await readFile(await data.path())
          assert.ok(bytes.length > 20000)
          assert.equal(bytes.toString('ascii', 1, 4), 'PNG')
          await data.delete()
        }
        await click('#hide')
        await find('#controls').waitFor({ state: 'hidden' })
        if (narrow) await find('#viewport').tap()
        else await page.keyboard.press('h')
        await find('#controls').waitFor()
        await click('#back')
        await stage.waitFor({ state: 'detached' })
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.locator('#stage').click()
        await find('#viewport canvas').waitFor()
        assert.ok(await find('#auto input').isDisabled())
        await click('#cue-open')
        assert.equal(await find('[data-assigned]').count(), total)
        await click('#cue-close')
        await page.keyboard.press('Escape')
        await stage.waitFor({ state: 'detached' })
        assert.deepEqual(errors, [])
        console.log(name, kind, narrow ? 'compact' : 'desktop', 'OK')
        await page.close()
      }
    } finally {
      await browser.close()
    }
  }
} finally {
  server.close()
}

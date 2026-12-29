import { serve } from '../scripts/serve.mjs'
import { browsers, launch, silentSpeakers } from './browsers.mjs'
import assert from 'node:assert/strict'

const srv = await serve()
const base = process.env.BASE || srv.url
try {
  for (const name of browsers()) {
    const browser = await launch(name)
    try {
      const ctx = await browser.newContext({ serviceWorkers: 'allow', reducedMotion: 'reduce' })
      const p = await ctx.newPage()
      await silentSpeakers(p)
      p.setDefaultTimeout(12000)
      const errors = []
      p.on('pageerror', (e) => errors.push(e.message))
      const q = (sel) => p.locator(sel),
        click = (sel) => q(sel).click()
      await p.goto(base, { timeout: 40000 })
      await q('body[data-ready]').waitFor()
      await click('#app [data-act=faster]')
      await q('#saved[data-state=saved]').waitFor({ state: 'attached' })
      const state = await p.evaluate(async () => {
        if (!('serviceWorker' in navigator) || !('caches' in window)) return 'unsupported'
        return (await navigator.serviceWorker.getRegistration(location.href)) ? 'registered' : 'fresh'
      })
      if (state === 'unsupported') {
        assert.notEqual(name, 'chromium')
        console.log(name, 'worker unavailable in this context')
        continue
      }
      assert.equal(state, 'fresh')
      await click('#project')
      await click('#offlineSetup')
      await q('#offlineState[data-installed=no]').waitFor()
      await click('#commit')
      await p.waitForFunction(
        () => /已就绪|未能准备|无法使用/.test(document.querySelector('#offlineState')?.textContent),
        null,
        { timeout: 55000 }
      )
      assert.match(await q('#offlineState').textContent(), /已就绪/)
      await p.waitForFunction(() => !!navigator.serviceWorker.controller)
      const urls = await p.evaluate(async () => {
        const list = await caches.keys()
        const entries = await Promise.all(
          list.map(async (k) => (await (await caches.open(k)).keys()).map((req) => req.url))
        )
        return entries.flat()
      })
      assert.ok(urls.every((url) => url.startsWith(new URL('./', base).href)))
      for (const name of ['stage', 'orbit', 'film', 'stems', 'midi', 'monitor'])
        assert.ok(
          urls.some((url) => url.includes('/' + name + '-')),
          name
        )
      assert.ok(!urls.some((url) => /\.wav|\.mp4|\.mid|\.json/.test(url)))
      await ctx.setOffline(true)
      await p.reload({ waitUntil: 'domcontentloaded' })
      await q('body[data-ready]').waitFor()
      assert.equal(await q('#bpm').textContent(), '113')
      await click('#play')
      await p.waitForFunction(() => document.body.hasAttribute('data-playing'))
      await click('#stop')
      await click('#orbit')
      await q('#o-map').waitFor()
      await p.keyboard.press('Escape')
      await q('#o-map').waitFor({ state: 'hidden' })
      await click('#stage')
      await q('#sonora-stage #viewport canvas').waitFor()
      await click('#sonora-stage #back')
      await q('#sonora-stage').waitFor({ state: 'detached' })
      await click('#export')
      await click('#format [value=midi]')
      const pending = p.waitForEvent('download')
      await click('#commit')
      const f = await pending
      assert.match(f.suggestedFilename(), /\.mid$/)
      await f.delete()
      await ctx.setOffline(false)
      await click('#project')
      await click('#offlineSetup')
      await q('#offlineState[data-installed=yes]').waitFor()
      await click('#commit')
      await p.waitForFunction(() => document.querySelector('#offlineState')?.textContent.includes('最新版本'))
      await click('#removeOffline')
      await q('#offlineState[data-installed=no]').waitFor()
      await p.reload()
      await q('body[data-ready]').waitFor()
      assert.equal(await q('#bpm').textContent(), '113')
      assert.equal(
        await p.evaluate(() =>
          caches.keys().then((list) => list.filter((k) => k.startsWith('sonora-shell:')).length)
        ),
        0
      )
      assert.deepEqual(errors, [])
      console.log(
        name,
        urls.length,
        'offline files checked, cold reload, project, audio, orbit, stage, MIDI, update and removal passed'
      )
    } finally {
      await browser.close()
    }
  }
} finally {
  srv.close()
}

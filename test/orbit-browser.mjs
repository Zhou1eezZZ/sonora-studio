import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { serve } from '../scripts/serve.mjs'
import { launch, browsers, silentSpeakers } from './browsers.mjs'
import { mapOrbit } from '../src/orbit/sky.js'
import { parseProject, countNotes } from '../src/model.js'
const server = await serve()
try {
  for (const engine of browsers()) {
    const browser = await launch(engine)
    try {
      for (const narrow of [false, true]) {
        const page = await browser.newPage({
          viewport: narrow ? { width: 390, height: 844 } : { width: 1412, height: 880 },
          hasTouch: narrow,
          isMobile: narrow && engine !== 'firefox',
          reducedMotion: narrow ? 'reduce' : 'no-preference',
          colorScheme: narrow ? 'dark' : 'light'
        })
        await silentSpeakers(page)
        page.setDefaultTimeout(13000)
        const errors = []
        const requests = []
        page.on('pageerror', (e) => {
          errors.push(e.message)
          console.log(engine, e.message)
        })
        page.on('request', (r) => requests.push(r.url()))
        await page.goto(process.env.BASE || server.url, { timeout: 45000 })
        const q = (sel) => page.locator(sel)
        const click = (sel) => (narrow ? q(sel).tap() : q(sel).click())
        const saved = () => q('#saved[data-state=saved]').waitFor({ state: 'attached' })
        const read = async () => {
          await click('#project')
          const waiting = page.waitForEvent('download')
          await click('#dialog [data-act=backup]')
          const file = await waiting
          const project = parseProject(JSON.parse(await readFile(await file.path(), 'utf8')))
          await file.delete()
          await page.keyboard.press('Escape')
          return project
        }
        await saved()
        assert.ok(!requests.some((url) => /\/orbit-.*\.js/.test(url)))
        const source = await read()
        await click('#orbit')
        await q('#o-map').waitFor()
        const text = (sel) => q(sel).textContent()
        const pressed = (sel) => q(sel).getAttribute('aria-pressed')
        assert.equal(await text('#o-key'), 'A 小调')
        assert.equal(await q('#o-grid [data-node]').count(), 16)
        await click('#o-presets [value="2"]')
        assert.equal(await text('#o-key'), 'F 利底亚')
        await click('#o-raise')
        assert.equal(await text('#o-key'), 'F♯ 利底亚')
        await click('#o-undo')
        assert.equal(await text('#o-key'), 'F 利底亚')
        await click('#o-redo')
        assert.equal(await text('#o-key'), 'F♯ 利底亚')
        await click('#o-long')
        assert.equal(await q('#o-chords grow-button').count(), 16)
        await click('#o-chords grow-button[data-bar="5"]')
        await page.waitForFunction(
          () =>
            document.querySelector('#orbit-host').shadowRoot.querySelector('#o-time').textContent ===
            '06 / 16'
        )
        await click('#o-stop')
        await q('#o-map').scrollIntoViewIfNeeded()
        const box = await q('#o-map').boundingBox()
        const pos = mapOrbit(box.width, box.height).point(0, 1)
        const x = pos.x + box.x,
          y = pos.y + box.y
        if (narrow) await page.touchscreen.tap(x, y)
        else await page.mouse.click(x, y)
        assert.equal(await pressed('[data-lane="0"]'), 'true')
        assert.equal(await pressed('[data-node="1"]'), 'true')
        await click('#o-undo')
        assert.equal(await pressed('[data-node="1"]'), 'false')
        await click('[data-node="1"]')
        assert.equal(await pressed('[data-node="1"]'), 'true')
        await click('#o-solo')
        assert.equal(await pressed('#o-solo'), 'true')
        assert.equal(await q('#o-lanes [data-muted]').count(), 4)
        await click('#o-mute')
        assert.equal(await pressed('#o-solo'), 'false')
        assert.equal(await pressed('#o-mute'), 'true')
        await click('#o-mute')
        await click('#o-cycles [value="4"]')
        await click('#o-reverse')
        await click('#o-right')
        const notes = await text('#o-total')
        await click('#o-fresh')
        assert.notEqual(await text('#o-total'), notes)
        await click('#o-undo')
        assert.equal(await text('#o-total'), notes)
        await click('#o-listen')
        await page.waitForFunction(() =>
          document
            .querySelector('#orbit-host')
            .shadowRoot.querySelector('#o-listen')
            .getAttribute('aria-label')
            .startsWith('暂停')
        )
        await click('[data-lane="2"]')
        await click('#o-cycles [value="1"]')
        await click('#o-undo')
        await click('#o-listen')
        await page.keyboard.press('Escape')
        await q('#dialog[open]').waitFor({ state: 'detached' })
        assert.deepEqual(await read(), source)
        await click('#project')
        await click('#dialog [data-act=orbit]')
        await q('#o-map').waitFor()
        assert.equal(await text('#o-total'), notes)
        assert.equal(await text('#o-key'), 'F♯ 利底亚')
        await click('#commit')
        await page.waitForFunction(() =>
          document.getElementById('title').textContent.startsWith('星轨 · 星潮')
        )
        await saved()
        const project = await read()
        assert.notEqual(source.id, project.id)
        assert.equal(countNotes(project), parseInt(notes))
        assert.equal(project.bars, 16)
        assert.equal(project.tracks.length, 5)
        assert.equal(project.bpm, 76)
        await page.reload()
        await saved()
        assert.deepEqual(await read(), project)
        await click('#project')
        await click('#dialog [data-open-id="' + source.id + '"]')
        await page.waitForFunction(() => document.getElementById('title').textContent === '午夜航线')
        assert.deepEqual(await read(), source)
        assert.deepEqual(errors, [])
        console.log(engine, narrow ? 'touch' : 'desktop', 'orbit, save, reload, source preserved OK', notes)
        await page.close()
      }
    } finally {
      await browser.close()
    }
  }
} finally {
  server.close()
}

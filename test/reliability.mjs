import assert from 'node:assert/strict'
import { silentSpeakers } from './browsers.mjs'
import { parseProject } from '../src/model.js'

export async function reliability({ p, q, act, click, opt, commit, dismiss, saved, json, done }) {
  await saved()
  const first = parseProject(await json())
  await click('#monitor')
  await click('#meterToggle')
  await p.waitForFunction(() => Number.isFinite(parseFloat(document.querySelector('#measure0')?.textContent)))
  await click('#freeze')
  const read = () => q('#analysis').evaluate((canvas) => canvas.toDataURL())
  const frame = await read()
  await p.waitForTimeout(240)
  assert.ok(frame.length > 2400)
  assert.equal(await read(), frame)
  await click('#freeze')
  const seen = new Set([frame])
  for (const mode of ['wave', 'phase', 'history']) {
    await opt('scopes', mode)
    await p.waitForTimeout(360)
    seen.add(await read())
  }
  assert.equal(seen.size, 4)
  await click('#meterToggle')
  await dismiss()
  await act('stop')
  // Two pages in one isolated context share IndexedDB and initially have
  // the same revision. A write by the first must not silently win twice.
  const sibling = await p.context().newPage()
  await silentSpeakers(sibling)
  const errors = []
  sibling.on('pageerror', (err) => errors.push(err.message))
  await sibling.goto(p.url())
  await sibling.locator('body[data-ready]').waitFor()
  const siblingButton = sibling.locator('#app [data-act=faster]')
  await act('faster')
  await saved()
  await siblingButton.click()
  await sibling.locator('#saved[data-state=error]').waitFor({ state: 'attached', timeout: 8000 })
  await sibling.locator('#project').click()
  await sibling.locator('#dialog [data-act=copy]').click()
  await sibling.locator('#commit').click()
  await sibling.waitForFunction(() => document.querySelector('#title').textContent.includes('副本'))
  await sibling.locator('#saved[data-state=saved]').waitFor({ state: 'attached' })
  await sibling.close()
  const current = parseProject(await json())
  assert.equal(current.id, first.id)
  assert.equal(current.bpm, first.bpm + 1)
  await click('#project')
  await q('#dialog .project-row').nth(1).waitFor()
  await dismiss()
  // Simulate a blocked database. The score must remain editable and be
  // downloadable, and switching projects must ask about unsaved changes.
  const privateTab = await p.context().newPage()
  await silentSpeakers(privateTab)
  privateTab.on('pageerror', (err) => errors.push(err.message))
  await privateTab.addInitScript(() =>
    Object.defineProperty(window, 'indexedDB', {
      get() {
        throw new DOMException('Storage blocked')
      }
    })
  )
  await privateTab.goto(p.url())
  await privateTab.locator('#saved[data-state=error]').waitFor({ state: 'attached' })
  await privateTab.locator('#app [data-act=faster]').click()
  await privateTab.locator('#project').click()
  const download = privateTab.waitForEvent('download')
  await privateTab.locator('#dialog [data-act=backup]').click()
  const file = await download
  assert.match(file.suggestedFilename(), /\.json$/)
  await file.delete()
  await privateTab.locator('#dialog [data-demo="2"]').click()
  await privateTab.locator('#dialog #commit:has-text("放弃并打开")').waitFor()
  await privateTab.locator('#dialog [data-act=cancel]').click()
  assert.equal(await privateTab.locator('#title').textContent(), first.title)
  await privateTab.close()
  assert.deepEqual(errors, [])
  await done()
}

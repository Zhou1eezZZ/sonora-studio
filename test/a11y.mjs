import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { serve } from '../scripts/serve.mjs'
import { launch, silentSpeakers } from './browsers.mjs'
const axe = await readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const srv = await serve()
const b = await launch('chromium')
const errors = []
const rules = {}
try {
  for (const theme of ['light', 'dark']) {
    const mobile = theme === 'dark'
    const p = await b.newPage({
      viewport: mobile ? { width: 375, height: 812 } : { width: 1366, height: 875 },
      colorScheme: theme,
      reducedMotion: 'reduce',
      hasTouch: mobile
    })
    await silentSpeakers(p)
    p.setDefaultTimeout(7000)
    await p.addInitScript({ content: axe })
    await p.goto(srv.url)
    await p.locator('body[data-ready]').waitFor()
    const results = {}
    const inspect = async (name) => {
      await p.waitForTimeout(155)
      const issues = await p.evaluate(async () => {
        const { violations } = await axe.run(document, { resultTypes: ['violations'] })
        return violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          n: v.nodes.length,
          target: v.nodes.slice(0, 3).map((x) => [x.target, x.failureSummary])
        }))
      })
      if (issues.length) {
        console.log(theme, name, issues.map((v) => v.id + ' ' + v.n).join(', '))
        for (const issue of issues) {
          if (!rules[issue.id]) rules[issue.id] = []
          rules[issue.id].push({ theme, name, ...issue })
          if (['critical', 'serious'].includes(issue.impact))
            errors.push(name + ' ' + issue.id + ' ' + issue.n)
        }
      }
    }
    const click = (sel) => p.locator(sel).first().click()
    await inspect('initial')
    await click('#orbit')
    await p.locator('#o-map').waitFor()
    await inspect('orbit')
    await p.keyboard.press('Escape')
    if (!mobile) {
      await p.setViewportSize({ width: 854, height: 845 })
      await inspect('tablet')
      await p.setViewportSize({ width: 1366, height: 875 })
      await click('#monitor')
    } else {
      await click('#mobileMore')
      await click('#dialog [data-act=monitor]')
    }
    await p.locator('#analysis').waitFor()
    await inspect('analysis')
    await p.keyboard.press('Escape')
    for (const item of ['#project', '#addTrack', '#export', '#tempoSettings', '#launch']) {
      await click(item)
      await inspect(item)
      await p.keyboard.press('Escape')
    }
    await click('#panes [value=mixer]')
    await inspect('mixer')
    await click('#trackTable .channel:nth-child(7) .channel-btn')
    await click('#panes [value=edit]')
    await inspect('roll')
    await click('#panes [value=play]')
    await inspect('keys')
    await click('#panes [value=auto]')
    await inspect('automation')
    await click('[data-act=curve-shape]')
    await inspect('curve presets')
    await click('[data-preset=swell]')
    await inspect('curve active')
    await p.close()
  }
  for (const [key, group] of Object.entries(rules))
    console.log('issue', key, JSON.stringify(group.slice(0, 2)).slice(0, 1390))
  assert.deepEqual(errors, [])
  console.log('Desktop and mobile accessibility checks passed')
} finally {
  await b.close()
  srv.close()
}

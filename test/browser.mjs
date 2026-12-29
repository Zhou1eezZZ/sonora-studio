import { limits } from './limits.mjs'
import { reliability } from './reliability.mjs'
import { gestures } from './gestures.mjs'
import { exchange } from './creator.mjs'
import { serve } from '../scripts/serve.mjs'
import { browsers, launch, silentSpeakers } from './browsers.mjs'
import { readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const server = await serve()
const site = process.env.BASE ?? server.url
const shot = async (p, name) => {
  if (process.env.CAPTURES)
    await p.screenshot({ path: process.env.CAPTURES + '/' + name + '.png', fullPage: true })
}
async function open(browser, engine, touch = false) {
  const context = await browser.newContext({
    viewport: touch ? { width: 390, height: 844 } : { width: 1366, height: 884 },
    reducedMotion: 'reduce',
    hasTouch: touch,
    isMobile: touch && engine !== 'firefox'
  })
  const page = await context.newPage()
  await silentSpeakers(page)
  page.setDefaultTimeout(process.env.BASE ? 18000 : 8500)
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  const requests = []
  page.on('request', (r) => {
    if (!r.url().startsWith('blob:') && !r.url().startsWith('data:')) requests.push(r.url())
  })
  await page.goto(site, { waitUntil: 'domcontentloaded', timeout: 30000 })
  await page.locator('body[data-ready]').waitFor()
  await page.evaluate(() => document.fonts.ready)
  const q = (sel) => page.locator(sel)
  const click = async (sel) => (touch ? q(sel).tap() : q(sel).click())
  const act = (id, scope = '#app') => click(scope + ' [data-act="' + id + '"]')
  const opt = (key, value) => click('#' + key + ' grow-option[value="' + value + '"]')
  const commit = () => click('#commit')
  const dismiss = () => page.keyboard.press('Escape')
  const saved = () => q('#saved[data-state=saved]').waitFor({ state: 'attached' })
  const download = async (selector) => {
    const promise = page.waitForEvent('download')
    await click(selector)
    const file = await promise
    const bytes = await readFile(await file.path())
    await file.delete()
    return { bytes, name: file.suggestedFilename() }
  }
  async function json() {
    await act('library')
    const file = await download('#dialog [data-act=backup]')
    await dismiss()
    return JSON.parse(file.bytes.toString())
  }
  async function done() {
    assert.deepEqual(errors, [])
    assert.ok(
      requests.every((url) => url.startsWith(site)),
      JSON.stringify(requests.slice(-4))
    )
    await context.close()
  }
  return { p: page, q, click, act, opt, commit, dismiss, saved, download, json, done }
}
async function production(browser, engine) {
  const { p, q, click, act, opt, commit, dismiss, saved, download, json, done } = await open(browser, engine)
  await saved()
  const project = await json()
  assert.equal(project.title, '午夜航线')
  assert.equal(project.tracks.length, 6)
  assert.equal(await q('[data-clip]').count(), 25)
  await act('play')
  await q('body[data-playing]').waitFor()
  await p.waitForFunction(() => document.querySelector('#position').textContent !== '01 · 01 · 01')
  await p.waitForFunction(
    () => parseFloat(document.querySelector('[data-meter=master] i').style.getPropertyValue('--peak')) > 0
  )
  await act('play')
  assert.equal(await q('body[data-playing]').count(), 0)
  await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  const start = await q('#clock').textContent()
  await p.waitForTimeout(165)
  assert.equal(await q('#clock').textContent(), start)
  await act('stop')
  await p.waitForFunction(() => document.getElementById('clock').textContent === '00:00.00')
  await click('[data-bar="6"]')
  await p.waitForFunction(() => document.querySelector('#position').textContent.startsWith('07'))
  await act('home')
  const cell = '.step[data-p="36"][data-s="1"]'
  await click(cell)
  assert.equal(await q(cell).getAttribute('aria-pressed'), 'true')
  await act('undo')
  assert.equal(await q(cell).getAttribute('aria-pressed'), 'false')
  await act('redo')
  assert.equal(await q(cell).getAttribute('aria-pressed'), 'true')
  await click('.channel:nth-child(3) .ms [data-act=mute]')
  assert.equal((await json()).tracks[0].muted, true)
  await act('undo')
  await click('#trackTable .channel:nth-child(7) .channel-btn')
  await q('.pitch-grid').waitFor()
  const before = await q('.midi-note').count()
  const box = await q('.roll-scroll').boundingBox()
  await p.mouse.click(box.x + box.width * 0.68, box.y + box.height * 0.5)
  const edited = await json()
  assert.ok(edited.tracks[2].clips[0].notes.length >= project.tracks[2].clips[0].notes.length)
  await opt('panes', 'mixer')
  assert.equal(await q('[data-strip]').count(), 6)
  const dial = q('#inspector [data-knob=space]')
  await dial.press('ArrowUp')
  assert.equal((await json()).tracks[2].space, project.tracks[2].space + 1)
  await opt('panes', 'play')
  await p.keyboard.down('a')
  assert.equal(await q('[data-pad][data-down]').count(), 1)
  await p.keyboard.up('a')
  await act('faster')
  assert.equal(await q('#bpm').textContent(), '113')
  await act('tempo')
  await q('#setBpm input').fill('123')
  await commit()
  assert.equal(await q('#bpm').textContent(), '123')
  await saved()
  await p.reload()
  await q('body[data-ready]').waitFor()
  assert.equal(await q('#bpm').textContent(), '123')
  await act('library')
  await act('new', '#dialog')
  await q('#projectName input').fill('云朵 01')
  await q('#newBars input').fill('4')
  await commit()
  await p.waitForFunction(() => document.querySelector('#title').textContent === '云朵 01')
  await saved()
  assert.equal((await json()).tracks.length, 3)
  await act('add-track')
  await click('[data-voice="bell"]')
  await commit()
  assert.equal(await q('.channel').count(), 4)
  await act('library')
  await click('[data-open-id="' + project.id + '"]')
  await p.waitForFunction(() => document.querySelector('#title').textContent === '午夜航线')
  assert.equal((await json()).bpm, 123)
  await act('export')
  await opt('format', 'json')
  const backup = await download('#commit')
  assert.ok(backup.name.endsWith('.json'))
  await act('library')
  await act('import', '#dialog')
  await q('#inProject input[type=file]').setInputFiles({
    name: 'ok.json',
    mimeType: 'application/json',
    buffer: backup.bytes
  })
  await commit()
  await p.waitForFunction(() => document.querySelector('#title').textContent.includes('导入'))
  await act('export')
  await commit()
  await q('#audition').waitFor({ timeout: 30000 })
  const audio = await download('#dialog [data-act=download]')
  assert.equal(audio.bytes.toString('ascii', 0, 4), 'RIFF')
  assert.equal(audio.bytes.readUInt32LE(24), 44100)
  assert.ok(audio.bytes.length > 500000)
  const energy = audio.bytes.subarray(6000, 50000).some((x) => x > 0)
  assert.ok(energy)
  await dismiss()
  await done()
}
async function mobile(browser, engine) {
  const { p, q, click, act, opt, commit, dismiss, json, done } = await open(browser, engine, true)
  assert.equal(await q('.step:visible').count(), 48)
  await act('page-next')
  await click('.step[data-p="36"][data-s="9"]')
  assert.equal(await q('.step[data-p="36"][data-s="9"]').getAttribute('aria-pressed'), 'true')
  await act('mobile-more')
  await act('undo', '#dialog')
  await click('[data-act="track"]:has-text("贝斯")')
  await opt('panes', 'play')
  assert.equal(await q('.live-pad').count(), 17)
  await click('.live-pad[data-pad="36"]')
  await act('library')
  await click('[data-demo="1"]')
  await p.waitForFunction(() => document.querySelector('#title').textContent === '窗边的雨')
  await act('theme')
  await p.waitForFunction(() => document.documentElement.dataset.growTheme === 'dark')
  for (const w of [320, 360, 375, 393, 412, 600, 740, 761, 812, 910, 1080, 1240]) {
    await p.setViewportSize({ width: w, height: 820 })
    await p.waitForTimeout(55)
    const over = await p.evaluate(() => [
      document.documentElement.scrollWidth - innerWidth,
      ...['header', '.arrange-bar', '#transport', '.editor-bar'].map((sel) => {
        const el = document.querySelector(sel)
        return el.scrollWidth - el.clientWidth
      })
    ])
    assert.ok(
      over.every((n) => n < 2),
      w + ' ' + JSON.stringify(over)
    )
  }
  await done()
}
try {
  for (const name of browsers()) {
    const browser = await launch(name)
    try {
      for (const task of [production, mobile, exchange, gestures, reliability, limits]) {
        if (process.env.RUN && !task.name.includes(process.env.RUN)) continue
        try {
          if (task !== production && task !== mobile) await task(await open(browser, name))
          else await task(browser, name)
          console.log(name, task.name, 'passed')
        } catch (e) {
          await shot(browser.contexts().at(-1).pages().at(-1), name + '-' + task.name)
          throw e
        }
      }
    } finally {
      await browser.close()
    }
  }
} finally {
  server.close()
}

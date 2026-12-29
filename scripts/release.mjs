import assert from 'node:assert/strict'
import { readdir, readFile, lstat } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'

export const site = 'https://zhou1eezzz.github.io/sonora-studio/'
export const digest = (data) => createHash('sha256').update(data).digest('base64')
export const fixed = [
  '.nojekyll',
  'NOTICE.txt',
  'app.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'index.html',
  'mark.svg',
  'offline.js'
]
export async function verifyDist() {
  const actual = (await readdir('dist')).sort()
  assert.deepEqual(actual, [...fixed, 'assets'].sort(), 'Unexpected site files')
  assert.ok((await lstat('dist/assets')).isDirectory())
  const assets = (await readdir('dist/assets')).sort()
  const pathList = [...fixed, ...assets.map((f) => 'assets/' + f)]
  const html = await readFile('dist/index.html', 'utf8')
  const worker = await readFile('dist/offline.js', 'utf8')
  const notice = await readFile('dist/NOTICE.txt', 'utf8')
  for (const name of ['grow-ui', 'Grow Icons', 'Grow Motion', 'SIL OPEN FONT LICENSE'])
    assert.ok(notice.includes(name), name)
  assert.equal(notice, await readFile('NOTICE.txt', 'utf8'), 'Dependency notices must stay in sync')
  assert.ok(!html.match(/__[A-Z]+__/))
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  assert.ok(html.includes("'sha256-" + digest(script) + "'"))
  assert.ok(!html.match(/(?:href|src)="(?:https?:|\/)/), 'Use subpath-safe assets')
  const bytes = new Map()
  for (const file of pathList) {
    const path = 'dist/' + file
    assert.ok((await lstat(path)).isFile(), file)
    const data = await readFile(path)
    bytes.set(file, data)
    if (!['offline.js', '.nojekyll'].includes(file)) {
      assert.ok(worker.includes(digest(data)), file + ' missing from offline resources')
    }
  }
  for (const file of assets) assert.match(file, /^[a-z0-9_-]+-[a-z0-9]{8}\.(?:js|css|woff2)$/i)
  for (const stem of ['app', 'style', 'stage', 'orbit', 'monitor', 'film', 'stems', 'midi', 'offline']) {
    const file = assets.find((x) => x.startsWith(stem + '-'))
    assert.ok(file, stem)
    assert.equal(html.includes('assets/' + file), ['app', 'style'].includes(stem))
  }
  return { assets, bytes }
}
export function measure(metafile, bytes) {
  const loaded = new Set()
  const follow = (name) => {
    if (loaded.has(name)) return
    const item = metafile.outputs[name]
    assert.ok(item, name)
    loaded.add(name)
    for (const dep of item.imports) if (dep.kind !== 'dynamic-import') follow(dep.path)
  }
  for (const [name, item] of Object.entries(metafile.outputs))
    if (['src/app.js', 'src/style.css'].includes(item.entryPoint)) follow(name)
  const entries = [...loaded].map((f) => f.slice(5))
  const gzip = (ext) =>
    entries
      .filter((f) => f.endsWith(ext))
      .map((f) => gzipSync(bytes.get(f)).length)
      .reduce((a, b) => a + b, 0)
  const total = [...bytes.values()].reduce((sum, data) => sum + data.length, 0)
  const js = gzip('.js')
  const css = gzip('.css')
  console.log(
    'Initial JS and CSS (gzip) ' + js + ' / ' + css + ' bytes. Total offline set ' + total + ' bytes.'
  )
  assert.ok(
    js <= 105 * 1024 && css < 20 * 1024 && total <= 900 * 1024,
    'Review the bundle size before publishing'
  )
}

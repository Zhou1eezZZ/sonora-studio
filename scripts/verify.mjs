import assert from 'node:assert/strict'
import { verifyDist, site, digest } from './release.mjs'
const { bytes } = await verifyDist()
const list = [...bytes].filter(([key]) => key !== '.nojekyll')
let cursor = 0,
  verified = 0
const problems = []
async function worker() {
  while (cursor < list.length) {
    const [key, data] = list[cursor++]
    const url = new URL(key === 'index.html' ? './' : key, site)
    try {
      const response = await fetch(url, {
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(30000)
      })
      assert.equal(response.status, 200)
      const remote = Buffer.from(await response.arrayBuffer())
      assert.equal(digest(remote), digest(data), 'Content mismatch')
      verified++
    } catch (e) {
      problems.push([key, e.message])
    }
  }
}
await Promise.all(Array.from({ length: 4 }, worker))
console.log(verified + ' of ' + list.length + ' live files match the release build')
assert.deepEqual(problems, [])

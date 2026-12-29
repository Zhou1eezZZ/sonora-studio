import { watch } from 'node:fs'
import { compile } from './build.mjs'
import { serve } from './serve.mjs'
await compile()
console.log((await serve('dist', Number(process.env.PORT || 4173))).url)
let timer,
  running = false,
  requested = false
const request = async () => {
  requested = true
  if (running) return
  running = true
  while (requested) {
    requested = false
    try {
      await compile()
    } catch (e) {
      console.error(e.message)
    }
  }
  running = false
}
for (const dir of ['src', 'static'])
  watch(dir, { recursive: true }, () => {
    clearTimeout(timer)
    timer = setTimeout(request, 110)
  })

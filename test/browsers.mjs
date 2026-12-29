import { chromium, firefox, webkit } from 'playwright'
import { existsSync } from 'node:fs'
export const browsers = () => (process.env.BROWSERS || 'chromium').split(',')
export const launch = (engine) =>
  ({ chromium, firefox, webkit })[engine].launch(
    engine === 'chromium'
      ? {
          channel:
            process.env.GROW_BROWSER_CHANNEL ||
            (!existsSync(chromium.executablePath()) ? 'chrome' : undefined),
          args: ['--mute-audio']
        }
      : {}
  )

// Only our isolated QA pages get a zero-gain speaker path. The real master,
// its analyser and MediaStream recorder remain unchanged, as does offline audio.
export async function silentSpeakers(page) {
  await page.addInitScript(() => {
    const silent = new WeakMap()
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (target, ...rest) {
      if (target === this.context.destination && this.context instanceof AudioContext) {
        if (!silent.has(target)) {
          const out = this.context.createGain()
          out.gain.value = 0
          connect.call(out, target)
          silent.set(target, out)
        }
        return connect.call(this, silent.get(target), ...rest)
      }
      return connect.call(this, target, ...rest)
    }
  })
}

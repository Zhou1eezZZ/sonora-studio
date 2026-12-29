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

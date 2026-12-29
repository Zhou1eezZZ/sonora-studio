import { launch } from '../test/browsers.mjs'
// Rasterize the app's vector mark at the launcher's requested sizes.
// This optional source-asset step is separate from the production build.
const browser = await launch('chromium')
try {
  const p = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 })
  await p.setContent(`<style>
  body{margin:0;background:radial-gradient(circle at 85% 5%,#a2b5ff4d,transparent 50%),linear-gradient(133deg,#9251ff,#6245ed 56%,#3644ee);display:grid;place-items:center}
  svg{width:75vw;filter:drop-shadow(0 2vw 2vw #40159451)}
 </style><svg viewBox="0 0 48 48" fill="none">
 <g stroke="white" stroke-width="5.55" stroke-linecap="round">
 <path d="M4 22v6m8-14v19m8-26v20m8-7v21m8-26v19m8-14v6"/>
 </g></svg>`)
  for (const px of [192, 512]) {
    await p.setViewportSize({ width: px, height: px })
    await p.screenshot({ path: 'static/icon-' + px + '.png' })
  }
} finally {
  await browser.close()
}

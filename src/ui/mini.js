import { VOICES } from '../model.js'
import { waveFor } from '../audio/voices.js'
import { peaks } from './arrange.js'

// Resting view shows the selected instrument's envelope. As soon as the
// speakers are active it switches to the actual post-master analyser.
export function miniScope(canvas) {
  const ctx = canvas.getContext('2d')
  const visible = matchMedia('(min-width:1041px)')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let next = 0,
    last = null
  const height = new Float32Array(49)
  const limits = Array.from({ length: 50 }, (_, i) => Math.round(1.157 ** i - 1))
  const { width: w, height: h } = canvas
  let ink
  function reset() {
    last = null
    next = 0
    ink = getComputedStyle(canvas).color
  }
  reset()
  return {
    reset,
    render(now, t, audio, active) {
      if (!visible.matches || now < next) return
      next = now + (reduced.matches ? 96 : 32)
      const live = active || audio.peak > 0.0002
      let data
      if (!live) {
        const samples = waveFor(t, VOICES[t.voice][3])
        if (samples === last) return
        last = samples
        data = peaks(samples, height.length)
        height.fill(0)
      } else last = null
      ctx.clearRect(0, 0, w, h)
      ctx.lineCap = 'round'
      ctx.lineWidth = 2.9
      ctx.strokeStyle = ink
      ctx.beginPath()
      for (let i = 0; i < height.length; i++) {
        let v = 0
        if (live) {
          for (let k = limits[i]; k < Math.max(limits[i + 1], limits[i] + 1); k++)
            v = Math.max(v, audio.spectrum[k] || 0)
          height[i] = Math.max(height[i] * 0.78, (v / 255) ** 2)
          v = height[i] * 27
        } else v = Math.min(1, data[i] * 1.16) * 23
        const x = 10 + i * 5
        ctx.moveTo(x, h / 2 - v - 0.48)
        ctx.lineTo(x, h / 2 + v + 0.48)
      }
      ctx.globalAlpha = live ? 0.92 : 0.67
      ctx.stroke()
      ctx.globalAlpha = 1
    }
  }
}

// Sample the master's spectrum in log-frequency bands. Band energy is RMS,
// not an inferred genre, note, or MIDI event. Envelope times are in seconds.
export const BINS = 128
export const ROWS = 72
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
const approach = (x, to, dt, rise, fall) => x + (to - x) * -Math.expm1(-dt / (to > x ? rise : fall))

export const scenes = [
  { id: 'halo', name: '星环', color: 0 },
  { id: 'ridge', name: '潮汐', color: 1 },
  { id: 'warp', name: '跃迁', color: 2 },
  { id: 'bloom', name: '绽放', color: 3 },
  { id: 'swarm', name: '银河', color: 4 }
]
export const palettes = [
  ['极光', '#20f4e9', '#4771ff', '#e585ff'],
  ['日落', '#ffb258', '#ff4877', '#9358ff'],
  ['激光', '#b2ff5c', '#0de8bf', '#519bff'],
  ['珊瑚', '#ffd98e', '#ff7b91', '#e13eb0'],
  ['星云', '#60b9ff', '#8751ff', '#ff8cc8'],
  ['月白', '#f1fbff', '#a2bbd5', '#7082ac']
]
export const rgb = (hex) =>
  hex
    .slice(1)
    .match(/../g)
    .map((n) => parseInt(n, 16) / 255)

export function spectrum() {
  const data = new Uint8Array(BINS * ROWS)
  const levels = new Float32Array(4)
  const ranges = new Int32Array(BINS + 1)
  const current = new Float32Array(BINS)
  let hz = 0,
    count = 0,
    lastRow = -Infinity,
    long = 0,
    kick = 0,
    lock = 0
  function reset() {
    data.fill(0)
    current.fill(0)
    levels.fill(0)
    lastRow = -Infinity
    long = kick = lock = 0
  }
  function sample(audio, dt, t, gain) {
    const spec = audio?.spectrum
    const size = spec?.length || 0
    const unit = (audio?.analyser?.context?.sampleRate || 48000) / (2 * (size || 1024))
    if (unit !== hz || size !== count) {
      count = size
      hz = unit
      for (let i = 0; i <= BINS; i++)
        ranges[i] = Math.max(0, Math.min(size - 1, Math.round((32 * Math.pow(500, i / BINS)) / unit)))
    }
    dt = clamp(dt, 1 / 300, 0.1)
    if (t - lastRow >= 1 / 30 - 1e-6) {
      data.copyWithin(BINS, 0, BINS * (ROWS - 1))
      lastRow = t
    }
    let bass = 0,
      body = 0,
      air = 0
    for (let i = 0; i < BINS; i++) {
      const a = ranges[i],
        b = Math.max(a + 1, ranges[i + 1])
      let energy = 0
      if (size)
        for (let j = a; j < b; j++) {
          const n = (spec[j] || 0) / 255
          energy += n * n
        }
      const magnitude = clamp(Math.sqrt(energy / (b - a)) * gain)
      const clean = Math.pow(magnitude, 1.65)
      if (i < 33) bass += clean * clean
      else if (i < 85) body += clean * clean
      else air += clean * clean
      current[i] = approach(current[i], clean, dt, 0.027, 0.18)
      data[i] = Math.round(current[i] * 255)
    }
    const low = clamp(Math.sqrt(bass / 33) * 1.15)
    const mid = clamp(Math.sqrt(body / 52) * 1.35)
    const top = clamp(Math.sqrt(air / 43) * 1.9)
    const volume = clamp((Number(audio?.peak) || 0) * gain)
    lock -= dt
    if (low > 0.13 && low - long > 0.085 && lock <= 0) {
      kick = clamp((low - long) * 2.6)
      lock = 0.14
    } else kick *= Math.exp(-8.5 * dt)
    long = approach(long, low, dt, 0.23, 0.38)
    const features = [low, mid, top, volume]
    for (let i = 0; i < 4; i++) levels[i] = approach(levels[i], features[i], dt, 0.035, 0.23)
    return kick
  }
  return { data, levels, reset, sample }
}

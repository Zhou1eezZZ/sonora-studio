// The offline bounce need not be played at wall-clock speed. A windowed FFT
// at each video timestamp feeds the same log bins as the realtime analyser.
const N = 2048
const HALF = N / 2
export function inspectAudio(buffer) {
  const re = new Float32Array(N),
    im = new Float32Array(N)
  const blackman = new Float32Array(N)
  const index = new Uint16Array(N)
  const cs = new Float32Array(HALF),
    sn = new Float32Array(HALF)
  const spectrum = new Uint8Array(HALF),
    smoothed = new Float32Array(HALF)
  for (let i = 0; i < N; i++) {
    const angle = (2 * Math.PI * i) / N
    blackman[i] = 0.42 - 0.5 * Math.cos(angle) + 0.08 * Math.cos(2 * angle)
    index[i] = (index[i >> 1] >> 1) | ((i & 1) << 10)
    if (i < HALF) {
      cs[i] = Math.cos(angle)
      sn[i] = -Math.sin(angle)
    }
  }
  const l = buffer.getChannelData(0),
    r = buffer.getChannelData(1)
  const analyser = { context: { sampleRate: buffer.sampleRate } }
  return (time) => {
    const from = Math.round(time * buffer.sampleRate) - HALF
    im.fill(0)
    let peak = 0
    for (let i = 0; i < N; i++) {
      const left = l[from + i] || 0,
        right = r[from + i] || 0
      re[index[i]] = (left + right) * 0.5 * blackman[i]
      peak = Math.max(peak, Math.abs(left), Math.abs(right))
    }
    for (let width = 1; width < N; width *= 2) {
      const stride = width * 2,
        spacing = N / stride
      for (let start = 0; start < N; start += stride) {
        for (let j = 0; j < width; j++) {
          const k = j * spacing,
            a = start + j,
            b = a + width
          const x = cs[k] * re[b] - sn[k] * im[b],
            y = sn[k] * re[b] + cs[k] * im[b]
          re[b] = re[a] - x
          im[b] = im[a] - y
          re[a] += x
          im[a] += y
        }
      }
    }
    for (let i = 0; i < HALF; i++) {
      const energy = (smoothed[i] = smoothed[i] * 0.54 + (Math.hypot(re[i], im[i]) / N) * 0.46)
      spectrum[i] = Math.max(0, Math.min(255, (255 * (20 * Math.log10(energy + 1e-8) + 100)) / 70))
    }
    return { analyser, spectrum, peak }
  }
}

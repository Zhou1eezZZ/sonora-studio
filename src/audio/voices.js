import { SAMPLE_RATE, clamp } from '../model.js'
const TAU = 2 * Math.PI
export const hz = (pitch) => 440 * 2 ** ((pitch - 69) / 12)
export function rng(seed) {
  let x = seed | 0 || 1
  return () => {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    return (x >>> 0) / 2147483648 - 1
  }
}
const table = Float32Array.from({ length: 8192 }, (_, i) => Math.sin((i * TAU) / 8192))
function sin(cycles) {
  const f = cycles * 8192
  const i = Math.floor(f)
  const n = table[i & 8191]
  return n + (f - i) * (table[(i + 1) & 8191] - n)
}
const fade = (t) => (t < 0 ? 0 : Math.max(0, Math.min(1, t)))
function drum(pitch, soft, rate) {
  const noise = rng(pitch * 39 + 572)
  const lengths = { 36: 0.62, 38: 0.32, 42: 0.13, 46: 0.53, 39: 0.32, 45: 0.45 }
  const length = lengths[pitch] ?? 0.33
  const wave = new Float32Array(Math.ceil(rate * length))
  let l1 = 0,
    l2 = 0,
    l3 = 0
  const decay = soft ? 1.22 : 1
  for (let i = 0; i < wave.length; i++) {
    const t = i / rate
    const x = noise()
    l1 += (x - l1) * 0.57
    l2 += (x - l2) * 0.27
    l3 += (x - l3) * 0.1
    const high = x - l1
    let y = 0
    if (pitch === 36) {
      const f = soft ? 60 : 49
      const phase = f * t + (soft ? 1.7 : 2.14) * (1 - Math.exp(-t * 53)) + 0.27 * (1 - Math.exp(-t * 640))
      const env = Math.exp(-t * decay * 7.4)
      const body = sin(phase) + 0.16 * sin(phase * 2) * Math.exp(-t * 14)
      y = Math.tanh(1.56 * body) * env + high * 0.39 * Math.exp(-490 * t)
    } else if (pitch === 38) {
      const f = soft ? 169 : 188
      y =
        0.51 * sin(f * t + 0.67 * (1 - Math.exp(-t * 78))) * Math.exp(-t * 24) +
        0.23 * sin(f * 1.49 * t) * Math.exp(-t * 31) +
        (x - l3) * 0.68 * Math.exp(-t * decay * 16)
    } else if (pitch === 39) {
      const k = [0, 0.009, 0.018, 0.032]
      let burst = 0
      for (let j = 0; j < 4; j++)
        if (t >= k[j]) burst += (j === 3 ? 0.67 : 0.82) * Math.exp(-(t - k[j]) * (j === 3 ? 16 : 316))
      y = burst * (l1 - l3) * 1.03
    } else if (pitch === 42 || pitch === 46) {
      const metal = sin(t * 5120) * sin(t * 3873) + sin(t * 6743) * sin(t * 5777)
      y = (high * 0.91 + metal * 0.092) * Math.exp(-t * decay * (pitch === 42 ? 45 : 9))
    } else {
      y =
        0.64 * sin(127 * t + 1.01 * (1 - Math.exp(-t * 44))) * Math.exp(-t * 10) +
        0.16 * sin(246 * t) * Math.exp(-t * 15) +
        (l2 - l3) * 0.5 * Math.exp(-t * 112)
    }
    wave[i] = y * fade(t * 2600) * fade((length - t) * 70)
  }
  return wave
}

function swell(rate) {
  const out = new Float32Array(rate * 3),
    noise = rng(8111)
  let a = 0,
    b = 0,
    c = 0
  for (let i = 0; i < out.length; i++) {
    const u = i / out.length
    const strength = u < 0.74 ? (u / 0.74) ** 2.1 : Math.exp(-13.3 * (u - 0.74))
    const y = noise()
    a += (y - a) * (0.035 + 0.43 * strength)
    b += (a - b) * 0.021
    c += (b - c) * 0.009
    out[i] = (a - b + 1.02 * (b - c) + 0.052 * sin(u * 770 + 125 * u * u)) * strength * fade((1 - u) * 9)
  }
  return out
}

// Periodic voices use integer cycles in a common loop. The second oscillator
// beats once per cycle of the buffer; there is no phase reset at the seam.
const sustain = new Set(['bass', 'lead', 'pad', 'string'])
const partials = {
  bass: [1, 0.28, 0.19, 0.084, 0.05, 0.038, 0.02],
  lead: [1, 0.23, 0.16, 0.07, 0.07, 0.045, 0.026, 0.02, 0.012],
  pad: [1, 0.48, 0.25, 0.22, 0.16, 0.08, 0.065, 0.046, 0.035, 0.023, 0.016, 0.009],
  string: [1, 0.6, 0.4, 0.27, 0.19, 0.17, 0.12, 0.09, 0.062, 0.05, 0.035, 0.023, 0.016, 0.01]
}
function pitched(voice, pitch, rate) {
  const f = hz(pitch)
  const looping = sustain.has(voice)
  const cycles = Math.max(24, Math.round(f * (voice === 'bass' ? 0.57 : voice === 'lead' ? 0.62 : 0.96)))
  const frames = looping
    ? Math.round((cycles * rate) / f)
    : Math.round(rate * (voice === 'keys' ? 3.4 : voice === 'bell' ? 2.6 : 1.8))
  const wave = new Float32Array(frames)
  if (looping) {
    const amps = partials[voice]
    const broad = voice === 'pad' || voice === 'string'
    // One small wavetable per note limits aliasing at high pitches.
    const harmonics = Math.min(amps.length, Math.floor((rate * 0.43) / f))
    const sub = new Float32Array(2048)
    for (let k = 0; k < sub.length; k++)
      for (let h = 0; h < harmonics; h++) sub[k] += amps[h] * sin(((h + 1) * k) / sub.length + h * 0.037)
    function read(cycle) {
      const pos = cycle * sub.length
      const i = Math.floor(pos)
      return sub[i & 2047] + (sub[(i + 1) & 2047] - sub[i & 2047]) * (pos - i)
    }
    const spread = voice === 'bass' ? 0 : Math.max(1, Math.round(cycles * (broad ? 0.005 : 0.0027)))
    for (let i = 0; i < frames; i++) {
      const u = i / frames
      const z = u * cycles
      const tone = read(z)
      if (voice === 'bass') wave[i] = 0.85 * Math.tanh(1.1 * tone)
      else if (broad)
        wave[i] =
          0.39 * tone +
          0.26 * read(z + spread * u + 0.17) +
          0.28 * read(z - spread * u + 0.055) +
          0.15 * sin(z * 0.999999 + sin(u) * 0.013)
      else wave[i] = 0.73 * tone + 0.22 * read(z + spread * u + 0.08) + 0.055 * sin(2 * z + sin(u) * 0.25)
    }
  } else {
    const lo = pitch < 74
    for (let i = 0; i < wave.length; i++) {
      const t = i / rate,
        z = t * f
      let y
      if (voice === 'keys') {
        const tine = 0.14 * Math.exp(-t * 6.4) * sin(z * 3.001) + 0.055 * Math.exp(-t * 4.7) * sin(z * 6.98)
        y =
          (0.68 * sin(z + tine) + 0.16 * sin(z * 2.002) * Math.exp(-2.4 * t) + 0.14 * sin(z * 0.997)) *
          Math.exp(-t * 1.28)
      } else if (voice === 'pluck') {
        y =
          (0.76 * sin(z) +
            0.29 * sin(z * 2.001) +
            (0.23 * sin(z * 3.004) + 0.11 * sin(z * 4.018) + 0.073 * sin(z * 5.023)) * Math.exp(-17 * t)) *
          Math.exp(-t * 3.2)
      } else if (voice === 'bell') {
        y =
          0.69 * sin(z) * Math.exp(-1.8 * t) +
          0.24 * sin(z * 2.012) * Math.exp(-3 * t) +
          0.18 * sin(z * 3.86) * Math.exp(-5 * t) +
          (lo ? 0.11 * sin(z * 5.21) * Math.exp(-12 * t) : 0)
      } else {
        y =
          0.66 *
          (sin(z) + 0.49 * sin(z * 2.004) * Math.exp(-4 * t) + 0.22 * sin(z * 3.01) * Math.exp(-11 * t)) *
          Math.exp(-t * 2.24)
      }
      wave[i] = y * fade((wave.length - i) / (rate * 0.04))
    }
  }
  return wave
}
const gains = {
  kit: 0.69,
  dust: 0.65,
  keys: 0.25,
  lead: 0.248,
  bell: 0.28,
  pluck: 0.255,
  pad: 0.19,
  string: 0.16,
  bass: 0.54,
  round: 0.57,
  swell: 0.37,
  sample: 0.44
}
export function toneSample(voice, pitch, rate = SAMPLE_RATE) {
  if (voice === 'kit' || voice === 'dust') return drum(pitch, voice === 'dust', rate)
  if (voice === 'swell') return swell(rate)
  return pitched(voice, pitch, rate)
}
const cache = new Map()
const imported = new WeakMap()
export function waveFor(track, pitch) {
  if (track.voice === 'sample') {
    const sample = track.sample
    if (!imported.has(sample)) {
      const full = decodePCM(sample.pcm)
      const wave = full.slice(sample.from, sample.to)
      if (sample.reverse) wave.reverse()
      for (let i = 0; i < wave.length; i++) wave[i] *= Math.min(1, i / 64, (wave.length - 1 - i) / 160)
      imported.set(sample, wave)
    }
    return imported.get(sample)
  }
  const key = track.voice + ':' + (track.voice === 'swell' ? 60 : pitch)
  if (!cache.has(key)) {
    if (cache.size >= 128) cache.delete(cache.keys().next().value)
    cache.set(key, toneSample(track.voice, pitch))
  }
  return cache.get(key)
}

export function encodePCM(float) {
  const bytes = new Uint8Array(float.length * 2)
  const view = new DataView(bytes.buffer)
  let string = ''
  for (let i = 0; i < float.length; i++)
    view.setInt16(i * 2, Math.round(clamp(float[i], -1, 1) * 32767), true)
  for (let i = 0; i < bytes.length; i += 16384) string += String.fromCharCode(...bytes.subarray(i, i + 16384))
  return btoa(string)
}
export function decodePCM(pcm) {
  const raw = atob(pcm)
  const out = new Float32Array(raw.length / 2)
  for (let i = 0; i < out.length; i++)
    out[i] = (((raw.charCodeAt(i * 2 + 1) << 24) >> 16) | raw.charCodeAt(i * 2)) / 32768
  return out
}
const buffers = new WeakMap()
export function createVoice(ctx, track, pitch, duration, velocity, offset = 0) {
  const key = track.voice
  const wave = waveFor(track, pitch)
  let buffer = buffers.get(wave)
  if (!buffer) {
    buffer = ctx.createBuffer(1, wave.length, SAMPLE_RATE)
    buffer.getChannelData(0).set(wave)
    buffers.set(wave, buffer)
  }
  const speed =
    key === 'sample'
      ? 2 ** ((pitch - 60) / 12)
      : key === 'swell'
        ? buffer.duration / Math.max(0.04, duration)
        : 1
  const loop = sustain.has(key)
  const kit = key === 'kit' || key === 'dust'
  const attack =
    key === 'pad' ? 0.17 : key === 'string' ? 0.083 : key === 'lead' ? 0.011 : kit ? 0.0005 : 0.003
  const release =
    key === 'pad' || key === 'string'
      ? 0.49
      : key === 'keys'
        ? 0.25
        : key === 'bell'
          ? 0.55
          : key === 'lead'
            ? 0.15
            : 0.048
  const hold = kit ? buffer.duration : duration
  const end = Math.min(loop ? Infinity : buffer.duration / speed, hold + release)
  if (offset >= end - 0.001) return
  const level = gains[key] * (velocity / 127) ** 1.32
  const src = ctx.createBufferSource()
  src.buffer = buffer
  src.loop = loop
  src.playbackRate.value = speed
  const fadeTime = Math.min(hold, attack)
  return {
    src,
    level,
    seconds: end - offset,
    attack: fadeTime,
    hold,
    release,
    offset: loop ? (offset * speed) % buffer.duration : offset * speed
  }
}

// Reconstruct the current envelope when seeking inside a held chord.
export function startVoice(ctx, track, note, target, when, duration, offset = 0) {
  const voice = createVoice(ctx, track, note.p, duration, note.v, offset)
  if (!voice) return
  const { src, level, seconds, hold, attack } = voice
  const env = ctx.createGain()
  const on = env.gain
  const releaseAt = when + Math.max(0, hold - offset)
  const end = when + seconds
  on.setValueAtTime(0, when)
  on.linearRampToValueAtTime(level, when + Math.min(seconds * 0.3, Math.max(0.001, attack - offset)))
  if (end > releaseAt + 0.005) {
    on.setValueAtTime(level, releaseAt)
    on.exponentialRampToValueAtTime(0.00003, end)
  } else {
    on.setValueAtTime(level, Math.max(when + seconds * 0.35, end - 0.004))
    on.linearRampToValueAtTime(0, end)
  }
  src.connect(env).connect(target)
  src.start(when, voice.offset)
  src.stop(end + 0.001)
  return { src, env, end }
}

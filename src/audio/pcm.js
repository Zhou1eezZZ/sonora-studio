import { SAMPLE_LIMIT, SAMPLE_RATE } from '../model.js'

// PCMs from a recorder (or this editor) should remain usable even in
// browsers without a native decoder. Respect ancillary and padded RIFF chunks.
export function readWave(data) {
  const view = new DataView(data)
  const tag = (i) => view.getUint32(i, false)
  const u16 = (i) => view.getUint16(i, true)
  const u32 = (i) => view.getUint32(i, true)
  if (view.byteLength < 44 || tag(0) !== 0x52494646 || tag(8) !== 0x57415645) return null
  let start, size, codec, bits, channels, rate, align
  for (let pos = 12; pos + 8 <= data.byteLength; ) {
    const name = tag(pos),
      length = u32(pos + 4)
    pos += 8
    if (length > data.byteLength - pos) throw Error('WAV 文件不完整')
    if (name === 0x666d7420 && length >= 16) {
      codec = u16(pos)
      channels = u16(pos + 2)
      rate = u32(pos + 4)
      align = u16(pos + 12)
      bits = u16(pos + 14)
      if (codec === 65534 && length >= 40) codec = u16(pos + 24)
    } else if (name === 0x64617461) {
      start = pos
      size = length
    }
    pos += length + (length % 2)
  }
  if (!start || ![1, 3].includes(codec)) return null
  if (
    !channels ||
    channels > 16 ||
    rate < 4000 ||
    rate > 384000 ||
    align !== (bits * channels) / 8 ||
    ![8, 16, 24, 32].includes(bits) ||
    (codec === 3 && bits !== 32)
  )
    throw Error('暂不支持这种 WAV 采样格式')
  const frames = Math.floor(size / align)
  if (frames / rate > SAMPLE_LIMIT + 0.02) throw Error('请选择 12 秒以内的音频片段')
  if (frames / rate < 0.01) throw Error('音频过短')
  const mono = new Float32Array(frames)
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const offset = start + i * align + c * (bits / 8)
      const v =
        codec === 3
          ? view.getFloat32(offset, true)
          : bits === 8
            ? (view.getUint8(offset) - 128) / 128
            : bits === 16
              ? view.getInt16(offset, true) / 32768
              : bits === 24
                ? ((view.getInt8(offset + 2) << 16) | u16(offset)) / 8388608
                : view.getInt32(offset, true) / 2147483648
      mono[i] += v / channels
    }
  }
  if (rate === SAMPLE_RATE) return mono
  // A short, band-limited, windowed sinc also rejects frequencies above the
  // target Nyquist rate when bringing 44.1/48 kHz recordings to 32 kHz.
  const result = new Float32Array(Math.round((frames * SAMPLE_RATE) / rate))
  const bandwidth = Math.min(1, SAMPLE_RATE / rate)
  const radius = 12
  const coeff = Array.from({ length: 256 }, (_, k) => {
    const weights = new Float32Array(radius * 2)
    let total = 0
    for (let j = 0; j < weights.length; j++) {
      const x = j - radius + 1 - k / 256
      const a = x * Math.PI * bandwidth
      weights[j] = (a === 0 ? 1 : Math.sin(a) / a) * (0.5 + 0.5 * Math.cos((Math.PI * x) / radius))
      total += weights[j]
    }
    return weights.map((v) => v / total)
  })
  for (let i = 0; i < result.length; i++) {
    const t = (i * rate) / SAMPLE_RATE,
      base = Math.floor(t)
    const w = coeff[Math.floor((t - base) * 256)]
    let sample = 0
    for (let j = 0; j < w.length; j++) sample += w[j] * (mono[base + j - radius + 1] ?? 0)
    result[i] = sample
  }
  return result
}

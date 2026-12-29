// A small, intentionally limited ISO BMFF writer. Supports only the
// constant-rate, non-reordered H.264 and AAC-LC streams created by movie.js.
// Samples are left in separate buffers; the media blob is not concatenated
// into a second multi-megabyte working copy.
const bytes = (...values) => new Uint8Array(values)
const u16 = (x) => bytes(x >>> 8, x)
const u32 = (x) => bytes(x >>> 24, x >>> 16, x >>> 8, x)
const zero = (n) => new Uint8Array(n)
const text = (s) => new TextEncoder().encode(s)
function concat(parts) {
  const out = zero(parts.reduce((s, x) => s + x.length, 0))
  let cursor = 0
  for (const part of parts) {
    out.set(part, cursor)
    cursor += part.length
  }
  return out
}
function box(name, ...parts) {
  const size = 8 + parts.reduce((s, p) => s + p.length, 0)
  return concat([u32(size), text(name), ...parts])
}
const full = (name, flags, ...parts) => box(name, u32(flags), ...parts)
const list = (values) => {
  const data = zero(values.length * 4)
  const view = new DataView(data.buffer)
  values.forEach((n, i) => view.setUint32(i * 4, n))
  return data
}
const matrix = list([65536, 0, 0, 0, 65536, 0, 0, 0, 1073741824])
const refs = box('dinf', full('dref', 0, u32(1), full('url ', 1)))
const ref = concat([zero(6), u16(1)])

function avc({ width, height, config }) {
  if (config?.[0] !== 1) throw Error('缺少 H.264 解码参数')
  return box(
    'avc1',
    ref,
    zero(16),
    u16(width),
    u16(height),
    u32(72 << 16),
    u32(72 << 16),
    zero(4),
    u16(1),
    zero(32),
    u16(24),
    u16(65535),
    box('avcC', config)
  )
}
function descriptor(tag, ...data) {
  const body = concat(data)
  if (body.length > 127) throw Error('不支持当前音频参数')
  return concat([bytes(tag, body.length), body])
}
function aac({ rate, config }) {
  if (!config?.length) throw Error('缺少 AAC 解码参数')
  const decoder = descriptor(4, bytes(64, 21, 0, 32, 0), u32(256000), u32(192000), descriptor(5, config))
  const es = descriptor(3, u16(2), bytes(0), decoder, descriptor(6, bytes(2)))
  return box('mp4a', ref, zero(8), u16(2), u16(16), zero(4), u32(rate * 65536), full('esds', 0, es))
}
function track(stream, duration) {
  const { width = 0, height = 0, id, rate, delta, frames, skip = 0 } = stream
  const sound = id === 2
  const size = frames.length
  const tkhd = full(
    'tkhd',
    7,
    zero(8),
    u32(id),
    zero(4),
    u32(duration),
    zero(12),
    u16(sound ? 256 : 0),
    zero(2),
    matrix,
    u32(width * 65536),
    u32(height * 65536)
  )
  const edits = box('edts', full('elst', 0, u32(1), u32(duration), u32(skip), u32(65536)))
  const mdhd = full('mdhd', 0, zero(8), u32(rate), u32(size * delta), u16(0x55c4), zero(2))
  const handler = full(
    'hdlr',
    0,
    zero(4),
    text(sound ? 'soun' : 'vide'),
    zero(12),
    text(sound ? 'Sonora Audio' : 'Sonora Video'),
    bytes(0)
  )
  const header = sound ? full('smhd', 0, zero(4)) : full('vmhd', 1, zero(8))
  const keys = frames.flatMap((f, i) => (f.key ? [i + 1] : []))
  const table = box(
    'stbl',
    full('stsd', 0, u32(1), sound ? aac(stream) : avc(stream)),
    full('stts', 0, list([1, size, delta])),
    full('stsc', 0, list([1, 1, 1, 1])),
    full('stsz', 0, zero(4), u32(size), list(frames.map((f) => f.bytes.length))),
    full('stco', 0, u32(size), list(frames.map((f) => f.offset))),
    ...(sound ? [] : [full('stss', 0, u32(keys.length), list(keys))])
  )
  return box('trak', tkhd, edits, box('mdia', mdhd, handler, box('minf', header, refs, table)))
}

export function movieFile(video, audio, durationSeconds) {
  if (!video.frames[0]?.key || !audio.frames.length) throw Error('编码器没有返回完整音画')
  const duration = Math.round(1000 * durationSeconds)
  const type = box('ftyp', text('isom'), u32(512), text('isomiso2avc1mp41'))
  const header = full(
    'mvhd',
    0,
    zero(8),
    u32(1000),
    u32(duration),
    u32(65536),
    u16(256),
    zero(10),
    matrix,
    zero(24),
    u32(3)
  )
  const metadata = () => box('moov', header, track(video, duration), track(audio, duration))
  const frames = [...video.frames, ...audio.frames].sort((a, b) => a.time - b.time)
  const start = type.length + metadata().length + 8
  let pos = start
  for (const frame of frames) {
    frame.offset = pos
    pos += frame.bytes.length
  }
  if (pos >= 2 ** 32) throw Error('成片过大，请缩短选区')
  return new Blob([type, metadata(), u32(pos - start + 8), text('mdat'), ...frames.map((f) => f.bytes)], {
    type: 'video/mp4'
  })
}

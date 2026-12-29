import {
  COLORS,
  STEPS,
  MAX_TRACKS,
  MAX_BARS,
  MAX_NOTES,
  VOICES,
  clamp,
  isKit,
  newTrack,
  newProject,
  newClip,
  parseProject
} from '../model.js'
import { score, swung } from './graph.js'

// Standard MIDI Files. The conductor uses a conventional optional text event
// for the swing grid. Other sequencers hear the same displaced note events.
const PPQ = 480
const utf8 = new TextEncoder()
const bytes = (s) => Array.from(utf8.encode(s))
const u16 = (v) => [(v >>> 8) & 255, v & 255]
const u32 = (v) => [...u16(v >>> 16), ...u16(v)]
function variable(v) {
  const n = [v & 127]
  while ((v >>>= 7)) n.unshift(128 | (v & 127))
  return n
}
function label(kind, s) {
  const data = bytes(s)
  return [255, kind, ...variable(data.length), ...data]
}
function chunk(events, end) {
  const data = []
  let last = 0
  // Release before the next attack on a shared key, preserving insertion order
  // for simultaneous controller messages.
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  for (const [time, , ...body] of events) {
    data.push(...variable(time - last), ...body)
    last = time
  }
  data.push(...variable(end - last), 255, 47, 0)
  return [...bytes('MTrk'), ...u32(data.length), ...data]
}
export function writeMIDI(project, { selection = 'song' } = {}) {
  const loop = selection === 'loop'
  const from = (loop ? project.loop.from : 0) * STEPS
  const to = (loop ? project.loop.to : project.bars) * STEPS
  const toTick = (s) => Math.round(((clamp(s, from, to) - from) * PPQ) / 4)
  const end = toTick(to)
  const period = Math.round(60000000 / project.bpm)
  const parts = [
    [...bytes('MThd'), ...u32(6), ...u16(1), ...u16(project.tracks.length + 1), ...u16(PPQ)],
    chunk(
      [
        [0, 0, ...label(3, project.title)],
        [0, 0, 255, 81, 3, period >>> 16, ...u16(period)],
        [0, 0, 255, 88, 4, 4, 2, 24, 8],
        [0, 0, ...label(1, 'Sonora swing ' + project.swing)]
      ],
      end
    )
  ]
  let channel = 0
  for (const t of project.tracks) {
    if (channel === 9) channel++
    const ch = isKit(t) ? 9 : channel++
    const events = [
      [0, 0, ...label(3, t.name)],
      [0, 0, ...label(1, 'Sonora patch ' + t.voice)],
      [0, 0, 192 + ch, VOICES[t.voice][4]],
      [0, 0, 176 + ch, 7, Math.round((t.vol * 127) / 100)],
      [0, 0, 176 + ch, 10, Math.round(((t.pan + 100) * 127) / 200)]
    ]
    for (const c of t.clips) {
      const start = Math.max(c.start * STEPS, from)
      const stop = Math.min((c.start + c.bars) * STEPS, to)
      if (start < stop)
        events.push([toTick(start), 0, ...label(6, 'Sonora clip ' + (stop - start) / STEPS + ' ' + c.name)])
    }
    for (const note of score(project, [t])) {
      const start = toTick(note.step)
      const finish = toTick(note.step + note.duration)
      if (start >= finish) continue
      events.push([start, 2, 144 + ch, note.p, note.v], [finish, 1, 128 + ch, note.p, 0])
    }
    parts.push(chunk(events, end))
  }
  return Uint8Array.from(parts.flat())
}

function invalid(what = '文件内容不完整') {
  throw Error('MIDI · ' + what)
}
function reader(data) {
  let pos = 0
  function take(n) {
    if (n < 0 || n > data.length - pos) invalid()
    const start = pos
    pos += n
    return data.subarray(start, pos)
  }
  function byte() {
    if (pos >= data.length) invalid()
    return data[pos++]
  }
  function number(n) {
    return take(n).reduce((v, b) => 256 * v + b, 0)
  }
  function variable() {
    let value = 0
    for (let i = 0; i < 4; i++) {
      const next = byte()
      value = (value << 7) + (next & 127)
      if (next < 128) return value
    }
    invalid('时间或事件长度超限')
  }
  function section(tag) {
    if (String.fromCharCode(...take(4)) !== tag) invalid('缺少 ' + tag)
    return reader(take(number(4)))
  }
  return {
    byte,
    take,
    number,
    variable,
    section,
    get left() {
      return data.length - pos
    }
  }
}
const clean = (s, size) =>
  s
    .replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, '')
    .trim()
    .slice(0, size)
    .trim()
function text(data) {
  let value
  try {
    value = new TextDecoder('utf-8', { fatal: true }).decode(data)
  } catch {
    value = new TextDecoder('windows-1252').decode(data)
  }
  return clean(value, 64)
}
function readTrack(r, job, tid) {
  const channels = new Map(),
    markers = []
  let patch
  function lane(ch) {
    if (!channels.has(ch)) channels.set(ch, { ch, program: 0, active: new Map(), notes: [] })
    return channels.get(ch)
  }
  let tick = 0,
    previous = 0,
    name = '',
    end = false
  function close(row, p) {
    const n = row.active.get(p)
    if (!n) return
    row.active.delete(p)
    n.end = Math.max(n.start + 1, tick)
  }
  while (r.left) {
    if (++job.events > 120000) invalid('事件过多，请先精简控制器消息')
    tick += r.variable()
    if (tick > job.limit) invalid('最多支持 64 小节')
    let command = r.byte(),
      one
    if (command < 128) {
      if (!previous) invalid('通道状态缺失')
      one = command
      command = previous
    }
    previous = command < 240 ? command : 0
    if (command === 255) {
      const type = r.byte()
      const data = r.take(r.variable())
      if (type === 47) {
        if (data.length) invalid()
        end = true
        break
      }
      if (type === 81) {
        if (data.length !== 3) invalid('速度事件有误')
        const us = reader(data).number(3)
        if (!us) invalid('速度不能为零')
        if (tick < job.firstTempo) {
          job.firstTempo = tick
          job.period = us
        }
        job.tempos.add(us)
      } else if (type === 88 && (data.length < 2 || data[0] !== 4 || data[1] !== 2)) invalid('仅支持 4/4 拍')
      else if (type === 3 && !name) name = text(data.subarray(0, 256))
      else if (type === 6 && data.length <= 128 && markers.length <= MAX_BARS) {
        const m = /^Sonora clip (\d{1,2}) (.+)$/.exec(text(data))
        if (m) markers.push({ bar: tick / (4 * job.ppq), bars: +m[1], name: clean(m[2], 24) })
      } else if (type === 1 && tick === 0 && data.length < 32) {
        const key = text(data).match(/^Sonora patch ([a-z]+)$/)?.[1]
        if (key && key !== 'sample' && Object.hasOwn(VOICES, key)) patch = key
        const value = /^Sonora swing (\d{1,2})$/.exec(text(data))
        if (value) job.swing = clamp(+value[1], 0, 60)
      }
      continue
    }
    if (command === 240 || command === 247) {
      r.take(r.variable())
      continue
    }
    if (command >= 240) invalid('无法识别的系统事件')
    const type = command >> 4
    const x = one ?? r.byte()
    const y = type === 12 || type === 13 ? 0 : r.byte()
    if (x >= 128 || y >= 128) invalid('事件数据无效')
    const row = lane(command & 15)
    if (type === 12) {
      if (!row.notes.length) row.program = x
      else if (row.program !== x) job.warnings.add('音轨内的音色变化已简化为首个音色')
    }
    if (type === 11 && tick === 0) {
      if (x === 7) row.vol = Math.round((y * 100) / 127)
      if (x === 10) row.pan = y === 64 ? 0 : Math.round((y * 200) / 127) - 100
    }
    if (type === 8 || type === 9) close(row, x)
    if (type === 9 && y > 0) {
      if (++job.count > MAX_NOTES) invalid('音符超过 6,000 个')
      const note = { start: tick, p: x, v: y }
      row.notes.push(note)
      row.active.set(x, note)
    }
  }
  if (!end) invalid('缺少音轨结束标记')
  job.length = Math.max(job.length, tick)
  if (!tid) job.name = name
  for (const row of channels.values()) {
    if (!row.notes.length && !(patch && markers.length && channels.size === 1)) continue
    if (channels.size === 1) {
      row.markers = markers
      row.patch = patch
    }
    if (job.rows.length >= MAX_TRACKS) invalid('按通道拆分后超过 12 条音轨')
    for (const p of row.active.keys()) close(row, p)
    row.name = clean(name, 24)
    delete row.active
    job.rows.push(row)
  }
}
function voice(ch, gm) {
  if (ch === 9) return 'kit'
  if (gm < 8) return 'keys'
  if (gm < 16) return 'bell'
  if (gm < 24) return 'keys'
  if (gm < 32) return 'pluck'
  if (gm < 40) return gm >= 38 ? 'bass' : 'round'
  if (gm === 46) return 'pluck'
  if (gm < 56) return 'string'
  if (gm < 88) return 'lead'
  if (gm < 96) return 'pad'
  if (gm === 97) return 'swell'
  return gm < 104 ? 'pad' : 'pluck'
}
function drum(p) {
  if (p === 35 || p === 36) return 36
  if (p === 38 || p === 40) return 38
  if (p === 37 || p === 39) return 39
  if ([41, 43, 45, 47, 48, 50].includes(p)) return 45
  return [46, 49, 51, 52, 53, 55, 57, 59].includes(p) ? 46 : 42
}
function convert(job, row, index, total) {
  const t = newTrack(
    row.patch && isKit({ voice: row.patch }) === (row.ch === 9) ? row.patch : voice(row.ch, row.program),
    index % COLORS.length
  )
  if (row.name) t.name = row.name
  if (row.vol != null) t.vol = row.vol
  if (row.pan != null) t.pan = row.pan
  function grid(tick) {
    const step = (tick * 4) / job.ppq
    const floor = Math.floor(step / 2) * 2
    const pivot = swung(floor + 1, job.swing)
    return step < (floor + pivot) / 2 ? floor : step < (pivot + floor + 2) / 2 ? floor + 1 : floor + 2
  }
  // Standard marker meta-events preserve clip boundaries when present.
  // Ignore stale markers if another DAW moved notes beyond their bounds.
  const spans = []
  const kit = isKit(t)
  let endBar = 0
  for (const m of row.markers || []) {
    if (
      !Number.isInteger(m.bar) ||
      !m.name ||
      m.bar < endBar ||
      m.bars < 1 ||
      m.bars > 16 ||
      m.bar + m.bars > total / STEPS
    ) {
      spans.length = 0
      break
    }
    spans.push({ base: m.bar * STEPS, end: (m.bar + m.bars) * STEPS, name: m.name })
    endBar = m.bar + m.bars
  }
  if (
    spans.length &&
    !row.notes.every((n) =>
      spans.some((span) => {
        const start = Math.min(grid(n.start), total - 1)
        return start >= span.base && start < span.end && (kit || grid(n.end) <= span.end)
      })
    )
  )
    spans.length = 0
  const marked = spans.length > 0
  if (!marked) {
    for (let base = 0; base < total; ) {
      const max = Math.min(total, base + 16 * STEPS)
      let end = Math.min(total, base + 4 * STEPS)
      while (end < max && row.notes.some((n) => grid(n.start) < end && grid(n.end) > end)) end += STEPS
      spans.push({ base, end, name: t.name })
      base = end
    }
  }
  const chunks = new Map()
  function part(span) {
    if (!chunks.has(span.base))
      chunks.set(span.base, {
        clip: newClip(span.base / STEPS, (span.end - span.base) / STEPS, span.name),
        last: new Map()
      })
    return chunks.get(span.base)
  }
  if (marked) for (const span of spans) part(span)
  for (const n of row.notes) {
    let p = n.p
    if (kit) p = drum(p)
    else {
      while (p < 24) p += 12
      while (p > 95) p -= 12
      if (n.p !== p) job.warnings.add('超出音域的音符已按八度移回')
    }
    let start = Math.min(grid(n.start), total - 1)
    const finish = kit ? start + 1 : clamp(grid(n.end), start + 1, total)
    while (start < finish) {
      const span = spans.find((c) => c.base <= start && start < c.end)
      const { base } = span
      const stop = Math.min(finish, span.end)
      const { clip, last } = part(span)
      const prev = last.get(p)
      const s = start - base
      if (prev && prev.s === s) {
        prev.d = Math.max(prev.d, stop - start)
        prev.v = Math.max(prev.v, n.v)
        job.warnings.add('量化后重叠的同音已合并')
      } else {
        if (prev && prev.s + prev.d > s) prev.d = s - prev.s
        const point = { s, p, d: stop - start, v: n.v }
        clip.notes.push(point)
        last.set(p, point)
      }
      start = stop
    }
  }
  t.clips = [...chunks.values()].map((entry) => entry.clip)
  return t
}
export function readMIDI(input, filename = '') {
  const data = input instanceof Uint8Array ? input : new Uint8Array(input)
  if (data.length > 2 * 1024 * 1024) invalid('请选择 2 MB 以内的文件')
  const r = reader(data)
  const header = r.section('MThd')
  const format = header.number(2),
    tracks = header.number(2),
    ppq = header.number(2)
  if (format > 1 || !tracks || tracks > 128 || (!format && tracks !== 1))
    invalid('需要标准 MIDI 0 或 1 型文件')
  if (!ppq || ppq >= 32768) invalid('需要按拍计时的 PPQ 文件')
  const job = {
    ppq,
    limit: ppq * 4 * MAX_BARS,
    firstTempo: Infinity,
    period: 500000,
    tempos: new Set(),
    warnings: new Set(),
    rows: [],
    length: 0,
    swing: 0,
    count: 0,
    events: 0
  }
  for (let i = 0; i < tracks; i++) readTrack(r.section('MTrk'), job, i)
  if (!job.count) invalid('没有可导入的音符')
  const bpm = Math.round(60000000 / job.period)
  if (bpm < 50 || bpm > 200) invalid('首个速度需在 50–200 BPM 之间')
  if (job.tempos.size > 1) job.warnings.add('速度变化已简化为首个速度')
  const bars = clamp(Math.ceil(job.length / (4 * ppq)), 1, MAX_BARS)
  const title = clean(job.name || filename.replace(/\.midi?$/i, ''), 40) || 'MIDI 作品'
  const p = newProject(title, bars, bpm)
  p.swing = job.swing
  p.tracks = job.rows.map((row, i) => convert(job, row, i, bars * STEPS))
  return { project: parseProject(p), warnings: [...job.warnings] }
}

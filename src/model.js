import { copyAutomation, parseAutomation } from './curves.js'

// A project is pure data. Bar offsets are zero-based. Notes are measured in
// sixteenth notes relative to their own clip. One beat is four steps.
export const STEPS = 16
export const MAX_TRACKS = 12
export const MAX_BARS = 64
export const MAX_CLIP = 16
export const MAX_NOTES = 6000
export const MAX_FILE = 12 * 1024 * 1024
export const SAMPLE_RATE = 32000
export const SAMPLE_LIMIT = 12
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
export const id = () =>
  globalThis.crypto?.randomUUID?.() ?? 's' + Date.now().toString(36) + Math.random().toString(36).slice(2)
export const VOICES = {
  kit: ['合成鼓组', 'Pulse 808', 'drum', 36, 0],
  dust: ['复古鼓组', 'Dust Kit', 'drum', 36, 0],
  bass: ['模拟贝斯', 'Sub Bass', 'guitar', 41, 38],
  round: ['指弹贝斯', 'Finger Bass', 'guitar', 41, 33],
  keys: ['电钢琴', 'Velvet Keys', 'piano', 60, 5],
  pluck: ['拨弦琴', 'Glass Pluck', 'guitar', 65, 46],
  lead: ['主音合成器', 'Silk Lead', 'waveform', 69, 81],
  bell: ['晶体钟', 'Crystal Bell', 'bell', 72, 11],
  pad: ['氛围铺底', 'Cloud Pad', 'waves', 57, 89],
  string: ['弦乐', 'Ensemble', 'layers', 60, 48],
  swell: ['反向浪涌', 'Air Sweep', 'wind', 60, 97],
  sample: ['采样', 'Sampler', 'cassette', 60, 0]
}
export const COLORS = [
  '#6955ec',
  '#ec7b35',
  '#0f9f8b',
  '#367cec',
  '#db5391',
  '#8a60c9',
  '#b89114',
  '#d75c59',
  '#4f8f4a',
  '#189dbd'
]
export const DRUMS = [
  [36, '底鼓', 'Kick', 'A'],
  [38, '军鼓', 'Snare', 'S'],
  [42, '闭镲', 'Hat', 'D'],
  [46, '开镲', 'Open', 'F'],
  [39, '拍手', 'Clap', 'G'],
  [45, '通鼓', 'Tom', 'H']
]
export const PITCHES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
export const pitchName = (p) => PITCHES[p % 12] + (Math.floor(p / 12) - 1)
export const isKit = (track) => ['kit', 'dust'].includes(track?.voice)
export const isAudio = (track) => ['sample', 'swell'].includes(track?.voice)
export const fitsPitch = (t, p) =>
  Number.isInteger(p) && (isKit(t) ? DRUMS.some(([pitch]) => pitch === p) : p >= 24 && p <= 95)
export const stepSeconds = (bpm) => 15 / bpm
export const seconds = (bars, bpm) => Math.round(bars * STEPS * stepSeconds(bpm))
export const formatSeconds = (n) => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0')
export function newProject(title = '未命名作品', bars = 16, bpm = 108) {
  return {
    version: 1,
    id: id(),
    title,
    bars,
    bpm,
    swing: 0,
    master: 82,
    loop: { on: true, from: 0, to: bars },
    tracks: []
  }
}
export function newTrack(voice, color = 0, name = VOICES[voice][0]) {
  return {
    id: id(),
    voice,
    color,
    name,
    vol: 75,
    pan: 0,
    muted: false,
    solo: false,
    tone: 82,
    space: isKit({ voice }) ? 5 : 18,
    delay: 0,
    clips: []
  }
}
export function newClip(start, bars = 1, name = '新片段', notes = []) {
  return { id: id(), start, bars, name, notes }
}
export function cloneProject(project) {
  // Sample payloads are immutable base64 strings. Share across history,
  // copy only objects with mutable fields.
  return {
    ...project,
    loop: { ...project.loop },
    tracks: project.tracks.map((t) => ({
      ...t,
      ...copyAutomation(t),
      ...(t.sample ? { sample: { ...t.sample } } : {}),
      clips: t.clips.map((c) => ({ ...c, notes: c.notes.map((n) => ({ ...n })) }))
    }))
  }
}
export const countNotes = (project) =>
  project.tracks.reduce((sum, t) => sum + t.clips.reduce((n, c) => n + c.notes.length, 0), 0)
export const playable = (t, anySolo) => !t.muted && (!anySolo || t.solo)
export const atBar = (t, bar) => t.clips.find((c) => c.start <= bar && c.start + c.bars > bar)
export const allowed = (track, start, bars, end, skip = '') =>
  Number.isInteger(start) &&
  start >= 0 &&
  Number.isInteger(bars) &&
  bars >= 1 &&
  bars <= MAX_CLIP &&
  start + bars <= end &&
  track.clips.every((c) => c.id === skip || start + bars <= c.start || start >= c.start + c.bars)
export function firstFit(track, after, bars, end) {
  for (let i = 0; i < end; i++) {
    const bar = (after + i) % end
    if (allowed(track, bar, bars, end)) return bar
  }
  return -1
}
export function addNote(clip, s, p, d = 1, v = 100) {
  if (!Number.isInteger(s) || s < 0 || s >= clip.bars * STEPS) return
  const note = { s, p, d: clamp(Math.round(d), 1, clip.bars * STEPS - s), v: clamp(Math.round(v), 1, 127) }
  // One voice per key. Trim notes at a new attack rather than layering
  // indistinguishable events at the same pitch.
  clip.notes = clip.notes.filter((n) => {
    if (n.p !== p) return true
    if (n.s >= s && n.s < s + note.d) return false
    if (n.s < s && n.s + n.d > s) n.d = s - n.s
    return true
  })
  clip.notes.push(note)
  return note
}
export function noteAt(clip, s, p) {
  return clip?.notes.find((n) => n.p === p && n.s <= s && s < n.s + n.d)
}
export function resizeClip(clip, bars) {
  if (!Number.isInteger(bars) || bars < 1 || bars > MAX_CLIP) throw Error('片段长度应为 1–16 小节')
  const old = clip.bars * STEPS
  const length = bars * STEPS
  const notes = []
  for (let i = 0; i < length; i += old)
    for (const n of clip.notes) {
      const s = i + n.s
      if (s < length) notes.push({ ...n, s, d: Math.min(n.d, length - s) })
    }
  clip.bars = bars
  clip.notes = notes
}
export function splitClip(track, clip, bar) {
  if (!Number.isInteger(bar) || bar <= clip.start || bar >= clip.start + clip.bars) return
  const cut = (bar - clip.start) * STEPS
  const right = newClip(bar, clip.start + clip.bars - bar, clip.name)
  for (const n of clip.notes) {
    if (n.s + n.d <= cut) continue
    const s = Math.max(n.s, cut)
    right.notes.push({ ...n, s: s - cut, d: n.s + n.d - s })
  }
  resizeClip(clip, bar - clip.start)
  track.clips.push(right)
  return right
}
export function cloneClip(c, start) {
  return newClip(
    start,
    c.bars,
    c.name,
    c.notes.map((n) => ({ ...n }))
  )
}

function requireValue(ok, where) {
  if (!ok) throw Error('工程格式有误 · ' + where)
}
function integer(value, min, max, where) {
  requireValue(Number.isSafeInteger(value) && value >= min && value <= max, where)
  return value
}
function flag(value) {
  requireValue(typeof value === 'boolean', '开关')
  return value
}
function word(value, n = 40) {
  requireValue(
    typeof value === 'string' &&
      value.trim().length > 0 &&
      value.length <= n &&
      !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(value),
    '名称'
  )
  return value.trim()
}
function arr(value, max, key) {
  requireValue(Array.isArray(value) && value.length <= max, key)
  return value
}
// Validate the full boundary before an import can replace the editor. Unknown
// keys are never copied to an audio graph or the app's persistent state.
export function parseProject(data) {
  requireValue(data?.version === 1, '版本')
  const ids = new Set()
  function unique(value) {
    requireValue(typeof value === 'string' && /^[a-zA-Z\d_-]{1,64}$/.test(value) && !ids.has(value), '标识')
    ids.add(value)
    return value
  }
  const bars = integer(data.bars, 1, MAX_BARS, '小节数')
  const from = integer(data.loop?.from, 0, bars - 1, '循环开始')
  const project = {
    version: 1,
    id: unique(data.id),
    title: word(data.title),
    bars,
    bpm: integer(data.bpm, 50, 200, '速度'),
    swing: integer(data.swing, 0, 60, '摇摆'),
    master: integer(data.master, 0, 100, '主音量'),
    loop: { on: flag(data.loop.on), from, to: integer(data.loop.to, from + 1, bars, '循环结束') },
    tracks: []
  }
  let noteCount = 0,
    size = 0
  for (const item of arr(data.tracks, MAX_TRACKS, '音轨数')) {
    requireValue(item && typeof item.voice === 'string' && Object.hasOwn(VOICES, item.voice), '乐器')
    const t = {
      id: unique(item.id),
      ...parseAutomation(item, bars * STEPS),
      name: word(item.name, 24),
      voice: item.voice,
      color: integer(item.color, 0, COLORS.length - 1, '颜色'),
      muted: flag(item.muted),
      solo: flag(item.solo),
      vol: integer(item.vol, 0, 100, '音量'),
      pan: integer(item.pan, -100, 100, '声像'),
      tone: integer(item.tone, 0, 100, '明亮度'),
      space: integer(item.space, 0, 100, '空间'),
      delay: integer(item.delay, 0, 100, '回声'),
      clips: []
    }
    if (t.voice === 'sample') {
      const raw = item.sample
      requireValue(
        raw &&
          typeof raw.pcm === 'string' &&
          raw.pcm.length <= Math.ceil((SAMPLE_RATE * SAMPLE_LIMIT * 2) / 3) * 4 &&
          /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(raw.pcm),
        '采样数据'
      )
      const bytes = atob(raw.pcm)
      requireValue(
        bytes.length >= 320 && bytes.length % 2 === 0 && bytes.length <= SAMPLE_LIMIT * SAMPLE_RATE * 2,
        '采样长度'
      )
      size += raw.pcm.length
      requireValue(size <= 8 * 1024 * 1024, '采样总量')
      const a = integer(raw.from, 0, bytes.length / 2 - 160, '起点')
      t.sample = {
        name: word(raw.name, 80),
        pcm: raw.pcm,
        from: a,
        to: integer(raw.to, a + 160, bytes.length / 2, '终点'),
        reverse: flag(raw.reverse)
      }
    }
    for (const c of arr(item.clips, bars, '片段数')) {
      requireValue(c && allowed(t, c.start, c.bars, bars), '片段重叠或超出范围')
      const clip = { id: unique(c.id), name: word(c.name, 24), bars: c.bars, start: c.start, notes: [] }
      const end = c.bars * STEPS
      const occupied = new Set()
      for (const n of arr(c.notes, MAX_NOTES, '音符')) {
        noteCount++
        requireValue(noteCount <= MAX_NOTES && n && fitsPitch(t, n.p), '音高或音符过多')
        const s = integer(n.s, 0, end - 1, '起始步')
        const d = integer(n.d, 1, end - s, '音长')
        requireValue(!isKit(t) || d === 1, '鼓点长度')
        for (let j = s; j < s + d; j++) {
          const key = n.p * 512 + j
          requireValue(!occupied.has(key), '同音重叠')
          occupied.add(key)
        }
        clip.notes.push({ s, p: n.p, d, v: integer(n.v, 1, 127, '力度') })
      }
      t.clips.push(clip)
    }
    project.tracks.push(t)
  }
  requireValue(project.tracks.length > 0, '至少需要一条音轨')
  return project
}
export function readProject(text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > MAX_FILE)
    throw Error('工程文件不能超过 12 MB')
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw Error('无法解析这个 JSON 文件')
  }
  return parseProject(data)
}

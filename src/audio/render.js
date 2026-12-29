import {
  STEPS,
  SAMPLE_LIMIT,
  SAMPLE_RATE,
  stepSeconds,
  playable,
  clamp,
  newTrack,
  newClip,
  addNote
} from '../model.js'
import { createMaster, makeMixer, score, scheduleRange } from './graph.js'
import { readWave } from './pcm.js'
import { encodePCM } from './voices.js'

export function exportPlan(project, { selection = 'song', tail = true, isolated = null, rate = 44100 } = {}) {
  const from = selection === 'loop' ? project.loop.from * STEPS : 0
  const to = (selection === 'loop' ? project.loop.to : project.bars) * STEPS
  const stepLen = stepSeconds(project.bpm)
  const solo = project.tracks.some((t) => t.solo)
  const played = project.tracks.filter((t) => t.vol > 0 && (isolated ? isolated === t.id : playable(t, solo)))
  const notes = score(project, played).filter((e) => e.step + e.duration > from && e.step < to)
  if (!notes.length || !project.master) throw Error('选区中没有可听的音符，请检查音轨和音量')
  const length = Math.ceil(rate * ((to - from) * stepLen + (tail ? 2.25 : 0)))
  return { from, to, rate, notes, length, stepLen }
}
export async function bounce(project, options = {}) {
  const { rate, length, from, to, notes, stepLen } = exportPlan(project, options)
  const ctx = new OfflineAudioContext(2, length, rate)
  const master = createMaster(ctx, project.master)
  const mixer = makeMixer(master, project, options)
  // Clip held notes to the requested region, then let the send effects ring.
  const events = notes.map((n) => ({ ...n, duration: Math.min(n.duration, to - n.step) }))
  scheduleRange(mixer, events, from, to, 0, stepLen, true)
  const time = length / rate
  master.bus.gain.setValueAtTime(1, Math.max(0, time - 0.025))
  master.bus.gain.linearRampToValueAtTime(0, time - 0.007)
  try {
    return await ctx.startRendering()
  } finally {
    mixer.destroy()
  }
}

export function wav(buffer, normalize = false) {
  const frames = buffer.length
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i))
  const count = channels.length
  const bytes = frames * count * 2
  const result = new Uint8Array(bytes + 44)
  const view = new DataView(result.buffer)
  function tag(n, text) {
    for (let i = 0; i < text.length; i++) result[n + i] = text.charCodeAt(i)
  }
  const u32 = (n, value) => view.setUint32(n, value, true)
  const u16 = (n, value) => view.setUint16(n, value, true)
  tag(0, 'RIFF')
  u32(4, 36 + bytes)
  tag(8, 'WAVE')
  tag(12, 'fmt ')
  u32(16, 16)
  u16(20, 1)
  u16(22, count)
  u32(24, buffer.sampleRate)
  u32(28, buffer.sampleRate * count * 2)
  u16(32, count * 2)
  u16(34, 16)
  tag(36, 'data')
  u32(40, bytes)
  let peak = 0
  for (const c of channels) for (let i = 0; i < c.length; i++) peak = Math.max(peak, Math.abs(c[i]))
  if (!Number.isFinite(peak)) throw Error('音频数据无效')
  if (peak < 1e-6) throw Object.assign(Error('未检测到可导出的音频'), { code: 'SILENT' })
  const volume = normalize ? 0.955 / peak : 1
  let at = 44
  for (let i = 0; i < frames; i++)
    for (let j = 0; j < count; j++) {
      view.setInt16(at, Math.round(clamp(channels[j][i] * volume, -1, 1) * 32767), true)
      at += 2
    }
  return result
}

export async function loadSample(file) {
  if (file.size > 15 * 1024 * 1024) throw Error('请选择 15 MB 以内的音频')
  const data = await file.arrayBuffer()
  let mono = readWave(data)
  if (!mono) {
    if (data.byteLength > 3 * 1024 * 1024) throw Error('请先将压缩音频截取至 12 秒以内，或换用 WAV')
    const ctx = new OfflineAudioContext(1, 1, SAMPLE_RATE)
    let audio
    try {
      audio = await ctx.decodeAudioData(data)
    } catch {
      throw Error('浏览器无法解码这份音频，请试试 PCM WAV')
    }
    if (audio.duration > SAMPLE_LIMIT + 0.02) throw Error('请选择 12 秒以内的音频片段')
    if (audio.duration < 0.01) throw Error('音频过短')
    const count = audio.numberOfChannels
    mono = new Float32Array(audio.length)
    for (let c = 0; c < count; c++) {
      const data = audio.getChannelData(c)
      for (let i = 0; i < mono.length; i++) mono[i] += data[i] / count
    }
  }
  mono = mono.subarray(0, SAMPLE_RATE * SAMPLE_LIMIT)
  let peak = 0
  for (let i = 0; i < mono.length; i++) peak = Math.max(peak, Math.abs(mono[i]))
  if (peak < 1e-4 || !Number.isFinite(peak)) throw Error('没有检测到可用的声音')
  for (let i = 0; i < mono.length; i++) mono[i] *= 0.91 / peak
  const name =
    file.name
      .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '')
      .trim()
      .slice(0, 80)
      .trim() || '本地音频'
  return { name, pcm: encodePCM(mono), from: 0, to: mono.length, reverse: false }
}

export function sampleTrack(sample, project, bar) {
  const t = newTrack(
    'sample',
    project.tracks.length % 10,
    sample.name.replace(/\.[^.]+$/, '').slice(0, 20) || '采样'
  )
  t.sample = sample
  t.space = 0
  t.tone = 100
  const d = Math.ceil((sample.to - sample.from) / SAMPLE_RATE / stepSeconds(project.bpm))
  const bars = Math.min(project.bars, 16, Math.ceil(d / STEPS))
  const c = newClip(Math.min(bar, project.bars - bars), bars, t.name)
  addNote(c, 0, 60, d, 112)
  t.clips.push(c)
  return t
}

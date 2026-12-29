import { VOICES, STEPS, stepSeconds, clamp, isKit } from '../model.js'
import { createMaster, makeMixer, score, scheduleRange, playClick, releaseVoice, readLevel } from './graph.js'

export function wrap(step, bars, loop) {
  if (!loop.on) return clamp(step, 0, bars * STEPS)
  const a = loop.from * STEPS,
    b = loop.to * STEPS
  return step >= b ? a + ((step - b) % (b - a)) : Math.max(0, step)
}

// Content edits can replace future note events without restarting the clock.
// Keep a lightweight snapshot of graph topology. The editor mutates voices
// in place, but replaces sample and automation data at commit boundaries.
function topology(p) {
  const rows = p.tracks.map((t) => ({ id: t.id, voice: t.voice, sample: t.sample, lanes: t.automation }))
  const bpm = p.bpm
  return (next) =>
    next.bpm === bpm &&
    next.tracks.length === rows.length &&
    rows.every((row, i) => {
      const t = next.tracks[i]
      return row.id === t.id && row.voice === t.voice && row.sample === t.sample && row.lanes === t.automation
    })
}

export class Transport {
  playing = false
  pending = false
  metronome = false
  paused = 0
  request = 0
  voices = new Map()
  clicks = new Set()
  meters = {
    analyser: null,
    spectrum: new Uint8Array(1024),
    waveform: new Uint8Array(2048).fill(128),
    samplesL: new Float32Array(1024),
    samplesR: new Float32Array(1024),
    peak: 0,
    left: 0,
    right: 0,
    levels: []
  }
  tmp = new Float32Array(1024)
  constructor(getProject, notify) {
    this.project = getProject
    this.notify = notify
  }
  async ready() {
    if (!this.ctx || this.ctx.state === 'closed') {
      const Context = window.AudioContext || window.webkitAudioContext
      if (!Context) throw Error('当前浏览器不支持 Web Audio')
      const ctx = (this.ctx = new Context({ latencyHint: 'interactive' }))
      this.master = createMaster(ctx, this.project().master, true)
      ctx.addEventListener('statechange', () => {
        if (ctx.state !== 'running' && this.playing) this.pause()
      })
      this.meters.analyser = this.master.analyser
    }
    if (this.ctx.state !== 'running') await this.ctx.resume()
    if (this.ctx.state !== 'running') throw Error('点击页面启用声音')
    return this.ctx
  }
  get step() {
    if (!this.playing) return this.paused
    return wrap(
      this.anchor + Math.max(0, this.ctx.currentTime - this.t0) / this.interval,
      this.bars,
      this.loop
    )
  }
  updateScore() {
    if (this.playing) this.events = score(this.project())
  }
  syncMix() {
    const p = this.project()
    this.master?.volume(p.master)
    this.mix?.setMix(p)
    this.preview?.setMix(p)
  }
  reconcile() {
    const p = this.project()
    if (this.preview && !this.previewFits(p)) this.clearPreview()
    if (this.playing) {
      const loop = this.loop
      if (
        this.mixFits(p) &&
        this.bars === p.bars &&
        loop.on === p.loop.on &&
        loop.from === p.loop.from &&
        loop.to === p.loop.to
      ) {
        this.updateScore()
      } else this.begin(this.step)
    } else this.paused = clamp(this.paused, 0, p.bars * STEPS - 0.001)
    this.syncMix()
  }
  refresh({ keepKeys = false } = {}) {
    const step = this.step
    if (!keepKeys) this.clearPreview()
    const p = this.project()
    this.master?.volume(p.master)
    if (this.playing) this.begin(step)
    else this.paused = Math.min(step, p.bars * STEPS - 0.001)
  }
  async play() {
    if (this.playing || this.pending) return
    const key = ++this.request
    this.pending = true
    try {
      await this.ready()
      if (this.request !== key) return
      this.begin(this.paused)
    } finally {
      if (this.request === key) this.pending = false
    }
  }
  toggle() {
    if (this.playing || this.pending) {
      this.pause()
      return Promise.resolve()
    }
    return this.play()
  }
  begin(start) {
    const p = this.project()
    this.disconnect()
    this.events = score(p)
    this.bars = p.bars
    this.loop = { ...p.loop }
    this.interval = stepSeconds(p.bpm)
    this.mixFits = topology(p)
    this.mix = makeMixer(this.master, p, { live: true })
    this.anchor =
      start >= p.bars * STEPS ? (p.loop.on ? p.loop.from * STEPS : 0) : wrap(start, this.bars, this.loop)
    this.t0 = this.ctx.currentTime + 0.025
    this.frontier = this.anchor
    this.playing = true
    this.pump()
    this.timer = setInterval(() => this.pump(), 25)
    this.notify?.()
  }
  pump() {
    if (!this.playing) return
    const now = this.ctx.currentTime
    const current = this.anchor + (now - this.t0) / this.interval
    const end = this.loop.on ? Infinity : this.bars * STEPS
    if (current >= end) {
      this.paused = 0
      this.playing = false
      clearInterval(this.timer)
      const last = this.mix
      setTimeout(() => {
        if (last === this.mix) {
          this.mix = null
          last.release()
        }
      }, 2200)
      this.notify?.()
      return
    }
    // Recover from suspended tabs by resuming long notes in place. Never play
    // a queue of late attacks back-to-back after the main thread wakes up.
    let resume = this.frontier === this.anchor
    if (current - this.frontier > 0.022 / this.interval) {
      this.frontier = current
      resume = true
    }
    const horizon = Math.min(end, current + 0.165 / this.interval)
    while (this.frontier < horizon - 1e-6) {
      const begin = wrap(this.frontier, this.bars, this.loop)
      const until = this.loop.on ? this.loop.to * STEPS : end
      const span = Math.min(until - begin, horizon - this.frontier)
      if (span < 1e-7) {
        this.frontier += 1e-7
        continue
      }
      const time = this.t0 + (this.frontier - this.anchor) * this.interval
      scheduleRange(this.mix, this.events, begin, begin + span, time, this.interval, resume)
      if (this.metronome)
        for (let k = Math.ceil((begin - 1e-6) / 4) * 4; k < begin + span - 1e-6; k += 4) {
          const click = playClick(this.mixMaster(), time + (k - begin) * this.interval, k % STEPS === 0)
          this.clicks.add(click)
          click.onended = () => this.clicks.delete(click)
        }
      this.frontier += span
      resume = false
    }
  }
  mixMaster() {
    return { ctx: this.ctx, bus: this.mix.bus }
  }
  setMetronome(value) {
    this.metronome = value
    if (!value) for (const node of this.clicks) node.stop()
  }
  disconnect() {
    clearInterval(this.timer)
    this.mix?.release()
    this.mix = null
    this.mixFits = null
    for (const osc of this.clicks) osc.stop()
    this.clicks.clear()
  }
  pause() {
    ++this.request
    this.pending = false
    this.paused = this.step
    this.playing = false
    this.disconnect()
    this.releaseKeys()
    this.notify?.()
  }
  stop() {
    this.pause()
    this.paused = 0
    this.clearPreview()
    this.notify?.()
  }
  seek(step) {
    if (!Number.isFinite(step)) return
    const p = this.project()
    step = clamp(step, 0, p.bars * STEPS - 0.0001)
    if (this.playing) this.begin(step)
    else this.paused = step
    this.notify?.()
  }
  patchGeneration = 0
  clearPatch() {
    this.patch?.release()
    this.patch = null
    this.patchGeneration++
  }
  async previewInstrument(t) {
    this.clearPatch()
    const request = this.patchGeneration
    await this.ready()
    if (request !== this.patchGeneration) return
    const p = this.project()
    const mixer = (this.patch = makeMixer(this.master, { ...p, tracks: [t] }, { live: true, isolated: t.id }))
    const list = isKit(t) ? [36, 42, 38, 46] : [VOICES[t.voice][3]]
    for (const [index, pitch] of list.entries()) {
      mixer.start(
        {
          tid: t.id,
          p: pitch,
          v: 95,
          duration: t.voice === 'sample' ? 12 : t.voice === 'swell' ? 1.75 : 0.57
        },
        this.ctx.currentTime + 0.01 + index * 0.135,
        1
      )
    }
  }
  async audition(track, pitch, velocity = 100, key, steps) {
    const token = {}
    if (key) {
      this.releaseKey(key)
      this.voices.set(key, token)
    }
    const generation = this.previewId
    await this.ready()
    if (generation !== this.previewId || (key && this.voices.get(key) !== token)) return
    const p = this.project()
    if (!p.tracks.includes(track)) return
    if (!this.preview) {
      this.previewFits = topology(p)
      this.preview = makeMixer(this.master, p, { live: true })
    }
    const sec = stepSeconds(p.bpm)
    const duration = steps ?? (key ? 12 / sec : 2)
    token.source = this.preview.start(
      { p: pitch, v: velocity, tid: track.id, duration },
      this.ctx.currentTime + 0.006,
      sec
    )
    token.oneShot = isKit(track)
  }
  previewId = 0
  releaseKey(key) {
    const voice = this.voices.get(key)
    if (!voice) return
    this.voices.delete(key)
    if (voice.source && !voice.oneShot) releaseVoice(this.ctx, voice.source)
  }
  releaseKeys() {
    for (const key of this.voices.keys()) this.releaseKey(key)
  }
  clearPreview() {
    this.previewId++
    this.releaseKeys()
    this.preview?.release()
    this.preview = null
    this.previewFits = null
  }
  readAudio() {
    const out = this.meters
    const tracks = this.project().tracks
    out.levels.length = tracks.length
    if (out.analyser && this.ctx.state === 'running') {
      const m = this.master
      out.analyser.getByteFrequencyData(out.spectrum)
      out.analyser.getByteTimeDomainData(out.waveform)
      out.left = readLevel(m.left, out.samplesL)
      out.right = readLevel(m.right, out.samplesR)
      out.peak = Math.max(out.left, out.right)
      for (let i = 0; i < tracks.length; i++) {
        const id = tracks[i].id
        out.levels[i] = Math.max(
          readLevel(this.mix?.strips.get(id)?.meter, this.tmp),
          readLevel(this.preview?.strips.get(id)?.meter, this.tmp)
        )
      }
    } else {
      out.spectrum.fill(0)
      out.waveform.fill(128)
      out.samplesL.fill(0)
      out.samplesR.fill(0)
      out.levels.fill(0)
      out.peak = out.left = out.right = 0
    }
    return out
  }
}

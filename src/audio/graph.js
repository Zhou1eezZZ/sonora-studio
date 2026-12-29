import { STEPS, stepSeconds, clamp, playable } from '../model.js'
import { rng, startVoice } from './voices.js'
import { after, curveAt } from '../curves.js'

// Delay odd sixteenths while the following strong beat remains on the grid.
export const swung = (step, swing) => step + (step % 2 === 1 ? swing / 100 : 0)
export function score(project, tracks = project.tracks) {
  const rows = []
  for (const t of tracks)
    for (const c of t.clips)
      for (const n of c.notes) {
        const pos = c.start * STEPS + n.s
        const step = swung(pos, project.swing)
        const finish = swung(pos + n.d, project.swing)
        rows.push({ tid: t.id, step, duration: finish - step, p: n.p, v: n.v })
      }
  return rows.sort((a, b) => a.step - b.step || a.p - b.p)
}
function gain(ctx, value) {
  const node = ctx.createGain()
  node.gain.value = value
  return node
}
function set(param, value, ctx, smooth) {
  if (smooth) param.setTargetAtTime(value, ctx.currentTime, 0.012)
  else param.value = value
}
const curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh(((i - 1024) / 1024) * 1.24) * 0.969)
export function createMaster(ctx, volume, live = false) {
  const bus = gain(ctx, 1)
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -13
  comp.knee.value = 9
  comp.ratio.value = 3
  comp.attack.value = 0.004
  comp.release.value = 0.16
  const fader = gain(ctx, 1)
  const safe = ctx.createWaveShaper()
  safe.curve = curve
  bus.connect(comp).connect(fader).connect(safe)
  const level = (value) => 1.44 * (value / 100) ** 1.15
  fader.gain.value = level(volume)
  let analyser = null,
    left = null,
    right = null
  if (live) {
    analyser = ctx.createAnalyser()
    analyser.fftSize = 2048
    analyser.smoothingTimeConstant = 0.74
    safe.connect(analyser).connect(ctx.destination)
    const sides = ctx.createChannelSplitter(2)
    safe.connect(sides)
    left = ctx.createAnalyser()
    right = ctx.createAnalyser()
    left.fftSize = right.fftSize = 1024
    sides.connect(left, 0)
    sides.connect(right, 1)
  } else safe.connect(ctx.destination)
  return { ctx, bus, analyser, left, right, volume: (v) => set(fader.gain, level(v), ctx, true) }
}

const impulses = new Map()
function impulse(ctx) {
  const rate = ctx.sampleRate
  if (impulses.has(rate)) return impulses.get(rate)
  const buffer = ctx.createBuffer(2, Math.round(rate * 1.92), rate)
  const rand = rng(556334)
  for (let i = 0; i < 2; i++) {
    const data = buffer.getChannelData(i)
    let diff = 0
    for (let j = 0; j < data.length; j++) {
      diff += (rand() - diff) * 0.56
      const t = j / rate
      data[j] = j < rate * 0.012 ? 0 : diff * Math.exp(-t * 3.71) * Math.min(1, t * 35)
    }
  }
  impulses.set(rate, buffer)
  return buffer
}

// Schedule each continuous lane in the same audio clock as the notes.
// Adjacent lookahead windows share a ramp endpoint. Only seek / loop
// discontinuities need a fresh initial value.
export function automateLane({ key, points, param, limit, through }, from, to, time, stepLen) {
  const level = key === 'level'
  const map = (v) => (level ? v * 0.01 : Math.min(limit, 95 * 2 ** (v * 0.0775)))
  const ramp = level ? 'linearRampToValueAtTime' : 'exponentialRampToValueAtTime'
  if (through == null || Math.abs(through - from) > 1e-5) {
    const value = map(curveAt(points, from))
    if (through == null) param.setValueAtTime(value, time)
    else param[ramp](value, time + Math.min(0.004, (to - from) * stepLen * 0.25))
  }
  for (let i = after(points, from); i < points.length && points[i].s < to; i++) {
    param[ramp](map(points[i].v), time + (points[i].s - from) * stepLen)
  }
  param[ramp](map(curveAt(points, to)), time + (to - from) * stepLen)
}

export function makeMixer(master, project, { live = false, isolated } = {}) {
  const { ctx } = master
  const bus = gain(ctx, 1)
  bus.connect(master.bus)
  const verb = ctx.createConvolver()
  verb.buffer = impulse(ctx)
  verb.connect(gain(ctx, 1.35)).connect(bus)
  const echo = ctx.createDelay(2)
  echo.delayTime.value = stepSeconds(project.bpm) * 3
  const low = ctx.createBiquadFilter()
  low.type = 'lowpass'
  low.frequency.value = 4000
  echo.connect(low)
  low.connect(gain(ctx, 0.32)).connect(echo)
  low.connect(bus)
  const strips = new Map()
  const lanes = []
  function automate(from, to, time, stepLen) {
    for (const lane of lanes) {
      automateLane(lane, from, to, time, stepLen)
      lane.through = to
    }
  }
  for (const t of project.tracks) {
    const input = ctx.createBiquadFilter()
    input.type = 'lowpass'
    input.Q.value = -1
    const pan = ctx.createStereoPanner()
    const fader = gain(ctx, 0)
    const send = gain(ctx, 0)
    const room = gain(ctx, 0)
    let chain = input
    for (const [key, lane] of Object.entries(t.automation || {})) {
      if (!lane.enabled || !lane.points.length) continue
      const limit = ctx.sampleRate * 0.465
      const node = key === 'level' ? gain(ctx, 1) : ctx.createBiquadFilter()
      const param = key === 'level' ? node.gain : node.frequency
      if (key === 'filter') {
        node.type = 'lowpass'
        node.frequency.value = limit
        node.Q.value = -1
      }
      lanes.push({ key, points: lane.points, node, param, limit })
      chain = chain.connect(node)
    }
    chain.connect(pan).connect(fader)
    let meter
    if (live) {
      meter = ctx.createAnalyser()
      meter.fftSize = 1024
      fader.connect(meter).connect(bus)
    } else fader.connect(bus)
    fader.connect(send).connect(echo)
    fader.connect(room).connect(verb)
    strips.set(t.id, { input, pan, fader, send, room, meter, track: t })
  }
  function setMix(p, smooth = true) {
    const anySolo = p.tracks.some((t) => t.solo)
    for (const track of p.tracks) {
      const strip = strips.get(track.id)
      if (!strip) continue
      strip.track = track
      const audible = isolated ? isolated === track.id : playable(track, anySolo)
      set(strip.fader.gain, audible ? (track.vol / 100) ** 1.55 : 0, ctx, smooth)
      set(strip.pan.pan, track.pan / 100, ctx, smooth)
      set(
        strip.input.frequency,
        Math.min(ctx.sampleRate * 0.465, 130 * 2 ** (track.tone * 0.072)),
        ctx,
        smooth
      )
      set(strip.room.gain, (track.space / 100) * 0.9, ctx, smooth)
      set(strip.send.gain, (track.delay / 100) * 0.65, ctx, smooth)
    }
  }
  setMix(project, false)
  const sources = new Set()
  let disposed = false
  function start(evt, when, stepLen, offset = 0) {
    const strip = strips.get(evt.tid)
    if (!strip || disposed || (isolated && isolated !== evt.tid)) return
    const node = startVoice(
      ctx,
      strip.track,
      evt,
      strip.input,
      when,
      Math.max(0.025, evt.duration * stepLen),
      offset
    )
    if (live && node) {
      node.when = when
      sources.add(node)
      node.src.onended = () => {
        sources.delete(node)
        node.src.disconnect()
        node.env.disconnect()
      }
    }
    return node
  }
  function destroy() {
    if (disposed) return
    disposed = true
    for (const n of sources) {
      try {
        n.src.stop()
      } catch {
        /* already ended */
      }
      n.src.disconnect()
      n.env.disconnect()
    }
    sources.clear()
    for (const lane of lanes) lane.node.disconnect()
    echo.disconnect()
    low.disconnect()
    verb.disconnect()
    for (const strip of strips.values()) {
      for (const key of ['input', 'pan', 'fader', 'meter', 'send', 'room']) strip[key]?.disconnect()
    }
    bus.disconnect()
  }
  function release() {
    if (disposed) return
    const now = ctx.currentTime
    bus.gain.setTargetAtTime(0, now, 0.004)
    for (const node of sources) if (node.when > now) node.src.stop(now)
    setTimeout(destroy, 45)
  }
  return { strips, setMix, bus, start, destroy, release, automate }
}

export function scheduleRange(mixer, events, from, to, time, stepLen, resume = false) {
  mixer.automate?.(from, to, time, stepLen)
  for (const evt of events) {
    if (evt.step >= to - 1e-6) break
    if (evt.step >= from - 1e-6) {
      mixer.start(evt, time + Math.max(0, evt.step - from) * stepLen, stepLen)
    } else if (resume && evt.step + evt.duration > from && evt.duration > 1) {
      mixer.start(evt, time, stepLen, (from - evt.step) * stepLen)
    }
  }
}

export function playClick(master, when, accent) {
  const { ctx } = master
  const osc = ctx.createOscillator()
  const env = gain(ctx, 0.00001)
  osc.frequency.value = accent ? 1570 : 1010
  env.gain.setValueAtTime(0, when)
  env.gain.linearRampToValueAtTime(accent ? 0.138 : 0.087, when + 0.002)
  env.gain.exponentialRampToValueAtTime(0.00001, when + 0.041)
  osc.connect(env).connect(master.bus)
  osc.start(when)
  osc.stop(when + 0.044)
  return osc
}

export function releaseVoice(ctx, node) {
  if (!node) return
  const t = ctx.currentTime
  if (node.end <= t) return
  const v = node.env.gain
  if (typeof v.cancelAndHoldAtTime === 'function') v.cancelAndHoldAtTime(t)
  else {
    const level = v.value
    v.cancelScheduledValues(t)
    v.setValueAtTime(level, t)
  }
  v.setTargetAtTime(0, t, 0.012)
  node.src.stop(t + 0.073)
}
export function readLevel(analyser, temp) {
  if (!analyser) return 0
  analyser.getFloatTimeDomainData(temp)
  let peak = 0
  for (let i = 0; i < temp.length; i++) peak = Math.max(peak, Math.abs(temp[i]))
  return clamp(peak, 0, 1)
}

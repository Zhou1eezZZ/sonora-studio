import { bounce, exportPlan } from '../audio/render.js'
import { webgl } from './gl.js'
import { raster } from './canvas.js'
import { palettes, scenes, clamp, spectrum, rgb } from './signal.js'
import { inspectAudio } from './analysis.js'
import { movieFile } from './mp4.js'

import { fps, rate, audioConfig, supportedShapes, videoConfig } from './codecs.js'
export { supportedShapes, sizes } from './codecs.js'
const pause = () => new Promise((resolve) => setTimeout(resolve, 0))
const stamp = (i, scale) => Math.round((1000000 * i) / scale)
const close = (codec) => {
  if (codec && codec.state !== 'closed') codec.close()
}
const swatches = palettes.map((p) => p.slice(1).map(rgb))
const reason = '本机编码器不可用，可改用舞台录像'
function feed(encoder, data, n, offset) {
  const frame = new AudioData({
    format: 'f32-planar',
    numberOfFrames: n,
    numberOfChannels: 2,
    sampleRate: rate,
    timestamp: stamp(offset, rate),
    data
  })
  try {
    encoder.encode(frame)
  } finally {
    frame.close()
  }
}

async function flushCodec(encoder, signal) {
  signal?.throwIfAborted()
  let timer, abort
  try {
    await Promise.race([
      encoder.flush(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error('设备编码超时，请重试')), 25000)
        abort = () => reject(signal.reason)
        signal?.addEventListener('abort', abort, { once: true })
      })
    ])
  } finally {
    clearTimeout(timer)
    if (abort) signal?.removeEventListener('abort', abort)
  }
}
// Apple and other AAC encoders add different numbers of priming samples.
// Measure an isolated in-memory impulse. Only the actual mix is muxed.
async function priming(signal) {
  let encoder,
    decoder,
    at = 0,
    amplitude = 0,
    arrival = 0,
    failed = false
  const error = () => (failed = true)
  try {
    const chunks = []
    let config
    encoder = new AudioEncoder({
      error,
      output: (chunk, meta) => {
        if (meta?.decoderConfig) config = meta.decoderConfig
        chunks.push(chunk)
      }
    })
    encoder.configure(audioConfig)
    const probe = new Float32Array(8192)
    probe[1024] = probe[5120] = 0.8
    feed(encoder, probe, 4096, 0)
    await flushCodec(encoder, signal)
    if (!config || !chunks.length || failed) return null
    decoder = new AudioDecoder({
      error,
      output: (frame) => {
        try {
          const data = new Float32Array(frame.numberOfFrames)
          frame.copyTo(data, { format: 'f32-planar', planeIndex: 0 })
          for (const v of data) {
            if (Math.abs(v) > amplitude) {
              arrival = at
              amplitude = Math.abs(v)
            }
            at++
          }
        } catch {
          failed = true
        } finally {
          frame.close()
        }
      }
    })
    decoder.configure(config)
    for (const chunk of chunks) decoder.decode(chunk)
    await flushCodec(decoder, signal)
    const offset = arrival - 1024
    return !failed && amplitude > 0.005 && offset >= 0 && offset <= 4096 ? offset : null
  } catch {
    return null
  } finally {
    close(encoder)
    close(decoder)
  }
}

function codec(Encoder, config, stream, signal) {
  let fault,
    total = 0
  function output(chunk, meta) {
    if (fault || signal?.aborted) return
    if ((total += chunk.byteLength) > 160 * 1024 * 1024) {
      fault = Error('成片过大，请缩短选区')
      return
    }
    if (meta?.decoderConfig?.description) {
      const data = new Uint8Array(meta.decoderConfig.description)
      if (
        stream.config &&
        (data.length !== stream.config.length || data.some((b, i) => b !== stream.config[i]))
      ) {
        fault = Error('设备编码格式发生了变化，请重新生成')
        return
      }
      stream.config = data.slice()
    }
    const bytes = new Uint8Array(chunk.byteLength)
    chunk.copyTo(bytes)
    stream.frames.push({ bytes, key: chunk.type === 'key', time: chunk.timestamp })
  }
  const encoder = new Encoder({ error: () => (fault = Error(reason)), output })
  try {
    encoder.configure(config)
  } catch {
    close(encoder)
    throw Error(reason)
  }
  const check = () => {
    signal?.throwIfAborted()
    if (fault) throw fault
  }
  async function drain() {
    check()
    if (encoder.encodeQueueSize <= 4) return
    const end = performance.now() + 15000
    while (encoder.encodeQueueSize > 2) {
      await pause()
      check()
      if (performance.now() > end) throw Error('设备编码超时，请缩短选区或降低分辨率')
    }
  }
  async function flush() {
    check()
    await flushCodec(encoder, signal)
    check()
  }
  return { encoder, check, drain, flush, close: () => close(encoder) }
}

async function audioTrack(buffer, signal, progress) {
  const result = { id: 2, rate, delta: 1024, frames: [] }
  const left = buffer.getChannelData(0),
    right = buffer.getChannelData(1)
  const offset = await priming(signal)
  signal?.throwIfAborted()
  const job = codec(AudioEncoder, audioConfig, result, signal)
  try {
    for (let i = 0; i < buffer.length; i += 4096) {
      await job.drain()
      const n = Math.min(4096, buffer.length - i)
      const data = new Float32Array(2 * n)
      data.set(left.subarray(i, i + n))
      data.set(right.subarray(i, i + n), n)
      feed(job.encoder, data, n, i)
      if (i % 32768 === 0) progress(0.05 + (0.09 * i) / buffer.length)
    }
    await job.flush()
    const extra = result.frames.length * 1024 - buffer.length
    if (extra < 0) throw Error('未能完整编码音乐，请重试')
    result.skip = Math.min(extra, offset ?? (extra >= 2112 ? 2112 : extra >= 1024 ? 1024 : 0))
    return result
  } finally {
    job.close()
  }
}

function drawingSurface(width, height) {
  let canvas = document.createElement('canvas')
  let renderer
  try {
    renderer = webgl(canvas)
    renderer.resize(width, height)
  } catch {
    renderer?.dispose()
    canvas = document.createElement('canvas')
    renderer = raster(canvas)
    renderer.resize(width, height)
  }
  const gl = renderer.kind === 'webgl2' ? canvas.getContext('webgl2') : null
  return {
    canvas,
    render(draw) {
      if (gl?.isContextLost()) throw Error('图形设备连接中断，请重试')
      renderer.render(draw)
    },
    dispose() {
      renderer.dispose()
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.width = canvas.height = 1
    }
  }
}

export function visualPlan(project, selection, settings, cues) {
  let scene = settings.scene,
    color = settings.colors[scene]
  const loop = selection === 'loop'
  const from = loop ? project.loop.from : 0
  const to = loop ? project.loop.to : project.bars
  const plan = []
  for (let bar = 0; bar < to; bar++) {
    if (cues[bar]) ({ scene, color } = cues[bar])
    else if (!cues.length && settings.auto && bar > from && (bar - from) % settings.interval === 0) {
      scene = (scene + 1) % scenes.length
      color = settings.colors[scene]
    }
    if (bar >= from) plan.push({ scene, color })
  }
  return plan
}

function buildFrames(buffer, project, plan, settings, width, height) {
  const meter = spectrum(),
    probe = inspectAudio(buffer)
  let elapsed = 1.84,
    ink,
    previous,
    changed = -1,
    scene = -1,
    crossfade = false
  const dt = 1 / fps
  return (time) => {
    const item = plan[Math.min(plan.length - 1, Math.floor((time * project.bpm) / 240))]
    const next = swatches[item.color]
    if (scene !== item.scene || next !== ink) {
      crossfade = scene !== item.scene
      previous = ink || next
      ink = next
      changed = scene === -1 ? -1 : time
      scene = item.scene
    }
    const hit = meter.sample(probe(time), dt, time, settings.gain / 100)
    elapsed += ((dt * settings.speed) / 100) * (project.bpm / 112) * (0.78 + 0.31 * meter.levels[1])
    const p = clamp((time - changed) / 0.47)
    const mix = p * p * (3 - 2 * p)
    const colors =
      previous === ink || mix === 1
        ? ink
        : ink.map((c, i) => c.map((v, j) => v * mix + previous[i][j] * (1 - mix)))
    return {
      table: meter.data,
      bands: meter.levels,
      t: elapsed,
      hit,
      scene,
      colors,
      zoom: (settings.zoom / 100) * (width < height ? 1.04 : 0.92),
      bloom: settings.glow / 100,
      transition: crossfade ? mix : 1,
      impulse: [0, 0, 0, 0],
      view: [0, 0, 0, 0]
    }
  }
}

async function videoTrack(buffer, project, plan, settings, shape, signal, progress, tail) {
  const config = videoConfig(shape)
  const { width, height } = config
  const out = { id: 1, width, height, rate: 90000, delta: 90000 / fps, frames: [] }
  const frameCount = Math.ceil(buffer.duration * fps)
  const frameAt = buildFrames(buffer, project, plan, settings, width, height)
  const job = codec(VideoEncoder, config, out, signal)
  let surface
  try {
    surface = drawingSurface(width, height)
    let last = performance.now()
    for (let i = 0; i < frameCount; i++) {
      await job.drain()
      const draw = frameAt(i / fps)
      if (tail) {
        const remaining = clamp((frameCount - i - 1) / fps / 1.04)
        draw.opacity = remaining * remaining * (3 - 2 * remaining)
      }
      surface.render(draw)
      const timestamp = stamp(i, fps)
      const frame = new VideoFrame(surface.canvas, { timestamp, duration: stamp(i + 1, fps) - timestamp })
      try {
        job.encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 })
      } finally {
        frame.close()
      }
      if (i % 8 === 0 || performance.now() - last > 55) {
        progress(0.14 + (0.84 * (i + 1)) / frameCount)
        await pause()
        last = performance.now()
      }
    }
    await job.flush()
    if (out.frames.length !== frameCount || out.frames.some((f, i) => Math.abs(f.time - stamp(i, fps)) > 2)) {
      throw Error('设备返回的帧序不完整，请降低分辨率或改用舞台录像')
    }
    return out
  } finally {
    job.close()
    surface?.dispose()
  }
}

export async function renderMovie(
  project,
  settings,
  { cues = [], shape = 'wide', selection = 'song', tail = true, signal, progress = () => {} } = {}
) {
  signal?.throwIfAborted()
  const options = { selection, tail, rate }
  const { length } = exportPlan(project, options)
  const limit = shape === 'full' ? 110 : 180
  if (length > rate * limit) throw Error('此画幅最多支持 ' + limit + ' 秒，请缩短循环区或选择其他画幅')
  if (!(await supportedShapes()).includes(shape)) throw Error(reason)
  signal?.throwIfAborted()
  const plan = visualPlan(project, selection, settings, cues)
  progress(0.02)
  const buffer = await bounce(project, options)
  signal?.throwIfAborted()
  progress(0.05)
  const audio = await audioTrack(buffer, signal, progress)
  const video = await videoTrack(buffer, project, plan, settings, shape, signal, progress, tail)
  signal?.throwIfAborted()
  const blob = movieFile(video, audio, buffer.duration)
  progress(1)
  return blob
}

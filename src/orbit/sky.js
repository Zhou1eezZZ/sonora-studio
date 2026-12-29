import { spring } from 'grow-motion/physics'
import { rng } from '../audio/voices.js'
import { lanes, head, audible } from './score.js'
const turn = 2 * Math.PI
const crop = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const frac = (v) => v - Math.floor(v)
function disk(ctx, x, y, r, color) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, turn)
  ctx.fillStyle = color
  ctx.fill()
}
function haze(ctx, x, y, r, color) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r)
  glow.addColorStop(0, color + 'cc')
  glow.addColorStop(0.19, color + '6e')
  glow.addColorStop(0.53, color + '17')
  glow.addColorStop(1, color + '00')
  disk(ctx, x, y, r, glow)
}
function surface(w, h = w) {
  const c = document.createElement('canvas')
  c.width = Math.ceil(w)
  c.height = Math.ceil(h)
  return c
}
function field(seed) {
  const random = rng(seed)
  const values = Float32Array.from({ length: 256 ** 2 }, () => random() * 0.5 + 0.5)
  const read = (x, y) => values[(x & 255) + (y & 255) * 256]
  const smooth = (v) => v * v * (3 - 2 * v)
  return (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = smooth(frac(x)),
      v = smooth(frac(y))
    return (
      ((1 - u) * read(i, j) + u * read(i + 1, j)) * (1 - v) +
      ((1 - u) * read(i, j + 1) + u * read(i + 1, j + 1)) * v
    )
  }
}
// A procedurally shaded stellar disc. Reuse the surface texture and keep
// the animated corona separate so the static reduced-motion view costs no frames.
function sun() {
  const m = 92,
    c = surface(m * 2),
    ctx = c.getContext('2d')
  const img = ctx.createImageData(c.width, c.height)
  const sample = field(372)
  for (let j = -m; j < m; j++)
    for (let i = -m; i < m; i++) {
      const x = i / m,
        y = j / m
      const r = Math.hypot(x, y)
      if (r > 1) continue
      const z = Math.sqrt(1 - r * r)
      const a = x * 4 + z * 1.7,
        b = y * 4 - z
      const w = sample(a + sample(b, a), b + sample(a, b))
      const cells =
        0.46 * sample(a * 5 + w, b * 5 + w) + 0.34 * sample(a * 13, b * 13) + 0.2 * sample(a * 27, b * 27)
      const light = crop(0.6 * z + 0.32 * w + 1.2 * (cells - 0.38) + 0.16)
      const offset = (i + m + (j + m) * m * 2) * 4
      img.data[offset] = 255
      img.data[offset + 1] = 68 + 181 * light
      img.data[offset + 2] = 28 + 187 * light * light
      img.data[offset + 3] = 255 * crop((1 - r) * m)
    }
  ctx.putImageData(img, 0, 0)
  return c
}
function sky(width, height, scale) {
  const c = surface(width * scale, height * scale),
    ctx = c.getContext('2d')
  const small = surface(360, Math.round((360 * height) / width))
  const g = small.getContext('2d')
  const pixels = g.createImageData(small.width, small.height)
  const noise = field(1957)
  const rand = rng(92830)
  const unit = () => rand() * 0.5 + 0.5
  const mist = (x, y) => {
    const warp = noise(x * 3 + 12, y * 3) * 0.34
    const v = y - warp + x * 0.27
    const n =
      noise(x * 5, v * 5) * 0.46 +
      noise(x * 13, v * 13) * 0.32 +
      noise(x * 28, v * 28) * 0.15 +
      noise(x * 95, y * 95) * 0.07
    return crop((n - 0.26) * 1.45) * Math.exp(-Math.abs(v - 0.49) * 4.3)
  }
  for (let y = 0; y < small.height; y++)
    for (let x = 0; x < small.width; x++) {
      const u = x / small.width,
        v = y / small.height
      const k = 4 * (x + y * small.width)
      const center = Math.exp(-2.5 * ((u - 0.5) ** 2 + (v - 0.5) ** 2))
      const gas = mist(u, v) * (1.4 + rand() * 0.19)
      const cool = crop((u - 0.29) * 2.4)
      const grain = rand() * 1.7
      pixels.data[k] = 5 + 8 * center + gas * (33 + cool * 14) + grain
      pixels.data[k + 1] = 6 + 8 * center + gas * (32 - cool * 18) + grain
      pixels.data[k + 2] = 16 + 15 * center + gas * 71 + grain
      pixels.data[k + 3] = 255
    }
  g.putImageData(pixels, 0, 0)
  ctx.drawImage(small, 0, 0, c.width, c.height)
  ctx.scale(scale, scale)
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 2800; i++) {
    const x = unit() * width,
      y = unit() * height
    const strength = unit() ** 9
    const r = 0.28 + 0.64 * strength
    ctx.globalAlpha = 0.18 + strength * 0.67
    const tone = ['#9cc7ff', '#d4d1ff', '#ffe8c9'][i % 3]
    disk(ctx, x, y, r, tone)
    if (strength > 0.965) {
      ctx.globalAlpha *= 0.58
      haze(ctx, x, y, r * 6, tone)
    }
  }
  ctx.globalAlpha = 0.24
  for (let j = 0; j < 780; j++) {
    const x = unit(),
      y = 0.22 + 0.66 * (1 - x) + rand() * 0.17
    disk(ctx, x * width, y * height, unit() * 0.6, '#bdc5ff')
  }
  return c
}
export function mapOrbit(width, height) {
  const size = Math.min(width * 0.456, height * 0.589)
  const squeeze = crop((0.437 * height) / size, 0.43, 0.9)
  const roll = -0.17,
    cos = Math.cos(roll),
    sin = Math.sin(roll)
  function point(i, cell) {
    const angle = ((lanes[i].origin + cell) * turn) / 16 - Math.PI / 2
    const radius = (0.336 + i * 0.163) * size
    const z = (Math.sin(angle) * radius) / size
    const perspective = 1 / (1 - 0.049 * z)
    const u = radius * Math.cos(angle) * perspective
    const v = z * size * squeeze * perspective
    return { x: width / 2 + u * cos - v * sin, y: height / 2 + u * sin + v * cos, z }
  }
  function closest(x, y, lock = -1) {
    let best = Math.max(10, Math.min(20, 0.103 * size)),
      target
    for (let i = 0; i < lanes.length; i++) {
      if (lock >= 0 && lock !== i) continue
      for (let j = 0; j < 16; j++) {
        const p = point(i, j)
        const d = Math.hypot(x - p.x, y - p.y)
        if (d < best) {
          best = d
          target = { i, j }
        }
      }
    }
    return target
  }
  return { size, point, closest }
}

function planet(ctx, point, r, tone, center) {
  const { x, y } = point
  const a = Math.atan2(center.y - y, center.x - x)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(a)
  const g = ctx.createRadialGradient(r * 0.66, -0.14 * r, r * 0.04, r * 0.45, 0, r * 1.46)
  g.addColorStop(0, 'white')
  g.addColorStop(0.2, tone)
  g.addColorStop(0.57, tone + 'c8')
  g.addColorStop(0.84, '#192747')
  g.addColorStop(1, '#060817')
  disk(ctx, 0, 0, r, '#0a0f22')
  disk(ctx, 0, 0, r, g)
  ctx.lineWidth = 0.85
  ctx.strokeStyle = tone + 'aa'
  ctx.stroke()
  ctx.restore()
}

export function orrery(canvas, { signal, paint, gesture, request }) {
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) throw Error('此浏览器无法绘制星轨')
  const star = sun()
  let width, height, dpr, skybox, model, hover, drag, bounce, pulse
  const nowAt = () => performance.now()
  const random = rng(493)
  const dust = Array.from({ length: 315 }, (_, j) => ({
    i: j % 5,
    phase: random() * 8,
    delta: random() * 0.085,
    r: 0.7 + random() * 0.32
  }))
  function size() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    const ratio = crop(devicePixelRatio || 1, 1.3, 2.5)
    if (w === width && h === height && dpr === ratio) return
    dpr = ratio
    width = w
    height = h
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    skybox = sky(width, height, ratio)
    model = mapOrbit(width, height)
  }
  function trail(i, from, to, ink, alpha, line, n) {
    ctx.globalAlpha = alpha
    ctx.strokeStyle = ink
    ctx.lineWidth = line
    ctx.beginPath()
    for (let k = 0; k <= n; k++) {
      const { x, y } = model.point(i, from + ((to - from) * k) / n)
      if (!k) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  function draw(state, selected, step, t, levels, reduced, playing) {
    size()
    if (!model) return
    const { size: r, point } = model
    const x = width / 2,
      y = height / 2
    const center = { x, y }
    const unit = crop(r / 218, 0.69, 1.16)
    const energy = (i) => (reduced || !playing ? 0 : crop((levels?.[i] || 0) * 2))
    ctx.drawImage(skybox, 0, 0, width, height)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.25
    haze(ctx, x, y, r * 0.73, '#fc9144')
    for (const p of dust) {
      const v = p.phase + (t * 0.48) / (0.7 + 0.13 * p.i) ** 1.5
      const loc = point(p.i, v)
      ctx.globalAlpha = 0.14 + 0.19 * energy(p.i)
      disk(ctx, loc.x + (loc.x - x) * p.delta, loc.y + (loc.y - y) * p.delta, p.r * unit, lanes[p.i].ink)
    }
    for (let i = 4; i >= 0; i--) {
      const row = state.rows[i]
      const lit = audible(state, i)
      const strength = lit ? 1 : 0.26
      const ink = lanes[i].ink
      const current = head(row, step)
      const focus = selected === i
      ctx.lineCap = 'round'
      trail(i, 0, 16, ink, strength * (focus ? 0.64 : 0.31), focus ? 1.25 : 0.86, 136)
      if (focus) trail(i, 0, 16, ink, 0.073, 6 * unit, 136)
      const sign = row.reverse ? 1 : -1
      for (let j = 0; j < 34; j++) {
        const f = 1 - j / 34
        trail(
          i,
          current + sign * j * 0.11,
          current + sign * (j + 1) * 0.11,
          ink,
          f * f * strength * 0.83,
          (0.9 + f * 1.55) * unit,
          2
        )
      }
    }
    ctx.restore()
    for (let i = 0; i < 5; i++) {
      const row = state.rows[i]
      const lit = audible(state, i)
      const color = lanes[i].ink
      for (let j = 0; j < 16; j++) {
        const p = point(i, j)
        const on = row.bits[j]
        const focused = hover?.i === i && hover.j === j
        const d = unit * (on ? 3.47 : 2.23) * (selected === i ? 1.12 : 1) * (focused ? 1.42 : 1)
        ctx.globalAlpha = lit ? 1 : 0.34
        if (on) {
          haze(ctx, p.x, p.y, d * 3.65, color)
          disk(ctx, p.x, p.y, d, color)
          disk(ctx, p.x - d * 0.07, p.y - d * 0.19, d * 0.48, '#faedffad')
        } else {
          disk(ctx, p.x, p.y, d, '#0a0d1d')
          ctx.strokeStyle = focused ? color : color + '9b'
          ctx.lineWidth = 1
          ctx.stroke()
        }
        if (j === 0) {
          ctx.lineWidth = 0.7
          ctx.strokeStyle = color + 'bd'
          ctx.beginPath()
          ctx.arc(p.x, p.y, d + 2.65 * unit, 0, turn)
          ctx.stroke()
        }
      }
    }
    ctx.globalAlpha = 1
    if (!reduced && pulse) {
      const ms = nowAt() - pulse.start
      if (ms >= 735) pulse = null
      else {
        const p = point(pulse.i, pulse.j)
        const v = bounce.at(ms).value
        ctx.strokeStyle = lanes[pulse.i].ink
        ctx.lineWidth = 1.6
        ctx.globalAlpha = (1 - ms / 735) * 0.88
        ctx.beginPath()
        ctx.arc(p.x, p.y, (5 + 13 * v) * unit, 0, turn)
        ctx.stroke()
        ctx.globalAlpha = 1
      }
    }
    const scale = r * 0.098 * (1 + energy(0) * 0.1)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.82
    haze(ctx, x, y, scale * 3.65, '#ff8b30')
    haze(ctx, x, y, scale * 1.66, '#ffca66')
    for (let j = 0; j < 210; j++) {
      const a = (j * turn) / 210 + 0.12 * t
      const wave = Math.sin(a * 32 + t * 0.61) * Math.sin(a * 7 - t * 0.17)
      const len = scale * (1.2 + 0.27 * wave + 0.17 * Math.cos(j * 9))
      ctx.globalAlpha = 0.27 + 0.13 * wave
      ctx.strokeStyle = j % 3 ? '#ff9728' : '#ffdd67'
      ctx.lineWidth = 0.55
      ctx.beginPath()
      ctx.moveTo(x + 0.79 * scale * Math.cos(a), y + 0.79 * scale * Math.sin(a))
      ctx.lineTo(x + len * Math.cos(a + 0.057), y + len * Math.sin(a + 0.057))
      ctx.stroke()
    }
    ctx.restore()
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(t * 0.12)
    ctx.drawImage(star, -scale, -scale, 2 * scale, 2 * scale)
    ctx.restore()
    for (let i = 0; i < 5; i++) {
      const row = state.rows[i],
        color = lanes[i].ink
      const p = point(i, head(row, step)),
        e = energy(i)
      const d = (7.3 + 0.65 * i + e * 2) * unit * (1 + p.z * 0.1)
      ctx.globalAlpha = audible(state, i) ? 1 : 0.37
      haze(ctx, p.x, p.y, d * (2.8 + e), color)
      planet(ctx, p, d, color, center)
      if (i === selected) {
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(-0.48)
        ctx.beginPath()
        ctx.ellipse(0, 0, d * 1.86, d * 0.38, 0, 0, turn)
        ctx.globalAlpha *= 0.74
        ctx.lineWidth = unit * 1.7
        ctx.strokeStyle = color
        ctx.stroke()
        ctx.restore()
      }
    }
    ctx.globalAlpha = 1
  }
  const on = (name, fn) => canvas.addEventListener(name, fn, { signal })
  function hit(e, lock) {
    if (!model) return
    const box = canvas.getBoundingClientRect()
    return model.closest(
      ((e.clientX - box.left) / box.width) * width,
      ((e.clientY - box.top) / box.height) * height,
      lock
    )
  }
  function light(i, j) {
    pulse = { i, j, start: nowAt() }
    bounce = spring(0, 1, { damping: 14, stiffness: 158 })
  }
  on('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || drag) return
    const target = hit(e)
    if (!target) return
    const { i, j } = target
    gesture(true)
    const value = paint(i, j)
    drag = { id: e.pointerId, i, value, edited: new Set([j]) }
    try {
      canvas.setPointerCapture(e.pointerId)
    } catch {}
    light(i, j)
    request()
  })
  on('pointermove', (e) => {
    if (!e.isPrimary) return
    const h = hit(e, drag?.i)
    if (h?.i !== hover?.i || h?.j !== hover?.j) {
      hover = h
      canvas.style.cursor = h ? 'pointer' : 'default'
      request()
    }
    if (!h || drag?.id !== e.pointerId || drag.edited.has(h.j)) return
    drag.edited.add(h.j)
    paint(h.i, h.j, drag.value)
    light(h.i, h.j)
    request()
  })
  const end = (e) => {
    if (!drag || drag.id !== e.pointerId) return
    drag = null
    hover = null
    gesture(false)
    request()
  }
  for (const name of ['pointerup', 'lostpointercapture', 'pointercancel']) on(name, end)
  on('pointerleave', () => {
    hover = null
    request()
  })
  const observer = new ResizeObserver(request)
  observer.observe(canvas)
  signal.addEventListener(
    'abort',
    () => {
      observer.disconnect()
      skybox = null
      canvas.width = canvas.height = 1
    },
    { once: true }
  )
  return { draw, light }
}

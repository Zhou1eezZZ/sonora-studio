// An independent 2D renderer for devices that lack WebGL 2, and for a lost
// context. Geometry is sampled from the same audio data as the GPU scenes.
import { BINS, ROWS, clamp } from './signal.js'

const turn = 2 * Math.PI
const frac = (x) => x - Math.floor(x)
const random = (n) => frac(Math.sin(n * 91.17 + 31.13) * 19223.437)
const stops = (grad, array) => {
  for (const [t, color] of array) grad.addColorStop(t, color)
  return grad
}
const rgba = (rgb, a = 1) => 'rgba(' + rgb.map((n) => Math.round(n * 255)).join(',') + ',' + clamp(a) + ')'
const blend = (a, b, k) => a.map((n, i) => n + (b[i] - n) * clamp(k))
const colors = (ctx, v, span = 1) =>
  stops(ctx.createLinearGradient(-span, -0.5 * span, span, 0.3 * span), [
    [0, rgba(v[1])],
    [0.43, rgba(v[0])],
    [0.85, rgba(v[2])],
    [1, rgba(v[1])]
  ])

function halo(ctx, x, y, r, color, weight) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  stops(g, [
    [0, rgba(color, weight)],
    [0.18, rgba(color, 0.58 * weight)],
    [0.5, rgba(color, 0.15 * weight)],
    [1, rgba(color, 0)]
  ])
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}
function star(ctx, x, y, side) {
  ctx.fillRect(x - side / 2, y - side / 2, side, side)
  if (side > 0.008) {
    ctx.fillRect(x - 2 * side, y - 0.0006, 4 * side, 0.0012)
    ctx.fillRect(x - 0.0006, y - 2 * side, 0.0012, 4 * side)
  }
}

function cloud(ctx, { colors: ink, t, bands: s, table, view, hit, scene, unit }) {
  const flower = scene === 3
  const count = flower ? 300 : 107
  ctx.strokeStyle = colors(ctx, ink, 0.86)
  for (let j = 0; j < count; j++) {
    let v = j / count
    ctx.globalAlpha = flower ? 0.32 : 0.17 + 0.13 * Math.sin(v * turn * 4) ** 4
    ctx.lineWidth = (flower ? 0.8 : 1) / unit
    const n = flower ? 66 : 176
    ctx.beginPath()
    for (let i = 0; i <= n; i++) {
      let u = i / n,
        q = u * turn,
        r,
        z
      const power = table[Math.floor(0.5 * (1 - Math.cos(q * 2 + t * 0.31)) * (BINS - 1))] / 255
      if (flower) {
        const group = Math.floor(j / 100),
          petal = Math.floor(j / 10) % 10
        const edge = (j % 10) / 4.5 - 1
        q =
          (petal * turn) / 10 +
          group * 0.64 +
          edge * (0.23 + 0.26 * Math.sin(u * Math.PI)) +
          0.72 * u +
          t * 0.12
        r = (0.12 + u * (0.64 + 0.06 * hit + 0.09 * power)) * (1 - 0.17 * edge * edge) * Math.pow(0.71, group)
        z = 0.11 * Math.sin(u * 4 + edge * 3 + t * 0.48) * Math.sin(u * Math.PI) + 0.17 * group
      } else {
        const angle = q * 3 + v * turn + t * 0.35
        const w =
          0.155 +
          0.05 * Math.cos(q * 3 + t * 0.32) +
          0.04 * Math.sin(v * turn * 5 - q * 3) +
          0.035 * s[0] +
          0.042 * power
        r = 0.53 + Math.cos(angle) * w + 0.037 * Math.sin(q * 3 - t * 0.6) + 0.023 * hit
        z = Math.sin(angle) * w + 0.15 * Math.sin(q * 2 + 0.24 * t)
        q += t * 0.15
      }
      const px = Math.cos(q) * r,
        py = Math.sin(q) * r
      const ax = 0.25 + 0.36 * Math.sin(0.4 * t) + view[0],
        ay = view[1] + 0.32 * Math.cos(0.3 * t)
      const x = px * Math.cos(ax) + z * Math.sin(ax),
        dz = -px * Math.sin(ax) + z * Math.cos(ax)
      const y = py * Math.cos(ay) - dz * Math.sin(ay)
      const k = 3.3 / (3.3 + dz * Math.cos(ay) + py * Math.sin(ay))
      ctx.lineTo(x * k, y * k)
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

function horizon(ctx, frame) {
  const { colors: ink, t, view, table, w, unit } = frame
  const x = view[0] * 0.18,
    y = 0.24 + view[1] * 0.03
  halo(ctx, x, y, 0.65, ink[1], 0.9)
  const sun = ctx.createLinearGradient(0, 0.51, 0, -0.1)
  sun.addColorStop(0, rgba(ink[0]))
  sun.addColorStop(1, rgba(ink[1]))
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, 0.32, 0, turn)
  ctx.clip()
  ctx.fillStyle = sun
  for (let i = 0; i < 14; i++) ctx.fillRect(x - 0.35, y - 0.33 + i * 0.048, 0.7, 0.029 + i * 0.00145)
  ctx.restore()
  ctx.globalCompositeOperation = 'source-over'
  for (let j = 0; j < 68; j++) {
    const z = j / 67
    ctx.strokeStyle = rgba(blend(ink[0], ink[2], z), 0.9 - 0.39 * z)
    ctx.lineWidth = 1.15 / unit
    ctx.beginPath()
    const extent = Math.max(2.5, w)
    for (let i = 0; i <= 156; i++) {
      const pos = (i / 78 - 1) * extent
      const dx = pos * (1.47 - z * 0.8) + Math.sin(t * 0.3 + z * 4) * 0.12 - view[0] * 0.23
      const e =
        table[Math.floor(z * (ROWS - 1)) * BINS + Math.floor(clamp(Math.abs(dx * 0.42)) * (BINS - 1))] / 255
      const ridge =
        (0.19 +
          Math.cos(dx * 4.4 + z * 4 - t * 0.33) * 0.13 +
          Math.sin(dx * 10 - z * 5 + t * 0.26) * 0.048 +
          Math.cos(dx * 27 + z * 8) * 0.022) *
        clamp(Math.abs(dx))
      ctx.lineTo(
        pos,
        0.015 -
          1.35 * z * z * Math.max(1, frame.h / 2) +
          ridge +
          0.063 * Math.sin(dx * 3 - z * 7 + t * 0.26) +
          0.24 * e
      )
    }
    ctx.lineTo(extent, -frame.h - 1)
    ctx.lineTo(-extent, -frame.h - 1)
    ctx.fillStyle = rgba(blend([0.07, 0.02, 0.15], [0.01, 0.02, 0.04], z))
    ctx.fill()
    ctx.stroke()
  }
}

function gate(ctx, { t, view, table, colors: ink, bands, unit, bloom }) {
  const x = 0.18 * Math.sin(t * 0.39) + view[0] * 0.24,
    y = 0.1 * Math.cos(t * 0.48) + view[1] * 0.16
  halo(ctx, x, y, 0.39, ink[0], 0.9)
  ctx.save()
  ctx.shadowBlur = 14 * bloom
  for (let i = 0; i < 15; i++) {
    const t0 = frac(t * 0.42)
    const r = 0.055 * Math.exp((i + t0) * 0.3)
    const phase = 0.2 * Math.log(r) - t * 0.07
    const center = 1 / (r + 1)
    const color = rgba(ink[(i - (Math.floor(t * 0.42) % 3) + 3) % 3])
    ctx.shadowColor = color
    ctx.strokeStyle = color
    ctx.globalAlpha = clamp(0.3 + r * 0.4)
    for (let j = 0; j < 8; j++) {
      const f = phase + (j * turn) / 8
      const a = table[(i * 19 + j * 4) % BINS] / 255
      ctx.beginPath()
      ctx.moveTo(r * Math.cos(f) + x * center, r * Math.sin(f) + y * center)
      ctx.lineTo(r * Math.cos(f + turn / 8) + x * center, r * Math.sin(f + turn / 8) + y * center)
      ctx.lineWidth = (1 + a * 2 + bands[2] * 0.5) / unit
      ctx.stroke()
    }
  }
  ctx.restore()
}
function galaxy(ctx, { t, view, colors: ink, bands: s, table, unit }) {
  ctx.save()
  ctx.rotate(0.28 + view[0] * 0.33)
  for (let group = 0; group < 6; group++) {
    ctx.fillStyle = rgba(ink[group % 3], group < 3 ? 0.47 : 0.69)
    for (let i = 0; i < 1230; i++) {
      const idx = i + group * 1520
      const d = random(idx),
        light = random(idx + 8.22)
      const r = 0.025 + 1.34 * d
      const phi =
        (group * turn) / 3 +
        2.74 * Math.log(r) +
        t * 0.17 +
        0.65 / (r + 0.33) +
        random(idx + 0.213) * 0.74 +
        0.15 * view[0]
      const y = (random(idx * 3 + 10) - 0.5) * (0.06 + 0.24 * d) + s[0] * 0.037
      const x = Math.cos(phi) * r
      const e = table[Math.floor(d * 127)] / 255
      star(
        ctx,
        x,
        Math.sin(phi) * r * (0.38 + 0.35 * view[1]) + y,
        (0.59 + light * light * 1.5 + e * 1.3) / unit
      )
    }
  }
  halo(ctx, 0, 0, 0.27, ink[0], 0.66)
  ctx.scale(1, 0.084)
  halo(ctx, 0, 0, 0.95, [1, 1, 1], 0.68)
  ctx.restore()
}

export function raster(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) throw new Error('Canvas not available')
  function resize(width, height) {
    canvas.width = width
    canvas.height = height
  }
  function render(frame) {
    const { width, height } = canvas
    const { scene, t, view, zoom, colors: ink, impulse, bloom } = frame
    const unit = (Math.min(width, height) * zoom) / 2
    const w = width / unit,
      h = height / unit
    const options = { ...frame, unit, w, h }
    ctx.save()
    ctx.fillStyle = '#070913'
    ctx.fillRect(0, 0, width, height)
    ctx.translate(width * 0.5, height * 0.5 - view[3] * Math.min(width, height) * 0.5)
    ctx.scale(unit, -unit)
    ctx.globalCompositeOperation = 'lighter'
    halo(ctx, -0.32, 0.14, 1.6, ink[1], 0.12 * bloom)
    halo(ctx, 0.46, -0.13, 1.21, ink[2], 0.092 * bloom)
    for (let j = 0; j < 4; j++) {
      ctx.fillStyle = rgba(ink[j % 3], 0.18 + 0.15 * j)
      for (let i = 0; i < 360; i++) {
        const k = i + j * 371
        star(
          ctx,
          (random(k + 0.53) - 0.5) * w,
          (frac(random(k + 16.99) + 0.002 * t) - 0.5) * h,
          (0.71 + 2.6 * Math.pow(random(k + 0.74), 7)) / unit
        )
      }
    }
    ;[cloud, horizon, gate, cloud, galaxy][scene](ctx, options)
    if (impulse[3] > 0) {
      ctx.globalAlpha = impulse[3]
      ctx.strokeStyle = rgba(ink[0], 0.52)
      ctx.lineWidth = 0.004
      ctx.beginPath()
      ctx.arc(
        (impulse[0] - 0.5) * w,
        (impulse[1] - 0.5) * h - view[3] / zoom,
        (impulse[2] * 0.82) / zoom,
        0,
        turn
      )
      ctx.stroke()
    }
    ctx.restore()
    if (frame.opacity < 1) {
      ctx.fillStyle = 'rgba(0,0,0,' + (1 - frame.opacity) + ')'
      ctx.fillRect(0, 0, width, height)
    }
  }
  return { kind: 'canvas2d', resize, render, dispose() {} }
}

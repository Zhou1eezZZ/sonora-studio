import { clamp } from '../model.js'
import { $, go, icon, active, updateText, segment, tool } from './parts.js'

const db = (v) => (v > 1e-5 ? (20 * Math.log10(v)).toFixed(1) : '−∞')
const methods = [
  ['freq', '频谱'],
  ['wave', '波形'],
  ['phase', '相位'],
  ['history', '声谱图']
]
const tips = {
  freq: '横轴从低音到高音，纵轴为分贝。细线会短暂保留峰值。',
  wave: '青色为左声道，紫色为右声道。横轴为最近一段声音的时间。',
  phase: '窄而竖直的图形表示两声道相近。图形越宽，立体声差异越明显。',
  history: '从右侧写入最新声音，纵轴从低频到高频。颜色越亮，能量越高。'
}
const freq = (f) => (f < 1000 ? String(f) : f / 1000 + 'k')
const gradient = [
  [14, 17, 36],
  [42, 40, 100],
  [86, 70, 197],
  [90, 168, 255],
  [95, 246, 200],
  [255, 238, 140]
]
function color(i) {
  const j = Math.min(4, Math.floor(i / 51)),
    p = i / 51 - j
  return gradient[j].map((v, n) => Math.round(v * (1 - p) + gradient[j + 1][n] * p))
}
const colors = Array.from({ length: 256 }, (_, i) => color(i))
const len = 192
function bands(data, rate, output) {
  for (let i = 0; i < len; i++) {
    const a = 24 * 800 ** (i / len),
      b = 24 * 800 ** ((i + 1) / len)
    const left = Math.max(1, Math.floor((a * 2048) / rate))
    const right = Math.min(data.length, Math.ceil((b * 2048) / rate))
    let peak = -96
    for (let j = left; j < right; j++) peak = Math.max(peak, data[j])
    output[i] = clamp((peak + 96) / 96, 0, 1)
  }
}
function analyzer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false })
  const memory = document.createElement('canvas')
  memory.width = 380
  memory.height = len
  const bandsNow = new Float32Array(len)
  const hold = new Float32Array(len)
  const frequency = new Float32Array(1024)
  const history = memory.getContext('2d', { alpha: false })
  const column = history.createImageData(1, len)
  const data = column.data
  let lastTime = 0
  let w = 640,
    h = 315,
    scale = 1
  function reset() {
    hold.fill(0)
    history.fillStyle = '#101329'
    history.fillRect(0, 0, memory.width, len)
  }
  reset()
  function size() {
    scale = Math.min(2, devicePixelRatio || 1)
    w = canvas.clientWidth
    h = canvas.clientHeight
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
  }
  function grid(x, y, u, v, stroke = '#ffffff1c') {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(u, v)
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1
    ctx.stroke()
  }
  function label(text, x, y, align = 'center') {
    ctx.textAlign = align
    ctx.fillStyle = '#a7b3d5'
    ctx.fillText(text, x, y)
  }
  function series(n, x, y, stroke, width = 1.5) {
    ctx.beginPath()
    for (let i = 0; i < n; i++) {
      if (i === 0) ctx.moveTo(x(i), y(i))
      else ctx.lineTo(x(i), y(i))
    }
    ctx.strokeStyle = stroke
    ctx.lineWidth = width
    ctx.stroke()
  }
  function draw(mode, a, now) {
    if (!w || !h) return
    const rate = a.analyser?.context.sampleRate ?? 44100
    const left = a.samplesL,
      right = a.samplesR
    const dt = clamp((now - lastTime) / 1000, 0, 0.3)
    lastTime = now
    ctx.font = '10px ui-monospace,Menlo,monospace'
    ctx.textBaseline = 'middle'
    const bottom = h - 25
    const top = 15
    const x0 = 33
    const dx = w - x0 - 15
    const dy = bottom - top
    const y = (v) => bottom - dy * v
    const x = (v) => x0 + dx * v
    const axis = (hz) => Math.log(hz / 24) / Math.log(800)
    const ticks =
      w > 445 ? [30, 60, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] : [40, 125, 500, 2000, 5000, 16000]
    ctx.fillStyle = '#101329'
    ctx.fillRect(0, 0, w, h)
    const middle = w / 2,
      center = h / 2
    if (mode === 'freq' || mode === 'history') {
      frequency.fill(-Infinity)
      if (a.analyser?.context.state === 'running') a.analyser.getFloatFrequencyData(frequency)
      bands(frequency, rate, bandsNow)
      if (mode === 'freq') {
        for (const hz of ticks) {
          const u = x(axis(hz))
          grid(u, top, u, bottom)
          label(freq(hz), u, bottom + 12)
        }
        for (let i = 0; i < 7; i++) {
          const v = y(i / 6)
          grid(x0, v, w - 15, v)
          label((i - 6) * 16, x0 - 6, v, 'right')
        }
        const fill = ctx.createLinearGradient(0, top, 0, bottom)
        fill.addColorStop(0, '#67ffdaaa')
        fill.addColorStop(0.55, '#9082ff88')
        fill.addColorStop(1, '#8974ff0a')
        const X = (i) => x(i / (len - 1))
        const Y = (i) => y(bandsNow[i])
        for (let i = 0; i < len; i++) hold[i] = Math.max(bandsNow[i], hold[i] - dt * 0.13)
        series(len, X, (i) => y(hold[i]), '#6fe6da88', 1)
        series(len, X, Y, '#bbb3ff', 1.8)
        ctx.lineTo(w - 15, bottom)
        ctx.lineTo(x0, bottom)
        ctx.closePath()
        ctx.fillStyle = fill
        ctx.fill()
      } else {
        history.drawImage(memory, -1, 0)
        for (let i = 0; i < len; i++) {
          const k = (len - 1 - i) * 4
          const rgb = colors[Math.round(bandsNow[i] * 255)]
          data[k] = rgb[0]
          data[k + 1] = rgb[1]
          data[k + 2] = rgb[2]
          data[k + 3] = 255
        }
        history.putImageData(column, memory.width - 1, 0)
        ctx.drawImage(memory, x0, top, dx, dy)
        for (const hz of ticks) {
          const v = y(axis(hz))
          grid(x0, v, w - 15, v)
          label(freq(hz), x0 - 6, v, 'right')
        }
        label('过去', x0, bottom + 13, 'left')
        label('现在', w - 15, bottom + 13, 'right')
      }
    }
    if (mode === 'wave') {
      for (let i = 0; i <= 4; i++) {
        const u = x(i / 4)
        grid(u, top, u, bottom)
        label(
          (((i / 4) * left.length * 1000) / rate).toFixed(1) + ' ms',
          u,
          bottom + 12,
          i === 4 ? 'right' : 'center'
        )
      }
      const ink = ['#6fffe1', '#b5a2ff']
      for (const [j, input] of [left, right].entries()) {
        const cy = top + dy * (0.25 + j / 2)
        label(j ? 'R' : 'L', 16, cy)
        for (const f of [-0.25, 0, 0.25]) grid(x0, cy + dy * f, w - 15, cy + dy * f)
        series(
          input.length,
          (i) => x(i / (input.length - 1)),
          (i) => cy - dy * 0.245 * input[i],
          ink[j],
          1.3
        )
      }
    }
    if (mode === 'phase') {
      const r = Math.min(w, h) * 0.4
      for (const f of [0.25, 0.5, 0.75, 1]) {
        ctx.beginPath()
        ctx.arc(middle, center, r * f, 0, 2 * Math.PI)
        ctx.strokeStyle = '#a495ff38'
        ctx.stroke()
      }
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 4
        const x = r * Math.cos(a),
          y = r * Math.sin(a)
        grid(middle - x, center - y, middle + x, center + y)
      }
      label('L', middle - r * 0.83, center - r * 0.8)
      label('R', middle + r * 0.83, center - r * 0.8)
      label('M', middle, center - r - 12)
      label('S', middle + r + 13, center)
      ctx.globalCompositeOperation = 'lighter'
      const mag = r * 0.77
      series(
        left.length,
        (i) => middle + (right[i] - left[i]) * mag,
        (i) => center - (right[i] + left[i]) * mag,
        '#5ae7fd4d',
        1
      )
      ctx.globalCompositeOperation = 'source-over'
    }
  }
  return { draw, size, reset }
}
function metrics(a) {
  let sumL = 0,
    sumR = 0,
    mul = 0
  const len = a.samplesL.length
  for (let i = 0; i < len; i++) {
    const l = a.samplesL[i],
      r = a.samplesR[i]
    sumL += l * l
    sumR += r * r
    mul += l * r
  }
  return [
    db(a.peak),
    db(Math.sqrt((sumL + sumR) / (len * 2))),
    sumL * sumR > 1e-14 ? (mul / Math.sqrt(sumL * sumR)).toFixed(2) : '—'
  ]
}

export function showMonitor({ show, get, ui, engine, animate, dialog }) {
  let frozen = false,
    chart,
    prev = 0,
    stat = 0
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const mode = () => get('scopes').value
  const paint = (audio, now) => {
    if (now - prev < (reduced.matches ? 105 : 32)) return
    prev = now
    const b = get('meterToggle')
    $('grow-icon', b).name = engine.playing ? 'pause' : 'play'
    updateText($('span', b), engine.playing ? '暂停' : '播放')
    if (frozen) return
    chart.draw(mode(), audio, now)
    if (now - stat > 100) {
      stat = now
      metrics(audio).forEach((v, i) => updateText(get('measure' + i), v))
      updateText(
        get('deviceRate'),
        audio.analyser ? audio.analyser.context.sampleRate / 1000 + ' kHz' : '等待播放'
      )
    }
  }
  show({
    title: '主输出分析仪',
    large: true,
    body: `
  ${segment('scopes', '分析模式', methods, 'freq')}
  <canvas id="analysis" role="img" aria-label="实时主输出频谱"></canvas>
  <div class="measurements">
   ${['峰值 dBFS', '均方根 dBFS', '左右相关度'].map((n, i) => `<div><small>${n}</small><strong id="measure${i}">—</strong></div>`).join('')}
  </div>
  <p class="micro" id="measureTip">${tips.freq}</p>
  <grow-stack row spread wrap gap="8">
   <grow-stack row gap="7">
   ${go('meter-toggle', icon(engine.playing ? 'pause' : 'play') + '<span>' + (engine.playing ? '暂停' : '播放') + '</span>', '', 'size="sm" id="meterToggle"')}
   ${go('freeze', icon('pause', 14) + '<span>冻结</span>', '', 'variant="secondary" size="sm" id="freeze" aria-pressed="false"')}
   ${tool('measure-reset', 'replay', '清除峰值和历史')}
   </grow-stack>
   <span class="micro" id="deviceRate"></span>
  </grow-stack>`,
    cancel: '关闭',
    handle: {
      'meter-toggle': () => engine.toggle(),
      freeze: () => {
        frozen = !frozen
        active(get('freeze'), frozen)
        updateText($('span', get('freeze')), frozen ? '继续' : '冻结')
        animate()
      },
      'measure-reset': () => {
        chart.reset()
        frozen = false
        active(get('freeze'), false)
        updateText($('span', get('freeze')), '冻结')
        animate()
      }
    },
    after: (signal) => {
      dialog.setAttribute('data-monitor', '')
      signal.addEventListener('abort', () => dialog.removeAttribute('data-monitor'))
      const canvas = get('analysis')
      chart = analyzer(canvas)
      const resize = new ResizeObserver(() => {
        chart.size()
        animate()
      })
      resize.observe(canvas)
      signal.addEventListener('abort', () => resize.disconnect())
      get('scopes').addEventListener(
        'change',
        () => {
          frozen = false
          active(get('freeze'), false)
          updateText($('span', get('freeze')), '冻结')
          updateText(get('measureTip'), tips[mode()])
          canvas.setAttribute('aria-label', '实时主输出' + methods.find(([id]) => mode() === id)[1])
          animate()
        },
        { signal }
      )
      ui.monitor = paint
      animate()
    },
    onExit: () => {
      ui.monitor = null
    }
  })
}

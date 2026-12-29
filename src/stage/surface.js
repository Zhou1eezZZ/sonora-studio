import { spring } from 'grow-motion/physics'
import { webgl } from './gl.js'
import { raster } from './canvas.js'
import { clamp, palettes, rgb, scenes, spectrum } from './signal.js'

function axis(initial) {
  let value = initial,
    trajectory,
    since = 0
  const read = (now) => {
    if (!trajectory) return value
    if (now - since >= 710) {
      value = trajectory.target
      trajectory = null
      return value
    }
    return trajectory.at(Math.max(0, now - since)).value
  }
  return {
    read,
    get moving() {
      return !!trajectory
    },
    move(next, now, instant = false) {
      if (instant) {
        value = next
        trajectory = null
        return
      }
      const v = read(now)
      trajectory = trajectory
        ? trajectory.retarget(Math.max(0, now - since), next)
        : spring(v, next, { stiffness: 168, damping: 21 })
      since = now
    }
  }
}

export function surface({ host, settings, previews, media, signal, onLoss, onReveal, notify }) {
  let canvas,
    renderer,
    tiny = false,
    pressed
  let width = 0,
    height = 0,
    resolution = 1,
    slow = 0,
    fast = 0,
    paintAt = 0,
    lastTick = 0
  let palette,
    previous,
    scene = -1,
    changed = 0,
    crossfade = false
  let energy = 0,
    elapsed = 1.84,
    pulse = 0
  let frozenSize = false
  const x = axis(0),
    y = axis(0),
    z = axis(settings.zoom / 100)
  const feature = spectrum()
  const draw = {
    table: feature.data,
    bands: feature.levels,
    impulse: [0, 0, 0, 0],
    view: [0, 0, 0, 0],
    colors: [],
    hit: 0,
    scene: 0,
    t: elapsed,
    zoom: 1,
    bloom: 1,
    transition: 1
  }
  const swatches = palettes.map((p) => p.slice(1).map(rgb))
  let dirty = true
  const listen = (el, type, fn) => el.addEventListener(type, fn, { signal })
  function mark() {
    dirty = true
  }
  function resize(force = false) {
    if (!renderer || frozenSize) return
    const w = Math.max(1, host.clientWidth),
      h = Math.max(1, host.clientHeight)
    const cap = tiny ? 1_140_000 : 2_560_000
    const scale =
      Math.min(2, devicePixelRatio || 1, Math.sqrt(cap / (w * h)), 3840 / Math.max(w, h)) * resolution
    const nx = Math.max(2, Math.round((w * scale) / 2) * 2),
      ny = Math.max(2, Math.round((h * scale) / 2) * 2)
    if (force || nx !== width || ny !== height) {
      width = nx
      height = ny
      renderer.resize(width, height)
      changed = 0
      slow = 0
      fast = 0
      dirty = true
    }
  }
  function thumbs(surface) {
    renderer.resize(180, 112)
    for (let i = 0; i < scenes.length; i++) {
      const target = previews[i]
      if (!target) continue
      const ctx = target.getContext('2d')
      if (!ctx) continue
      renderer.render({
        ...draw,
        view: [0, 0, 0, 0],
        t: 1.94,
        hit: 0,
        transition: 1,
        scene: i,
        zoom: i === 4 ? 0.89 : 1.12,
        colors: swatches[scenes[i].color]
      })
      ctx.drawImage(surface, 0, 0, target.width, target.height)
    }
  }
  function move(e) {
    if (!pressed || pressed.id !== e.pointerId) return
    const dx = e.clientX - pressed.x,
      dy = e.clientY - pressed.y
    if (!pressed.dragging && Math.hypot(dx, dy) < 5) return
    pressed.dragging = true
    const r = Math.max(140, Math.min(host.clientWidth, host.clientHeight) * 0.46)
    const now = performance.now()
    x.move(clamp(pressed.a + dx / r, -1.85, 1.85), now, true)
    y.move(clamp(pressed.b + dy / r, -1.12, 1.12), now, true)
    mark()
  }
  function release(e, cancel = false) {
    if (!pressed || pressed.id !== e.pointerId) return
    const was = pressed
    if (!cancel) move(e)
    pressed = null
    const now = performance.now()
    if (cancel) {
      x.move(was.a, now, media.matches)
      y.move(was.b, now, media.matches)
    } else if (!was.dragging) {
      if (!onReveal() && !media.matches) {
        const box = host.getBoundingClientRect()
        draw.impulse[0] = (e.clientX - box.left) / box.width
        draw.impulse[1] = 1 - (e.clientY - box.top) / box.height
        pulse = now
      }
    }
    mark()
  }
  function setUp(force2D = false) {
    let element = document.createElement('canvas')
    element.setAttribute('aria-hidden', 'true')
    host.replaceChildren(element)
    function fallback() {
      const plain = element.cloneNode()
      element.replaceWith(plain)
      element = plain
      renderer = raster(plain)
      tiny = true
    }
    if (!force2D) {
      try {
        renderer = webgl(element)
        thumbs(element)
      } catch {
        renderer?.dispose()
        renderer = null
        fallback()
        thumbs(element)
      }
    } else {
      fallback()
      thumbs(element)
    }
    canvas = element
    host.dataset.engine = renderer.kind
    listen(canvas, 'webglcontextlost', (e) => {
      e.preventDefault()
      if (signal.aborted || tiny) return
      onLoss()
      renderer.dispose()
      pressed = null
      setUp(true)
      notify('图形设备已切换，正在使用轻量画面')
    })
    listen(canvas, 'pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return
      const now = performance.now()
      pressed = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        a: x.read(now),
        b: y.read(now),
        dragging: false
      }
      try {
        canvas.setPointerCapture(e.pointerId)
      } catch {}
    })
    listen(canvas, 'pointermove', move)
    listen(canvas, 'pointerup', (e) => release(e))
    for (const event of ['pointercancel', 'lostpointercapture'])
      listen(canvas, event, (e) => release(e, true))
    listen(canvas, 'dblclick', () => resetView())
    resize(true)
  }
  function resetView() {
    const now = performance.now()
    x.move(0, now, media.matches)
    y.move(0, now, media.matches)
    mark()
  }
  function zoom() {
    z.move(settings.zoom / 100, performance.now(), media.matches)
    mark()
  }
  function frame(state, audio, now, forced = false) {
    const reduced = media.matches
    const delta = lastTick ? Math.min(Math.max(0, now - lastTick), 110) : 0
    lastTick = now
    const canAnimate = state.playing && !reduced
    if (canAnimate) {
      const gain = settings.gain / 100
      energy = feature.sample(audio, delta / 1000, now / 1000, gain)
      elapsed +=
        (((delta / 1000) * settings.speed) / 100) *
        (state.project.bpm / 112) *
        (0.78 + 0.31 * feature.levels[1])
    } else if ((reduced || state.step === 0) && (energy || feature.levels.some((v) => v !== 0))) {
      energy = 0
      feature.reset()
      mark()
    }
    const selected = settings.scene
    const newInk = swatches[settings.colors[selected]]
    if (palette !== newInk || scene !== selected) {
      crossfade = scene !== selected
      previous = palette || newInk
      palette = newInk
      changed = scene < 0 || reduced ? 0 : now
      scene = selected
      mark()
    }
    if (!forced && !dirty) {
      if (!canAnimate && !x.moving && !y.moving && !z.moving && !changed && !pulse) return
      if (now - paintAt < (tiny ? 31 : 13)) return
    }
    if (!forced && canAnimate && !frozenSize && delta > 0) {
      slow = delta > 42 ? slow + 1 : Math.max(0, slow - 1)
      fast = delta < 22 ? fast + 1 : 0
      if (slow >= 14 && resolution > 0.64) {
        resolution = Math.max(0.63, resolution * 0.82)
        resize()
      }
      if (fast >= 180 && resolution < 1) {
        resolution = Math.min(1, resolution + 0.1)
        resize()
      }
    }
    dirty = false
    const progress = reduced || !changed ? 1 : clamp((now - changed) / 470)
    const mix = progress * progress * (3 - 2 * progress)
    if (progress === 1) changed = 0
    draw.scene = scene
    draw.t = elapsed
    draw.hit = reduced ? 0 : energy
    draw.colors =
      palette === previous || mix === 1
        ? palette
        : palette.map((color, i) => color.map((value, j) => value * mix + previous[i][j] * (1 - mix)))
    draw.view[0] = x.read(now)
    draw.view[1] = y.read(now)
    draw.view[3] = host.classList.contains('centered')
      ? 0
      : host.clientWidth < 660
        ? 0.2
        : host.clientHeight > 490
          ? 0.114
          : 0.04
    draw.zoom = z.read(now) * (host.clientWidth < host.clientHeight ? 1.04 : 0.92)
    draw.bloom = settings.glow / 100
    draw.transition = crossfade ? mix : 1
    if (reduced || now - pulse > 1500) pulse = 0
    draw.impulse[2] = pulse ? Math.max(0, now - pulse) * 0.001 : 0
    draw.impulse[3] = pulse ? Math.exp(-2.15 * draw.impulse[2]) : 0
    renderer.render(draw)
    paintAt = now
  }
  setUp()
  const observer = new ResizeObserver(() => resize())
  observer.observe(host)
  signal.addEventListener(
    'abort',
    () => {
      observer.disconnect()
      renderer.dispose()
      if (!tiny) canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.width = canvas.height = 1
    },
    { once: true }
  )
  return {
    frame,
    mark,
    zoom,
    resetView,
    nudge(dx, dy) {
      const now = performance.now()
      x.move(clamp(x.read(now) + dx, -1.85, 1.85), now, media.matches)
      y.move(clamp(y.read(now) + dy, -1.12, 1.12), now, media.matches)
      mark()
    },
    freezeSize(value) {
      frozenSize = value
      if (!value) resize()
    },
    get canvas() {
      return canvas
    },
    get kind() {
      return renderer.kind
    },
    still() {
      // Capture the generated scene without the UI. Never resize the video track.
      const large = !frozenSize && Math.max(width, height) < 1792
      const scale = 1792 / Math.max(width, height)
      try {
        if (large) renderer.resize(Math.round(width * scale), Math.round(height * scale))
        renderer.render({ ...draw, transition: 1, view: [...draw.view.slice(0, 3), 0] })
        return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
      } finally {
        if (large) renderer.resize(width, height)
        renderer.render({ ...draw, transition: 1 })
        mark()
      }
    }
  }
}

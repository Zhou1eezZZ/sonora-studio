import * as source from './shaders.js'
import { BINS, ROWS } from './signal.js'

export function webgl(canvas) {
  const g = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    preserveDrawingBuffer: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance'
  })
  if (!g) throw new Error('WebGL 2 unavailable')
  const resources = []
  const keep = (value, release) => {
    resources.push(() => release.call(g, value))
    return value
  }
  const dispose = () =>
    resources
      .splice(0)
      .reverse()
      .forEach((fn) => fn())
  function compile(type, code) {
    const s = g.createShader(type)
    g.shaderSource(s, code)
    g.compileShader(s)
    if (!g.getShaderParameter(s, g.COMPILE_STATUS)) {
      const error = g.getShaderInfoLog(s)
      g.deleteShader(s)
      throw Error(error)
    }
    return s
  }
  function link(v, f) {
    // Supply a real attribute 0 on desktop OpenGL too, instead of requiring
    // the driver to emulate an array for gl_VertexID-only draws.
    const vs = compile(g.VERTEX_SHADER, v)
    const fs = compile(g.FRAGMENT_SHADER, f)
    const p = keep(g.createProgram(), g.deleteProgram)
    g.attachShader(p, vs)
    g.attachShader(p, fs)
    g.linkProgram(p)
    g.deleteShader(vs)
    g.deleteShader(fs)
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p))
    const uniforms = new Map()
    for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) {
      const { name, type } = g.getActiveUniform(p, i)
      const location = g.getUniformLocation(p, name)
      let method
      if (type === g.INT || type === g.SAMPLER_2D) method = g.uniform1i
      if (type === g.FLOAT) method = g.uniform1f
      if (type === g.FLOAT_VEC2) method = g.uniform2fv
      if (type === g.FLOAT_VEC3) method = g.uniform3fv
      if (type === g.FLOAT_VEC4) method = g.uniform4fv
      uniforms.set(name, (value) => method.call(g, location, value))
    }
    return (props, special = {}) => {
      g.useProgram(p)
      for (const [name, set] of uniforms) {
        const value = special[name] ?? props[name]
        if (value != null) set(value)
      }
    }
  }
  function texture(slot, item) {
    g.activeTexture(g.TEXTURE0 + slot)
    g.bindTexture(g.TEXTURE_2D, item)
  }
  function createTexture() {
    const item = keep(g.createTexture(), g.deleteTexture)
    texture(0, item)
    for (const edge of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T])
      g.texParameteri(g.TEXTURE_2D, edge, g.CLAMP_TO_EDGE)
    for (const param of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER])
      g.texParameteri(g.TEXTURE_2D, param, g.LINEAR)
    return item
  }
  function target(scale) {
    const tex = createTexture()
    const fbo = keep(g.createFramebuffer(), g.deleteFramebuffer)
    const item = {
      tex,
      fbo,
      w: 0,
      h: 0,
      resize(width, height) {
        const w = Math.max(1, Math.ceil(width / scale)),
          h = Math.max(1, Math.ceil(height / scale))
        if (item.w === w && item.h === h) return
        item.w = w
        item.h = h
        texture(0, tex)
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null)
        g.bindFramebuffer(g.FRAMEBUFFER, fbo)
        g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tex, 0)
        if (g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE)
          throw Error('Incomplete image buffer')
      }
    }
    return item
  }
  function output(target) {
    g.bindFramebuffer(g.FRAMEBUFFER, target?.fbo ?? null)
    g.viewport(0, 0, target?.w ?? canvas.width, target?.h ?? canvas.height)
  }
  try {
    g.bindVertexArray(keep(g.createVertexArray(), g.deleteVertexArray))
    const indices = keep(g.createBuffer(), g.deleteBuffer)
    g.bindBuffer(g.ARRAY_BUFFER, indices)
    g.bufferData(
      g.ARRAY_BUFFER,
      Float32Array.from({ length: 54500 }, (_, i) => i),
      g.STATIC_DRAW
    )
    g.vertexAttribPointer(0, 1, g.FLOAT, false, 0, 0)
    g.enableVertexAttribArray(0)
    const sky = link(source.screenVertex, source.sky)
    const dust = link(source.particles, source.pointFrag)
    const line = link(source.threads, source.lineFrag)
    const glints = link(source.threads, source.pointFrag)
    const relief = link(source.ridges, source.ridgeFrag)
    const blur = link(source.screenVertex, source.diffuse)
    const finish = link(source.screenVertex, source.grade)
    const history = createTexture()
    g.texImage2D(g.TEXTURE_2D, 0, g.R8, BINS, ROWS, 0, g.RED, g.UNSIGNED_BYTE, null)
    const buffers = [1, 1, 2, 4, 8, 16].map(target)
    let [current, previous, half, quarter, eighth, wide] = buffers
    let last = -1
    g.disable(g.DEPTH_TEST)
    g.disable(g.CULL_FACE)
    g.blendFunc(g.ONE, g.ONE)
    const screen = () => g.drawArrays(g.TRIANGLES, 0, 3)
    function smooth(src, dst, radius) {
      output(dst)
      texture(0, src.tex)
      blur({ picture: 0, pixel: [radius / src.w, radius / src.h] })
      screen()
    }
    function resize(width, height) {
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      for (const buffer of buffers) buffer.resize(width, height)
      output(null)
      last = -1
    }
    function render(frame) {
      if (g.isContextLost()) return
      const { scene, colors, bands, table, t, hit, view, zoom, impulse, bloom } = frame
      const size = [canvas.width, canvas.height]
      const quality = Math.min(1, Math.max(0.36, Math.min(...size) / 690))
      const [a, b, c] = colors
      const common = { scene, size, a, b, c, bands, hit, t, view, zoom, music: 0 }
      if (last !== scene) {
        ;[current, previous] = [previous, current]
      }
      output(current)
      texture(0, history)
      g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, BINS, ROWS, g.RED, g.UNSIGNED_BYTE, table)
      g.disable(g.BLEND)
      sky(common)
      screen()
      g.enable(g.BLEND)
      dust(common, { layer: 0 })
      g.drawArrays(g.POINTS, 0, Math.round(1850 * quality))
      if (scene === 0 || scene === 3) {
        const samples = scene === 0 ? 440 : 144
        const lines = scene === 0 ? Math.floor(230 * quality) : Math.max(11, Math.floor(28 * quality))
        const instances = scene === 0 ? lines : 36 * lines
        line(common, { layer: 0, lines, samples })
        g.drawArraysInstanced(g.LINE_STRIP, 0, samples + 1, instances)
        glints(common, { layer: 1, lines, samples })
        g.drawArrays(g.POINTS, 0, Math.round(3800 * quality))
      } else if (scene === 1) {
        g.disable(g.BLEND)
        const samples = 320,
          lines = 86
        relief(common, { samples, lines })
        g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, (samples + 1) * 2, lines)
      } else {
        const galaxy = scene === 4
        dust(common, { layer: galaxy ? 1 : 2 })
        g.drawArrays(g.POINTS, 0, Math.round((galaxy ? 54500 : 3100) * quality))
      }
      g.disable(g.BLEND)
      smooth(current, half, 0.92)
      smooth(half, quarter, 1.64)
      smooth(quarter, eighth, 1.33)
      smooth(eighth, wide, 1.78)
      output(null)
      texture(0, current.tex)
      texture(1, previous.tex)
      texture(2, quarter.tex)
      texture(3, wide.tex)
      finish(common, {
        impulse,
        bloom,
        opacity: frame.opacity ?? 1,
        transition: last === -1 ? 1 : frame.transition,
        picture: 0,
        previous: 1,
        fine: 2,
        wide: 3
      })
      screen()
      last = scene
    }
    return { kind: 'webgl2', render, resize, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}

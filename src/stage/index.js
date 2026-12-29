import 'grow-ui/register/button'
import 'grow-ui/register/slider'
import 'grow-ui/register/switch'
import 'grow-ui/register/segmented'
import 'grow-ui/register/stack'
import 'grow-ui/register/card'
import { GrowIcon } from 'grow-ui/register/icon'
import { supportedShapes } from './codecs.js'
import { cueBank } from './cues.js'
import slate from 'grow-icons/clapperboard'
import film from 'grow-icons/film'
import camera from 'grow-icons/camera'
import eyeOff from 'grow-icons/eye-off'
import eye from 'grow-icons/eye'
import full from 'grow-icons/fullscreen'
import minimize from 'grow-icons/minimize'
import stopIcon from 'grow-icons/stop'
import recordIcon from 'grow-icons/record'
import { scenes, palettes, clamp } from './signal.js'
import { surface } from './surface.js'
import { capture, videoFormat, download } from './capture.js'
import style from './style.js'

for (const icon of [slate, film, camera, eye, eyeOff, full, minimize, stopIcon, recordIcon]) {
  GrowIcon.register({ [icon.name]: icon.paths }, { [icon.name]: icon.motion })
}
const storage = 'sonora:visual-stage:v1'
const defaults = () => ({
  scene: 0,
  colors: scenes.map((scene) => scene.color),
  gain: 100,
  speed: 88,
  glow: 98,
  zoom: 100,
  auto: false,
  interval: 4
})
const ranges = {
  gain: [0, 185, '响应强度'],
  speed: [0, 180, '流动速度'],
  glow: [0, 165, '辉光'],
  zoom: [55, 168, '镜头缩放']
}
const sceneDescriptions = [
  '低频拉伸环面，泛音点亮丝线',
  '频谱随时间叠成发光的山脊',
  '穿越沿节拍展开的光门',
  '音色驱动花瓣舒展和聚拢',
  '数万颗星尘沿着旋臂流动'
]
const pad = (v) => String(Math.max(0, Math.floor(v))).padStart(2, '0')
const time = (seconds) => Math.floor(seconds / 60) + ':' + pad(seconds % 60)
function loadSettings() {
  const model = defaults()
  try {
    const data = JSON.parse(localStorage.getItem(storage))
    if (Number.isInteger(data?.scene) && scenes[data.scene]) model.scene = data.scene
    if ([2, 4, 8, 16].includes(data?.interval)) model.interval = data.interval
    if (Array.isArray(data?.colors))
      model.colors = model.colors.map((x, i) =>
        Number.isInteger(data.colors[i]) && palettes[data.colors[i]] ? data.colors[i] : x
      )
    if (typeof data?.auto === 'boolean') model.auto = data.auto
    for (const [key, [min, max]] of Object.entries(ranges))
      if (Number.isFinite(data?.[key])) model[key] = clamp(Math.round(data[key]), min, max)
  } catch {}
  return model
}
const glyph = (name, size = 19) => `<grow-icon name="${name}" size="${size}"></grow-icon>`
const button = (id, icon, label, visible = '', other = '') =>
  `<grow-button id="${id}" variant="ghost" aria-label="${label}" title="${label}" ${other}>${glyph(icon)}${visible ? '<span class="desktop">' + visible + '</span>' : ''}</grow-button>`
function markup() {
  return `<style>${style}</style>
 <div id="viewport" role="img" aria-label="音乐驱动的动态画面"></div>
 <div class="hud" id="controls">
   <div class="top">
     <div class="song">
       <img src="./mark.svg" width="39" height="39" alt="">
       <div><h1 id="song"></h1><small><span>音画舞台</span><i></i><b id="tempo"></b></small></div>
     </div>
     <div class="tools" role="group" aria-label="画面和录制">
       ${button('capture', 'camera', '保存 PNG 截图')}
       ${button('record', 'record', '录制演出', '录制', 'aria-pressed="false"')}
       ${button('movie', 'clapperboard', '生成音乐视频', '出片', 'hidden')}
       <i class="gap"></i>
       ${button('hide', 'eye-off', '隐藏控制栏 (H)')}
       ${button('wide', 'fullscreen', '进入全屏 (F)')}
       <i class="gap"></i>
       ${button('back', 'close', '返回编曲 (Esc)', '返回编曲')}
     </div>
   </div>
   <div class="bottom">
     <div class="row">
       <div><div class="scene-info"><span id="scene-index"></span><h2 id="visual-name"></h2></div><p id="subtitle"></p></div>
       <div class="picks" role="group" aria-label="舞台场景">
         ${scenes.map(({ name }, i) => `<grow-button variant="ghost" data-scene="${i}" aria-label="${name} (${i + 1})" title="${name} · ${i + 1}"><canvas width="180" height="112" aria-hidden="true"></canvas><span>${name}</span></grow-button>`).join('')}
       </div>
       <div class="control">
         <grow-switch id="auto" aria-label="自动切景">自动切景</grow-switch>
         ${button('cue-open', 'film', '分镜台', '分镜', 'aria-expanded="false" aria-controls="cuts"')}
         ${button('configure', 'sliders', '画面调节', '调节', 'aria-expanded="false" aria-controls="settings"')}
       </div>
     </div>
     <div class="transport" role="group" aria-label="播放控制">
       <grow-button id="toggle" aria-label="播放" shape="circle">${glyph('play', 22)}</grow-button>
       ${button('stop', 'stop', '停止并回到开头', '', 'shape="circle"')}
       <span id="current"></span>
       <grow-slider id="seek" min="0" step="0.01" value="0" aria-label="播放位置（秒）"></grow-slider>
       <span id="length"></span>
       <i class="gap"></i>
       <span id="bar"></span>
       <canvas id="meter" width="172" height="58" aria-hidden="true"></canvas>
     </div>
   </div>
 </div>
 <grow-card id="settings" hidden aria-label="调节舞台画面" role="region">
   <grow-stack gap="13">
    <grow-stack row spread gap="8">
     <h2>画面调节</h2>
     <grow-stack row gap="2">
      <grow-button id="reset" variant="link">重置</grow-button>
      ${button('done', 'close', '收起调节', '', 'shape="circle" size="sm"')}
     </grow-stack>
    </grow-stack>
    <div><h3>场景配色</h3>
     <div id="palette" role="group" aria-label="场景配色">
       ${palettes.map(([name, ...colors], i) => `<grow-button variant="ghost" data-color="${i}" style="--swatch:linear-gradient(130deg,${colors.join(',')})" title="${name}" aria-label="${name}">${glyph('check', 16)}</grow-button>`).join('')}
     </div>
    </div>
    <grow-stack gap="4">
      ${Object.entries(ranges)
        .map(
          ([key, [min, max, name]]) =>
            `<grow-slider id="${key}" label="${name} (%)" min="${min}" max="${max}" step="1"></grow-slider>`
        )
        .join('')}
    </grow-stack>
    <div><h3>自动切景间隔</h3>
      <grow-segmented id="interval" label="自动切景间隔">
        ${[2, 4, 8, 16].map((n) => `<grow-option value="${n}">${n} 小节</grow-option>`).join('')}
      </grow-segmented>
    </div>
    <p class="small">拖动画面调整视角，双击回正。数字键 1–5 切换场景，H 隐藏控制栏。</p>
    <p class="small" id="limit" hidden>录像只包含画面和工程声音。单次最多 3 分钟或约 160 MB，暂停或离开页面时结束。</p>
    <p class="small" id="reduced" hidden>系统已减少动态。画面保持静止，可手动切换场景。</p>
    <div class="panel-tilt"><span id="engine"></span><grow-button id="save-last" hidden variant="link">再次保存录像</grow-button></div>
   </grow-stack>
 </grow-card>
 <grow-card id="cuts" hidden aria-label="分镜台" role="region">
   <grow-stack gap="11">
    <grow-stack row spread gap="6">
     <grow-stack row gap="10"><h2>分镜台</h2><span id="cue-total"></span></grow-stack>
     <grow-stack row gap="13">
       <grow-switch id="cue-mode" aria-label="按分镜演出">按分镜演出</grow-switch>
       ${button('cue-close', 'close', '收起分镜台', '', 'shape="circle" size="sm"')}
     </grow-stack>
    </grow-stack>
    <p>点小节写入 <b id="cue-paint"></b>，重复点按可移除。按住 Shift 点按可跳转。</p>
    <div id="cue-grid" role="group" aria-label="小节分镜"></div>
    <grow-stack row spread wrap gap="10">
      <grow-button id="cue-generate" variant="secondary" size="sm">${glyph('spark', 16)}生成分镜</grow-button>
      <grow-stack row gap="14">
       <grow-button id="cue-undo" variant="link" size="sm">撤销</grow-button>
       <grow-button id="cue-clear" variant="link" size="sm">清空</grow-button>
      </grow-stack>
    </grow-stack>
    <p id="cue-edit" role="status">仅保存在此浏览器，不随工程文件导出。</p>
   </grow-stack>
 </grow-card>
 <div id="recording" hidden aria-live="off"></div>
 <div id="message" role="status"></div>
 ${button('resume-hud', 'eye', '显示控制栏 (H)', '', 'hidden shape="circle"')}
 `
}
let active = null

// Mount an independent modal over the current transport. Closing this view
// leaves playback, tracks and history exactly where the performer left them.
export function openStage({ getState, readAudio, togglePlay, stop, seek, onClose = () => {} }) {
  if (active) return active
  const controller = new AbortController()
  const { signal } = controller
  const on = (el, type, callback, options = {}) => el.addEventListener(type, callback, { ...options, signal })
  const media = matchMedia('(prefers-reduced-motion: reduce)')
  const settings = loadSettings()
  const lastFocus = document.activeElement
  const fullscreenBefore = document.fullscreenElement
  const dialog = document.createElement('dialog')
  dialog.id = 'sonora-stage'
  dialog.setAttribute('aria-label', '音画舞台')
  dialog.setAttribute('data-grow-theme', 'dark')
  dialog.style.cssText =
    'background:#07080f;color:#fff;position:fixed;inset:0;width:100%;max-width:none;height:100%;max-height:none;margin:0;padding:0;overflow:hidden;border:0;border-radius:0;'
  const host = document.createElement('div')
  host.style.display = 'block'
  host.tabIndex = -1
  host.style.outline = 'none'
  host.toggleAttribute('data-pointer', !lastFocus?.matches(':focus-visible'))
  on(host, 'pointerdown', () => host.setAttribute('data-pointer', ''), { capture: true })
  on(host, 'keydown', () => host.removeAttribute('data-pointer'), { capture: true })
  const root = host.attachShadow({ mode: 'open' })
  root.innerHTML = markup()
  dialog.append(host)
  document.body.append(dialog)
  const q = (s) => root.querySelector(s)
  const by = (id) => root.getElementById(id)
  const all = (s) => [...root.querySelectorAll(s)]
  const click = (id, fn) => on(by(id), 'click', fn)
  const put = (el, text) => {
    if (el.textContent !== text) el.textContent = text
  }
  const title = (el, label) => {
    if (el.title === label) return
    el.title = label
    el.setAttribute('aria-label', label)
  }
  const previousOverflow = document.documentElement.style.overflow
  let raf = 0,
    idle = 0,
    notice = 0,
    recording = null,
    waiting = false,
    poster = null,
    renderer
  let cues
  let previousStep = null,
    previousPlaying,
    changeAt = 0,
    lastUI = -Infinity,
    preview = null,
    cycle = 0
  const mime = videoFormat()
  const meter = by('meter').getContext('2d')
  const mem = () => {
    try {
      localStorage.setItem(storage, JSON.stringify(settings))
    } catch {}
  }
  function message(text) {
    clearTimeout(notice)
    put(by('message'), text)
    notice = setTimeout(() => put(by('message'), ''), 2450)
  }
  function release() {
    if (signal.aborted) return
    active = null
    controller.abort()
    cancelAnimationFrame(raf)
    clearTimeout(idle)
    clearTimeout(notice)
    recording?.abort()
    poster = null
    if (document.fullscreenElement === host && !fullscreenBefore) document.exitFullscreen?.().catch(() => {})
    if (dialog.open) dialog.close()
    dialog.remove()
    document.documentElement.style.overflow = previousOverflow
    if (lastFocus?.isConnected) lastFocus.focus?.({ preventScroll: true })
    onClose()
  }
  const output = () =>
    getState()
      .project.title.replace(/[\\/:*?"<>|\n\r]/g, '-')
      .slice(0, 70) || 'Sonora'
  function requestExit() {
    if (recording || waiting) {
      if (recording) endCapture()
      message('正在整理录像，保存后可退出')
      return
    }
    release()
  }
  function panel(open, focus = true) {
    if (open) cutPanel(false, false)
    by('settings').hidden = !open
    by('configure').setAttribute('aria-expanded', String(open))
    if (focus) by(open ? 'done' : 'configure').focus({ preventScroll: true })
  }
  function cutPanel(open, focus = true) {
    if (open) panel(false, false)
    by('cuts').hidden = !open
    by('cue-open').setAttribute('aria-expanded', String(open))
    if (focus) by(open ? 'cue-close' : 'cue-open').focus({ preventScroll: true })
  }
  function hide(hidden) {
    panel(false, false)
    cutPanel(false, false)
    by('controls').hidden = hidden
    by('viewport').classList.toggle('centered', hidden)
    by('resume-hud').hidden = !hidden
    ;(hidden ? host : by('hide')).focus({ preventScroll: true })
    renderer.mark()
    wake()
  }
  function reveal() {
    if (!by('controls').hidden) return false
    hide(false)
    return true
  }
  function colors() {
    const choice = settings.colors[settings.scene]
    const tint = palettes[choice][1]
    host.style.setProperty('--tone', tint)
    for (const item of all('[data-color]'))
      item.setAttribute('aria-pressed', String(+item.dataset.color === choice))
    cues?.sync()
    renderer.mark()
  }
  function refresh() {
    const id = settings.scene
    put(by('visual-name'), scenes[id].name)
    put(by('scene-index'), pad(id + 1))
    put(by('subtitle'), sceneDescriptions[id])
    by('viewport').setAttribute('aria-label', scenes[id].name + '，' + sceneDescriptions[id])
    put(by('engine'), renderer.kind === 'webgl2' ? 'WebGL 2' : 'Canvas · 轻量模式')
    for (const item of all('[data-scene]'))
      item.setAttribute('aria-pressed', String(+item.dataset.scene === id))
    for (const field of Object.keys(ranges)) by(field).value = settings[field]
    by('interval').value = String(settings.interval)
    by('auto').checked = settings.auto && !media.matches
    for (const field of ['speed', 'gain', 'interval', 'auto']) by(field).disabled = media.matches
    by('reduced').hidden = !media.matches
    colors()
  }
  function select(scene, automatic = false) {
    settings.scene = (scene + scenes.length) % scenes.length
    if (!automatic) cycle = 0
    refresh()
    if (!automatic) {
      mem()
      wake()
    }
  }
  function fsChange() {
    const full = document.fullscreenElement === host
    q('#wide grow-icon').name = full ? 'minimize' : 'fullscreen'
    title(by('wide'), full ? '退出全屏 (F)' : '进入全屏 (F)')
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement === host) await document.exitFullscreen()
      else await host.requestFullscreen()
    } catch {
      message('此浏览器需要用系统全屏按钮')
    }
  }
  async function play() {
    if (waiting) return
    if (recording) endCapture()
    try {
      await togglePlay()
    } catch {
      message('无法播放，请检查工程音轨')
    }
    wake()
  }
  function halt() {
    if (recording) endCapture()
    stop()
    previousStep = null
    cycle = 0
    preview = null
    renderer.mark()
    wake()
  }
  function endCapture() {
    recording?.stop()
  }
  async function record() {
    if (recording) return endCapture()
    if (waiting || !mime || document.hidden) return
    waiting = true
    const trigger = by('record')
    trigger.loading = true
    try {
      if (!getState().playing) await togglePlay()
      if (signal.aborted) return
      const a = readAudio()?.analyser
      if (!a || !getState().playing) throw Error('No audio output')
      renderer.freezeSize(true)
      const name = output() + ' · 演出'
      recording = capture(renderer.canvas, a, mime, (blob, extension) => {
        recording = null
        if (signal.aborted) return
        renderer.freezeSize(false)
        by('recording').hidden = true
        trigger.setAttribute('aria-pressed', 'false')
        title(trigger, '录制演出')
        put(q('#record .desktop'), '录制')
        q('#record grow-icon').name = 'record'
        if (blob) {
          const file = name + '.' + extension
          poster = { blob, file }
          by('save-last').hidden = false
          download(blob, file)
          message('录像已生成，可在画面调节里再次保存')
        } else message('未能生成录像，请重试')
        reveal()
        wake()
      })
      trigger.setAttribute('aria-pressed', 'true')
      title(trigger, '结束录像并保存')
      put(q('#record .desktop'), '结束录像')
      q('#record grow-icon').name = 'stop'
      by('recording').hidden = false
      wake()
    } catch {
      renderer?.freezeSize(false)
      message('此浏览器无法录制带声视频，可以保存 PNG')
    } finally {
      waiting = false
      trigger.loading = false
    }
  }
  async function movie() {
    const opener = by('movie')
    if (recording || waiting) {
      message('请先结束当前录像')
      return
    }
    if (opener.loading || by('stage-movie')) return
    opener.loading = true
    panel(false, false)
    cutPanel(false, false)
    try {
      const { openFilm } = await import('./film.js')
      if (signal.aborted || recording || waiting) return
      await openFilm({
        root,
        signal,
        project: getState().project,
        settings: { ...settings, colors: settings.colors.slice(), auto: settings.auto && !media.matches },
        cues: cues.snapshot(),
        thumbs: all('.picks canvas'),
        name: output(),
        reduced: media.matches,
        pause: async () => {
          if (getState().playing) await togglePlay()
          wake()
        }
      })
    } catch (error) {
      if (!signal.aborted)
        message(error.message?.startsWith('此浏览器') ? error.message : '无法打开成片面板，请稍后再试')
    } finally {
      opener.loading = false
    }
  }
  async function shot() {
    if (by('capture').loading) return
    const name = output() + ' · ' + scenes[settings.scene].name
    by('capture').loading = true
    try {
      const image = await renderer.still()
      if (!image) throw Error('No image')
      download(image, name + '.png')
      message('纯画面 PNG 已生成')
    } catch {
      message('无法生成截图')
    } finally {
      by('capture').loading = false
    }
  }
  function updateMeter(audio, playing) {
    if (!meter) return
    meter.clearRect(0, 0, 172, 58)
    meter.fillStyle = '#fff'
    for (let i = 0; i < 24; i++) {
      const index = Math.floor(Math.pow(1.29, i))
      const level = playing && !media.matches ? (audio?.spectrum?.[index] || 0) / 255 : 0
      const height = 4 + level * 48
      meter.globalAlpha = 0.36 + 0.62 * level
      meter.fillRect(i * 7 + 1, 29 - height / 2, 4, height)
    }
  }
  function ui(state, audio, now) {
    const { project, playing } = state
    const { bpm, bars } = project
    const length = (bars * 240) / bpm
    const pos = preview ?? (state.step * 15) / bpm
    const seekControl = by('seek')
    if (playing !== previousPlaying) {
      q('#toggle grow-icon').name = playing ? 'pause' : 'play'
      title(by('toggle'), playing ? '暂停' : '播放')
    }
    put(by('song'), project.title)
    put(by('tempo'), bpm + ' BPM')
    put(by('current'), time(pos))
    put(by('bar'), '第 ' + Math.min(bars, Math.floor((pos * bpm) / 240) + 1) + ' / ' + bars + ' 小节')
    put(by('length'), time(length))
    if (+seekControl.max !== length) seekControl.max = String(length)
    if (preview === null) seekControl.value = String(pos)
    if (recording) put(by('recording'), 'REC  ' + time((now - recording.start) / 1000))
    updateMeter(audio, playing)
  }
  function tick(now) {
    if (signal.aborted || document.hidden) return
    const state = getState()
    const audio = state.playing && !media.matches ? readAudio() : null
    if (recording && !state.playing) endCapture()
    const { step, project, playing } = state
    cues.point(step, previousStep === null)
    if (playing && previousPlaying && previousStep != null && settings.auto && !media.matches) {
      let d = step - previousStep
      const loop = project.loop
      if (d < 0 && loop?.on) d += (loop.to - loop.from) * 16
      if (d > 0 && d < 8) cycle += d
      if (cycle + 1e-4 >= settings.interval * 16) {
        cycle %= settings.interval * 16
        select(settings.scene + 1, true)
      }
    }
    const force = !!recording && media.matches && now - lastUI > 55
    renderer.frame(state, audio, now, force)
    if (playing !== previousPlaying || now - lastUI >= 75 || now < lastUI) {
      ui(state, audio, now)
      lastUI = now
    }
    previousStep = step
    previousPlaying = playing
    if ((playing && !media.matches) || now < changeAt || recording) raf = requestAnimationFrame(tick)
    else idle = setTimeout(wakeIdle, playing ? 172 : 480)
  }
  function wakeIdle() {
    if (signal.aborted || document.hidden) return
    tick(performance.now())
  }
  function wake() {
    if (signal.aborted) return
    cancelAnimationFrame(raf)
    clearTimeout(idle)
    changeAt = performance.now() + 1510
    lastUI = -Infinity
    raf = requestAnimationFrame(tick)
  }
  try {
    document.documentElement.style.overflow = 'hidden'
    dialog.showModal()
    renderer = surface({
      host: by('viewport'),
      settings,
      signal,
      media,
      previews: all('.picks canvas'),
      onLoss() {
        endCapture()
        queueMicrotask(refresh)
      },
      onReveal() {
        if (!by('settings').hidden) {
          panel(false)
          return true
        }
        return reveal()
      },
      notify: message
    })
    by('record').hidden = by('limit').hidden = !mime
    supportedShapes().then((shapes) => {
      if (!signal.aborted) {
        by('movie').hidden = !shapes.length
        by('movie').setAttribute('data-ready', '')
      }
    })
    by('wide').hidden = !document.fullscreenEnabled || !host.requestFullscreen || !!fullscreenBefore
    on(document, 'fullscreenchange', fsChange)
    on(document, 'visibilitychange', () => {
      if (document.hidden) {
        endCapture()
        cancelAnimationFrame(raf)
        clearTimeout(idle)
      } else {
        previousStep = null
        renderer.mark()
        wake()
      }
    })
    on(window, 'pagehide', () => {
      endCapture()
    })
    on(media, 'change', () => {
      cycle = 0
      refresh()
      wake()
    })
    on(dialog, 'cancel', (e) => {
      e.preventDefault()
      if (!by('settings').hidden) panel(false)
      else if (!by('cuts').hidden) cutPanel(false)
      else if (!reveal()) requestExit()
    })
    on(dialog, 'close', release)
    on(host, 'keydown', (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing || e.defaultPrevented) return
      const focus = e.composedPath()[0]
      const input = focus.matches?.('input,select,textarea')
      if (/^Digit[1-5]$/.test(e.code) && !input) select(Number(e.code.at(-1)) - 1)
      else if (!input && e.code === 'KeyH') hide(!by('controls').hidden)
      else if (!input && e.code === 'KeyF' && !by('wide').hidden) fullscreen()
      else if (!input && e.code === 'Digit0') {
        renderer.resetView()
        wake()
      } else if (!input && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        if (e.shiftKey) {
          renderer.nudge(e.key === 'ArrowLeft' ? -0.25 : 0.25, 0)
          wake()
        } else select(settings.scene + (e.key === 'ArrowLeft' ? -1 : 1))
      } else if (!input && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        renderer.nudge(0, e.key === 'ArrowUp' ? -0.25 : 0.25)
        wake()
      } else if (!input && e.code === 'Space' && !focus.matches?.('button,a')) {
        if (!e.repeat) play()
      } else return
      e.stopPropagation()
      e.preventDefault()
    })
    cues = cueBank({
      by,
      settings,
      project: getState().project,
      signal,
      media,
      notify: message,
      apply: (cue) => {
        settings.colors[cue.scene] = cue.color
        select(cue.scene, true)
        renderer.mark()
      },
      mode: () => {
        settings.auto = false
        by('auto').checked = false
        cycle = 0
        mem()
      },
      seek: (step) => {
        previousStep = null
        seek(step)
        wake()
      }
    })
    click('cue-open', () => cutPanel(by('cuts').hidden))
    on(by('cuts'), 'click', wake)
    click('cue-close', () => cutPanel(false))
    click('back', requestExit)
    click('wide', fullscreen)
    click('hide', () => hide(true))
    click('resume-hud', () => hide(false))
    click('toggle', play)
    click('stop', halt)
    click('record', record)
    click('capture', shot)
    click('movie', movie)
    click('save-last', () => {
      if (poster) download(poster.blob, poster.file)
    })
    click('configure', () => panel(by('settings').hidden))
    click('done', () => panel(false))
    click('reset', () => {
      cues.disable()
      Object.assign(settings, defaults())
      cycle = 0
      refresh()
      renderer.zoom()
      renderer.resetView()
      mem()
      wake()
    })
    for (const item of all('[data-scene]')) on(item, 'click', () => select(+item.dataset.scene))
    for (const item of all('[data-color]'))
      on(item, 'click', () => {
        settings.colors[settings.scene] = +item.dataset.color
        colors()
        mem()
        wake()
      })
    on(by('auto'), 'change', () => {
      settings.auto = by('auto').checked
      if (settings.auto) cues.disable()
      cycle = 0
      mem()
    })
    on(by('interval'), 'change', () => {
      settings.interval = Number(by('interval').value)
      cycle = 0
      mem()
    })
    for (const field of Object.keys(ranges)) {
      const control = by(field)
      on(control, 'input', () => {
        settings[field] = +control.value
        if (field === 'zoom') renderer.zoom()
        renderer.mark()
        wake()
      })
      on(control, 'change', mem)
    }
    on(by('seek'), 'input', () => {
      preview = Number(by('seek').value)
      put(by('current'), time(preview))
    })
    on(by('seek'), 'change', () => {
      const step = (Number(by('seek').value) * getState().project.bpm) / 15
      preview = null
      previousStep = null
      cycle = 0
      seek(step)
      renderer.mark()
      wake()
    })
    on(by('seek'), 'focusout', () => {
      preview = null
    })
    on(host, 'pointerdown', (e) => {
      const path = e.composedPath()
      if (!by('settings').hidden && !path.includes(by('settings')) && !path.includes(by('configure')))
        panel(false, false)
      if (!by('cuts').hidden && path.includes(by('viewport'))) cutPanel(false, false)
    })
    on(
      host,
      'pointermove',
      (e) => {
        if (e.buttons && !getState().playing) wake()
      },
      { passive: true }
    )
    on(host, 'pointerup', wake, { passive: true })
    refresh()
    tick(performance.now())
    by('toggle').focus({ preventScroll: true })
    active = release
    return release
  } catch (error) {
    release()
    throw error
  }
}

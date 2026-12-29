import { notify, resolvedTheme, setTheme } from './grow.js'
import { demo, blank } from './demos.js'
import {
  newClip,
  STEPS,
  VOICES,
  clamp,
  allowed,
  firstFit,
  cloneClip,
  cloneProject,
  addNote,
  noteAt,
  atBar,
  isKit,
  pitchName,
  id,
  DRUMS
} from './model.js'
import { Transport, wrap } from './audio/transport.js'
import { waveFor } from './audio/voices.js'
import { Library, remember, recall } from './storage.js'
import { Session } from './session.js'
import { shell } from './ui/shell.js'
import { arrange, highlight, alignClip, barFrom } from './ui/arrange.js'
import { editor, inspector, keyValue } from './ui/editor.js'
import {
  $,
  $$,
  position,
  stamp,
  updateText,
  icon,
  active,
  toggle,
  stopEvent,
  knobs,
  syncKnob
} from './ui/parts.js'
import { bindEditing } from './ui/editing.js'
import { createDialogs } from './ui/dialogs.js'
import { curveCommand, tickCurve } from './ui/automation.js'
import { miniScope } from './ui/mini.js'
import { enterStage } from './ui/stage-entry.js'

$('#app').innerHTML = shell()
const mini = miniScope($('#miniScope'))
const store = new Library()
const ui = {
  half: 0,
  tool: 'pick',
  pane: 'edit',
  zoom: 38,
  octave: 60,
  velocity: 103,
  length: 2,
  armed: false,
  stage: false,
  clipBoard: null,
  lastMaster: 82,
  stagePending: false
}
const error = (e) => notify(e?.message || '操作未完成，请重试', { tone: 'error' })
const act = (name) => $('[data-act="' + name + '"]')
const session = new Session(demo(), change)
const s = session
const engine = new Transport(() => s.project, transportChanged)
const activeKeys = new Map()
const transport = $('#transport')
const dialog = $('#dialog')
let saveId = 0
const api = {
  s,
  ui,
  store,
  animate,
  engine,
  dialog,
  notify,
  error,
  act,
  draw,
  refreshEditor,
  highlightSelection,
  save,
  dispatch,
  playPad,
  releasePad,
  selectTrack,
  makeClip,
  load,
  updateMix,
  toggleRecord,
  prepare,
  seek
}
const dialogs = createDialogs(api)
api.dialogs = dialogs

function updateSaved(state) {
  store.state = state
  const el = $('#saved')
  el.dataset.state = state
  if (state === 'error') updateText($('#status'), '未能保存，请导出 JSON 或另存为副本')
  $('grow-icon', el).name = { saving: 'sync', saved: 'check', error: 'alert-circle', idle: 'save' }[state]
  const label = { saving: '保存中', saved: '已保存', error: '未保存', idle: '保存' }[state]
  updateText($('span', el), label)
  el.setAttribute('aria-label', label + (state === 'error' ? '，打开工程库备份' : '，保存到本机'))
}
async function save(explicit = false) {
  const key = ++saveId
  updateSaved('saving')
  try {
    await store.save(s.project)
    if (key === saveId) updateSaved('saved')
    if (explicit) notify('已保存在此浏览器')
    return true
  } catch (e) {
    if (key === saveId) updateSaved('error')
    if (explicit || store.available) error(e)
    return false
  }
}
async function load(project, existing = false) {
  await store.pending
  engine.stop()
  activeKeys.clear()
  ui.armed = false
  ui.half = 0
  ui.pane = 'edit'
  ui.zoom = 38
  ui.tool = 'pick'
  const data = existing ? store.activate(project) : project
  if (!existing) store.reset()
  s.load(data)
  prepare()
  $('#timeline').scrollTo(0, 0)
  if (existing) updateSaved('saved')
  else await save()
}
function refreshEditor(options) {
  animate()
  editor(s, ui, options)
  inspector(s)
  cacheFrames()
}
function draw(options = {}) {
  const p = s.project
  updateText($('#title'), p.title)
  document.title = p.title + ' · Sonora 声场'
  updateText($('#bpm'), p.bpm)
  updateText($('#swing'), p.swing + '% 摇摆')
  updateText($('#regionText'), p.bars + ' 小节')
  $('#region').setAttribute('aria-label', p.bars + ' 小节 · 工程长度与循环范围')
  $('#tools').value = ui.tool
  $('#masterVol').value = p.master
  updateText($('#masterLabel'), p.master + '%')
  $('#masterIcon grow-icon').name = p.master ? 'volume' : 'mute'
  toggle(act('add-track'), 'disabled', p.tracks.length >= 12)
  arrange(s, ui)
  refreshEditor(options)
  status()
  if (options.reveal) alignClip(s)
}
function status() {
  for (const op of ['duplicate', 'delete', 'clip-info']) toggle(act(op), 'disabled', !s.clip)
  toggle(act('undo'), 'disabled', !s.past.length)
  toggle(act('redo'), 'disabled', !s.future.length)
  act('undo').title = s.past.length ? '撤销 · ' + s.past.at(-1).label : '撤销'
  act('redo').title = s.future.length ? '重做 · ' + s.future.at(-1).label : '重做'
  active(act('loop'), s.project.loop.on)
  active(act('click'), engine.metronome)
  toggle(act('zoom-in'), 'disabled', ui.zoom >= 248)
  toggle(act('zoom-out'), 'disabled', ui.zoom <= 10)
  transportChanged()
}
function transportChanged() {
  priorStep = -1
  animate()
  const playing = engine.playing
  const play = $('#play')
  const desc = playing ? '暂停 (空格)' : '播放 (空格)'
  play.title = desc
  play.setAttribute('aria-label', desc)
  play.querySelector('grow-icon').name = playing ? 'pause' : 'play'
  document.body.toggleAttribute('data-playing', playing)
  if (!playing && !engine.pending && ui.armed) ui.armed = false
  for (const b of $$('[data-act=record]')) active(b, ui.armed)
  if ($('.arm')) updateText($('.arm span'), ui.armed ? '结束录入' : '实时录入')
  document.body.toggleAttribute('data-armed', ui.armed)
}
function change({ kind, label }) {
  if (kind !== 'load') save()
  if (kind === 'capture') {
    engine.updateScore()
    arrange(s, ui)
    cacheFrames()
    status()
    return
  }
  if (kind === 'mix') engine.syncMix()
  else if (kind !== 'visual') engine.reconcile()
  if (kind === 'mix' || kind === 'visual') {
    updateMix()
    status()
  } else {
    draw({ recenter: kind === 'load' || kind === 'undo' || kind === 'select', reveal: kind === 'select' })
  }
  if (label) updateText($('#status'), label)
}
function highlightSelection(recenter = false) {
  highlight(s, ui)
  refreshEditor({ recenter })
  status()
}
function updateMix() {
  for (const t of s.project.tracks) {
    for (const b of $$('[data-tid="' + t.id + '"]')) {
      active($('[data-act=mute]', b), t.muted)
      active($('[data-act=solo]', b), t.solo)
      if (b.matches('[data-strip],.lane'))
        toggle(b, 'data-quiet', t.muted || (s.project.tracks.some((track) => track.solo) && !t.solo))
      const vol = $('[data-volume]', b)
      if (vol) {
        vol.value = t.vol
        vol.style.setProperty('--at', t.vol + '%')
        updateText($('[data-strip-value]', b), t.vol + '%')
      }
    }
    for (const dial of $$('[data-knob][data-tid="' + t.id + '"]')) syncKnob(dial, t[dial.dataset.knob])
  }
  if ($('#trackVol')) $('#trackVol').value = s.track.vol
  updateText($('#trackLabel'), s.track.vol + '%')
  $('#masterVol').value = s.project.master
  updateText($('#masterLabel'), s.project.master + '%')
  $('#masterIcon grow-icon').name = s.project.master ? 'volume' : 'mute'
}
function selectTrack(t, clip, page = 0, edit = false) {
  const different = s.track !== t
  ui.half = 0
  const prior = s.clip
  if (different) {
    releaseAll()
    ui.octave = clamp(Math.floor(VOICES[t.voice][3] / 12) * 12, 24, 72)
  }
  if (!clip) clip = different ? atBar(t, Math.floor(engine.step / 16)) : prior
  if (edit) ui.pane = 'edit'
  s.select(t, clip, page)
  highlightSelection(true)
}
function makeClip(t, bar, bars = 1) {
  if (!allowed(t, bar, bars, s.project.bars)) return notify('这里没有足够的空位')
  s.edit(
    '创建片段',
    () => {
      const clip = newClip(bar, bars, t.name.slice(0, 21) + ' ' + stamp(t.clips.length + 1))
      t.clips.push(clip)
      s.select(t, clip)
      ui.pane = 'edit'
    },
    'select'
  )
}
function paste(source, t, exact) {
  if (!source) return
  if (isKit(t) !== source.kit) return notify('鼓组和旋律片段请分别粘贴')
  const clip = source.clip
  const start = exact ?? firstFit(t, Math.floor(engine.step / 16), clip.bars, s.project.bars)
  const extend = start === -1 && s.project.bars + clip.bars <= 64
  if (!extend && !allowed(t, start, clip.bars, s.project.bars))
    return notify('没有连在一起的空位，可先扩展工程长度')
  s.edit(
    '复制片段',
    () => {
      const c = cloneClip(clip, extend ? s.project.bars : start)
      if (extend) {
        if (s.project.loop.to === s.project.bars) s.project.loop.to += clip.bars
        s.project.bars += clip.bars
      }
      t.clips.push(c)
      s.select(t, c)
    },
    'select'
  )
}
function copy() {
  if (!s.clip) return
  return { clip: cloneClip(s.clip, 0), kit: isKit(s.track) }
}
function shiftBPM(delta) {
  const target = clamp(s.project.bpm + delta, 50, 200)
  if (target !== s.project.bpm) s.edit('调整速度', (p) => (p.bpm = target), 'score', 'tempo')
}
function zoom(factor) {
  const grid = $('#timeline'),
    ruler = $('#ruler')
  const rect = ruler.getBoundingClientRect()
  const view = grid.clientWidth - $('.ruler-left').offsetWidth
  const center = (grid.scrollLeft + view * 0.5) / rect.width
  ui.zoom = factor ? clamp((rect.width / s.project.bars) * factor, 10, 248) : 10
  $('#trackTable').style.setProperty('--unit', ui.zoom + 'px')
  grid.scrollLeft = center * ruler.offsetWidth - view * 0.5
  status()
}
function prepare() {
  const track = s.track
  ui.octave = clamp(Math.floor(VOICES[track.voice][3] / 12) * 12, 24, 72)
}
function seek(step) {
  engine.seek(step)
}
function toggleRecord() {
  ui.armed = !ui.armed
  if (ui.armed) {
    ui.pane = 'play'
    if (!engine.playing)
      engine.play().catch((e) => {
        ui.armed = false
        transportChanged()
        error(e)
      })
    notify('按键或轻触演奏区，音符会写入当前音轨')
  } else releaseAll()
  refreshEditor()
  transportChanged()
}
function playPad(p, key, velocity = ui.velocity) {
  if (activeKeys.has(key)) return
  const t = s.track
  const data = {
    p,
    step: engine.step,
    track: t.id,
    start: engine.ctx?.currentTime,
    interval: engine.interval
  }
  activeKeys.set(key, data)
  animate()
  engine.audition(t, p, velocity, key).catch(error)
  for (const pad of $$('[data-pad="' + p + '"]')) pad.dataset.down = ''
  updateText($('#noteReadout'), isKit(t) ? DRUMS.find((n) => n[0] === p)?.[1] : pitchName(p))
  if (!ui.armed || !engine.playing) return
  const pos = clamp(wrap(Math.round(engine.step), s.project.bars, s.project.loop), 0, s.project.bars * 16 - 1)
  const bar = Math.floor(pos / 16)
  try {
    s.edit(
      '录入音符',
      () => {
        let c = atBar(t, bar)
        if (!c) {
          c = newClip(bar, 1, '现场录入')
          t.clips.push(c)
        }
        const step = pos - c.start * 16
        const n = addNote(c, step, p, 1, velocity)
        s.select(t, c, Math.floor(step / 16))
        data.note = n
        data.clip = c
      },
      'capture',
      'record'
    )
  } catch (e) {
    error(e)
  }
}
function releasePad(key) {
  const active = activeKeys.get(key)
  if (!active) return
  activeKeys.delete(key)
  animate()
  engine.releaseKey(key)
  if (![...activeKeys.values()].some((k) => k.p === active.p))
    for (const pad of $$('[data-pad="' + active.p + '"]')) pad.removeAttribute('data-down')
  if (!activeKeys.size) updateText($('#noteReadout'), '就绪')
  if (
    active.note &&
    active.clip.notes.includes(active.note) &&
    s.project.tracks.find((t) => t.id === active.track && !isKit(t))?.clips.includes(active.clip)
  ) {
    const elapsed =
      engine.playing && active.interval
        ? (engine.ctx.currentTime - active.start) / active.interval
        : engine.step - active.step
    const duration = elapsed >= 0 ? Math.round(elapsed) : 1
    if (duration > 1)
      s.edit(
        '录入音符',
        () => {
          const { s: step, p, v } = active.note
          addNote(active.clip, step, p, duration, v)
        },
        'capture',
        'record'
      )
  }
}
function releaseAll() {
  for (const key of [...activeKeys.keys()]) releasePad(key)
  engine.releaseKeys()
}

async function dispatch(action, el) {
  try {
    const t = s.project.tracks.find((t) => t.id === el?.closest('[data-tid]')?.dataset.tid) || s.track
    switch (action) {
      case 'play':
        return await engine.toggle()
      case 'stop':
        releaseAll()
        engine.stop()
        return
      case 'home':
        engine.seek(0)
        $('#timeline').scrollLeft = 0
        return
      case 'record':
        return toggleRecord()
      case 'click':
        engine.setMetronome(!engine.metronome)
        status()
        return
      case 'loop':
        return s.edit('切换循环', (p) => {
          p.loop.on = !p.loop.on
        })
      case 'slower':
        return shiftBPM(-1)
      case 'faster':
        return shiftBPM(1)
      case 'zoom-in':
        return zoom(1.36)
      case 'zoom-out':
        return zoom(0.75)
      case 'fit':
        return zoom(0)
      case 'undo':
        return s.history(true)
      case 'redo':
        return s.history(false)
      case 'save':
        if (store.state === 'error') return dialogs('library')
        return save(true)
      case 'track':
        if (t === s.track) return dialogs('track-info')
        return selectTrack(t)
      case 'mute':
      case 'solo':
        return s.edit(
          action === 'mute' ? '切换静音' : '切换独奏',
          () => {
            const k = action === 'mute' ? 'muted' : 'solo'
            t[k] = !t[k]
          },
          'mix'
        )
      case 'master-mute':
        return s.edit(
          '主音量',
          (p) => {
            if (p.master) ui.lastMaster = p.master
            p.master = p.master ? 0 : ui.lastMaster
          },
          'mix'
        )
      case 'page-prev':
      case 'page-next': {
        const per = isKit(t) && matchMedia('(max-width:760px)').matches ? 2 : 1
        const pos = s.cursor.page * per + (per === 2 ? ui.half : 0) + (action === 'page-next' ? 1 : -1)
        if (!s.clip || pos < 0 || pos >= s.clip.bars * per) return
        ui.half = pos % per
        s.select(t, s.clip, Math.floor(pos / per))
        if (per === 2) {
          const at = s.cursor.page * 16 + ui.half * 8
          const n = s.clip.notes.find((n) => n.s >= at && n.s < at + 8)
          s.cursor.step = n?.s ?? at
          s.cursor.pitch = n?.p ?? 36
        }
        refreshEditor({ recenter: true })
        return
      }
      case 'oct-up':
      case 'oct-down':
        ui.octave = clamp(ui.octave + (action === 'oct-up' ? 12 : -12), 24, 72)
        refreshEditor()
        return
      case 'new-clip':
        return makeClip(s.track, Math.floor(engine.step / 16))
      case 'duplicate':
        if (s.clip)
          return paste(copy(), t, firstFit(t, s.clip.start + s.clip.bars, s.clip.bars, s.project.bars))
        return
      case 'copy':
        if (s.clip) {
          ui.clipBoard = copy()
          notify('已复制片段，可在选中音轨粘贴')
        }
        return
      case 'paste':
        if (ui.clipBoard) return paste(ui.clipBoard, t)
        return
      case 'delete':
        if (s.clip)
          s.edit(
            '移除片段',
            (_p, track, clip) => {
              track.clips = track.clips.filter((c) => c !== clip)
            },
            'select'
          )
        return
      case 'note-delete': {
        const n = noteAt(s.clip, s.cursor.step, s.cursor.pitch)
        if (n)
          s.edit('删除音符', (_p, _t, c) => {
            c.notes = c.notes.filter((item) => item !== n)
          })
        return
      }
      case 'theme': {
        const mode = resolvedTheme() === 'dark' ? 'light' : 'dark'
        const choice = mode === resolvedTheme('system') ? 'system' : mode
        remember('sonora:theme', choice)
        const rect = $('#theme').getBoundingClientRect()
        await setTheme(choice, { origin: { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 } })
        syncTheme()
        return
      }
      case 'stage':
        if (ui.stage || ui.stagePending) return
        releaseAll()
        ui.armed = false
        ui.stagePending = true
        transportChanged()
        try {
          await enterStage(api)
        } finally {
          ui.stagePending = false
        }
        return
      default:
        if (action.startsWith('curve-') && action !== 'curve-shape') return curveCommand(api, action)
        return await dialogs(action)
    }
  } catch (e) {
    error(e)
  }
}
function syncTheme() {
  mini.reset()
  if (document.body.hasAttribute('data-ready')) animate()
  const dark = resolvedTheme() === 'dark'
  $('#theme grow-icon').name = dark ? 'sun' : 'moon'
  const name = dark ? '切换浅色' : '切换深色'
  $('#theme').title = name
  $('#theme').setAttribute('aria-label', name)
  $('meta[name="theme-color"]').content = getComputedStyle(document.documentElement)
    .getPropertyValue('--grow-canvas')
    .trim()
}
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', syncTheme)
window.addEventListener('grow-theme-change', syncTheme)
syncTheme()
function bind() {
  $('#app').addEventListener('click', (e) => {
    if (e.defaultPrevented || ui.stage) return
    const b = e.target.closest('[data-act]')
    if (b && !b.disabled) dispatch(b.dataset.act, b)
  })
  $('#editorTools').addEventListener('change', (e) => {
    if (e.target.id !== 'laneType') return
    ui.lane = e.target.value
    ui.curveStep = null
    refreshEditor()
    $('#laneType grow-option[value="' + ui.lane + '"]')?.focus({ preventScroll: true })
  })
  $('#panes').addEventListener('change', (e) => {
    releaseAll()
    ui.pane = e.currentTarget.value
    refreshEditor({ recenter: true })
  })
  $('#tools').addEventListener('change', (e) => {
    ui.tool = e.currentTarget.value
    highlight(s, ui)
  })
  window.addEventListener('resize', animate)
  window.addEventListener('blur', releaseAll)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) releaseAll()
    else animate()
  })
  window.addEventListener('beforeunload', (event) => {
    if (store.state === 'error' && s.revision > 0) {
      event.preventDefault()
      event.returnValue = true
    }
  })
  window.addEventListener('pagehide', () => {
    releaseAll()
    engine.stop()
  })
  bindEditing({ ...api, releaseAll })
  matchMedia('(max-width:760px)').addEventListener('change', () => {
    ui.half = Math.floor((s.cursor.step % 16) / 8)
    refreshEditor({ recenter: true })
    animate()
  })
}
let frame = 0,
  nodes = {},
  until = 0
function animate() {
  until = performance.now() + 2550
  if (!frame && !document.hidden && !ui.stage) frame = requestAnimationFrame(tick)
}
function cacheFrames() {
  nodes = {
    table: $('#trackTable'),
    grid: $('#timeline'),
    ruler: $('#ruler'),
    position: $('#position'),
    time: $('#clock'),
    drum: $$('.steps-line'),
    roll: $('.roll-playhead'),
    curve: ui.pane === 'auto' ? $('#work') : null,
    meters: $$('[data-meter]').map((el) => ({ key: el.dataset.meter, parts: $$('i', el) }))
  }
  priorStep = -1
}
let priorStep = -1,
  priorCentisecond = -1
function tick() {
  frame = 0
  if (document.hidden || ui.stage || ui.jam || !nodes.table) return
  const p = s.project,
    x = engine.step
  const n = Math.floor(x),
    elapsed = Math.floor(((x * 15) / p.bpm) * 100)
  if (elapsed !== priorCentisecond) {
    priorCentisecond = elapsed
    const sec = Math.floor(elapsed / 100)
    const body = stamp(Math.floor(sec / 60)) + ':' + stamp(sec % 60)
    if (nodes.time.firstChild.nodeValue !== body) nodes.time.firstChild.nodeValue = body
    updateText(nodes.time.lastElementChild, '.' + stamp(elapsed % 100))
  }
  if (n !== priorStep) {
    priorStep = n
    toggle(nodes.table, 'data-origin', x === 0)
    updateText(nodes.position, position(x).join(' · '))
    const light = s.clip && Math.floor(x / 16) === s.clip.start + s.cursor.page
    for (const line of nodes.drum) {
      for (const [i, el] of Array.from(line.children).entries())
        toggle(el, 'data-live', engine.playing && light && n % 16 === i)
    }
  }
  const percent = x / (p.bars * 16)
  nodes.table.style.setProperty('--play', percent)
  if (nodes.curve) tickCurve(nodes.curve, x)
  if (nodes.roll) {
    const offset = x / 16 - s.clip.start - s.cursor.page
    nodes.roll.hidden = offset < 0 || offset >= 1
    if (!nodes.roll.hidden) nodes.roll.style.left = offset * 100 + '%'
  }
  if (engine.playing && ui.follow !== false && !ui.drag) {
    const pos = nodes.ruler.offsetWidth * percent
    const view = nodes.grid.clientWidth - $('.ruler-left').offsetWidth
    if (pos < nodes.grid.scrollLeft - 4 || pos > nodes.grid.scrollLeft + view - 5)
      nodes.grid.scrollLeft = Math.max(0, pos - view * 0.12)
  }
  const audio = engine.readAudio()
  const now = performance.now()
  mini.render(now, s.track, audio, engine.playing)
  ui.monitor?.(audio, now)
  for (const m of nodes.meters) {
    const idx = p.tracks.findIndex((t) => t.id === m.key)
    m.parts.forEach((el, i) => {
      const level = m.key === 'master' ? (i ? audio.right : audio.left) : audio.levels[idx]
      const pct = level > 0 ? clamp(1 + Math.log10(level) * 0.53, 0, 1) : 0
      el.style.setProperty('--peak', pct)
    })
  }
  if (engine.playing || activeKeys.size || performance.now() < until) frame = requestAnimationFrame(tick)
}
function warm() {
  const t = s.project.tracks.flatMap((t) => t.clips.slice(0, 1).flatMap((c) => c.notes.map((n) => [t, n.p])))
  const pool = () => {
    const now = performance.now()
    while (t.length && performance.now() - now < 5) waveFor(...t.shift())
    if (t.length) setTimeout(pool, 28)
  }
  setTimeout(pool, 50)
}
async function boot() {
  const existing = await store.init()
  if (existing) s.project = existing
  s.select(s.project.tracks[0], s.project.tracks[0].clips[0])
  prepare()
  bind()
  draw({ recenter: true })
  if (!existing) save()
  else updateSaved('saved')
  animate()
  warm()
  document.body.dataset.ready = ''
}
boot().catch((e) => {
  error(e)
  console.error(e)
})

import { barFrom, alignClip } from './arrange.js'
import { dragCurve, curveKey } from './automation.js'
import { keyValue } from './editor.js'
import { syncKnob, knobs, $, $$, stopEvent, active, toggle, icon, updateText } from './parts.js'
import {
  isKit,
  isAudio,
  atBar,
  allowed,
  firstFit,
  newClip,
  clamp,
  cloneClip,
  splitClip,
  resizeClip,
  addNote,
  noteAt,
  DRUMS,
  STEPS,
  pitchName
} from '../model.js'
import { tracker } from 'grow-motion/gesture'
import { spring, magnet } from 'grow-motion/physics'

// Let the pointer settle with the final drag velocity. The actual audio
// parameter stops exactly where the user lets go.
function settleDial(el, speed) {
  if (!el.animate || matchMedia('(prefers-reduced-motion:reduce)').matches || Math.abs(speed) < 28) return
  const path = spring(0, 0, { velocity: clamp(-speed * 0.33, -170, 170), stiffness: 750, damping: 28 })
  const frames = Array.from({ length: 25 }, (_, i) => ({
    transform: 'rotate(' + path.at(i * 15).value + 'deg)'
  }))
  $('i', el).animate(frames, { duration: 360 })
}

export function bindEditing(api) {
  const {
    s,
    ui,
    engine,
    dialog,
    notify,
    error,
    dispatch,
    playPad,
    releasePad,
    highlightSelection,
    selectTrack,
    refreshEditor,
    makeClip,
    dialogs
  } = api
  const app = $('#app')
  const hint = $('#hint')
  let cancel,
    swallow = 0,
    slider,
    paintId
  const message = (text, x, y) => {
    hint.hidden = false
    updateText(hint, text)
    hint.style.left = clamp(x + 10, 5, innerWidth - hint.offsetWidth - 10) + 'px'
    hint.style.top = clamp(y - 42, 6, innerHeight - 40) + 'px'
  }
  function gesture(start, { move, finish, abort, target, immediate = false }) {
    cancel?.()
    const x = start.clientX,
      y = start.clientY
    const life = new AbortController()
    const options = { capture: true, signal: life.signal }
    const surface = target || start.target
    const id = start.pointerId
    let moved = immediate
    function onMove(e) {
      if (e.pointerId !== id) return
      if (!moved && Math.hypot(e.clientX - x, e.clientY - y) < 5) return
      if (e.cancelable) e.preventDefault()
      moved = true
      move?.(e, e.clientX - x, e.clientY - y)
    }
    function final(e, aborted = false) {
      if (e && e.pointerId !== id) return
      life.abort()
      cancel = null
      if (surface.hasPointerCapture?.(id)) surface.releasePointerCapture(id)
      hint.hidden = true
      ui.drag = false
      if (moved || aborted) swallow = performance.now() + 380
      try {
        if (aborted) {
          abort?.()
          return
        }
        if (moved && move) move(e, e.clientX - x, e.clientY - y)
        hint.hidden = true
        finish?.(e, moved)
      } catch (err) {
        error(err)
      }
    }
    cancel = () => final(null, true)
    ui.drag = true
    window.addEventListener('blur', cancel, { signal: life.signal })
    document.addEventListener('visibilitychange', cancel, options)
    document.addEventListener('pointermove', onMove, { ...options, passive: false })
    document.addEventListener('pointerup', (e) => final(e), options)
    document.addEventListener('pointercancel', (e) => final(e, true), options)
    surface.addEventListener(
      'lostpointercapture',
      (e) => {
        if (e.target === surface) final(e, true)
      },
      options
    )
    try {
      surface.setPointerCapture(id)
    } catch {
      /* synthetic event */
    }
  }
  function cover(e) {
    const el = e.target.closest('.lane')
    if (!el || cancel || e.pointerType === 'touch') return
    const ghost = $('.add-outline', el)
    if (!ghost) return
    const bar = Math.floor(barFrom(e.clientX, el))
    ghost.hidden = !!e.target.closest('[data-clip]') || ui.tool === 'split'
    ghost.style.cssText = '--len:1;--at:' + bar
  }
  app.addEventListener('pointermove', cover)
  app.addEventListener('pointerout', (e) => {
    const lane = e.target.closest('.lane')
    if (lane && !lane.contains(e.relatedTarget)) $('.add-outline', lane).hidden = true
  })
  app.addEventListener(
    'click',
    (e) => {
      if (swallow > performance.now() && e.detail) {
        swallow = 0
        stopEvent(e)
      }
    },
    true
  )
  function timeline(e, clipNode, lane) {
    const origin = s.project.tracks.find((t) => t.id === lane.dataset.tid)
    const clip = clipNode && origin.clips.find((c) => c.id === clipNode.dataset.clip)
    const edge = e.target.hasAttribute('data-edge') && ui.tool !== 'split'
    const startX = barFrom(e.clientX, lane)
    const initial = clamp(Math.floor(startX), 0, s.project.bars - 1)
    const table = $('#timeline')
    const source = clip?.start ?? initial
    const copy = clip && e.altKey && !edge
    const ghost = document.createElement('div')
    ghost.className = 'drag-ghost'
    const hover = $('.add-outline', lane)
    hover.hidden = true
    let dest = origin,
      bar = source,
      bars = clip?.bars ?? 1,
      ok = false
    const cleanup = () => {
      clipNode?.removeAttribute('data-dragging')
      ghost.remove()
    }
    function split(x) {
      if (!clip) return
      if (clip.bars === 1) return notify('至少需要两小节才能切分')
      const mark = clamp(Math.round(x), clip.start + 1, clip.start + clip.bars - 1)
      s.edit(
        '切分片段',
        () => {
          const part = splitClip(origin, clip, mark)
          s.select(origin, part)
        },
        'select'
      )
    }
    gesture(e, {
      abort: cleanup,
      target: clipNode || lane,
      move: (event, dx) => {
        if (event.type === 'pointermove') {
          const bounds = table.getBoundingClientRect()
          if (event.clientX > bounds.right - 25) table.scrollLeft += 11
          if (event.clientX < $('.ruler-left').getBoundingClientRect().right + 20) table.scrollLeft -= 11
        }
        const to = barFrom(event.clientX, lane)
        if (ui.tool === 'split' && clip) {
          message(
            '切分 · 第 ' + (clamp(Math.round(to), clip.start + 1, clip.start + clip.bars - 1) + 1) + ' 小节',
            event.clientX,
            event.clientY
          )
          return
        }
        if (edge && clip) {
          bars = clamp(clip.bars + Math.round(to - startX), 1, Math.min(16, s.project.bars - source))
        } else if (clip) {
          if (!copy) clipNode.dataset.dragging = ''
          const under = document.elementFromPoint(event.clientX, event.clientY)?.closest('.lane')
          const other = s.project.tracks.find((t) => t.id === under?.dataset.tid)
          if (other) dest = other
          bar = clamp(source + Math.round(to - startX), 0, s.project.bars - bars)
        } else {
          const end = clamp(Math.floor(to), 0, s.project.bars - 1)
          bar = Math.min(end, initial)
          bars = clamp(Math.abs(end - initial) + 1, 1, 16)
        }
        const over = document.elementFromPoint(event.clientX, event.clientY)?.closest('.lane')
        const valid =
          !!over &&
          isKit(origin) === isKit(dest) &&
          allowed(dest, bar, bars, s.project.bars, copy ? '' : clip?.id)
        ok = valid
        const surface = $('.lane[data-tid="' + dest.id + '"]')
        if (ghost.parentElement !== surface) surface.append(ghost)
        ghost.style.cssText = '--at:' + bar + ';--len:' + bars
        toggle(ghost, 'data-bad', !ok)
        ghost.textContent = ok ? (edge ? '调整' : copy ? '复制' : clip ? '移动' : '绘制') : '不可放置'
        message('第 ' + (bar + 1) + ' 小节 · 长 ' + bars + ' 小节', event.clientX, event.clientY)
      },
      finish: (event, moved) => {
        cleanup()
        if (ui.tool === 'split') return split(barFrom(event.clientX, lane))
        if (!moved) {
          if (clip) {
            if (
              e.detail > 1 ||
              (s.clip === clip &&
                e.pointerType === 'touch' &&
                ui.pane === 'edit' &&
                matchMedia('(max-width:760px)').matches)
            ) {
              dialogs('clip-info')
            } else
              selectTrack(origin, clip, clamp(initial - clip.start, 0, clip.bars - 1), ui.pane !== 'auto')
          } else if (ui.tool === 'pen' || e.pointerType === 'touch') makeClip(origin, initial)
          else {
            engine.seek(initial * 16)
            if (s.track !== origin) selectTrack(origin)
            notify('双击或拖动空白小节可创建片段')
          }
          return
        }
        if (!ok) return
        if (!clip) return makeClip(dest, bar, bars)
        if (edge) {
          if (bars === clip.bars) return
          s.edit(
            '调整片段长度',
            () => {
              resizeClip(clip, bars)
              s.select(origin, clip)
            },
            'select'
          )
        } else if (copy || bar !== source || dest !== origin) {
          s.edit(
            copy ? '复制片段' : '移动片段',
            () => {
              const next = copy ? cloneClip(clip, bar) : clip
              if (!copy) origin.clips = origin.clips.filter((c) => c !== clip)
              next.start = bar
              dest.clips.push(next)
              s.select(dest, next)
            },
            'select'
          )
        }
      }
    })
  }
  function emitStep(el, pitch, step, add, vel) {
    const note = noteAt(s.clip, step, pitch)
    if (add && !note) {
      addNote(s.clip, step, pitch, 1, vel)
      engine.audition(s.track, pitch, vel).catch(error)
    }
    if (!add && note) s.clip.notes = s.clip.notes.filter((n) => n !== note)
    s.cursor.step = step
    s.cursor.pitch = pitch
    if (el) {
      active(el, add)
      el.style.setProperty('--power', (add ? vel : 0) + '%')
    }
  }
  function paint(e, el) {
    const initial = s.snapshot()
    const add = !noteAt(s.clip, +el.dataset.s, +el.dataset.p)
    const velocity = ui.velocity
    const touched = new Set()
    const first = el
    function stroke(node) {
      if (!node || touched.has(node)) return
      touched.add(node)
      emitStep(node, +node.dataset.p, +node.dataset.s, add, velocity)
    }
    stroke(first)
    gesture(e, {
      immediate: true,
      move: (event) => {
        const el = document.elementFromPoint(event.clientX, event.clientY)?.closest('.step')
        stroke(el)
      },
      finish: () => s.finish(initial, add ? '绘制鼓点' : '擦除鼓点', 'score'),
      abort: () => {
        s.restore(initial)
        api.draw()
      }
    })
  }
  function gridPosition(grid, x, y) {
    const rect = grid.getBoundingClientRect()
    return {
      s: s.cursor.page * 16 + clamp(Math.floor(((x - rect.left) / rect.width) * 16), 0, 15),
      p: 95 - clamp(Math.floor(((y - rect.top) / rect.height) * 72), 0, 71)
    }
  }
  function pitch(e, node, grid) {
    const at = gridPosition(grid, e.clientX, e.clientY)
    const n = node && noteAt(s.clip, +node.dataset.s, +node.dataset.p)
    const length = s.clip.bars * 16
    const scale = grid.getBoundingClientRect()
    const moving = n && ui.tool !== 'pen'
    const stretch = !!e.target.closest('[data-stretch]')
    const start = n ? n.s : at.s
    const key = n ? n.p : at.p
    const d = n ? n.d : ui.length
    const v = n ? n.v : ui.velocity
    let pos = start,
      p = key,
      dur = Math.min(d, length - pos)
    const guide = document.createElement('span')
    guide.className = 'midi-note pending-note'
    const paint = () => {
      const x = Math.max(pos - s.cursor.page * 16, 0)
      guide.style.cssText =
        '--x:' +
        x +
        ';--y:' +
        (95 - p) +
        ';--duration:' +
        Math.max(1, Math.min(16 - x, dur + Math.min(0, pos - s.cursor.page * 16))) +
        ';--level:.9'
      guide.textContent = pitchName(p)
    }
    const clean = () => {
      guide.remove()
      node?.removeAttribute('data-dragging')
    }
    gesture(e, {
      target: node || grid,
      abort: clean,
      move: (evt, dx, dy) => {
        if (!guide.isConnected) grid.append(guide)
        if (n) node.dataset.dragging = ''
        const delta = Math.round((dx / scale.width) * 16)
        if (stretch) {
          dur = clamp(d + delta, 1, length - start)
        } else if (moving) {
          pos = clamp(start + delta, 0, length - dur)
          p = clamp(key - Math.round((dy / scale.height) * 72), 24, 95)
        } else {
          const to = gridPosition(grid, evt.clientX, evt.clientY)
          pos = Math.min(at.s, to.s)
          dur = Math.abs(at.s - to.s) + 1
        }
        paint()
        message(pitchName(p) + ' · ' + dur + ' 步', evt.clientX, evt.clientY)
      },
      finish: (_, moved) => {
        clean()
        s.cursor.pitch = p
        s.cursor.step = pos
        if (!moved && n && ui.tool !== 'pen') {
          engine.audition(s.track, p, v, null, Math.min(5, dur)).catch(error)
          if (s.cursor.step < s.cursor.page * 16) s.cursor.page = Math.floor(pos / 16)
          refreshEditor()
          return
        }
        s.edit(!moved && n ? '擦除音符' : n ? '修改音符' : '添加音符', () => {
          if (n) s.clip.notes = s.clip.notes.filter((item) => item !== n)
          if (moved || !n) {
            const added = addNote(s.clip, pos, p, dur, v)
            s.cursor.page = Math.floor(pos / 16)
            engine.audition(s.track, p, v, null, Math.min(5, dur)).catch(error)
          }
        })
      }
    })
  }
  function alterKnob(el, val) {
    const t = s.project.tracks.find((t) => t.id === el.dataset.tid)
    if (!t) return
    const key = el.dataset.knob
    const [, lo, hi] = knobs[key]
    t[key] = clamp(Math.round(val), lo, hi)
    for (const knob of $$('[data-knob="' + key + '"][data-tid="' + t.id + '"]')) syncKnob(knob, t[key])
    engine.syncMix()
  }
  function dial(e, el) {
    const initial = s.snapshot()
    const key = el.dataset.knob
    const base = +el.getAttribute('aria-valuenow')
    const step = key === 'pan' ? 1.3 : 0.75
    const sample = tracker(90)
    sample.push(e.clientY, e.timeStamp)
    gesture(e, {
      target: el,
      move: (evt, dx, dy) => {
        sample.push(evt.clientY, evt.timeStamp)
        const next = base + (dx * 0.56 - dy) * step * (evt.shiftKey ? 0.15 : 1)
        alterKnob(el, key === 'pan' && !evt.shiftKey ? magnet(next, 0, 4, 0.85) : next)
        message(el.getAttribute('aria-valuetext'), evt.clientX, evt.clientY)
      },
      abort: () => alterKnob(el, base),
      finish: (event, moved) => {
        if (moved) settleDial(el, sample.velocity)
        if (!moved && event.detail === 2) alterKnob(el, knobs[key][3])
        if (+el.getAttribute('aria-valuenow') !== base)
          s.finish(initial, '调整' + knobs[key][0], 'mix', 'dial' + el.dataset.tid + key)
      }
    })
  }
  function sliderMove(e) {
    const el = e.target
    if (!el.matches('#masterVol,#trackVol,[data-volume]')) return
    if (!slider || slider.node !== el) {
      finishSlider()
      slider = { node: el, before: s.snapshot() }
    }
    const v = clamp(+el.value, 0, 100)
    if (el.id === 'masterVol') s.project.master = v
    else {
      const t = el.dataset.volume ? s.project.tracks.find((t) => t.id === el.dataset.volume) : s.track
      t.vol = v
    }
    api.updateMix()
    engine.syncMix()
  }
  function finishSlider() {
    if (!slider) return
    const { node, before } = slider
    slider = null
    s.finish(before, '调整音量', 'mix', 'volume' + (node.id || node.dataset.volume))
  }
  app.addEventListener('input', sliderMove)
  app.addEventListener('change', finishSlider)
  app.addEventListener('focusout', finishSlider)
  document.addEventListener('pointerdown', (e) => {
    if (ui.stage || dialog.open || e.button !== 0 || !app.contains(e.target)) return
    swallow = 0
    const target = e.target
    const pad = target.closest('[data-pad]')
    if (pad) {
      if (e.cancelable) e.preventDefault()
      const key = 'ptr' + e.pointerId
      try {
        pad.setPointerCapture(e.pointerId)
      } catch {}
      playPad(+pad.dataset.pad, key)
      return
    }
    if (!e.isPrimary) return
    const curve = target.closest('.curve-grid')
    if (curve) return dragCurve(api, e, curve, gesture, message)
    const step = target.closest('.step')
    if (step) return paint(e, step)
    const ruler = target.closest('#ruler')
    if (ruler) {
      const f = (evt) => engine.seek(clamp(barFrom(evt.clientX) * 16, 0, s.project.bars * 16 - 0.01))
      gesture(e, {
        target: ruler,
        move: f,
        finish: (evt, moved) => {
          if (!moved) engine.seek(clamp(Math.floor(barFrom(e.clientX)), 0, s.project.bars - 1) * 16)
        }
      })
      return
    }
    const lane = target.closest('.lane')
    if (lane) return timeline(e, target.closest('[data-clip]'), lane)
    const grid = target.closest('.pitch-grid')
    if (grid) return pitch(e, target.closest('.midi-note'), grid)
    const knob = target.closest('[data-knob]')
    if (knob) return dial(e, knob)
    const splitter = target.closest('#splitter')
    if (splitter) {
      const old = $('#arrange').offsetHeight
      const prior = $('#app').style.getPropertyValue('--arrH')
      gesture(e, {
        target: splitter,
        move: (_e, _x, y) => resize(old + y),
        abort: () => $('#app').style.setProperty('--arrH', prior)
      })
    }
  })
  function resize(height) {
    const total = $('main').clientHeight
    const max = total - $('#transport').offsetHeight - 219
    const n = clamp(height, 215, max)
    $('#app').style.setProperty('--arrH', (100 * n) / total + '%')
    $('#splitter').setAttribute('aria-valuenow', Math.round((100 * n) / total))
  }
  for (const type of ['pointerup', 'pointercancel'])
    document.addEventListener(type, (e) => {
      releasePad('ptr' + e.pointerId)
    })
  app.addEventListener('dblclick', (e) => {
    const el = e.target
    const clip = el.closest('[data-clip]')
    const knob = el.closest('[data-knob]')
    const lane = el.closest('.lane')
    if (clip) {
      const t = s.project.tracks.find((t) => t.id === lane.dataset.tid)
      s.select(
        t,
        t.clips.find((c) => c.id === clip.dataset.clip)
      )
      dialogs('clip-info')
    } else if (knob) {
      s.edit('复位参数', () => alterKnob(knob, knobs[knob.dataset.knob][3]), 'mix')
    } else if (lane && ui.tool !== 'pen') {
      const t = s.project.tracks.find((t) => t.id === lane.dataset.tid)
      makeClip(t, Math.floor(barFrom(e.clientX)))
    } else if (el.closest('.midi-note')) dispatch('note-delete')
    else if (el.closest('#splitter')) $('#app').style.removeProperty('--arrH')
  })
  app.addEventListener('contextmenu', (e) => {
    const clipNode = e.target.closest('[data-clip]')
    if (clipNode) {
      e.preventDefault()
      const t = s.project.tracks.find((t) => t.id === clipNode.closest('.lane').dataset.tid)
      selectTrack(
        t,
        t.clips.find((c) => c.id === clipNode.dataset.clip)
      )
      dialogs('clip-info')
    }
    const note = e.target.closest('.midi-note,.step')
    if (note) {
      e.preventDefault()
      s.cursor.pitch = +note.dataset.p
      s.cursor.step = +note.dataset.s
      if (note.classList.contains('midi-note')) dispatch('note-delete')
      else dialogs('velocity')
    }
  })
  app.addEventListener('click', (e) => {
    if (e.detail !== 0) return
    const node = e.target.closest('[data-clip],.midi-note,.step,[data-pad],[data-bar]')
    if (!node) return
    const d = node.dataset
    if (d.clip) {
      const t = s.project.tracks.find((t) => t.id === node.closest('[data-tid]').dataset.tid)
      selectTrack(
        t,
        t.clips.find((c) => c.id === d.clip),
        0,
        true
      )
      $('.lane [data-clip][aria-pressed=true]')?.focus({ preventScroll: true })
    } else if (d.bar !== undefined) engine.seek(+d.bar * 16)
    else if (d.pad) engine.audition(s.track, +d.pad, ui.velocity).catch(error)
    else if (d.p) {
      s.cursor.step = +d.s
      s.cursor.pitch = +d.p
      if (node.classList.contains('step')) {
        s.edit('切换鼓点', () => emitStep(null, +d.p, +d.s, !noteAt(s.clip, +d.s, +d.p), ui.velocity))
        focusCell(+d.s, +d.p)
      } else dialogs('velocity')
    }
  })
  const focusCell = (step, p) => {
    const cell = $('.step[data-s="' + step + '"][data-p="' + p + '"]')
    if (!cell) return
    for (const i of $$('.step[tabindex="0"]')) i.tabIndex = -1
    cell.tabIndex = 0
    cell.focus()
  }
  window.addEventListener('keydown', (e) => {
    if (ui.stage || dialog.open || e.defaultPrevented || e.isComposing) return
    if (e.key === 'Escape' && cancel) {
      stopEvent(e)
      cancel()
      return
    }
    if (cancel) return
    const target = e.target
    const cmd = e.metaKey || e.ctrlKey
    const typed = e.composedPath()[0]
    if (typed.matches?.('textarea,select,[contenteditable=true],input:not([type=range])')) return
    const key = e.key.toLowerCase()
    if (cmd && !e.altKey) {
      const op = {
        s: 'save',
        z: e.shiftKey ? 'redo' : 'undo',
        y: 'redo',
        c: 'copy',
        v: 'paste',
        d: 'duplicate'
      }[key]
      if (!op || (key === 'c' && !getSelection().isCollapsed)) return
      stopEvent(e)
      if (!e.repeat) dispatch(op)
      return
    }
    if (cmd || e.altKey) return
    if (target.closest('.curve-grid') && curveKey(api, e)) return
    if (target.matches('.step') && e.key.startsWith('Arrow')) {
      stopEvent(e)
      const x = +target.dataset.s,
        y = DRUMS.findIndex(([p]) => p === +target.dataset.p)
      const dx = key === 'arrowleft' ? -1 : key === 'arrowright' ? 1 : 0
      const dy = key === 'arrowup' ? -1 : key === 'arrowdown' ? 1 : 0
      const half = matchMedia('(max-width:760px)').matches
      const a = s.cursor.page * 16 + (half ? ui.half * 8 : 0)
      focusCell(clamp(x + dx, a, a + (half ? 7 : 15)), DRUMS[clamp(y + dy, 0, 5)][0])
      return
    }
    if (target.matches('[data-knob]')) {
      const delta = { arrowup: 1, arrowdown: -1, arrowright: 1, arrowleft: -1, home: -400, end: 400 }[key]
      if (delta) {
        stopEvent(e)
        s.edit(
          '调整参数',
          () => alterKnob(target, +target.getAttribute('aria-valuenow') + delta * (e.shiftKey ? 10 : 1)),
          'mix',
          'dial' + target.dataset.tid + target.dataset.knob
        )
        return
      }
    }
    if (target.id === 'splitter' && ['arrowup', 'arrowdown'].includes(key)) {
      stopEvent(e)
      resize($('#arrange').offsetHeight + (key === 'arrowup' ? -18 : 18))
      return
    }
    if (target.matches('.pitch-grid')) {
      const c = s.cursor
      if (key === 'enter') {
        stopEvent(e)
        const n = noteAt(s.clip, c.step, c.pitch)
        if (n) dispatch('note-delete')
        else s.edit('添加音符', () => addNote(s.clip, c.step, c.pitch, ui.length, ui.velocity))
        $('.pitch-grid').focus({ preventScroll: true })
        return
      }
      if (e.key.startsWith('Arrow')) {
        stopEvent(e)
        c.pitch = clamp(c.pitch + (key === 'arrowup' ? 1 : key === 'arrowdown' ? -1 : 0), 24, 95)
        c.step = clamp(
          c.step + (key === 'arrowright' ? 1 : key === 'arrowleft' ? -1 : 0),
          c.page * 16,
          c.page * 16 + 15
        )
        const cross = $('.pitch-cross')
        cross.style.cssText = '--x:' + (c.step % 16) + ';--y:' + (95 - c.pitch)
        cross.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        updateText($('#status'), pitchName(c.pitch) + ' · ' + (c.step + 1))
        return
      }
    }
    if (typed.matches?.('input[type=range]') || (e.key.startsWith('Arrow') && target.matches('grow-option')))
      return
    if (key === ' ' && typed.matches?.('button,a') && target !== actButton('play')) return
    if (['delete', 'backspace'].includes(key)) {
      stopEvent(e)
      if (target.matches('.midi-note,.pitch-grid')) {
        if (target.matches('.midi-note')) {
          s.cursor.step = +target.dataset.s
          s.cursor.pitch = +target.dataset.p
        }
        dispatch('note-delete')
      } else if (ui.pane === 'auto') dispatch('curve-delete')
      else dispatch('delete')
      return
    }
    const shortcuts = { ' ': 'play', home: 'home', r: 'record', escape: 'stop', l: 'loop', '?': 'help' }
    if (key === 'c' && ui.pane !== 'play') shortcuts.c = 'click'
    if (shortcuts[key]) {
      stopEvent(e)
      if (!e.repeat) dispatch(shortcuts[key])
      return
    }
    const p = keyValue(ui, s.track, e.key.toUpperCase())
    if (p !== undefined && !e.repeat) {
      stopEvent(e)
      playPad(p, 'key' + e.code)
    }
  })
  function actButton(key) {
    return $('[data-act="' + key + '"]')
  }
  window.addEventListener('keyup', (e) => releasePad('key' + e.code))
}

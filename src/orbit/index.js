import { PITCHES, countNotes, parseProject } from '../model.js'
import {
  systems,
  lanes,
  compose,
  lightAt,
  distribute,
  rotate,
  wrap,
  vary,
  preset,
  restore,
  audible,
  pulses
} from './score.js'
import { container, render } from './view.js'
import { orrery } from './sky.js'

const storage = 'sonora:orbit:1'
const pad = (n) => String(n).padStart(2, '0')
// Keep a small set of local drafts. The editable notes in saved projects
// always remain independent of later changes in the orbital instrument.
function drafts() {
  try {
    const records = JSON.parse(localStorage.getItem(storage))
    return Array.isArray(records) ? records.slice(0, 24).filter((x) => typeof x?.id === 'string') : []
  } catch {
    return []
  }
}
function recall(id) {
  try {
    return restore(drafts().find((x) => x.id === id)?.state)
  } catch {
    return preset()
  }
}
function remember(id, state) {
  try {
    const items = drafts().filter((item) => item.id !== id)
    localStorage.setItem(storage, JSON.stringify([{ id, state }, ...items].slice(0, 24)))
  } catch {}
}

export function showOrbit({ s, ui, engine, store, dialog, get, show, close, load, animate, say }) {
  const sourceId = s.project.id
  const persist = (state) => remember(sourceId, state)
  let state = recall(sourceId),
    selected = 3
  let { song, names } = compose(state)
  const saved = { project: engine.project, step: engine.step, click: engine.metronome }
  const level = Math.min(82, s.project.master)
  const active = () => state.rows.some((r, i) => audible(state, i) && pulses(r.bits) > 0)
  const media = matchMedia('(prefers-reduced-motion: reduce)')
  const past = [],
    future = []
  let closed = false,
    writing = false,
    animation = 0,
    idle = 0,
    request,
    root,
    sky
  let editing = false,
    alreadyStored = false,
    priorStep = -1,
    priorPlaying = false
  let host
  const by = (id) => root.getElementById('o-' + id)
  const text = (id, value) => {
    const el = by(id)
    if (el.textContent !== String(value)) el.textContent = value
  }
  const press = (el, value) => el.setAttribute('aria-pressed', String(value))
  function cleanup() {
    if (closed) return
    closed = true
    cancelAnimationFrame(animation)
    clearTimeout(idle)
    engine.stop()
    engine.project = saved.project
    engine.setMetronome(saved.click)
    engine.syncMix()
    engine.seek(saved.step)
    ui.jam = false
    host?.remove()
    dialog.removeAttribute('data-orbit')
    animate()
  }
  async function submit() {
    if (writing) return
    await store.pending
    if (!valid() || writing) return
    if (store.state === 'error') throw Error('请先为原工程保存一份备份')
    if (!active()) throw Error('请至少点亮一条未静音的轨道')
    const next = parseProject(song)
    writing = true
    remember(next.id, state)
    close()
    await load(next)
  }
  function build(signal) {
    dialog.setAttribute('data-orbit', '')
    host = get('orbit-host')
    root = host.attachShadow({ mode: 'open' })
    root.innerHTML = render()
    const channelButtons = [...root.querySelectorAll('[data-lane]')]
    const cells = [...root.querySelectorAll('[data-node]')]
    const on = (node, type, fn) => node.addEventListener(type, fn, { signal })
    const click = (id, fn) => on(by(id), 'click', fn)
    const change = (id, fn) => on(by(id), 'change', () => fn(by(id)))
    const play = by('listen')
    const barButtons = []
    const errors = dialog.querySelector('[data-form-error]')
    const clear = () => {
      errors.hidden = true
    }
    const theme = (i) =>
      'var(--grow-day, ' +
      ['#aa4119', '#06735d', '#255dba', '#6e41ac', '#885809'][i] +
      ') var(--grow-night, ' +
      lanes[i].ink +
      ')'
    const initial = by('guide').innerHTML
    let focusCell = 0
    function focusGrid(j) {
      if (focusCell === j) return
      cells[focusCell].toggleAttribute('skip-tab', true)
      focusCell = j
      cells[j].toggleAttribute('skip-tab', false)
    }
    cells.forEach((b, i) => {
      b.toggleAttribute('skip-tab', i !== 0)
      on(b, 'focusin', () => focusGrid(i))
      on(b, 'keydown', (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
        const j = {
          ArrowRight: wrap(i + 1),
          ArrowLeft: wrap(i - 1),
          ArrowDown: wrap(i + 8),
          ArrowUp: wrap(i - 8),
          Home: 0,
          End: 15
        }[e.key]
        if (typeof j !== 'number') return
        e.preventDefault()
        e.stopPropagation()
        focusGrid(j)
        cells[j].focus()
      })
    })
    function status() {
      if (!level) by('guide').textContent = '主音量为零。请在工作台调高主音量后再试听。'
      else if (!active()) by('guide').textContent = '当前没有发声点。可以点亮格子、取消静音或退出独奏。'
      else if (by('guide').innerHTML !== initial) by('guide').innerHTML = initial
      get('commit').disabled = !active()
    }
    function view() {
      const row = state.rows[selected]
      const lane = lanes[selected]
      const system = systems[state.system]
      const beats = pulses(row.bits)
      host.style.setProperty('--ink', lane.ink)
      host.style.setProperty('--tone', theme(selected))
      text('key', PITCHES[state.root] + ' ' + system.mode)
      text('total', countNotes(song) + ' 个音符')
      text('form', system.name + ' · ' + String(state.seed).padStart(4, '0'))
      text('rhythm', lane.name + ' · ' + beats + '/16')
      text('current', lane.name)
      text('period', '· ' + row.cycle + ' 小节一圈')
      by('bpm').value = state.bpm
      by('presets').value = String(state.system)
      by('long').checked = state.bars === 16
      by('density').value = beats
      by('cycles').value = String(row.cycle)
      by('reverse').checked = row.reverse
      by('undo').disabled = !past.length
      by('redo').disabled = !future.length
      press(by('solo'), row.solo)
      press(by('mute'), row.muted)
      channelButtons.forEach((b, i) => {
        press(b, i === selected)
        b.toggleAttribute('data-muted', !audible(state, i))
        b.toggleAttribute('data-solo', state.rows[i].solo)
        b.style.setProperty('--tone', theme(i))
        const label =
          lanes[i].name + (state.rows[i].solo ? '，独奏' : '') + (audible(state, i) ? '' : '，无声')
        b.setAttribute('aria-label', label)
        b.title = label
      })
      cells.forEach((b, j) => {
        press(b, !!row.bits[j])
        const label = lane.name + ' · 第 ' + pad(j + 1) + ' 步'
        b.setAttribute('aria-label', label)
        b.title = label
      })
      if (barButtons.length !== names.length) {
        barButtons.length = 0
        by('chords').replaceChildren()
        for (const [i] of names.entries()) {
          const b = document.createElement('grow-button')
          b.setAttribute('variant', 'ghost')
          b.dataset.bar = i
          by('chords').append(b)
          barButtons.push(b)
        }
      }
      barButtons.forEach((b, i) => {
        b.textContent = names[i]
        b.title = '第 ' + (i + 1) + ' 小节 · ' + names[i]
        b.setAttribute('aria-label', b.title)
      })
      priorStep = -1
      status()
      request()
    }
    let lastFrame = 0,
      updatedUntil = 0
    function tick(now) {
      if (closed || document.hidden) return
      const step = engine.step,
        playing = engine.playing
      const current = Math.floor(step),
        bar = Math.min(names.length - 1, Math.floor(current / 16))
      if (priorStep !== current || priorPlaying !== playing) {
        const index = lightAt(state.rows[selected], step)
        text('now', names[bar])
        text('time', pad(bar + 1) + ' / ' + pad(names.length))
        for (const [i, button] of cells.entries()) {
          if (index === i && playing) button.setAttribute('aria-current', 'step')
          else button.removeAttribute('aria-current')
        }
        for (const [i, button] of barButtons.entries()) {
          if (i === bar) button.setAttribute('aria-current', 'step')
          else button.removeAttribute('aria-current')
        }
        if (priorPlaying !== playing || priorStep < 0) {
          const label = playing ? '暂停星轨' : '播放星轨'
          play.querySelector('grow-icon').name = playing ? 'pause' : 'play'
          play.setAttribute('aria-label', label)
          play.title = label
        }
        priorPlaying = playing
        priorStep = current
      }
      const reduced = media.matches
      if (!lastFrame || (!reduced && now - lastFrame > 14)) {
        sky.draw(
          state,
          selected,
          reduced ? 0 : step,
          reduced ? 0 : step / 16,
          reduced ? null : engine.readAudio().levels,
          reduced,
          playing
        )
        lastFrame = now
      }
      if (playing && reduced) idle = setTimeout(() => tick(performance.now()), 110)
      else if (playing || (!reduced && now < updatedUntil)) animation = requestAnimationFrame(tick)
    }
    request = () => {
      if (closed) return
      cancelAnimationFrame(animation)
      clearTimeout(idle)
      lastFrame = 0
      updatedUntil = performance.now() + 740
      animation = requestAnimationFrame(tick)
    }

    function update(next, remember = true) {
      if (closed) return
      next = restore(next)
      if (JSON.stringify(next) === JSON.stringify(state)) return
      clear()
      if (remember) {
        if (!editing || !alreadyStored) {
          if (past.length >= 64) past.shift()
          past.push(state)
          alreadyStored = true
        }
        future.length = 0
      }
      const rebuild = state.system !== next.system || state.bpm !== next.bpm || state.bars !== next.bars
      const reset = state.system !== next.system
      state = next
      ;({ song, names } = compose(state, song))
      song.master = level
      if (rebuild) {
        engine.clearPreview()
        if (reset && engine.playing) engine.seek(0)
        else {
          if (reset) engine.seek(0)
          engine.refresh()
        }
      } else {
        engine.updateScore()
        engine.syncMix()
      }
      if (!editing) persist(state)
      view()
    }
    function edit(fn) {
      const next = restore(state)
      fn(next.rows[selected], next)
      update(next)
    }
    function travel(from, to) {
      if (!from.length || editing) return
      to.push(state)
      update(from.pop(), false)
    }
    function audition(i, j) {
      if (!level || engine.playing || !audible(state, i)) return
      const row = state.rows[i],
        track = song.tracks[i]
      const step = wrap((row.reverse ? -1 : 1) * j) * row.cycle
      const clip = track.clips[Math.floor(engine.step / 64)] || track.clips[0]
      const current = Math.floor((engine.step % 64) / (row.cycle * 16)) * row.cycle * 16 + step
      for (const note of clip.notes) {
        if (note.s === current)
          engine.audition(track, note.p, note.v, null, Math.min(3, note.d)).catch((e) => {
            if (!closed) say(e)
          })
      }
    }
    function paint(i, j, value) {
      const changed = selected !== i
      selected = i
      const bit = state.rows[i].bits[j]
      const next = value ?? 1 - bit
      if (next !== bit) {
        edit((r) => (r.bits[j] = next))
        if (next) audition(i, j)
      } else if (changed) view()
      return next
    }
    sky = orrery(by('map'), {
      signal,
      paint,
      request,
      gesture: (drawing) => {
        editing = drawing
        alreadyStored = false
        if (!drawing) persist(state)
      }
    })
    async function toggle() {
      if (!engine.playing && (!level || !active())) {
        status()
        return
      }
      try {
        await engine.toggle()
      } catch (e) {
        if (!closed) say(e)
      }
      request()
    }
    click('listen', toggle)
    click('stop', () => {
      engine.stop()
      request()
    })
    click('undo', () => travel(past, future))
    click('redo', () => travel(future, past))
    click('fresh', () => update(vary(state)))
    click('restore', () => update(preset(state.system)))
    click('raise', () => edit((_, s) => (s.root = wrap(s.root + 1, 12))))
    click('lower', () => edit((_, s) => (s.root = wrap(s.root - 1, 12))))
    click('left', () => edit((row) => (row.bits = rotate(row.bits, -1))))
    click('right', () => edit((row) => (row.bits = rotate(row.bits, 1))))
    click('solo', () =>
      edit((row) => {
        row.solo = !row.solo
        if (row.solo) row.muted = false
      })
    )
    click('mute', () =>
      edit((row) => {
        row.muted = !row.muted
        if (row.muted) row.solo = false
      })
    )
    change('presets', (b) => update(preset(+b.value)))
    change('long', (b) => edit((_, s) => (s.bars = b.checked ? 16 : 8)))
    change('reverse', (b) => edit((row) => (row.reverse = b.checked)))
    change('cycles', (b) => edit((row) => (row.cycle = +b.value)))
    change('density', (b) => edit((row) => (row.bits = distribute(+b.value))))
    change('bpm', (b) => edit((_, s) => (s.bpm = +b.value)))
    for (const [i, b] of channelButtons.entries())
      on(b, 'click', () => {
        selected = i
        view()
      })
    for (const [j, b] of cells.entries())
      on(b, 'click', () => {
        paint(selected, j)
        sky.light(selected, j)
        request()
      })
    on(by('chords'), 'click', (e) => {
      const b = e.target.closest('[data-bar]')
      if (!b) return
      engine.seek(+b.dataset.bar * 16)
      request()
    })
    on(media, 'change', request)
    on(document, 'visibilitychange', request)
    on(dialog, 'keydown', (e) => {
      if (e.defaultPrevented || e.isComposing) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        e.stopPropagation()
        if (e.shiftKey) travel(future, past)
        else travel(past, future)
      } else if (e.code === 'Space' && !e.composedPath()[0].matches?.('button,input,select,a')) {
        e.preventDefault()
        if (!e.repeat) toggle()
      }
    })
    view()
  }
  const valid = show({
    title: '星轨作曲',
    body: container,
    large: true,
    ok: '另存为工程',
    cancel: '返回',
    submit,
    onExit: cleanup,
    after(signal) {
      ui.jam = true
      engine.stop()
      engine.setMetronome(false)
      song.master = level
      engine.project = () => song
      engine.syncMix()
      try {
        build(signal)
      } catch (e) {
        close()
        throw e
      }
    }
  })
}

import { palettes, scenes, clamp } from './signal.js'

const exists = (cue) =>
  cue &&
  Number.isInteger(cue.scene) &&
  !!scenes[cue.scene] &&
  Number.isInteger(cue.color) &&
  !!palettes[cue.color]
const count = (items) => items.filter(Boolean).length
const pad = (n) => String(n).padStart(2, '0')

// Phrase-level cuts respond to actual entries, breaks and changes in density.
// Only the visual score changes. The notes and mix are never edited here.
export function score(project, interval, colors) {
  const slots = Array(project.bars).fill(null)
  const solo = project.tracks.some((t) => t.solo)
  const tracks = project.tracks.filter((t) => t.vol > 0 && !t.muted && (!solo || t.solo))
  const energy = slots.map(() => ({ level: 0, voices: new Set() }))
  for (const t of tracks)
    for (const clip of t.clips) {
      for (const n of clip.notes) {
        const start = clip.start + Math.floor(n.s / 16)
        const end = clip.start + Math.floor((n.s + n.d - 1) / 16)
        for (let i = start; i <= Math.min(project.bars - 1, end); i++) {
          if (!energy[i]) continue
          energy[i].voices.add(t.voice)
          energy[i].level += (t.vol / 100) * (n.v / 127) * (i === start ? 1 : 0.36)
        }
      }
    }
  const avg = energy.reduce((a, b) => a + b.level, 0) / energy.length
  const plan = [0, 1, 3, 2, 4]
  let last = -interval,
    lastScene = -1,
    k = 0
  for (let bar = 0; bar < slots.length; bar++) {
    const unit = energy[bar]
    const prior = energy[bar - 1]
    const change =
      prior &&
      (Math.abs(prior.level - unit.level) > Math.max(0.85, avg * 0.57) ||
        Math.abs(prior.voices.size - unit.voices.size) >= 2)
    if (bar !== 0 && bar - last < interval && !(change && bar - last >= Math.max(2, interval * 0.55)))
      continue
    let next = plan[k % 5]
    if (energy.length > 1 && avg > 0) {
      if (unit.level < avg * 0.44) next = 4
      else if (unit.level > avg * 1.25) next = 2
      else if (unit.voices.has('swell') && !prior?.voices.has('swell')) next = 1
      else if (unit.voices.has('bell') || unit.voices.has('string')) next = 3
      if (bar === 0) next = 0
    }
    if (next === lastScene) next = plan[(plan.indexOf(next) + 1) % plan.length]
    lastScene = next
    last = bar
    k++
    slots[bar] = { scene: next, color: colors[next] }
  }
  return slots
}

export function cueBank({ project, by, settings, media, signal, notify, apply, mode, seek }) {
  const name = 'sonora:stage:score:1:' + project.id
  const list = by('cue-grid')
  const buttons = []
  const previous = []
  const library = new Array(project.bars).fill(null)
  let enabled = false,
    slots = library,
    bar = -1
  try {
    const saved = JSON.parse(localStorage.getItem(name))
    if (Array.isArray(saved?.cues)) {
      slots = library.map((_, i) => {
        const p = saved.cues[i]
        return exists(p) ? { scene: p.scene, color: p.color } : null
      })
      enabled = !!saved.enabled && count(slots) > 0
    }
  } catch {}
  const follow = () => enabled && !media.matches
  function persist() {
    try {
      localStorage.setItem(name, JSON.stringify({ enabled, cues: slots }))
    } catch {
      notify('无法写入本机，分镜仅在本次演出保留')
    }
  }
  function previewMarker(i) {
    if (!follow()) return
    let cue = null
    for (let k = i; k >= 0; k--)
      if (slots[k]) {
        cue = slots[k]
        break
      }
    if (cue) apply(cue)
  }
  function setMode(want) {
    enabled = !!want && count(slots) > 0
    if (enabled) mode()
    persist()
    if (enabled) previewMarker(bar)
    sync()
  }
  function commit(next) {
    if (previous.length >= 48) previous.shift()
    previous.push([slots, enabled])
    slots = next
    if (!count(slots)) enabled = false
    persist()
    sync()
  }
  function write(index) {
    const copy = slots.slice()
    const selected = { scene: settings.scene, color: settings.colors[settings.scene] }
    const held = copy[index]
    copy[index] = held?.scene === selected.scene && held.color === selected.color ? null : selected
    commit(copy)
    by('cue-edit').textContent = copy[index]
      ? '已写入第 ' + (index + 1) + ' 小节 · ' + scenes[selected.scene].name
      : '已移除第 ' + (index + 1) + ' 小节的分镜'
  }
  function sync() {
    const total = count(slots)
    by('cue-mode').checked = follow()
    by('cue-mode').disabled = media.matches || total === 0
    by('cue-open').toggleAttribute('data-enabled', follow())
    by('cue-clear').disabled = total === 0
    by('cue-undo').disabled = previous.length === 0
    by('cue-total').textContent = total + ' 处'
    by('cue-paint').textContent =
      scenes[settings.scene].name + ' · ' + palettes[settings.colors[settings.scene]][0]
    by('cue-paint').style.color = palettes[settings.colors[settings.scene]][1]
    for (let i = 0; i < buttons.length; i++) {
      const b = buttons[i],
        entry = slots[i]
      b.toggleAttribute('data-assigned', !!entry)
      b.style.setProperty('--swatch', entry ? palettes[entry.color][1] : 'var(--muted)')
      const text = entry ? scenes[entry.scene].name : '+'
      if (b.lastElementChild.textContent !== text) b.lastElementChild.textContent = text
      b.setAttribute(
        'aria-label',
        '第 ' + (i + 1) + ' 小节，' + (entry ? text + '，' + palettes[entry.color][0] : '未设置')
      )
      b.title = entry
        ? '第 ' + (i + 1) + ' 小节 · ' + text + ' · ' + palettes[entry.color][0]
        : '写入第 ' + (i + 1) + ' 小节'
    }
  }
  function point(step, force = false) {
    const n = clamp(Math.floor(step / 16), 0, project.bars - 1)
    if (n !== bar || force) {
      buttons[bar]?.removeAttribute('aria-current')
      buttons[n]?.setAttribute('aria-current', 'true')
      const jump = bar < 0 || force || n < bar || n > bar + 1
      bar = n
      if (follow()) {
        if (jump) previewMarker(bar)
        else if (slots[n]) apply(slots[n])
      }
    }
  }
  const listen = (node, type, fn) => node.addEventListener(type, fn, { signal })
  for (let i = 0; i < slots.length; i++) {
    const btn = document.createElement('grow-button')
    btn.setAttribute('variant', 'ghost')
    btn.dataset.cue = i
    btn.innerHTML = '<span>' + pad(i + 1) + '</span><b></b>'
    list.append(btn)
    buttons.push(btn)
    listen(btn, 'click', (e) => {
      if (e.shiftKey) {
        seek(i * 16)
        point(i * 16, true)
      } else write(i)
    })
  }
  listen(by('cue-mode'), 'change', () => setMode(by('cue-mode').checked))
  listen(by('cue-clear'), 'click', () => {
    commit(library)
    by('cue-edit').textContent = '已清空，可撤销'
  })
  listen(by('cue-undo'), 'click', () => {
    if (!previous.length) return
    ;[slots, enabled] = previous.pop()
    if (enabled) mode()
    persist()
    sync()
    by('cue-edit').textContent = '已撤销上一次分镜操作'
  })
  listen(by('cue-generate'), 'click', () => {
    const next = score(project, settings.interval, settings.colors)
    commit(next)
    setMode(true)
    by('cue-edit').textContent = '已按音轨密度生成 ' + count(next) + ' 处分镜'
  })
  if (enabled) mode()
  sync()
  return {
    follow,
    snapshot: () => (follow() ? slots.map((cue) => (cue ? { ...cue } : null)) : []),
    point,
    sync,
    disable: () => {
      if (enabled) setMode(false)
    }
  }
}

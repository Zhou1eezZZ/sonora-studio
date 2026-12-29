import { STEPS, VOICES, clamp, isKit, isAudio } from '../model.js'
import { waveFor } from '../audio/voices.js'
import {
  esc,
  go,
  tool,
  trackIcon,
  tint,
  stamp,
  span,
  tinyMeter,
  icon,
  $,
  $$,
  setScroll,
  toggle,
  active
} from './parts.js'

const snippetCache = new WeakMap()
export function peaks(samples, n) {
  const cache = snippetCache.get(samples) ?? new Map()
  if (cache.has(n)) return cache.get(n)
  snippetCache.set(samples, cache)
  const values = new Float32Array(n)
  const stride = samples.length / n
  for (let i = 0; i < n; i++) {
    const end = Math.floor((i + 1) * stride)
    for (let j = Math.floor(i * stride); j < end; j++) values[i] = Math.max(values[i], Math.abs(samples[j]))
  }
  cache.set(n, values)
  return values
}
function art(track, c) {
  const total = c.bars * STEPS
  const wave = isKit(track) || isAudio(track)
  const w = c.bars * 112
  const h = 29
  let body = ''
  if (wave) {
    const data = new Float32Array(Math.floor(w / 1.8))
    const offset = data.length / total
    for (const n of c.notes) {
      const bins = Math.max(
        2,
        Math.round((isKit(track) ? (n.p === 36 ? 2.9 : n.p === 42 ? 0.85 : 2) : n.d) * offset)
      )
      const arr = peaks(waveFor(track, n.p), bins)
      const start = Math.floor(n.s * offset)
      for (let k = 0; k < bins && start + k < data.length; k++)
        data[start + k] = Math.max(data[start + k], (arr[k] * n.v) / 115)
    }
    const max = Math.max(...data, 0.1)
    for (let i = 0; i < data.length; i++) {
      const amp = +Math.min(h / 2 - 0.5, Math.max(0.45, (data[i] / max) * (h / 2 - 1))).toFixed(1)
      body += 'M' + (i * 1.8 + 0.9).toFixed(1) + ' ' + (h / 2 - amp).toFixed(1) + 'v' + (2 * amp).toFixed(1)
    }
    body = `<path d="${body}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.08"/>`
  } else {
    const ps = c.notes.map((n) => n.p)
    const lo = Math.min(...ps),
      hi = Math.max(...ps)
    const line = clamp((h - 4) / (hi - lo + 1), 2.3, 4)
    for (const { p, s, d, v } of c.notes) {
      const x = (w * s) / total
      const y = hi === lo ? (h - line) * 0.5 : 2 + ((hi - p) / (hi - lo)) * (h - line - 4)
      body += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${((w * d) / total - 1.5).toFixed(1)}" height="${line.toFixed(1)}" rx=".9" opacity="${(0.5 + v / 254).toFixed(2)}"/>`
    }
  }
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="none" fill="currentColor" aria-hidden="true">${body}</svg>`
}

function part(track, c, current) {
  const title = esc(track.name + ' · ' + c.name + '，第 ' + (c.start + 1) + ' 小节，长 ' + c.bars + ' 小节')
  return `<button type="button" data-clip="${c.id}" data-start="${c.start}" style="--at:${c.start};--len:${c.bars}" title="${title}" aria-label="${title}" aria-pressed="${c.id === current}" ${c.bars === 1 ? 'data-short' : ''}>
 <span>${esc(c.name)}</span>
 <span class="clip-art">${art(track, c)}</span>
 <i data-edge aria-hidden="true"></i>
 </button>`
}
export function switches(t) {
  return `<span class="ms">${go('mute', 'M', esc(t.name) + ' 静音', 'variant="ghost" aria-pressed="' + t.muted + '"') + go('solo', 'S', esc(t.name) + ' 独奏', 'variant="ghost" aria-pressed="' + t.solo + '"')}</span>`
}
function channel(track, current, index) {
  return `<div class="channel" style="${tint(track)}" data-tid="${track.id}" ${current ? 'data-sel' : ''}>
  ${go('track', trackIcon(track) + `<span class="channel-name"><b>${esc(track.name)}</b><small>${esc(VOICES[track.voice][1])}</small></span>`, track.name + ' · 选择音轨', 'variant="ghost" class="channel-btn"')}
  ${switches(track)}
  ${tinyMeter(track.id)}
 </div>`
}
export function arrange(session, ui) {
  const { project: p, cursor: c } = session
  const solo = p.tracks.some((t) => t.solo)
  const el = $('#arrangement')
  const x = $('#timeline')?.scrollLeft ?? 0
  const y = $('#timeline')?.scrollTop ?? 0
  el.innerHTML = `<div id="timeline" tabindex="0" aria-label="轨道时间轴，点击小节编号定位" data-tool="${ui.tool}">
 <div id="trackTable" style="--bars:${p.bars};--unit:${ui.zoom}px;--rows:${p.tracks.length}">
 <div class="ruler-left"><span>音轨 <strong>${stamp(p.tracks.length)}</strong></span>
  ${tool('track-info', 'sliders', '音轨设置', '', 15)}
 </div>
 <div id="ruler" role="group" aria-label="跳转小节">
  <i id="loopArea" ${p.loop.on ? '' : 'hidden'} style="--at:${p.loop.from};--len:${p.loop.to - p.loop.from}"></i>
  ${span(p.bars, (i) => `<button type="button" data-bar="${i}" aria-label="移至第 ${i + 1} 小节" title="第 ${i + 1} 小节">${i + 1}</button>`)}
  <i id="headTip"></i>
 </div>
 ${p.tracks
   .map(
     (t, i) => `${channel(t, t.id === c.tid, i)}
 <div class="lane" data-tid="${t.id}" style="${tint(t)}" ${t.id === c.tid ? 'data-sel' : ''} ${t.muted || (solo && !t.solo) ? 'data-quiet' : ''}>
  ${t.clips
    .toSorted((a, b) => a.start - b.start)
    .map((clip) => part(t, clip, c.cid))
    .join('')}
  <span class="add-outline" hidden>${icon('plus', 14)}</span>
 </div>`
   )
   .join('')}
 <div id="playLine" aria-hidden="true"></div>
 </div></div>`
  const grid = $('#timeline')
  grid.scrollLeft = x
  grid.scrollTop = y
}
export function highlight(session, ui) {
  const { cursor: c, project: p } = session
  const solo = p.tracks.some((t) => t.solo)
  for (const node of $$('#trackTable [data-tid]')) {
    const track = p.tracks.find((t) => t.id === node.dataset.tid)
    toggle(node, 'data-sel', c.tid === track.id)
    toggle(node, 'data-quiet', track.muted || (solo && !track.solo))
    for (const b of $$('[data-clip]', node)) active(b, b.dataset.clip === c.cid)
    const m = $('[data-act=mute]', node),
      s = $('[data-act=solo]', node)
    if (m) {
      active(m, track.muted)
      active(s, track.solo)
    }
  }
  $('#timeline').dataset.tool = ui.tool
}
export function alignClip(session) {
  const { track, clip } = session
  const table = $('#timeline')
  const active = $('[data-clip="' + clip?.id + '"]') || $('.lane[data-tid="' + track?.id + '"]')
  if (!active || !table) return
  const box = table.getBoundingClientRect()
  const pos = active.getBoundingClientRect()
  const left = $('.ruler-left').getBoundingClientRect().right
  if (clip) {
    if (pos.left < left || pos.width > box.right - left)
      setScroll(table, table.scrollLeft + pos.left - left - 2)
    else if (pos.right > box.right) setScroll(table, table.scrollLeft + pos.right - box.right + 4)
  }
  const top = $('#ruler').getBoundingClientRect().bottom
  if (pos.top < top) table.scrollTop -= top - pos.top + 2
  else if (pos.bottom > box.bottom) table.scrollTop += pos.bottom - box.bottom + 3
}
export function barFrom(x, el = $('#ruler')) {
  const r = el.getBoundingClientRect()
  return ((x - r.left) / r.width) * Number($('#trackTable').style.getPropertyValue('--bars'))
}

import { DRUMS, VOICES, STEPS, clamp, isKit, isAudio, pitchName, noteAt } from '../model.js'
import {
  go,
  esc,
  icon,
  range,
  knob,
  span,
  tool,
  textButton,
  sep,
  trackIcon,
  tint,
  tinyMeter,
  segment,
  $,
  $$,
  toggle,
  active,
  showKnob
} from './parts.js'
import { curveEditor } from './automation.js'
import { switches, peaks } from './arrange.js'
import { waveFor } from '../audio/voices.js'

const black = (p) => [1, 3, 6, 8, 10].includes(p % 12)
export const pianoKeys = ['A', 'W', 'S', 'E', 'D', 'F', 'T', 'G', 'Y', 'H', 'U', 'J', 'K', 'O', 'L', 'P', ';']
const labels = ['第 1 拍', '第 2 拍', '第 3 拍', '第 4 拍']
const pageSteps = (page, render) => span(16, (i) => render(page * 16 + i, i))
function pager(c, clip) {
  return `<div class="pager">
 ${tool('page-prev', 'chevron-left', '上一小节', c.page === 0 ? 'disabled' : '', 15)}
 <b title="片段内的小节">${c.page + 1} / ${clip.bars}</b>
 ${tool('page-next', 'chevron', '下一小节', c.page >= clip.bars - 1 ? 'disabled' : '', 15)}
 </div>`
}
function applyColor(el, track) {
  el.style.setProperty('--tone', track.color)
}
function drum(t, clip, c) {
  return `<div class="drum-roll" aria-label="鼓点步进器" style="${tint(t)}">
 <div class="steps-head"><span>${icon('drum', 15)}<b>鼓机</b></span>
  <div class="steps-line">${span(16, (i) => `<small aria-hidden="true" ${i % 4 === 0 ? 'data-beat' : ''}>${i + 1}</small>`)}</div>
 </div>
 ${DRUMS.map(
   ([p, name, english, key]) => `<div class="drum-row" data-pitch="${p}">
  <button class="drum-pad" data-pad="${p}" type="button" title="试听${name} (${key})"><kbd>${key}</kbd><b>${name}</b><small>${english}</small></button>
  <div class="steps-line" role="group" aria-label="${name}">
   ${pageSteps(c.page, (s, i) => {
     const n = noteAt(clip, s, p)
     return `<button class="step" type="button" data-s="${s}" data-p="${p}" aria-label="${name}第 ${i + 1} 步" aria-pressed="${!!n}" title="${name} · ${i + 1}${n ? ' · 力度 ' + n.v : ''}" style="--power:${n?.v ?? 0}%" tabindex="${i === 0 ? '0' : '-1'}"><i></i></button>`
   })}
  </div>
 </div>`
 ).join('')}
 </div>`
}
export function keyValue(ui, track, key) {
  if (isKit(track)) return DRUMS.find((row) => row[3] === key)?.[0]
  const i = pianoKeys.indexOf(key)
  return i < 0 ? undefined : ui.octave + i
}
export function noteTools(c, clip, ui, kit) {
  const n = noteAt(clip, c.step, c.pitch)
  return `<grow-stack row gap="6" class="note-tools">
  <span class="note-id">${kit ? (DRUMS.find(([p]) => p === c.pitch)?.[1] ?? '鼓组') : pitchName(c.pitch)}</span>
  ${kit ? '' : go('length', '时值 ' + (n?.d ?? ui.length) + ' 步 ' + icon('down', 13), '时值与力度', 'size="sm" variant="ghost"')}
  ${go('velocity', '力度 ' + (n?.v ?? ui.velocity) + icon('down', 13), '力度与时值', 'size="sm" variant="ghost"')}
 </grow-stack>`
}
function piano(t, clip, c, ui) {
  const start = c.page * 16
  const list = clip.notes.filter((n) => n.s < start + 16 && n.s + n.d > start)
  const top = 95
  return `<div class="piano-editor" style="${tint(t)}">
 <div class="roll-scroll" tabindex="0" role="group" aria-label="钢琴卷帘，点击空格落音，拖动调整音高">
 <div class="roll-inner">
  <div class="roll-corner">${icon('piano', 15)}</div>
  <div class="roll-head">${span(16, (i) => `<small>${i + 1}</small>`)}</div>
  <div class="keys">${span(72, (i) => {
    const p = top - i
    return `<button type="button" data-pad="${p}" aria-label="试听 ${pitchName(p)}" title="${pitchName(p)}" ${black(p) ? 'data-black' : ''} ${p % 12 === 0 ? 'data-c' : ''}>${p % 12 === 0 || p === c.pitch ? pitchName(p) : ''}</button>`
  })}</div>
  <div class="pitch-grid" tabindex="0" role="group" aria-label="音符网格，方向键选择，回车增删音符">
   ${span(72, (i) => `<div class="pitch-line" ${black(top - i) ? 'data-black' : ''} ${(top - i) % 12 === 0 ? 'data-c' : ''}></div>`)}
   <span class="pitch-cross" style="--x:${c.step - start};--y:${top - c.pitch}"></span>
   ${list
     .map((n) => {
       const x = Math.max(0, n.s - start)
       const d = Math.min(16, n.s + n.d - start) - x
       return `<button class="midi-note" type="button" aria-label="${pitchName(n.p)} · 第 ${n.s + 1} 步，长 ${n.d} 步" title="${pitchName(n.p)} · 力度 ${n.v} · ${n.d} 步" data-s="${n.s}" data-p="${n.p}" style="--x:${x};--y:${top - n.p};--duration:${d};--level:${n.v / 127}" aria-pressed="${n.p === c.pitch && n.s <= c.step && n.s + n.d > c.step}"><b>${pitchName(n.p)}</b><i data-stretch></i></button>`
     })
     .join('')}
   <i class="roll-playhead" hidden></i>
  </div>
 </div></div>
 <div class="piano-meta">
  ${noteTools(c, clip, ui, false)}<small>点击落音 · 拖动移调 · 拉右边缘延长</small>
  ${textButton('note-delete', '删音', 'trash')}
 </div></div>`
}
function mixer(session) {
  const solo = session.project.tracks.some((t) => t.solo)
  return `<div id="mixStrip">${session.project.tracks
    .map(
      (
        t
      ) => `<section data-strip data-tid="${t.id}" style="${tint(t)}" ${t === session.track ? 'data-sel' : ''} ${t.muted || (solo && !t.solo) ? 'data-quiet' : ''}>
  ${go('track', trackIcon(t, 15) + '<b>' + esc(t.name) + '</b>', t.name + ' 参数', 'variant="ghost" class="strip-name"')}
  ${switches(t)}
  <div class="mix-controls">
   <div class="vertical-fader">
     <input type="range" min="0" max="100" step="1" orient="vertical" data-volume="${t.id}" aria-label="${esc(t.name)}音量" value="${t.vol}" style="--at:${t.vol}%">
     ${tinyMeter(t.id)}
   </div>
   ${knob(t, 'pan')}
  </div>
  <b data-strip-value>${t.vol}%</b>
 </section>`
    )
    .join('')}</div>`
}
function performance(t, ui, c, clip) {
  const kit = isKit(t)
  const count = kit ? 6 : 17
  const keys = span(count, (i) => {
    const p = kit ? DRUMS[i][0] : ui.octave + i
    const key = kit ? DRUMS[i][3] : pianoKeys[i]
    const name = kit ? DRUMS[i][1] : pitchName(p)
    return `<button type="button" class="live-pad" data-pad="${p}" aria-label="${key} ${name} 演奏" ${!kit && black(p) ? 'data-black' : ''}><kbd>${key}</kbd> <b>${name}</b></button>`
  })
  return `<div class="performer" style="${tint(t)}">
 <grow-stack row spread wrap gap="9">
   <span class="play-name">${trackIcon(t, 17)}<b>${esc(t.name)}</b></span>
   <grow-stack row gap="8">
    ${kit ? '' : `${tool('oct-down', 'minus', '降低八度', ui.octave <= 24 ? 'disabled' : '', 16)}<strong>${pitchName(ui.octave)}</strong>${tool('oct-up', 'plus', '升高八度', ui.octave >= 72 ? 'disabled' : '', 16)}${sep}`}
    ${go('velocity', '力度 ' + ui.velocity + icon('down', 13), '调整演奏力度', 'variant="secondary" size="sm"')}
   </grow-stack>
 </grow-stack>
 <div class="${kit ? 'live-drums' : 'live-piano'}">${keys}</div>
 <grow-stack row spread wrap gap="6">
   <small>${ui.armed ? '正在录入 · 自动对齐到最近十六分音符' : '点按或用键盘试听 · 开启录入后写入当前音轨'}</small>
   <span class="pad-state">${icon('keyboard', 15)}<span id="noteReadout">就绪</span></span>
 </grow-stack>
 </div>`
}
export function editor(session, ui, options = {}) {
  const { cursor: c, track: t, clip } = session
  const work = $('#work')
  const kit = isKit(t)
  const old = $('.roll-scroll')
  const scroll = old ? { x: old.scrollLeft, y: old.scrollTop } : null
  const beat = $('.drum-scroll')?.scrollLeft ?? 0
  const mix = $('#mixStrip')?.scrollLeft ?? 0
  $('#workbench').dataset.view = ui.pane
  $('#panes').value = ui.pane
  const mobileKit = kit && matchMedia('(max-width:760px)').matches
  const tools = $('#editorTools')
  if (ui.pane === 'auto') return curveEditor(session, ui, work, tools)
  const editing = ui.pane === 'edit'
  tools.innerHTML =
    editing && clip
      ? `<grow-stack row gap="6" class="clip-tools" style="${tint(t)}">
   ${go('clip-info', '<i></i><span>' + esc(clip.name) + '</span>', '设置片段 · ' + clip.name, 'variant="ghost" size="sm" class="clip-name"')}
   ${mobileKit ? pager({ page: c.page * 2 + ui.half }, { bars: clip.bars * 2 }) : pager(c, clip)}
   ${kit ? go('velocity', '<span>力度 ' + (noteAt(clip, c.step, c.pitch)?.v ?? ui.velocity) + '</span>' + icon('down', 13), '编辑鼓点力度', 'variant="ghost" size="sm" class="edit-velocity"') : ''}
   ${sep}
   ${kit ? tool('fill', 'dice', '生成节奏型', '', 17) : tool('transpose', 'compare-horizontal', '片段移调', '', 17)}
   ${tool('clear', 'eraser', '清空本小节', '', 17)}
 </grow-stack>`
      : ui.pane === 'mixer'
        ? '<span class="muted">M 静音 · S 独奏</span>'
        : ui.pane === 'play'
          ? go(
              'record',
              icon('record', 15) + '<span>' + (ui.armed ? '结束录入' : '实时录入') + '</span>',
              '实时录入 (R)',
              'size="sm" class="arm" aria-pressed="' + ui.armed + '" variant="secondary"'
            )
          : ''
  work.innerHTML =
    ui.pane === 'mixer'
      ? mixer(session)
      : ui.pane === 'play'
        ? performance(t, ui, c, clip)
        : !clip
          ? `<grow-stack center class="make-clip">${icon('music', 26)}<strong>这条音轨还是空的</strong>${go('new-clip', icon('plus') + '创建片段', '', 'size="sm"')}</grow-stack>`
          : kit
            ? `<div class="drum-scroll" tabindex="-1">${drum(t, clip, c)}</div>`
            : piano(t, clip, c, ui)
  if (editing && mobileKit && clip) {
    for (const line of $$('.steps-line', work))
      for (const [i, item] of Array.from(line.children).entries()) {
        item.hidden = Math.floor(i / 8) !== ui.half
        if (item.matches('.step')) item.tabIndex = i === ui.half * 8 ? 0 : -1
      }
  }
  if (editing && clip && !kit) {
    const scroller = $('.roll-scroll')
    if (scroll && !options.recenter) {
      scroller.scrollTop = scroll.y
      scroller.scrollLeft = scroll.x
    } else {
      const pitches = clip.notes.filter((n) => Math.floor(n.s / 16) === c.page).map((n) => n.p)
      const mid = pitches.length ? (Math.max(...pitches) + Math.min(...pitches)) / 2 : c.pitch
      scroller.scrollTop =
        (95 - mid + 0.5) * $('.pitch-line').getBoundingClientRect().height - scroller.clientHeight / 2 + 14
    }
  }
  if ($('.drum-scroll')) $('.drum-scroll').scrollLeft = options.recenter ? 0 : beat
  if ($('#mixStrip')) $('#mixStrip').scrollLeft = mix
}

export function scopePath(samples, w = 280, h = 60) {
  let path = ''
  const count = 144
  for (let i = 0; i < count; i++) {
    const v = samples[Math.floor((i / count) * samples.length)]
    path += (i ? 'L' : 'M') + ((i / (count - 1)) * w).toFixed(2) + ' ' + (h / 2 - v * h * 0.44).toFixed(2)
  }
  return path
}
export function previewWave(t, width = 270, height = 42) {
  const pitch = VOICES[t.voice][3]
  const samples = waveFor(t, pitch)
  const data = peaks(samples, 135)
  const max = Math.max(...data, 0.001)
  let lines = ''
  for (let i = 0; i < data.length; i++) {
    const h = Math.max(0.55, (data[i] * height * 0.43) / max)
    lines +=
      'M' +
      ((i * width) / data.length).toFixed(1) +
      ' ' +
      (height / 2 - h).toFixed(1) +
      'v' +
      (2 * h).toFixed(1)
  }
  return `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true"><path d="${lines}" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/></svg>`
}
export function inspector(session) {
  const t = session.track
  const el = $('#inspector')
  el.style.setProperty('--tone', trackColorValue(t))
  el.dataset.tid = t.id
  el.innerHTML = `<grow-stack row spread class="inspector-head">
   <grow-stack row gap="9"><span class="track-dot"></span><h2>${esc(t.name)}</h2></grow-stack>
   ${tool('track-info', 'dots', '管理当前音轨')}
 </grow-stack>
 ${go('sound', `<span class="sound-graphic">${previewWave(t)}</span><span class="sound-name"><strong>${esc(t.voice === 'sample' ? t.sample.name : VOICES[t.voice][1])}</strong><small>${t.voice === 'sample' ? '裁剪与倒放' : VOICES[t.voice][0]}</small></span>${icon('chevrons-up-down', 15)}`, '音色与乐器', 'id="sound" variant="ghost" block')}
 <div class="dials">${['pan', 'tone', 'space', 'delay'].map((k) => knob(t, k)).join('')}</div>
 <grow-stack row gap="10" class="inspector-volume">
  ${icon('volume', 17)}
  ${range('trackVol', t.name + '音量', t.vol, 0, 100, 1, 'class="bare"')}
  <b id="trackLabel">${t.vol}%</b>
 </grow-stack>`
}
import { trackColor as trackColorValue } from './parts.js'

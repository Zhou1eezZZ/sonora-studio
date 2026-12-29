import { clamp, STEPS } from '../model.js'
import {
  LANES,
  PRESETS,
  movePoint,
  curveAt,
  replaceSection,
  setLane,
  shape,
  windowPoints
} from '../curves.js'
import {
  $,
  go,
  tool,
  icon,
  segment,
  tint,
  esc,
  position,
  stamp,
  stopEvent,
  updateText,
  toggle
} from './parts.js'

function state(s, ui) {
  const key = ui.lane ?? 'level'
  const lane = s.track.automation?.[key]
  const points = lane?.points || []
  const zoomed = ui.curveFocus && s.clip
  const from = zoomed ? s.clip.start * STEPS : 0
  const to = zoomed ? from + s.clip.bars * STEPS : s.project.bars * STEPS
  const selected = points.find((p) => p.s === ui.curveStep && p.s >= from && p.s <= to)
  const snap = ui.curveFine ? 1 : 4
  return { key, lane, points, selected, from, to, snap }
}
function readValue(key, n) {
  if (key === 'level') return Math.round(n) + '%'
  const hz = 95 * 2 ** (n * 0.0775)
  return hz >= 1000 ? (hz / 1000).toFixed(1) + ' kHz' : Math.round(hz) + ' Hz'
}
function path(points, from, to) {
  return windowPoints(points, from, to)
    .map(
      ({ s, v }, i) =>
        (i ? 'L' : 'M') + (((s - from) * 1000) / (to - from)).toFixed(2) + ' ' + (100 - v).toFixed(2)
    )
    .join('')
}
function plot({ points, key, from, to, selected }, end) {
  const d = path(points, from, to)
  const visible = points.filter((p) => p.s >= from && p.s <= to)
  const controls = visible
    .map(({ s, v }, i) => {
      const label =
        (s === end ? '曲末' : position(s).join(' · ')) + '，' + LANES[key] + ' ' + readValue(key, v)
      const pressed = selected?.s === s
      return `<button type="button" tabindex="${pressed || (!selected && !i) ? '0' : '-1'}" style="left:${(100 * (s - from)) / (to - from)}%;top:${100 - v}%" aria-pressed="${pressed}" data-knot="${s}" aria-label="${label}" title="${label}"></button>`
    })
    .join('')
  return `<svg preserveAspectRatio="none" viewBox="0 0 1000 100" aria-hidden="true">
  <path d="${d}V100H0Z" fill="currentColor" opacity=".16"/>
  <path d="${d}" vector-effect="non-scaling-stroke" stroke="currentColor" fill="none" stroke-linejoin="round" stroke-width="2.5"/>
 </svg>${controls}`
}

export function curveEditor(s, ui, work, tools) {
  const a = state(s, ui)
  const { key, lane, selected, from, to, snap } = a
  const t = s.track
  const width = (to - from) / STEPS
  const every = width > 32 ? 8 : width > 16 ? 4 : width > 8 && matchMedia('(max-width:900px)').matches ? 2 : 1
  const labels = Array.from(
    { length: Math.ceil(width / every) },
    (_, i) => `<span style="left:${(100 * i * every) / width}%">${stamp(from / STEPS + i * every + 1)}</span>`
  ).join('')
  const flags = t.clips
    .filter((c) => c.start * STEPS < to && (c.start + c.bars) * STEPS > from)
    .map(
      (c) =>
        `<i class="curve-clip" style="left:${((c.start * STEPS - from) * 100) / (to - from)}%;width:${(c.bars * STEPS * 100) / (to - from)}%"></i>`
    )
    .join('')
  const disabled = lane?.enabled === false
  const hasNodes = a.points.some((p) => p.s >= from && p.s <= to)
  tools.innerHTML = `<div id="curveTools">
  ${segment(
    'laneType',
    '自动化参数',
    [
      ['level', '音量'],
      ['filter', '滤波']
    ],
    key
  )}
  ${go('curve-shape', icon('bezier', 15) + '预设', '', 'variant="secondary" size="sm"')}
  ${tool('curve-enable', 'power', disabled ? '启用曲线' : '旁通曲线', 'aria-pressed="' + (!!lane && !disabled) + '" ' + (!lane ? 'disabled' : ''), 16)}
  ${tool('curve-clear', 'eraser', '清空可见曲线', a.points.some((p) => p.s >= from && p.s <= to) ? '' : 'disabled', 16)}
 </div>`
  // The playhead is driven by a CSS variable on #work, which survives lane switches.
  work.innerHTML = `<div class="curve" style="${tint(t)};--bars:${width}" ${disabled ? 'data-bypass' : ''}>
   <div class="curve-title"><strong>${esc(t.name)}</strong><span>${disabled ? '已旁通' : LANES[key] + '曲线'}</span>
   <b id="curveReadout">${selected ? (selected.s === s.project.bars * STEPS ? '曲末' : position(selected.s).join(' · ')) + '　' + readValue(key, selected.v) : '轻点添加 · 拖动调整'}</b></div>
   <div class="curve-pane">
    <div class="curve-axis"><span>${readValue(key, 100)}</span><span>${readValue(key, 50)}</span><span>${readValue(key, 0)}</span></div>
    <div class="curve-grid" tabindex="0" role="group" aria-label="${LANES[key]}自动化，回车在播放头添加节点，方向键调整，方括号键切换节点" data-from="${from}" data-to="${to}">
      <div class="curve-ruler">${labels}${flags}</div>
      <div class="curve-plot">${plot(a, s.project.bars * STEPS)}</div>
      <i class="curve-head" hidden></i>
    </div>
   </div>
   <div class="curve-foot">
    ${go('curve-focus', ui.curveFocus && s.clip ? '片段' : '全曲', '切换全曲和片段视图', 'variant="secondary" size="sm" ' + (!s.clip ? 'disabled' : ''))}
    ${go('curve-snap', '吸附 1/' + (snap === 1 ? '16' : '4'), '切换吸附精度', 'variant="ghost" size="sm"')}
    <span class="flex"></span>
    ${tool('curve-prev', 'chevron-left', '上个节点', !hasNodes ? 'disabled' : '', 15)}
    ${tool('curve-next', 'chevron', '下个节点', !hasNodes ? 'disabled' : '', 15)}
    ${tool('curve-add', 'plus', '在播放头位置添加节点', '', 15)}
    ${tool('curve-delete', 'trash', '删除选中节点', !selected ? 'disabled' : '', 15)}
   </div>
  </div>`
}
export function tickCurve(container, x) {
  if (!container) return
  const grid = $('.curve-grid', container)
  if (!grid) return
  const head = $('.curve-head', grid),
    from = +grid.dataset.from,
    to = +grid.dataset.to
  toggle(head, 'hidden', x < from || x > to)
  if (!head.hidden) head.style.left = ((x - from) * 100) / (to - from) + '%'
}

function write(api, a, points, selection, label = '编辑自动化', merge = '') {
  api.ui.curveStep = selection
  api.s.edit(label, (_p, t) => setLane(t, a.key, points), 'score', merge)
}
function focusPoint(ui) {
  const next = $('[data-knot="' + ui.curveStep + '"]') || $('.curve-grid')
  next?.focus({ preventScroll: true })
}
export function dragCurve(api, e, grid, gesture, message) {
  const { s, ui } = api
  const a = state(s, ui)
  const rect = grid.getBoundingClientRect()
  const node = e.target.closest('[data-knot]')
  const original = node ? a.points.find((p) => p.s === +node.dataset.knot) : null
  let current = original,
    points = a.points
  function move(event) {
    const x = clamp((event.clientX - rect.left) / rect.width, 0, 1)
    const snap = event.shiftKey ? 1 : a.snap
    const step = a.from + Math.round((x * (a.to - a.from)) / snap) * snap
    const value = Math.round(clamp(100 - ((event.clientY - rect.top) * 100) / rect.height, 0, 100))
    if (current?.s === step && current.v === value) return
    current = { s: step, v: value }
    points = movePoint(a.points, original?.s, current)
    $('.curve-plot', grid).innerHTML = plot({ ...a, points, selected: current }, s.project.bars * STEPS)
    const text = position(step).join(' · ') + '　' + readValue(a.key, value)
    updateText($('#curveReadout'), text)
    if (event.type !== 'pointerup') message(text, event.clientX, event.clientY)
  }
  gesture(e, {
    target: grid,
    move,
    abort: () => api.refreshEditor(),
    finish: (event) => {
      if (!current) move(event)
      if (current === original) {
        ui.curveStep = current.s
        api.refreshEditor()
      } else write(api, a, points, current.s)
      focusPoint(ui)
    }
  })
}
export function curveCommand(api, command) {
  const { s, ui, engine } = api
  const a = state(s, ui)
  const { selected, from, to, snap, points, key, lane } = a
  const list = points.filter((p) => p.s >= from && p.s <= to)
  switch (command) {
    case 'curve-focus':
      ui.curveFocus = !ui.curveFocus
      api.refreshEditor()
      return
    case 'curve-snap':
      ui.curveFine = !ui.curveFine
      api.refreshEditor()
      return
    case 'curve-enable':
      if (lane) s.edit('切换自动化', (_p, t) => setLane(t, key, points, !lane.enabled))
      return
    case 'curve-clear':
      if (list.length)
        write(
          api,
          a,
          points.filter((p) => p.s < from || p.s > to),
          null,
          '清空自动化'
        )
      return
    case 'curve-add': {
      const step = clamp(Math.round(engine.step / snap) * snap, from, to)
      const value = Math.round(curveAt(points, step))
      write(api, a, movePoint(points, null, { s: step, v: value }), step)
      break
    }
    case 'curve-delete':
      if (selected)
        write(
          api,
          a,
          points.filter((p) => p.s !== selected.s),
          null,
          '删除节点'
        )
      break
    case 'curve-prev':
    case 'curve-next': {
      if (!list.length) return
      const next = command === 'curve-next'
      const idx = list.indexOf(selected)
      const item =
        idx < 0 ? list[next ? 0 : list.length - 1] : list[(idx + (next ? 1 : -1) + list.length) % list.length]
      ui.curveStep = item.s
      api.refreshEditor()
      break
    }
  }
  focusPoint(ui)
}
export function curveKey(api, e) {
  const a = state(api.s, api.ui)
  const key = e.key.toLowerCase()
  const command = {
    enter: 'curve-add',
    backspace: 'curve-delete',
    delete: 'curve-delete',
    '[': 'curve-prev',
    ']': 'curve-next'
  }[key]
  if (command) {
    stopEvent(e)
    if (e.target.matches('[data-knot]')) api.ui.curveStep = +e.target.dataset.knot
    if (key === 'enter' && e.target.matches('[data-knot]')) {
      api.refreshEditor()
      focusPoint(api.ui)
    } else curveCommand(api, command)
    return true
  }
  if (!key.startsWith('arrow')) return false
  stopEvent(e)
  const p = e.target.matches('[data-knot]')
    ? a.points.find((p) => p.s === +e.target.dataset.knot)
    : a.selected
  if (!p) {
    curveCommand(api, 'curve-next')
    return true
  }
  const s = clamp(p.s + (key === 'arrowleft' ? -a.snap : key === 'arrowright' ? a.snap : 0), a.from, a.to)
  const v = clamp(
    p.v + (key === 'arrowup' ? 1 : key === 'arrowdown' ? -1 : 0) * (e.shiftKey ? 10 : 1),
    0,
    100
  )
  write(api, a, movePoint(a.points, p.s, { s, v }), s, '调整节点', 'automation' + a.key)
  focusPoint(api.ui)
  return true
}
export function curvePresets(api) {
  const { s, ui, show, close } = api
  const a = state(s, ui)
  const body = Object.entries(PRESETS)
    .map(([key, label]) => {
      const d = path(shape(key, 0, 16), 0, 16)
      return go(
        'preset',
        `<svg width="60" height="28" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" stroke="currentColor" fill="none" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>${label}`,
        '',
        'data-preset="' + key + '" variant="secondary"'
      )
    })
    .join('')
  show({
    title: LANES[a.key] + '曲线',
    body: `<p>应用到「${esc(s.track.name)}」的第 ${a.from / 16 + 1}–${a.to / 16} 小节，可继续拖动节点调整。</p>
 <grow-grid columns="2" gap="9" id="curvePresets">${body}</grow-grid>
 <p class="micro">音量与推子相乘，滤波调节附加低通滤波器。曲线可单独旁通，播放和导出都能听到变化。</p>`,
    handle: {
      preset: (el) => {
        const points = replaceSection(a.points, el.dataset.preset, a.from, a.to, s.project.bars * STEPS)
        write(api, a, points, a.from, '应用' + PRESETS[el.dataset.preset] + '曲线')
        close()
      }
    }
  })
}

import { COLORS, VOICES, STEPS, clamp } from '../model.js'
export const $ = (sel, root = document) => root.querySelector(sel)
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)]
export function esc(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
export const icon = (name, size = 17, more = '') =>
  `<grow-icon name="${name}" size="${size}" ${more}></grow-icon>`
const visible = new Set([
  'curve-focus',
  'curve-snap',
  'library',
  'save',
  'time',
  'tempo',
  'timing',
  'region',
  'track',
  'velocity',
  'length',
  'sound'
])
export const go = (act, content, label, attrs = '') =>
  `<grow-button data-act="${act}" ${label ? (!visible.has(act) ? 'aria-label="' + esc(label) + '" ' : '') + 'title="' + esc(label) + '"' : ''} ${attrs}>${content}</grow-button>`
export const tool = (act, symbol, label, extra = '', size = 18) =>
  go(act, icon(symbol, size), label, 'variant="ghost" size="sm" shape="square" ' + extra)
export const textButton = (act, title, glyph, extra = '') =>
  go(act, (glyph ? icon(glyph, 16) : '') + esc(title), '', 'size="sm" variant="ghost" ' + extra)
export const segment = (
  id,
  label,
  items,
  current,
  extra = ''
) => `<grow-segmented id="${id}" label="${label}" value="${current}" ${extra}>
 ${items.map(([v, txt, glyph]) => `<grow-option value="${v}" aria-label="${esc(txt)}" title="${esc(txt)}">${glyph ? icon(glyph, 16) : ''}<span>${esc(txt)}</span></grow-option>`).join('')}
</grow-segmented>`
export const input = (id, label, value, max = 24) =>
  `<grow-input id="${id}" label="${esc(label)}" value="${esc(value)}" maxlength="${max}" autocomplete="off"></grow-input>`
export const picker = (id, label, items, value, extra = '') =>
  `<grow-select id="${id}" ${label ? 'label="' + label + '"' : ''} options="${esc(JSON.stringify(items.map(([value, label]) => ({ value: String(value), label }))))}" value="${esc(value)}" ${extra}></grow-select>`
export const range = (id, label, value, min = 0, max = 100, step = 1, attrs = '') =>
  `<grow-slider id="${id}" label="${esc(label)}" value="${value}" min="${min}" max="${max}" step="${step}" ${attrs}></grow-slider>`
export const flag = (id, label, value, attrs = '') =>
  `<grow-switch id="${id}" ${value ? 'checked' : ''} ${attrs}>${label}</grow-switch>`
export const stamp = (n) => String(n).padStart(2, '0')
export const position = (step) =>
  [Math.floor(step / STEPS) + 1, 1 + (Math.floor(step / 4) % 4), 1 + (Math.floor(step) % 4)].map(stamp)
export const span = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
export const sep = '<i class="sep" aria-hidden="true"></i>'
export function updateText(el, text) {
  if (el && el.textContent !== String(text)) el.textContent = text
}
export function toggle(el, prop, value) {
  if (el && el.hasAttribute(prop) !== !!value) el.toggleAttribute(prop, !!value)
}
export function active(el, value) {
  if (el && el.getAttribute('aria-pressed') !== String(!!value))
    el.setAttribute('aria-pressed', String(!!value))
}
export const trackColor = (track) => COLORS[track.color]
export const tint = (track) => '--tone:' + trackColor(track)
export function trackIcon(t, size = 19) {
  return `<span class="patch-icon" style="${tint(t)}">${icon(VOICES[t.voice][2], size)}</span>`
}
export function tinyMeter(id, stereo = false) {
  return `<span aria-hidden="true" data-meter="${id}">${span(stereo ? 2 : 1, () => '<span><i></i></span>')}</span>`
}
export const knobs = {
  pan: ['声像', -100, 100, 0],
  tone: ['明亮度', 0, 100, 82],
  space: ['混响', 0, 100, 12],
  delay: ['延迟', 0, 100, 0],
  vol: ['音量', 0, 100, 75],
  swing: ['摇摆', 0, 60, 0]
}
export function showKnob(key, v) {
  if (key === 'pan') return v === 0 ? 'C' : (v < 0 ? 'L' : 'R') + Math.abs(v)
  return v + '%'
}
export function knob(t, key, val = t[key]) {
  const [name, low, high] = knobs[key]
  const degrees = ((val - low) / (high - low)) * 270 - 135
  return `<span class="rotary"><span class="dial" data-knob="${key}" data-tid="${t.id}" tabindex="0" role="slider" aria-valuemin="${low}" aria-valuemax="${high}" aria-valuenow="${val}" aria-valuetext="${showKnob(key, val)}" aria-label="${esc(t.name + ' ' + name)}" style="--deg:${degrees}deg" title="${name} · 上下拖动，双击复位">
 <i></i></span><span>${name}</span><small>${showKnob(key, val)}</small></span>`
}
export function syncKnob(el, val) {
  const [_, min, max] = knobs[el.dataset.knob]
  el.style.setProperty('--deg', ((val - min) / (max - min)) * 270 - 135 + 'deg')
  el.setAttribute('aria-valuenow', val)
  const display = showKnob(el.dataset.knob, val)
  el.setAttribute('aria-valuetext', display)
  updateText(el.parentElement.lastElementChild, display)
}
export const stopEvent = (e) => {
  e.preventDefault()
  e.stopPropagation()
}
export function setScroll(node, amount) {
  node.scrollLeft = clamp(amount, 0, node.scrollWidth - node.clientWidth)
}
export function blobDownload(data, filename, type) {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }))
  const a = document.createElement('a')
  a.download = filename.replace(/[\\/:*?"<>|\x00-\x1f]/g, '-')
  a.href = url
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

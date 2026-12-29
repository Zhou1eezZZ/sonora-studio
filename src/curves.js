// Curve times, like notes, use sixteenth steps. Unlike notes their origin
// is always the start of the song. A point may sit exactly at the end.
export const LANES = { level: '音量', filter: '滤波' }
export const copyAutomation = (t) =>
  t.automation
    ? {
        automation: Object.fromEntries(
          Object.entries(t.automation).map(([key, lane]) => [
            key,
            { enabled: lane.enabled, points: lane.points.map((p) => ({ ...p })) }
          ])
        )
      }
    : {}

export function parseAutomation(t, end) {
  if (!Object.hasOwn(t, 'automation')) return {}
  const out = {}
  const a = t.automation
  const check = (ok) => {
    if (!ok) throw Error('工程格式有误 · 自动化曲线')
  }
  check(a && typeof a === 'object' && !Array.isArray(a))
  for (const key of Object.keys(LANES)) {
    if (!Object.hasOwn(a, key)) continue
    const lane = a[key]
    check(
      lane && typeof lane.enabled === 'boolean' && Array.isArray(lane.points) && lane.points.length <= end + 1
    )
    let prior = -1
    const points = lane.points.map((p) => {
      check(
        p &&
          Number.isInteger(p.s) &&
          p.s > prior &&
          p.s <= end &&
          Number.isInteger(p.v) &&
          p.v >= 0 &&
          p.v <= 100
      )
      prior = p.s
      return { s: p.s, v: p.v }
    })
    if (points.length) out[key] = { enabled: lane.enabled, points }
  }
  return Object.keys(out).length ? { automation: out } : {}
}
export function after(points, step) {
  let lo = 0,
    hi = points.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (points[mid].s <= step) lo = mid + 1
    else hi = mid
  }
  return lo
}
export function curveAt(points, step) {
  if (!points?.length) return 100
  const i = after(points, step)
  if (!i) return points[0].v
  const a = points[i - 1],
    b = points[i]
  if (!b) return a.v
  return a.v + (b.v - a.v) * ((step - a.s) / (b.s - a.s))
}
export function trimAutomation(track, end) {
  for (const lane of Object.values(track.automation || {})) {
    const points = lane.points
    if (points.at(-1).s <= end) continue
    const v = Math.round(curveAt(points, end))
    lane.points = points.filter((p) => p.s < end)
    lane.points.push({ s: end, v })
  }
}
export function setLane(track, key, points, enabled = true) {
  const lanes = { ...track.automation }
  if (points.length) lanes[key] = { enabled, points }
  else delete lanes[key]
  if (Object.keys(lanes).length) track.automation = lanes
  else delete track.automation
}
export function movePoint(points, original, next) {
  const retained = points.filter((p) => p.s !== original && p.s !== next.s)
  retained.splice(after(retained, next.s), 0, next)
  return retained
}
export const PRESETS = {
  rise: '渐入',
  fall: '渐出',
  swell: '拱形',
  valley: '下潜',
  pulse: '律动',
  breathe: '呼吸'
}
export function shape(kind, from, to) {
  const points = []
  const delta = to - from
  const add = (s, v) => points.push({ s: Math.round(from + s), v: Math.round(v) })
  if (kind === 'pulse') {
    for (let i = 0; i < delta; i += 4) {
      add(i, 32)
      add(i + 1, 85)
      add(i + 3, 100)
    }
    add(delta, 32)
  } else if (kind === 'breathe') {
    for (let i = 0; i <= delta; i += 4) add(i, 70 - 30 * Math.cos((i * Math.PI) / 8))
  } else {
    const values = { rise: [0, 100], fall: [100, 0], swell: [14, 100, 14], valley: [100, 15, 100] }[kind]
    if (!values) throw Error('请重新选择曲线')
    values.forEach((v, i) => add((i * delta) / (values.length - 1), v))
  }
  return points
}
export function replaceSection(points, preset, from, to, end) {
  const before = points.filter((p) => p.s < from),
    beyond = points.filter((p) => p.s > to)
  // A clip-only fade should not silence the preceding and following music.
  if (end !== undefined) {
    if (from > 0 && before.at(-1)?.s !== from - 1)
      before.push({ s: from - 1, v: Math.round(curveAt(points, from - 1)) })
    if (to < end && beyond[0]?.s !== to + 1)
      beyond.unshift({ s: to + 1, v: Math.round(curveAt(points, to + 1)) })
  }
  return [...before, ...shape(preset, from, to), ...beyond]
}
export function windowPoints(points, from, to) {
  return [
    { s: from, v: curveAt(points, from) },
    ...points.filter((p) => p.s > from && p.s < to),
    { s: to, v: curveAt(points, to) }
  ]
}

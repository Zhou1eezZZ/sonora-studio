import test from 'node:test'
import assert from 'node:assert/strict'
import { cloneProject, parseProject } from '../src/model.js'
import {
  shape,
  curveAt,
  trimAutomation,
  setLane,
  movePoint,
  windowPoints,
  replaceSection,
  PRESETS
} from '../src/curves.js'
import { automateLane } from '../src/audio/graph.js'
import { demo } from '../src/demos.js'
import { Take } from '../src/launch.js'

test('Piecewise ramps keep endpoint values across an edit window, seek and shorter takes', () => {
  const p = demo()
  const points = [
    { s: 16, v: 5 },
    { s: 72, v: 89 }
  ]
  const t = p.tracks[0]
  setLane(t, 'level', points)
  assert.equal(curveAt(points, 0), 5)
  assert.equal(curveAt(points, 1000), 89)
  assert.equal(curveAt(points, 24), 17)
  assert.deepEqual(windowPoints(points, 20, 40), [
    { s: 20, v: 11 },
    { s: 40, v: 41 }
  ])
  const shortened = cloneProject(p)
  trimAutomation(shortened.tracks[0], 32)
  assert.equal(shortened.tracks[0].automation.level.points[1].v, 29)
  assert.equal(t.automation.level.points[1].s, 72)
  const small = parseProject(new Take(p).print(2))
  assert.deepEqual(small.tracks[0].automation, shortened.tracks[0].automation)
})
test('Presets stay in range, edits preserve neighboring points and validation rejects inconsistent times', () => {
  const p = demo(),
    t = p.tracks[2]
  for (const key of Object.keys(PRESETS)) {
    const points = shape(key, 0, 256)
    assert.equal(points.at(-1).s, 256)
    setLane(t, 'filter', points)
    assert.deepEqual(parseProject(p), p)
  }
  const points = replaceSection(shape('fall', 0, 256), 'rise', 32, 48)
  assert.deepEqual(points, [
    { s: 0, v: 100 },
    { s: 32, v: 0 },
    { s: 48, v: 100 },
    { s: 256, v: 0 }
  ])
  const guarded = replaceSection([], 'rise', 16, 32, 64)
  assert.equal(curveAt(guarded, 0), 100)
  assert.equal(curveAt(guarded, 16), 0)
  assert.equal(curveAt(guarded, 60), 100)
  const moved = movePoint(points, 48, { s: 32, v: 50 })
  assert.equal(moved.length, 3)
  assert.equal(curveAt(moved, 32), 50)
  for (const n of [
    { s: 0, v: 80 },
    { s: 3.5, v: 89 },
    { s: 257, v: 2 },
    { s: 16, v: 101 }
  ]) {
    setLane(t, 'filter', [{ s: 0, v: 5 }, n])
    assert.throws(() => parseProject(p), /自动化曲线/)
  }
  setLane(t, 'filter', [])
  assert.equal(t.automation, undefined)
})
test('The live lookahead starts from the actual value, crosses a knot and does not duplicate boundaries', () => {
  const log = []
  const param = {
    setValueAtTime: (v, t) => log.push(['set', v, t]),
    linearRampToValueAtTime: (v, t) => log.push(['ramp', v, t])
  }
  const lane = { key: 'level', points: shape('rise', 0, 16), param }
  automateLane(lane, 4, 6, 10, 0.125)
  lane.through = 6
  automateLane(lane, 6, 18, 10.25, 0.125)
  assert.deepEqual(log, [
    ['set', 0.25, 10],
    ['ramp', 0.375, 10.25],
    ['ramp', 1, 11.5],
    ['ramp', 1, 11.75]
  ])
  lane.through = 18
  automateLane(lane, 0, 2, 11.75, 0.125)
  assert.deepEqual(log.at(-2), ['ramp', 0, 11.754])
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {
  addNote,
  newClip,
  newTrack,
  newProject,
  parseProject,
  cloneProject,
  countNotes
} from '../src/model.js'
import { demo } from '../src/demos.js'
import { Take } from '../src/launch.js'
import { Session } from '../src/session.js'

test('Launch plans switch on bar lines, crop held notes, rest and repeat with a new identity', () => {
  const project = newProject()
  const track = newTrack('keys')
  const a = newClip(0, 2, 'A'),
    b = newClip(2, 1, 'B')
  addNote(a, 12, 61, 10, 97)
  addNote(a, 28, 60, 4, 80)
  addNote(b, 0, 64, 13, 83)
  track.clips = [b, a]
  project.tracks = [track]
  const source = cloneProject(project)
  const take = new Take(project)
  take.update(0, b.id, 1)
  take.update(0, null, 3)
  take.update(0, a.id, 4)
  take.build()
  assert.equal(take.last, 5)
  assert.equal(take.current(0, 3).clip, null)
  assert.equal(take.current(0, 4).clip, a.id)
  const next = parseProject(take.print(6))
  assert.notEqual(next.id, project.id)
  assert.deepEqual(
    next.tracks[0].clips.map((c) => [c.start, c.name, c.bars]),
    [
      [0, 'A', 1],
      [1, 'B', 1],
      [2, 'B', 1],
      [4, 'A', 2]
    ]
  )
  assert.equal(next.tracks[0].clips[0].notes[0].d, 4)
  assert.equal(countNotes(next), 5)
  next.tracks[0].clips[0].notes[0].p = 70
  assert.deepEqual(project, source)
  take.update(0, a.id, 1)
  assert.equal(take.last, 1)
  assert.throws(() => take.update(0, b.id, 64))
  assert.throws(() => take.update(0, 'unknown', 0))
  assert.throws(() => take.print(0))
})
test('Launch sets respect initial solo / mute and produce valid independent projects', () => {
  const p = demo()
  p.tracks[1].solo = true
  p.tracks[2].muted = true
  const take = new Take(p)
  assert.ok(take.plan.every((a, i) => (i === 1 ? !!a[0].clip : a[0].clip === null)))
  take.update(2, p.tracks[2].clips[0].id, 0)
  const copy = parseProject(take.print(12))
  assert.equal(copy.tracks.filter((t) => t.clips.length).length, 2)
  assert.ok(copy.tracks.every((t) => !t.solo && !t.muted))
  assert.equal(p.tracks[2].muted, true)
})
test('Editing transactions keep selection across history and discard future after new changes', () => {
  const s = new Session(demo())
  const original = s.snapshot()
  s.edit(
    '滑动',
    (_p, t) => {
      t.vol = 34
    },
    'mix',
    'gain'
  )
  s.edit(
    '滑动',
    (_p, t) => {
      t.vol = 56
    },
    'mix',
    'gain'
  )
  assert.equal(s.past.length, 1)
  s.history(true)
  assert.deepEqual(s.snapshot(), original)
  s.history(false)
  assert.equal(s.track.vol, 56)
  s.history(true)
  s.edit('选择', (p) => s.select(p.tracks[2], p.tracks[2].clips[1]))
  assert.equal(s.future.length, 0)
  assert.equal(s.track, s.project.tracks[2])
  s.history(true)
  assert.deepEqual(s.snapshot(), original)
  assert.throws(() =>
    s.edit('越界', (_p, _t, c) => c.notes.push(...Array(6001).fill({ s: 0, p: 60, v: 90, d: 1 })))
  )
  assert.deepEqual(s.snapshot(), original)
})

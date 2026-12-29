import { cloneProject, clamp, isKit, VOICES, MAX_NOTES, countNotes } from './model.js'

function normalize(project, cursor) {
  const track = project.tracks.find((t) => t.id === cursor.tid) || project.tracks[0]
  const clip =
    track.clips.find((c) => c.id === cursor.cid) ?? track.clips.toSorted((a, b) => a.start - b.start)[0]
  const changed = track.id !== cursor.tid
  return {
    tid: track.id,
    cid: clip?.id ?? null,
    page: clip?.id === cursor.cid ? clamp(cursor.page ?? 0, 0, clip.bars - 1) : 0,
    pitch: changed || cursor.pitch === undefined ? VOICES[track.voice][3] : cursor.pitch,
    step: clip?.id === cursor.cid ? clamp(cursor.step ?? 0, 0, clip.bars * 16 - 1) : 0
  }
}
export class Session {
  past = []
  future = []
  revision = 0
  constructor(project, onChange = () => {}) {
    this.onChange = onChange
    this.project = project
    this.cursor = normalize(project, {})
  }
  get track() {
    return this.project.tracks.find((t) => t.id === this.cursor.tid)
  }
  get clip() {
    return this.track.clips.find((c) => c.id === this.cursor.cid)
  }
  select(track, clip, page = 0) {
    this.cursor = normalize(this.project, { tid: track.id, cid: clip?.id, page })
    if (this.clip) {
      const note = this.clip.notes.find((n) => Math.floor(n.s / 16) === page)
      this.cursor.step = note?.s ?? page * 16
      if (note) this.cursor.pitch = note.p
    }
  }
  snapshot() {
    return { project: cloneProject(this.project), cursor: { ...this.cursor } }
  }
  load(project) {
    this.past.length = 0
    this.future.length = 0
    this.project = project
    this.cursor = normalize(project, {})
    this.revision++
    this.onChange({ kind: 'load' })
  }
  // Preview continuous drags directly, then store just one undo boundary.
  finish(previous, label, kind = 'score', merge) {
    if (countNotes(this.project) > MAX_NOTES) {
      this.restore(previous)
      this.onChange({ kind: 'undo' })
      throw Error('音符过多，请先删减片段')
    }
    const ids = new Set(this.project.tracks.filter((t) => t.sample).map((t) => t.sample.pcm))
    const bytes = this.project.tracks.reduce((sum, t) => sum + (t.sample?.pcm.length || 0), 0)
    if (bytes > 8 * 1024 * 1024) {
      this.restore(previous)
      this.onChange({ kind: 'undo' })
      throw Error('采样总量已达上限，请缩短采样或移除一条采样音轨')
    }
    const last = this.past.at(-1)
    const time = Date.now()
    if (!(merge && last?.merge === merge && time - last.time < 580 && !this.future.length)) {
      this.past.push({ ...previous, label, time, merge })
      if (this.past.length > 80) this.past.shift()
    } else last.time = time
    // Cap retained sample data when repeatedly replacing long recordings.
    let total = bytes
    for (let i = this.past.length - 1; i >= 0; i--) {
      for (const t of this.past[i].project.tracks)
        if (t.sample && !ids.has(t.sample.pcm)) {
          total += t.sample.pcm.length
          ids.add(t.sample.pcm)
        }
      if (total > 32 * 1024 * 1024 && i < this.past.length - 1) {
        this.past.splice(0, i + 1)
        break
      }
    }
    this.future.length = 0
    this.cursor = normalize(this.project, this.cursor)
    this.revision++
    this.onChange({ kind, label })
  }
  edit(label, apply, kind, merge) {
    const prev = this.snapshot()
    try {
      const ok = apply(this.project, this.track, this.clip, this.cursor)
      if (ok === false) return false
    } catch (err) {
      this.restore(prev)
      throw err
    }
    this.finish(prev, label, kind, merge)
    return true
  }
  restore({ project, cursor }) {
    this.project = project
    this.cursor = normalize(project, cursor)
  }
  history(back) {
    const list = back ? this.past : this.future
    const other = back ? this.future : this.past
    if (!list.length) return
    const entry = list.pop()
    other.push({ ...this.snapshot(), label: entry.label })
    this.restore(entry)
    this.revision++
    this.onChange({ kind: 'undo', label: (back ? '撤销' : '重做') + entry.label })
  }
}

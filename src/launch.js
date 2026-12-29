import { trimAutomation } from './curves.js'
import { MAX_BARS, cloneProject, newClip, id, playable, MAX_NOTES, STEPS } from './model.js'

// A take never edits its source. A launch is an absolute bar and an optional
// clip ID. Later launches supersede the row's earlier plan from that bar.
export class Take {
  constructor(project) {
    this.source = project
    this.reset()
  }
  reset() {
    const solo = this.source.tracks.some((t) => t.solo)
    this.plan = this.source.tracks.map((t) => {
      const clip = t.clips.toSorted((a, b) => a.start - b.start)[0]
      return [{ bar: 0, clip: clip && playable(t, solo) ? clip.id : null }]
    })
    this.song = this.print(MAX_BARS)
  }
  current(track, bar) {
    return this.plan[track].findLast((point) => point.bar <= bar)
  }
  update(track, clip, bar) {
    const row = this.plan[track]
    if (!row || !Number.isInteger(bar) || bar < 0 || bar >= MAX_BARS)
      throw Error('本次录制已达 64 小节，先保存或重置')
    if (clip && !this.source.tracks[track].clips.some((c) => c.id === clip)) throw Error('无效片段')
    const previous = this.current(track, bar - 1)
    const next = row.filter((c) => c.bar < bar)
    if (previous?.clip !== clip) next.push({ bar, clip })
    this.plan[track] = next
  }
  build() {
    this.song = this.print(MAX_BARS)
  }
  get last() {
    return 1 + Math.max(...this.plan.map((row) => row.at(-1).bar))
  }
  print(bars) {
    if (!Number.isInteger(bars) || bars < 1 || bars > MAX_BARS) throw Error('请设置 1–64 小节')
    const p = cloneProject(this.source)
    p.id = id()
    p.title = p.title.slice(0, 33) + ' · 现场'
    p.bars = bars
    p.loop = { on: false, from: 0, to: bars }
    let total = 0
    for (const [i, t] of p.tracks.entries()) {
      t.muted = t.solo = false
      trimAutomation(t, bars * STEPS)
      t.clips = []
      const source = this.source.tracks[i]
      for (const [index, change] of this.plan[i].entries()) {
        if (change.bar >= bars) break
        const pattern = source.clips.find((c) => c.id === change.clip)
        if (!pattern) continue
        const boundary = Math.min(bars, this.plan[i][index + 1]?.bar ?? bars)
        for (let at = change.bar; at < boundary; at += pattern.bars) {
          const length = Math.min(pattern.bars, boundary - at)
          const c = newClip(at, length, pattern.name)
          for (const n of pattern.notes)
            if (n.s < length * STEPS) {
              if (++total > MAX_NOTES * 5) throw Error('组合过密，请缩短片段或减少音轨')
              c.notes.push({ ...n, d: Math.min(n.d, length * STEPS - n.s) })
            }
          t.clips.push(c)
        }
      }
    }
    return p
  }
}

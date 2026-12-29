import { bounce, exportPlan, wav } from './render.js'

// PCM is already large and is rendered track by track. Use ZIP's store
// method to avoid a second compressor, holding only finished Blobs.
const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
  let x = i
  for (let j = 0; j < 8; j++) x = x & 1 ? (x >>> 1) ^ 0xedb88320 : x >>> 1
  return x >>> 0
})
export function crc32(bytes) {
  let sum = 0xffffffff
  for (let i = 0; i < bytes.length; i++) sum = (sum >>> 8) ^ crcTable[(sum ^ bytes[i]) & 255]
  return (sum ^ 0xffffffff) >>> 0
}
const short = (n) => [n & 255, (n >>> 8) & 255]
const long = (n) => [...short(n), ...short(n >>> 16)]
export class Bundle {
  files = []
  headers = []
  size = 0
  add(filename, data) {
    if (!(data instanceof Uint8Array)) throw Error('无法打包该格式')
    const clean = filename.replace(/[\\/:*?"<>|\x00-\x1f]/g, '-').replace(/^\.+/, '')
    const name = new TextEncoder().encode(clean)
    if (!name.length || name.length > 255) throw Error('文件名过长')
    const now = new Date()
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >>> 1)
    const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()
    const properties = [
      ...short(20),
      ...short(0x800),
      0,
      0,
      ...short(time),
      ...short(date),
      ...long(crc32(data)),
      ...long(data.length),
      ...long(data.length),
      ...short(name.length),
      0,
      0
    ]
    const part = new Blob([Uint8Array.from([...long(0x04034b50), ...properties, ...name]), data])
    this.files.push(part)
    this.headers.push(
      Uint8Array.from([
        ...long(0x02014b50),
        ...short(20),
        ...properties,
        ...short(0),
        ...short(0),
        ...short(0),
        ...long(0),
        ...long(this.size),
        ...name
      ])
    )
    this.size += part.size
  }
  finish() {
    const n = this.files.length
    if (!n) throw Error('没有可以导出的音轨')
    const bytes = this.headers.reduce((sum, h) => sum + h.length, 0)
    const end = Uint8Array.from([
      ...long(0x06054b50),
      0,
      0,
      0,
      0,
      ...short(n),
      ...short(n),
      ...long(bytes),
      ...long(this.size),
      0,
      0
    ])
    return new Blob([...this.files, ...this.headers, end], { type: 'application/zip' })
  }
}
export const STEM_LIMIT = 144 * 1024 * 1024

export function planStems(project, options) {
  const all = { ...project, tracks: project.tracks.map((t) => ({ ...t, muted: false, solo: false })) }
  const plan = exportPlan(all, options)
  const playing = new Set(plan.notes.map((n) => n.tid))
  const tracks = project.tracks.filter((t) => playing.has(t.id))
  const estimate = tracks.length * (plan.length * 4 + 44)
  if (estimate > STEM_LIMIT) throw Error('分轨包超过 144 MB，请缩短循环范围后导出')
  return { tracks, estimate }
}
export async function stems(project, options, signal, report) {
  const { tracks } = planStems(project, options)
  const pack = new Bundle()
  for (const [index, t] of tracks.entries()) {
    signal.throwIfAborted()
    report(index, tracks.length, t.name)
    const buffer = await bounce(project, { ...options, isolated: t.id })
    signal.throwIfAborted()
    const number = String(project.tracks.indexOf(t) + 1).padStart(2, '0')
    try {
      pack.add(number + ' - ' + t.name + '.wav', wav(buffer))
    } catch (error) {
      if (error.code !== 'SILENT') throw error
    }
  }
  report(tracks.length, tracks.length, '')
  return { data: pack.finish(), count: pack.files.length }
}

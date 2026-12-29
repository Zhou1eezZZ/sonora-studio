import assert from 'node:assert/strict'
import { crc32 } from '../src/audio/stems.js'
import { parseProject } from '../src/model.js'
import { wav } from '../src/audio/render.js'

function unpack(data) {
  const stems = new Map()
  let offset = 0
  while (data.readUInt32LE(offset) === 0x04034b50) {
    const length = data.readUInt32LE(offset + 18)
    const endName = offset + 30 + data.readUInt16LE(offset + 26)
    const name = data.subarray(offset + 30, endName).toString()
    const pos = endName + data.readUInt16LE(offset + 28)
    const bytes = data.subarray(pos, pos + length)
    assert.equal(crc32(bytes), data.readUInt32LE(offset + 14))
    stems.set(name, bytes)
    offset = pos + length
  }
  assert.equal(data.readUInt32LE(offset), 0x02014b50)
  return stems
}
function tone() {
  const pcm = Float32Array.from({ length: 16000 }, (_, i) => 0.8 * Math.sin(i / 10) * (1 - i / 16000))
  return Buffer.from(
    wav({ length: pcm.length, numberOfChannels: 1, sampleRate: 32000, getChannelData: () => pcm })
  )
}
export async function exchange({ p, q, click, act, opt, commit, dismiss, saved, download, json, done }) {
  const upload = (id, name, buffer, mimeType) =>
    q('#' + id + ' input[type=file]').setInputFiles({ name, mimeType, buffer })
  const importAs = async (name, bytes, mime = 'audio/midi') => {
    await act('library')
    await act('import', '#dialog')
    await upload('inProject', name, bytes, mime)
    await commit()
  }
  const start = await json()
  await act('export')
  await opt('format', 'midi')
  const mid = await download('#commit')
  assert.equal(mid.bytes.subarray(0, 4).toString(), 'MThd')
  await importAs('broken.mid', mid.bytes.subarray(0, 120))
  await q('#dialog [data-form-error]').waitFor()
  await dismiss()
  assert.equal((await json()).id, start.id)
  await importAs('music.mid', mid.bytes)
  await q('#dialog h3').waitFor()
  await commit()
  await saved()
  const copy = parseProject(await json())
  assert.notEqual(copy.id, start.id)
  assert.equal(copy.title, start.title)
  assert.equal(copy.tracks.length, 6)
  await act('perform')
  await click('[data-slot=""][data-line="2"]')
  await click('#jamPlay')
  await p.waitForFunction(() => document.getElementById('livePosition')?.textContent.includes('演奏中'))
  await click('[data-column="1"]')
  await q('#jamGrid [data-queued]').first().waitFor()
  await p.waitForFunction(() => document.getElementById('livePosition')?.textContent.includes('02 /'))
  await click('#jamPlay')
  assert.equal(await q('[data-queued]').count(), 0)
  await commit()
  await p.waitForFunction(() => document.getElementById('title').textContent.includes('现场'))
  await saved()
  await p.reload()
  await q('body[data-ready]').waitFor()
  const jam = parseProject(await json())
  assert.equal(jam.bars, 8)
  assert.equal(jam.tracks[2].clips[0].start, 1)
  assert.equal(jam.tracks[0].clips[1].name, copy.tracks[0].clips[1].name)
  await act('add-track')
  await click('#importSample')
  await upload('sampleFile', 'broken.wav', Buffer.alloc(128), 'audio/wav')
  await commit()
  await q('#dialog [data-form-error]').waitFor()
  await upload('sampleFile', '余音.wav', tone(), 'audio/wav')
  await commit()
  await q('#sound:has-text("余音")').waitFor()
  await click('#sound')
  await click('#reverseSample')
  await act('audition', '#dialog')
  await commit()
  await saved()
  const sampled = parseProject(await json())
  assert.equal(sampled.tracks[6].sample.reverse, true)
  assert.equal(sampled.tracks[6].sample.to, 16000)
  await act('export')
  await opt('format', 'stems')
  await commit()
  await q('#dialog [data-act=download]').waitFor({ timeout: 40000 })
  const archive = await download('#dialog [data-act=download]')
  assert.match(archive.name, /分轨\.zip$/)
  const split = unpack(archive.bytes)
  assert.equal(split.size, 7)
  assert.ok(split.has('07 - 余音.wav'))
  const lengths = new Set()
  for (const bytes of split.values()) {
    assert.equal(bytes.subarray(0, 4).toString(), 'RIFF')
    assert.equal(bytes.readUInt16LE(22), 2)
    assert.equal(bytes.readUInt32LE(24), 44100)
    assert.ok(bytes.subarray(44).some((n) => n > 0))
    lengths.add(bytes.length)
  }
  assert.equal(lengths.size, 1)
  await dismiss()
  await done()
}

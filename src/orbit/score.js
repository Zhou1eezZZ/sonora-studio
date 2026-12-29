import { newProject, newTrack, newClip, addNote, clamp, PITCHES, playable } from '../model.js'

// One illuminated step is one attack or a simultaneous voicing. Every
// musical event has a corresponding point on one of the five circles.
export const lanes = [
  {
    name: '鼓组',
    icon: 'drum',
    ink: '#ff9271',
    color: 1,
    vol: 75,
    pan: 0,
    tone: 89,
    space: 6,
    delay: 0,
    origin: 0
  },
  {
    name: '贝斯',
    icon: 'guitar',
    ink: '#51ecc7',
    color: 2,
    vol: 77,
    pan: 0,
    tone: 72,
    space: 3,
    delay: 0,
    origin: 6
  },
  {
    name: '和弦',
    icon: 'piano',
    ink: '#70baff',
    color: 3,
    vol: 66,
    pan: -8,
    tone: 76,
    space: 36,
    delay: 6,
    origin: 11
  },
  {
    name: '琶音',
    icon: 'waves',
    ink: '#d1a0ff',
    color: 5,
    vol: 60,
    pan: 15,
    tone: 80,
    space: 28,
    delay: 15,
    origin: 2
  },
  {
    name: '旋律',
    icon: 'bell',
    ink: '#ffe69a',
    color: 6,
    vol: 62,
    pan: -6,
    tone: 82,
    space: 36,
    delay: 17,
    origin: 9
  }
]
export const systems = [
  {
    name: '星雾',
    mode: '小调',
    bpm: 99,
    root: 9,
    seed: 1741,
    scale: [0, 2, 3, 5, 7, 8, 10],
    chords: [0, 5, 2, 6, 0, 5, 3, 4],
    voices: ['dust', 'round', 'keys', 'pluck', 'bell'],
    pulses: [
      [1, '1010101010111010'],
      [1, '1000001010010010'],
      [2, '1000010010000010'],
      [1, '0010011000100100'],
      [2, '1001001010010100']
    ]
  },
  {
    name: '脉冲',
    mode: '多利亚',
    bpm: 124,
    root: 2,
    seed: 7384,
    scale: [0, 2, 3, 5, 7, 9, 10],
    chords: [0, 0, 3, 3, 5, 2, 6, 4],
    voices: ['kit', 'bass', 'pad', 'pluck', 'lead'],
    pulses: [
      [1, '1010101010101011'],
      [1, '0010001000100110'],
      [2, '1000000010000000'],
      [1, '1011010010101010'],
      [1, '1000001001000010']
    ]
  },
  {
    name: '星潮',
    mode: '利底亚',
    bpm: 76,
    root: 5,
    seed: 4105,
    scale: [0, 2, 4, 6, 7, 9, 11],
    chords: [0, 1, 4, 0, 5, 4, 1, 0],
    voices: ['dust', 'round', 'string', 'keys', 'bell'],
    pulses: [
      [2, '1000101010011000'],
      [2, '1000001010000100'],
      [4, '1000100010001010'],
      [2, '1001001010010010'],
      [4, '1000110010100110']
    ]
  },
  {
    name: '晨光',
    mode: '大调',
    bpm: 110,
    root: 0,
    seed: 5702,
    scale: [0, 2, 4, 5, 7, 9, 11],
    chords: [3, 4, 2, 5, 1, 4, 0, 0],
    voices: ['kit', 'round', 'keys', 'pluck', 'lead'],
    pulses: [
      [1, '1010101010101110'],
      [1, '1001001010001000'],
      [1, '1000001000100000'],
      [1, '0100100101001010'],
      [2, '1010011010100100']
    ]
  }
]
export const wrap = (x, count = 16) => ((x % count) + count) % count
export const pulses = (pattern) => pattern.reduce((sum, p) => sum + p, 0)
export function distribute(n, phase = 0) {
  return Array.from({ length: 16 }, (_, i) => +(wrap((i - phase) * n) < n))
}
export function rotate(pattern, amount) {
  return pattern.map((_, i) => pattern[wrap(i - amount)])
}
export function preset(system = 0) {
  const { bpm, root, seed, pulses } = systems[system]
  return {
    system,
    bpm,
    root,
    bars: 8,
    seed,
    rows: pulses.map(([cycle, bits]) => ({
      cycle,
      bits: [...bits].map(Number),
      reverse: false,
      muted: false,
      solo: false
    }))
  }
}
export function restore(source) {
  const data = typeof source === 'string' ? JSON.parse(source) : source
  const integer = (x, a, b) => Number.isInteger(x) && x >= a && x <= b
  if (
    !data ||
    !integer(data.system, 0, systems.length - 1) ||
    !integer(data.bpm, 60, 180) ||
    !integer(data.root, 0, 11) ||
    !integer(data.seed, 0, 9999) ||
    ![8, 16].includes(data.bars) ||
    !Array.isArray(data.rows) ||
    data.rows.length !== lanes.length
  )
    throw Error('星轨参数无效')
  const { system, bpm, root, bars, seed } = data
  const rows = data.rows.map(({ cycle, bits, reverse, muted, solo }) => {
    if (
      ![1, 2, 4].includes(cycle) ||
      !Array.isArray(bits) ||
      bits.length !== 16 ||
      bits.some((v) => v !== 0 && v !== 1) ||
      [reverse, muted, solo].some((v) => typeof v !== 'boolean')
    )
      throw Error('轨道参数无效')
    return { cycle, bits: bits.slice(), reverse, muted, solo }
  })
  return { system, bpm, root, bars, seed, rows }
}

// Small deterministic mixer used for the motif and performance accents.
// Index by musical position so editing one cell leaves all other choices stable.
function noise(seed, part, step) {
  let x = (seed + 1) ^ Math.imul(part + 17, 0x9747b28c) ^ Math.imul(step + 1, 0x315779bd)
  x = Math.imul(x ^ (x >>> 16), 0x21f0aaad)
  x = Math.imul(x ^ (x >>> 15), 0x735a2d97)
  return ((x ^ (x >>> 15)) >>> 0) / 4294967296
}
export function vary(state) {
  const copy = restore(state)
  copy.seed = wrap(state.seed + 3617, 10000)
  for (let i = 0; i < copy.rows.length; i++) {
    const row = copy.rows[i]
    const low = [7, 3, 2, 4, 3][i],
      spread = [6, 4, 3, 7, 5][i]
    const count = low + Math.floor(noise(copy.seed, i, 0) * spread)
    const shift = i === 0 || i === 2 ? 0 : Math.floor(noise(copy.seed, i, 1) * 16)
    row.bits = distribute(count, shift)
    if (i === 0) for (const slot of [0, 4, 8, 12]) row.bits[slot] = 1
    if (i === 1) row.bits[0] = 1
  }
  return copy
}
export const head = (row, step) => wrap((step / row.cycle) * (row.reverse ? -1 : 1))
export const lightAt = (row, step) => wrap(Math.floor(step / row.cycle) * (row.reverse ? -1 : 1))
export function audible(state, i) {
  const row = state.rows[i]
  return playable(
    row,
    state.rows.some((r) => r.solo)
  )
}
function chordFor(state, bar, prev) {
  const sys = systems[state.system]
  const cell = bar % 8
  const d = sys.chords[bar >= 8 && cell < 4 ? wrap(cell + 4, 8) : cell]
  const scale = sys.scale
  const note = (i) => state.root + scale[wrap(i, 7)] + Math.floor(i / 7) * 12
  const root = note(d)
  const pitches = [0, 2, 4, 6].map((i) => note(d + i) - root)
  const name =
    PITCHES[root % 12] +
    (pitches[2] === 6 ? 'ø7' : pitches[1] === 3 ? 'm7' : pitches[3] === 11 ? 'maj7' : '7')
  // Voice leading by searching valid inversions around the previous chord.
  // Keep four distinct tones in the middle register and the bass below it.
  let voiced,
    best = Infinity
  for (let n = -8; n <= 8; n++) {
    const tones = Array.from(
      { length: 4 },
      (_, k) => root + 48 + pitches[wrap(n + k, 4)] + 12 * Math.floor((n + k) / 4)
    )
    if (tones[0] < 48 || tones[3] > 72) continue
    const cost = tones.reduce(
      (sum, p, i) => sum + Math.abs(p - (prev?.voiced[i] ?? 53 + i * 3)) + 0.11 * Math.abs(p - (52 + i * 4)),
      0
    )
    if (cost < best) {
      voiced = tones
      best = cost
    }
  }
  const bass = 29 + wrap(root - 29, 12)
  return { name, voiced, bass, degree: (i) => note(d + i), root }
}

function drum(notes, step, bar, patternIndex, variant, velocity) {
  const pos = patternIndex
  const back = pos % 8 === 4
  const down = pos % 8 === 0
  const four = variant === 1
  if (down || (back && four) || (!back && [3, 7, 11].includes(pos))) notes(36, 1, velocity + (down ? 8 : 0))
  if (back) {
    notes(38, 1, velocity - 10)
    if (variant === 1 || variant === 3) notes(39, 1, velocity - 29)
  }
  if (!down && !back && pos % 8 === 6 && bar % 2) notes(46, 1, velocity - 33)
  else if (!down || variant !== 2) notes(42, 1, velocity - (pos % 2 ? 49 : 41))
  if (bar % 4 === 3 && step >= 14 && variant !== 2) notes(45, 1, velocity - 24)
}

function writeLine(state, t, index, chords) {
  const row = state.rows[index],
    { bits, cycle } = row
  const { seed } = state
  const motifs = [
    [0, 4, 2, 6, 4, 2, 0, 4],
    [2, 4, 7, 4, 6, 4, 2, 0],
    [4, 2, 0, 4, 2, 6, 4, 2],
    [7, 6, 4, 2, 0, 2, 4, 2]
  ]
  const motif = motifs[Math.floor(noise(seed, index, 211) * motifs.length)]
  const riff = [0, 2, 1, 3, 2, 1, 2, 3]
  let lastPitch
  for (let start = 0; start < state.bars; start += 4) {
    const c = newClip(start, 4, lanes[index].name + ' · ' + String.fromCharCode(65 + start / 4))
    t.clips.push(c)
    for (let s = 0; s < 64; s += cycle) {
      const cell = lightAt(row, s)
      if (!bits[cell]) continue
      const bar = start + Math.floor(s / 16)
      const chord = chords[bar]
      const clock = s + start * 16
      const item = Math.floor(clock / cycle)
      const vel = clamp(
        Math.round(
          99 +
            noise(seed, index, clock) * 11 -
            (cell % 4 === 0 ? 0 : cell % 2 === 0 ? 8 : 17) +
            (bar % 8 === 6 ? 6 : 0)
        ),
        55,
        119
      )
      const play = (p, d, v) => addNote(c, s, p, d, v)
      let gap = cycle
      while (gap < 16 && gap + s < 64 && !bits[lightAt(row, s + gap)]) gap += cycle
      gap = Math.min(gap, 16 - (s % 16))
      if (index === 0) drum(play, s % 16, bar, cell, state.system, vel)
      if (index === 1) {
        const pitch =
          chord.bass +
          (cell !== 0 && noise(seed, 3, cell + start) < 0.27
            ? cell % 2
              ? chord.degree(4) - chord.root
              : 12
            : 0)
        play(pitch, Math.min(gap, cycle * 3), vel - 7)
      }
      if (index === 2)
        for (const [n, p] of chord.voiced.entries()) play(p, Math.min(gap, 15), vel - 21 + n * 2)
      if (index === 3) {
        const k = riff[wrap(item + Math.floor(noise(seed, 2, 42) * 5) + (bar % 4 === 3 ? 2 : 0), 8)]
        play(chord.voiced[k] + 12, Math.min(gap, 2 * cycle), vel - 16)
      }
      if (index === 4) {
        const value = motif[wrap(item + (bar % 4 === 2 ? 2 : 0), 8)]
        const tone = chord.degree(value)
        const target = lastPitch === undefined ? 74 : lastPitch * 0.58 + 74 * 0.42 + 2 * Math.sin(item * 0.7)
        const candidates = Array.from({ length: 3 }, (_, i) => 60 + (tone % 12) + i * 12).filter(
          (p) => p >= 65 && p <= 86
        )
        const pivot = candidates.sort((a, b) => Math.abs(a - target) - Math.abs(b - target))[0]
        play(pivot, Math.min(gap, 4 * cycle), vel - 10)
        lastPitch = pivot
      }
    }
  }
}

export function compose(state, previous = null) {
  const sys = systems[state.system]
  const name = '星轨 · ' + sys.name + ' ' + String(state.seed).padStart(4, '0')
  const song = newProject(name, state.bars, state.bpm)
  const chords = []
  for (let bar = 0; bar < state.bars; bar++) chords.push(chordFor(state, bar, chords.at(-1)))
  for (const [index, lane] of lanes.entries()) {
    const row = state.rows[index]
    const t = newTrack(sys.voices[index], lane.color, lane.name)
    if (previous?.tracks[index]) t.id = previous.tracks[index].id
    Object.assign(t, {
      vol: lane.vol,
      pan: lane.pan,
      tone: lane.tone,
      space: lane.space,
      delay: lane.delay,
      solo: row.solo,
      muted: row.muted
    })
    writeLine(state, t, index, chords)
    song.tracks.push(t)
  }
  return { song, names: chords.map((c) => c.name) }
}

import { newProject, newTrack, newClip, DRUMS, addNote, parseProject } from './model.js'

export const DEMOS = [
  { title: '午夜航线', style: '电子流行', bpm: 112, swing: 7, colors: ['#6d63fc', '#2de5ce'], key: 'D 小调' },
  { title: '窗边的雨', style: 'Lo-fi', bpm: 82, swing: 31, colors: ['#01836f', '#c1ef78'], key: 'A 小调' },
  { title: '日光折射', style: 'House', bpm: 126, swing: 13, colors: ['#f35970', '#ffd75a'], key: 'F 小调' },
  { title: '漂浮岛', style: '氛围', bpm: 72, swing: 0, colors: ['#246bea', '#efa3ff'], key: 'E 小调' }
]

// Chord voicings are written by hand; the lower root belongs to the bass.
// Motif indices above the chord borrow a passing tone from its upper register.
const harmony = [
  [
    [34, 53, 57, 60, 65, 67],
    [29, 52, 57, 60, 65, 69],
    [36, 55, 60, 62, 64, 67],
    [38, 53, 57, 60, 64, 69]
  ],
  [
    [29, 53, 57, 60, 64, 67],
    [28, 52, 55, 59, 62, 67],
    [33, 52, 55, 60, 64, 69],
    [38, 53, 57, 60, 64, 65]
  ],
  [
    [37, 53, 56, 60, 65, 68],
    [32, 51, 55, 60, 63, 67],
    [39, 51, 55, 58, 65, 67],
    [41, 53, 56, 60, 63, 68]
  ],
  [
    [28, 52, 55, 59, 66, 67],
    [36, 52, 55, 59, 64, 67],
    [31, 50, 55, 59, 62, 67],
    [38, 54, 57, 62, 64, 69]
  ]
]
const grooves = [
  [
    'x...x...x.x.x...',
    '....x.......x...',
    'x.x.x.xx..x.x.x.',
    '......x.......x.',
    '....x.......x...',
    '.........x.....x'
  ],
  [
    'x.....x..x.....x',
    '....x.......x...',
    'x.x.xxx.x.x.x.x.',
    '..........x.....',
    '............x...',
    '...x..........x.'
  ],
  [
    'x...x...x...x...',
    '....x.......x...',
    '..x...x...x...x.',
    '......x.......x.',
    '....x.......x...',
    '...x...x.x...x..'
  ],
  [
    'x.........x.....',
    '............x...',
    '..x...x...x...x.',
    '......x.........',
    '................',
    '.........x......'
  ]
]
const riffs = [
  [
    [0, 4, 3],
    [3, 3, 2],
    [6, 2, 3],
    [10, 5, 2],
    [12, 4, 3]
  ],
  [
    [1, 3, 4],
    [6, 5, 2],
    [9, 4, 4],
    [14, 2, 1]
  ],
  [
    [2, 2, 2],
    [5, 4, 1],
    [7, 5, 2],
    [10, 4, 2],
    [14, 3, 2]
  ],
  [
    [0, 4, 7],
    [9, 3, 5]
  ]
]

export function drumBar(which, bar = 0, style = 0) {
  const notes = []
  const patterns = grooves[which]
  for (const [row, [p]] of DRUMS.entries()) {
    for (let s = 0; s < 16; s++) {
      let on = patterns[row][s] === 'x'
      if (style === 1 && (row === 1 || row === 4 || row === 5)) on = false
      if (style === 2 && (row === 0 || row === 4 || row === 5)) on = false
      if (bar % 4 === 3 && style !== 2) {
        if (row === 5 && s > 11 && s !== 14) on = true
        if (row === 1 && s === 14) on = true
        if (row === 2 && s > 12) on = false
      }
      if (bar % 2 === 1 && row === 2 && s === 5) on = true
      if (on)
        notes.push({
          s,
          p,
          d: 1,
          v: Math.round([111, 94, 63, 66, 72, 69][row] * (s % 4 === 0 ? 1 : s % 2 ? 0.68 : 0.87))
        })
    }
  }
  return notes
}
export function demo(which = 0) {
  const opt = DEMOS[which]
  const p = newProject(opt.title, 16, opt.bpm)
  p.swing = opt.swing
  function track(voice, color, name, vol, pan, tone, space, delay) {
    const t = Object.assign(newTrack(voice, color, name), { vol, pan, tone, space, delay })
    p.tracks.push(t)
    return t
  }
  const kit = track(
    which === 1 || which === 3 ? 'dust' : 'kit',
    0,
    '鼓组',
    which === 3 ? 53 : 81,
    0,
    which === 1 ? 66 : 91,
    6,
    0
  )
  const bass = track(which === 1 || which === 3 ? 'round' : 'bass', 2, '贝斯', 78, 0, 62, 3, 0)
  const keys = track(
    which === 2 ? 'pluck' : 'keys',
    1,
    which === 2 ? '律动拨弦' : '电钢琴',
    73,
    -12,
    76,
    21,
    10
  )
  const lead = track(['lead', 'bell', 'lead', 'bell'][which], 4, '主旋律', 63, 10, 70, 33, 27)
  const pad = track(which === 1 ? 'string' : 'pad', 3, '氛围铺底', which === 3 ? 65 : 52, 1, 74, 44, 0)
  const air = track('swell', 5, '过渡音效', 52, -18, 88, 40, 18)
  const chord = (bar) => harmony[which][bar % 4]
  function clip(t, start, bars, title, fill) {
    const c = newClip(start, bars, title)
    for (let offset = 0; offset < bars; offset++) {
      const k = start + offset
      const a = chord(k)
      const play = (s, n, d = 1, v = 86) => addNote(c, offset * 16 + s, n, d, v)
      fill(k, a, play, offset)
    }
    t.clips.push(c)
  }
  for (const [b, l, variant, title] of [
    [0, 2, 0, '脉冲 A'],
    [2, 2, 0, '脉冲 B'],
    [4, 4, 0, '律动'],
    [8, 2, 2, '间奏'],
    [10, 2, 1, '渐进'],
    [12, 4, 0, '回归']
  ]) {
    clip(kit, b, l, title, (bar, a, note) => {
      for (const n of drumBar(which, bar, variant)) note(n.s, n.p, 1, n.v)
    })
  }
  for (const [b, l] of [
    [0, 4],
    [4, 4],
    [10, 2],
    [12, 4]
  ])
    clip(bass, b, l, b === 10 ? '拾音' : '低频 ' + (b < 4 ? 'A' : 'B'), (bar, [r], note) => {
      const patterns = [
        [
          [0, 0, 5],
          [6, 0, 3],
          [10, 12, 2],
          [12, 0, 3]
        ],
        [
          [0, 0, 5],
          [7, 7, 2],
          [10, 0, 4],
          [15, 12, 1]
        ],
        [
          [2, 0, 2],
          [6, 0, 1],
          [7, 12, 1],
          [10, 0, 2],
          [14, 0, 2]
        ],
        [
          [0, 0, 10],
          [12, 7, 3]
        ]
      ]
      for (const [s, semitones, d] of patterns[which]) note(s, r + semitones, d, s === 0 ? 105 : 91)
      if (bar % 4 === 3 && which === 0) note(15, r + 7, 1, 70)
    })
  for (const [b, l] of [
    [0, 4],
    [4, 3],
    [8, 4],
    [12, 4]
  ])
    clip(keys, b, l, b === 8 ? '散落和弦' : '和弦 ' + (b < 4 ? 'A' : 'B'), (bar, a, note) => {
      if (which === 3 || b === 8) {
        const order = [1, 3, 2, 4, 3, 2, 4, 5]
        for (let i = 0; i < 8; i++) note(i * 2, a[order[i]], 3, 74 - (i % 3) * 8)
      } else {
        const strikes = [
          [
            [0, 5],
            [6, 3],
            [11, 4]
          ],
          [
            [0, 6],
            [7, 4],
            [12, 3]
          ],
          [
            [0, 2],
            [3, 2],
            [6, 2],
            [10, 3],
            [14, 2]
          ]
        ][which]
        for (const [s, d] of strikes)
          for (let i = 1; i <= 4; i++) note(s, a[i], d, Math.round((s === 0 ? 89 : 75) - i * 2))
      }
    })
  for (const [b, l, title] of [
    [1, 3, '引子'],
    [4, 4, '星轨'],
    [10, 2, '回应'],
    [12, 4, '星轨 B']
  ])
    clip(lead, b, l, title, (bar, a, note) => {
      const offset = 12
      const motif = riffs[which]
      for (const [i, [s, index, d]] of motif.entries()) {
        if (b === 1 && i > 2) continue
        if ((bar === 3 || bar === 7 || bar === 15) && i > 2) continue
        let degree = index
        if (bar % 2 === 0 && i === 0) degree = 3
        if (bar % 4 === 3 && i === 2) degree = 1
        note(s, a[degree] + offset, bar % 4 === 3 && i === 2 ? 8 : d, i === 0 ? 93 : 79 - i * 2)
      }
      if (b === 12 && bar % 2 === 0) note(15, a[2] + 12, 1, 64)
    })
  for (const [b, l] of [
    [0, 4],
    [6, 6],
    [12, 4]
  ])
    clip(pad, b, l, which === 1 ? '弦乐织体' : '云层', (bar, a, note) => {
      for (const i of [1, 2, 3, 4]) note(0, a[i] - (i === 1 ? 12 : 0), 16, 74)
    })
  for (const [b, l] of [
    [2, 2],
    [7, 2],
    [10, 2],
    [14, 2]
  ])
    clip(air, b, l, '浪涌', (_a, _b, note, offset) => {
      if (!offset) note(0, 60, l * 16, 96)
    })
  return parseProject(p)
}

export function blank(title = '未命名作品', bpm = 110, bars = 16) {
  const p = newProject(title, bars, bpm)
  for (const [voice, index] of [
    ['kit', 0],
    ['bass', 2],
    ['keys', 1]
  ]) {
    const track = newTrack(voice, index)
    track.clips.push(newClip(0, 1, track.name + ' 01'))
    p.tracks.push(track)
  }
  return p
}

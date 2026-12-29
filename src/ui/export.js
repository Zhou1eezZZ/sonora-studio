import { cloneProject, seconds, formatSeconds } from '../model.js'
import { bounce, wav } from '../audio/render.js'
import { icon, go, segment, flag, esc, $, updateText, blobDownload } from './parts.js'

const formats = {
  wav: ['生成音频', '立体声 · 44.1 kHz / 16 bit。保留独奏、静音与效果。节拍器不会写入音频。'],
  stems: [
    '生成分轨',
    '逐轨生成等长的立体声 WAV，保留推子与效果，忽略独奏和静音。跳过无声轨道，压缩包上限 144 MB。'
  ],
  midi: [
    '下载 MIDI',
    '标准多轨 MIDI，保留全部音轨的音符、力度、速度、摇摆和初始声像。采样与音频效果请用 JSON 备份。'
  ],
  json: ['下载工程', '包含音符、采样、乐器与混音设置，可导入 Sonora 继续编辑。舞台分镜单独保存在本机。']
}
export function showExport(api) {
  const { s, show, get, close, backup, filename, engine } = api
  const p = cloneProject(s.project)
  let session
  const valid = show({
    title: '导出作品',
    body: `
  <div class="export-title">${icon('waveform', 28)}<span><b>${esc(p.title)}</b>
   <small>${p.tracks.length} 条音轨 · ${p.bpm} BPM · ${formatSeconds(seconds(p.bars, p.bpm))}</small></span></div>
  <grow-stack id="exportSettings" gap="16">
    ${segment(
      'format',
      '文件格式',
      [
        ['wav', 'WAV', 'volume'],
        ['stems', '分轨', 'layers'],
        ['midi', 'MIDI', 'piano'],
        ['json', 'JSON', 'file-text']
      ],
      'wav'
    )}
    ${segment(
      'coverage',
      '导出范围',
      [
        ['song', '完整工程'],
        ['loop', '循环区间']
      ],
      'song'
    )}
    ${flag('tails', '保留混响与延迟尾音', true)}
    ${flag('normalize', '峰值归一化', false)}
    <p class="micro" id="exportInfo"></p>
  </grow-stack>
  <grow-stack id="progress" gap="8" hidden><grow-progress label="音频渲染进度"></grow-progress>
  <p class="micro" role="status" id="progressText">正在本机渲染…</p></grow-stack>
  `,
    ok: '生成音频',
    after: (signal) => {
      session = signal
      const info = () => {
        const type = get('format').value
        get('coverage').hidden = type === 'json'
        get('tails').hidden = !['wav', 'stems'].includes(type)
        get('normalize').hidden = type !== 'wav'
        get('commit').textContent = formats[type][0]
        updateText(get('exportInfo'), formats[type][1])
      }
      get('format').addEventListener('change', info, { signal })
      info()
    },
    submit: async () => {
      const type = get('format').value
      if (type === 'json') {
        backup(p)
        close()
        return
      }
      const args = { selection: get('coverage').value, tail: get('tails').checked }
      const file = filename(p) + (args.selection === 'loop' ? ' - 循环' : '')
      if (type === 'midi') {
        const { writeMIDI } = await import('../audio/midi.js')
        if (!valid()) return
        blobDownload(writeMIDI(p, args), file + '.mid', 'audio/midi')
        close()
        return
      }
      const normalize = get('normalize').checked
      engine.stop()
      get('exportSettings').hidden = true
      get('progress').hidden = false
      const bar = $('grow-progress', get('progress'))
      bar.removeAttribute('value')
      updateText(get('progressText'), '正在本机渲染…')
      try {
        if (type === 'stems') {
          const { stems } = await import('../audio/stems.js')
          const { data, count } = await stems(p, args, session, (index, max, name) => {
            bar.max = max
            bar.value = index
            updateText(
              get('progressText'),
              name ? '第 ' + (index + 1) + ' / ' + max + ' 轨 · ' + name : '正在打包…'
            )
          })
          if (!valid()) return
          const url = URL.createObjectURL(data)
          show({
            title: '分轨渲染完成',
            body: `<p>${count} 份立体声 WAV · ${(data.size / 1048576).toFixed(2)} MB</p>
       <p>把解压后的文件放在同一起点，即可在其他工作站里继续混音。</p>
       ${go('download', icon('download') + '下载 ZIP', '', 'block href="' + url + '" download="' + esc(file) + ' - 分轨.zip"')}`,
            cancel: '关闭',
            onExit: () => setTimeout(() => URL.revokeObjectURL(url), 60000)
          })
          return
        }
        const buffer = await bounce(p, args)
        if (!valid()) return
        const data = wav(buffer, normalize)
        await import('grow-ui/register/audio')
        if (!valid()) return
        const url = URL.createObjectURL(new Blob([data], { type: 'audio/wav' }))
        show({
          title: '渲染完成',
          body: `
     <grow-audio id="audition" heading="${esc(file)}.wav" artist="Sonora · ${(data.length / 1048576).toFixed(2)} MB" src="${url}" preload="metadata"></grow-audio>
     ${go('download', icon('download') + '下载 WAV', '', 'block href="' + url + '" download="' + esc(file) + '.wav"')}`,
          cancel: '关闭',
          onExit: () => {
            get('audition')?.pause()
            setTimeout(() => URL.revokeObjectURL(url), 60000)
          }
        })
      } finally {
        if (valid()) {
          get('progress').hidden = true
          get('exportSettings').hidden = false
        }
      }
    }
  })
}

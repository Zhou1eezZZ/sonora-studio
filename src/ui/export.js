import { cloneProject, seconds, formatSeconds } from '../model.js'
import { bounce, wav } from '../audio/render.js'
import { icon, go, segment, flag, esc, $, updateText } from './parts.js'

export function showExport(api) {
  const { s, show, get, close, backup, filename, engine } = api
  const project = cloneProject(s.project)
  const valid = show({
    title: '导出作品',
    body: `
  <div class="export-title">${icon('waveform', 28)}<span><b>${esc(project.title)}</b>
   <small>${project.tracks.length} 条音轨 · ${project.bpm} BPM · ${formatSeconds(seconds(project.bars, project.bpm))}</small></span></div>
  ${segment(
    'format',
    '文件格式',
    [
      ['wav', 'WAV', 'volume'],
      ['json', '工程 JSON', 'file-text']
    ],
    'wav'
  )}
  <grow-stack id="audioSettings" gap="16">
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
  </grow-stack>
  <p class="micro" id="exportInfo"></p>
  <grow-stack id="progress" gap="8" hidden><grow-progress label="音频渲染进度"></grow-progress><p class="micro" id="progressText">正在本机渲染…</p></grow-stack>
  `,
    ok: '生成音频',
    after: (signal) => {
      const info = () => {
        const isJSON = get('format').value === 'json'
        get('audioSettings').hidden = isJSON
        get('commit').textContent = isJSON ? '下载工程' : '生成音频'
        updateText(
          get('exportInfo'),
          isJSON
            ? '包含音符、采样、乐器与混音设置，可导入 Sonora 继续编辑。'
            : '立体声 · 44.1 kHz / 16 bit。保留独奏、静音与效果，节拍器不会写入音频。'
        )
      }
      get('format').addEventListener('change', info, { signal })
      info()
    },
    submit: async () => {
      if (get('format').value === 'json') {
        backup(project)
        close()
        return
      }
      const args = { selection: get('coverage').value, tail: get('tails').checked }
      const normalize = get('normalize').checked
      engine.stop()
      get('progress').hidden = false
      try {
        const buffer = await bounce(project, args)
        if (!valid()) return
        const data = wav(buffer, normalize)
        await import('grow-ui/register/audio')
        if (!valid()) return
        const url = URL.createObjectURL(new Blob([data], { type: 'audio/wav' }))
        const file = filename(project) + (args.selection === 'loop' ? ' - 循环' : '') + '.wav'
        show({
          title: '渲染完成',
          body: `
     <grow-audio id="audition" heading="${esc(file)}" artist="Sonora · ${(data.length / 1048576).toFixed(2)} MB" src="${url}" preload="metadata"></grow-audio>
     ${go('download', icon('download') + '下载 WAV', '', 'block href="' + url + '" download="' + esc(file) + '"')}`,
          cancel: '关闭',
          onExit: () => {
            get('audition')?.pause()
            setTimeout(() => URL.revokeObjectURL(url), 60000)
          }
        })
      } finally {
        if (valid()) get('progress').hidden = true
      }
    }
  })
}

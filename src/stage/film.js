import 'grow-ui/register/dialog'
import 'grow-ui/register/progress'
import 'grow-ui/register/video'
import 'grow-ui/register/segmented'
import 'grow-ui/register/switch'
import 'grow-ui/register/stack'
import 'grow-ui/register/button'
import { supportedShapes, renderMovie, visualPlan, sizes } from './movie.js'
import { scenes, palettes } from './signal.js'

const labels = { wide: '横屏', portrait: '竖屏', square: '方形', full: '全高清' }
const css = `
 #stage-movie {--grow-radius-large:22px;--grow-button-radius:12px;--grow-accent:#c8bbff;--grow-active:#c8bbff;--grow-on-accent:#17122b;--grow-surface:#151821;--grow-muted:#c3c9dc;--grow-soft:#242936;--grow-line:#ffffff26;--grow-border:#8992aa}
 #stage-movie::part(panel){inline-size:460px;box-shadow:0 28px 80px #02010999}
 #stage-movie::part(heading){font-size:19px}
 #stage-movie grow-segmented{display:flex;width:100%;font-size:13px}
 #stage-movie grow-option::part(base){padding:6px 9px}
 #stage-movie grow-switch{font-size:13px;color:var(--grow-fg)}
 #stage-movie [slot=footer]{margin-top:18px;--height:42px}
 #stage-movie grow-button[variant=ghost]::part(base){color:var(--grow-fg)}
 #film-label,#film-range,#film-title{color:var(--grow-fg)}
 #film-title,#film-label{line-height:1.45;font-size:14px;font-weight:620}
 #film-title{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
 #film-board{display:grid;gap:7px;min-width:0}
 #film-plan{display:flex;gap:3px;overflow:hidden;height:66px;background:#080913;border-radius:12px}
 #film-plan div{position:relative;min-width:0;overflow:hidden;border-bottom:3px solid var(--ink);background:#090a12}
 #film-plan canvas{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:100%;height:100%;object-fit:cover}
 #film-plan div:only-child canvas{object-fit:contain}
 #film-plan span{position:absolute;inset:auto 0 0 0;padding:11px 6px 2px;text-shadow:0 1px 4px #000;
 background:linear-gradient(transparent,#090b16cc);color:white;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 #film-small,#film-note,#film-meta,#film-stats,#film-hint,#film-summary{line-height:1.52;font-size:12px;margin:0;font-variant-numeric:tabular-nums}
 #film-small,#film-stats,#film-meta{flex:none}
 #film-note[data-error]{color:#ffadbc}
 #film-status{margin-top:12px}
 #film-progress{font-variant-numeric:tabular-nums}
 #film-review::part(video){max-height:40dvh;border-radius:11px}
 #film-result,#film-form{min-width:0}
 @media(max-width:470px),(max-height:540px){
   #stage-movie::part(panel){padding:16px}
   #stage-movie grow-option::part(base){padding:5px}
   #stage-movie grow-segmented{font-size:12px}
   #stage-movie [slot=footer]{margin-top:12px}
   #film-plan{height:57px}
 }
 @media(max-height:500px){#film-plan{display:none}#film-review::part(video){max-height:34dvh}}
`
function markup(shapes) {
  return `<style>${css}</style>
 <grow-stack gap="14" id="film-form">
   <div id="film-board">
     <grow-stack row spread gap="8"><b id="film-title"></b><span id="film-stats"></span></grow-stack>
     <div id="film-plan" aria-hidden="true"></div>
     <p id="film-hint"></p>
   </div>
   <grow-stack gap="6">
     <grow-stack row spread gap="8"><b id="film-label">视频画幅</b><span id="film-meta"></span></grow-stack>
     <grow-segmented id="film-shape" label="视频画幅" value="${shapes[0]}">
       ${shapes.map((s) => `<grow-option value="${s}">${labels[s]}</grow-option>`).join('')}
     </grow-segmented>
   </grow-stack>
   <grow-segmented id="film-range" label="导出范围" value="song">
     <grow-option value="song">完整工程</grow-option>
     <grow-option value="loop">循环区间</grow-option>
   </grow-segmented>
   <grow-switch id="film-tail" checked>保留效果尾音，画面淡出</grow-switch>
 </grow-stack>
 <grow-stack id="film-result" hidden gap="9">
    <grow-video id="film-review" aria-label="成片预览" preload="auto"></grow-video>
    <p id="film-summary"></p>
 </grow-stack>
 <grow-stack gap="9" id="film-status">
   <grow-progress id="film-progress" value="0" hidden show-value label="正在渲染"></grow-progress>
   <p id="film-note" role="status"></p>
 </grow-stack>
 <grow-button id="film-reset" slot="footer" variant="ghost">取消</grow-button>
 <grow-button id="film-start" slot="footer"><grow-icon name="clapperboard" size="17"></grow-icon>生成 MP4</grow-button>
 <grow-button id="film-save" slot="footer" hidden><grow-icon name="download" size="17"></grow-icon>下载 MP4</grow-button>`
}
function filmstrip(container, plan, thumbs) {
  const groups = []
  for (const cue of plan) {
    const last = groups.at(-1)
    if (last && cue.scene === last.scene && cue.color === last.color) last.length++
    else groups.push({ ...cue, length: 1 })
  }
  container.replaceChildren()
  for (const { scene, color, length } of groups) {
    const box = document.createElement('div')
    box.style.flex = length + ' 1 0px'
    box.style.setProperty('--ink', palettes[color][1])
    box.title = scenes[scene].name + ' · ' + palettes[color][0] + ' · ' + length + ' 小节'
    const c = thumbs[scene].cloneNode()
    c.getContext('2d')?.drawImage(thumbs[scene], 0, 0)
    box.append(c)
    if (length / plan.length >= 0.17) {
      const label = document.createElement('span')
      label.textContent = scenes[scene].name
      box.append(label)
    }
    container.append(box)
  }
  return groups.length
}

export async function openFilm({ root, signal, project, settings, cues, thumbs, pause, name, reduced }) {
  const shapes = await supportedShapes()
  if (signal.aborted) return
  if (!shapes.length) throw Error('此浏览器不支持本机 MP4 编码，可改用舞台录像')
  await pause()
  if (signal.aborted) return
  const dialog = document.createElement('grow-dialog')
  dialog.id = 'stage-movie'
  dialog.heading = '生成音乐视频'
  dialog.innerHTML = markup(shapes)
  root.append(dialog)
  const by = (id) => dialog.querySelector('#film-' + id)
  let active = null,
    url = null
  const controls = ['range', 'shape', 'tail']
  const status = by('note'),
    progress = by('progress')
  const start = by('start'),
    reset = by('reset'),
    save = by('save'),
    review = by('review')
  const hint = (text) => {
    status.toggleAttribute('data-error', !!text)
    status.textContent =
      text || (reduced ? '导出含动态画面，预览需手动播放。' : '仅在本机生成，画面不含操作界面。')
  }
  by('title').textContent = project.title
  function options() {
    return { shape: by('shape').value, selection: by('range').value, tail: by('tail').checked }
  }
  function info() {
    const { selection, shape, tail } = options()
    const [w, h] = sizes[shape]
    const loop = selection === 'loop'
    const seconds =
      ((loop ? project.loop.to - project.loop.from : project.bars) * 240) / project.bpm + (tail ? 2.25 : 0)
    const plan = visualPlan(project, selection, settings, cues)
    const shots = filmstrip(by('plan'), plan, thumbs)
    const mode = cues.length ? '按分镜演出' : settings.auto ? '自动切景' : '当前场景'
    by('stats').textContent = seconds.toFixed(1) + ' 秒 · ' + shots + ' 个镜头'
    by('meta').textContent = w + ' × ' + h + ' · 30 fps'
    by('hint').textContent =
      mode +
      ' · ' +
      (loop ? '第 ' + (project.loop.from + 1) + '–' + project.loop.to + ' 小节' : project.bars + ' 小节') +
      ' · AAC 立体声'
    const max = shape === 'full' ? 110 : 180
    start.disabled = seconds > max
    hint(start.disabled ? '此画幅最多 ' + max + ' 秒，试试导出较短的循环区间。' : '')
  }
  function clear() {
    if (!url) return
    review.pause()
    review.removeAttribute('src')
    save.removeAttribute('href')
    URL.revokeObjectURL(url)
    url = null
  }
  function abort() {
    active?.abort()
    active = null
  }
  function showForm() {
    clear()
    dialog.heading = '生成音乐视频'
    by('form').hidden = by('status').hidden = false
    by('result').hidden = save.hidden = progress.hidden = true
    start.hidden = false
    reset.textContent = '取消'
    for (const field of controls) by(field).disabled = false
    info()
  }
  function clean(e) {
    e?.stopPropagation()
    signal.removeEventListener('abort', clean)
    abort()
    clear()
    root.getElementById('controls').inert = false
    dialog.remove()
    if (!signal.aborted) root.getElementById('movie')?.focus({ preventScroll: true })
  }
  dialog.addEventListener('close', clean)
  // GrowDialog emits composed close/cancel events. Keep them inside this
  // modal so that Escape never dismisses the entire stage at the same time.
  dialog.addEventListener('cancel', (e) => e.stopPropagation())
  dialog.addEventListener('keydown', (e) => e.stopPropagation())
  signal.addEventListener('abort', clean, { once: true })
  for (const key of controls) by(key).addEventListener('change', info)
  reset.addEventListener('click', () => {
    if (!url && !active) {
      dialog.close()
      return
    }
    abort()
    showForm()
    start.focus({ preventScroll: true })
  })
  start.addEventListener('click', async () => {
    if (active || url || start.disabled) return
    const job = (active = new AbortController())
    const params = options()
    for (const field of controls) by(field).disabled = true
    progress.value = 0
    progress.hidden = false
    reset.textContent = '取消生成'
    start.hidden = true
    reset.focus({ preventScroll: true })
    hint('')
    try {
      const blob = await renderMovie(project, settings, {
        ...params,
        cues,
        signal: job.signal,
        progress: (f) => {
          if (active !== job) return
          progress.value = Math.round(f * 100)
          const label = f < 0.05 ? '混音' : f < 0.14 ? '编码音频' : '渲染画面'
          if (progress.getAttribute('label') !== label) progress.setAttribute('label', label)
        }
      })
      if (active !== job) return
      const [w, h] = sizes[params.shape]
      url = URL.createObjectURL(blob)
      by('form').hidden = by('status').hidden = true
      dialog.heading = '成片预览'
      const filename = name + (params.selection === 'loop' ? ' · 循环' : '') + ' · ' + w + '×' + h + '.mp4'
      review.style.setProperty('--grow-video-ratio', w + '/' + h)
      review.src = url
      by('summary').textContent = filename + ' · ' + (blob.size / 1048576).toFixed(1) + ' MB'
      save.setAttribute('href', url)
      save.setAttribute('download', filename)
      reset.textContent = '重新生成'
      by('result').hidden = save.hidden = false
      save.focus({ preventScroll: true })
    } catch (error) {
      if (active !== job) return
      showForm()
      hint(
        error instanceof DOMException
          ? '设备编码失败，请尝试其他画幅或舞台录像。'
          : error.message || '生成失败，请重试'
      )
      start.focus({ preventScroll: true })
    } finally {
      if (job === active) active = null
    }
  })
  try {
    info()
    dialog.showModal()
    root.getElementById('controls').inert = true
  } catch (error) {
    clean()
    throw error
  }
}

import { curvePresets } from './automation.js'
import { copyAutomation, trimAutomation } from '../curves.js'
import {
  VOICES,
  DRUMS,
  STEPS,
  SAMPLE_RATE,
  MAX_TRACKS,
  MAX_BARS,
  COLORS,
  MAX_FILE,
  clamp,
  id,
  newTrack,
  newClip,
  addNote,
  noteAt,
  cloneClip,
  cloneProject,
  allowed,
  firstFit,
  splitClip,
  resizeClip,
  isKit,
  pitchName,
  seconds,
  formatSeconds,
  readProject
} from '../model.js'
import { demo, blank, DEMOS, drumBar } from '../demos.js'
import { loadSample, sampleTrack } from '../audio/render.js'
import {
  go,
  icon,
  textButton,
  tool,
  range,
  input,
  picker,
  segment,
  flag,
  esc,
  trackIcon,
  tint,
  blobDownload,
  stamp,
  $,
  $$,
  toggle,
  updateText,
  active
} from './parts.js'
import { previewWave } from './editor.js'
import { showScenes } from './scenes.js'
import { showExport } from './export.js'

const number = (id, label, value, min, max) =>
  `<grow-stepper id="${id}" label="${label}" min="${min}" max="${max}" value="${value}" required></grow-stepper>`
const secondary = (key, label, art = '') =>
  go(key, (art ? icon(art, 16) : '') + label, '', 'variant="secondary"')
const filename = (project) => project.title.replace(/[\\/:*?"<>|]/g, '-')
const trimmed = (name, limit) =>
  name
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '')
    .trim()
    .slice(0, limit)
    .trim()
const timeOf = (ms) =>
  new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(ms)
const accessible = (k) => (k === 'muted' ? '静音' : '独奏')
const demoColor = (i) => DEMOS[i].colors[0]
function projectName(base, suffix = ' 副本') {
  return base.slice(0, 40 - suffix.length) + suffix
}

export function createDialogs(api) {
  const { s, store, dialog: d, ui, engine, dispatch, notify, load, error, refreshEditor } = api
  let page = 0,
    actions = {},
    cleanup,
    session
  const get = (id) => $('#' + id, d)
  const val = (id) => get(id).value
  const num = (id) => {
    const node = get(id)
    if (!node || node.value === '' || !Number.isFinite(+node.value) || !node.checkValidity())
      throw Error('请检查数值范围')
    return +node.value
  }
  const say = (err) => {
    const label = $('[data-form-error]', d)
    if (!label) return error(err)
    label.textContent = err?.message ?? String(err)
    label.hidden = false
  }
  function exit() {
    page++
    cleanup?.()
    cleanup = null
    session?.abort()
    actions = {}
  }
  function close() {
    if (d.open) d.close()
    exit()
  }
  d.addEventListener('close', () => {
    if (!d.open) exit()
  })
  async function act(key, el) {
    const epoch = page
    if (el?.loading || el?.disabled) return
    try {
      const result = actions[key]?.(el)
      if (result?.then) {
        if (el && epoch === page) el.loading = true
        await result
        if (el) el.loading = false
      }
    } catch (e) {
      if (el) el.loading = false
      if (epoch === page) say(e)
    }
  }
  d.addEventListener('click', (event) => {
    const el = event.target.closest('[data-act]')
    if (!el || event.defaultPrevented) return
    act(el.dataset.act, el)
  })
  d.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.target.matches('grow-input') && !event.isComposing && !event.repeat) {
      event.preventDefault()
      act('ok', get('commit'))
    }
  })
  function show({
    title,
    body,
    ok,
    cancel = '取消',
    submit,
    handle = {},
    large = false,
    after,
    onExit,
    danger = false,
    noCancel = false
  }) {
    exit()
    const epoch = page
    cleanup = onExit
    session = new AbortController()
    actions = { cancel: close, ok: submit, ...handle }
    d.heading = title
    d.toggleAttribute('data-wide', large)
    d.innerHTML = `<grow-stack gap="16" class="sheet">${body}<p data-form-error hidden role="alert"></p></grow-stack>
    ${noCancel ? '' : go('cancel', cancel, '', 'slot="footer" variant="ghost"')}
    ${ok ? go('ok', ok, '', 'slot="footer" id="commit" ' + (danger ? 'variant="danger"' : '')) : ''}`
    const isOpen = d.open
    d.showModal()
    const bodyNode = d.shadowRoot.querySelector('[part=body]')
    if (bodyNode) bodyNode.scrollTop = 0
    after?.(session.signal)
    if (isOpen)
      queueMicrotask(() => {
        if (epoch === page) get('commit')?.focus({ preventScroll: true })
      })
    return () => epoch === page && d.open
  }
  function confirm(title, info, label, callback, back = close) {
    return show({
      title,
      body: `<p>${esc(info)}</p>`,
      ok: label,
      submit: callback,
      danger: true,
      handle: { cancel: back }
    })
  }
  function next(key) {
    close()
    dispatch(key)
  }
  async function switchProject(p, existing = false) {
    const epoch = page
    await store.pending
    if (page !== epoch) return
    if (store.state === 'error') {
      confirm(
        '当前工程未能保存',
        '请先导出 JSON 备份。继续会放弃当前未保存的改动。',
        '放弃并打开',
        async () => {
          close()
          await load(p, existing)
        },
        library
      )
      return
    }
    close()
    await load(p, existing)
  }
  async function orbit() {
    const epoch = page
    const { showOrbit } = await import('../orbit/index.js')
    if (page === epoch && !ui.stage) showOrbit({ ...api, show, close, get, say })
  }
  async function library() {
    const p = s.project
    const valid = show({
      title: '工程库',
      large: true,
      cancel: '完成',
      body: `<grow-stack gap="10">
    <grow-stack row spread wrap><h3>${esc(p.title)}</h3>${textButton('rename', '重命名', 'edit')}</grow-stack>
    <grow-grid columns="2" gap="9">
     ${go('new', icon('plus', 16) + '新建工程')}
     ${secondary('import', '导入文件', 'folder-open')}
     ${secondary('copy', '另存副本', 'copy')}
     ${secondary('backup', '备份 JSON', 'save')}
    </grow-grid>
     ${secondary('orbit', '星轨作曲', 'planet')}
   </grow-stack>
   <grow-stack gap="10"><h3>从示例开始</h3><grow-grid columns="2" gap="9" id="demoList">
    ${DEMOS.map((item, i) => go('demo', `<span class="cover" style="--a:${item.colors[0]};--b:${item.colors[1]}">${icon(['waves', 'vinyl', 'sun', 'planet'][i], 24)}</span><span><b>${item.title}</b><small>${item.style} · ${item.bpm} BPM</small></span>`, '', 'variant="secondary" data-demo="' + i + '"')).join('')}
   </grow-grid></grow-stack>
   <grow-stack gap="8"><h3>在这台设备上</h3><div id="projectList">正在读取…</div>
   <p class="micro">工程仅保存在此浏览器。清除网站数据前，请备份 JSON。</p>
   ${'serviceWorker' in navigator && 'caches' in window ? textButton('offline', '离线使用', 'download', 'id="offlineSetup"') : ''}</grow-stack>`,
      handle: {
        offline: async () => {
          const { showOffline } = await import('./offline.js')
          if (valid()) showOffline({ show, close, get, library })
        },
        new: () => namePage('new'),
        rename: () => namePage('rename'),
        copy: () => namePage('copy'),
        orbit,
        backup: () => backup(p),
        import: () => importProject(),
        demo: (el) => switchProject(demo(+el.dataset.demo)),
        open: async (el) => {
          const data = await store.get(el.dataset.openId)
          if (!valid()) return
          if (!data) throw Error('工程已移除，请重新打开工程库')
          return switchProject(data, true)
        },
        remove: (el) =>
          confirm(
            '删除本机工程',
            '移除「' + el.dataset.title + '」及其中的采样。这个操作无法撤销。',
            '删除',
            async () => {
              await store.remove(el.dataset.removeId)
              await library()
            },
            library
          )
      }
    })
    await store.pending
    const rows = await store.list()
    if (!valid()) return
    get('projectList').innerHTML = rows.length
      ? rows
          .map(
            (row) => `<grow-stack row gap="6" class="project-row">
   ${go('open', icon(row.id === p.id ? 'check' : 'music') + `<span><b>${esc(row.title)}</b><small>${row.count} 轨 · ${row.bpm} BPM · ${timeOf(row.modified)}</small></span>`, '', 'variant="ghost" data-open-id="' + row.id + '" ' + (row.id === p.id ? 'disabled' : ''))}
   ${row.id !== p.id ? tool('remove', 'trash', '删除 ' + row.title, 'data-remove-id="' + row.id + '" data-title="' + esc(row.title) + '"') : ''}
  </grow-stack>`
          )
          .join('')
      : '<p>没有本机工程。</p>'
  }
  function backup(project) {
    blobDownload(JSON.stringify(project), filename(project) + '.sonora.json', 'application/json')
  }
  function namePage(kind) {
    const p = s.project
    const fresh = kind === 'new'
    const label = fresh ? '新建工程' : kind === 'rename' ? '重命名工程' : '另存工程副本'
    const suggested = fresh ? '未命名作品' : kind === 'rename' ? p.title : projectName(p.title)
    show({
      title: label,
      body:
        input('projectName', '工程名', suggested, 40) +
        (fresh
          ? `<grow-grid columns="2" gap="12">${number('newBars', '长度（小节）', 16, 1, 64)}${number('newBpm', '速度（BPM）', 110, 50, 200)}</grow-grid><p>新建工程包含鼓组、贝斯和电钢琴，可继续添加或更换音轨。</p>`
          : ''),
      ok: fresh ? '创建' : '保存',
      handle: { cancel: library },
      submit: async () => {
        const name = trimmed(val('projectName'), 40)
        if (!name) throw Error('请输入工程名')
        if (kind === 'rename') {
          s.edit('重命名工程', (p) => {
            p.title = name
          })
          close()
        } else if (fresh) return switchProject(blank(name, num('newBpm'), num('newBars')))
        else {
          const copy = cloneProject(s.project)
          copy.id = id()
          copy.title = name
          close()
          await load(copy)
        }
      }
    })
  }
  function importProject() {
    const valid = show({
      title: '导入工程',
      body: `<grow-file-picker id="inProject" label="选择工程文件" accept=".json,.mid,.midi,application/json,audio/midi,audio/x-midi"></grow-file-picker>
    <p>工程 JSON 保留所有音乐设置与采样，最大 12 MB。导入后会创建独立副本。</p>
    <p>也可选用 MIDI 0 或 1 型文件，最大 2 MB，4/4 拍，最多 64 小节。按通道分轨，音符吸附到十六分网格，使用相近的内置音色。</p>`,
      ok: '导入',
      handle: { cancel: library },
      submit: async () => {
        const file = get('inProject').files[0]
        if (!file) throw Error('请选择工程文件')
        if (file.size > MAX_FILE) throw Error('工程文件不能超过 12 MB')
        if (/\.midi?$/i.test(file.name) || /midi/i.test(file.type)) {
          if (file.size > 2 * 1024 * 1024) throw Error('请选择 2 MB 以内的 MIDI 文件')
          const { readMIDI } = await import('../audio/midi.js')
          const { project: p, warnings } = readMIDI(await file.arrayBuffer(), file.name)
          if (!valid()) return
          const info = p.tracks.length + ' 轨 · ' + p.bars + ' 小节 · ' + p.bpm + ' BPM'
          return show({
            title: '导入 MIDI',
            body: `<h3>${esc(p.title)}</h3><p>${info}</p>
            <p>保留音符、时值和力度。采样、效果与连续控制器无法还原。</p>
            ${warnings.map((item) => '<p class="micro">' + esc(item) + '</p>').join('')}`,
            ok: '创建工程',
            cancel: '返回',
            submit: () => switchProject(p),
            handle: { cancel: importProject }
          })
        }
        const p = readProject(await file.text())
        p.id = id()
        p.title = projectName(p.title, ' · 导入')
        if (valid()) return switchProject(p)
      }
    })
  }
  function addTrack(voice, sample) {
    if (s.project.tracks.length >= MAX_TRACKS) throw Error('最多支持 12 条音轨')
    s.edit(
      '添加音轨',
      (p) => {
        const t = sample
          ? sampleTrack(sample, p, Math.floor(engine.step / 16))
          : newTrack(voice, p.tracks.length % COLORS.length)
        if (!sample) {
          const siblings = p.tracks.filter((other) => other.voice === voice).length
          if (siblings) t.name += ' ' + (siblings + 1)
          const c = newClip(Math.min(p.bars - 1, Math.floor(engine.step / 16)), 1, t.name + ' 01')
          if (voice === 'swell') addNote(c, 0, 60, 16, 96)
          t.clips.push(c)
        }
        p.tracks.push(t)
        s.select(t, t.clips[0])
        api.prepare()
        ui.pane = 'edit'
      },
      'select'
    )
    close()
  }
  async function loadAudio(file) {
    if (!file) throw Error('请选择一份音频')
    const epoch = page
    const sample = await loadSample(file)
    if (page === epoch) addTrack('sample', sample)
  }
  function importAudio() {
    show({
      title: '本机采样',
      body: `<grow-file-picker id="sampleFile" label="选择音频片段" accept="audio/*,.wav,.mp3,.ogg,.m4a"></grow-file-picker>
   <p>最长 12 秒。支持 PCM WAV 及本浏览器可解码的常用格式。采样会转换为单声道，保存进工程。C4 以原速播放。</p>`,
      ok: '添加采样轨',
      submit: () => loadAudio(get('sampleFile').files[0]),
      handle: { cancel: () => instruments(true) }
    })
  }
  function instruments(add) {
    const t = s.track
    if (!add && t.voice === 'sample') return editSample()
    const names = Object.keys(VOICES).filter(
      (key) => key !== 'sample' && (add || isKit(t) === isKit({ voice: key }))
    )
    let selected = add ? (isKit(t) ? 'keys' : 'kit') : t.voice
    const values = new Map()
    const valid = show({
      title: add ? '添加音轨' : '更换音色',
      large: true,
      body: `<grow-grid id="voiceGrid" gap="10">
   ${names
     .map((key, i) => {
       const item = newTrack(key, i % COLORS.length)
       values.set(key, item)
       return go(
         'choose',
         trackIcon(item, 21) + `<span><b>${item.name}</b><small>${VOICES[key][1]}</small></span>`,
         '',
         'variant="secondary" data-voice="' + key + '" aria-pressed="' + (key === selected) + '"'
       )
     })
     .join('')}
   ${add ? go('sample-open', icon('upload', 19) + '导入采样', '', 'variant="secondary" id="importSample"') : ''}
  </grow-grid>
  <p class="micro">点音色试听。${add ? '新片段会从播放头所在小节开始。' : '更换后保留这条音轨的音符和混音参数。'}</p>`,
      ok: add ? '添加音轨' : '应用音色',
      handle: {
        'sample-open': importAudio,
        choose: async (el) => {
          selected = el.dataset.voice
          for (const b of $$('[data-voice]', d)) active(b, b === el)
          await engine.previewInstrument(values.get(selected))
        }
      },
      submit: () => {
        if (add) return addTrack(selected)
        if (selected !== t.voice)
          s.edit('切换音色', () => {
            if (t.name === VOICES[t.voice][0]) t.name = VOICES[selected][0]
            t.voice = selected
            api.prepare()
          })
        close()
      },
      onExit: () => engine.clearPatch()
    })
  }
  function editSample() {
    const t = s.track
    const source = t.sample
    const full = atob(source.pcm).length / 2
    const duration = full / SAMPLE_RATE
    const toMs = (n) => Math.round((n / SAMPLE_RATE) * 1000)
    const getPatch = () => {
      const from = Math.round((+val('cutStart') * SAMPLE_RATE) / 1000)
      const to = Math.min(full, Math.round((+val('cutEnd') * SAMPLE_RATE) / 1000))
      if (to - from < 160) throw Error('结束点要比起点晚至少 5 毫秒')
      return { ...source, from, to, reverse: get('reverseSample').checked }
    }
    const draw = () => {
      try {
        get('waveCut').innerHTML = previewWave({ ...t, sample: getPatch() }, 400, 80)
      } catch {}
    }
    show({
      title: '采样编辑',
      body: `<span class="micro">${esc(source.name)} · ${duration.toFixed(2)} 秒</span>
   <div id="waveCut" style="${tint(t)}">${previewWave(t, 400, 80)}</div>
   ${range('cutStart', '起点（毫秒）', toMs(source.from), 0, Math.ceil(duration * 1000) - 5)}
   ${range('cutEnd', '结束（毫秒）', Math.ceil((source.to * 1000) / SAMPLE_RATE), 5, Math.ceil(duration * 1000))}
   <grow-stack row spread>${flag('reverseSample', '倒放', source.reverse)}${secondary('audition', '试听', 'play')}</grow-stack>
   <p class="micro">裁剪保留原始采样。片段中的音符时长仍然决定最长播放时间。</p>`,
      ok: '保存采样',
      submit: () => {
        const sample = getPatch()
        s.edit('裁剪采样', () => {
          t.sample = sample
        })
        close()
      },
      handle: { audition: () => engine.previewInstrument({ ...t, sample: getPatch() }) },
      after: (signal) => d.addEventListener('input', draw, { signal }),
      onExit: () => engine.clearPatch()
    })
  }
  function trackSettings() {
    const t = s.track
    const idx = s.project.tracks.indexOf(t)
    const maxed = s.project.tracks.length >= MAX_TRACKS
    let color = t.color
    const take = (dir) => {
      s.edit(
        '调整轨道顺序',
        (p) => {
          p.tracks.splice(idx, 1)
          p.tracks.splice(idx + dir, 0, t)
        },
        'select'
      )
      close()
    }
    show({
      title: '音轨设置',
      body: `${input('trackName', '音轨名称', t.name)}
   <grow-stack gap="7"><h3>轨道颜色</h3><div id="colors">
    ${COLORS.map((hex, i) => go('color', icon('check', 14), '颜色 ' + (i + 1), 'shape="circle" variant="ghost" data-color="' + i + '" aria-pressed="' + (i === color) + '" style="--swatch:' + hex + '"')).join('')}
   </div></grow-stack>
   ${go('sound', trackIcon(t) + esc(VOICES[t.voice][0]) + icon('chevron', 14), '', 'variant="secondary" block')}
   <grow-grid columns="2" gap="8">
    ${go('up', icon('arrow-up', 16) + '上移', '', 'variant="secondary" ' + (!idx ? 'disabled' : ''))}
    ${go('down', icon('arrow-down', 16) + '下移', '', 'variant="secondary" ' + (idx === s.project.tracks.length - 1 ? 'disabled' : ''))}
    ${go('clone-track', icon('copy', 16) + '复制音轨', '', 'variant="secondary" ' + (maxed ? 'disabled' : ''))}
    ${go('remove-track', icon('trash', 16) + '移除音轨', '', 'variant="ghost" data-danger ' + (s.project.tracks.length === 1 ? 'disabled' : ''))}
   </grow-grid>`,
      ok: '保存设置',
      submit: () => {
        const name = trimmed(val('trackName'), 24)
        if (!name) throw Error('请输入音轨名称')
        s.edit('设置音轨', () => {
          t.name = name
          t.color = color
        })
        close()
      },
      handle: {
        color: (el) => {
          color = +el.dataset.color
          for (const b of $$('[data-color]', d)) active(b, b === el)
        },
        sound: () => instruments(false),
        up: () => take(-1),
        down: () => take(1),
        'clone-track': () => {
          if (maxed) return
          s.edit(
            '复制音轨',
            (p) => {
              const next = {
                ...t,
                ...copyAutomation(t),
                ...(t.sample ? { sample: { ...t.sample } } : {}),
                id: id(),
                name: t.name.slice(0, 19) + ' 副本',
                clips: t.clips.map((c) => cloneClip(c, c.start))
              }
              p.tracks.splice(idx + 1, 0, next)
              s.select(next, next.clips[0])
            },
            'select'
          )
          close()
        },
        'remove-track': () =>
          confirm(
            '移除音轨',
            '「' + t.name + '」及其中的片段会一起移除，可以撤销。',
            '移除',
            () => {
              if (s.project.tracks.length <= 1) return
              s.edit(
                '移除音轨',
                (p) => {
                  p.tracks.splice(idx, 1)
                  s.select(p.tracks[Math.min(p.tracks.length - 1, idx)])
                },
                'select'
              )
              close()
            },
            trackSettings
          )
      }
    })
  }

  function clipSettings() {
    const c = s.clip,
      t = s.track
    if (!c) return
    show({
      title: '片段设置',
      body: `${input('clipName', '片段名称', c.name)}
   <grow-grid columns="2" gap="13">
    ${number('clipAt', '起始小节', c.start + 1, 1, s.project.bars)}
    ${number('clipBars', '长度（小节）', c.bars, 1, 16)}
   </grow-grid>
   <p class="micro">拉长会循环现有内容，缩短会裁去末端。移动不能覆盖已有片段。</p>
   <grow-grid columns="2" gap="8">
    ${secondary('duplicate', '复制片段', 'copy')}
    ${go('divide', icon('scissors', 16) + '切分', '', 'variant="secondary" ' + (c.bars === 1 ? 'disabled' : ''))}
    ${secondary('jump', '跳至片首', 'play')}
    ${go('remove', icon('trash', 16) + '移除片段', '', 'variant="ghost" data-danger')}
   </grow-grid>`,
      ok: '应用',
      submit: () => {
        const at = num('clipAt') - 1,
          bars = num('clipBars'),
          name = trimmed(val('clipName'), 24)
        if (!name) throw Error('请输入片段名')
        if (!allowed(t, at, bars, s.project.bars, c.id)) throw Error('该位置已有片段，或超出工程长度')
        s.edit(
          '修改片段',
          () => {
            c.start = at
            c.name = name
            if (bars !== c.bars) resizeClip(c, bars)
            s.select(t, c)
          },
          'select'
        )
        close()
      },
      handle: {
        jump: () => {
          close()
          engine.seek(c.start * 16)
        },
        remove: () => next('delete'),
        duplicate: () => next('duplicate'),
        divide: () => {
          show({
            title: '切分片段',
            body: number(
              'cutAt',
              '从小节开头切开',
              clamp(c.start + s.cursor.page + 1, c.start + 2, c.start + c.bars),
              c.start + 2,
              c.start + c.bars
            ),
            ok: '切分',
            handle: { cancel: clipSettings },
            submit: () => {
              const mark = num('cutAt') - 1
              s.edit(
                '切分片段',
                () => {
                  const r = splitClip(t, c, mark)
                  s.select(t, r)
                },
                'select'
              )
              close()
            }
          })
        }
      }
    })
  }
  function noteSettings() {
    const step = s.cursor.step
    const pitch = s.cursor.pitch
    const note = ui.pane === 'edit' && s.clip ? noteAt(s.clip, step, pitch) : null
    const melodic = ui.pane === 'edit' && !isKit(s.track)
    const label = note
      ? (melodic ? pitchName(pitch) : DRUMS.find(([p]) => p === pitch)?.[1]) + ' · 第 ' + (note.s + 1) + ' 步'
      : '新音符'
    show({
      title: label,
      body: `${range('newVel', '力度', note?.v ?? ui.velocity, 1, 127)}
   ${melodic ? number('noteLength', '长度（十六分音符）', note?.d ?? ui.length, 1, note ? s.clip.bars * 16 - note.s : 16) : ''}
   ${note ? flag('asDefault', '同时用于接下来的输入', false) : ''}
   ${note ? go('delete-note', icon('trash') + '移除音符', '', 'variant="ghost" data-danger') : ''}`,
      ok: '应用',
      submit: () => {
        const velocity = +val('newVel')
        const length = melodic ? num('noteLength') : 1
        if (!note || get('asDefault').checked) {
          ui.velocity = velocity
          if (melodic) ui.length = Math.min(length, 16)
        }
        if (note) s.edit('编辑音符', () => addNote(s.clip, note.s, pitch, length, velocity))
        else refreshEditor()
        close()
      },
      handle: { 'delete-note': () => next('note-delete') }
    })
  }
  function transpose() {
    const c = s.clip
    if (!c || isKit(s.track)) return
    show({
      title: '片段移调',
      body:
        number('distance', '半音', 0, -24, 24) +
        '<p>同时移动这段旋律中的所有音符。音域从 C1 到 B6。</p>' +
        `<grow-grid columns="2" gap="8">${secondary('lower', '降低八度')}${secondary('raise', '升高八度')}</grow-grid>`,
      ok: '应用',
      handle: {
        lower: () => {
          get('distance').value = -12
        },
        raise: () => {
          get('distance').value = 12
        }
      },
      submit: () => {
        const delta = num('distance')
        if (c.notes.some((n) => n.p + delta < 24 || n.p + delta > 95)) throw Error('移调后有音符超出音域')
        if (delta)
          s.edit(
            '移调',
            () => {
              for (const n of c.notes) n.p += delta
              s.cursor.pitch = clamp(s.cursor.pitch + delta, 24, 95)
            },
            'select'
          )
        close()
      }
    })
  }
  function fill() {
    const { cursor: c, clip } = s
    if (!clip) return
    show({
      title: '生成鼓点',
      body: `
     ${picker(
       'groove',
       '节奏风格',
       [
         [0, '电子流行'],
         [1, 'Lo-fi'],
         [2, 'House'],
         [3, '氛围']
       ],
       0
     )}
     ${range('variation', '变化量', 27)}
     ${flag('allBars', '应用到整个片段', false)}
     <p class="micro">默认只替换当前小节。变化量调到 0 可直接使用基础节奏。</p>`,
      ok: '生成鼓点',
      submit: () => {
        const k = +val('groove'),
          ratio = +val('variation') / 100
        s.edit('生成鼓点', () => {
          for (let bar = 0; bar < clip.bars; bar++) {
            if (bar !== c.page && !get('allBars').checked) continue
            clip.notes = clip.notes.filter((n) => Math.floor(n.s / 16) !== bar)
            const pattern = drumBar(k, bar)
            for (const [p] of DRUMS)
              for (let j = 0; j < 16; j++) {
                const hit = pattern.find((n) => n.p === p && n.s === j)
                if (hit && j % 4 !== 0 && Math.random() < ratio * 0.26) continue
                if (hit || Math.random() < ratio * (p === 42 ? 0.38 : 0.096))
                  addNote(clip, bar * 16 + j, p, 1, (hit?.v ?? 68) + (Math.random() - 0.5) * ratio * 36)
              }
          }
        })
        close()
      }
    })
  }
  function timing() {
    let taps = []
    show({
      title: '速度与节拍',
      body: `<grow-stack row spread>
      ${number('setBpm', '速度（BPM）', s.project.bpm, 50, 200)}${secondary('tap', '点按测速', 'pulse')}
    </grow-stack>
    ${range('setSwing', '摇摆（%）', s.project.swing, 0, 60)}
    ${flag('setMetro', '播放节拍器', engine.metronome)}
    <p class="micro">保持 4/4 拍。摇摆会延后弱位上的十六分音符，正拍不移动。节拍器只在播放时可听。</p>`,
      ok: '应用',
      handle: {
        tap: () => {
          const now = performance.now()
          if (now - (taps.at(-1) ?? 0) > 1600) taps = []
          taps.push(now)
          if (taps.length > 6) taps.shift()
          if (taps.length > 1)
            get('setBpm').value = clamp(Math.round((60000 * (taps.length - 1)) / (now - taps[0])), 50, 200)
        }
      },
      submit: () => {
        const bpm = num('setBpm'),
          swing = +val('setSwing')
        engine.setMetronome(get('setMetro').checked)
        if (bpm !== s.project.bpm || swing !== s.project.swing)
          s.edit('节拍设置', (p) => {
            p.bpm = bpm
            p.swing = swing
          })
        else api.draw()
        close()
      }
    })
  }
  function region() {
    const p = s.project
    show({
      title: '工程与循环',
      body: `<grow-stack row spread wrap>
    ${number('spanBars', '工程长度（小节）', p.bars, 1, MAX_BARS)}
    ${flag('setLoop', '启用循环', p.loop.on)}
    </grow-stack>
    <grow-grid columns="2" gap="12">
     ${number('fromBar', '从第几小节', p.loop.from + 1, 1, MAX_BARS)}
     ${number('toBar', '到第几小节末尾', p.loop.to, 1, MAX_BARS)}
    </grow-grid>
    <p>缩短工程前请先移动或移除范围外的片段。导出时可以单独渲染循环区。</p>
    <grow-grid columns="2" gap="10">
     ${secondary('whole', '整个工程')}
     ${go('soloClip', '所选片段', '', 'variant="secondary" ' + (s.clip ? '' : 'disabled'))}
    </grow-grid>`,
      handle: {
        whole: () => {
          get('fromBar').value = 1
          get('toBar').value = val('spanBars')
        },
        soloClip: () => {
          get('fromBar').value = s.clip.start + 1
          get('toBar').value = s.clip.start + s.clip.bars
          get('setLoop').checked = true
        }
      },
      submit: () => {
        const bars = num('spanBars'),
          from = num('fromBar') - 1,
          to = num('toBar'),
          on = get('setLoop').checked
        if (p.tracks.some((t) => t.clips.some((c) => c.start + c.bars > bars)))
          throw Error('有片段位于新的工程范围外')
        if (to <= from || to > bars) throw Error('请检查循环起止小节')
        s.edit('设置循环', (p) => {
          for (const row of p.tracks) trimAutomation(row, bars * STEPS)
          p.bars = bars
          p.loop = { from, to, on }
        })
        if (on) engine.seek(from * STEPS)
        close()
      },
      ok: '应用',
      after: (signal) => {
        let prior = p.bars
        get('spanBars').addEventListener(
          'change',
          () => {
            const next = +val('spanBars')
            if (+val('toBar') === prior || +val('toBar') > next) get('toBar').value = next
            prior = next
          },
          { signal }
        )
      }
    })
  }
  function jump() {
    const total = s.project.bars
    show({
      title: '定位播放头',
      body: `<grow-grid columns="2" gap="12">
  ${number('jumpBar', '小节', Math.min(total, Math.floor(engine.step / 16) + 1), 1, total)}
  ${number('jumpBeat', '拍', (Math.floor(engine.step / 4) % 4) + 1, 1, 4)}</grow-grid>`,
      ok: '跳转',
      submit: () => {
        const target = (num('jumpBar') - 1) * 16 + (num('jumpBeat') - 1) * 4
        close()
        api.seek(target)
        const grid = $('#timeline')
        grid.scrollLeft = Math.max(0, (target / (total * 16)) * $('#ruler').offsetWidth - 40)
      }
    })
  }
  function mobile() {
    show({
      title: '工作台',
      body: `
    ${range('mobileVolume', '主音量（%）', s.project.master)}
    ${secondary('monitor', '主输出分析仪', 'equalizer')}
    <grow-grid columns="2" gap="9">
     ${go('undo', icon('undo') + '撤销', '', 'variant="secondary" ' + (s.past.length ? '' : 'disabled'))}
     ${go('redo', icon('redo') + '重做', '', 'variant="secondary" ' + (s.future.length ? '' : 'disabled'))}
     ${secondary('timing', '节拍器', 'metronome')}${secondary('region', '工程长度', 'repeat')}
     ${secondary('zoom-out', '缩小', 'minus')}${secondary('zoom-in', '放大', 'plus')}
     ${secondary('fit', '适应窗口', 'maximize')}${secondary('home', '回到开头', 'back')}
     ${secondary('theme', '切换外观', 'moon')}${secondary('help', '操作说明', 'keyboard')}
    </grow-grid>`,
      ok: '完成',
      handle: Object.fromEntries(
        [
          'undo',
          'redo',
          'timing',
          'region',
          'zoom-out',
          'zoom-in',
          'fit',
          'home',
          'theme',
          'help',
          'monitor'
        ].map((name) => [name, () => next(name)])
      ),
      submit: close,
      after: (signal) =>
        get('mobileVolume').addEventListener(
          'input',
          () =>
            s.edit(
              '主音量',
              (p) => {
                p.master = +val('mobileVolume')
              },
              'mix',
              'mobile-main'
            ),
          { signal }
        )
    })
  }
  function help() {
    const shortcuts = [
      ['Space', '播放或暂停'],
      ['Esc', '停止或取消拖动'],
      ['R', '开始或结束录入'],
      ['L', '循环播放'],
      ['C', '节拍器'],
      ['Home', '回到开头'],
      ['⌘ / Ctrl + Z', '撤销'],
      ['Shift + ⌘ / Ctrl + Z', '重做'],
      ['⌘ / Ctrl + D', '复制片段'],
      ['⌘ / Ctrl + C、V', '复制与粘贴'],
      ['Delete', '删除选中片段'],
      ['⌘ / Ctrl + S', '保存工程']
    ]
    show({
      title: 'Sonora 使用指南',
      large: true,
      noCancel: true,
      body: `
    <grow-stack gap="8"><h3>从一首曲子开始</h3>
    <p>点顶部工程名可以选择示例、新建或导入工程。先播放，试着点 M 静音、S 独奏。再选一段旋律编辑。</p></grow-stack>
    <grow-stack gap="8"><h3>编曲</h3><p>点击标尺跳转，双击空白处或用画笔拉出新片段。拖动片段移动，按住 Alt 拖动复制，拖右边缘调整长度。剪刀只在小节线上切开。手机可点空白小节添加、点所选片段打开设置。</p></grow-stack>
    <grow-stack gap="8"><h3>音符与混音</h3><p>按住鼓点横扫可连续绘制或擦除。点琴键试听，点格子落音，拖动音符移调或拉长。用画笔点已有音符擦除。旋钮可上下拖动，按住 Shift 细调，双击复位。音轨设置中可以换色或调整顺序。</p></grow-stack>
    <grow-stack gap="8"><h3>演奏与录入</h3><p>在演奏页按电脑键盘或用手指同时弹奏。红色录入键只记音符，不会打开麦克风。音符以按下和松开的时刻对齐步进网格。</p></grow-stack>
    <grow-stack gap="8"><h3>自动化</h3><p>点「曲线」让整条音轨的音量与滤波随时间变化。点击添加节点，拖动调整位置，按方括号键切换节点，方向键细调。切到片段视图可单独设置局部渐入或渐出。</p></grow-stack>
    <div class="shortcuts">${shortcuts.map(([key, label]) => `<div><span>${label}</span><kbd>${key}</kbd></div>`).join('')}</div>
    <p class="micro">Sonora 1.0 · 所有工程在本机处理。<a href="./NOTICE.txt" target="_blank" rel="noopener">组件、图标与字体许可</a></p>`,
      ok: '知道了',
      submit: close
    })
  }
  const commands = {
    library: library,
    orbit,
    'add-track': () => instruments(true),
    sound: () => instruments(false),
    'track-info': trackSettings,
    'clip-info': clipSettings,
    time: jump,
    timing,
    tempo: timing,
    region,
    'mobile-more': mobile,
    'curve-shape': () => curvePresets({ ...api, show, close }),
    velocity: noteSettings,
    length: noteSettings,
    fill,
    transpose,
    clear: () =>
      confirm('清空当前小节', '仅移除当前小节里的音符，其他小节保持不变。', '清空', () => {
        s.edit('清空小节', (_p, _t, c, cs) => {
          c.notes = c.notes.filter((n) => Math.floor(n.s / 16) !== cs.page)
        })
        close()
      }),
    help,
    monitor: async () => {
      const state = page
      const { showMonitor } = await import('./monitor.js')
      if (page === state && !ui.stage) showMonitor({ ...api, show, get })
    },
    export: () => showExport({ ...api, show, get, close, backup, say, filename }),
    perform: () => showScenes({ ...api, show, close, get })
  }
  return (name) => commands[name]?.()
}

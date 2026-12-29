import { Take } from '../launch.js'
import { countNotes, MAX_NOTES } from '../model.js'
import { icon, tool, go, esc, tint, trackIcon, active, $, $$, stamp, updateText, toggle } from './parts.js'

export function showScenes({ s, ui, engine, dialog, show, close, get, load, animate, store }) {
  const take = new Take(s.project)
  const original = engine.project
  const savedPosition = engine.step
  engine.stop()
  ui.jam = true
  engine.project = () => take.song
  const rows = s.project.tracks.map((t) => t.clips.toSorted((a, b) => a.start - b.start))
  const width = Math.max(1, ...rows.map((row) => row.length))
  let frame = 0,
    rendered = -1,
    playing = false,
    writing = false
  function clean() {
    cancelAnimationFrame(frame)
    engine.stop()
    engine.project = original
    engine.seek(savedPosition)
    ui.jam = false
    animate()
  }
  function render() {
    if (!valid()) return
    const now = engine.step
    const bar = Math.floor(now / 16)
    const tick = Math.floor(now / 4)
    if (rendered !== tick || playing !== engine.playing) {
      playing = engine.playing
      rendered = tick
      const status = playing ? '演奏中' : now > 0 ? '已暂停' : '待播放'
      updateText(
        get('livePosition'),
        status + ' · ' + stamp(bar + 1) + ' / ' + ((Math.floor(now / 4) % 4) + 1)
      )
      const button = get('jamPlay')
      $('grow-icon', button).name = playing ? 'pause' : 'play'
      updateText($('span', button), playing ? '暂停' : '播放')
      for (const button of $$('[data-slot]', dialog)) {
        const i = +button.dataset.line
        const cell = button.dataset.slot || null
        active(button, take.current(i, bar)?.clip === cell)
        toggle(
          button,
          'data-queued',
          take.plan[i].some((item) => item.bar > bar && item.clip === cell)
        )
      }
      const pending = take.last - 1 > bar
      updateText(
        get('jamStatus'),
        pending ? '已排入第 ' + take.last + ' 小节' : '每行同时播放一个片段，点击列号可整列切换'
      )
      const low = Math.max(1, take.last, bar + 1)
      const limit = get('takeBars')
      if (+limit.value < low) limit.value = low
    }
    const meter = get('jamProgress')
    if (meter) meter.style.setProperty('--pct', (now % 16) / 16)
    if (playing) frame = requestAnimationFrame(render)
  }
  function paint() {
    if (!valid()) return
    cancelAnimationFrame(frame)
    rendered = -1
    render()
  }
  async function play() {
    await engine.toggle()
    paint()
  }
  function commit(row, cell) {
    const next = engine.playing ? Math.ceil((engine.frontier - 1e-6) / 16) : Math.floor(engine.step / 16)
    const before = take.plan.map((line) => line.slice())
    try {
      if (row !== null) take.update(row, cell, next)
      else for (let i = 0; i < rows.length; i++) take.update(i, rows[i][cell]?.id ?? null, next)
      take.build()
    } catch (e) {
      take.plan = before
      throw e
    }
    engine.updateScore()
    paint()
  }
  const columns = Array.from({ length: width }, (_, i) =>
    go(
      'column',
      icon('play', 12) + stamp(i + 1),
      '启动第 ' + stamp(i + 1) + ' 列',
      'variant="ghost" size="sm" data-column="' + i + '"'
    )
  ).join('')
  const valid = show({
    title: '场景发射',
    large: true,
    body: `
  <grow-stack row spread wrap gap="8">
    <grow-stack row gap="5">
      ${go('jam-play', icon('play', 16) + '<span>播放</span>', '', 'size="sm" id="jamPlay"')}
      ${tool('jam-reset', 'replay', '重置现场排列')}
    </grow-stack>
    <strong id="livePosition"></strong>
  </grow-stack>
  <div id="jamProgress"><i></i></div>
  <div id="jamGrid" tabindex="0" aria-label="音轨片段发射器" style="--cols:${width}">
    <b>音轨</b>${columns}
    ${rows
      .map((line, i) => {
        const t = s.project.tracks[i]
        return `${go('slot', trackIcon(t, 15) + '<span>' + esc(t.name) + '</span>', t.name + ' · 此行休止', 'variant="ghost" data-line="' + i + '" data-slot="" class="silence-slot" style="' + tint(t) + '"')}
      ${Array.from({ length: width }, (_, j) => {
        const c = line[j]
        return c
          ? go(
              'slot',
              esc(c.name),
              '',
              'variant="ghost" data-line="' + i + '" data-slot="' + c.id + '" style="' + tint(t) + '"'
            )
          : '<span class="vacant"></span>'
      }).join('')}`
      })
      .join('')}
  </div>
  <div id="jamStatus" role="status" class="micro"></div>
  <p>单击左侧音轨名休止该行。播放时的切换对齐下一小节，空位会让整列中的对应音轨休止。绿色短线显示排队的片段。</p>
  <grow-stack row spread wrap>
   <grow-stepper id="takeBars" min="1" max="64" label="保留小节数" value="8"></grow-stepper>
   <span class="micro">另存为新工程<br>保留原编曲</span>
  </grow-stack>`,
    cancel: '返回',
    ok: '另存编曲',
    handle: {
      slot: (el) => commit(+el.dataset.line, el.dataset.slot || null),
      column: (el) => commit(null, +el.dataset.column),
      'jam-play': play,
      'jam-reset': () => {
        engine.stop()
        take.reset()
        paint()
      }
    },
    submit: async () => {
      if (writing) return
      await store.pending
      if (!valid()) return
      if (store.state === 'error') throw Error('请先为原工程保存一份备份')
      const bars = +get('takeBars').value
      if (!Number.isInteger(bars) || bars < take.last || bars > 64)
        throw Error('保留范围需要包含最后一次片段切换')
      const next = take.print(bars)
      next.loop.on = true
      if (countNotes(next) > MAX_NOTES) throw Error('音符过多，请减少保留小节数')
      writing = true
      close()
      await load(next)
    },
    onExit: clean,
    after: (signal) => {
      dialog.setAttribute('data-scenes', '')
      signal.addEventListener('abort', () => dialog.removeAttribute('data-scenes'))
      queueMicrotask(paint)
    }
  })
}

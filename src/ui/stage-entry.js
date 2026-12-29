export async function enterStage({ ui, engine, s, animate, seek }) {
  const opener = document.getElementById('stage')
  opener.loading = true
  try {
    const { openStage } = await import('../stage/index.js')
    if (document.getElementById('dialog').open) return
    ui.stage = true
    openStage({
      getState: () => ({
        project: s.project,
        playing: engine.playing,
        step: engine.step,
        selectedTrackId: s.cursor.tid
      }),
      readAudio: () => engine.readAudio(),
      togglePlay: () => engine.toggle(),
      stop: () => engine.stop(),
      seek,
      onClose: () => {
        ui.stage = false
        animate()
        opener.focus({ preventScroll: true })
      }
    })
  } catch (e) {
    ui.stage = false
    animate()
    throw e
  } finally {
    opener.loading = false
  }
}

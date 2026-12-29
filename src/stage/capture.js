// The analyser is already connected to the project's speakers. Add a
// temporary parallel tap, and disconnect *only* that edge on every exit.
export function videoFormat() {
  if (
    !globalThis.MediaRecorder ||
    !HTMLCanvasElement.prototype.captureStream ||
    !MediaRecorder.isTypeSupported
  )
    return null
  return (
    [
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9,opus',
      'video/mp4;codecs=avc1.42E01F,mp4a.40.2',
      'video/mp4',
      'video/webm'
    ].find((x) => MediaRecorder.isTypeSupported(x)) || null
  )
}

export function capture(canvas, analyser, mime, complete) {
  const audio = analyser.context.createMediaStreamDestination()
  let stream,
    writer,
    finished = false,
    linked = false,
    timer,
    size = 0
  const parts = []
  function release() {
    clearTimeout(timer)
    if (linked) {
      try {
        analyser.disconnect(audio)
      } catch {}
      linked = false
    }
    for (const track of new Set([...(stream?.getTracks() || []), ...audio.stream.getTracks()])) track.stop()
  }
  function done(error) {
    if (finished) return
    finished = true
    release()
    const type = writer?.mimeType || mime
    const blob = !error && parts.length && size ? new Blob(parts, { type }) : null
    parts.length = 0
    complete(blob, type.includes('mp4') ? 'mp4' : 'webm')
  }
  function stop() {
    clearTimeout(timer)
    if (finished || !writer || writer.state === 'inactive') return
    try {
      writer.stop()
    } catch {
      done(true)
    }
  }
  try {
    stream = canvas.captureStream(30)
    const sound = audio.stream.getAudioTracks()[0]
    if (!stream.getVideoTracks().length || !sound) throw Error('No recording track')
    stream.addTrack(sound)
    analyser.connect(audio)
    linked = true
    writer = new MediaRecorder(stream, {
      mimeType: mime,
      videoBitsPerSecond: 6800000,
      audioBitsPerSecond: 160000
    })
    writer.ondataavailable = (e) => {
      if (finished || !e.data.size) return
      parts.push(e.data)
      size += e.data.size
      if (size >= 160 * 1024 * 1024) stop()
    }
    writer.onerror = () => done(true)
    writer.onstop = () => done(false)
    writer.start(1000)
    const start = performance.now()
    timer = setTimeout(stop, 180000)
    return {
      start,
      stop,
      abort() {
        if (finished) return
        finished = true
        clearTimeout(timer)
        if (writer.state !== 'inactive')
          try {
            writer.stop()
          } catch {}
        parts.length = 0
        release()
      }
    }
  } catch (error) {
    release()
    throw error
  }
}

export function download(blob, name) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

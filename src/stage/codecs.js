// The control is offered only if an encoder pair can handle at least one size.
export const fps = 30,
  rate = 44100
export const audioConfig = { codec: 'mp4a.40.2', sampleRate: rate, numberOfChannels: 2, bitrate: 192000 }
export const sizes = { wide: [1280, 720], portrait: [720, 1280], square: [960, 960], full: [1920, 1080] }
export function videoConfig(shape) {
  const [width, height] = sizes[shape] || sizes.wide
  return {
    codec: shape === 'full' ? 'avc1.420028' : 'avc1.42001f',
    width,
    height,
    bitrate: shape === 'full' ? 10200000 : 5600000,
    framerate: fps,
    avc: { format: 'avc' },
    latencyMode: 'quality'
  }
}
async function check() {
  if (!globalThis.VideoEncoder || !globalThis.AudioEncoder || !globalThis.AudioData || !globalThis.VideoFrame)
    return []
  try {
    if (!(await AudioEncoder.isConfigSupported(audioConfig)).supported) return []
    const valid = await Promise.all(
      Object.keys(sizes).map(async (shape) => {
        try {
          return (await VideoEncoder.isConfigSupported(videoConfig(shape))).supported ? shape : null
        } catch {
          return null
        }
      })
    )
    return valid.filter(Boolean)
  } catch {
    return []
  }
}

let available
export const supportedShapes = () => (available ??= check())

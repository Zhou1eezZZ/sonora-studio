import { go, icon, updateText } from './parts.js'
const scope = new URL('./', location.href).href
const worker = new URL('offline.js', scope).href
const prefix = 'sonora-shell:' + scope + ':'

function complete(registration) {
  const job = registration.installing || registration.waiting || registration.active
  if (!job) throw Error('无法准备离线副本，请联网重试')
  return new Promise((resolve, reject) => {
    let timer
    const end = (error) => {
      clearTimeout(timer)
      job.removeEventListener('statechange', check)
      if (error) reject(error)
      else resolve()
    }
    const check = () => {
      if (job.state === 'activated' || (job.state === 'installed' && registration.active)) end()
      if (job.state === 'redundant') end(Error('站点可能正在更新，稍后重新准备即可'))
    }
    timer = setTimeout(() => end(Error('网络响应较慢，请稍后重新检查')), 45000)
    job.addEventListener('statechange', check)
    check()
  })
}
export function showOffline({ show, close, get, library }) {
  let current
  async function check() {
    if (!valid()) return
    const reg = await navigator.serviceWorker.getRegistration(scope)
    if (!valid()) return
    if (reg?.scope === scope) {
      const job = reg.installing || reg.waiting || reg.active
      if (job?.scriptURL !== worker) throw Error('此地址已有其他离线应用')
      current = reg
    } else current = null
    const enabled = !!current?.active
    updateText(get('commit'), enabled ? '检查更新' : '准备离线副本')
    get('commit').disabled = false
    get('removeOffline').hidden = !current
    get('offlineState').dataset.installed = enabled ? 'yes' : 'no'
    return enabled
  }
  const valid = show({
    title: '离线使用',
    body: `
   <grow-stack gap="10">
    <h3 id="offlineState" role="status">正在检查本机副本…</h3>
    <p>保存一份工作台、乐器、示例和舞台资源。准备好后，断网也能从这个地址打开声场。</p>
    <p class="micro">应用副本和工程分开保存。清除网站数据可能同时移除两者，重要作品请另存 JSON。</p>
    ${go('drop-offline', icon('trash', 15) + '移除离线副本', '', 'variant="secondary" id="removeOffline" hidden')}
   </grow-stack>`,
    cancel: '返回',
    ok: '准备离线副本',
    handle: {
      cancel: library,
      'drop-offline': async () => {
        if (!current) return
        await current.unregister()
        const keys = await caches.keys()
        await Promise.all(keys.filter((k) => k.startsWith(prefix)).map((k) => caches.delete(k)))
        if (!valid()) return
        await check()
        if (valid()) updateText(get('offlineState'), '已移除离线副本，所有工程均保留')
      }
    },
    submit: async () => {
      get('removeOffline').hidden = true
      updateText(get('offlineState'), current ? '正在检查新版本…' : '正在下载并校验资源…')
      try {
        const initial = !current
        if (current) await current.update()
        else current = await navigator.serviceWorker.register(worker, { scope, updateViaCache: 'none' })
        await complete(current)
        if (!valid()) return
        await check()
        if (!valid()) return
        updateText(
          get('offlineState'),
          current?.waiting
            ? '新版已就绪，关闭所有声场标签页再打开即可切换'
            : initial
              ? '离线副本已就绪'
              : '当前已是最新版本'
        )
      } catch (e) {
        if (!valid()) return
        const fallback = await check()
        if (valid())
          updateText(
            get('offlineState'),
            fallback ? '更新未完成，可继续使用已有副本' : '未能准备副本，请检查网络和可用空间'
          )
      }
    }
  })
  get('commit').disabled = true
  check()
    .then((active) => {
      if (valid()) updateText(get('offlineState'), active ? '此浏览器已支持离线打开' : '此浏览器尚未准备副本')
    })
    .catch((e) => {
      if (valid()) updateText(get('offlineState'), '无法使用本机缓存，请检查浏览器权限')
    })
}

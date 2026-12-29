// Compiled separately by build.mjs. Only the listed, digest-checked public
// build artifacts belong in this cache. No projects, samples or other sites.
const base = new URL(self.registration.scope)
const prefix = 'sonora-shell:' + base.href + ':'
const cacheName = prefix + __CACHE_VERSION__
const manifest = new Map(__PRECACHE__.map(([file, hash]) => [new URL(file, base).href, hash]))
async function install() {
  const files = await Promise.all(
    [...manifest].map(async ([url, hash]) => {
      const res = await fetch(url, { cache: 'reload', redirect: 'error', credentials: 'same-origin' })
      if (!res.ok) throw Error('Incomplete offline bundle')
      const bytes = await res.clone().arrayBuffer()
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
      if (btoa(String.fromCharCode(...digest)) !== hash) throw Error('Offline bundle version mismatch')
      return [url, res]
    })
  )
  const cache = await caches.open(cacheName)
  try {
    await Promise.all(files.map(([url, res]) => cache.put(url, res)))
  } catch (error) {
    await caches.delete(cacheName)
    throw error
  }
}
self.addEventListener('install', (e) => e.waitUntil(install()))
// Leave any old instance in charge while its editor tabs are still open.
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      const old = (await caches.keys()).filter((key) => key.startsWith(prefix) && key !== cacheName)
      await Promise.all(old.map((key) => caches.delete(key)))
      await self.clients.claim()
    })()
  )
)
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return
  const url = new URL(e.request.url)
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return
  if (url.pathname === base.pathname) url.pathname += 'index.html'
  url.search = ''
  if (!manifest.has(url.href)) return
  e.respondWith(caches.match(url.href, { cacheName }).then((cached) => cached || fetch(e.request)))
})

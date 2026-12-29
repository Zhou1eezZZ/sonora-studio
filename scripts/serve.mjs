import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.wav': 'audio/wav',
  '.png': 'image/png',
  '.webp': 'image/webp'
}
export async function serve(dir = 'dist', port = 0) {
  const root = resolve(dir)
  const server = http.createServer(async (req, res) => {
    try {
      const page = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
        .replace(/^\/sonora-studio\//, '/')
        .replace(/\/$/, '/index.html')
      const file = resolve(root, '.' + page)
      const type = mime[extname(file)]
      if (!type || !file.startsWith(root + sep) || !['GET', 'HEAD'].includes(req.method)) throw Error()
      const bytes = await readFile(file)
      res.writeHead(200, {
        'Content-Type': type,
        'Content-Length': bytes.length,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff'
      })
      res.end(req.method === 'HEAD' ? undefined : bytes)
    } catch {
      res.writeHead(404)
      res.end('Not found')
    }
  })
  await new Promise((ok, fail) => server.on('error', fail).listen(port, '127.0.0.1', ok))
  return { url: 'http://127.0.0.1:' + server.address().port + '/sonora-studio/', close: () => server.close() }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log((await serve('dist', Number(process.env.PORT || 4173))).url)

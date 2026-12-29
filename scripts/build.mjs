import { build } from 'esbuild'
import { readFile, writeFile, copyFile, mkdir, rm } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { extname, relative } from 'node:path'
import { gzipSync } from 'node:zlib'
import { pathToFileURL } from 'node:url'

const read = (file) => readFile(file, 'utf8')
export async function compile() {
  const result = await build({
    entryPoints: ['src/app.js', 'src/style.css'],
    bundle: true,
    splitting: true,
    format: 'esm',
    target: 'es2022',
    minify: true,
    charset: 'utf8',
    legalComments: 'none',
    metafile: true,
    outdir: 'dist',
    entryNames: 'assets/[name]-[hash]',
    chunkNames: 'assets/[name]-[hash]',
    assetNames: 'assets/[name]-[hash]',
    loader: { '.woff2': 'file', '.svg': 'file' },
    write: false
  })
  const entry = (suffix) =>
    './' +
    Object.entries(result.metafile.outputs)
      .find(([, o]) => o.entryPoint === suffix)[0]
      .slice(5)
  const template = await read('src/index.html')
  const hash = createHash('sha256')
    .update(template.match(/<script>([\s\S]*?)<\/script>/)[1])
    .digest('base64')
  const html = template
    .replace('__HASH__', hash)
    .replace('__APP__', entry('src/app.js'))
    .replace('__STYLE__', entry('src/style.css'))
  const notices = await Promise.all(
    [
      ['grow-ui', 'node_modules/grow-ui/LICENSE'],
      ['Grow Icons', 'node_modules/grow-icons/LICENSE'],
      ['Grow Motion', 'node_modules/grow-motion/LICENSE'],
      ['Manrope', 'static/manrope-OFL.txt']
    ].map(async ([name, path]) => name + '\n' + (await read(path)))
  )
  await rm('dist', { recursive: true, force: true })
  await mkdir('dist/assets', { recursive: true })
  for (const file of result.outputFiles) {
    await writeFile(file.path, file.contents)
    if (extname(file.path) === '.js')
      console.log(file.path.split('/').at(-1), gzipSync(file.contents).length + ' B gzip')
  }
  const publicFiles = ['mark.svg', 'app.webmanifest', 'icon-192.png', 'icon-512.png']
  for (const file of publicFiles) await copyFile('static/' + file, 'dist/' + file)
  await writeFile('dist/.nojekyll', '')
  await writeFile('dist/NOTICE.txt', notices.join('\n\n'))
  await writeFile('dist/index.html', html)
  // The opt-in offline mode installs a consistent snapshot, including
  // optional chunks that a user may first open without a connection.
  const files = [
    ...publicFiles,
    'index.html',
    'NOTICE.txt',
    ...result.outputFiles.map((f) => relative('dist', f.path).replaceAll('\\', '/'))
  ].sort()
  const manifest = await Promise.all(
    files.map(async (file) => [
      file,
      createHash('sha256')
        .update(await readFile('dist/' + file))
        .digest('base64')
    ])
  )
  const code = await read('src/offline-worker.js')
  const version = createHash('sha256')
    .update(JSON.stringify(manifest))
    .update(code)
    .digest('hex')
    .slice(0, 20)
  await build({
    entryPoints: ['src/offline-worker.js'],
    bundle: true,
    target: 'es2022',
    minify: true,
    outfile: 'dist/offline.js',
    define: { __PRECACHE__: JSON.stringify(manifest), __CACHE_VERSION__: JSON.stringify(version) }
  })
  return result.metafile
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await compile()

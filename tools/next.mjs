import { readFile, writeFile, mkdir, rename } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createServer } from 'node:http'
import { build } from 'esbuild'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const text = (path) => readFile(path, 'utf8')
const dev = process.argv.includes('--serve')
const bundle = await build({
  entryPoints: ['next/main.js'],
  bundle: true,
  format: 'iife',
  write: false,
  minify: !dev,
  legalComments: 'none',
  metafile: true,
  target: ['chrome114', 'safari16.4', 'firefox115'],
})
const legacy = Object.keys(bundle.metafile.inputs).filter((k) =>
  /^src\/(main|sim|storage|cross|stage|portal)\.js$/.test(k),
)
if (legacy.length) throw new Error('Unexpected Alpha 2 dependency: ' + legacy.join(', '))
const image = await readFile('art/departure.png')
const css = (
  await Promise.all(
    [
      'theme',
      'journal',
      'seat-page',
      'world',
      'landing',
      'cinema',
      'ink',
      'post-office',
      'sill-art',
      'sill-room',
      'fair-art',
      'fair-album',
      'fair-desk',
      'break-art',
      'break-room',
      'address-book',
      'letter-pair',
      'greeting',
      'tickets',
      'agenda',
      'meet-art',
      'notebook',
      'word-art',
      'talk-sheet',
      'bread',
      'pocket',
      'chest',
      'fold-room',
      'knot-room',
      'shelf-room',
      'mark-note',
    ].map((n) => text('next/' + n + '.css')),
  )
)
  .join('\n')
  .replaceAll('__DEPARTURE__', 'data:image/png;base64,' + image.toString('base64'))
const license = (await text('LICENSE')) + '\nThree.js\n' + (await text('node_modules/three/LICENSE'))
const html = (await text('next/index.html'))
  .replace('/*NEXT_STYLE*/', () => css)
  .replace(
    '/*NEXT_SCRIPT*/',
    () => '/*\n' + license + '\n*/\n' + bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'),
  )
const size = (Buffer.byteLength(html) / 1048576).toFixed(2)
if (!dev) {
  await mkdir('dist', { recursive: true })
  const tmp = 'dist/.CHECKPOINT-' + process.pid + '.tmp'
  await writeFile(tmp, html)
  await rename(tmp, 'dist/CHECKPOINT.html')
  console.log('dist/CHECKPOINT.html · ' + size + ' MiB')
} else {
  const port = Number(process.env.NEXT_PORT || 4730)
  const server = createServer((req, res) => {
    const path = req.url.split('?')[0]
    if (!['GET', 'HEAD'].includes(req.method) || !['/', '/CHECKPOINT.html'].includes(path)) {
      res.writeHead(404)
      return res.end()
    }
    res.writeHead(200, {
      'Content-Type': 'text/html;charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    })
    res.end(req.method === 'HEAD' ? undefined : html)
  })
  server.listen(port, '127.0.0.1', () =>
    console.log('SELF · Checkpoint (' + size + ' MiB) http://127.0.0.1:' + port + '/'),
  )
}

import { readFile, writeFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
const root = path.dirname(fileURLToPath(import.meta.url)) + '/..'
process.chdir(root)
const read = (name) => readFile(name, 'utf8')
const toUri = async (src, mime) => 'data:' + mime + ';base64,' + (await readFile(src)).toString('base64')
await mkdir('dist', { recursive: true })
const bundle = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  legalComments: 'none',
  target: ['chrome114', 'safari16.4', 'firefox115'],
})
const license = (await read('LICENSE')) + '\nThree.js\n' + (await read('node_modules/three/LICENSE'))
let file
const sheet = (await read('src/style.css')).replaceAll(
  '__ART__',
  await toUri('art/twilight.png', 'image/png'),
)
file = (await read('shell.html'))
  .replace('/*STYLE*/', () => sheet)
  .replace('__BGM__', await toUri('art/ferry.mp3', 'audio/mpeg'))
  .replace(
    '/*SCRIPT*/',
    () =>
      '/* SELF — Echo Islands\n' +
      license +
      '\n*/\n' +
      bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'),
  )
await writeFile('dist/SELF.html', file)
console.log('dist/SELF.html · ' + (Buffer.byteLength(file) / 1048576).toFixed(2) + ' MiB')

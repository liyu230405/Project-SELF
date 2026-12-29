import './build.mjs'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'

const port = Number(process.env.PORT || 4727)
const app = createServer((req, res) => {
  if (req.url !== '/' && req.url !== '/SELF.html') {
    res.writeHead(404)
    res.end()
    return
  }
  res.writeHead(200, {
    'Content-Type': 'text/html;charset=utf-8',
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(readFileSync('dist/SELF.html'))
})
app.listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '/'))

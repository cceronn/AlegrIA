import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'

const files = new Map([
  ['/alegria.png', 'image/png'],
  ['/', 'text/html'], ['/style.css', 'text/css'],
  ['/app.mjs', 'text/javascript'], ['/chat.mjs', 'text/javascript']
])
createServer(async ({url}, res) => {
  if (!files.has(url)) return res.writeHead(404).end()
  try {
    const file = url === '/' ? '/index.html' : url
    const data = await readFile(new URL('./web' + file, import.meta.url))
    res.writeHead(200, {
      'Content-Type': files.get(url) + '; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'"
    }).end(data)
  } catch {
    res.writeHead(500).end()
  }
}).listen(4173, '127.0.0.1', () => console.log('Local http://127.0.0.1:4173'))

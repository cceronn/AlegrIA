import {workersAI} from './local-ai.mjs'
import {DatabaseSync} from 'node:sqlite'
import {mkdirSync} from 'node:fs'
import {createApi} from './accounts.mjs'

mkdirSync(new URL('./privado/',import.meta.url),{recursive:true})
const db = new DatabaseSync(new URL('./privado/local.sqlite',import.meta.url))
const handle = createApi((sql,...args)=>db.prepare(sql).all(...args),undefined,workersAI,process.env.ALEGRIA_UNLIMITED_AI_USER)
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'

const port=Number(process.env.PORT||4173)
const origin='http://127.0.0.1:'+port
const files = new Map([
  ['/learning.mjs','text/javascript'],
  ['/evolution-data.mjs','text/javascript'],
  ['/follow.mjs','text/javascript'],
  ['/knowledge.mjs','text/javascript'],
  ['/mirror.mjs','text/javascript'],
  ['/initiative.mjs','text/javascript'],
  ['/conversation.mjs','text/javascript'],
  ['/decisions.mjs','text/javascript'],
  ['/goals.mjs','text/javascript'],
  ['/places.json','application/json'], ['/alegria.png', 'image/png'],
  ['/', 'text/html'], ['/style.css', 'text/css'],
  ['/personal.mjs','text/javascript'], ['/evolution.mjs','text/javascript'], ['/extra.css','text/css'],
  ['/relationships.mjs','text/javascript'], ['/people-ui.mjs','text/javascript'],
  ['/compass.mjs','text/javascript'], ['/compass-ui.mjs','text/javascript'],
  ['/app.mjs', 'text/javascript'], ['/chat.mjs', 'text/javascript']
])
createServer(async (req, res) => {
  const {url} = req
  if (url.startsWith('/api/')) {
    try {
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      const response = await handle(new Request(origin+url,{
        method:req.method,headers:req.headers,body:req.method==='POST'?Buffer.concat(chunks):undefined
      }))
      res.writeHead(response.status,Object.fromEntries(response.headers)).end(await response.text())
    } catch { res.writeHead(500).end() }
    return
  }
  if (!files.has(url)) return res.writeHead(404).end()
  try {
    const file = url === '/' ? '/index.html' : url
    const data = await readFile(new URL('./web' + file, import.meta.url))
    res.writeHead(200, {
      'Content-Type': files.get(url) + '; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'"
    }).end(data)
  } catch {
    res.writeHead(500).end()
  }
}).listen(port, '127.0.0.1', () => console.log('Local '+origin))

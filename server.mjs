import {workersAI} from './local-ai.mjs'
import {DatabaseSync} from 'node:sqlite'
import {mkdirSync} from 'node:fs'
import {createApi} from './accounts.mjs'
import {cachedCloudUsage} from './cloud-usage.mjs'

mkdirSync(new URL('./privado/',import.meta.url),{recursive:true})
const db = new DatabaseSync(new URL('./privado/local.sqlite',import.meta.url))
const handle = createApi((sql,...args)=>db.prepare(sql).all(...args),undefined,workersAI,process.env.ALEGRIA_UNLIMITED_AI_USER,
  undefined,cachedCloudUsage({accountId:process.env.CF_USAGE_ACCOUNT_ID,token:process.env.CF_ANALYTICS_TOKEN}))
let ticking=false
setInterval(async()=>{
  if(ticking)return
  ticking=true
  try{await handle.scheduled(Date.now())}
  catch{console.warn('Tarea programada pendiente.')}
  finally{ticking=false}
},300000).unref()
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'

const port=Number(process.env.PORT||4173)
const origin='http://127.0.0.1:'+port
const files = new Map([
  ['/releases.mjs','text/javascript'], ['/install.mjs','text/javascript'],
  ['/insights.mjs','text/javascript'],
  ['/download.mjs','text/javascript'],
  ['/notifications.mjs','text/javascript'],
  ['/service-worker.js','text/javascript'], ['/manifest.webmanifest','application/manifest+json'],
  ['/offline','text/html'], ['/downloads/alegria-android.apk','application/vnd.android.package-archive'],
  ['/brand/icon-64.png','image/png'], ['/brand/icon-192.png','image/png'],
  ['/brand/icon-512.png','image/png'], ['/brand/apple-touch-icon.png','image/png'],
  ['/profile-analysis.mjs','text/javascript'],
  ['/evolution-data.mjs','text/javascript'],
  ['/follow.mjs','text/javascript'],
  ['/knowledge.mjs','text/javascript'],
  ['/initiative.mjs','text/javascript'],
  ['/conversation.mjs','text/javascript'],
  ['/decisions.mjs','text/javascript'],
  ['/activity.mjs','text/javascript'],
  ['/mood.mjs','text/javascript'],
  ['/migrations.mjs','text/javascript'],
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
    const file = url === '/' ? '/index.html' : url === '/offline' ? '/offline.html' : url
    const data = await readFile(new URL('./web' + file, import.meta.url))
    const type = files.get(url)
    const isApk = type === 'application/vnd.android.package-archive'
    res.writeHead(200, {
      'Content-Type': type.startsWith('text/') ? type + '; charset=utf-8' : type,
      'Content-Length': data.length,
      'Cache-Control': 'no-store',
      ...(isApk && {'Content-Disposition':'attachment; filename="AlegrIA-Android.apk"'}),
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'"
    }).end(req.method === 'HEAD' ? undefined : data)
  } catch (error) {
    res.writeHead(error.code === 'ENOENT' ? 404 : 500).end()
  }
}).listen(port, '127.0.0.1', () => console.log('Local '+origin))

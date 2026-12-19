import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'

const dir=join(process.env.LOCALAPPDATA,'AlegrIA','motor')
const host='127.0.0.1',port=4176
const origins=new Set(['https://alegria.cceronn.workers.dev','http://127.0.0.1:4173'])
const key=randomUUID(),url='http://127.0.0.1:4177'
const headers={Authorization:'Bearer '+key,'Content-Type':'application/json'}
let engine,busy=false

async function ready(){
  if(!engine){
    engine=spawn(join(dir,'bin','llama-server.exe'),[
      '-m',join(dir,'qwen.gguf'),'--host',host,'--port','4177','-t','4','-c','4096',
      '-np','1','--no-webui','--no-slots','--log-disable','--no-warmup','--sleep-idle-seconds','300'
    ],{windowsHide:true,stdio:'ignore',env:{...process.env,LLAMA_API_KEY:key}})
    engine.once('error',()=>{engine=null})
    engine.once('exit',()=>{engine=null})
  }
  for(let i=0;i<90&&engine;i++){
    await delay(500)
    if((await fetch(url+'/v1/models',{headers,signal:AbortSignal.timeout(2000)}).catch(()=>null))?.ok&&engine)return
  }
  throw Error('Motor no disponible')
}

async function respond({messages,analyzeNow}){
  let available=3800
  const input=[]
  for(const m of messages.slice(-10).reverse()){
    if(!available)break
    if(!['user','assistant'].includes(m.role)||typeof m.content!=='string')throw Error()
    const content=m.content.replaceAll('<|','').slice(-available)
    available-=content.length
    if(content.trim())input.unshift({role:m.role,content})
  }
  if(!input.some(m=>m.role==='user'))throw Error()
  const instruction='Eres AlegrIA, una asistente cercana. Contesta en español con claridad y brevedad. No inventes recuerdos ni datos.'+
    (analyzeNow?' Compara las opciones y recomienda un paso concreto.':'')
  if(analyzeNow)input.push({role:'user',content:'Analiza la decisión ahora.'})
  await ready()
  const response=await fetch(url+'/v1/chat/completions',{headers,method:'POST',signal:AbortSignal.timeout(120000),
    body:JSON.stringify({messages:[{role:'system',content:instruction},...input],max_tokens:320,temperature:0.35})})
  const text=(await response.json()).choices?.[0]?.message?.content?.trim()
  if(!response.ok||!text)throw Error()
  return {text}
}

createServer(async(req,res)=>{
  const origin=req.headers.origin
  if(req.headers.host!==host+':'+port||!origins.has(origin)||req.url!=='/respuesta')return res.writeHead(403).end()
  res.setHeader('Access-Control-Allow-Origin',origin)
  res.setHeader('Cache-Control','no-store')
  if(req.method==='OPTIONS')return res.writeHead(204,{'Access-Control-Allow-Methods':'POST',
    'Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Private-Network':'true'}).end()
  if(req.method!=='POST'||req.headers['content-type']!=='application/json'||
    !(Number(req.headers['content-length'])<=180000))return res.writeHead(400).end()
  if(busy)return res.writeHead(429).end()
  busy=true
  try{
    const chunks=[]
    for await(const chunk of req)chunks.push(chunk)
    const answer=await respond(JSON.parse(Buffer.concat(chunks)))
    res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(answer))
  }catch{res.writeHead(503).end()}
  finally{busy=false}
}).listen(port,host,()=>console.log('Motor de AlegrIA listo en este PC. Ctrl+C para cerrar.'))
process.on('exit',()=>engine?.kill())
process.on('SIGINT',()=>process.exit())
process.on('SIGTERM',()=>process.exit())

import test from 'node:test'
import assert from 'node:assert/strict'
import {dialogueRunner,failureCategory} from '../dialogue-diagnostics.mjs'
import {DatabaseSync} from 'node:sqlite'
import {createApi} from '../accounts.mjs'
import {initial,prepareChats,send} from '../web/chat.mjs'

test('El formato inválido se reintenta una vez y las categorías omiten contenido privado',async()=>{
  let calls=0,stage
  const run=dialogueRunner(async()=>++calls===1?{response:'{'}:{response:{reply:'Hola'}},s=>stage=s)
  assert.equal((await run('modelo',{messages:[{content:'Sistema'}]})).response.reply,'Hola')
  assert.equal(calls,2)
  assert.equal(stage,'procesamiento')
  assert.deepEqual(failureCategory(Error('HTTP 429 texto privado'),'proveedor'),
    {stage:'proveedor',kind:'limite_proveedor',http:429})
  assert.deepEqual(failureCategory(Error('texto privado'),'formato'),{stage:'formato'})
})

test('Los errores anidados o lanzados como texto conservan solo datos técnicos',()=>{
  assert.deepEqual(failureCategory({cause:{message:'AiError: 3030: model not available; texto privado'}},'proveedor'),
    {stage:'proveedor',kind:'modelo_no_disponible',code:3030})
  assert.deepEqual(failureCategory('HTTP 503 internal server error, texto privado','proveedor'),
    {stage:'proveedor',kind:'servicio_no_disponible',http:503})
  assert.deepEqual(failureCategory({errors:[{status:401,message:'private'}]},'proveedor'),
    {stage:'proveedor',kind:'autorizacion_proveedor',http:401})
})

test('La referencia del proveedor se distingue de errores locales sin registrar texto libre',()=>{
  const error=new Error('Workers AI',{cause:new TypeError('internal error; reference = abcdef1234567890, texto privado')})
  error.name='WorkersAIError'
  assert.deepEqual(failureCategory(error,'proveedor'),{stage:'proveedor',kind:'error_proveedor',
    origin:'workers_ai',type:'TypeError',cloudflareReference:'abcdef1234567890'})
  assert.equal(failureCategory('AiError: 3040: Out of Capacity','proveedor').kind,'capacidad_proveedor')
})

test('El chat recupera un rechazo del esquema mediante JSON y evita reintentar límites',async()=>{
  const payload={messages:[{content:'Sistema'}],response_format:{type:'json_schema',json_schema:{type:'object'}}}
  const calls=[]
  const run=dialogueRunner(async(_,input)=>{
    calls.push(input)
    if(calls.length===1)throw Error("JSON Mode couldn't be met")
    return {response:{reply:'Hola'}}
  },()=>{})
  assert.equal((await run('modelo',payload)).response.reply,'Hola')
  assert.equal(calls[1].response_format.type,'json_object')
  assert.match(calls[1].messages[0].content,/esquema/)
  let count=0
  const limited=dialogueRunner(async()=>{count++;throw Error('HTTP 429')},()=>{})
  await assert.rejects(limited('modelo',payload),/429/)
  assert.equal(count,1)
})

test('Un fallo del proveedor devuelve referencia y conserva el turno',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const api=createApi((sql,...args)=>db.prepare(sql).all(...args),()=>Buffer.alloc(32),
    {run:async()=>{throw Error('HTTP 503 contenido privado')}})
  const origin='https://demo.example'
  let cookie=''
  async function call(path,body){
    return api(new Request(origin+'/api/'+path,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},
      body:JSON.stringify({name:'prueba',version:0,...body})}))
  }
  cookie=(await call('register',{password:'Prueba1234'})).headers.get('set-cookie').split(';')[0]
  const state=initial()
  prepareChats(state)
  state.draft='Hoy fue un día ocupado.'
  send(state)
  assert.equal((await call('save',{state})).status,200)
  const response=await call('dialogue',{version:1,confirmed:true})
  assert.equal(response.status,503)
  assert.match((await response.json()).message,/Referencia: [0-9a-f-]{36}/)
  const session=await (await call('session',{})).json()
  assert.equal(session.state.messages.at(-1).text,'Hoy fue un día ocupado.')
})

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

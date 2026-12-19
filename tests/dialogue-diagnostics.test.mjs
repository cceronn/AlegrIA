import test from 'node:test'
import assert from 'node:assert/strict'
import {dialogueRunner,failureCategory} from '../dialogue-diagnostics.mjs'
import {DatabaseSync} from 'node:sqlite'
import {createApi} from '../accounts.mjs'
import {initial,prepareChats,send} from '../web/chat.mjs'

const providerError=cause=>Object.assign(new Error('Workers AI',{cause}),{name:'WorkersAIError'})

test('El formato inválido se reintenta una vez y las categorías omiten contenido privado',async()=>{
  let calls=0,stage
  const run=dialogueRunner(async()=>++calls===1?{response:{respuestas:[{indice:4,texto:'Una cita ajena al turno'}]}}:
    {response:{reply:'Hola'}},s=>stage=s,new Set([5]))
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
  assert.equal(failureCategory({status:429,code:3040},'proveedor').kind,'capacidad_proveedor')
  assert.equal(failureCategory({code:3036},'proveedor').kind,'limite_proveedor')
  assert.equal(failureCategory(providerError({status:429,code:4006}),'proveedor').kind,'cuota_diaria')
  assert.equal(failureCategory(providerError(Error('4006: daily free allocation')),'proveedor').kind,'cuota_diaria')
})

test('El chat sale del modo JSON ante un rechazo del esquema y evita reintentar límites o permisos',async()=>{
  const payload={messages:[{content:'Sistema'}],response_format:{type:'json_schema',json_schema:{type:'object'}}}
  const calls=[]
  const run=dialogueRunner(async(model,input)=>{
    calls.push({model,input})
    if(calls.length===1)throw providerError(Error("JSON Mode couldn't be met"))
    return {response:{reply:'Hola'}}
  },()=>{},new Set())
  assert.equal((await run('modelo',payload)).response.reply,'Hola')
  assert.equal(calls[1].model,'modelo')
  assert.equal(calls[1].input.response_format,undefined)
  assert.match(calls[1].input.messages[0].content,/esquema/)
  for(const failure of [providerError({status:429,code:3036}),providerError({status:403}),Error('Cuota de AlegrIA')]){
    let count=0
    const blocked=dialogueRunner(async()=>{count++;throw failure},()=>{},new Set())
    await assert.rejects(blocked('modelo',payload),err=>err===failure)
    assert.equal(count,1)
  }
})

test('Al confirmar el turno se usa otro modelo si el principal falla y se conserva el turno si ambos fallan',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const calls=[]
  let failBoth=true
  const api=createApi((sql,...args)=>db.prepare(sql).all(...args),()=>Buffer.alloc(32),
    {run:async(model,input)=>{
      calls.push({model,input})
      if(model.includes('scout'))throw new TypeError('internal error; reference = abcdef1234567890')
      if(failBoth)throw Error('HTTP 503 contenido privado')
      return {response:'{"reply":"Cuéntame qué pasó."}'}
    }})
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
  assert.equal(session.state.messages.at(-1).open,true)
  assert.equal(calls.length,2)
  assert.match(calls[0].model,/scout/)
  assert.equal(calls[0].input.response_format.type,'json_schema')
  assert.match(calls[1].model,/70b/)
  assert.equal(calls[1].input.response_format,undefined)
  assert.deepEqual(calls[1].input.messages.slice(1),calls[0].input.messages.slice(1))
  failBoth=false
  const retried=await call('dialogue',{version:1,confirmed:true})
  assert.equal(retried.status,200)
  assert.equal((await retried.json()).text,'Cuéntame qué pasó.')
  assert.equal(calls.length,4)
})

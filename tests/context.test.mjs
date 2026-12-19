import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createApi} from '../accounts.mjs'
import {initial,prepareChats,newChat,switchChat,send,finish,revise,threadTitle} from '../web/chat.mjs'
import {knowledge,invalidate} from '../web/knowledge.mjs'
import {scope,selectContext} from '../context.mjs'
import {learn} from '../web/personal.mjs'
import {workersAI} from '../local-ai.mjs'

function account(t,ai,unlimitedAiUser){
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const run=(sql,...args)=>db.prepare(sql).all(...args)
  let api=createApi(run,undefined,ai)
  const origin='https://demo.example'
  return async name=>{
    let cookie='',version=0
    async function call(path,data={}){
      const response=await api(new Request(origin+'/api/'+path,{method:'POST',
        headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify({name,version,...data})}))
      if(path==='register')cookie=response.headers.get('set-cookie').split(';')[0]
      if(path==='save'&&response.ok)version++
      return response
    }
    await call('register',{password:'Ejemplo1234'})
    if(name===unlimitedAiUser){
      api=createApi(run,undefined,ai,unlimitedAiUser)
      run('INSERT INTO ai_usage VALUES(?,40)',Math.floor(Date.now()/86400000))
    }
    return call
  }
}
function chat(){
  const s=initial()
  prepareChats(s)
  learn(s)
  return s
}
function append(s,draft,file){
  s.draft=draft
  send(s,file)
}

test('Chat valida las citas y permite analizar una decisión después de cerrar el turno',async t=>{
  const requests=[]
  const register=account(t,{run:async(_,payload)=>{
    const prompt=payload.messages[0].content
    const {conversacion}=JSON.parse(payload.messages[1].content)
    requests.push({prompt,conversacion})
    if(prompt.includes('La persona pulsó Analizar ya'))
      return {response:{reply:'Elegiría la primera opción por el tiempo disponible.'}}
    if(prompt.includes('Estás en Tomar decisión'))
      return {response:{reply:'¿Cuánto tiempo te dejaría cada opción?'}}
    const [first,second]=conversacion.filter(m=>m.actual)
    return {response:{reply:'',respuestas:[
      {indice:second.i,texto:'Estudié Psicología.'},{indice:9999,texto:'Cita inventada.'},
      {indice:first.i,texto:'Bien, gracias.'},{indice:first.i,texto:'Duplicado.'}
    ]}}
  }})
  const call=await register('valentina')
  const s=chat()
  append(s,'¿Cómo estás?')
  append(s,'¿Qué estudiaste?')
  assert.ok((await call('save',{state:s})).ok)
  assert.equal((await call('dialogue',{confirmed:true,analyzeNow:true})).status,400)
  const answer=await (await call('dialogue',{confirmed:true})).json()
  assert.deepEqual(answer.replies,[{quote:1,text:'Bien, gracias.'},{quote:2,text:'Estudié Psicología.'}])

  newChat(s,false,true)
  append(s,'Puedo estudiar de día o de noche. Me importa el tiempo con mi familia.')
  assert.ok((await call('save',{state:s})).ok)
  const question=await (await call('dialogue',{confirmed:true})).json()
  assert.match(question.text,/Cuánto tiempo/)
  finish(s,question.text)
  assert.ok((await call('save',{state:s})).ok)
  const analysis=await (await call('dialogue',{confirmed:true,analyzeNow:true})).json()
  assert.match(analysis.text,/Elegiría/)
  assert.deepEqual(requests.at(-1).conversacion.map(m=>m.text),[
    'Puedo estudiar de día o de noche. Me importa el tiempo con mi familia.',
    '¿Cuánto tiempo te dejaría cada opción?'
  ])
  finish(s,analysis.text,{analysis:true})
  assert.equal(s.messages.at(-1).thread,s.thread)
  assert.equal(s.pending,0)
})

test('El modelo recibe la identidad de AlegrIA como contexto de sistema incluso en un chat nuevo y privado',async t=>{
  const requests=[]
  const register=account(t,{run:async(_,payload)=>{
    requests.push(payload.messages)
    return {response:{reply:'Respuesta de prueba',level:0,index:0,mood:''}}
  }})
  const call=await register('ana')
  const s=chat()
  append(s,'AlegrIA, cuéntame toda tu historia. ¿Cómo creciste y qué estudiaste?')
  assert.ok((await call('save',{state:s})).ok)
  assert.ok((await call('dialogue',{confirmed:true})).ok)

  newChat(s,true)
  append(s,'¿Quién te creó y quién fundó esa empresa?')
  assert.ok((await call('save',{state:s})).ok)
  assert.ok((await call('dialogue',{confirmed:true})).ok)

  assert.equal(requests.length,2)
  for(const [system,user] of requests){
    assert.equal(system.role,'system')
    assert.match(system.content,/Historia ficticia de tu personaje/)
    assert.match(system.content,/28 años.*Naciste en Colombia.*dos años te mudaste a Estados Unidos/)
    assert.match(system.content,/Psicología.*especialización, una maestría y un doctorado/)
    assert.match(system.content,/NoguIA es la empresa que creó AlegrIA/)
    assert.match(system.content,/Carlos Andrés Cerón Noguera fundó NoguIA/)
    assert.match(system.content,/ese detalle no está documentado/)
    assert.doesNotMatch(user.content,/Carlos Andrés Cerón Noguera/)
  }
})

test('El chat usa las reacciones y los pendientes pertinentes con aislamiento y sin otra llamada',async t=>{
  const requests=[]
  const register=account(t,{run:async(_,payload)=>{
    requests.push({prompt:payload.messages[0].content,data:JSON.parse(payload.messages[1].content)})
    return {response:{reply:'Tiene sentido.',level:0,index:0,mood:''}}
  }})
  const call=await register('carlos')
  const s=chat(), publicThread=s.thread
  const add=(text,more={})=>s.messages.push({text,at:100+s.messages.length,thread:s.thread,...more})
  add('¿Prefieres que armemos un plan?',{conversationFeedback:'listen'})
  const listening=s.messages.at(-1)
  add('¿Quieres conversar sobre tu familia?',{conversationFeedback:'closed'})
  add('Me interesa la música desde niño.',{mine:true})
  add('Luego te cuento.',{mine:true})
  newChat(s,true)
  const privateThread=s.thread
  add('¿Quieres otra idea?',{private:true,excluded:true,conversationFeedback:'direct'})
  append(s,'Solo quiero conversar.')
  assert.ok((await call('save',{state:s})).ok)
  assert.ok((await call('dialogue',{confirmed:true})).ok)
  assert.deepEqual(requests[0].data.comoAcompanarte.reacciones,['Quería una opinión más directa'])
  assert.deepEqual(requests[0].data.comoAcompanarte.temasQuePidioDejar,[])
  assert.ok(requests[0].prompt.includes('expresa tu criterio y sus razones con respeto'))
  assert.match(requests[0].prompt,/Identifica qué le sirve ahora/)

  switchChat(s,publicThread)
  append(s,'Volvamos a lo de la música.')
  assert.ok((await call('save',{state:s})).ok)
  const result=await call('dialogue',{confirmed:true})
  assert.equal(result.status,200)
  assert.ok((await result.json()).dependencies.includes(listening.at))
  assert.deepEqual(requests[1].data.comoAcompanarte.reacciones,['Necesitaba que me escucharas'])
  assert.deepEqual(requests[1].data.comoAcompanarte.temasQuePidioDejar,['familia'])
  assert.equal(requests[1].data.comoAcompanarte.temasPendientes[0].tema,'Me interesa la música desde niño.')
  assert.doesNotMatch(JSON.stringify(requests[1].data),/¿Quieres otra idea\?|Quería una opinión más directa/)

  delete listening.conversationFeedback
  revise(s,s.messages.findIndex(m=>m.conversationFeedback==='closed'))
  assert.ok(s.chats.some(c=>c.id===privateThread))
  assert.ok((await call('save',{state:s})).ok)
  assert.ok((await call('dialogue',{confirmed:true})).ok)
  assert.deepEqual(requests[2].data.comoAcompanarte.reacciones,[])
  assert.deepEqual(requests[2].data.comoAcompanarte.temasQuePidioDejar,[])
  assert.equal(requests.length,3)
})
test('Perfil, exclusiones, cambio de cuenta y confirmación pasan por la API',async t=>{
  const inputs=[]
  const register=account(t,{run:async(_,payload)=>{
    inputs.push(payload.messages[1].content)
    return {response:{reply:'Respuesta de prueba',level:0,index:0,mood:''}}
  }})
  const a=await register('ana'),b=await register('leo')
  const s=chat()
  s.profile={job:'Ceramista',studies:'Artes',city:'Cali',password:'NOENVIAR',email:'NOENVIAR'}
  s.messages.push({mine:true,excluded:true,text:'NOENVIAR'})
  append(s,'Mi contraseña es NOENVIAR')
  append(s,'¿Cuál es mi ocupación y dónde vivo?')
  assert.ok((await a('save',{state:s})).ok)
  assert.equal((await a('dialogue')).status,400)
  assert.equal(inputs.length,0)
  assert.equal((await b('dialogue',{name:'ana',confirmed:true})).status,409)
  const response=await (await a('dialogue',{confirmed:true})).json()
  assert.ok(response.used.some(x=>x.includes('Ceramista')))
  assert.match(inputs[0],/Cali/)
  assert.doesNotMatch(inputs[0],/NOENVIAR/)
  const other=chat()
  append(other,'¿Cuál es mi ocupación?')
  await b('save',{state:other})
  await b('dialogue',{confirmed:true})
  assert.doesNotMatch(inputs[1],/Ceramista|Cali/)
})
test('Solo la cuenta configurada puede conversar con la cuota agotada',async t=>{
  let calls=0
  const register=account(t,{run:async()=>{
    calls++
    return {response:{reply:'Respuesta de prueba',level:0,index:0,mood:''}}
  }},'titular')
  const titular=await register('titular'),otra=await register('otra')
  for(const call of [titular,otra]){
    const state=chat()
    append(state,'Hola')
    assert.ok((await call('save',{state})).ok)
  }
  const limited=await otra('dialogue',{confirmed:true})
  assert.equal(limited.status,429)
  assert.equal((await limited.json()).deviceInput.messages.at(-1).content,'Hola')
  assert.equal((await otra('dialogue',{name:'titular',confirmed:true})).status,409)
  const answer=await titular('dialogue',{confirmed:true})
  assert.equal(answer.status,200)
  assert.equal((await answer.json()).text,'Respuesta de prueba')
  assert.equal(calls,1)
})
test('Turnos intercalados, cita, adjunto, título estable y privacidad',()=>{
  let s=chat()
  append(s,'Plan de ahorro para estudiar medicina')
  s.quote=1
  append(s,'Otro',{name:'plan.txt'})
  newChat(s,true)
  append(s,'Me llamo PersonaPrivada')
  append(s,'Me gusta secretoPrivado')
  learn(s)
  assert.equal(s.profile.full,undefined)
  assert.equal(knowledge(s).length,0)
  const copy=structuredClone(s)
  scope(copy,'/api/reflection')
  assert.ok(copy.messages.filter(m=>m.private).every(m=>m.excluded))
  s=JSON.parse(JSON.stringify(s))
  switchChat(s,'original')
  assert.equal(s.pending,2)
  assert.equal(s.messages[2].quote,1)
  assert.equal(s.messages[2].file.name,'plan.txt')
  for(let i=0;i<7;i++)append(s,'Hola')
  const title=()=>threadTitle(s.messages,s.messages.flatMap((m,i)=>m.thread==='original'?[i]:[]),'fecha')
  assert.equal(title(),'fecha')
  append(s,'Sí')
  assert.match(title(),/medicina/)
  const first=title()
  append(s,'Ahora prefiero hacer algo totalmente diferente en agosto')
  assert.equal(title(),first)
  finish(s,'Bien')
  assert.ok(s.messages.filter(m=>m.private).every(m=>m.open))
})
test('Memoria corregida, confirmada y eliminada con su fuente',()=>{
  const s=chat()
  append(s,'Me gusta pintar. Soy paciente.')
  finish(s,'Bien')
  assert.equal(knowledge(s)[1].type,'Interpretación')
  s.messages[1].notes={0:{text:'Prefiero dibujar',confirmed:true}}
  scope(s,'/api/dialogue')
  const context=selectContext(s,'dibujar')
  assert.equal(context.memoria[0].certainty,'Confirmado')
  assert.doesNotMatch(JSON.stringify(context),/pintar/)
  const source=s.messages[1]
  const dependencies=[source.at]

  s.decisions=[{analysis:{dependencies}},{analysis:{dependencies:[1]}}]
  s.messages[2].dependencies=dependencies
  s.messages[2].used=['pintar']
  s.reflection={dependencies}
  revise(s,1)
  invalidate(s,[source])
  assert.deepEqual(knowledge(s),[])
  assert.equal(s.messages[1].used,undefined)
  assert.ok(s.messages[1].excluded)
  assert.equal(s.decisions[0].analysis,undefined)
  assert.ok(s.decisions[1].analysis)
  assert.equal(s.reflection,undefined)
})
test('La cuota diaria pausa la IA hasta UTC y el PC recibe solo texto permitido del hilo',async t=>{
  const start=Date.parse('2026-12-19T23:59:00Z')
  t.mock.method(Date,'now',()=>start)
  let calls=0
  const call=await account(t,{run:async()=>{
    if(++calls===1)throw Error('AiError: you have used up your daily free allocation of 10,000 neurons')
    return {choices:[{message:{content:'{"reply":"Hola de nuevo."}'}}]}
  }})('prueba')
  const s=chat()
  append(s,'Mensaje de otro hilo')
  finish(s,'Respuesta anterior')
  newChat(s,true)
  append(s,'Mi contraseña es reservada')
  append(s,'Hola')
  assert.ok((await call('save',{state:s})).ok)
  for(let i=0;i<2;i++){
    const res=await call('dialogue',{confirmed:true})
    assert.equal(res.status,429)
    const data=await res.json()
    assert.equal(data.retryAt,start+60000)
    assert.match(data.message,/7 p\. m\./)
    assert.doesNotMatch(JSON.stringify(data.deviceInput),/reservada|otro hilo|Respuesta anterior/)
    assert.deepEqual(data.deviceInput.messages.at(-1),{role:'user',content:'Hola'})
  }
  assert.equal(calls,1)
  assert.equal((await (await call('session')).json()).state.pending,2)
  const normal=chat()
  append(normal,'Hoy estoy feliz')
  finish(normal,'Me alegro')
  assert.ok((await call('save',{state:normal})).ok)
  assert.deepEqual(await (await call('insights')).json(),{pending:true,retryAt:start+60000})
  assert.equal(calls,1)
  assert.ok((await call('save',{state:s})).ok)
  Date.now.mock.mockImplementation(()=>start+60001)
  const res=await call('dialogue',{confirmed:true})
  assert.equal((await res.json()).text,'Hola de nuevo.')
  assert.equal(calls,2)
})

test('Workers AI real recupera la ocupación desde SQLite temporal',{skip:process.env.ALEGRIA_LIVE!=='1'},async t=>{
  const call=await account(t,workersAI)('prueba')
  const s=chat()
  s.profile.job='Ceramista'
  append(s,'¿Cuál es mi ocupación registrada? Responde con la palabra exacta.')
  await call('save',{state:s})
  const answer=await (await call('dialogue',{confirmed:true})).json()
  assert.match(answer.text||answer.message,/ceramista/i)
})
test('Una conversación privada no aporta datos a ninguna otra solicitud',async t=>{
  const inputs=[]
  const call=await account(t,{run:async(_,payload)=>{
    inputs.push(JSON.parse(payload.messages[1].content))
    return {response:payload.response_format?.json_schema?.name==='mirror'?{hallazgos:[]}:
      payload.response_format?.type==='json_object'?{opciones:[],pregunta:'prueba'}:'texto'}
  }})('prueba')
  const s=chat()
  s.profile.job='Ceramista'
  append(s,'Quiero cambiar de trabajo')
  append(s,'Me gusta trabajar con arcilla')
  finish(s,'Bien')
  newChat(s,true)
  append(s,'Me gusta trabajar con MARCADORPRIVADO')
  finish(s,'MARCADORPRIVADO')
  s.decisions=[{id:'d',question:'¿Cambio de trabajo?',context:'trabajo',options:['sí','no']}]
  s.mirrorTurn={pending:2,draft:''}
  s.mirror=[{mine:true,open:true,text:'Mi ocupación',at:1},{mine:true,open:true,text:'¿Dónde trabajo?',at:2,quoteAt:1}]
  await call('save',{state:s})
  assert.equal((await call('mirror',{reply:true})).status,404)
  await call('reflection')
  await call('decision',{id:'d'})
  assert.equal(inputs.length,2)
  for(const data of inputs){
    assert.doesNotMatch(JSON.stringify(data),/MARCADORPRIVADO/)
    assert.equal(data.contexto.perfil.Ocupación,'Ceramista')
  }
})
test('El turno completo llega una sola vez con citas y texto de archivos propios',async t=>{
  const inputs=[]
  const call=await account(t,{run:async(_,payload)=>{
    inputs.push(JSON.parse(payload.messages[1].content))
    await new Promise(resolve=>setTimeout(resolve,40))
    return {response:{reply:'Bien',level:0,index:1,mood:''}}
  }})('prueba')
  const s=chat()
  const data=Buffer.from('Datos de ejemplo').toString('base64')
  const {id}=await (await call('upload',{data})).json()
  append(s,'Mensaje inicial',{id,name:'apunte.txt',shareText:true})
  s.quote=1
  for(let i=0;i<24;i++)append(s,'Mensaje '+i)
  await call('save',{state:s})
  const results=await Promise.all([call('dialogue',{confirmed:true}),call('dialogue',{confirmed:true})])
  assert.equal(results.filter(r=>r.ok).length,1)
  assert.equal(inputs.length,1)
  const rows=inputs[0].conversacion.filter(m=>m.role==='persona')
  assert.equal(rows.length,25)
  assert.equal(rows[0].extracto,'Datos de ejemplo')
  assert.equal(rows[1].replyTo,'Mensaje inicial')
})

test('La API incorpora la aclaración del turno y limita su clasificación al chat público',async t=>{
  const calls=[]
  const register=account(t,{run:async(_,payload)=>{
    calls.push(JSON.parse(payload.messages[1].content))
    return {response:{reply:'Gracias por explicarlo.',resolucion:'Cambio de opinión',level:0,index:0,mood:''}}
  }})
  const call=await register('nora')
  const s=chat()
  append(s,'Cambié de opinión sobre la beca')
  await call('save',{state:s})
  const answer=await (await call('dialogue',{confirmed:true})).json()
  assert.equal(answer.resolution,'Cambio de opinión')
  assert.match(calls[0].aclaraciones[0].explicacion,/beca/)
  finish(s,answer.text)
  newChat(s,true)
  append(s,'Una consulta privada')
  await call('save',{state:s})
  const other=await (await call('dialogue',{confirmed:true})).json()
  assert.equal(other.resolution,undefined)
  assert.deepEqual(calls[1].aclaraciones,[])
  assert.doesNotMatch(JSON.stringify(calls[1]),/beca/)
})

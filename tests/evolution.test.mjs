import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createApi} from '../accounts.mjs'
import {scope,contextualAI} from '../context.mjs'
import {dayKey,finish,initial,newChat,prepareChats} from '../web/chat.mjs'
import {compassActivity,currentCompass,saveCompass} from '../web/compass.mjs'
import {archiveMirror} from '../web/mirror.mjs'
import {learn} from '../web/personal.mjs'
import {preparePeople,relationshipIndex,setPerson} from '../web/relationships.mjs'
import {automaticReports,compareEvidence,evolutionAnswer,evolutionEvidence,evolutionIntent,evolutionPatterns,periods,
  personalityReading,personalReport,positiveMemories,relevantMemory,reportPeriod} from '../web/evolution-data.mjs'

const at=(day,hour=10)=>+new Date(day+'T'+String(hour).padStart(2,'0')+':00:00')
const msg=(text,day='2026-12-16',extra={})=>({mine:true,thread:'a',at:at(day),day,text,...extra})
const base=messages=>({messages,mirror:[],chats:[{id:'a'},{id:'privado',private:true}],thread:'a'})
const today='2026-12-17'

test('La personalidad usa descripciones vigentes y evidencia repetida sin revelar chats privados',()=>{
  const s=base([
    msg('Soy tímida.','2026-12-13'),
    msg('Soy Laura.','2026-12-14'),
    msg('Mantuve mi rutina de escritura.','2026-12-14'),
    msg('Ya no soy tímida.','2026-12-15'),
    msg('Soy muy creativa.','2026-12-16'),
    msg('Retomé mi práctica de dibujo.','2026-12-16'),
    msg('Me considero perfeccionista.','2026-12-17',{thread:'privado'})
  ])
  const reading=personalityReading(evolutionEvidence(s,{today}))
  assert.equal(reading[0].text,'Has dicho que eres creativa.')
  assert.match(reading[1].text,/constancia/)
  assert.equal(new Set(reading[1].evidence.map(row=>row.day)).size,2)
  assert.deepEqual(personalityReading(evolutionEvidence(base([]),{today})),[])
})

test('Los periodos usan calendario civil, incluidos años bisiestos, intervalos completos y rangos personalizados',()=>{
  assert.deepEqual(periods('yesterday','2024-03-01'),[{from:'2024-02-29',to:'2024-02-29'},{from:'2024-03-01',to:'2024-03-01'}])
  assert.deepEqual(periods('week','2026-01-01'),[{kind:'week',from:'2025-12-22',to:'2025-12-28'},{from:'2025-12-29',to:'2026-01-01'}])
  assert.equal(periods('month',today)[0].from,'2026-11-01')
  assert.equal(periods('quarter',today)[0].from,'2026-09-01')
  assert.equal(periods('half',today)[0].from,'2026-06-01')
  assert.equal(periods('year',today)[0].from,'2025-12-01')
  const custom={from:'2026-12-01',to:'2026-12-04',currentFrom:'2026-12-05',currentTo:today}
  assert.equal(periods('custom',today,[],custom).length,2)
  assert.equal(periods('custom',today,[],{...custom,to:custom.currentFrom}),undefined)
  assert.equal(periods('custom',today,[],{...custom,from:'2026-02-29'}),undefined)
  assert.deepEqual(reportPeriod('year','2024-12-31'),{kind:'year',from:'2024-01-01',to:'2024-12-31'})
})

test('El proyector cruza fuentes fechadas y conserva el tipo de evidencia y la versión histórica',()=>{
  const s=base([
    msg('Me costaba defender mi tiempo.', '2026-11-16'),
    msg('Me siento tranquila.',today,{diary:true}),
    msg('Practiqué piano.',today,{at:at(today,13)}),
    msg('Intenté entrenar por la mañana y me funcionó.',today,{at:at(today,14)})
  ])
  s.mirror=[msg('Puse un límite con las horas extra.',today,{at:at(today,12)})]
  s.goals=[{title:'Llevar una rutina musical',created:at('2026-11-01'),steps:[
    {kind:2,title:'Practicar piano',created:at('2026-11-01'),days:{'2026-12-15':true}},
    {kind:0,title:'Comprar un teclado',created:at('2026-11-01'),done:'2026-12-03'}]}]
  s.decisions=[{id:'d',question:'Cambiar de trabajo',choice:'Estudiar',choiceAt:at('2026-11-20'),
    outcome:'Me alegra haberlo hecho.',outcomeAt:at(today)}]
  saveCompass(s,'priorities','Dedicar más tiempo al trabajo',{now:at('2026-11-12')})
  saveCompass(s,'priorities','Proteger mis tardes para estudiar',{now:at(today)})
  const rows=evolutionEvidence(s,{today})
  assert.ok(rows.some(row=>row.source==='Chat'&&row.m?.diary&&row.tags.includes('Ánimo')))
  assert.ok(rows.some(row=>row.source==='El Espejo'&&row.areas.includes('limits')))
  assert.ok(rows.some(row=>row.source==='Decisiones'&&row.tags.includes('Resultados')))
  assert.ok(rows.some(row=>row.source==='Objetivos'&&row.tags.includes('Avances')))
  assert.ok(rows.some(row=>row.source==='Chat'&&row.tags.includes('Hábito registrado')))
  assert.ok(rows.some(row=>row.source==='Chat'&&row.tags.includes('Estrategias que funcionaron')))
  assert.ok(rows.some(row=>row.tags.includes('Estrategias útiles'))||rows.some(row=>row.tags.includes('Aprendizajes')))
  const change=compareEvidence(rows,periods('month',today),'values').changes[0]
  assert.equal(change.before.text,'Dedicar más tiempo al trabajo')
  assert.equal(change.after.text,'Proteger mis tardes para estudiar')
  assert.match(change.note,/declaración distinta/)
})

test('Privacidad, correcciones, temas cerrados, permisos relacionales y ediciones se reflejan al volver a consultar',()=>{
  const s=base([
    msg('Mi hermana se llama Paula.'),
    msg('Celebré con Paula.',today,{at:at(today,11)}),
    msg('Logré nadar la primera vuelta.', '2026-12-12'),
    msg('Logré MARCADORPRIVADO.',today,{thread:'privado'}),
    msg('Logré MARCADORABIERTO.',today,{open:true}),
    msg('Logré MARCADORADJUNTO.',today,{file:{id:'f'}}),
    msg('Logré MARCADORSILENCIO.',today,{follow:{0:{status:'Silenciado'}}}),
    msg('Logré que el proyecto ORQUIDEA llegara a tiempo.', '2026-12-11'),
    msg('No quiero hablar de ORQUIDEA.',today),
    {mine:true,text:'Logré un ascenso sin fecha.'}
  ])
  preparePeople(s)
  const p=relationshipIndex(s).match('Paula')[0]
  setPerson(s,{id:p.id,fields:{},exclude:{evolution:true}})
  s.mirror=[
    {at:at('2026-12-13'),text:'Avance citado',ids:[2]},
    msg('Logré MARCADORARCHIVADO.','2026-12-13',{at:at('2026-12-13',12)})
  ]
  archiveMirror(s)
  s.messages.push(msg('Logré terminar el curso.',today,{notes:{0:{text:'Aún me falta terminar el curso.'}}}))
  let rows=evolutionEvidence(s,{today})
  assert.doesNotMatch(rows.map(row=>row.text).join(' '),/MARCADOR|Paula|ORQUIDEA|primera vuelta|Logré terminar el curso|sin fecha/i)
  assert.ok(rows.some(row=>row.text.includes('me falta terminar')))
  s.messages.pop()
  rows=evolutionEvidence(s,{today})
  assert.ok(!rows.some(row=>row.text.includes('terminar el curso')))
})

test('Los patrones requieren episodios en fechas distintas y nunca reabren una dificultad aclarada',()=>{
  const two=base([
    msg('Volví a posponer el ensayo de piano.', '2026-12-01'),
    msg('No pude hacer el ensayo de piano.', '2026-12-08'),
    msg('Cumplí con mi práctica de guitarra.', '2026-12-09'),
    msg('Mantuve mi práctica de guitarra.', '2026-12-16')
  ])
  const found=evolutionPatterns(evolutionEvidence(two,{today}))
  assert.deepEqual(found.map(row=>row.negative).sort(),[false,true])
  assert.ok(found.every(row=>row.label==='Hipótesis por confirmar'))
  two.messages.push(msg('Ya superé el problema con el ensayo de piano.',today))
  const closed=evolutionPatterns(evolutionEvidence(two,{today}))
  assert.ok(closed.every(row=>!row.negative))
  two.messages=two.messages.slice(0,2)
  two.messages[1].day=two.messages[0].day
  assert.equal(evolutionPatterns(evolutionEvidence(two,{today})).length,0)
})

test('Una lectura de Espejo con fuentes de brújula y decisión pierde vigencia al archivar el tema',()=>{
  const s=base([])
  saveCompass(s,'limits','Respetar mis tardes de descanso',{now:at('2026-12-11')})
  s.decisions=[{id:'d',question:'Aceptar horario adicional',choice:'Proteger las tardes',choiceAt:at('2026-12-12')}]
  s.mirror=[{text:'La elección fue coherente con el límite registrado.',at:at('2026-12-13'),
    ids:[],evidence:[currentCompass(s)[0].key,compassActivity(s,today)[0].key]}]
  assert.ok(evolutionEvidence(s,{today}).some(row=>row.nature==='Hipótesis de AlegrIA'))
  const archived=archiveMirror(s)
  assert.ok(s.chats.some(chat=>chat.id===archived&&chat.mirror))
  assert.ok(s.messages.some(m=>m.thread===archived&&m.evidence.length===2))
  assert.deepEqual(evolutionEvidence(s,{today}),[])
})

test('El perfil vuelve a aprender desde la versión corregida y retira campos sin otra fuente autorizada',()=>{
  const s=base([
    msg('Mi ocupación es abogada.',today,{notes:{0:{text:'Mi ocupación es diseñadora.'}}}),
    msg('Mi ocupación es PRIVADA.',today,{thread:'privado'})
  ])
  learn(s)
  assert.equal(s.profile.job,'diseñadora')
  s.messages[0].follow={0:{status:'Silenciado'}}
  learn(s,true)
  assert.equal(s.profile.job,undefined)
})

test('Los informes necesitan cobertura, conservan fechas y se vuelven a derivar tras borrar un registro',()=>{
  const s=base([
    msg('Logré terminar el curso.', '2026-11-07'),
    msg('Me siento tranquila.', '2026-11-08'),
    msg('Aprendí a pedir ayuda.', '2026-11-10'),
    msg('Me siento triste.', '2026-11-13'),
    msg('Decidí tomar dos días de descanso.', '2026-12-17')
  ])
  const rows=evolutionEvidence(s,{today})
  const catalogue=automaticReports(rows,today)
  assert.ok(catalogue.some(period=>period.kind==='week'&&period.from==='2026-11-09'))
  assert.ok(catalogue.some(period=>period.kind==='month'&&period.from==='2026-11-01'))
  assert.ok(!catalogue.some(period=>period.kind==='year'))
  const month=reportPeriod('month','2026-11-01')
  const before=personalReport(rows,month,today)
  assert.equal(before.count,4)
  assert.equal(before.days,4)
  assert.deepEqual([...before.moodSummary],[['tranquila',1],['triste',1]])
  assert.equal(personalReport(rows,reportPeriod('day',today),today).sufficient,false)
  s.messages.splice(1,2)
  assert.equal(personalReport(evolutionEvidence(s,{today}),month,today).sufficient,false)
})

const questions=[
  ['¿En qué he cambiado desde que empezamos a hablar?','compare'],
  ['¿Qué problemas he conseguido superar?','overcome'],
  ['¿Qué errores sigo repitiendo?','patterns'],
  ['¿En qué estoy mejorando?','improve'],
  ['¿En qué aspectos me estoy estancando?','stalled'],
  ['¿Qué cosas antes me hacían feliz y he dejado de hacer?','stopped']
]
test('Las seis preguntas naturales se resuelven de forma trazable y expresan falta de datos',()=>{
  for(const [question,intent] of questions){
    assert.equal(evolutionIntent(question),intent)
    assert.match(evolutionAnswer([],question,intent,today).text,/insuficiente/)
  }
  const rows=evolutionEvidence(base([
    msg('Antes disfrutaba tocar guitarra.', '2026-12-03'),
    msg('Dejé de tocar guitarra.','2026-12-10'),
    msg('Superé el miedo a cantar frente a otros.',today)
  ]),{today})
  const stopped=evolutionAnswer(rows,questions[5][0],'stopped',today)
  assert.equal(stopped.evidence.length,2)
  assert.match(stopped.text,/Chat.*guitarra/)
  assert.match(stopped.text,/confirmes/)
  assert.match(evolutionAnswer(rows,questions[1][0],'overcome',today).text,/miedo a cantar/)
})

test('Un recuerdo positivo pertinente viaja en la misma respuesta de acompañamiento y omite el privado',async()=>{
  const s=base([
    msg('Disfruté tocar piano en el recital.'),
    msg('Disfruté tocar piano en PRIVADOTEST.',today,{thread:'privado'}),
    msg('Estoy triste por el recital de piano.',today,{open:true})
  ])
  const index=relationshipIndex(s)
  scope(s,'/api/dialogue',false,index)
  const rows=evolutionEvidence(s,{today,index})
  assert.equal(positiveMemories(rows).length,1)
  assert.equal(relevantMemory(rows,'Estoy triste por mi trabajo.'),undefined)
  let calls=0
  const ai=contextualAI({run:async(_,payload)=>{
    calls++
    assert.match(payload.messages[0].content,/primero el desánimo/)
    assert.doesNotMatch(payload.messages[1].content,/PRIVADOTEST/)
    assert.match(JSON.parse(payload.messages[1].content).contexto.recuerdoPositivo.relato,/recital/)
  }},s,'Estoy triste por el recital de piano.',[],[],undefined,{index,dialogue:true,turn:[s.messages[2]],query:s.messages[2].text})
  await ai.run('prueba',{messages:[{content:''},{content:'{}'}]})
  assert.equal(calls,1)
})

test('La API responde sin proveedor y con cuota agotada, respeta confirmación y aísla cuentas',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  let calls=0
  const handle=createApi((sql,...args)=>db.prepare(sql).all(...args),()=>new Uint8Array(32),{run:async()=>{
    calls++
    return {response:{reply:'Tu turno.'}}
  }})
  const origin='https://prueba.example'
  const d=dayKey(Date.now())
  db.prepare('INSERT INTO ai_usage VALUES(?,40)').run(Math.floor(Date.now()/86400000))
  const call=(path,body,cookie='')=>handle(new Request(origin+'/api/'+path,{method:'POST',
    headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(body)}))
  async function account(name,withEvidence){
    const registration=await call('register',{name,password:'Password1'})
    const cookie=registration.headers.get('set-cookie').split(';')[0]
    const s=initial()
    prepareChats(s)
    newChat(s)
    const question=msg(questions[1][0],d,{thread:s.thread,open:true,at:Date.now()})
    if(withEvidence)s.messages.push(msg('Superé una dificultad llamada OBSERVACION.',d,{thread:s.thread}))
    s.messages.push(question)
    s.pending=1
    assert.equal((await call('save',{name,version:0,state:s},cookie)).status,200)
    const send=body=>call('dialogue',{name,version:1,today:d,...body},cookie)
    assert.equal((await send({})).status,400)
    const response=await send({confirmed:true})
    assert.equal(response.status,200)
    const body=await response.json()
    assert.equal(body.evolution.intent,'overcome')
    if(withEvidence)assert.match(body.text,/OBSERVACION/)
    else assert.doesNotMatch(body.text,/OBSERVACION/)
    finish(s,'')
    assert.equal(s.pending,0)
    assert.equal(question.open,undefined)
  }
  await account('primera',true)
  await account('segunda',false)
  assert.equal(calls,0)
  assert.equal(db.prepare('SELECT hits FROM ai_usage').get().hits,40)
})

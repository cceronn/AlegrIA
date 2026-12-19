import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createApi} from '../accounts.mjs'
import {selectContext} from '../context.mjs'
import {dayKey,initial,prepareChats,newChat,send,finish} from '../web/chat.mjs'
import {dimensions} from '../web/decisions.mjs'
import {canCompareCompass,compassFields,compassMirrorLines,compassProposals,currentCompass,dismissCompass,
  nextCompassReview,reconcileCompass,recordCompassReview,saveCompass} from '../web/compass.mjs'
import {analyzeMirror,archiveMirror,mirrorLines} from '../web/mirror.mjs'

const base=new Date(2025,3,1,12).getTime(),day=86400000
const message=(text,at=base,extra={})=>({mine:true,text,at,day:dayKey(at),thread:'public',...extra})
const state=messages=>({messages,chats:[{id:'public'},{id:'priv',private:true},{id:'guided',compassField:'legacy'}],mirror:[]})

test('Construye propuestas trazables desde conversación, diario, revisión guiada y decisiones',()=>{
  const s=state([
    message('Valoro la honestidad. Mi principio es cumplir mi palabra.'),
    message('Rechacé el ascenso porque para mí era más importante cuidar a mi familia.',base+1,{diary:true}),
    message('Que aprendan a cuidarse y a pedir ayuda.',base+2,{thread:'guided'}),
    message('Mi prioridad es la información privada.',base+3,{thread:'priv'}),
    message('Valoro los mensajes pendientes.',base+4,{open:true}),
    message('«Valoro la fama».',base+5),
    message('Valoro el texto adjunto.',base+6,{file:{name:'extracto.txt'}}),
    message('Valoro el recuerdo olvidado.',base+7,{relForgotten:true})
  ])
  s.decisions=[{id:'decision',question:'Cambiar de horario',outcome:'Aprendí que mi límite no negociable es dormir ocho horas.',outcomeAt:base+8}]
  assert.equal(Object.keys(compassFields).length,17)
  const proposals=compassProposals(s)
  assert.deepEqual(proposals.map(row=>[row.field,row.origin]),[
    ['limits','Decisiones'],['legacy','Chat'],['priorities','Diario'],['values','Chat'],['principles','Chat']
  ])
  assert.equal(proposals[2].text,'cuidar a mi familia')
  assert.deepEqual(currentCompass(s),[])
  assert.deepEqual(selectContext(s,'¿Cuáles son mis valores?').brujula,[])
  const item=proposals.find(row=>row.field==='values')
  assert.ok(saveCompass(s,item.field,item.text,{from:item.key,now:base+10}))
  assert.equal(currentCompass(JSON.parse(JSON.stringify(s)))[0].text,'la honestidad')
  dismissCompass(s,proposals[2].key)
  assert.ok(compassProposals(s).every(row=>row.field!=='values'&&row.field!=='priorities'))
  assert.ok(!saveCompass(s,'priorities','Texto sin fuente',{from:item.key}))
})

test('Conserva la evolución, retira datos derivados al editar fuentes y mantiene las revisiones voluntarias',()=>{
  const original=message('Mi prioridad es pasar los domingos con mi familia.')
  const s=state([original])
  const [proposal]=compassProposals(s)
  saveCompass(s,'priorities',proposal.text,{from:proposal.key,now:base+1})
  const [before]=currentCompass(s)
  saveCompass(s,'priorities','Terminar el último semestre',{reason:'Ahora tengo clases el domingo',now:base+day})
  assert.deepEqual(s.compass.fields.priorities.map(row=>row.text),[proposal.text,'Terminar el último semestre'])
  assert.equal(s.compass.fields.priorities[1].reason,'Ahora tengo clases el domingo')
  const [after]=currentCompass(s)
  const analysis={text:'Una lectura',dependencies:[before.key]}
  s.messages.push({...analysis})
  s.decisions=[{analysis:{dependencies:[after.key]}}]
  original.text='El domingo tuve una clase.'
  assert.equal(reconcileCompass(s),true)
  assert.equal(s.compass.fields.priorities[0].text,'')
  assert.equal(s.messages[1].excluded,true)
  assert.ok(s.decisions[0].analysis)
  assert.equal(currentCompass(s)[0].text,'Terminar el último semestre')
  recordCompassReview(s,{cadence:90,notes:'Quiero recuperar las tardes libres.'},base)
  assert.equal(nextCompassReview(s),dayKey(new Date(2025,5,30,12)))
  recordCompassReview(s,{cadence:0,notes:''},base+day)
  assert.equal(nextCompassReview(s),'')
  assert.equal(s.compass.reviews.length,2)
})

test('El Espejo usa evidencia fechada, reconoce coherencia y respeta temas aclarados o archivados',async()=>{
  const s=state([message('Trabajé todos los domingos.'),message('Reservé el domingo para mi familia.',base+3*day),
    message('Quiero reservar más tiempo para mi familia.',base+4*day)])
  saveCompass(s,'priorities','Reservar los domingos para mi familia',{now:base+day})
  s.decisions=[{id:'trabajo',question:'Turnos los fines de semana',choice:'Dejar libre el domingo',choiceAt:base+2*day}]
  s.goals=[{title:'Cuidar mi tiempo familiar',created:base,steps:[
    {title:'Compartir los domingos',created:base,kind:2,days:{[dayKey(base+4*day)]:true,[dayKey(base+5*day)]:false}}
  ]}]
  const lines=compassMirrorLines(s,mirrorLines(s.messages,s))
  const anchor=lines.find(line=>line.tipo==='Brújula confirmada')
  const choice=lines.find(line=>line.tipo==='Elección')
  const habit=lines.find(line=>line.tipo==='Hábito registrado')
  assert.ok(canCompareCompass([anchor,choice]))
  assert.equal(canCompareCompass([anchor]),false)
  const observation=(tipo,fuentes)=>({tipo,fuentes,lectura:'Reservaste tiempo para tu familia.',pregunta:'¿Cómo te funcionó?'})
  const {items}=await analyzeMirror({run:async()=>({response:{hallazgos:[
    observation('Posible tensión',[anchor.id,0]),observation('Coherencia',[anchor.id,-900]),
    observation('Coherencia',[anchor.id,2]),
    observation('Coherencia',[anchor.id,choice.id,habit.id,1])
  ]}})},lines)
  assert.equal(items.length,1)
  assert.deepEqual(items[0].ids,[1])
  assert.ok(items[0].evidence.includes(anchor.key)&&items[0].evidence.includes(choice.key))
  s.mirror.push({text:'Lectura',at:base+6*day,ids:[1],evidence:items[0].evidence,dependencies:items[0].evidence},
    message('Te aclaro que ese domingo era un caso excepcional.',base+7*day,{thread:undefined}))
  const next=()=>compassMirrorLines(s,mirrorLines(s.messages,s))
  assert.ok(next().every(line=>line.key!==choice.key&&line.key!==habit.key&&line.id!==1))
  assert.ok(archiveMirror(s))
  assert.ok(next().every(line=>line.key!==choice.key&&line.id!==1))
  s.goals[0].steps[0].days[dayKey(base+4*day)]=false
  assert.ok(reconcileCompass(s))
  assert.ok(s.messages.find(m=>m.at===base+6*day).excluded)
})

test('La API usa la brújula vigente en sus consultas existentes y la aísla de chats privados y otras cuentas',async t=>{
  const db=new DatabaseSync(':memory:'),requests=[]
  t.after(()=>db.close())
  const api=createApi((sql,...args)=>db.prepare(sql).all(...args),undefined,{run:async(_,payload)=>{
    const data=JSON.parse(payload.messages[1].content)
    requests.push(data)
    if(data.mensajes){
      const anchor=data.mensajes.find(line=>line.tipo==='Brújula confirmada')
      const decision=data.mensajes.find(line=>line.tipo==='Elección')
      return {response:{hallazgos:[{tipo:'Coherencia',lectura:'Conservaste el domingo.',pregunta:'¿Qué te ayudó?',fuentes:[anchor.id,decision.id]}]}}
    }
    if(data.options)return {response:{opciones:data.options.map(()=>Object.fromEntries(
      Object.keys(dimensions).map(key=>[key,'Punto de comparación']))),pregunta:'¿Qué prefieres proteger?'}}
    return {response:{reply:'Pregunta de prueba',mood:'',level:0,index:0}}
  }})
  const origin='https://demo.example'
  async function register(name){
    let cookie='',version=0
    async function call(path,body={}){
      const response=await api(new Request(origin+'/api/'+path,{method:'POST',
        headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify({name,version,...body})}))
      if(path==='register')cookie=response.headers.get('set-cookie').split(';')[0]
      if(path==='save'&&response.ok)version++
      return response
    }
    assert.ok((await call('register',{password:'Prueba1234'})).ok)
    return call
  }
  const a=await register('titular'),b=await register('otra')
  const s=initial()
  prepareChats(s)
  saveCompass(s,'priorities','Tiempo para mi familia',{now:base})
  const [anchor]=currentCompass(s)
  const decisionId=crypto.randomUUID()
  s.decisions=[{id:decisionId,question:'Proyecto de fin de semana',options:['Aceptar','Esperar'],
    choice:'Guardar el domingo para mi familia',choiceAt:base+day}]
  assert.ok((await a('save',{state:s})).ok)
  const mirror=await a('mirror')
  assert.equal(mirror.status,200)
  const finding=await mirror.json()
  assert.ok(finding.items[0].evidence.includes(anchor.key))
  assert.ok(finding.items[0].evidence.every(key=>finding.dependencies.includes(key)))
  assert.ok(requests[0].mensajes.every(line=>!Object.hasOwn(line,'key')))
  s.draft='Estoy considerando un proyecto todos los fines de semana.'
  send(s)
  assert.ok((await a('save',{state:s})).ok)
  const dialogue=await a('dialogue',{confirmed:true})
  assert.equal(dialogue.status,200)
  assert.ok((await dialogue.json()).dependencies.includes(anchor.key))
  assert.equal(requests[1].contexto.brujula[0].declaracion,'Tiempo para mi familia')
  finish(s,'Pensémoslo.')
  assert.ok((await a('save',{state:s})).ok)
  const analysis=await a('decision',{id:decisionId})
  assert.equal(analysis.status,200)
  assert.ok((await analysis.json()).dependencies.includes(anchor.key))
  const reflection=await a('reflection',{force:true})
  assert.equal(reflection.status,200)
  assert.ok((await reflection.json()).dependencies.includes(anchor.key))
  assert.ok(requests.slice(2,4).every(data=>data.contexto.brujula[0].declaracion==='Tiempo para mi familia'))
  newChat(s,true)
  s.draft='¿Cuáles son mis prioridades?'
  send(s)
  assert.ok((await a('save',{state:s})).ok)
  assert.ok((await a('dialogue',{confirmed:true})).ok)
  const other=initial()
  prepareChats(other)
  other.draft='¿Cuáles son mis prioridades?'
  send(other)
  assert.ok((await b('save',{state:other})).ok)
  assert.ok((await b('dialogue',{confirmed:true})).ok)
  assert.ok(requests.slice(4).every(data=>data.contexto.brujula.length===0))
})

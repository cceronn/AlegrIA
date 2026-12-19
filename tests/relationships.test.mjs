import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createApi} from '../accounts.mjs'
import {scope} from '../context.mjs'
import {evolutionEvidence} from '../web/evolution-data.mjs'
import {initial,prepareChats,newChat,send,finish,dayKey} from '../web/chat.mjs'
import {invitation} from '../web/initiative.mjs'
import {preparePeople,relationshipIndex,setPerson,mergePeople,moveRelationshipSource,
  forgetPerson,invalidatePersonData,personSuggestions,resolvePersonSuggestion,linkMultiplePeople,initializePeople} from '../web/relationships.mjs'

const base=new Date(2026,11,16,9).getTime()
function message(text,offset=0,extra={}){
  const at=base+offset
  return {mine:true,text,at,day:dayKey(at),thread:'original',...extra}
}
const state=(...messages)=>({messages,thread:'original',chats:[{id:'original'}]})
const lookup=(s,name)=>[...relationshipIndex(s).people.values()].find(p=>p.fields.name===name)

test('reconstruye una ficha con apodo, papel, vínculo, relatos y sentimientos con fuente',()=>{
  const introduction=message('Mi mamá se llama Ana. Su apodo es Anita. Nos conocimos en Bogotá. Es muy importante para mí.')
  const conflict=message('Ayer discutí con ella. Me siento triste.',60000)
  const positive=message('Celebré con Anita y nos reímos.',86400000)
  const pending=message('Quiero aclarar lo ocurrido con mi madre.',86460000)
  const limit=message('No acepto que Anita lea mis mensajes.',86520000)
  const change=message('Mi mamá y yo nos reconciliamos.',86640000)
  const interpretation=message('Creo que Anita quiere alejarse.',86700000)
  const s=state(introduction,conflict,positive,pending,limit,change,interpretation)
  assert.ok(preparePeople(s))
  const p=lookup(s,'Ana')
  assert.equal(p.fields.name,'Ana')
  assert.equal(p.fields.nickname,'Anita')
  assert.equal(p.fields.relation,'mamá')
  assert.equal(p.fields.met,'Nos conocimos en Bogotá.')
  assert.equal(p.fields.importance,'Es muy importante para mí.')
  assert.equal(p.fields.feeling,'Me siento triste.')
  assert.equal(p.fields.information,undefined)
  assert.equal(p.fieldSources.nickname.m,introduction)
  assert.equal(p.timeline.find(row=>row.m===positive)?.kind,'positive')
  assert.equal(p.timeline.find(row=>row.m===pending)?.kind,'pending')
  assert.equal(p.timeline.find(row=>row.m===limit)?.kind,'boundary')
  assert.equal(p.timeline.find(row=>row.m===change)?.kind,'change')
  assert.ok(p.timeline.some(row=>row.m===conflict&&row.kind==='conflict'))
  assert.equal(p.timeline.find(row=>row.m===interpretation)?.type,'Interpretación mía')
  assert.equal(lookup(JSON.parse(JSON.stringify(s)),'Ana').id,p.id)
})

test('desambigua roles y pronombres con una aclaración explícita o una cita de la misma conversación',()=>{
  const m1=message('Mi hermana Paula me llamó.')
  const m2=message('Mi hermana se llama Lucía.',60000)
  const unclear=message('Quiero aclarar lo ocurrido con mi hermana.',120000)
  const s=state(m1,m2,unclear)
  preparePeople(s)
  assert.equal(relationshipIndex(s).unclear[0].m,unclear)
  assert.ok([...relationshipIndex(s).people.values()].every(p=>p.timeline.every(row=>row.m!==unclear)))
  s.messages.push(message('Me refiero a Paula.',180000))
  assert.ok(lookup(s,'Paula').timeline.some(row=>row.m===unclear))
  const quoted=message('Ayer hablé con ella.',10*86400000,{quote:1})
  s.messages.push(quoted)
  assert.ok(lookup(s,'Lucía').timeline.some(row=>row.m===quoted))
  const otherThread=message('Hoy discutí con ella.',10*86400000+60000,{thread:'otro'})
  s.messages.push(otherThread)
  assert.ok(relationshipIndex(s).unclear.some(row=>row.m===otherThread))
})

test('omite chats privados, conversaciones ajenas, citas y datos especialmente sensibles',()=>{
  const s=state(
    message('Mi mamá se llama Cecilia.',0,{thread:'privado'}),
    message('Mi hermano se llama Miguel.',60000,{mine:false}),
    message('Ella dijo «Mi hermana se llama Lucía».',120000),
    message('Mi hermana se llama Sabrina y su cédula es 1234567890.',180000),
    message('Mi mejor amigo se llama Julián.',240000,{open:true})
  )
  s.chats.push({id:'privado',private:true})
  preparePeople(s)
  assert.equal(relationshipIndex(s).people.size,0)
  assert.equal(relationshipIndex(s,{liveThread:'original'}).people.size,1)
  scope(s,'/api/reflection')
  assert.ok(s.messages[0].excluded)
})

test('unión y separación conservan las fuentes; eliminar la ficha retira los derivados',()=>{
  const first=message('Mi mejor amiga se llama Elisa.')
  const conflict=message('Discutí con Elisa.',60000)
  const s=state(first,conflict)
  preparePeople(s)
  const main=lookup(s,'Elisa')
  const duplicate=setPerson(s,{fields:{name:'Eli'},exclude:{evolution:true}})
  const nick=message('Ayer hablé con Eli.',120000)
  s.messages.push(nick)
  preparePeople(s)
  mergePeople(s,main,relationshipIndex(s).people.get(duplicate))
  assert.equal(relationshipIndex(s).people.size,1)
  assert.ok(lookup(s,'Elisa').exclude.evolution)
  assert.ok(lookup(s,'Elisa').timeline.some(row=>row.m===nick))
  const separated=setPerson(s,{fields:{name:'Eliana'}})
  moveRelationshipSource(s,nick,separated)
  assert.ok(lookup(s,'Eliana').timeline.some(row=>row.m===nick))
  assert.ok(lookup(s,'Elisa').timeline.every(row=>row.m!==nick))
  const original=lookup(s,'Elisa')
  const rel='person:'+original.id
  const response={text:'Comentario derivado',dependencies:[rel],used:['Personas importantes · Elisa']}
  s.messages.push(response)
  s.reflection={text:'Reflexión derivada',dependencies:[rel]}
  s.decisions=[{analysis:{dependencies:[rel]}},{analysis:{dependencies:[33]}}]
  forgetPerson(s,relationshipIndex(s).people.get(original.id),relationshipIndex(s))
  invalidatePersonData(s,[original.id],original.timeline)
  assert.equal(lookup(s,'Elisa'),undefined)
  assert.ok(first.relForgotten&&conflict.relForgotten)
  assert.equal(first.text,'Mi mejor amiga se llama Elisa.')
  assert.equal(response.excluded,true)
  assert.doesNotMatch(response.text,/Elisa|Comentario/)
  assert.equal(response.used,undefined)
  assert.equal(s.reflection,undefined)
  assert.equal(s.decisions[0].analysis,undefined)
  assert.ok(s.decisions[1].analysis)
  scope(s,'/api/dialogue')
  assert.ok(first.excluded&&conflict.excluded)
})

test('los permisos independientes cubren iniciativas, decisiones y evolución',()=>{
  const intro=message('Mi hermana se llama Lidia.')
  const ongoing=message('Quiero hablar con Lidia sobre el conflicto.',60000)
  const pronoun=message('Me siento triste con ella.',120000)
  const other=message('Me siento feliz hoy.',180000)
  const s=state(intro,ongoing,pronoun,other)
  s.initiative={enabled:true,morning:false,evening:false,routine:false,events:false}
  preparePeople(s)
  const p=lookup(s,'Lidia')
  const now=new Date(base+86400000)
  assert.equal(invitation(structuredClone(s),now)?.kind,'commitments')
  setPerson(s,{id:p.id,fields:{},exclude:{initiative:true,mirror:true,evolution:true,decision:true}})
  assert.equal(invitation(s,now),null)
  assert.deepEqual([...new Set(evolutionEvidence(s,{today:'2026-12-16'}).map(row=>row.m))],[other])
  s.goals=[{title:'Preparar una conversación con Lidia'},{title:'Practicar natación'}]
  s.decisions=[{question:'Hablar con Lidia'},{question:'Seguir estudiando'}]
  const copy=structuredClone(s)
  scope(copy,'/api/decision')
  assert.deepEqual(copy.decisions.map(d=>d.question),['Seguir estudiando'])
  assert.ok(copy.messages.slice(0,3).every(m=>m.excluded))
  scope(s,'/api/dialogue')
  assert.ok(s.messages.every(m=>!m.excluded))
})

test('la API pregunta ante una referencia ambigua y recupera el historial pertinente de la cuenta',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const inputs=[]
  const api=createApi((sql,...args)=>db.prepare(sql).all(...args),undefined,{run:async(_,payload)=>{
    inputs.push({data:JSON.parse(payload.messages[1].content),prompt:payload.messages[0].content})
    return {response:{reply:'Podrías preguntarle si pudieron aclarar lo ocurrido.',mood:'',level:0,index:0}}
  }})
  const origin='https://demo.example',name='prueba'
  let cookie='',version=0
  async function call(path,data={}){
    const response=await api(new Request(origin+'/api/'+path,{method:'POST',
      headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify({name,version,...data})}))
    if(path==='register')cookie=response.headers.get('set-cookie').split(';')[0]
    if(path==='save'&&response.ok)version++
    assert.equal(response.status,200,await response.clone().text())
    return response.json()
  }
  await call('register',{password:'Prueba1234'})
  const s=initial()
  prepareChats(s)
  const offset=Date.now()-base-2*86400000
  s.messages.push(
    message('Mi hermana se llama Lidia.',offset),message('Ayer discutí con Lidia.',offset+60000),
    message('Celebré con Lidia y nos reímos.',offset+86400000),message('Mi hermana se llama Irene.',offset+86460000)
  )
  s.draft='Quiero hablar con mi hermana.'
  send(s)
  preparePeople(s)
  await call('save',{state:s})
  const clarification=await call('dialogue',{confirmed:true})
  assert.match(clarification.text,/¿A cuál persona/)
  assert.equal(inputs.length,0)
  finish(s,clarification.text)
  s.draft='Me refiero a Lidia. ¿Cómo preparo esa conversación?'
  send(s)
  await call('save',{state:s})
  const result=await call('dialogue',{confirmed:true})
  assert.deepEqual(inputs[0].data.contexto.personas.map(p=>p.nombre),['Lidia'])
  assert.ok(inputs[0].data.contexto.personas[0].historial.some(row=>row.tipo==='conflict'))
  assert.ok(inputs[0].data.contexto.personas[0].historial.some(row=>row.tipo==='positive'))
  assert.match(inputs[0].prompt,/recurrencias con episodios distintos/)
  assert.ok(result.dependencies.includes('person:'+lookup(s,'Lidia').id))
  finish(s,result.text)
  newChat(s,true)
  s.draft='¿Qué recuerdas de Lidia?'
  send(s)
  await call('save',{state:s})
  await call('dialogue',{confirmed:true})
  assert.equal(inputs[1].data.contexto.personas,undefined)
  assert.doesNotMatch(JSON.stringify(inputs[1].data),/Irene|discutí|nos reímos/)
})

test('las sugerencias requieren menciones repetidas o importancia explícita y respetan descartes',()=>{
  const s=state(message('Hablé con Ana.'))
  preparePeople(s)
  assert.equal(personSuggestions(s).length,0)
  s.messages.push(message('Ana me llamó.',60000))
  preparePeople(s)
  let [suggestion]=personSuggestions(s)
  assert.equal(suggestion.person.label,'Ana')
  assert.equal(suggestion.count,2)
  resolvePersonSuggestion(s,suggestion.person.id,'later',2)
  assert.equal(personSuggestions(s).length,0)
  s.messages.push(message('Discutí con Ana.',120000))
  ;[suggestion]=personSuggestions(s)
  assert.equal(suggestion.count,3)
  resolvePersonSuggestion(s,suggestion.person.id,'never')
  assert.equal(personSuggestions(s).length,0)
  const important=state(message('Ana es muy importante para mí.'))
  preparePeople(important)
  assert.equal(personSuggestions(important)[0]?.person.label,'Ana')
})

test('una referencia puede vincular varias fichas sin atribuir el relato a una sola',()=>{
  const m=message('Hablé con Ana y Luis.')
  const s=state(m)
  const ana=setPerson(s,{fields:{name:'Ana'}})
  const luis=setPerson(s,{fields:{name:'Luis'}})
  assert.ok(linkMultiplePeople(s,m,[ana,luis,ana]))
  const index=relationshipIndex(s)
  assert.deepEqual(index.sourcePeople.get(m).map(p=>p.id),[ana,luis])
  assert.ok([...index.people.values()].every(p=>!p.timeline.some(row=>row.m===m)))
  assert.equal(linkMultiplePeople(s,m,['missing']),false)
})

test('la migración conserva fichas anteriores y exige confirmar las nuevas',()=>{
  const s=state(message('Mi hermana se llama Ana.'))
  preparePeople(s)
  const id=lookup(s,'Ana').id
  assert.ok(initializePeople(s))
  assert.equal(initializePeople(s),false)
  assert.ok(relationshipIndex(s).people.get(id).config)
  s.messages.push(message('Luis es importante para mí.',60000))
  preparePeople(s)
  assert.deepEqual(personSuggestions(s).map(x=>x.person.label),['Luis'])
})

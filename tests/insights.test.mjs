import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createApi} from '../accounts.mjs'
import {insightPlan,transcript} from '../web/insights.mjs'
import {initial,prepareChats,finish,send} from '../web/chat.mjs'
import {relationshipIndex,relevantPeople} from '../web/relationships.mjs'

const now=Date.parse('2026-12-17T15:00:00Z')
const message=(text,i=0)=>({text,mine:true,at:now+i,thread:'a'})
test('Padres, formas de llamar al roomie e historial de convivencia',()=>{
  const s={messages:['Mi mamá se llama Clara.', 'Mi papá se llama Luis.', 'Mi roomie se llama Juan.', 'Hablé con mi compañero de apartamento.', 'Me molestó mi compañero.'].map(message)}
  const index=relationshipIndex(s)
  assert.deepEqual(index.match('mis papás').map(p=>p.label),['Clara','Luis'])
  assert.equal(index.bindings.get(s.messages[3]).label,'Juan')
  assert.equal(relevantPeople(index,'mi compañero',[s.messages[4]]).people[0].label,'Juan')
  s.messages.push(message('Juan ya no vive conmigo.',5))
  const updated=relationshipIndex(s)
  assert.equal(updated.match('mi roomie').length,0)
  assert.equal(updated.match('Juan')[0].fields.relation,'antiguo roomie')
  assert.ok(updated.match('Juan')[0].timeline.length>=3)
})
test('La copia conserva autor, hora, orden y bloques completos',()=>{
  const s=initial()
  s.draft='Hola'
  send(s)
  finish(s,'Uno. Otra frase.\nDos\nTres\nCuatro\nCinco')
  assert.equal(s.messages.length,7)
  assert.match(transcript(s.messages.slice(1),'Tema','Carlos'),/Tema[\s\S]+\] Carlos:\nHola[\s\S]+AlegrIA:\nUno. Otra frase.[\s\S]+Cinco/)
})
test('Revisión de varias conversaciones, privacidad, cadencia y correcciones',()=>{
  const s={messages:[message('Perdí el bus.'),{...message('Fue un día largo.',1),thread:'b'},
    {...message('Dato privado',2),private:true},{...message('Oculto',3),excluded:true},message('Lloré al llegar.',4)]}
  const p=insightPlan(s,now+10)
  assert.equal(p.mood.list.length,3)
  s.insights={mood:p.mood.stamp,traits:p.traits.stamp}
  s.messages.push(message('Me llamaron del trabajo.',11))
  assert.equal(insightPlan(s,now+300009).mood.due,false)
  assert.equal(insightPlan(s,now+300010).mood.due,true)
  assert.equal(insightPlan(s,now+300010).traits.due,false)
  assert.equal(insightPlan(s,now+86400010).traits.due,true)
  s.messages[0].excluded=true
  assert.equal(insightPlan(s,now+100).traits.cached,null)
})
test('La tarea de servidor actualiza sin abrir la app y no sobrescribe la conversación',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const inputs=[]
  const handle=createApi((sql,...args)=>db.prepare(sql).all(...args),undefined,{run:async(_,payload)=>{
    inputs.push(JSON.parse(payload.messages[1].content))
    if(inputs.at(-1).conversacion)return {response:{reply:'Entiendo.',mood:'',level:0,index:0}}
    return {response:{emotions:['Triste','Preocupado'],description:'Parece que te afectó.',traits:[{label:'Reflexivo',reason:'Consideras alternativas.'}]}}
  }})
  let cookie=''
  const origin='https://test.example'
  async function call(path,body={}){
    const response=await handle(new Request(origin+'/api/'+path,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify({name:'prueba',version:0,...body})}))
    if(path==='register')cookie=response.headers.get('set-cookie').split(';')[0]
    assert.equal(response.status,200,await response.clone().text())
    return response.json()
  }
  await call('register',{password:'Prueba1234'})
  const state=initial()
  prepareChats(state)
  state.messages.push({...message('Me puse a llorar.'),at:Date.now(),thread:state.thread})
  await call('save',{state})
  await handle.scheduled(Date.now())
  const session=await call('session')
  assert.equal(session.version,1)
  assert.equal(session.state.insights.mood.labels.length,2)
  assert.ok(Object.values(session.state.moodDays).some(day=>day.label==='Triste · Preocupado'))
  assert.equal(session.state.insights.traits.items[0].label,'Reflexivo')
  await call('insights',{version:1})
  assert.equal(inputs.length,1)
  state.draft='Hablé con mis papás. Ellos me apoyaron.'
  send(state)
  await call('save',{version:1,state})
  await call('dialogue',{version:2,confirmed:true})
  assert.deepEqual(inputs.at(-1).contexto.rasgos,['Reflexivo'])
})

test('Ellos conserva el grupo de padres dentro del hilo sin crear una identidad nueva',()=>{
  const s={messages:['Mi mamá se llama Rosa.','Mi papá se llama Pedro.','Discutí con mis papás.','Ellos no me dejaron hablar.'].map(message)}
  const index=relationshipIndex(s)
  const group=relevantPeople(index,s.messages[3].text,[s.messages[3]])
  assert.deepEqual(group.people.map(p=>p.label),['Rosa','Pedro'])
  assert.equal(group.uncertain,false)
  assert.equal(index.bindings.has(s.messages[3]),false)
  assert.equal(relevantPeople(index,'Ese man me llamó.',[]).people.length,0)
})

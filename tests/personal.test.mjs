import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createApi} from '../accounts.mjs'
import {learn} from '../web/personal.mjs'
import {evolutionEvidence} from '../web/evolution-data.mjs'

test('Perfil automático, preferencias manuales y exclusiones del análisis',()=>{
  const s={messages:[
    {mine:true,text:'Me llamo Ana. Me gusta nadar. Me siento feliz.',at:10},
    {mine:true,text:'Me preocupa mañana.',at:12,excluded:true},
    {mine:false,text:'Soy feliz',at:11},
    {mine:true,text:'No pude avanzar.',at:13}
  ]}
  learn(s)
  assert.equal(s.profile.full,'Ana')
  s.origins.full=-1;s.profile.full='Ana María'
  s.messages.push({mine:true,text:'Me llamo Ana.',at:14})
  learn(s)
  assert.equal(s.profile.full,'Ana María')
  const evidence=evolutionEvidence(s)
  assert.deepEqual([...new Set(evidence.map(row=>row.m.at))],[10,13])
  assert.equal(evidence.filter(row=>row.tags.includes('Avances')).length,0)
  assert.equal(evidence.filter(row=>row.tags.includes('Retrocesos')).length,1)
  assert.equal(evidence.filter(row=>row.tags.includes('Ánimo')).length,1)
})

test('Cambio de credenciales, revocación, análisis aislado y eliminación',async()=>{
  const db=new DatabaseSync(':memory:')
  let input
  const handle=createApi((sql,...args)=>db.prepare(sql).all(...args),undefined,{
    run:async(model,payload)=>{input=payload.messages[1].content;return {response:payload.response_format?{reply:'Te leo',mood:'alegre',level:4,index:0}:'prueba'}}
  })
  const origin='https://demo.example'
  const call=(path,body,cookie='')=>handle(new Request(origin+'/api/'+path,{method:'POST',
    headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(body)}))
  const key=r=>r.headers.get('set-cookie').split(';')[0]
  const login={name:'ana',password:'prueba123'}
  const a=key(await call('register',login))
  const b=key(await call('login',login))
  const meta={name:'ana',version:0}
  const {devices}=await (await call('devices',meta,a)).json()
  assert.equal(devices.length,2)
  await call('revoke',{...meta,device:devices.find(x=>!x.current).id},a)
  assert.equal((await call('session',{},b)).status,401)
  const state={pending:2,messages:[{mine:true,text:'hoy',at:100},{mine:true,text:'privado',excluded:true,at:100}],profile:{email:'personal',nick:'Ana'},goals:[{title:'Leer',due:'2027-01-01',notes:'privado'}]}
  assert.equal((await call('save',{...meta,state},a)).status,200)
  meta.version++
  assert.equal((await call('reflection',meta,a)).status,200)
  assert.match(input,/hoy/)
  assert.doesNotMatch(input,/personal|privado/)
  const response=await (await call('dialogue',meta,a)).json()
  assert.equal(response.text,'Te leo')
  assert.equal(JSON.parse(input).nombre,'Ana')
  assert.deepEqual(JSON.parse(input).metas,[{title:'Leer',due:'2027-01-01'}])
  assert.doesNotMatch(input,/personal/)
  assert.equal(response.mood.label,'alegre')
  assert.doesNotMatch(input,/privado/)
  state.messages.push(...Array.from({length:45},()=>({mine:true,text:'hola',thread:'nuevo'})))
  state.messages[0].text='Mi mamá se llama Clara'
  state.thread='nuevo'
  assert.equal((await call('save',{...meta,state},a)).status,200)
  meta.version++
  for(const path of ['dialogue','reflection']){
    assert.equal((await call(path,meta,a)).status,200)
    assert.deepEqual(JSON.parse(input).recuerdos,[{i:0,date:null,text:'Mi mamá se llama Clara'}])
    assert.doesNotMatch(input,/privado/)
  }
  const change={...meta,username:'anita',duration:3,password:'otraClave8'}
  assert.equal((await call('account',{...change,current:'incorrecta'},a)).status,403)
  assert.equal((await call('account',{...change,current:login.password},a)).status,200)
  assert.equal((await call('session',{},a)).status,401)
  const current={name:'anita',password:'otraClave8',remember:true}
  const r=await call('login',current)
  assert.match(r.headers.get('set-cookie'),/Max-Age=259200/)
  const c=key(r)
  assert.deepEqual((await (await call('session',{},c)).json()).state,state)
  assert.equal((await call('delete',{name:'anita',version:3,current:current.password},c)).status,200)
  assert.equal((await call('session',{},c)).status,401)
  assert.equal(db.prepare('SELECT count(*) AS n FROM users').get().n,0)
  db.close()
})
import {readFileSync} from 'node:fs'
import {citiesFor} from '../web/personal.mjs'
import {prepareDays,chooseThread,dailyChats} from '../web/chat.mjs'

test('Cada fecha se agrupa sin cambiar las referencias y el turno abierto continúa',()=>{
  const s={pending:1,messages:[{day:'2026-12-14',text:'Hola'},{day:'2026-12-15',mine:true,text:'Sí',quote:0}]}
  prepareDays(s,'2026-12-16')
  assert.equal(s.chooseThread,false)
  assert.equal(s.thread,s.messages[1].thread)
  assert.deepEqual(dailyChats(s).map(([day])=>day),['2026-12-16','2026-12-15','2026-12-14'])
  assert.equal(s.messages[1].quote,0)
  s.pending=0
  prepareDays(s,'2026-12-17')
  assert.equal(s.chooseThread,true)
  chooseThread(s,1)
  assert.equal(s.thread,'original')
  chooseThread(s,null)
  assert.equal(s.thread,'2026-12-17')
})
test('El selector de Colombia separa municipios por departamento',()=>{
  const places=JSON.parse(readFileSync(new URL('../web/places.json',import.meta.url)))
  assert.equal(Object.keys(places.CO).length,33)
  assert.ok(citiesFor(places,'CO','Antioquia').includes('Medellín'))
  assert.ok(!citiesFor(places,'CO','Caldas').includes('Medellín'))
  assert.ok(citiesFor(places,'ES').includes('Madrid'))
})

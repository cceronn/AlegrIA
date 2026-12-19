import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createApi} from '../accounts.mjs'
import {profileRecords,profileBatch,validProfile,colombiaMidnight,profileMessageIndex} from '../web/profile-analysis.mjs'
import {analyzeProfile} from '../profile-analysis.mjs'

const at=Date.parse('2026-12-18T17:00:00Z')
const message=(text,i=0)=>({mine:true,text,at:at+i,thread:'a'})

test('Fuentes propias, exclusiones, textos largos y validación de cambios',()=>{
  const s={chats:[{id:'privado',private:true}],messages:[
    message('a'.repeat(3500)),{...message('Privado',1),thread:'privado'},
    {...message('Excluido',2),excluded:true},{...message('Respuesta',3),mine:false},message('Otra experiencia',4)]}
  const rows=profileRecords(s)
  assert.equal(rows.length,4)
  assert.equal(rows.map(r=>r.text).join('').length,3516)
  assert.equal(profileMessageIndex(rows[2].id),0)
  const saved={count:3,hash:profileBatch(null,rows).previous?.hash}
  assert.equal(validProfile(saved,rows),null)
  assert.equal(colombiaMidnight(at),Date.parse('2026-12-18T05:00:00Z'))
})

test('Los lotes integran evidencia y descartan referencias inventadas',async()=>{
  const s={messages:Array.from({length:26},(_,i)=>message('Experiencia personal '+i,i))}
  const run=async(_,payload)=>{
    const data=JSON.parse(payload.messages[1].content)
    return {response:{items:[{label:'Constancia',description:'Repetiste una práctica.',category:'Patrón',
      certainty:'Media',sources:[data.registros[0].id,data.registros[1].id,999999999]}]}}
  }
  const first=await analyzeProfile('patterns',s,null,run)
  assert.equal(first.remaining,2)
  assert.equal(first.saved.items[0].sources.length,2)
  const second=await analyzeProfile('patterns',s,first.saved,run)
  assert.equal(second.remaining,0)
  s.messages[0].text='Una corrección'
  assert.equal(validProfile(second.saved,profileRecords(s)),null)
})

test('Una conversación breve produce lecturas tentativas aunque falle la IA',async()=>{
  const s={messages:[message('He pensado en mi objetivo de estudiar y me cuesta mantener mi rutina.')]}
  const fail=async()=>{throw Error('Proveedor no disponible')}
  for(const mode of ['traits','patterns','knowledge']){
    const result=await analyzeProfile(mode,s,null,fail)
    assert.equal(result.saved.degraded,true)
    assert.ok(result.saved.items.length>0,mode)
    assert.ok(result.saved.items.every(item=>item.sources.length&&item.description))
    if(mode!=='knowledge')assert.ok(result.saved.items.every(item=>item.certainty==='Baja'))
  }
  const empty=await analyzeProfile('traits',{messages:[message('Hola')]},null,fail)
  assert.deepEqual(empty.saved.items,[])
})

test('La API ofrece resultados iniciales sin proveedor y serializa solicitudes simultáneas',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const handle=createApi((sql,...args)=>db.prepare(sql).all(...args))
  let cookie=''
  const origin='https://test.example'
  async function call(path,body={}){
    const res=await handle(new Request(origin+'/api/'+path,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},
      body:JSON.stringify({name:'prueba',version:1,...body})}))
    if(path==='register')cookie=res.headers.get('set-cookie')?.split(';')[0]||''
    assert.equal(res.status,200,await res.clone().text())
    return res.json()
  }
  await call('register',{password:'Prueba1234'})
  await call('save',{version:0,state:{messages:[message('He pensado en mi objetivo de estudiar y me cuesta mantener mi rutina.')]}})
  const results=await Promise.all(['traits','patterns','knowledge'].map(mode=>call('profile-analysis',{mode})))
  assert.ok(results[0].profile.traits.items.length)
  assert.ok(results[1].profile.patterns.items.length)
  assert.ok(results[2].profile.knowledge.items.length)
})

test('Análisis manual y nocturno persisten por cuenta y se invalidan al corregir',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  let calls=0
  const handle=createApi((sql,...args)=>db.prepare(sql).all(...args),undefined,{run:async(_,payload)=>{
    const data=JSON.parse(payload.messages[1].content)
    if(!data.registros)return {response:{level:0,emotions:[],description:'',traits:[]}}
    calls++
    return {response:{items:[{label:'Constancia',description:'Practicaste dos veces.',category:'Patrón',
      certainty:'Media',sources:data.registros.slice(0,2).map(r=>r.id)}]}}
  }},'otro')
  let cookie=''
  const origin='https://test.example'
  async function call(path,body={}){
    const res=await handle(new Request(origin+'/api/'+path,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},
      body:JSON.stringify({name:'prueba',version:1,...body})}))
    if(path==='register')cookie=res.headers.get('set-cookie').split(';')[0]
    assert.equal(res.status,200,await res.clone().text())
    return res.json()
  }
  await call('register',{password:'Prueba1234'})
  const state={messages:[message('Practiqué piano.'),message('Volví a practicar piano.',1)]}
  await call('save',{version:0,state})
  await handle.scheduled(Date.parse('2026-12-19T05:00:00Z'))
  let session=await call('session')
  assert.equal(session.state.profileAnalysis.patterns.items.length,1)
  assert.equal(session.state.profileAnalysis.nightDay,'2026-12-19')
  const before=calls
  await handle.scheduled(Date.parse('2026-12-19T05:05:00Z'))
  assert.equal(calls,before)
  await call('profile-analysis',{mode:'knowledge'})
  session=await call('session')
  assert.ok(session.state.profileAnalysis.knowledge)
  state.messages[0].text='Corregí mi relato.'
  await call('save',{version:1,state})
  session=await call('session',{version:2})
  assert.equal(session.state.profileAnalysis.patterns,undefined)
  assert.equal(session.state.profileAnalysis.knowledge,undefined)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createApi} from '../accounts.mjs'
import {learn} from '../web/personal.mjs'
import {summarize,estimate} from '../web/report.mjs'

test('Perfil automático, preferencias manuales y exclusiones del informe',()=>{
  const s={messages:[
    {mine:true,text:'Me llamo Ana. Me gusta nadar. Me siento feliz.',at:10},
    {mine:true,text:'Me preocupa mañana.',at:12,excluded:true},
    {mine:false,text:'Soy feliz',at:11},
    {mine:true,text:'No pude avanzar.',at:13}
  ]}
  learn(s)
  assert.equal(s.profile.full,'Ana')
  assert.equal(s.memory.length,1)
  s.origins.full=-1;s.profile.full='Ana María'
  s.messages.push({mine:true,text:'Me llamo Ana.',at:14})
  learn(s)
  assert.equal(s.profile.full,'Ana María')
  assert.equal(s.memory.length,1)
  const report=summarize(s,10,14)
  assert.equal(report.lines.length,2)
  assert.equal(report.groups[0].length,0)
  assert.equal(report.groups[1].length,1)
  assert.equal(report.days.size,1)
})

test('Cambio de credenciales, revocación, informe aislado y eliminación',async()=>{
  const db=new DatabaseSync(':memory:')
  let input
  const handle=createApi((sql,...args)=>db.prepare(sql).all(...args),undefined,{
    run:async(model,payload)=>{input=payload.messages[1].content;return {response:'prueba'}}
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
  const state={messages:[{mine:true,text:'hoy',at:100},{mine:true,text:'privado',excluded:true,at:100}],profile:{email:'personal'}}
  assert.equal((await call('save',{...meta,state},a)).status,200)
  meta.version++
  assert.equal((await call('report',{...meta,from:1,to:110},a)).status,200)
  assert.match(input,/hoy/)
  assert.doesNotMatch(input,/personal|privado/)
  const change={...meta,username:'anita',duration:3,password:'otraClave8'}
  assert.equal((await call('account',{...change,current:'incorrecta'},a)).status,403)
  assert.equal((await call('account',{...change,current:login.password},a)).status,200)
  assert.equal((await call('session',{},a)).status,401)
  const current={name:'anita',password:'otraClave8',remember:true}
  const r=await call('login',current)
  assert.match(r.headers.get('set-cookie'),/Max-Age=259200/)
  const c=key(r)
  assert.deepEqual((await (await call('session',{},c)).json()).state,state)
  assert.equal((await call('delete',{name:'anita',version:2,current:current.password},c)).status,200)
  assert.equal((await call('session',{},c)).status,401)
  assert.equal(db.prepare('SELECT count(*) AS n FROM users').get().n,0)
  db.close()
})

test('El radar cuenta avances y retrocesos y no asigna valores sin datos',()=>{
  const s={messages:['Logré estudiar a diario.','No pude ahorrar este mes.'].map(text=>({text,at:1,mine:true})),ratings:[]}
  const {groups}=summarize(s,0,2)
  assert.equal(estimate(groups,1).value,60)
  assert.equal(estimate(groups,3).value,40)
  assert.equal(estimate(groups,4),null)
})

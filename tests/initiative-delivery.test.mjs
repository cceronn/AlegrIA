import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createApi} from '../accounts.mjs'
import {defaults,invitation} from '../web/initiative.mjs'

const hour=3600000
const origin='https://alegria.example'
const clock=iso=>+new Date(iso)
const preferences={...defaults,enabled:true,casual:true,limit:24,start:'00:00',end:'23:59'}
const message=(text,at,day)=>({text,at,day,mine:true,thread:'original'})

test('La iniciativa directa permite 24 preguntas distintas, con una hora de separación',()=>{
  const start=clock('2026-12-16T00:00:00-05:00')
  const state={messages:[],initiative:preferences}
  const rules={direct:true,zone:'America/Bogota'}
  const sent=new Set()
  for(let i=0;i<24;i++){
    const now=start+i*hour
    const item=invitation(state,new Date(now),rules)
    assert.ok(item,'pregunta de la hora '+i)
    assert.ok(!sent.has(item.text))
    sent.add(item.text)
    delete state.invitations.active
    assert.equal(invitation(state,new Date(now+hour-1),rules),null)
  }
  assert.equal(sent.size,24)
  assert.equal(invitation(state,new Date(start+24*hour),rules)?.kind,'morning')
  const blocked={...state,initiative:{...preferences,days:[1]}}
  assert.equal(invitation(blocked,new Date(start+25*hour),rules),null)
})

test('El servidor crea mensajes incluso sin la app abierta, pausa y distribuye por sesión',async t=>{
  const start=clock('2026-12-16T05:00:00-05:00')
  let now=start
  t.mock.method(Date,'now',()=>now)
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const handle=createApi((sql,...args)=>db.prepare(sql).all(...args),()=>Buffer.alloc(32),undefined,undefined,{subject:origin})
  const call=(path,body={},cookie='')=>handle(new Request(origin+'/api/'+path,{
    method:'POST',headers:{origin,cookie,'Content-Type':'application/json'},body:JSON.stringify(body)
  }))
  const login=async name=>(await call('register',{name,password:'prueba123'})).headers.get('set-cookie').split(';')[0]
  const ana=await login('ana'), luis=await login('luis')
  const {token}=await (await call('initiative-device',{kind:'android'},ana)).json()
  const key=(await (await call('initiative-device',{kind:'status'},ana)).json()).key
  assert.equal(key.length,87)
  const secondSession=(await call('login',{name:'ana',password:'prueba123'})).headers.get('set-cookie').split(';')[0]
  const pair=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits'])
  const p256dh=Buffer.from(await crypto.subtle.exportKey('raw',pair.publicKey)).toString('base64url')
  const auth=Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url')
  const endpoint='https://web.push.apple.com/initiative-test'
  const subscribe=subscription=>call('initiative-device',{kind:'web',subscription},secondSession)
  assert.equal((await subscribe({endpoint:'https://another.example/push',keys:{p256dh,auth}})).status,400)
  assert.equal((await subscribe({endpoint,keys:{p256dh,auth}})).status,200)
  const pushes=[]
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    pushes.push({url,options})
    return new Response(null,{status:201})
  })
  const state={initiative:preferences,initiativeZone:'America/Bogota',
    messages:[message('Recuérdame llamar a Ana hoy',start-hour,'2026-12-15')]}
  let version=0
  async function save(){
    const response=await call('save',{name:'ana',version,state},ana)
    assert.equal(response.status,200)
    version=(await response.json()).version
  }
  await save()
  await handle.scheduled(now)
  assert.equal(pushes.length,1)
  assert.equal(pushes[0].url,endpoint)
  assert.equal(new Headers(pushes[0].options.headers).get('Content-Encoding'),'aes128gcm')
  assert.equal(pushes[0].options.redirect,'error')
  await handle.scheduled(now)
  assert.equal(pushes.length,1)
  const first=await (await call('initiative-android',{token})).json()
  assert.match(first.text,/Buenos días/)
  assert.deepEqual(await (await call('initiative-android',{token,after:first.id})).json(),{})
  assert.equal((await (await call('initiative',{},luis)).json()).items.length,0)
  now+=hour
  await handle.scheduled(now)
  const second=(await (await call('initiative',{cursor:first.id},ana)).json()).items
  assert.equal(second.length,1)
  now+=hour
  await handle.scheduled(now)
  assert.equal((await (await call('initiative',{cursor:second[0].id},ana)).json()).items.length,0)
  state.messages.push(message('Hola, AlegrIA',now-hour/2,'2026-12-16'))
  await save()
  await handle.scheduled(now)
  assert.equal((await (await call('initiative',{cursor:second[0].id},ana)).json()).items.length,1)
  state.quietUntil=now+24*hour
  await save()
  assert.deepEqual(await (await call('initiative-android',{token})).json(),{})
  await call('logout',{},ana)
  assert.equal((await call('initiative-android',{token})).status,401)
})

test('Un recordatorio solicitado puede pasar cuando la iniciativa espontánea está pausada',()=>{
  const at=clock('2026-12-16T12:00:00-05:00')
  const state={initiative:preferences,messages:[message('Recuérdame llamar a Ana hoy',at-hour,'2026-12-16')]}
  const item=invitation(state,new Date(at),{direct:true,zone:'America/Bogota',unanswered:2})
  assert.equal(item.reminder,true)
  assert.match(item.text,/llamar a Ana/)
})

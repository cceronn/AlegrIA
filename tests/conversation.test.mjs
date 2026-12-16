import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createApi} from '../accounts.mjs'
import {initial,send,finish,revise,chatSummary} from '../web/chat.mjs'
import {learn} from '../web/personal.mjs'

test('Un turno puede tener varias burbujas y las reacciones se conservan',()=>{
  const s=initial()
  s.draft='Quiero hablar de mi último viaje'
  send(s)
  finish(s,'Te escucho. ¿Cómo te fue?\nCuéntame más.')
  assert.deepEqual(s.messages.slice(2).map(m=>m.continuation),[false,true,true])
  assert.equal(s.pending,0)
  s.messages[2].reaction='❤️'
  assert.equal(JSON.parse(JSON.stringify(s)).messages[2].reaction,'❤️')
  assert.deepEqual(chatSummary(s.messages,[0,1,2,3,4],'ULTIMO'),{title:'mi último viaje',match:1})
  assert.equal(chatSummary(s.messages,[0,1],'ausente'),null)
  revise(s,2)
  assert.equal(s.messages[2].continuation,false)
})

test('Edición y borrado actualizan perfil, citas y mensajes pendientes',()=>{
  const s=initial()
  s.draft='Me llamo Ana'
  send(s)
  s.quote=1
  send(s,{id:'abc',name:'foto.png'})
  assert.equal(chatSummary(s.messages,[1,2],'foto').match,2)
  learn(s)
  s.reflection={text:'anterior'}
  revise(s,1,'Me llamo Luisa')
  learn(s)
  assert.equal(s.profile.full,'Luisa')
  assert.equal(s.reflection,undefined)
  s.quote=2
  revise(s,1)
  learn(s)
  assert.equal(s.profile.full,undefined)
  assert.equal(s.quote,1)
  assert.equal(s.messages[1].quote,null)
  assert.equal(s.pending,1)
  revise(s,1)
  assert.equal(s.pending,0)
  assert.equal(s.quote,null)
})

test('Adjuntos grandes se guardan fuera del historial y se eliminan al quitar el mensaje',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const api=createApi((sql,...args)=>db.prepare(sql).all(...args),()=>Buffer.alloc(32))
  const origin='https://demo.example'
  const call=(path,body,cookie='')=>{
    const data=JSON.stringify(body)
    return api(new Request(origin+'/api/'+path,{method:'POST',body:data,
      headers:{cookie,origin,'content-type':'application/json','content-length':String(Buffer.byteLength(data))}}))
  }
  const register=async name=>(await call('register',{name,password:'prueba123'})).headers.get('set-cookie').split(';')[0]
  const a=await register('ana'),b=await register('leo')
  const meta={name:'ana',version:0}
  const data=Buffer.alloc(5242880,42).toString('base64')
  assert.equal((await call('upload',{...meta,data:data+'AAAA'},a)).status,413)
  const {id}=await (await call('upload',{...meta,data},a)).json()
  const state=initial()
  send(state,{id,name:'foto.png'})
  assert.equal((await call('save',{...meta,state},a)).status,200)
  meta.version++
  assert.equal((await (await call('file',{...meta,id},a)).json()).data,data)
  assert.equal((await call('file',{name:'leo',version:0,id},b)).status,404)
  assert.equal((await call('save',{name:'leo',version:0,state},b)).status,400)
  revise(state,1)
  assert.equal((await call('save',{...meta,state},a)).status,200)
  assert.equal(db.prepare('SELECT count(*) n FROM files').get().n,0)
})

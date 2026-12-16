import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createApi} from '../accounts.mjs'
import {workerPassword} from '../worker-password.mjs'

test('Cloudflare y Node generan el mismo verificador de contraseña', async () => {
  const {pbkdf2Sync} = await import('node:crypto')
  const expected = pbkdf2Sync('mañana12','abcd',600000,32,'sha256')
  assert.deepEqual(Buffer.from(workerPassword('mañana12','abcd')),expected)
})

test('Registro, aislamiento, conflicto, cierre y expiración de sesiones',async ()=>{
  const db = new DatabaseSync(':memory:')
  const handle = createApi((sql,...args)=>db.prepare(sql).all(...args))
  const origin = 'https://alegria.example'
  const call = (path,body={},cookie='',source=origin)=>handle(new Request(origin+'/api/'+path,{
    method:'POST',headers:{origin:source,cookie,'Content-Type':'application/json'},body:JSON.stringify(body)
  }))
  const cookie = r=>r.headers.get('set-cookie').split(';')[0]
  const a = {name:'ana',password:'solo para probar 123'}
  const b = {...a,name:'luis'}
  for (const password of ['abc1234','soloLetras','12345678']) {
    assert.equal((await call('register',{name:'prueba',password})).status,400)
  }
  const simple = {name:'prueba',password:'mañana12'}
  assert.equal((await call('register',simple)).status,200)
  assert.equal((await call('login',simple)).status,200)
  const legacy = 'clave anterior sin cifras'
  const {pbkdf2Sync} = await import('node:crypto')
  db.prepare('UPDATE users SET verifier=? WHERE name=?').run(
    pbkdf2Sync(legacy,db.prepare('SELECT salt FROM users WHERE name=?').get(simple.name).salt,600000,32,'sha256').toString('hex'),simple.name)
  assert.equal((await call('login',{name:simple.name,password:legacy})).status,200)
  assert.equal((await call('session')).status,401)
  assert.equal((await call('register',a,'','https://otro.example')).status,403)
  const first = await call('register',a)
  assert.match(first.headers.get('set-cookie'),/HttpOnly.*Secure/)
  assert.doesNotMatch(first.headers.get('set-cookie'),/Max-Age|Expires/i)
  const one = cookie(first)
  const two = cookie(await call('register',b))
  assert.equal((await call('register',a)).status,409)
  const data = {name:'ana',version:0,state:{messages:[{text:'hola'}]}}
  assert.equal((await call('save',data,one)).status,200)
  assert.equal((await call('save',data,one)).status,409)
  assert.equal((await call('save',data,two)).status,409)
  assert.equal((await (await call('session',{},two)).json()).state,null)
  await call('logout',{},one)
  assert.equal((await call('session',{},one)).status,401)
  assert.equal((await call('login',{...a,password:'contraseña equivocada'})).status,401)
  const start = Date.now()
  const remembered = await call('login',{...a,remember:true})
  assert.match(remembered.headers.get('set-cookie'),/Max-Age=604800/)
  const next = cookie(remembered)
  const {expires} = await (await call('session',{},next)).json()
  assert.ok(expires >= start+604800000 && expires <= Date.now()+604800000)
  assert.deepEqual((await (await call('session',{},next)).json()).state,data.state)
  assert.equal((await call('save',{...data,version:1},next)).status,200)
  assert.equal((await (await call('session',{},next)).json()).expires,expires)
  db.exec('UPDATE sessions SET expires=0')
  assert.equal((await call('session',{},next)).status,401)
  db.close()
})

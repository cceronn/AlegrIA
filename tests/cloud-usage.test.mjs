import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readCloudUsage,cachedCloudUsage} from '../cloud-usage.mjs'
import {createApi} from '../accounts.mjs'
import {DatabaseSync} from 'node:sqlite'

test('Consulta diaria de Cloudflare y fallos sin consumo ficticio',async()=>{
  const now=Date.parse('2026-12-19T14:00:00Z')
  const fetcher=async(url,options)=>{
    assert.match(url,/graphql$/)
    assert.equal(options.headers.Authorization,'Bearer test')
    const {variables}=JSON.parse(options.body)
    assert.deepEqual(variables,{account:'institution',day:'2026-12-19'})
    return Response.json({data:{viewer:{accounts:[{aiInferenceAdaptiveGroups:[{sum:{totalNeurons:1234}}]}]}}})
  }
  assert.deepEqual(await readCloudUsage({accountId:'institution',token:'test',now,fetcher}),
    {available:true,used:1234,allocation:10000,day:'2026-12-19',updatedAt:now})
  assert.deepEqual(await readCloudUsage({accountId:'institution'}),{available:false})
  assert.deepEqual(await readCloudUsage({accountId:'institution',token:'test',fetcher:async()=>Response.json({errors:[{}]})}),{available:false})
  let calls=0
  const cached=cachedCloudUsage({accountId:'institution',token:'test',fetcher:async(...args)=>{calls++;return Response.json({data:{viewer:{accounts:[{aiInferenceAdaptiveGroups:[]}]}}})}})
  await Promise.all([cached(),cached()])
  assert.equal((await cached()).used,0)
  assert.equal(calls,1)
})

test('Solo el usuario reservado consulta el consumo',async()=>{
  const db=new DatabaseSync(':memory:')
  const api=createApi((sql,...args)=>db.prepare(sql).all(...args),()=>Buffer.alloc(32),undefined,'carlos',undefined,async()=>({available:true,used:1234,allocation:10000}))
  const origin='https://example.com'
  const call=(path,body={},cookie='')=>api(new Request(origin+'/api/'+path,{method:'POST',headers:{origin,cookie,'Content-Type':'application/json'},body:JSON.stringify(body)}))
  db.prepare('INSERT INTO users(name,salt,verifier,activity) VALUES(?,?,?,?)').run('carlos','salt',Buffer.alloc(32).toString('hex'),0)
  const owner=(await call('login',{name:'carlos',password:'abc123'})).headers.get('set-cookie').split(';')[0]
  const other=(await call('register',{name:'ana',password:'abc12345'})).headers.get('set-cookie').split(';')[0]
  assert.equal((await call('cloud-usage')).status,401)
  assert.equal((await call('cloud-usage',{},other)).status,403)
  assert.equal((await (await call('session',{},owner)).json()).showCloudUsage,true)
  assert.equal((await (await call('cloud-usage',{},owner)).json()).used,1234)
  db.close()
})

test('Recargar consulta Cloudflare aunque exista caché y limita repeticiones',async t=>{
  let now=Date.parse('2026-12-19T14:00:00Z'),calls=0
  t.mock.method(Date,'now',()=>now)
  const usage=cachedCloudUsage({accountId:'institution',token:'test',fetcher:async()=>{
    calls++
    return Response.json({data:{viewer:{accounts:[{aiInferenceAdaptiveGroups:[{sum:{totalNeurons:calls*100}}]}]}}})
  }})
  assert.equal((await usage()).used,100)
  assert.equal((await usage(true)).refreshThrottled,true)
  assert.equal(calls,1)
  now+=10001
  assert.equal((await usage()).used,100)
  assert.equal((await usage(true)).used,200)
  assert.equal(calls,2)
  assert.equal((await usage()).used,200)
})

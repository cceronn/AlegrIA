import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createApi} from '../accounts.mjs'
import {decisionContext,dimensions,followUp,reviewDate,analyzeDecision,forgetAnalyses} from '../web/decisions.mjs'

const d={id:'current',question:'¿Acepto una oferta en Bogotá?',context:'Quiero ahorrar',options:['Aceptar','Quedarme'],review:'2026-12-16'}
const past={id:'old',question:'¿Mudanza a Bogotá?',choice:'Me mudé',outcome:'Extrañé a mi familia'}
const response={opciones:d.options.map(option=>Object.fromEntries(Object.keys(dimensions).map(k=>[k,k+' '+option]))),pregunta:'¿Qué te importa más?'}

test('Recupera solo antecedentes pertinentes y evita realimentar el análisis actual',()=>{
  const s={messages:[
    {mine:true,text:'Me gustó vivir en Bogota'},
    {mine:true,excluded:true,text:'Bogotá privado'},
    {text:'Bogotá sugerencia'},
    {mine:true,text:'Practiqué guitarra'}
  ],goals:[{title:'Ahorrar para viajar'}],decisions:[past,{...d,outcome:'Bogotá actual'}, {...past,id:'other',question:'Piano',choice:'Comprar',outcome:'Fue caro'}]}
  const c=decisionContext(s,d)
  assert.deepEqual(c.experiences.map(m=>m.index),[0])
  assert.deepEqual(c.previous.map(p=>p.id),['old'])
  assert.equal(c.goals[0].title,'Ahorrar para viajar')
  assert.doesNotMatch(JSON.stringify(c),/privado|sugerencia|actual|guitarra|Piano/)
})

test('El aviso cambia según la fecha, la elección y el resultado',()=>{
  assert.equal(reviewDate(7,new Date(2026,11,28)),'2027-01-04')
  assert.equal(followUp(d,'2026-12-15'),'')
  assert.match(followUp(d,d.review),/Qué decidiste/)
  assert.match(followUp({...d,choice:'Aceptar'},'2026-12-18'),/Cómo te fue/)
  assert.equal(followUp({...d,choice:'Aceptar',outcome:'Bien'},'2026-12-18'),'')
})

test('La respuesta requiere todas las dimensiones para cada opción',async()=>{
  const ai=payload=>({run:async()=>({response:payload})})
  const data=await analyzeDecision(ai(JSON.stringify(response)),d)
  assert.equal(data.rows[1].emocion,'emocion Quedarme')
  assert.equal(Object.keys(data.rows[0]).length,Object.keys(dimensions).length)
  await assert.rejects(analyzeDecision(ai({...response,opciones:[response.opciones[0]]}),d))
  await assert.rejects(analyzeDecision(ai({...response,opciones:[{},{}]}),d))
  const s={decisions:[{...past,analysis:data}]}
  forgetAnalyses(s)
  assert.equal(s.decisions[0].analysis,undefined)
  assert.equal(s.decisions[0].outcome,past.outcome)
})

test('Solo se descartan análisis que usaban los antecedentes modificados',()=>{
  const s={decisions:[{analysis:{sources:[3],related:[],goals:[]}},{analysis:{sources:[],related:['old'],goals:[]}}]}
  forgetAnalyses(s,{message:1,removed:true})
  assert.deepEqual(s.decisions[0].analysis.sources,[2])
  forgetAnalyses(s,{message:2})
  assert.equal(s.decisions[0].analysis,undefined)
  assert.ok(s.decisions[1].analysis)
  forgetAnalyses(s,{decision:'old'})
  assert.equal(s.decisions[1].analysis,undefined)
})

test('El servidor compara sin mensajes, con la decisión guardada y la cuota compartida',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  let input
  const api=createApi((sql,...args)=>db.prepare(sql).all(...args),()=>Buffer.alloc(32),{
    run:async(model,payload)=>{input=JSON.parse(payload.messages[1].content);return {response}}
  })
  const origin='https://demo.example'
  const call=(route,body,cookie='')=>api(new Request(origin+'/api/'+route,{
    method:'POST',headers:{cookie,origin,'content-type':'application/json'},body:JSON.stringify(body)
  }))
  const cookie=(await call('register',{name:'ana',password:'prueba123'})).headers.get('set-cookie').split(';')[0]
  const state={messages:[],decisions:[d,past],profile:{email:'secreto'}}
  assert.equal((await call('save',{name:'ana',version:0,state},cookie)).status,200)
  const meta={name:'ana',version:1,id:'current'}
  assert.equal((await call('decision',meta)).status,401)
  assert.equal((await call('decision',{...meta,version:0},cookie)).status,409)
  assert.equal((await call('decision',{...meta,id:'missing'},cookie)).status,400)
  const answer=await call('decision',{...meta,question:'Ignorar'},cookie)
  assert.equal(answer.status,200)
  assert.equal((await answer.json()).rows.length,2)
  assert.equal(input.question,d.question)
  assert.equal(input.previous[0].outcome,past.outcome)
  assert.doesNotMatch(JSON.stringify(input),/secreto/)
  db.exec('UPDATE ai_usage SET hits=40')
  assert.equal((await call('decision',meta,cookie)).status,429)
})

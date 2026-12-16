import test from 'node:test'
import assert from 'node:assert/strict'
import {extract,lessons,related,categories} from '../web/learning.mjs'
import {quality,weighted,decisionContext} from '../web/decisions.mjs'
import {scope,contextualAI,selectContext} from '../context.mjs'
import {revise} from '../web/chat.mjs'
import {invalidate} from '../web/knowledge.mjs'

const example='Intenté adoptar cinco hábitos simultáneamente y terminé abandonándolos.'
const message=(text=example,at=100)=>({mine:true,text,at,thread:'a'})
const query='Quiero empezar varios hábitos nuevos'
test('Relaciona el intento con una alternativa pequeña sin convertirlo en certeza',()=>{
  const s={messages:[message()]}
  const [r]=related(s,query)
  assert.equal(r.confirmed,false)
  assert.match(r.idea,/un solo hábito/)
  assert.equal(r.kind,'Dificultad')
  assert.equal(related(s,'buscar trabajo').length,0)
  assert.equal(selectContext(s,query).aprendizajes[0].fuente,'Chat #1')
})
test('Recupera detalles expresados, sin completar lo desconocido',()=>{
  const f=extract('Quería ahorrar. Decidí caminar porque vivía cerca. Esperaba gastar menos. Logré ahorrar. Gané tiempo. Perdí comodidad. Me sentí tranquilo. Aprendí a planear. La próxima saldré antes.')
  for(const v of Object.values(f))assert.ok(v)
  assert.equal(f.why,'vivía cerca')
  assert.equal(extract(example).feeling,'')
})
test('Excluye hilos privados, citas, archivos, hipótesis, silencios, terceros y turnos abiertos',()=>{
  const messages=[{open:true},{private:true},{thread:'b'},{mine:false},{excluded:true},{file:{}},{fromMirror:true},
    {follow:{0:{status:'Silenciado'}}},{text:'¿Y si me funcionó?'},{text:'Si me funcionó'},{text:'“Me funcionó”'}].map(v=>({...message(),...v}))
  const s={messages,chats:[{id:'b',private:true}]}
  assert.deepEqual(lessons(s),[])
  const local={messages:[message()],thread:'b',chats:s.chats,decisions:[{choice:'hábitos',outcome:'bien'}]}
  scope(local,'/api/dialogue')
  assert.deepEqual(lessons(local),[])
})
test('Conecta dos mensajes próximos y retira la inferencia al perder su origen',()=>{
  const s={messages:[message('Intenté adoptar cinco hábitos'),message('Terminé abandonándolos',200)]}
  assert.equal(related(s,query)[0].prior.at,100)
  s.messages[1].learning={prior:100,idea:'Una conclusión',confirmed:true}
  assert.equal(related(s,query)[0].confirmed,true)
  revise(s,0,'Intenté combinar tres hábitos')
  assert.equal(related(s,query)[0].confirmed,false)
  s.messages[0].excluded=true
  assert.equal(related(s,query).length,0)
})
test('La corrección prevalece y retirar la propuesta conserva el relato',()=>{
  const m=message()
  const s={messages:[],mirror:[m]}
  m.learning={idea:'Cambió mi horario',confirmed:true,kind:'Superada'}
  assert.equal(related(s,query)[0].idea,m.learning.idea)
  assert.match(lessons(s)[0].source,/Espejo/)
  for(const hidden of ['rejected','deleted']){
    m.learning={hidden}
    assert.deepEqual(lessons(s),[])
    assert.equal(m.text,example)
  }
})
test('Entrega al proveedor solo la selección, con trazas y dependencias para invalidar',async()=>{
  const s={messages:[message(),message('Me funcionó estudiar álgebra',200)]}
  const used=[],dependencies=[]
  const ai=contextualAI({run(_,payload){
    const data=JSON.parse(payload.messages[1].content)
    assert.equal(data.contexto.aprendizajes.length,1)
    assert.equal(data.contexto.aprendizajes[0].estado,'Hipótesis')
  }},s,query,used,dependencies)
  await ai.run('fake',{messages:[{content:''},{content:'{}'}]})
  assert.ok(used.some(t=>t.includes('Chat #1 · Hipótesis')))
  assert.ok(dependencies.includes(100))
  s.reflection={dependencies}
  invalidate(s,[s.messages[0]])
  assert.equal(s.reflection,undefined)
})
test('Una decisión sin desenlace no genera lección y nunca se propone a sí misma',()=>{
  const d={id:'a',question:'¿Cómo empezar hábitos?',choice:'Un hábito',options:['Uno','Dos'],reasoning:{why:'Tiempo limitado'}}
  const s={messages:[],decisions:[d]}
  assert.equal(lessons(s).length,0)
  d.outcome='Me funcionó. Me sentí feliz.'
  assert.equal(lessons(s)[0].fields.why,'Tiempo limitado')
  assert.equal(lessons(s)[0].kind,'Funcionó')
  assert.equal(related(s,query,d).length,0)
  assert.deepEqual(decisionContext(s,d).previous,[])
})
test('La recurrencia requiere relatos distintos y los resultados opuestos invitan a revisar',()=>{
  const s={messages:[message(),message(example,200)]}
  let rows=lessons(s)
  assert.equal(rows.filter(categories(rows)['Errores recurrentes']).length,0)
  s.messages.push(message('Intenté adoptar cinco hábitos durante vacaciones y los abandoné',300))
  const success=message('Intenté adoptar cinco hábitos con apoyo y me funcionó',400)
  success.learning={confirmed:true,kind:'Funcionó'}
  s.messages.push(success)
  rows=lessons(s)
  const views=categories(rows,500)
  assert.ok(rows.filter(views['Errores recurrentes']).length>=2)
  assert.equal(views['Por volver a comprobar'](rows[0]),true)
})
test('La evaluación solo usa el registro inicial y el cálculo admite pesos nulos',()=>{
  const d={choice:'A',snapshot:{choice:'A',goal:'Leer',why:'Ya tenía tiempo',risk:'Viajes',expected:'Un libro'}}
  assert.equal(quality({...d,outcome:'Mal'}),quality({...d,outcome:'Bien'}))
  assert.match(quality({...d,snapshot:{...d.snapshot,why:'Al azar'}}),/suerte/)
  assert.match(quality({choice:'A',outcome:'Bien'}),/Sin registro/)
  assert.equal(weighted([{weight:1,values:[1]},{weight:3,values:[5]}],0),4)
  assert.equal(weighted([{weight:0,values:[1]}],0),null)
})

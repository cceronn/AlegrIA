import test from 'node:test'
import assert from 'node:assert/strict'
import {reviewedDialogue,reviewCriteria} from '../dialogue-review.mjs'
import {createApi} from '../accounts.mjs'
import {DatabaseSync} from 'node:sqlite'
import {initial,prepareChats,send} from '../web/chat.mjs'

const objection='Pues sinceramente no. Si ellos decidieron tener un hijo también tienen que asumir las responsabilidades que eso implica. Siento que estás defendiendo mucho a mis papás y no estás entendiendo mi punto de vista.'
const weak='Entiendo que te sientes molesto. Sin embargo es normal que se preocupen.\n¿No crees que podrías encontrar un punto medio?'
const strong='En algo te doy la razón. Es razonable esperar apoyo de tu familia.\nLo que me parece injusto es exigirles que guarden silencio cuando les pides cubrir el gasto. Preocuparse por el dinero no equivale a decidir por ti.\nSi te hubieran humillado cambiaría mi lectura. Con lo que cuentas, yo me disculparía por la forma en que les hablaste.'
const answer=reply=>({response:{reply,respuestas:[],mood:'',level:0,index:0,resolucion:''}})

test('El cambio de enfoque desplaza el debate y evita insistir con la misma pregunta',async()=>{
  for(const [text,expected] of [
    ['Esperaba que estuvieras de mi lado. Siento que todo el mundo está en mi contra.',/pasaste por alto/],
    ['Quizás sí fui un poco injusto con ellos. Aunque sigo pensando que deberían respetar mis decisiones.',/reconsideró/],
    ['Me cuesta mucho reconocer cuando me equivoco, especialmente cuando son mis papás. No sé por qué me pasa eso.',/hipótesis/]
  ]){
    const criteria=reviewCriteria({conversacion:[{role:'AlegrIA',text:weak},{role:'persona',actual:true,text}]})
    assert.equal(criteria.debate,false)
    assert.match(criteria.focus,expected)
    assert.equal(await run(text,weak,weak,2),weak.split('\n')[0])
  }
  assert.equal(await run(objection,weak,null,2),weak.split('\n')[0])
  const only='¿No crees que podrías hablarlo?'
  assert.equal(await run(objection,only,null,2),only)
})

test('El chat debate la objeción con un único reintento y conserva las citas',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const calls=[]
  const ai={run:async(_,payload)=>{
    calls.push(payload)
    return calls.length===1?answer(weak):{response:JSON.stringify({...answer('').response,respuestas:[{indice:3,texto:strong}]})}
  }}
  const api=createApi((sql,...args)=>db.prepare(sql).all(...args),()=>Buffer.alloc(32),ai)
  const origin='https://demo.example'
  let cookie=''
  async function call(path,body){
    const response=await api(new Request(origin+'/api/'+path,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},
      body:JSON.stringify({name:'prueba',version:0,...body})}))
    if(path==='register')cookie=response.headers.get('set-cookie').split(';')[0]
    assert.equal(response.status,200,await response.clone().text())
    return response.json()
  }
  await call('register',{password:'Prueba1234'})
  const state=initial()
  prepareChats(state)
  state.messages.push({thread:state.thread,text:'Gasté demasiado y pedí ayuda a mis papás.',mine:true,at:Date.now()},
    {thread:state.thread,text:'¿No crees que tienen derecho a preocuparse?',at:Date.now()})
  state.draft=objection
  send(state)
  await call('save',{state})
  const result=await call('dialogue',{version:1,confirmed:true})
  assert.deepEqual(result.replies,[{quote:3,text:strong}])
  assert.equal(calls.length,2)
  assert.match(calls[0].messages[0].content,/Este turno es un debate/)
  assert.match(calls[1].messages[3].content,/pregunta repetitiva/)
  assert.equal(JSON.parse(calls[1].messages[2].content).reply,weak)
  assert.equal(calls[0].messages[1].content,calls[1].messages[1].content)
  assert.equal((await call('session')).state.messages.length,4)
})

async function run(input,first,second,expected){
  let calls=0
  const payload={messages:[{content:'Estilo'},{content:JSON.stringify({conversacion:[{role:'persona',actual:true,text:input}]})}]}
  const result=await reviewedDialogue(async()=>{
    if(++calls===1)return answer(first)
    if(!second)throw Error('Cuota')
    return answer(second)
  },'modelo',payload,new Set())
  assert.equal(calls,expected)
  return result.response.reply
}
test('Detecta las tres intervenciones del debate y permite concluir',async()=>{
  for(const text of ['Creo que hice bien y ellos deberían disculparse conmigo.','No estoy de acuerdo contigo.',objection])
    assert.equal(await run(text,'Me parece injusto.',strong,2),strong)
  await run('Tienes razón, me pasé.','¿Cómo quieres hablarlo con ellos?',null,1)
  await run('Solo quiero desahogarme.','Te escucho.',null,1)
  await run('No estoy de acuerdo, responde en una frase.','Sigo en desacuerdo por cómo lo dijiste.',null,1)
  await run('No estoy de acuerdo contigo.','¿A quién te refieres?',null,1)
  await run(objection,strong,null,1)
})
test('Si falla o empeora el reintento conserva el original',async()=>{
  for(const other of [null,weak,'   '])assert.equal(await run(objection,'No comparto esa idea.',other,2),'No comparto esa idea.')
})

test('AlegrIA 2 reconoce cierres en la misma línea y dentro de citas',async()=>{
  const cases=[
    ['Creo que hice bien.', '¿Crees que hubo algo en particular que te hizo sentir así, o fue solo la situación en general?'],
    ['No estoy de acuerdo contigo.', '¿No crees que podrías haber encontrado una manera de escuchar sus preocupaciones?'],
    [objection, '¿No crees que podrías intentar hablar con ellos de manera más calmada y respetuosa?'],
    ['Esperaba que estuvieras de mi lado.', '¿Por qué no intentamos encontrar una manera de hablar con tus papás? Podríamos trabajar juntos para encontrar una solución que funcione para todos.'],
    ['Quizás sí fui un poco injusto con ellos.', '¿Qué crees que podrías hacer ahora para mejorar la situación?'],
    ['No sé por qué me pasa eso.', '¿Te gustaría explorar algunas estrategias para reconocer y aceptar tus errores?']
  ]
  for(const [text,question] of cases){
    const body='Puedes reconocer el exceso sin ceder todas tus decisiones.'
    const draft=body+' '+question
    assert.equal(await run(text,draft,draft,2),body)
    const payload={messages:[{content:''},{content:JSON.stringify({conversacion:[{actual:true,role:'persona',text}]})}]}
    const raw=JSON.stringify({...answer('').response,respuestas:[{indice:4,texto:draft}]})
    const result=await reviewedDialogue(async()=>({response:raw}),'modelo',payload,new Set([4]))
    assert.deepEqual(JSON.parse(result.response).respuestas,[{indice:4,texto:body}])
  }
})

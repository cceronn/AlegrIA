import test from 'node:test'
import assert from 'node:assert/strict'
import {archiveMirror,mirrorLines,debate} from '../web/mirror.mjs'
import {dayKey,revise,threadTitle} from '../web/chat.mjs'
import {events,adjustEvent,personal,emotion,resolutions,classification,resolutionTypes} from '../web/follow.mjs'
import {invitation} from '../web/initiative.mjs'
import {scope,selectContext,contextualAI} from '../context.mjs'
import {evolutionEvidence} from '../web/evolution-data.mjs'

const date=(day,hour=12)=>new Date(2026,11,day,hour)
const msg=(text,day=14,hour=8)=>({mine:true,text,at:+date(day,hour),day:dayKey(date(day)),thread:'a'})
function example(){
  return {thread:'a',chats:[{id:'a'}],messages:[msg('Otro mensaje'),msg('Quiero estudiar pero cancelé el curso',14,9),msg('No estudié',14,10)],
    mirror:[{text:'¿Hay una contradicción?',at:+date(15,8),ids:[1,2]},
    {mine:true,at:+date(15,9),quoteAt:+date(15,8),text:'Cambiaron mis circunstancias. Me quedé sin trabajo.',file:{id:'f'}},
    {text:'Entiendo el cambio.',at:+date(15,10)}],mirrorTurn:{pending:0,draft:''}}
}
test('Archivo conserva evidencias, cita, fecha, conclusión y adjunto sin cambiar el chat activo',()=>{
  const s=example()
  s.mirrorTurn.pending=1
  assert.equal(archiveMirror(s),undefined)
  s.mirrorTurn.pending=0
  const id=archiveMirror(s)
  assert.ok(id)
  assert.equal(s.thread,'a')
  assert.equal(s.chats[0].mirror,true)
  assert.equal(threadTitle(s.messages,[3,4,5],s.chats[0].day),'2026-12-15')
  assert.equal(s.messages[4].quote,3)
  assert.equal(s.messages[4].file.id,'f')
  assert.equal(s.messages[5].text,'Entiendo el cambio.')
  assert.equal(s.mirror.length,0)
  assert.ok(!s.mirrorTurn)
  assert.deepEqual(mirrorLines(s.messages,s).map(x=>x.id),[0])
  revise(s,0)
  assert.deepEqual(s.messages[2].ids,[0,1])
  assert.equal(s.messages[3].quote,2)
  for(let i=4;i>=2;i--)revise(s,i)
  assert.equal(resolutions(s).length,0)
  assert.equal(mirrorLines(s.messages).length,2)
})
test('Siete categorías y prioridad de una refutación',()=>{
  const phrases=['Me contradije','Cambié de opinión','Cambiaron las circunstancias','Me entendiste mal','Faltaba contexto','No es una excusa','Ya lo superé']
  assert.deepEqual(phrases.map(classification),resolutionTypes.slice(1))
  assert.equal(classification('No me contradije'),'Contradicción aclarada')
})
test('Chat y Espejo comparten la explicación, descartan hipótesis resueltas y admiten evidencia posterior',async()=>{
  const s=example()
  const row=resolutions(s)[0]
  assert.equal(row.refs.length,4)
  const evidence=evolutionEvidence(s)
  assert.ok(evidence.some(row=>row.tags.includes('Aclaraciones')))
  assert.ok(!evidence.some(row=>row.tags.includes('Lecturas de El Espejo')))
  const used=[],deps=[]
  const ai=contextualAI({run:async(_,p)=>{
    const data=JSON.parse(p.messages[1].content)
    assert.match(data.aclaraciones[0].explicacion,/trabajo/)
    assert.match(p.messages[0].content,/evidencia posterior/)
    return {response:{reply:'Entiendo',resolucion:row.type}}
  }},s,'trabajo',used,deps)
  assert.equal((await debate(ai,s,[])).resolution,row.type)
  assert.ok(deps.includes(s.messages[1].at))
  s.messages.push(msg('Quiero estudiar de nuevo',16))
  assert.ok(mirrorLines(s.messages,s).some(x=>x.id===3))
  const chat={messages:[msg('Quiero estudiar'),{thread:'a',text:'¿No es una contradicción?',at:1},msg('Me entendiste mal',15)]}
  assert.equal(resolutions(chat)[0].type,resolutionTypes[4])
  assert.equal(mirrorLines(chat.messages).length,0)
})
test('Ánimo cronológico propio, corrección del diario y exclusión de voces ajenas',()=>{
  const s=example()
  s.mirror.push({mine:true,text:'Estoy triste',at:+date(15,13),day:'2026-12-15'},{text:'Estoy furiosa',at:+date(15,14)})
  s.messages.push({...msg('Estoy feliz',16),private:true},msg('Mi amiga dijo: «Estoy feliz»',16,9))
  assert.deepEqual(personal(s).map(emotion).filter(Boolean),['triste'])
  s.messages.push({...msg('Me siento mejor',16,10),diary:true,moodOverride:'mejor'})
  assert.equal(selectContext(s,'estado de ánimo').animo.at(-1).estado,'mejor')
  archiveMirror(s)
  assert.equal(personal(s).map(emotion).filter(Boolean).at(-1),'mejor')
})
test('Eventos y fechas, actualización conversacional, importancia y silencio',()=>{
  const s={messages:[msg('El 18 de diciembre tengo una entrevista importante'),msg('Aplazaron mi entrevista para el viernes',15),msg('Ayer tuve una discusión',15)]}
  const rows=events(s,date(16))
  assert.equal(rows[0].status,'Aplazado')
  assert.equal(rows[0].due,'2026-12-18')
  assert.match(rows[0].importance,/importante/)
  assert.equal(rows[1].status,'Pasado')
  s.messages.push(msg('Cancelaron mi entrevista',16))
  assert.equal(events(s,date(16))[0].status,'Cancelado')
  adjustEvent(rows[1],{status:'Silenciado'})
  scope(s,'/api/reflection')
  assert.equal(s.messages[2].excluded,true)
})
test('Seguimiento de El Espejo solo con permiso, después del evento y sin insistencia',()=>{
  const s={messages:[],mirror:[msg('Mañana tengo un examen')],initiative:{morning:false}}
  assert.equal(invitation(s,date(16)),null)
  s.initiative.enabled=true
  assert.equal(invitation(s,date(14)),null)
  assert.equal(invitation(s,date(16,5)),null)
  assert.match(invitation(s,date(16)).text,/Cómo te fue/)
  assert.equal(invitation(s,date(17)),null)
  const row=events(s,date(16))[0]
  adjustEvent(row,{due:'2026-12-19',status:'Aplazado',title:'Prueba',asked:null})
  assert.equal(invitation(s,date(18)),null)
  assert.match(invitation(s,date(20)).text,/Prueba/)
  adjustEvent(row,{status:'Resuelto'})
  assert.equal(invitation(s,date(21)),null)
})
test('Cerrar el tema suspende su seguimiento automático, también el de las fuentes citadas',()=>{
  const s=example()
  s.messages[1].text='Mañana tengo una entrevista'
  s.mirror[1].text='Me preocupa el dinero'
  s.initiative={enabled:true,morning:false}
  archiveMirror(s)
  assert.equal(invitation(s,date(17)),null)
})
test('Un resultado fechado aporta ánimo y se excluye si es privado o carece de fecha',()=>{
  const s={messages:[],decisions:[{id:'1',outcome:'Estoy feliz',outcomeAt:+date(16)},
    {id:'2',outcome:'Estoy triste',private:true,outcomeAt:+date(16)},{outcome:'Estoy cansado'}]}
  assert.deepEqual(selectContext(s,'ánimo').animo,[{fecha:'2026-12-16',estado:'feliz'}])
})
test('La agenda reconoce distintos asuntos personales y omite hipótesis y terceros',()=>{
  const phrases=['Tengo una entrevista','Tengo un examen','Tuve una discusión','Tengo una cita','Tengo una conversación difícil',
    'Me preocupa el dinero','Espero noticias','Tenemos un evento familiar','Me emociona el viaje','Logré un ascenso','Celebramos mi cumpleaños']
  const messages=phrases.map((t,i)=>msg(t,14,i))
  messages.push(msg('Mi hermano tiene una entrevista'),msg('¿Tengo una cita?'),{...msg('Tengo un examen'),private:true})
  assert.deepEqual(events({messages},date(16)).map(r=>r.title),phrases)
})

test('Una aclaración explícita prevalece aunque el modelo deje vacía la categoría y pregunte de nuevo',async()=>{
  const s=example()
  s.mirror.pop()
  const reply=await debate({run:async()=>({response:{reply:'Ahora lo entiendo. ¿Por qué no insististe?',resolucion:''}})},s,[])
  assert.equal(reply.resolution,'Cambio de circunstancias')
  assert.equal(reply.text,'Ahora lo entiendo.')
})

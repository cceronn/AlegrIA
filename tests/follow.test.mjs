import test from 'node:test'
import assert from 'node:assert/strict'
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
test('Siete categorías y prioridad de una refutación',()=>{
  const phrases=['Me contradije','Cambié de opinión','Cambiaron las circunstancias','Me entendiste mal','Faltaba contexto','No es una excusa','Ya lo superé']
  assert.deepEqual(phrases.map(classification),resolutionTypes.slice(1))
  assert.equal(classification('No me contradije'),'Contradicción aclarada')
})
test('Ánimo cronológico propio, corrección del diario y exclusión de voces ajenas',()=>{
  const s=example()
  s.messages.push({mine:true,text:'Estoy triste',at:+date(15,13),day:'2026-12-15'},{text:'Estoy furiosa',at:+date(15,14)})
  s.messages.push({...msg('Estoy feliz',16),private:true},msg('Mi amiga dijo: «Estoy feliz»',16,9))
  assert.deepEqual(personal(s).map(emotion).filter(Boolean),['triste'])
  s.messages.push({...msg('Me siento mejor',16,10),diary:true,moodOverride:'mejor'})
  assert.equal(selectContext(s,'estado de ánimo').animo.at(-1).estado,'mejor')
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

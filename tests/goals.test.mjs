import test from 'node:test'
import assert from 'node:assert/strict'
import {history,evaluate} from '../web/goals.mjs'

const today='2026-12-16'
const msg=(text,day=today)=>({mine:true,text,day,at:Date.parse(day+'T12:00:00Z')})
const start='2026-12-06'
const created=Date.parse(start+'T08:00:00Z')
const step=(title,kind=0)=>({title,kind,created,start})
const goal=()=>({title:'Aprender inglés',created,start,steps:[step('Leer un libro'),step('Aprobar el examen',1),step('Practicar inglés',2)]})
const report=(g,...messages)=>evaluate(g,history(messages,today).facts,today)

test('Sugiere intereses recurrentes con fuentes de distintas semanas',()=>{
  const messages=[msg('Me gustaría aprender inglés.','2026-12-09'),msg('Quiero aprender inglés','2026-12-11'),msg('Sigo pensando en mejorar mi inglés.')]
  const {proposals}=history(messages,today)
  assert.equal(proposals.length,1)
  assert.equal(proposals[0].title,'Aprender inglés')
  assert.equal(proposals[0].weeks.size,2)
  assert.equal(history(messages.slice(1),today).proposals.length,0)
  assert.equal(history([msg('Quiero aprender guitarra','2026-11-12'),msg('Me interesa aprender guitarra')],today).proposals[0].title,'Aprender guitarra')
})
test('Excluye menciones antiguas, privadas, de AlegrIA o negadas',()=>{
  const m=msg('Quiero aprender inglés')
  const past=msg(m.text,'2026-12-01')
  assert.equal(history([past,{...m,excluded:true},{...m,mine:false},msg('No quiero aprender inglés'),msg(m.text,'2026-01-01')],today).proposals.length,0)
})
test('Tareas y subobjetivos pesan igual, los hábitos cuentan una vez por fecha',()=>{
  const g=goal()
  const r=report(g,msg('Leí un libro.'),msg('Hoy practiqué inglés.'),msg('Practiqué inglés'))
  assert.equal(r.percent,50)
  assert.equal(r.steps[0].source.index,0)
  assert.equal(r.steps[2].days.size,1)
  assert.ok(r.steps[2].done)
  assert.equal(report(g,msg('Leí un libro. Aprobé el examen.')).percent,100)
  assert.equal(report(g,msg('Logré aprender inglés')).percent,100)
})
test('No da crédito por intenciones, preguntas, negaciones ni mensajes previos a la creación',()=>{
  const r=report(goal(),msg('No leí un libro'),msg('Quiero leer un libro'),msg('¿Aprobé el examen?'),msg('Leí un libro','2026-12-01'),msg('Hoy no practiqué inglés'),{...msg('Leí un libro'),excluded:true})
  assert.equal(r.percent,0)
  assert.equal(r.steps[2].done,false)
})
test('Respeta correcciones manuales, recalcula al borrar y reinicia el hábito al día siguiente',()=>{
  const g=goal()
  const messages=[msg('Practiqué inglés','2026-12-15'),msg('Leí un libro'),msg('Practiqué inglés')]
  g.steps[2].days={[today]:false}
  g.steps[0].ignoreBefore=messages[1].at
  const r=report(g,...messages)
  assert.equal(r.percent,0)
  assert.equal(r.steps[2].done,false)
  assert.equal(r.steps[2].days.size,1)
  assert.equal(report(g).steps[2].days.size,0)
  g.steps[1].done=today
  assert.equal(report(g).percent,50)
  const next=evaluate(goal(),history(messages,today).facts,'2026-12-17')
  assert.equal(next.steps[2].done,false)
  assert.equal(next.steps[2].days.size,2)
})
test('Recomienda retomar, atender plazos y celebrar avances',()=>{
  const g=goal()
  assert.match(report(g).advice,/10 días/)
  g.due='2026-12-18'
  assert.match(report(g).advice,/2 días/)
  g.steps[0].due='2026-12-15'
  assert.match(report(g).advice,/Pasó la fecha/)
  g.done=today
  assert.match(report(g).advice,/lograste/)
  assert.equal(report({...goal(),steps:[],percent:35}).percent,35)
})

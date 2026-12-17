import test from 'node:test'
import assert from 'node:assert/strict'
import {dayKey,initial,prepareDays,send} from '../web/chat.mjs'
import {invitation,respond,sayGoodbye,agenda} from '../web/initiative.mjs'

const date=(day,hour=9,minute=0)=>new Date(2026,11,day,hour,minute)
function msg(text,day=16,hour=8){
  const at=+date(day,hour)
  return {mine:true,text,day:dayKey(at),at}
}
const setup=()=>({messages:[],profile:{nick:'Ana'},initiative:{enabled:true}})

test('Solo con permiso y dentro del horario, sin duplicar tras recargar',()=>{
  const s=setup()
  assert.equal(invitation(initial(),date(16)),null)
  assert.equal(invitation(s,date(16,6)),null)
  assert.match(invitation(s,date(16)).text,/Buenos días, Ana/)
  const copy=JSON.parse(JSON.stringify(s))
  assert.equal(invitation(copy,date(16,9,15)).kind,'morning')
  assert.deepEqual(copy.invitations.seen,['morning'])
  delete copy.invitations.active
  assert.equal(invitation(copy,date(16,11)),null)
  assert.equal(invitation(copy,date(16,20)).kind,'evening')
  assert.equal(invitation(copy,date(16,22)),null)
  assert.equal(invitation(copy,date(17)).kind,'morning')
})

test('Respeta límites, pausas, borradores, citas y turnos recientes',()=>{
  const s=setup()
  for(const block of [{pending:1},{draft:'hola'},{quote:0},{quietUntil:+date(17)},{messages:[msg('Hola',16,9)]}]){
    assert.equal(invitation({...s,...block},date(16)),null)
  }
  s.messages=[msg('Hoy tengo una entrevista')]
  invitation(s,date(16))
  delete s.invitations.active
  assert.equal(invitation(s,date(16,10)),null)
  assert.equal(invitation(s,date(16,10,30)).kind,'events')
  s.initiative.limit=2
  assert.equal(invitation(s,date(16,21)),null)
})

test('Eventos y compromisos respetan la fecha, la autoría y las exclusiones',()=>{
  assert.equal(agenda([msg('El miércoles tengo una reunión',14)],date(16)).length,1)
  assert.equal(agenda([msg('Pasado mañana tengo una cita',14)],date(15)).length,0)
  assert.equal(agenda([msg('Tengo un examen el 2026-12-16',1)],date(16)).length,1)
  const m=msg('Mañana tengo un examen',15)
  const entries=agenda([m,{...m,excluded:true},{...m,mine:false},msg('Hoy no tengo examen'),msg('Prometí llamar a Ana hoy'),msg('Tengo cita mañana')],date(16))
  assert.deepEqual(entries.map(x=>x.kind),['commitments','events'])
  assert.match(agenda([m],date(17))[0].text,/Cómo te fue/)
  assert.equal(agenda([m],date(18)).length,0)
  const s=setup()
  s.messages=[msg('Prometí llamar a Ana hoy',16,7),msg('Ya llamé a Ana')]
  assert.equal(invitation(s,date(16,13)),null)
})

test('Retoma cambios de rutina de conversación y hábitos sin inferir incumplimiento',()=>{
  const s=setup()
  s.messages=[7,8,9,10].map(day=>msg('Hola',day))
  assert.equal(invitation(s,date(16,14)).kind,'routine')
  const other=setup()
  const days=Object.fromEntries(s.messages.map(m=>[m.day,true]))
  other.goals=[{title:'Cuidarme',start:dayKey(date(5)),steps:[{title:'Caminar',days,kind:2}]}]
  assert.match(invitation(other,date(16,14)).text,/Caminar/)
  other.goals[0].steps[0].days[dayKey(date(15))]=true
  assert.equal(invitation(other,date(16,14)),null)
})

test('Un plazo completado no genera recordatorio',()=>{
  const s=setup()
  s.goals=[{title:'Leer un libro',due:dayKey(date(16)),start:dayKey(date(3)),steps:[]}]
  assert.match(invitation(s,date(16,14)).text,/Leer un libro/)
  s.goals[0].percent=100
  assert.equal(invitation(s,date(16,14)),null)
})

test('Responder lleva la pregunta al hilo de hoy sin abrir un turno del usuario',()=>{
  const s={...setup(),messages:[msg('ayer',15)],pending:0}
  prepareDays(s,dayKey(date(16)))
  assert.ok(s.chooseThread)
  const item=invitation(s,date(16))
  respond(s,item,date(16))
  assert.equal(s.chooseThread,false)
  assert.equal(s.messages.at(-1).thread,s.thread)
  assert.equal(s.messages.at(-1).text,item.text)
  assert.equal(s.pending,0)
  assert.equal(invitation(s,date(16)),null)
})

test('Una despedida clara cierra el turno y silencia incluso al recargar',()=>{
  const s=initial()
  s.initiative={enabled:true}
  s.draft='Gracias por todo, ¡hasta mañana! 👋'
  send(s)
  assert.ok(sayGoodbye(s,date(16,21)))
  assert.equal(s.pending,0)
  assert.equal(s.askAt,null)
  assert.doesNotMatch(s.messages.at(-1).text,/\?/)
  assert.equal(s.quietUntil,+date(17,7))
  assert.equal(invitation(JSON.parse(JSON.stringify(s)),date(16,21,40)),null)
  for(const draft of ['Buenas noches','Me dijo adiós','Hasta mañana tengo plazo','¿Nos vemos?']){
    const other=initial()
    other.draft=draft
    send(other)
    assert.equal(sayGoodbye(other,date(16,21)),false)
  }
})

const casual=()=>({...setup(),initiative:{enabled:true,casual:true,morning:false,evening:false,events:false,commitments:false,routine:false}})

test('Estrena temas con una sola pregunta, rota entre categorías y recuerda qué mostró',()=>{
  let s=casual()
  const keys=new Set(), families=new Set()
  for(let day=10;day<16;day++){
    const now=date(day,16)
    const item=invitation(s,now)
    assert.equal(item.kind,'casual')
    assert.equal((item.text.match(/\?/g)||[]).length,1)
    assert.ok(!keys.has(item.key))
    families.add(item.topic)
    keys.add(item.key)
    s=JSON.parse(JSON.stringify(s))
    assert.equal(invitation(s,date(day,16,20)).key,item.key)
    respond(s,item,now)
    assert.equal(invitation(s,date(day,19)),null)
  }
  assert.ok(families.size>=4)
})

test('Personaliza con gustos propios y omite lo reciente, lo privado y lo que se pidió dejar',()=>{
  const s=casual()
  s.initiative.personal=true
  s.messages=[msg('Me encanta cocinar',10)]
  assert.equal(invitation(structuredClone(s),date(16,16)).topic,'food')
  s.messages.push(msg('Ayer hice una receta de mi abuela',15))
  assert.notEqual(invitation(structuredClone(s),date(16,16)).topic,'food')
  s.messages=[{...msg('Me encanta cocinar',10),thread:'secreto'}]
  s.chats=[{id:'secreto',private:true}]
  assert.equal(invitation(structuredClone(s),date(16,16)).topic,'music')
  s.messages.push({text:'¿Qué canción te gustaría volver a escuchar?',at:+date(15,12),conversationFeedback:'closed'})
  assert.notEqual(invitation(structuredClone(s),date(16,16)).topic,'music')
  delete s.messages.at(-1).conversationFeedback
  s.messages.push(msg('Prefiero no',15,13))
  assert.notEqual(invitation(structuredClone(s),date(16,16)).topic,'music')
  s.messages.pop()
  assert.equal(invitation(s,date(16,16)).topic,'music')
})

test('La intensidad, el ánimo, la disponibilidad y los otros turnos cambian cuándo propone conversar',()=>{
  const s=casual()
  s.messages=[msg('Estuve leyendo',16,15)]
  s.initiative.intensity='gentle'
  assert.equal(invitation(s,date(16,15,50)),null)
  s.initiative.intensity='lively'
  assert.ok(invitation(structuredClone(s),date(16,15,50)))
  for(const text of ['Estoy muy triste.','Estoy ocupado.','No puedo hablar ahora.']){
    assert.equal(invitation({...s,messages:[msg(text,16,14)]},date(16,16)),null)
  }
  for(const other of [{pending:1},{draft:'Sigo escribiendo'},{quote:0}]){
    assert.equal(invitation({...s,thread:'a',chats:[{id:'a'},{id:'b',...other}]},date(16,16)),null)
  }
  s.initiative.evening=true
  const first=invitation(s,date(16,18,30))
  assert.equal(first.kind,'casual')
  s.invitations.skippedAt=s.invitations.at
  delete s.invitations.active
  assert.equal(invitation(s,date(16,20)),null)
  assert.equal(invitation(s,date(16,21,30)).kind,'evening')
})

test('Retoma un tema explícitamente aplazado, conserva una pausa y deja de sugerirlo tras resolverse',()=>{
  const s=casual()
  s.initiative.revisit=true
  s.messages=[msg('Ayer vi una película muy buena',14),msg('Luego te cuento',14,9),msg('El día está soleado',15)]
  s.quietUntil=+date(16,14)
  assert.equal(invitation(s,date(16,13)),null)
  const item=invitation(structuredClone(s),date(16,15))
  assert.equal(item.kind,'revisit')
  assert.match(item.text,/cine, series y libros/)
  assert.deepEqual(item.dependencies,[s.messages[1].at,s.messages[0].at])
  s.messages.push(msg('Ya te conté cómo terminó',16,12))
  assert.equal(invitation(s,date(16,15)).kind,'casual')
})

test('Si queda una sola invitación diaria, el evento que venció durante el descanso tiene prioridad',()=>{
  const s=setup()
  s.initiative.limit=1
  s.messages=[msg('Mañana tengo una entrevista',14)]
  s.quietUntil=+date(16,7)
  assert.equal(invitation(s,date(16,6,45)),null)
  const item=invitation(s,date(16,9))
  assert.equal(item.kind,'events')
  assert.match(item.text,/Cómo te fue/)
  respond(s,item,date(16,9))
  assert.equal(invitation(s,date(16,11)),null)
})

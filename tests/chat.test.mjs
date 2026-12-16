import test from 'node:test'
import assert from 'node:assert/strict'
import {initial, send, finish, insights, restartPrompt, waitTime, defer} from '../web/chat.mjs'

test('Tres mensajes con cita, recarga y doble cierre generan una respuesta', () => {
  const chat = initial()
  chat.quote = 0
  for (const text of ['Uno','Dos','Tres']) {
    chat.draft = text
    send(chat)
  }
  const restored = JSON.parse(JSON.stringify(chat))
  assert.equal(restored.pending, 3)
  assert.equal(restored.messages[1].quote, 0)
  assert.equal(restored.messages[2].quote, null)
  finish(restored)
  finish(restored)
  assert.equal(restored.messages.length, 5)
  assert.equal(restored.pending, 0)
})

test('Ignora espacios y conserva el borrador al intentar cerrar', () => {
  const chat = initial()
  chat.draft = ' '
  send(chat)
  assert.equal(chat.pending, 0)
  chat.draft = 'Hola'
  send(chat)
  chat.draft = 'Otro'
  finish(chat)
  assert.equal(chat.pending, 1)
  assert.equal(chat.draft, 'Otro')
})

test('El aviso respeta los 5 y 30 segundos y la segunda negativa hasta cerrar el turno',()=>{
  const chat = initial()
  assert.equal(waitTime(chat),null)
  chat.draft = 'Hola'
  send(chat)
  restartPrompt(chat,1000)
  assert.equal(waitTime(chat,5999),1)
  assert.equal(waitTime(chat,6000),0)
  defer(chat,6000)
  assert.equal(waitTime(chat,35999),1)
  assert.equal(waitTime(chat,36000),0)
  chat.draft = 'Algo más'
  assert.equal(waitTime(chat,36000),null)
  send(chat)
  restartPrompt(chat,40000)
  assert.equal(waitTime(chat,40000),30000)
  defer(chat,70000)
  chat.draft = 'Otra cosa'
  send(chat)
  assert.equal(waitTime(structuredClone(chat),999999),null)
  finish(chat)
  assert.equal(waitTime(chat),null)
  chat.draft = 'Nuevo turno'
  send(chat)
  assert.equal(chat.deferrals,0)
  assert.equal(waitTime(chat,chat.askAt-5000),5000)
})

test('El resumen conserva las fuentes y no asigna fechas a mensajes anteriores',()=>{
  const now = new Date(2026,11,16,13)
  const at = +now
  const messages = [
    {text:'Estoy feliz',mine:true},
    {text:'Estoy mal',at},
    {text:'No estoy contento',at,mine:true},
    {text:'Soy una persona creativa. Mi prioridad es estudiar.',mine:true,at},
    {text:'Me siento triste',mine:true,at:at-86400000}
  ]
  const first = insights(messages,now)
  assert.equal(first.days[6].mood,undefined)
  assert.equal(first.days[6].count,2)
  assert.equal(first.days[5].mood.label,'triste')
  assert.deepEqual(first.traits,[['creativa',3]])
  assert.equal(first.important.index,3)
  messages.push({text:'Hoy me siento muy bien. Ya no soy creativa.',mine:true,at})
  const next = insights(messages,now)
  assert.deepEqual(next.days[6].mood,{label:'bien',index:5})
  assert.deepEqual(next.traits,[])
})

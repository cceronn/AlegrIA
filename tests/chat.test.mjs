import test from 'node:test'
import assert from 'node:assert/strict'
import {initial, send, finish, insights, restartPrompt, waitTime, defer, dayKey, prepareChats, newChat, switchChat, revise} from '../web/chat.mjs'

test('La numeración diaria sobrevive al borrado y a una recarga con Chats vacío',()=>{
  const today=dayKey(Date.now())
  const state={...initial(),messages:[],chats:[{id:'b',day:today},{id:'a',day:today},{id:'old',day:'2000-01-01'}],thread:'b'}
  prepareChats(state)
  assert.deepEqual(state.chats.map(c=>c.number),[2,1,1])
  state.chats=[]
  switchChat(state,null)
  const restored=JSON.parse(JSON.stringify(state))
  prepareChats(restored)
  assert.equal(restored.thread,null)
  assert.deepEqual(restored.chats,[])
  newChat(restored)
  assert.equal(restored.chats[0].number,3)
})

test('Cada respuesta conserva su cita al recargar y al borrar o mover la fuente',()=>{
  const state=initial()
  prepareChats(state)
  for(const draft of ['¿Cómo estás?','¿Qué estudiaste?']){
    state.draft=draft
    send(state)
  }
  finish(state,'',{replies:[{text:'Bien, gracias.',quote:1},{text:'Estudié Psicología.',quote:2}]})
  const restored=JSON.parse(JSON.stringify(state))
  assert.deepEqual(restored.messages.slice(-2).map(m=>m.quote),[1,2])
  assert.equal(restored.pending,0)
  revise(restored,1)
  assert.deepEqual(restored.messages.slice(-2).map(m=>m.quote),[null,1])
})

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

test('Cada envío reinicia los cinco segundos incluso después de aplazar',()=>{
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
  assert.equal(waitTime(chat,40000),5000)
  defer(chat,70000)
  chat.draft = 'Otra cosa'
  send(chat)
  assert.equal(waitTime(structuredClone(chat),chat.askAt-5000),5000)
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

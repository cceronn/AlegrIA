import test from 'node:test'
import assert from 'node:assert/strict'
import {initial, send, finish} from '../web/chat.mjs'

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

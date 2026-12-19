import test from 'node:test'
import assert from 'node:assert/strict'
import {notificationSummary} from '../web/notification-summary.mjs'

test('Conserva avisos breves y normaliza espacios',()=>{
  assert.equal(notificationSummary(' Buenos días.\n ¿Cómo estás? '),'Buenos días. ¿Cómo estás?')
  assert.equal(notificationSummary(null),'')
})

test('Resume avisos largos en una oración o en un límite de palabra',()=>{
  const sentence='Me contaste que mañana tienes una reunión importante.'
  assert.equal(notificationSummary(sentence+' '+ 'Podemos prepararla juntos. '.repeat(8)),sentence)
  const summary=notificationSummary('Recordatorio para revisar el proyecto '.repeat(8))
  assert.ok(summary.length<=153)
  assert.ok(summary.endsWith('…'))
})

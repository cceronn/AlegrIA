import test from 'node:test'
import assert from 'node:assert/strict'
import {mirrorLines,analyzeMirror} from '../web/mirror.mjs'
const m={mine:true,at:1,text:'hola'}
test('El espejo limita el contexto y preserva índices sin mensajes excluidos',()=>{
  const lines=mirrorLines([...Array(81).fill(m),{...m,excluded:true},{...m,mine:false},{...m,text:'📎 archivo'},{...m,text:'a'.repeat(500)}])
  assert.equal(lines.length,80)
  assert.equal(lines[0].id,2)
  assert.equal(lines.at(-1).id,84)
  assert.equal(lines.at(-1).texto.length,400)
})
test('El espejo descarta fuentes inventadas, duplicadas y recurrencias de un solo día',async()=>{
  const lines=mirrorLines([m,m,{...m,at:86400001}])
  const item=(fuentes,tipo='Patrón')=>({fuentes,tipo,lectura:'Algo cambió',pregunta:'¿Qué pasó?'})
  const ai={run:async()=>({response:{hallazgos:[item([0,1]),item([1,9]),item([2,2]),item([2,0]),item([0,1],'Avance')]}})}
  const {items}=await analyzeMirror(ai,lines)
  assert.deepEqual(items.map(i=>i.ids),[[0,2],[0,1]])
})

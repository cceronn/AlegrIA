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

import {debate,mirrorContext} from '../web/mirror.mjs'
import {revise} from '../web/chat.mjs'
test('El espejo debate el tema activo con sus dos fuentes y guarda la corrección al revisar la fuente',async()=>{
  const s={messages:[m,m,m],pending:0,mirror:[{text:'otro tema',at:1},{ids:[1,2],text:'¿Qué pasó?',at:2},{mine:true,text:'Cambié el plan',at:3}]}
  const ai={run:async(_,input)=>{
    const data=JSON.parse(input.messages[1].content)
    assert.equal(data.fuentes.length,2)
    assert.deepEqual(data.hilo.map(t=>t.texto),['¿Qué pasó?','Cambié el plan'])
    return {response:'Entendido'}
  }}
  const reply=await debate(ai,s,[])
  s.mirror.push({...reply,at:4})
  assert.equal(mirrorContext(s).at(-1).autor,'AlegrIA')
  revise(s,0,null)
  assert.deepEqual(s.mirror[1].ids,[0,1])
  revise(s,1,'corregido')
  assert.deepEqual(s.mirror.map(t=>t.text),['otro tema','Cambié el plan'])
})

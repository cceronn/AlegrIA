import test from 'node:test'
import assert from 'node:assert/strict'
import {recall} from '../memory.mjs'

const message=text=>({mine:true,text,day:'2026-10-02',thread:'anterior'})
test('Recupera antecedentes de otros temas sin duplicar el contexto',()=>{
  const past=['Mi hermana es Luz','Gané el torneo','Perdí mi empleo','Me gusta leer',
    'Me da miedo volar','Decidí estudiar','Gracias a eso conseguí trabajo',
    'Prometí llamar a Luz','Ya cumplí la promesa','Antes era tímido, ahora soy sociable']
  const messages=[...past.map(message),{...message('Mi amigo secreto'),excluded:true},
    {text:'Mi amigo inventado'},message('Hoy tengo que caminar')]
  const lines=[{i:12,role:'persona',text:messages[12].text}]
  assert.deepEqual(recall(messages,lines).map(m=>m.text),past)
  assert.deepEqual(recall([],[]),[])
})

test('Prioriza el tema consultado, conserva correcciones y limita el contexto',()=>{
  const messages=['Me gusta el café','Ya no me gusta el café',
    ...Array.from({length:80},(_,i)=>'Me gusta el libro '+i)].map(message)
  const result=recall(messages,[{i:82,role:'persona',text:'¿Y el cafe?'}])
  assert.equal(result.length,12)
  assert.deepEqual(result.slice(0,2).map(m=>m.i),[0,1])
})

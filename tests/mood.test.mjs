import test from 'node:test'
import assert from 'node:assert/strict'
import {dailyMood,moodLevel,moodBands} from '../web/mood.mjs'
import {removeRetiredFeatures} from '../web/migrations.mjs'

const at=t=>Date.parse('2026-12-19T'+t+':00-05:00')
const msg=(text,t)=>({mine:true,text,at:at(t),day:'2026-12-19',thread:'a'})
test('Las cinco bandas corresponden a los estados del calendario',()=>{
  for(const [label,level] of [['triste',1],['frustrado',1],['agotado',1],['desanimado',2],['estresado',2],
    ['irritable',2],['cansado',2],['neutral',3],['tranquilo',3],['contento',4],['cómodo',4],['feliz',5],
    ['motivado',5],['entusiasmado',5]])assert.equal(moodLevel(label),level)
  assert.equal(moodBands.length,5)
  assert.equal(moodLevel('sin información'),undefined)
})
test('Inicio y calendario eligen el ánimo más reciente del día',()=>{
  const s={messages:[msg('Estoy triste','08:00'),msg('Me siento feliz','15:00')],
    moodDays:{'2026-12-19':{at:at('10:00'),label:'cansado',level:2}}}
  assert.equal(dailyMood(s,'2026-12-19').band,5)
  s.messages.pop()
  assert.equal(dailyMood(s,'2026-12-19').band,2)
  assert.equal(dailyMood(s,'2026-12-18'),undefined)
  s.messages[0].moodOverride='feliz'
  s.messages[0].at=at('16:00')
  assert.equal(dailyMood(s,'2026-12-19').band,5)
})
test('La migración retira funciones antiguas y conserva chats ordinarios y sus citas',()=>{
  const s={messages:[msg('Estoy feliz','08:00'),{text:'Antiguo',fromMirror:true,thread:'old'},
    {...msg('Continuación','15:00'),quote:0,ids:[0,1]}],chats:[{id:'a'},{id:'old',mirror:true}],
    thread:'a',mirror:[],goals:[{title:'Antiguo'}]}
  assert.equal(removeRetiredFeatures(s),true)
  assert.equal(s.messages.length,2)
  assert.deepEqual(s.messages[1].ids,[0])
  assert.equal(s.messages[1].quote,0)
  assert.equal(s.chats.length,1)
  assert.ok(!('goals' in s)&&!('mirror' in s))
  assert.equal(removeRetiredFeatures(s),false)
})

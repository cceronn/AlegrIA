import {invalidate} from './knowledge.mjs'
import {revise} from './chat.mjs'
import {forgetAnalyses} from './decisions.mjs'

export function removeRetiredFeatures(s){
  let changed=false
  const retired=new Set((s.chats||[]).filter(c=>c.mirror).map(c=>c.id))
  for(let i=s.messages.length-1;i>=0;i--){
    const m=s.messages[i]
    if(m.fromMirror||retired.has(m.thread)){
      revise(s,i)
      forgetAnalyses(s,{message:i,removed:true})
      changed=true
    }
  }
  if(s.mirror?.length){invalidate(s,s.mirror);changed=true}
  if(retired.size){
    s.chats=s.chats.filter(c=>!retired.has(c.id))
    if(retired.has(s.thread)){s.thread=s.chats[0]?.id??null;s.pending=0;s.draft='';s.quote=null;s.chooseThread=false}
    changed=true
  }
  for(const key of ['mirror','mirrorTurn','goals','dismissedGoals'])if(key in s){delete s[key];changed=true}
  if(changed){delete s.insights;delete s.moodDays;delete s.reflection}
  return changed
}

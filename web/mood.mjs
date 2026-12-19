import {emotion,moodSources} from './follow.mjs'
import {corrected} from './knowledge.mjs'
import {fold} from './chat.mjs'

const colombia=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Bogota'})
export const moodBands=[
  {label:'Muy mal',states:'Triste, frustrado, agotado',color:'#b42332'},
  {label:'Mal',states:'Desanimado, estresado, irritable, cansado',color:'#d76a45'},
  {label:'Regular',states:'Neutral, tranquilo',color:'#b18a31'},
  {label:'Bien',states:'Contento, cómodo, tranquilo',color:'#52966a'},
  {label:'Muy bien',states:'Feliz, motivado, entusiasmado',color:'#237a43'}
]
export function moodLevel(label,level){
  const text=fold(label||'')
  const groups=[
    /\b(trist\w*|frustr\w*|agot\w*|muy mal|desesper\w*|deprim\w*)\b/,
    /\b(desanim\w*|estres\w*|irrit\w*|cansad\w*|ansios\w*|preocup\w*|mal)\b/,
    /\b(neutral\w*|regular|tranquil\w*|calma)\b/,
    /\b(content\w*|comod\w*|bien|alegr\w*)\b/,
    /\b(feliz\w*|motivad\w*|entusias\w*|emocionad\w*|muy bien)\b/
  ]
  if(/\bmuy bien\b/.test(text))return 5
  if(/\bmuy mal\b/.test(text))return 1
  const matches=groups.map((rx,i)=>rx.test(text)?i+1:0).filter(Boolean)
  if(matches.length===1&&matches[0]===3&&[3,4].includes(level)&&/tranquil/.test(text))return level
  if(matches.length===1)return matches[0]
  if(Number.isInteger(level)&&level>=1&&level<=5)return level
  return matches.at(-1)
}
export function dailyMood(s,day,cached,list=[]){
  const explicit=moodSources(s).findLast(m=>colombia.format(m.at)===day)
  const snapshot=s.moodDays?.[day]
  const candidates=[]
  if(snapshot?.label)candidates.push(snapshot)
  if(cached?.labels?.length&&list.length){
    const at=list.at(-1)[0]
    if(colombia.format(at)===day)candidates.push({at,label:cached.labels.join(' · '),level:cached.level,description:cached.description})
  }
  if(explicit)candidates.push({at:explicit.at,label:emotion(explicit),level:explicit.feeling?.level,
    description:'«'+corrected(explicit).slice(0,120)+'»',override:explicit.moodOverride})
  candidates.sort((a,b)=>a.at-b.at||Number(!!a.override)-Number(!!b.override))
  const result=candidates.at(-1)
  if(!result)return
  return {...result,band:moodLevel(result.label,result.level)}
}

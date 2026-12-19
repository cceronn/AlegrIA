import {evolutionEvidence} from './evolution-data.mjs'

const colombia=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Bogota'})
export const bogotaDay=at=>colombia.format(at)

// Conserva solo una firma del conjunto analizado. Una corrección invalida sus conclusiones.
export function signature(rows){
  let hash=2166136261
  for(const row of rows)for(const ch of JSON.stringify(row))hash=Math.imul(hash^ch.codePointAt(0),16777619)
  return hash>>>0
}
export function insightPlan(s,now=Date.now()){
  const day=bogotaDay(now),all=[]
  const rows=evolutionEvidence(s,{today:day,inputsForReview:all})
  for(const r of rows)if(!r.m&&r.at&&r.at<=now&&(r.decision||r.goal||r.field))
    all.push([r.at,r.source,r.text])
  all.sort((a,b)=>a[0]-b[0])
  const today=all.filter(([at])=>bogotaDay(at)===day)
  function check(key,list,delay){
    const previous=s.insights?.[key]
    const cached=previous&&previous.count<=list.length&&previous.hash===signature(list.slice(0,previous.count))?previous:null
    const due=list.length>0&&(!cached||cached.count<list.length&&now-cached.at>=delay)
    return {cached,due,list,stamp:{at:now,count:list.length,hash:signature(list)}}
  }
  return {mood:check('mood',today,300000),traits:{...check('traits',all,86400000),due:false}}
}

export function transcript(messages,title,name){
  let day='',out='Conversación: '+title
  for(const m of messages){
    const date=m.at?new Date(m.at):null
    const label=date?.toLocaleDateString('es-CO',{dateStyle:'long'})||'Sin fecha'
    if(label!==day){day=label;out+='\n\n'+day}
    const time=date?.toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'})||'Sin hora'
    out+='\n\n['+time+'] '+(m.mine?name:'AlegrIA')+':\n'+m.text
    if(m.file&&!m.text.includes('📎 '+m.file.name))out+='\n📎 '+m.file.name
  }
  return out
}

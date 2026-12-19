import {corrected} from './knowledge.mjs'
import {protectedSources} from './follow.mjs'
import {signature,bogotaDay} from './insights.mjs'
import {relationshipIndex,relationshipBlocked} from './relationships.mjs'

export function profileRecords(s,until=Infinity){
  const blocked=protectedSources(s)
  const relationships=relationshipIndex(s)
  const hidden=new Set((s.chats||[]).filter(c=>c.private).map(c=>c.id))
  return (s.messages||[]).flatMap((m,i)=>{
    if(!m.mine||m.private||m.excluded||m.relForgotten||m.open||m.fromMirror||blocked.has(m)||
      relationshipBlocked(relationships,m,'evolution')||hidden.has(m.thread)||
      Object.values(m.follow||{}).some(row=>row.status==='Silenciado')||
      !Number.isFinite(m.at)||m.at>=until||!corrected(m).trim())return []
    const text=corrected(m).trim()
    return Array.from({length:Math.ceil(text.length/1600)},(_,part)=>({
      id:(i+1)*10000+part,at:m.at,text:text.slice(part*1600,(part+1)*1600)
    }))
  }).sort((a,b)=>a.at-b.at||a.id-b.id)
}
export const profileMessageIndex=id=>Math.floor(id/10000)-1
export function validProfile(saved,records){
  return saved&&Number.isInteger(saved.count)&&saved.count>=0&&saved.count<=records.length&&
    saved.hash===signature(records.slice(0,saved.count))?saved:null
}
export function profileBatch(saved,records,size=24){
  const previous=validProfile(saved,records)
  const start=previous?.count||0
  return {previous,rows:records.slice(start,start+size),end:Math.min(start+size,records.length),total:records.length}
}
export function colombiaMidnight(now){
  return Date.parse(bogotaDay(now)+'T00:00:00-05:00')
}

import {dayKey,fold,mood} from './chat.mjs'
import {corrected} from './knowledge.mjs'

export function personal(s){
  const privateIds=new Set(s.chats?.filter(c=>c.private).map(c=>c.id))
  return [...s.messages,...(s.mirror||[])].filter(m=>m.mine&&!m.private&&!privateIds.has(m.thread)&&!m.excluded&&!m.relForgotten&&!m.open&&m.at)
    .sort((a,b)=>a.at-b.at)
}

export function moodSources(s){
  const results=(s.decisions||[]).filter(d=>d.outcome&&d.outcomeAt&&!d.excluded&&!d.private)
    .map(d=>({decision:d.id,text:d.outcome,at:d.outcomeAt,day:dayKey(d.outcomeAt)}))
  return [...personal(s),...results].filter(m=>!m.file&&
    !Object.values(m.follow||{}).some(row=>row.status==='Silenciado')&&emotion(m)).sort((a,b)=>a.at-b.at)
}

export function emotion(m){
  if(m.private||m.excluded||m.mine===false)return
  const text=corrected(m).trim()
  if(m.moodOverride)return m.moodOverride
  if(/["«“]|(?:dijo|dice|escribió|contó)\s*:/i.test(text))return
  const direct=text.split(/(?<=[.!])\s+|\n/).map(t=>t.trim().match(mood)?.[1]).filter(Boolean).at(-1)
  if(direct)return direct
  if(m.feeling?.label)return m.feeling.label
  if(/["«“]|\b(dijo|dice|ella|el esta|mi amiga|mi amigo|me conto|se siente|alegria dijo)\b/.test(fold(text)))return
  if(/\b(me siento|estoy|ando|me preocupa|me alegra|me entristece|tengo miedo|me da|me emociona|me asusta|me frustra|me duele)\b/.test(fold(text)))
    return (/^me preocupa /i.test(text)?'preocupación':/^me alegra /i.test(text)?'alegría':undefined)
}

export const resolutionTypes=['','Contradicción real','Cambio de opinión','Cambio de circunstancias','Error de interpretación de AlegrIA','Información incompleta','Contradicción aclarada','Problema reconocido y superado']
export const resolutionPrompt=' En resolucion clasifica únicamente si el último turno de la persona explica, reconoce o refuta una aparente contradicción. Usa cadena vacía si no aplica. No deduzcas una contradicción real sin reconocimiento explícito. '
export function classification(text){
  const t=fold(text)
  if(/ya (lo |la )?(supere|resolvi)|problema superado|lo reconoci y/.test(t))return 'Problema reconocido y superado'
  if(/cambie de (opinion|idea|parecer)|cambio de opinion|ya no pienso igual/.test(t))return 'Cambio de opinión'
  if(/cambiaron (mis |las )?(circunstancias|condiciones|planes)|cambio (mi |la )?situacion|cambie el plan|cambio de circunstancias|ahora tengo que|me quede sin trabajo/.test(t))return 'Cambio de circunstancias'
  if(/malinterpret|entendiste mal|interpretaste mal|no (quise|queria) decir|eso no fue lo que|te equivocas|te equivocaste/.test(t))return 'Error de interpretación de AlegrIA'
  if(/falt(a|aba) (informacion|contexto)|no te (habia )?(dije|contado)|informacion incompleta/.test(t))return 'Información incompleta'
  if(/no (es|hay|fue|era) (una )?(contradiccion|excusa)|te aclaro|aclaro que|no me contradije|contradiccion aclarada/.test(t))return 'Contradicción aclarada'
  if(/me contradije|si (es|hay) una contradiccion|reconozco (la|que me) contradic/.test(t))return 'Contradicción real'
}

// Las explicaciones y los vínculos se reconstruyen desde las fuentes vigentes.
export function resolutions(s){
  const rows=[],threads=new Map()
  for(const m of [...s.messages,...(s.mirror||[])]){
    if(m.private||m.excluded||m.relForgotten)continue
    const key=(s.mirror||[]).includes(m)?'mirror':m.thread||'original'
    const history=threads.get(key)||[]
    threads.set(key,history)
    const text=corrected(m)
    if(m.mine){
      const type=classification(text)||(resolutionTypes.includes(m.resolution)&&m.resolution)
      const cited=s.messages[m.quote]||history.find(x=>m.quoteAt&&x.at===m.quoteAt)
      const prompt=cited||history.findLast(x=>!x.mine)
      const opening=history.findLast(x=>x.ids?.length||x.evidence?.length)
      if(type||prompt&&/contradic|no cuadra|excusa|incoheren/i.test(prompt.text)&&/^(porque |es que |pero |no[, ]|en realidad|lo que paso|lo hice porque)/i.test(text)){
        const refs=new Set([m,prompt,opening,...(opening?.ids||[]).map(i=>s.messages[i])])
        const terms=keywords(text+' '+(prompt?.text||''))
        for(const x of history.filter(x=>x.mine&&related(x.text,terms)).slice(-4))refs.add(x)
        if(!opening&&!cited&&prompt&&/contradic|excusa|cuadra|incoheren/i.test(prompt.text))for(const x of history.filter(x=>x.mine).slice(-2))refs.add(x)
        rows.push({type:type||'Contradicción aclarada',m,refs:[...refs].filter(x=>x&&!x.private&&!x.excluded&&!x.relForgotten)})
      }
    }
    history.push(m)
  }
  return rows.sort((a,b)=>a.m.at-b.m.at)
}
const keywords=text=>new Set((fold(text).match(/[a-z]{5,}/g)||[]).filter(w=>!['porque','cuando','estoy','tengo','quiero','ahora','sobre','antes','hacer','puedo','hablar','mucho','tiene','dijiste','entonces'].includes(w)))
const related=(text,set)=>[...keywords(text)].some(w=>set.has(w))
export function protectedSources(s){
  const blocked=new Set()
  for(const m of s.messages)if(m.fromMirror){
    blocked.add(m)
    for(const i of m.ids||[])blocked.add(s.messages[i])
  }
  for(const row of resolutions(s))if(row.type!=='Contradicción real'){
    for(const ref of row.refs)blocked.add(ref)
    const terms=keywords(row.refs.map(x=>corrected(x)).join(' '))
    for(const x of s.messages)if(x.at<=row.m.at&&related(corrected(x),terms))blocked.add(x)
  }
  return blocked
}

const eventName=/\b(entrevista|examen|parcial|discusion|discuti|pelea|cita|conversacion dificil|hablar con|dinero|deuda|arriendo|plata|economia|noticias?|resultados?|reunion|presentacion|viaje|graduacion|cirugia|audicion|competencia|cumpleanos|boda|evento familiar|fiesta|celebracion|celebrar|celebro|logre|gane|me gradue|me emociona|aniversario|consegui|ascenso|celebramos|preocupacion economica|finanzas|sueldo)\b/
const weekdays=['domingo','lunes','martes','miercoles','jueves','viernes','sabado']
function dateOf(m,t){
  const iso=t.match(/\d{4}-\d\d-\d\d/)?.[0]
  if(iso)return iso
  const d=new Date((m.day&&/^\d{4}-/.test(m.day)?m.day:dayKey(m.at))+'T12:00:00')
  const months='enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ')
  const named=t.match(/\b(\d{1,2}) de ([a-z]+)(?: de (\d{4}))?/)
  if(named&&months.includes(named[2])){
    const date=new Date(d.getFullYear(),months.indexOf(named[2]),Number(named[1]),12)
    if(named[3])date.setFullYear(Number(named[3]))
    else if(date<d&&!/tuve|pasado|ayer/.test(t))date.setFullYear(date.getFullYear()+1)
    return dayKey(date)
  }
  const relative=t.match(/en (\d+) dias?/)
  if(relative){d.setDate(d.getDate()+Number(relative[1]));return dayKey(d)}
  t=t.replace(/(?:por la|en la|esta) manana/g,'')
  const weekday=weekdays.findIndex(w=>t.includes(w))
  const offset=t.includes('pasado manana')?2:t.includes('manana')?1:t.includes('ayer')?-1:
    weekday>=0?(weekday-d.getDay()+7)%7||(+t.includes('proximo')*7):0
  d.setDate(d.getDate()+offset)
  return dayKey(d)
}
export function events(s,now=new Date(),today=dayKey(now)){
  const rows=[]
  for(const m of personal(s)){
    if(m.at>+now)continue
    const parts=corrected(m).split(/[.!;\n]/)
    parts.forEach((line,pos)=>{
      const t=fold(line.trim()),kind=t.match(eventName)?.[0]
      if(!kind||/[?¿"«]/.test(t)||/\b(no tengo|no hay|mi (amig[oa]|herman[oa]|madre|padre) (tiene|tuvo)|dijo|dice)\b/.test(t))return
      const status=/cancel|suspend/.test(t)?'Cancelado':/aplaz|pospus|pospuesto|reprogram/.test(t)?'Aplazado':
        /resuelt|resolvi|me fue|ya paso|termine|recibi|aprobe|supere/.test(t)?'Resuelto':null
      if(!status&&!/\b(tengo|tuve|voy|tendre|es|sera|mi|me|estoy|debo|espero|pendiente|discuti|celebro|logre|gane|manana|hoy|ayer|celebramos|tenemos|consegui|preocupa|esperando|pendientes)\b/.test(t))return
      const prior=rows.findLast(r=>r.kind===kind)
      if(prior&&status&&prior.status!=='Silenciado'){
        if(prior.manual&&(!prior.changedAt||prior.changedAt>=m.at))return
        prior.status=status
        if(status==='Aplazado')prior.due=/ de |manana|\d{4}-|lunes|martes|miercoles|jueves|viernes|sabado|domingo/.test(t)?dateOf(m,t):''
        prior.update=m
        return
      }
      const past=/\b(tuve|discuti|logre|gane|consegui|me gradue|ayer|fui)\b/.test(t)
      const key=m.at+'-'+pos
      const row={key,m,pos,kind,title:line.trim().slice(0,180),due:dateOf(m,t),status,
        importance:/importante|preocupa|emociona|nervios|ilusion|mucho|decisiv/.test(fold(corrected(m)))?corrected(m).slice(0,220):'Sin indicar',
        ...m.follow?.[pos]}
      if(status==='Aplazado'&&!row.manual&&!/ de |manana|\d{4}-|lunes|martes|miercoles|jueves|viernes|sabado|domingo/.test(t))row.due=''
      if(!row.status)row.status=row.due>today?'Futuro':row.due<today||past?'Pasado':'Hoy'
      if(!status&&prior&&prior.due===row.due&&(prior.title===row.title||prior.status==='Silenciado'))return
      rows.push(row)
    })
  }
  return rows
}
export function adjustEvent(row,changes){
  const follow=row.m.follow??={}
  follow[row.pos]={...follow[row.pos],...changes,...("status" in changes?{manual:true,changedAt:Date.now()}:{})}
}

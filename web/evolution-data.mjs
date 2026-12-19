import {dayKey,fold,trait} from './chat.mjs'
import {compassActivity,compassFields,compassRecords} from './compass.mjs'
import {conversationSignals,topicBlocked} from './conversation.mjs'
import {emotion,events,protectedSources,resolutions} from './follow.mjs'
import {evaluate,history} from './goals.mjs'
import {corrected,knowledge,sentences} from './knowledge.mjs'
import {lessons} from './learning.mjs'
import {decisionText,goalText,relationshipBlocked,relationshipIndex} from './relationships.mjs'

export const areas={
  personality:'Personalidad',emotional:'Madurez emocional',thinking:'Forma de pensar',habits:'Hábitos',
  discipline:'Disciplina',relationships:'Relaciones personales',decisions:'Toma de decisiones',conflicts:'Manejo de conflictos',
  awareness:'Autoconocimiento',goals:'Cumplimiento de objetivos',values:'Valores y prioridades',limits:'Límites',
  problems:'Problemas recurrentes',strengths:'Fortalezas desarrolladas',overcome:'Dificultades superadas'
}
export const presets={yesterday:'Ayer',week:'Semana pasada',month:'Mes pasado',quarter:'Hace tres meses',half:'Hace seis meses',year:'Hace un año',first:'Desde que empezamos a hablar',custom:'Periodo personalizado'}
export const frequencies={day:'Diario',week:'Semanal',month:'Mensual',year:'Anual'}
const dayPattern=/^\d{4}-\d{2}-\d{2}$/
export const validDay=day=>typeof day==='string'&&dayPattern.test(day)&&dayKey(day+'T12:00:00')===day
const date=day=>new Date(day+'T12:00:00')
const shiftDays=(day,n)=>{const d=date(day);d.setDate(d.getDate()+n);return dayKey(d)}
const monthStart=(day,n=0)=>{const d=date(day);d.setDate(1);d.setMonth(d.getMonth()+n);return dayKey(d)}
const weekStart=day=>shiftDays(day,-((date(day).getDay()+6)%7))
const yearStart=(day,n=0)=>String(date(day).getFullYear()+n).padStart(4,'0')+'-01-01'
export const inPeriod=(row,period)=>row.day>=period.from&&row.day<=period.to
export const dateLabel=day=>date(day).toLocaleDateString('es-CO',{day:'numeric',month:'short',year:'numeric'})
export const rangeLabel=({from,to})=>from===to?dateLabel(from):dateLabel(from)+' al '+dateLabel(to)

export function reportPeriod(kind,anchor){
  if(!validDay(anchor)||!Object.hasOwn(frequencies,kind))return
  if(kind==='week'){
    const from=weekStart(anchor)
    return {kind,from,to:shiftDays(from,6)}
  }
  if(kind==='month')return {kind,from:monthStart(anchor),to:shiftDays(monthStart(anchor,1),-1)}
  if(kind==='year')return {kind,from:yearStart(anchor),to:shiftDays(yearStart(anchor,1),-1)}
  return {kind,from:anchor,to:anchor}
}

export function periods(key,today,rows=[],custom={}){
  const recent={from:shiftDays(today,-6),to:today}
  if(key==='yesterday')return [{from:shiftDays(today,-1),to:shiftDays(today,-1)},{from:today,to:today}]
  if(key==='week')return [reportPeriod('week',shiftDays(weekStart(today),-1)),{from:weekStart(today),to:today}]
  if(key==='month')return [reportPeriod('month',shiftDays(monthStart(today),-1)),{from:monthStart(today),to:today}]
  const offset={quarter:-3,half:-6,year:-12}
  if(Object.hasOwn(offset,key))return [reportPeriod('month',monthStart(today,offset[key])),{from:monthStart(today),to:today}]
  if(key==='custom'){
    const {from,to,currentFrom,currentTo}=custom
    if(![from,to,currentFrom,currentTo].every(validDay)||from>to||to>=currentFrom||currentFrom>currentTo||currentTo>today)return
    return [{from,to},{from:currentFrom,to:currentTo}]
  }
  const first=rows[0]?.day||today
  const next=rows.find(row=>row.day>first)?.day
  if(!next)return [{from:first,to:first},recent]
  const currentFrom=next>shiftDays(today,-29)?next:shiftDays(today,-29)
  const firstEnd=shiftDays(first,6)<currentFrom?shiftDays(first,6):shiftDays(currentFrom,-1)
  return [{from:first,to:firstEnd},{from:currentFrom,to:today}]
}

const kindRules=[
  ['Avances','goals',/^(?:logre|consegui|mejore|avance|termine|complete|cumpli|pude) /,'Logro personal'],
  ['Retrocesos','problems',/^(?:volvi a|empeore|falle|no pude|no logre|no cumpli|abandone|retrocedi)\b/],
  ['Actividades que dejaste','habits',/^(?:deje de|ya no (?:practico|salgo|hago|juego|toco|bailo|cocino|leo|escribo|corro|camino|pinto|nado|entreno))\b/],
  ['Dificultades superadas','overcome',/^(?:(?:por fin |ya )?(?:supere|resolvi|solucione)|logre superar)\b/,'Dificultad superada'],
  ['Momentos felices','emotional',/^(?:me (?:senti feliz|hizo feliz|dio alegria|encanto|hace feliz)|disfrute|celebre|celebramos|fui feliz|estuve feliz)\b/,'Momento feliz'],
  ['Lo que disfrutas','habits',/^(?:antes (?:me (?:gustaba|encantaba|hacia feliz)|disfrutaba)|me (?:gusta|encanta|hace feliz)|disfruto)\b/],
  ['Recuerdos especiales','awareness',/^(?:un recuerdo (?:especial|bonito)|recuerdo con carino|nunca olvidare)\b/,'Recuerdo especial'],
  ['Personas que te ayudaron','relationships',/^(?:mi .+|[a-z]+(?: [a-z]+)?) (?:me ayudo|me apoyo|me acompano)\b/,'Persona que te ayudó'],
  ['Motivos de orgullo','strengths',/^(?:me enorgullece|(?:me siento|estoy) orgullos[oa])\b/,'Motivo de orgullo'],
  ['Decisiones que te enorgullecen','decisions',/^(?:me enorgullece haber (?:elegido|decidido)|estoy orgullos[oa] de (?:mi decision|haber decidido))\b/,'Decisión que te enorgullece'],
  ['Capacidades que pusiste a prueba','strengths',/^(?:no creia (?:poder|que pudiera)|dudaba (?:de mi|si podia|que pudiera)).+\b(?:pero|y aun asi)\s+(?:lo logre|pude|consegui|termine|hice|complete)\b/,'Capacidad demostrada'],
  ['Fortalezas que reconoces','strengths',/^(?:mi fortaleza|se me da bien|tengo facilidad|soy capaz)\b/],
  ['Dificultades que reconoces','problems',/^(?:me cuesta|me costo|me costaba|me resulta dificil|me fue mal|no me funciono|suelo posponer)\b/],
  ['Cambios de perspectiva','thinking',/^(?:antes (?:creia|pensaba)|ahora (?:creo|pienso|entiendo)|cambie de (?:opinion|parecer|idea))\b/],
  ['Hábitos y rutinas','habits',/^(?:mi (?:buen |mal )?habito|suelo|todos los dias|empece a|cada manana|cada noche)\b/],
  ['Disciplina','discipline',/^(?:mantuve|cumpli|segui|retome) (?:mi|el|la|con)\b/],
  ['Cómo te describes','personality',/^(?:soy|me considero|me describo)\b/],
  ['Cómo ha cambiado tu descripción','personality',/^(?:(?:ya )?no (?:soy|me considero|me describo))\b/],
  ['Manejo de emociones','emotional',/^(?:me calme|maneje mis emociones|pedi ayuda|respire|me tome un momento|perdi la calma)\b/],
  ['Decisiones tomadas','decisions',/^(?:decidi|elegi|opte por|rechace|acepte)\b/],
  ['Relaciones','relationships',/^(?:hable con|me acerque a|me distancie de|me reconcilie con|conoci a|sali con)\b/],
  ['Manejo de conflictos','conflicts',/^(?:discuti|pelee|pedi perdon|me disculpe|acordamos|resolvi el conflicto|le explique)\b/],
  ['Autoconocimiento','awareness',/^(?:me di cuenta|reconoci|entendi que|descubri que|identifique)\b/],
  ['Aprendizajes','awareness',/^aprendi\b/],
  ['Valores y prioridades','values',/^(?:valoro|mi prioridad|para mi es (?:fundamental|importante)|mis valores)\b/],
  ['Límites','limits',/^(?:puse (?:un |mis )?limites?|dije que no|mi limite|no tolero|no permito|no estoy dispuest[oa])\b/],
  ['Temas pendientes','goals',/^(?:debo|tengo que|me falta|mi meta es)\b/]
]
const memoryArea={'Valores y principios':'values','Gustos y preferencias':'habits','Fortalezas y dificultades':'strengths',
  'Inseguridades y miedos':'awareness','Sueños y aspiraciones':'goals','Experiencias significativas':'awareness',
  'Límites personales':'limits','Felicidad y malestar':'emotional','Estrategias útiles':'habits','Personalidad e hipótesis':'personality'}
const sensitive=/\b(?:password|passwd|contrasena|credencial|token|api[ _-]?key|bearer|pin)\b|https?:\/\/[^/\s]+@/i
const safeText=text=>typeof text==='string'&&!!text.trim()&&!sensitive.test(fold(text))
function statement(text){
  return safeText(text)&&!/[¿?«»“”"]/u.test(text)&&!/(?:^|\b)(?:dijo|dice|me conto|imagina|supongamos|quiza|posiblemente|los ejemplos)\b|^(?:si |por ejemplo|no es cierto)/.test(fold(text))
}

function sourceName(m,mirror){
  return mirror?'El Espejo':'Chat'
}

// Se recalcula desde los originales. Los registros derivados nunca sustituyen a su fuente.
export function evolutionEvidence(s,{inputsForReview,today=dayKey(Date.now()),index=relationshipIndex(s)}={}){
  const excludedThreads=new Set((s.chats||[]).filter(c=>c.private||c.mirror).map(c=>c.id))
  const eligible=m=>m&&!m.private&&!m.excluded&&!m.open&&!m.fromMirror&&!excludedThreads.has(m.thread)&&
    !Object.values(m.follow||{}).some(r=>r.status==='Silenciado')&&safeText(corrected(m))&&!relationshipBlocked(index,m,'evolution')
  // Reconstruir aclaraciones con posiciones de cita intactas, sin usar registros fuera del alcance.
  const scoped={...s,messages:s.messages.map(m=>eligible(m)?m:{...m,excluded:true}),
    mirror:(s.mirror||[]).map(m=>eligible(m)?m:{...m,excluded:true}),
    decisions:(s.decisions||[]).filter(d=>!d.private&&!d.excluded&&!relationshipBlocked(index,decisionText(d),'evolution'))}
  const boundaries=conversationSignals(scoped).boundaries
  const allowed=(text,m)=>safeText(text)&&!relationshipBlocked(index,text,'evolution')&&
    !boundaries.some(b=>topicBlocked([b],text)&&(!m||!m.at||m.at<=b.m.at||b.m===m))&&
    (!m||!boundaries.some(b=>b.reply===m||b.user===m||b.m===m))
  const resolved=new Set(protectedSources(scoped))
  const archived=new Set()
  const archivedKeys=new Set()
  for(const m of s.messages){
    if(!m.fromMirror)continue
    archived.add(m)
    for(const i of m.ids||[])archived.add(s.messages[i])
    for(const key of m.evidence||[])archivedKeys.add(key)
  }
  const resolvedKeys=new Set([...resolved].flatMap(m=>m?.evidence||[]))
  const liveEvidence=new Set()
  const map=new Map()
  function add({m,decision,goal,field,person,at=m?.at,day=m?.day,source,text,tags,area=[],positive=[],nature='Relato personal',closed=resolved.has(m),detail,feeling}){
    day=validDay(day)?day:Number.isFinite(at)&&at>0?dayKey(at):undefined
    if(!day||day>today||!allowed(text,m))return
    const id=JSON.stringify([source,decision,goal,field,person,at||day,text])
    const row=map.get(id)||{id,m,decision,goal,field,person,at,day,source,text,tags:[],areas:[],positive:[],nature,closed}
    if(detail)row.detail=detail
    if(feeling)row.feeling=feeling
    row.tags=[...new Set([...row.tags,...tags])]
    row.areas=[...new Set([...row.areas,...area])]
    row.positive=[...new Set([...row.positive,...positive])]
    map.set(id,row)
    return row
  }
  const inputs=new Map()
  const corrections=new Map(resolutions(scoped).map(row=>[row.m,row.type]))
  for(const [isMirror,list] of [[false,scoped.messages],[true,scoped.mirror]])for(const m of list){
    if(!m.mine||m.excluded||!Number.isFinite(m.at)||m.at<=0||archived.has(m))continue
    const source=sourceName(m,isMirror)
    const text=corrected(m)
    if(!allowed(text,m))continue
    inputs.set(m,source)
    const type=corrections.get(m)
    if(type)add({m,source,text,tags:['Aclaraciones',...(type==='Problema reconocido y superado'?['Dificultades superadas']:[])],
      area:[type==='Cambio de opinión'?'thinking':type==='Problema reconocido y superado'?'overcome':'awareness'],
      nature:type,positive:type==='Problema reconocido y superado'?['Dificultad superada']:[]})
    if(m.file){inputs.delete(m);continue}
    if(!resolved.has(m)||type)inputsForReview?.push([m.at,source,text])
    const feeling=emotion(m)
    if(feeling)add({m,source,text,tags:['Ánimo'],area:['emotional'],feeling})
    if(resolved.has(m)&&!type)continue
    for(const phrase of sentences({text})){
      if(!statement(phrase))continue
      const line=fold(phrase.trim()).replace(/^(?:(?:yo|hoy|ayer|por fin)[, ]+)+/,'')
      for(const [tag,area,rx,positive] of kindRules){
        if(rx.test(line))add({m,source,text:phrase.trim(),tags:[tag],area:[area],positive:positive?[positive]:[]})
      }
    }
  }
  for(const entry of knowledge(scoped)){
    const m=(entry.origin==='Chat'?scoped.messages:scoped.mirror)[entry.index]
    if(!inputs.has(m)||resolved.has(m)||!statement(entry.text))continue
    add({m,source:inputs.get(m),text:entry.text,tags:[entry.category],area:[memoryArea[entry.category]||'awareness'],
      nature:entry.certainty==='Confirmado'?'Recuerdo confirmado':entry.type+' · memoria'})
  }
  for(const event of events(scoped,new Date(today+'T23:59:59.999'))){
    if(!inputs.has(event.m)||resolved.has(event.m)||event.status==='Silenciado')continue
    const upcoming=['Futuro','Hoy','Aplazado'].includes(event.status)&&event.due>=today
    add({m:event.m,source:inputs.get(event.m),text:event.title,tags:['Acontecimientos',...(upcoming?['Temas pendientes']:[])],
      detail:[event.status,event.due].filter(Boolean).join(' · ')})
  }
  const goalRecords=(s.goals||[]).filter(g=>!g.private&&!g.excluded&&!relationshipBlocked(index,goalText(g),'evolution'))
  const validOutcomes=new Set()
  for(const row of compassActivity({...scoped,goals:goalRecords},today)){
    const decision=row.decision
    const outcome=decision&&row.kind==='Resultado'
    if(archivedKeys.has(row.key)||decision&&!allowed(row.related))continue
    const feeling=outcome&&emotion({text:scoped.decisions.find(d=>d.id===decision).outcome})
    const added=add({...row,source:decision?'Decisiones':'Objetivos',
      tags:decision?[outcome?'Resultados':'Decisiones tomadas',...(feeling?['Ánimo']:[])]:['Avances',row.kind],
      area:decision?['decisions',...(feeling?['emotional']:[])]:['goals',...(row.kind==='Hábito registrado'?['habits','discipline']:[])],
      positive:row.kind==='Objetivo o paso completado'?['Logro personal']:[],feeling,nature:'Registro fechado'})
    if(added&&!resolvedKeys.has(row.key))liveEvidence.add(row.key)
    if(added&&outcome)validOutcomes.add(decision)
  }
  const goalMessages=s.messages.map(m=>inputs.has(m)&&!resolved.has(m)&&!archived.has(m)?{...m,text:corrected(m)}:{...m,excluded:true})
  const {facts}=history(goalMessages,today)
  for(const goal of goalRecords){
    const {direct,steps}=evaluate({...goal,steps:goal.steps||[]},facts,today)
    for(const {item,source,done,days,evidence} of [direct,...steps]){
      const habit=item.kind===2
      const entries=habit?[...evidence.values()].filter(fact=>days.has(fact.day)&&item.days?.[fact.day]!==true):
        done&&source&&!item.done?[source]:[]
      for(const fact of entries){
        const m=s.messages[fact.index]
        add({m,source:inputs.get(m),goal:goal.title,text:corrected(m),
          tags:['Avances',habit?'Hábito registrado':'Objetivo o paso completado'],
          area:habit?['goals','habits','discipline']:['goals'],
          positive:habit?[]:['Logro personal'],detail:item.title})
      }
    }
  }
  const records=compassRecords(scoped)
  for(const [field,versions] of Object.entries(s.compass?.fields||{})){
    if(!Object.hasOwn(compassFields,field))continue
    for(const version of versions){
      const origin=records.get(version.from)
      const key='compass:'+version.id
      if(archivedKeys.has(key)||!version.text||version.from&&(!origin||!origin.m.decision&&!inputs.has(origin.m)))continue
      const added=add({field,at:version.at,source:'Mi brújula personal',text:version.text,
        tags:['Mi brújula personal'],area:[field==='current'?'personality':field==='limits'?'limits':
          ['values','priorities','principles','essential','tradeoffs'].includes(field)?'values':'awareness'],
        nature:'Declaración confirmada',detail:compassFields[field][0]})
      if(added&&versions.at(-1)===version&&!resolvedKeys.has(key))liveEvidence.add(key)
    }
  }
  const relations=relationshipIndex(scoped)
  for(const p of relations.people.values()){
    if(index.people.get(p.id)?.exclude.evolution||p.exclude.evolution)continue
    for(const row of p.timeline){
      if(row.m&&(!inputs.has(row.m)||resolved.has(row.m)))continue
      add({m:row.m,person:p.id,at:row.at,day:row.date,source:'Personas importantes',text:row.text,
        tags:[row.kind==='pending'&&!row.closed?'Temas pendientes':'Relaciones'],area:['relationships'],
        nature:row.type||'Registro personal'})
    }
  }
  for(const lesson of lessons(scoped)){
    if(lesson.owner.question?!allowed(decisionText(lesson.owner)):
      !inputs.has(lesson.owner)||lesson.prior&&!inputs.has(lesson.prior))continue
    if(!lesson.at)continue
    const strategy=lesson.kind==='Funcionó'&&(lesson.fields.choice||/me (?:ayudo|funciono|sirvio)\b/.test(fold(lesson.fields.outcome)))
    if(lesson.owner.question&&!validOutcomes.has(lesson.owner.id))continue
    add({m:lesson.owner.question?undefined:lesson.owner,decision:lesson.owner.question?lesson.owner.id:undefined,at:lesson.at,
      source:lesson.owner.question?'Decisiones':inputs.get(lesson.owner),text:lesson.fields.outcome,
      tags:['Aprendizajes',...(lesson.kind==='Dificultad'?['Retrocesos']:strategy?['Estrategias que funcionaron']:[])],
      nature:lesson.confirmed?'Aprendizaje confirmado':'Relato con interpretación por confirmar',area:['awareness'],
      detail:lesson.confirmed?lesson.idea:undefined})
  }
  for(const m of scoped.mirror){
    if(m.mine||!eligible(m)||resolved.has(m)||!m.at||!(m.ids?.length||m.evidence?.length))continue
    if(m.ids?.some(i=>!inputs.has(s.messages[i])||resolved.has(s.messages[i])))continue
    if(m.evidence?.some(key=>!liveEvidence.has(key)))continue
    add({m,source:'El Espejo',text:corrected(m),tags:['Lecturas de El Espejo'],nature:'Hipótesis de AlegrIA'})
  }
  return [...map.values()].sort((a,b)=>a.day.localeCompare(b.day)||(a.at||0)-(b.at||0))
}
const stop=new Set('antes ahora nunca siempre cuando porque entonces despues seguido siempre suelo volvi intente logre consegui supere resuelto deje tengo todavia siento sentia disfruto hacia gusto gusta gustaba feliz francamente habito actividad empece estaba retome mucho todos todas desde esta este puedo pude logro resultado acerca'.split(' '))
const terms=text=>new Set((fold(text).match(/[a-z]{4,}/g)||[]).map(w=>w.replace(/s$/,'')).filter(w=>!stop.has(w)))
const common=(a,b)=>{
  const right=terms(b)
  return [...terms(a)].filter(w=>right.has(w))
}
const unique=rows=>{
  const seen=new Set()
  const copies=new Set()
  return rows.filter(row=>{
    const key=row.m||(row.decision&&row.at?row.decision+'|'+row.at:row.id)
    const copy=row.day+'|'+fold(row.text).replace(/[^a-z0-9]+/g,' ').trim()
    if(seen.has(key)||copies.has(copy))return false
    seen.add(key)
    copies.add(copy)
    return true
  })
}

export function personalityReading(rows,identity){
  const recent=[...rows].reverse().filter(row=>!row.closed&&!row.m?.relForgotten)
  const self=new Map()
  for(const row of recent){
    if(!row.areas.includes('personality')||row.field)continue
    const denied=row.text.match(/^(?:ya )?no /iu)
    const phrase=row.text.slice(denied?.[0].length||0)
    const text=(phrase.match(trait)?.[1]||
      phrase.match(/^(?:soy una persona|me considero(?: una persona)?|me describo como(?: una persona)?) (.+)$/iu)?.[1])
      ?.replace(/[.!]+$/,'').trim()
    if(!text)continue
    const key=fold(text).replace(/^muy /,'')
    if(!self.has(key))self.set(key,denied?null:{text,row})
  }
  const declared=[...self.values()].filter(Boolean).slice(0,3)
  const reading=[]
  const profile=identity&&recent.find(row=>row.field==='current'&&row.at===identity.at)
  if(profile)reading.push({text:'Así te describes · '+profile.text,evidence:[profile]})
  if(declared.length)reading.push({text:'Has dicho que eres '+new Intl.ListFormat('es').format(declared.map(({text})=>text))+'.',
    evidence:declared.map(({row})=>row)})
  const behaviors=[
    ['Sueles revisar tus ideas a partir de lo que aprendes.',['Cambios de perspectiva','Autoconocimiento','Aprendizajes']],
    ['Has mostrado constancia al sostener o retomar compromisos.',['Disciplina','Hábito registrado']],
    ['Le das importancia a expresar y cuidar tus límites.',['Límites']],
    ['Has buscado reparar conflictos con conversaciones, acuerdos o disculpas.',['Manejo de conflictos'],
      /^(?:pedi perdon|me disculpe|acordamos|resolvi el conflicto|le explique)\b/]
  ]
  for(const [text,tags,pattern] of behaviors){
    const examples=unique(recent.filter(row=>tags.some(tag=>row.tags.includes(tag))&&(!pattern||pattern.test(fold(row.text)))))
    const second=examples.find(row=>row.day!==examples[0].day)
    if(second)reading.push({text,evidence:[examples[0],second]})
    if(reading.length>=3)break
  }
  return reading
}
export const recordCount=rows=>unique(rows).length
const has=(row,...tags)=>tags.some(tag=>row.tags.includes(tag))
const negative=row=>has(row,'Retrocesos','Dificultades que reconoces')
const positive=row=>has(row,'Avances','Estrategias que funcionaron','Disciplina','Límites','Manejo de emociones')&&!negative(row)
const distinct=(a,b)=>a.day!==b.day&&(!a.m||a.m!==b.m)
const observed=row=>row.nature==='Registro fechado'&&!row.closed
export function evolutionPatterns(rows,limit=8){
  const candidates=unique(rows.filter(row=>!row.closed&&(negative(row)||positive(row)))).reverse().slice(0,100)
  const results=[]
  const used=new Set()
  for(const row of candidates){
    if(used.has(row.id))continue
    const related=candidates.filter(other=>distinct(row,other)&&negative(row)===negative(other)&&
      (row.goal&&row.goal===other.goal&&row.text===other.text||common(row.text,other.text).length>=2))
    const prior=related.find(other=>other.day<row.day&&!used.has(other.id))
    if(!prior)continue
    const words=common(row.text,prior.text).slice(0,3)
    const supporting=[prior,row]
    if(negative(row)&&rows.some(other=>other.day>=prior.day&&has(other,'Dificultades superadas','Aclaraciones')&&
      common(row.text,other.text).length>=2))continue
    results.push({label:observed(row)&&observed(prior)?'Recurrencia en registros':'Hipótesis por confirmar',
      title:(negative(row)?'Dificultad repetida en los relatos':'Conducta favorable repetida')+(words.length?' · '+words.join(', '):''),
      negative:negative(row),rows:supporting})
    supporting.forEach(item=>used.add(item.id))
    if(results.length===limit)break
  }
  return results
}

export function compareEvidence(rows,ranges,area='all'){
  const [before,after]=ranges.map(range=>rows.filter(row=>inPeriod(row,range)&&
    (area==='all'||row.areas.includes(area))))
  const changes=[]
  for(const [key,label] of Object.entries(areas)){
    if(area!=='all'&&key!==area)continue
    const a=unique(before.filter(row=>row.areas.includes(key))).reverse()
    const b=unique(after.filter(row=>row.areas.includes(key))).reverse()
    if(!a.length&&!b.length)continue
    let previous=a[0],recent=b[0]
    const exact=b.find(row=>row.field&&a.some(old=>old.field===row.field))
    const related=b.slice(0,18).find(row=>a.slice(0,18).some(old=>distinct(old,row)&&common(old.text,row.text).length>=2))
    let note='Hay evidencia en un solo periodo.'
    if(exact){
      recent=exact
      previous=a.find(row=>row.field===exact.field)
      note=previous.text===recent.text?'Reafirmaste la misma declaración de la brújula.':'Guardaste una declaración distinta en la brújula.'
    }else if(related){
      recent=related
      previous=a.find(row=>distinct(row,related)&&common(row.text,related.text).length>=2)
      note=negative(previous)&&positive(recent)?'Primero describiste una dificultad y después registraste una acción favorable sobre un tema similar.':
        positive(previous)&&negative(recent)?'Primero registraste un avance y después describiste una dificultad sobre un tema similar.':
          'Los relatos comparten un tema. Revisa si el contexto permite hablar de un cambio.'
    }else if(previous&&recent){
      note='Hay registros en los dos periodos. Tratan situaciones que podrían ser distintas.'
    }
    changes.push({label,note,before:previous,after:recent,confidence:exact?2:related?1:0})
  }
  return {before,after,changes}
}
export function positiveMemories(rows){
  return unique(rows.filter(row=>row.positive.length)).reverse()
}
export function relevantMemory(rows,query){
  return positiveMemories(rows).map(row=>({row,score:common(row.text,query).length}))
    .filter(entry=>entry.score>0).sort((a,b)=>b.score-a.score)[0]?.row
}
export function hasDiscouragement(text){
  return /^(?:hoy )?(?:me siento|estoy|ando) (?:muy |algo )?(?:desanimad[oa]|triste|frustrad[oa]|derrotad[oa])\b|^siento que no (?:puedo|he avanzado|avanzo)\b/.test(fold(text.trim()))
}

const reportSections=['Ánimo','Acontecimientos','Avances','Retrocesos','Decisiones tomadas','Resultados','Aprendizajes',
  'Aclaraciones','Relaciones','Momentos felices','Motivos de orgullo','Temas pendientes']
const capacity={day:1,week:2,month:3,year:4}
export function personalReport(rows,period,today){
  const records=rows.filter(row=>inPeriod(row,period)&&!has(row,'Lecturas de El Espejo'))
  const count=recordCount(records)
  const days=new Set(records.map(row=>row.day)).size
  const minimum=period.kind==='day'?2:capacity[period.kind]
  const sufficient=count>=2&&days>=capacity[period.kind]
  const sections=reportSections.map(tag=>{
    const items=unique(records.filter(row=>has(row,tag))).slice(-3).reverse()
    return {tag,items}
  }).filter(section=>section.items.length)
  const pattern=evolutionPatterns(records,3)
  const moods=new Map()
  for(const row of records)if(row.feeling)moods.set(row.day,row.feeling)
  const moodSummary=new Map()
  for(const mood of moods.values())moodSummary.set(mood,(moodSummary.get(mood)||0)+1)
  const learning=records.findLast(row=>has(row,'Estrategias que funcionaron'))
  const progress=records.findLast(row=>has(row,'Avances','Dificultades superadas'))
  const pending=records.findLast(row=>has(row,'Temas pendientes')&&!row.closed)
  const focus=learning||progress||pending
  const prompt=learning?'¿Qué parte de este resultado depende de algo que podrías repetir?':
    progress?'¿Qué hiciste o qué apoyo recibiste que te permitió avanzar?':
      pending?'¿Qué paso concreto podrías tomar respecto a este asunto?':''
  return {period,count,days,minimum,sufficient,sections,pattern,focus,prompt,moodSummary,
    recommendation:learning?'Si se repiten las condiciones del relato, prueba la estrategia que aquí te ayudó.':'',
    partial:period.to>=today}
}
export function automaticReports(rows,today){
  return Object.keys(frequencies).flatMap(kind=>{
    let from='',days=new Set(),records=[]
    for(let i=rows.length-1;i>=0;i--){
      const row=rows[i]
      if(has(row,'Lecturas de El Espejo'))continue
      const period=reportPeriod(kind,row.day)
      if(period.to>=today)continue
      if(period.from!==from){
        from=period.from
        days=new Set()
        records=[]
      }
      records.push(row)
      days.add(row.day)
      if(days.size>=capacity[kind]&&recordCount(records)>=2)return [period]
    }
    return []
  })
}
export function evolutionReflection(rows){
  const lesson=rows.findLast(row=>has(row,'Estrategias que funcionaron')&&!row.closed)
  if(lesson)return {row:lesson,text:'¿Qué parte de esa estrategia podrías volver a usar esta semana?'}
  const milestone=rows.findLast(row=>has(row,'Dificultades superadas','Capacidades que pusiste a prueba','Avances')&&!row.closed)
  if(milestone)return {row:milestone,text:'¿Qué te ayudó a salir adelante en esa ocasión y te gustaría conservar?'}
}
export function evolutionIntent(query){
  const text=fold(query)
  if(/(?:problemas?|dificultades?|obstaculos?).{0,35}(?:superar|supere|superado)|que (?:he conseguido|logre) superar/.test(text))return 'overcome'
  if(/(?:errores|problemas).{0,35}(?:repit|repito|repet)|puntos ciegos|patrones recurrentes/.test(text))return 'patterns'
  if(/me (?:estoy )?estanc|estoy retrocediendo/.test(text))return 'stalled'
  if(/mejorando|en que he mejorado|en que estoy avanzando/.test(text))return 'improve'
  if(/(?:feliz|felicidad|disfrutaba|gustaba).{0,60}(?:deje|dejado|ya no)/.test(text))return 'stopped'
  if(/\ben que (?:he cambiado|cambie)|como he cambiado|(?:compara|comparar).{0,70}(?:evolucion|periodo|hace|con ayer|el mes|la semana|mi situacion)/.test(text))return 'compare'
}
function queryPreset(query){
  const text=fold(query)
  if(/hace (?:6|seis) meses/.test(text))return 'half'
  if(/hace (?:3|tres) meses/.test(text))return 'quarter'
  if(/hace (?:un|1) ano/.test(text))return 'year'
  if(/mes pasado|mes anterior/.test(text))return 'month'
  if(/semana pasada|semana anterior/.test(text))return 'week'
  if(/\bayer\b/.test(text))return 'yesterday'
  return 'first'
}
export const citation=row=>row.source+' · '+dateLabel(row.day)+' · «'+row.text.slice(0,220)+'»'
export function evolutionAnswer(rows,query,intent,today){
  const ranges=periods(queryPreset(query),today,rows)
  const scoped=rows.filter(row=>ranges.some(range=>inPeriod(row,range)))
  let evidence=[],preface,limit
  switch(intent){
    case 'overcome':
      evidence=unique(rows.filter(row=>has(row,'Dificultades superadas'))).slice(-3).reverse()
      preface='Estas son dificultades que contaste haber superado.'
      break
    case 'patterns':{
      const matches=evolutionPatterns(rows,3).filter(pattern=>pattern.negative)
      evidence=matches.flatMap(pattern=>pattern.rows).slice(0,4)
      preface='Estos relatos plantean una hipótesis de recurrencia. Habría que revisar si en cada ocasión pasó algo parecido.'
      break
    }
    case 'stalled':
      evidence=unique(rows.filter(row=>negative(row)&&!row.closed)).slice(-3).reverse()
      preface='Estas son dificultades que has mencionado. Para hablar de estancamiento harían falta seguimientos sobre la misma situación.'
      break
    case 'improve':
      evidence=unique(scoped.filter(row=>inPeriod(row,ranges[1])&&has(row,'Avances','Dificultades superadas','Estrategias que funcionaron'))).slice(-3).reverse()
      preface='Estos son avances que registraste recientemente.'
      break
    case 'stopped':{
      const enjoyed=rows.filter(row=>has(row,'Lo que disfrutas','Momentos felices'))
      for(const stopped of rows.filter(row=>has(row,'Actividades que dejaste')&&!row.closed).reverse()){
        const earlier=enjoyed.findLast(row=>row.day<=stopped.day&&row.id!==stopped.id&&common(stopped.text,row.text).length)
        if(earlier){
          evidence=[earlier,stopped]
          break
        }
      }
      preface='Encontré una actividad que mencionaste con agrado y que después dijiste haber dejado.'
      limit='Hace falta que confirmes si se trata de la misma actividad y si sigue siendo así.'
      break
    }
    default:{
      const comparison=compareEvidence(rows,ranges)
      const changes=comparison.changes.filter(row=>row.before&&row.after&&row.before.id!==row.after.id)
        .sort((a,b)=>b.confidence-a.confidence).slice(0,2)
      evidence=unique(changes.flatMap(change=>[change.before,change.after]))
      preface='Comparé '+rangeLabel(ranges[0])+' con '+rangeLabel(ranges[1])+'. '+changes
        .map(change=>change.label+' · '+change.note).join(' ')
      break
    }
  }
  const text=[evidence.length?preface:'La información disponible todavía es insuficiente para responder esa pregunta con evidencia.',
    ...evidence.map(citation),evidence.length?limit||'La lectura se limita a los episodios que registraste. Puedes revisar más fuentes en Evolución.':
      'Puedes revisar las fechas y los registros disponibles en Evolución.'].join('\n')
  return {text,evidence,preface:evidence.length?preface:'La información disponible todavía es insuficiente para responder esa pregunta con evidencia.',
    limitation:text.split('\n').at(-1)}
}

import {events,adjustEvent} from './follow.mjs'
import {dayKey,fold,finish} from './chat.mjs'
import {history,evaluate} from './goals.mjs'
import {goalText,relationshipBlocked,relationshipIndex} from './relationships.mjs'

export const defaults={enabled:false,morning:true,events:true,commitments:true,routine:true,evening:true,
  start:'07:00',night:'20:00',end:'22:00',limit:3}
const shift=(date,days)=>{
  const d=new Date(date)
  d.setDate(d.getDate()+days)
  return d
}
const minutes=value=>Number(value.slice(0,2))*60+Number(value.slice(3))
const clock=date=>date.getHours()*60+date.getMinutes()
const farewell=/^(?:(?:bueno|gracias por todo|gracias|muchas gracias|alegria|listo|ok) )*(?:adios|chao|chau|hasta (?:luego|pronto|manana|otra)|nos vemos|me despido|me voy a (?:dormir|acostar)|hablamos (?:luego|manana|despues)|eso es todo por hoy|no quiero hablar mas|dejemoslo aqui|buenas noches)(?: (?:alegria|gracias|por todo|que descanses|hasta manana|nos vemos|un abrazo|buenas noches))*$/

export function sayGoodbye(s,now=new Date()){
  const m=s.messages.at(-1)
  if(!m?.mine||!s.pending||m.file||m.excluded||/[?¿]/.test(m.text))return false
  const text=fold(m.text).replace(/[^a-z0-9]+/g,' ').trim()
  if(!farewell.test(text))return false
  // «Buenas noches» también se usa para abrir una conversación.
  if(text==='buenas noches'&&!s.messages.slice(0,-1).some(x=>x.mine&&x.day===m.day&&m.at-x.at<3600000))return false
  const start=minutes(s.initiative?.start||defaults.start)
  const wake=shift(now,clock(now)<start?0:1)
  wake.setHours(Math.floor(start/60),start%60,0,0)
  s.quietUntil=Math.max(+wake,+now+6*3600000)
  const formal=s.prefs?.trust==='Formal'
  finish(s,/dormir|acostar|noches/.test(text)?(formal?'Que descanse.':'Que descanses.'):'Hasta luego.')
  return true
}

const eventPattern=/^(?:(hoy|manana|\d{4}-\d\d-\d\d) )?(?:tengo|es|sera|voy a tener) (?:una? |mi |la |el )?(entrevista|cita|examen|reunion|presentacion|viaje|graduacion|cirugia|audicion|competencia|cumpleanos|boda)\b/
const commitmentPattern=/^(?:(hoy|manana) )?(?:tengo que|debo|prometi|me comprometi a|quede en|recuerdame) (.+)$/
const weekdays=['domingo','lunes','martes','miercoles','jueves','viernes','sabado']
export function agenda(messages,now,facts=[]){
  const today=dayKey(now),yesterday=dayKey(shift(now,-1))
  const items=[]
  for(const m of messages){
    if(!m.mine||m.excluded||!m.at||m.at>+now)continue
    if(+now-m.at>10*86400000&&!m.text.includes(today)&&!m.text.includes(yesterday))continue
    for(const phrase of m.text.split(/[.!;\n]/)){
      const original=phrase.trim()
      if(!original||/[?¿]/.test(original))continue
      const text=fold(original).replace(/,/g,'').replace(/\s+/g,' ')
      if(/\b(no|nunca|tal vez|si|ayer|cancelada|cancelado)\b/.test(text))continue
      const weekday=weekdays.findIndex(day=>text.split(' ').includes(day))
      const statement=weekday<0?text.replace(/^pasado manana /,""):text.replace(new RegExp('^(?:el )?(?:proximo )?'+weekdays[weekday]+' '),'')
      const event=statement.match(eventPattern),task=statement.match(commitmentPattern)
      if(!event&&!task)continue
      const explicit=text.match(/\b\d{4}-\d\d-\d\d\b/)?.[0]
      const tomorrow=/\bmanana\b/.test(text.replace(/\b(?:por la|en la|esta) manana\b/g,''))
      if(!explicit&&weekday<0&&!tomorrow&&!/\bhoy\b/.test(text)&&/\b(proxim[ao]|semana|mes|\d{1,2} de)\b/.test(text))continue
      let offset=tomorrow?(text.includes('pasado manana')?2:1):0
      if(weekday>=0)offset=(weekday-new Date(m.at).getDay()+7)%7||(text.includes('proximo')?7:0)
      const due=explicit||(offset?dayKey(shift(m.at,offset)):m.day||dayKey(m.at))
      if(due!==today&&!(event&&due===yesterday))continue
      if(task){
        const title=task[2].replace(/\b(hoy|pasado manana|manana|(?:el )?(?:proximo )?(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo))\b/g,'').replace(/\d{4}-\d\d-\d\d/g,'').trim()
        if(evaluate({title,steps:[],created:m.at+1,start:due},facts,today).direct.done)continue
      }
      const title=original.slice(0,120)
      const kind=event?'events':'commitments'
      const key=kind+':'+m.at+':'+items.length
      const question=event?(due===today?'¿Cómo te sientes al respecto?':'¿Cómo te fue?'):'¿Te queda algo pendiente de eso?'
      items.push({kind,key,source:m,text:'Me dijiste «'+title+'». '+question})
    }
  }
  return items.reverse()
}

function candidates(s,now,p){
  const today=dayKey(now),time=clock(now)
  const name=s.profile?.nick||s.profile?.full?.split(' ')[0]||''
  const who=name?', '+name:''
  const formal=s.prefs?.trust==='Formal'
  const list=[]
  if(p.morning&&time<720&&(!p.evening||time<minutes(p.night)))
    list.push({kind:'morning',text:'Buenos días'+who+'. '+(formal?'¿Cómo amaneció?':'¿Cómo amaneciste?')+(s.prefs?.emoji==='Sí'?' ☀️':'')})
  if(p.evening&&time>=minutes(p.night))
    list.push({kind:'evening',text:(formal?'¿Cómo terminó su día':'¿Cómo terminó tu día')+who+'? ¿Hubo algo que valga la pena recordar?'})
  const relationships=relationshipIndex(s)
  const blocked=value=>relationshipBlocked(relationships,value,'initiative')
  const available=s.messages.filter(m=>!blocked(m))
  const facts=p.commitments||p.routine?history(available,today).facts:[]
  const archived=new Set(s.messages.filter(m=>m.fromMirror).flatMap(m=>m.ids||[]).map(i=>s.messages[i]))
  if(p.events)for(const row of events(s,now).reverse()){
    if(blocked(row.m)||blocked(row.update)||blocked(row.title))continue
    if(!row.manual&&(row.m.fromMirror||archived.has(row.m)))continue
    if(!row.manual&&row.due<dayKey(shift(now,-7)))continue
    if(!row.due||row.due>today||!['Hoy','Pasado','Aplazado'].includes(row.status))continue
    const after=row.due<today||row.status==='Pasado'
    const key='event:'+row.key+':'+(after?'after':'today')
    if(row.asked===key&&(s.invitations?.day!==today||s.invitations.active!==key))continue
    list.push({kind:'events',key,row,dependencies:[row.m.at,...(relationships.sourcePeople.get(row.m)||[]).map(p=>'person:'+p.id)],
      text:'Me contaste «'+row.title+'». '+(after?'¿Cómo te fue?':'¿Cómo te sientes al respecto?')})
  }
  if(p.commitments)list.push(...agenda(available.filter(m=>!m.private&&!m.open&&!m.fromMirror&&!archived.has(m)&&!Object.values(m.follow||{}).some(r=>r.status)),now,facts).filter(item=>item.kind==='commitments'))
  if(p.commitments)for(const person of relationships.people.values()){
    if(!person.label||person.exclude.initiative)continue
    const row=person.timeline.find(row=>row.kind==='pending'&&!row.closed&&row.at&&now-row.at<7*86400000&&dayKey(row.at)<today)
    if(!row||person.timeline.some(later=>later.at>row.at&&['interaction','change','conflict','positive'].includes(later.kind)))continue
    const key='relationship:'+person.id+':'+row.at
    if((row.m?.relAsked?.includes(row.pos)||row.asked)&&s.invitations?.active!==key)continue
    list.push({kind:'commitments',key,relationship:row,dependencies:[row.at,'person:'+person.id],
      text:'La última vez mencionaste un pendiente con '+person.label+'. ¿Pudiste retomarlo?'})
  }
  if((p.routine||p.commitments)&&s.goals?.length){
    for(const goal of s.goals){
      if(blocked(goalText(goal)))continue
      const result=evaluate(goal,facts,today)
      if(result.percent===100)continue
      const due=[goal,...result.steps.filter(step=>!step.done).map(step=>step.item)].find(item=>item.due===today)
      if(due&&p.commitments)list.push({kind:'commitments',text:'Hoy vence «'+due.title+'». ¿Quieres que pensemos en el siguiente paso?'})
      if(p.routine)for(const step of result.steps){
        if(step.item.kind!==2||step.done)continue
        const logged=n=>step.days.has(dayKey(shift(now,-n)))
        if(!logged(1)&&!logged(2)&&[3,4,5,6,7,8,9].filter(logged).length>=4)
          list.push({kind:'routine',text:'Antes registrabas «'+step.item.title+'» con frecuencia. Estos dos últimos días no hay registros. ¿Cambió algo en tu rutina?'})
      }
    }
  }
  if(p.routine){
    const days=new Set(available.filter(m=>m.mine&&!m.private&&!m.excluded).map(m=>m.day))
    const active=n=>days.has(dayKey(shift(now,-n)))
    if(!active(1)&&!active(2)&&[3,4,5,6,7,8,9].filter(active).length>=4)
      list.push({kind:'routine',text:'Solíamos conversar varios días por semana y hemos tenido una pausa. ¿Cómo han sido estos días?'})
  }
  return list
}

// El registro de entrega guarda claves, nunca copias de las conversaciones.
export function invitation(s,now=new Date()){
  const p={...defaults,...s.initiative}
  const time=clock(now),day=dayKey(now)
  if(s.chats?.some(c=>c.id===s.thread&&(c.private||c.mirror))||s.mirrorTurn?.pending||s.mirrorTurn?.draft?.trim()||s.mirrorTurn?.quote!=null)return null
  if(!p.enabled||time<minutes(p.start)||time>=minutes(p.end)||s.quietUntil>+now||
    s.pending||s.draft?.trim()||s.quote!=null)return null
  const last=[...s.messages,...(s.mirror||[])].reduce((a,b)=>a?.at>b.at?a:b,null)
  if(last?.at&&!last.greeting&&+now-last.at<30*60000)return null
  const log=s.invitations?.day===day?s.invitations:{day,seen:[]}
  const blocked=log.seen.length>=p.limit||+now-s.invitations?.at<90*60000
  if(blocked&&(!log.active||+now-log.at>=60*60000))return null
  const options=candidates(s,now,p)
  const active=options.find(item=>(item.key||item.kind)===log.active)
  if(active&&log.day===day&&log.at>=Number(last?.at||0)&&+now-log.at<60*60000)return active
  if(blocked)return null
  const next=options.find(item=>!log.seen.includes(item.kind))
  if(!next)return null
  if(next.row)adjustEvent(next.row,{asked:next.key})
  log.seen.push(next.kind)
  if(next.relationship){
    const {m,pos}=next.relationship
    if(m)(m.relAsked??=[]).push(pos)
    else next.relationship.asked=true
  }
  log.active=next.key||next.kind
  log.at=+now
  s.invitations=log
  return next
}

export function respond(s,item,now=new Date()){
  const day=dayKey(now)
  if(s.chooseThread){if(!s.chats)s.thread=day;s.chooseThread=false}
  s.messages.push({text:item.text,day,at:+now,thread:s.thread||'original',initiative:true,
    dependencies:item.dependencies||(item.source?[item.source.at]:undefined)})
  delete s.invitations.active
}

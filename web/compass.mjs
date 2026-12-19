import {dayKey,fold} from './chat.mjs'
import {corrected} from './knowledge.mjs'
import {resolutions} from './follow.mjs'
import {decisionText,goalText,relationshipBlocked,relationshipIndex} from './relationships.mjs'

export const compassFields={
  current:['Quién soy actualmente','¿Cómo te describirías hoy y qué experiencia reciente lo muestra?',/^(?:hoy )?(?:soy|me considero|me describo como) (.+)/],
  future:['Quién quiero llegar a ser','¿Qué te gustaría hacer de otra manera en la persona que quieres llegar a ser?',/^(?:quiero (?:llegar a )?ser|me gustaria (?:llegar a )?ser|aspiro a ser) (.+)/],
  values:['Mis valores fundamentales','Piensa en una decisión que te dejó en paz. ¿Qué fue importante para ti al tomarla?',/^(?:yo )?(?:valoro|mis valores (?:son|incluyen)|mi valor fundamental es|para mi es fundamental) (.+)/],
  principles:['Mis principios','¿Qué regla personal te orienta cuando una decisión se pone difícil?',/^(?:mi principio es|mis principios son|me guio por (?:el principio de )?) (.+)/],
  priorities:['Mis prioridades','Si tu semana tuviera espacio para una cosa más, ¿qué protegerías y por qué?',/^(?:(?:ahora|hoy) )?(?:mi (?:nueva |principal )?prioridad es|mis prioridades son|mi prioridad ahora es) (.+)/],
  limits:['Mis límites no negociables','¿En qué situación dirías que no, aunque decir que sí tuviera ventajas?',/^(?:mi limite(?: no negociable)? es|mis limites(?: no negociables)? son|no(?: es)? negociable para mi) (.+)/],
  success:['Mi definición de éxito','¿Qué te haría sentir que te está yendo bien aunque nadie más lo viera?',/^(?:para mi,? (?:el )?exito es|mi definicion de exito es|tener exito para mi es) (.+)/],
  happiness:['Mi definición de felicidad','¿En qué momento reciente sentiste que estabas viviendo como quieres?',/^(?:para mi,? (?:la )?felicidad es|mi definicion de felicidad es|ser feliz para mi es|me hace feliz) (.+)/],
  motivations:['Mis motivaciones','¿Qué te mueve a seguir cuando nadie te está pidiendo que lo hagas?',/^(?:me motiva|mis motivaciones son|lo que me mueve es) (.+)/],
  fears:['Mis principales temores','¿Qué temor suele pesar más cuando tienes que elegir algo importante?',/^(?:mi (?:mayor|principal) temor es|mis principales temores son|temo|me da miedo) (.+)/],
  tradeoffs:['Lo que estoy dispuesto a sacrificar','¿A qué estarías dispuesto a renunciar por algo que te importa más?',/^(?:estoy dispuest[oa] a (?:sacrificar|renunciar a)|puedo sacrificar) (.+)/],
  essential:['Lo que no estoy dispuesto a sacrificar','¿Qué quieres proteger incluso si conseguir una meta te exige ceder en otras cosas?',/^(?:no estoy dispuest[oa] a (?:sacrificar|renunciar a)|no quiero sacrificar) (.+)/],
  year1:['Mi visión a un año','¿Cómo te gustaría que fuera un día normal de tu vida dentro de un año?',/^(?:en|dentro de|de aqui a) (?:1|un) ano,? (?:quiero|me veo|me gustaria) (.+)/],
  year3:['Mi visión a tres años','¿Qué te gustaría haber cambiado o construido dentro de tres años?',/^(?:en|dentro de|de aqui a) (?:3|tres) anos,? (?:quiero|me veo|me gustaria) (.+)/],
  year5:['Mi visión a cinco años','¿Qué quisieras que tuviera un lugar estable en tu vida dentro de cinco años?',/^(?:en|dentro de|de aqui a) (?:5|cinco) anos,? (?:quiero|me veo|me gustaria) (.+)/],
  year10:['Mi visión a diez años','¿Cómo te gustaría vivir dentro de diez años y qué quisieras cuidar desde hoy?',/^(?:en|dentro de|de aqui a) (?:10|diez) anos,? (?:quiero|me veo|me gustaria) (.+)/],
  legacy:['El legado que me gustaría dejar','¿Qué te gustaría que quedara en otras personas o en tu comunidad por lo que hiciste?',/^(?:mi legado (?:seria|es)|(?:quiero|me gustaria) dejar (?:como legado|el legado de)) (.+)/]
}

const limit=700
const clean=text=>text.trim().slice(0,limit)
const dateLabel=at=>new Date(at).toLocaleDateString('es-CO')
const keywords=text=>new Set((fold(text).match(/[a-z0-9]{4,}/g)||[]).filter(w=>!['quiero','desde','tengo','sobre','porque','cuando','puedo','puede','hace','como','para','esta','esto','hacia','hice','hacer','vivir'].includes(w)).map(w=>w.endsWith('s')?w.slice(0,-1):w))
const statements=text=>text.split(/(?<=[.!?])\s+|\n+/u).map(line=>line.trim())
  .filter(line=>!/[¿?«»“”"]/.test(line)&&!/\b(?:dijo|dice|dijeron|decia|me conto|segun)\b/.test(fold(line)))
const statedPriorities=/^(?:(?:yo )?(?:rechace|acepte|deje|elegi|decidi|renuncie|preferi))\b[^.!?]+\bporque (?:para mi (?:era|es) mas importante|queria cuidar|queria proteger|queria priorizar) (.+)/
function declaration(line,pattern){
  line=line.normalize('NFC')
  const match=pattern.exec(fold(line))
  return match?clean(line.slice(match[0].length-match[1].length).replace(/[.!]+$/,'')):''
}
// Una huella identifica una versión concreta sin duplicar todo el texto de origen.
function signature(text){
  let hash=2166136261
  for(const ch of text)hash=Math.imul(hash^ch.codePointAt(0),16777619)
  return (hash>>>0).toString(36)
}

export function compassRecords(s){
  const privateIds=new Set((s.chats||[]).filter(c=>c.private).map(c=>c.id))
  const chats=new Map((s.chats||[]).map(c=>[c.id,c]))
  const answers=new Set(),rows=new Map()
  for(const m of [...s.messages,...(s.mirror||[])]){
    const topic=chats.get(m.thread)?.compassField
    if(!m.mine||!m.at||m.open||m.private||privateIds.has(m.thread)||m.excluded||m.relForgotten||m.file||
      Object.values(m.follow||{}).some(r=>r.status==='Silenciado'))continue
    const origin=m.diary?'Diario':m.fromMirror||s.mirror?.includes(m)?'El Espejo':'Chat'
    const text=corrected(m)
    const guided=Object.hasOwn(compassFields,topic)&&!answers.has(m.thread)&&
      text.trim().split(/\s+/u).length>=3&&!/^[¿?]|^no (?:se|sé)\b/i.test(text.trim())
    const add=(field,value,fragment)=>{
      if(!value)return
      const key=[m.at,field,signature(fragment)].join(':')
      rows.set(key,{key,field,text:value,m,at:m.at,origin})
    }
    if(guided){
      answers.add(m.thread)
      add(topic,clean(text),text)
    }
    for(const line of statements(text)){
      for(const [field,[,,rx]] of Object.entries(compassFields)){
        if(guided&&topic===field)continue
        const value=declaration(line,rx)||(field==='priorities'?declaration(line,statedPriorities):'')
        add(field,value,line)
      }
    }
  }
  // Un resultado registrado también puede contener una reflexión explícita.
  for(const d of s.decisions||[]){
    if(!d.outcomeAt||!d.outcome||d.private||d.excluded)continue
    for(const line of statements(d.outcome).map(text=>text.replace(/^aprend[ií] que /i,'')))for(const [field,[,,rx]] of Object.entries(compassFields)){
      const text=declaration(line,rx)||(field==='priorities'?declaration(line,statedPriorities):'')
      if(!text)continue
      const key=[d.outcomeAt,field,signature(line)].join(':')
      rows.set(key,{key,field,text,m:{decision:d.id,text:decisionText(d)},at:d.outcomeAt,origin:'Decisiones'})
    }
  }
  return rows
}

export function currentCompass(s,records=compassRecords(s)){
  return Object.keys(compassFields).flatMap(field=>{
    const versions=s.compass?.fields?.[field]||[]
    const last=versions.at(-1)
    if(!last?.text||last.from&&!records.has(last.from))return []
    return [{...last,field,label:compassFields[field][0],key:'compass:'+last.id}]
  })
}

export function compassProposals(s,records=compassRecords(s)){
  const active=new Map(currentCompass(s,records).map(row=>[row.field,row]))
  return [...records.values()].filter(row=>{
    const previous=(s.compass?.fields?.[row.field]||[]).at(-1)
    return !s.compass?.dismissed?.[row.key]&&(!previous||row.at>previous.at)&&
      fold(active.get(row.field)?.text||'')!==fold(row.text)
  }).sort((a,b)=>b.at-a.at)
}

const stateOf=s=>s.compass??={fields:{},dismissed:{}}
export function saveCompass(s,field,value,{from,reason='',now=Date.now()}={}){
  if(!Object.hasOwn(compassFields,field))return false
  const records=compassRecords(s)
  if(from&&records.get(from)?.field!==field)return false
  const text=clean(value), compass=stateOf(s)
  const versions=compass.fields[field]??=[]
  if(from)compass.dismissed[from]=true
  if(versions.at(-1)?.text!==text||versions.at(-1)?.from!==from){
    versions.push({id:crypto.randomUUID(),text,from,reason:clean(reason),at:now})
    delete s.reflection
    s.revision=(s.revision||0)+1
    s.decisionRevision=(s.decisionRevision||0)+1
  }
  reconcileCompass(s)
  return true
}
export function dismissCompass(s,key){
  stateOf(s).dismissed[key]=true
}
export function recordCompassReview(s,{cadence,notes},now=Date.now()){
  const compass=stateOf(s)
  compass.cadence=cadence
  compass.reviews??=[]
  compass.reviews.push({at:now,notes:clean(notes)})
}
export function nextCompassReview(s){
  const {cadence,reviews}=s.compass||{}
  if(!cadence||!reviews?.length)return ''
  const due=new Date(reviews.at(-1).at)
  due.setDate(due.getDate()+cadence)
  return dayKey(due)
}

export function relevantCompass(s,query,{overview=false,mode,index,records}={}){
  const terms=keywords(query)
  const topic=fold(query)
  const whole=/brujula|quien soy|quien quiero ser|mis valores|mis prioridades|coherencia personal|vision de vida/.test(topic)
  const practical=/\b(?:decid\w*|considero|acept\w*|rechaz\w*|proyecto|propuesta|alternativas?|fines de semana|tiempo|horario|habitos?|objetivos?|sacrific\w*)\b/.test(topic)
  const guiding=new Set(['current','future','values','principles','priorities','limits','tradeoffs','essential'])
  if(mode&&!index)index=relationshipIndex(s)
  if(mode&&!records)records=compassRecords(s)
  return currentCompass(s,records).filter(row=>{
    if(!mode||!index)return true
    const origin=row.from&&records?.get(row.from)?.m
    return !origin?.excluded&&!relationshipBlocked(index,row.text,mode)&&!relationshipBlocked(index,origin,mode)
  }).map(row=>({row,score:2*[...keywords(row.text)].filter(w=>terms.has(w)).length+(guiding.has(row.field)?1:0)}))
    .filter(({row,score})=>whole||overview||score>=2||practical&&guiding.has(row.field))
    .sort((a,b)=>b.score-a.score||b.row.at-a.row.at)
    .slice(0,whole||overview&&mode==='mirror'?17:practical||overview?8:5).map(item=>item.row)
}

export function compassActivity(s,today=dayKey(Date.now())){
  const result=[]
  for(const d of s.decisions||[]){
    if(d.private||d.excluded)continue
    const choiceAt=d.choiceAt||(d.snapshot?.choice===d.choice?d.snapshot?.at:undefined)
    const label='Decisión · '+d.question
    for(const [kind,at,text] of [['Elección',choiceAt,d.choice],['Resultado',d.outcomeAt,d.outcome]]){
      if(!at||!text)continue
      const context=kind==='Elección'?d.context:d.choice
      const relato=kind+': '+text+(context?' · '+(kind==='Elección'?'Contexto registrado: ':'Elección registrada: ')+context:'')
      result.push({key:'compass-evidence:decision:'+d.id+':'+kind+':'+at+':'+signature(label+relato),
        kind,label,text:relato,at,day:dayKey(at),decision:d.id,related:decisionText(d)})
    }
  }
  for(const g of s.goals||[]){
    if(g.private||g.excluded)continue
    for(const step of [g,...(g.steps||[])]){
      const kind=step.kind===2?'Hábito registrado':'Objetivo o paso completado'
      const entries=step.kind===2?Object.entries(step.days||{}).filter(([,value])=>value===true):[[step.done,true]]
      for(const [day] of entries){
        if(!day||day>today)continue
        const at=Date.parse(day+'T12:00:00')
        if(!Number.isFinite(at))continue
        const label='Objetivos · '+g.title
        result.push({key:'compass-evidence:goal:'+signature(JSON.stringify([g.created,g.title,step.created,step.title,day])),
          label,kind,text:step.title,at,day,goal:g.title,related:goalText(g),dayOnly:true})
      }
    }
  }
  return result.sort((a,b)=>b.at-a.at)
}

export function compassMirrorLines(s,chatLines,index=relationshipIndex(s),records=compassRecords(s)){
  const superseded=new Set(Object.values(s.compass?.fields||{}).flatMap(rows=>rows.slice(0,-1)
    .map(row=>records.get(row.from)?.m).filter(Boolean)))
  const recent=chatLines.filter(row=>!superseded.has(s.messages[row.id]))
  const {anchors,activity}=mirrorCompassEvidence(s,index,records)
  if(!anchors.length)return recent
  const protectedEvidence=new Set([...s.messages,...(s.mirror||[])].filter(m=>m.fromMirror).flatMap(m=>m.evidence||[]))
  for(const row of resolutions(s))if(row.type!=='Contradicción real')
    for(const ref of row.refs)for(const key of ref.evidence||[])protectedEvidence.add(key)
  const extra=[...anchors,...activity.filter(row=>!protectedEvidence.has(row.key)).slice(0,18)]
    .map((row,i)=>({...row,id:-i-1}))
  return [...recent,...extra]
}

export function mirrorCompassEvidence(s,index=relationshipIndex(s),records=compassRecords(s)){
  const anchors=relevantCompass(s,'',{overview:true,mode:'mirror',index,records})
    .map(row=>({key:row.key,tipo:'Brújula confirmada',campo:row.label,fecha:dayKey(row.at),at:row.at,texto:row.text.slice(0,400)}))
  const activity=anchors.length?compassActivity(s).filter(row=>!relationshipBlocked(index,row.related,'mirror'))
    .map(row=>({key:row.key,tipo:row.kind,campo:row.label,fecha:row.day,at:row.at,diaCompleto:row.dayOnly,texto:row.text.slice(0,400)})):[]
  return {anchors,activity}
}

export function canCompareCompass(lines){
  const anchors=lines.filter(line=>line.tipo==='Brújula confirmada').length
  return lines.filter(line=>line.id>=0).length>=2||anchors>0&&lines.length>anchors
}

export function reconcileCompass(s){
  if(!s.compass)return false
  const records=compassRecords(s)
  let changed=false
  for(const key of Object.keys(s.compass.dismissed||{}))if(!records.has(key)){
    delete s.compass.dismissed[key]
    changed=true
  }
  for(const versions of Object.values(s.compass.fields||{}))for(const row of versions){
    if(row.from&&!records.has(row.from)&&row.text){
      row.text=''
      delete row.reason
      changed=true
    }
  }
  const index=relationshipIndex(s)
  const keys=new Set([...currentCompass(s,records).map(row=>row.key),...compassActivity(s).map(row=>row.key)])
  const {anchors,activity}=mirrorCompassEvidence(s,index,records)
  const mirrorKeys=new Set([...anchors,...activity].map(row=>row.key))
  const affected=(m,mode)=>m?.dependencies?.some(key=>typeof key==='string'&&
    (key.startsWith('compass:')||key.startsWith('compass-evidence:'))&&
    !(mode==='mirror'?mirrorKeys:keys).has(key))
  if(affected(s.reflection)){delete s.reflection;changed=true}
  for(const d of s.decisions||[])if(affected(d.analysis)){delete d.analysis;changed=true}
  for(const m of [...s.messages,...(s.mirror||[])]){
    if(affected(m.feeling)){delete m.feeling;changed=true}
    if(m.mine||!affected(m,m.fromMirror||s.mirror?.includes(m)?'mirror':undefined))continue
    m.text='Lectura retirada por un cambio en Mi brújula personal o en sus fuentes.'
    m.excluded=true
    delete m.ids
    delete m.evidence
    delete m.used
    delete m.dependencies
    changed=true
  }
  if(changed){
    s.revision=(s.revision||0)+1
    s.decisionRevision=(s.decisionRevision||0)+1
  }
  return changed
}

export function compassDate(at){return dateLabel(at)}

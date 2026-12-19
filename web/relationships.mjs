import {fold} from './chat.mjs'
import {corrected} from './knowledge.mjs'

export const personFields={
  name:'Nombre',nickname:'Apodo',relation:'Tipo de relación',met:'Cómo nos conocimos',
  importance:'Importancia para mí',information:'Información compartida',feeling:'Cómo me siento'
}
export const relationshipKinds={
  event:'Acontecimiento',positive:'Momento positivo',conflict:'Conflicto',boundary:'Límite personal',
  pending:'Asunto pendiente',change:'Cambio en la relación',interaction:'Interacción',feeling:'Cómo me siento',
  information:'Información compartida'
}
const permissions=['initiative','decision','evolution']
const roles='mejor amig[oa]|mam[aá]|madre|pap[aá]|padre|herman[oa]|abuel[oa]|prim[oa]|t[ií][oa]|pareja|expareja|novi[oa]|espos[oa]|hij[oa]|amig[oa]|roomie|compañer[oa] de (?:apartamento|piso|casa)|compañer[oa]|jefe'
const roleRef=new RegExp('\\bmi ('+roles+')(?=$|[^\\p{L}])','giu')
const roleKey=value=>fold(value).replace(/^(?:mi )/,'').replace(/^companer[oa] de (apartamento|piso|casa)$/,'roomie').replace(/^(madre|mama)$/,'mama').replace(/^(padre|papa)$/,'papa')
const proper="[A-ZÁÉÍÓÚÑ][a-záéíóúñü]+"
const namePart='('+proper+'(?: '+proper+')?)'
const rolePart='('+roles+')'
const introductions=[
  [new RegExp('^[Mm]i '+rolePart+' (?:se llama|es) '+namePart+'(?=$|[,.!])','u'),1,2],
  [new RegExp('^'+namePart+' es mi '+rolePart+'(?=$|[,.! ])','u'),2,1],
  [new RegExp('^[Mm]i '+rolePart+'(?:,)? '+namePart+'(?=$|[,.! ])','u'),1,2],
  [new RegExp('^[Tt]engo un[ao]? '+rolePart+' (?:que se llama|llamad[oa]) '+namePart+'(?=$|[,.! ])','u'),1,2]
]
const firstName=new RegExp('(?:^|[,.] )(?:[Aa]yer |[Hh]oy )?(?:[Cc]onocí a|[Hh]ablé con|[Dd]iscutí con|[Ss]alí con|[Mm]e reuní con|[Cc]elebré con|[Aa]lmorcé con|[Cc]ené con|[Vv]i a|[Mm]e refiero a|[Hh]ablo de) '+namePart+'(?=$|[,.! ])','u')
const sharedAction=new RegExp('^'+namePart+' (?:y yo|me (?:llamó|escribió|visitó|invitó)|vino a verme)(?=$|[,.! ])','u')
const namedStatement=new RegExp('^'+namePart+' (?:es (?:muy )?importante para m[ií]|significa mucho para m[ií]|me (?:dijo|contó|ayudó|respondió)|dijo|contó)(?=$|[,.! ])','u')
const pronoun=/\b(?:ella|ellas|ellos)\b|(?<!\p{L})él(?!\p{L})/iu
const ambiguousPronoun=/\b(?:ellas|ellos)\b/iu
const newPerson=new RegExp('\\b(?:otr[oa] (?:'+roles+')|persona distinta)\\b','iu')
const sensitive=/\b(?:contrase[ñn]a|password|pin|credencial|api key|token|c[eé]dula|direcci[oó]n|documento de identidad|tel[eé]fono|correo electr[oó]nico)\b|@|\b\d{6,}\b|https?:\/\//iu
const speculative=/\b(?:creo|supongo|imagino|parece|pienso que|tal vez|quiz[aá]s?|siento que|seguro que|a lo mejor|interpreto)\b/iu
const relationalClaim=/\b(?:quiere|quería|odia|intenta|pretende|siente|es (?:narcisista|bipolar|manipulador[ao]?|t[oó]xic[oa]))\b/iu
const importance=/\b(?:es (?:muy )?importante para m[ií]|significa mucho para m[ií])(?=$|[^\p{L}])/iu
const normalized=value=>fold(value).replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const contains=(haystack,term)=>term&&(' '+haystack+' ').includes(' '+term+' ')
const split=text=>text.split(/(?<=[.!?])\s+|\n+/u).map(line=>line.trim()).filter(Boolean)
const statement=line=>!/["«»“”¿?]/u.test(line)&&!sensitive.test(line)&&!/^(?:si |imaginemos|por ejemplo|no es cierto|en la novela|en la serie)/iu.test(line)
const clip=(line,max=300)=>line.trim().slice(0,max)
const label=fields=>fields.name||fields.nickname||(fields.relation?'Mi '+fields.relation:'')
export const decisionText=d=>[d.question,d.context,...(d.options||[]),d.choice,d.outcome,...Object.values(d.reasoning||{})].join(' ')
export const shareableRelationshipText=text=>typeof text==='string'&&!sensitive.test(text)?text:undefined

function identity(line){
  if(!statement(line)||speculative.test(line))return {}
  for(const [pattern,relation,name] of introductions){
    const match=line.match(pattern)
    if(match)return {name:match[name],relation:match[relation]}
  }
  const refs=[...line.matchAll(roleRef)]
  return {name:line.match(firstName)?.[1]||line.match(sharedAction)?.[1]||line.match(namedStatement)?.[1],relation:refs.length===1?refs[0][1]:undefined}
}

function eligible(s){
  const privateIds=new Set(s.chats?.filter(c=>c.private).map(c=>c.id))
  return (s.messages||[]).map((m,i)=>({m,i,thread:m.thread||'chat',origin:'Chat'}))
    .filter(({m})=>m.mine&&!m.private&&!m.excluded&&!privateIds.has(m.thread)
      &&!Object.values(m.follow||{}).some(row=>row.status==='Silenciado')
      &&typeof m.text==='string'&&!m.text.startsWith('📎 '))
    .sort((a,b)=>(a.m.at||0)-(b.m.at||0))
}

// Las fichas descubiertas dependen de su fuente. La clave viaja con el mensaje al editar el chat.
export function preparePeople(s){
  let changed=false
  for(const {m} of eligible(s)){
    if(m.relKey||m.relForgotten)continue
    if(!split(corrected(m)).some(line=>{const {name,relation}=identity(line);return name||relation}))continue
    m.relKey=crypto.randomUUID()
    changed=true
  }
  return changed
}

function matchPeople(people,text){
  const norm=normalized(text)
  if(!norm)return []
  const refs=[...text.matchAll(roleRef)].map(match=>roleKey(match[1]))
  if(/\bmis (papas|padres)\b/.test(norm))refs.push('mama','papa')
  return [...people.values()].filter(p=>{
    if([p.fields.name,p.fields.nickname,...p.aliases].some(value=>typeof value==='string'&&contains(norm,normalized(value))))return true
    return [p.fields.relation,...p.roles].some(value=>value&&refs.includes(roleKey(value)))
  })
}

function classify(line){
  const text=fold(line)
  const reading=speculative.test(line)||relationalClaim.test(line)
  if(/\bse llama\b/.test(text))return ['information','Relato']
  if(reading)return ['information','Interpretación mía']
  if(/\b(?:nos conocimos|conoci a)\b/.test(text))return ['event','Relato']
  if(/\b(?:no (?:acepto|tolero|permito)|mi limite|puse un limite|le pedi que no|quiero poner un limite)\b/.test(text))return ['boundary','Límite que expresé']
  if(/\b(?:quedo pendiente|nos falta|aun no hablamos|todavia no hable|quiero (?:aclarar|hablar|disculparme)|tengo que|debo|quedamos en|me falta|pendiente)\b/.test(text))return ['pending','Pendiente que mencioné']
  if(/\b(?:no|nunca) (?:nos )?(?:hable|hablamos|discuti|discutimos|pelee|peleamos|vi|vimos|llame|llamo|escribi|escribio|sali|salimos)\b/.test(text))return ['information','Relato']
  if(/\b(?:discutimos|discuti|peleamos|pelee|discusion|conflicto|desacuerdo)\b/.test(text))return ['conflict','Relato']
  if(/\b(?:celebramos|celebre|disfrutamos|disfrute|la pasamos bien|lo pasamos bien|nos reimos|me encanto|me alegro)\b/.test(text))return ['positive','Relato']
  if(/\b(?:nos reconciliamos|hicimos las paces|terminamos la relacion|nos distanciamos|nos acercamos|nuestra relacion (?:mejoro|empeoro|cambio)|ahora nos llevamos)\b/.test(text))return ['change','Relato']
  if(/\b(?:me siento|me senti|me duele|me molesta|me incomoda|me preocupa|me alegra|me hace feliz)\b/.test(text))return ['feeling','Cómo me siento']
  if(/\b(?:entrevista|cita|reunion|viaje|cumpleanos|boda|graduacion|mudanza|cirugia)\b/.test(text))return ['event','Relato']
  if(/\b(?:hable|hablamos|nos vimos|vi a|salimos|sali|nos reunimos|me reuni|llame|llamo|escribi|escribio|almorce|cene|pasamos)\b/.test(text))return ['interaction','Relato']
  return ['information','Relato']
}

function compatiblePronoun(p,text){
  if(!p||ambiguousPronoun.test(text))return false
  const role=p.fields.relation&&roleKey(p.fields.relation)
  if(!role)return true
  if(/\bella\b/iu.test(text))return !/^(?:papa|hermano|abuelo|tio|primo|hijo|esposo|novio|(?:mejor )?amigo)$/.test(role)
  return !/^(?:mama|hermana|abuela|tia|prima|hija|esposa|novia|(?:mejor )?amiga)$/.test(role)
}

function createPerson(id){
  return {id,fields:{},fieldSources:{},aliases:new Set(),roles:new Set(),timeline:[],exclude:{}}
}

function record(p,row,lines,facts,base,keepIdentity){
  const {m}=row
  function field(key,value,pos){
    const identityField=['name','nickname','relation'].includes(key)
    if(value&&!(key in p.manualFields)&&(!identityField||!p.fieldSources[key]||m.relKey===p.config?.anchorKey)){
      p.fields[key]=value
      p.fieldSources[key]={...row,pos}
    }
  }
  for(const [pos,line] of lines.entries()){
    if(!statement(line)||m.relOmit?.includes(pos))continue
    if(lines.length>1&&!m.relPerson&&!facts[pos]?.name&&!facts[pos]?.relation&&
      !matchPeople(new Map([[p.id,p]]),line).length&&!pronoun.test(line)&&
      !importance.test(line)&&
      !/^(?:nos conocimos|su apodo es|le digo|le decimos|nos reconciliamos|discutimos|peleamos|nos vimos|me siento)\b/iu.test(line))continue
    const found=keepIdentity?facts[pos]||{}:{}
    if(found.name){p.aliases.add(found.name);field('name',found.name,pos)}
    if(found.relation){p.roles.add(found.relation);field('relation',found.relation,pos)}
    const nickname=keepIdentity&&!speculative.test(line)&&line.match(/(?:su apodo es|le digo|le decimos) ([\p{L}][\p{L} -]{0,35})(?=[.!]|$)/iu)?.[1]
    if(nickname){p.aliases.add(nickname);field('nickname',nickname,pos)}
    const [kind,type]=classify(line)
    if(type!=='Interpretación mía'){
      if(/\b(nos conocimos|conocí a)\b/iu.test(line))field('met',clip(line),pos)
      if(importance.test(line))field('importance',clip(line),pos)
      if(kind==='feeling')field('feeling',clip(line),pos)
    }
    const edited=m.relEdits?.[pos]
    p.timeline.push({...row,key:base+':'+pos,pos,text:edited?.text||clip(line),
      kind:edited?.kind||kind,type:edited?.type||type,closed:!!edited?.closed,at:m.at||0})
  }
}

export function relationshipIndex(s,{liveThread}={}){
  const groups=new Map()
  const people=new Map(), bindings=new Map(), unclear=[], recent=new Map(), sourcePeople=new Map(), awaiting=new Map()
  for(const config of s.people||[]){
    const p=createPerson(config.id)
    p.config=config
    p.manualFields=config.fields||{}
    Object.assign(p.fields,p.manualFields)
    for(const alias of config.aliases||[])p.aliases.add(alias)
    p.exclude=config.exclude||{}
    p.timeline.push(...(config.entries||[]))
    people.set(p.id,p)
  }
  for(const row of eligible(s)){
    const {m,thread,origin,i}=row
    if(m.relForgotten||m.open&&thread!==liveThread)continue
    if(Array.isArray(m.relLinks)&&m.relLinks.length){
      sourcePeople.set(m,m.relLinks.map(id=>people.get(id)).filter(Boolean))
      continue
    }
    const lines=split(corrected(m)),facts=lines.map((line,pos)=>m.relOmit?.includes(pos)?{}:identity(line))
    const introductions=facts.filter(item=>item.name||item.relation)
    const names=[...new Set(introductions.map(item=>item.name).filter(Boolean))]
    const roles=[...new Set(introductions.map(item=>item.relation).filter(Boolean).map(roleKey))]
    const matches=matchPeople(people,corrected(m))
    const name=names[0],relation=introductions.find(item=>item.relation)?.relation
    const named=name&&matchPeople(people,name)
    const byRole=relation&&matchPeople(people,'mi '+relation)
    const multi=/\bmis (papas|padres)\b/.test(fold(corrected(m)))||
      /\b[A-ZÁÉÍÓÚÑ][a-záéíóúñü]+ y [A-ZÁÉÍÓÚÑ][a-záéíóúñü]+\b/u.test(corrected(m))||names.length>1||roles.length>1||[...corrected(m).matchAll(roleRef)].length>1&&
      new Set([...corrected(m).matchAll(roleRef)].map(match=>roleKey(match[1]))).size>1
    const quote=s.messages[m.quote]
    const last=recent.get(thread)
    const proximal=last&&m.at&&last.at&&m.at>=last.at&&m.at-last.at<=20*60000?last.person:null
    const forced=people.get(m.relPerson)
    const key=m.relKey||origin+'-'+i+'-'+(m.at||0)
    const reference=corrected(m)
    // Un grupo sirve para el contexto, sin adjudicar cada frase a una ficha individual.
    if(!forced&&multi){
      groups.set(thread,matches)
    }else if(!forced&&ambiguousPronoun.test(reference)&&!names.length&&!roles.length&&!matches.length){
      const group=quote?sourcePeople.get(quote):groups.get(thread)
      if(group?.length){
        sourcePeople.set(m,group)
        continue
      }
    }else if(matches.length||name||roles.length)groups.delete(thread)
    const candidates=named?.length?named:matches
    const isPronoun=pronoun.test(reference)
    const quoted=quote&&bindings.get(quote)
    const contextual=quoted||proximal
    const roleOnly=roles.length===1&&!name&&!multi
    const namedIntroduction=introductions.some(item=>item.name&&item.relation)
    let p=forced
    if(!p&&!multi&&candidates.length===1&&!newPerson.test(reference)){
      const candidate=candidates[0]
      if((!name||named?.length||namedIntroduction&&!candidate.fields.name)&&
        (!relation||!candidate.fields.relation||roleKey(candidate.fields.relation)===roleKey(relation)||named?.length))p=candidate
    }
    if(!p&&!multi&&!candidates.length&&isPronoun&&!names.length&&!roles.length&&compatiblePronoun(contextual,reference))p=contextual
    if(!p&&roleOnly&&/^companer[oa]$/.test(roles[0])&&!/\bmi companer[oa] de\b/.test(fold(reference))){
      const roommates=matchPeople(people,'mi roomie')
      if(roommates.length===1){sourcePeople.set(m,roommates);continue}
    }
    if(!p&&!multi&&(name||roleOnly)&&(!candidates.length||
      name&&!named?.length&&namedIntroduction&&!isPronoun&&byRole?.every(item=>item.fields.name))){
      p=people.get(key)
      if(!p){
        p=createPerson(key)
        p.manualFields={}
        people.set(p.id,p)
      }
    }
    sourcePeople.set(m,forced?[forced]:p?[...new Set([...matches,p])]:matches)
    if(!p){
      if(multi||candidates.length||isPronoun||names.length||roles.length||newPerson.test(reference)){
        recent.delete(thread)
        if((multi||candidates.length>1||isPronoun||name||newPerson.test(reference))&&!sensitive.test(reference)){
          const item={...row,ask:!multi,candidates:candidates.map(person=>person.id)}
          unclear.push(item)
          if(item.ask)awaiting.set(thread,item)
        }
      }else {
        awaiting.delete(thread)
        if(lines.some(statement))recent.delete(thread)
      }
      continue
    }
    if(!m.open&&statement(reference)&&!p.manualFields.relation&&roleKey(p.fields.relation||'')==='roomie'&&
      /\bya no (?:vive conmigo|es mi (?:roomie|compañer[oa] de apartamento))\b/iu.test(reference)){
      p.roles.clear()
      p.fields.relation='antiguo roomie'
      p.fieldSources.relation={...row,pos:0}
    }
    bindings.set(m,p)
    // Una pregunta orienta el turno, pero no añade evidencia ni cambia el antecedente.
    if(!lines.some(statement))continue
    recent.set(thread,{person:p,at:m.at})
    const prior=awaiting.get(thread)
    const explicit=/^(?:me refiero a|hablo de) /iu.test(reference)||
      normalized(reference)===normalized(p.fields.name||p.fields.nickname||'')
    if(prior&&explicit&&(quote===prior.m||m.at-prior.m.at<=20*60000&&m.at>=prior.m.at)){
      unclear.splice(unclear.indexOf(prior),1)
      bindings.set(prior.m,p)
      sourcePeople.set(prior.m,[p])
      if(!m.open&&!prior.m.open)record(p,prior,split(corrected(prior.m)),[],prior.m.relKey||prior.origin+'-'+prior.i,false)
    }
    awaiting.delete(thread)
    if(!m.open)record(p,row,lines,facts,key,!forced||m.relKeepIdentity)
    else if(!p.config&&!p.timeline.length&&p.id===key)Object.assign(p.fields,Object.fromEntries(Object.entries(identity(lines.find(statement))).filter(([,value])=>value)))
  }
  for(const p of people.values()){
    p.label=label(p.fields)
    p.timeline.sort((a,b)=>b.at-a.at||(b.i??0)-(a.i??0)||(b.pos??0)-(a.pos??0))
  }
  return {people,bindings,unclear,sourcePeople,confirmedOnly:!!s.peopleSetup,match:text=>matchPeople(people,text)}
}

// Conserva las fichas que ya existían antes de introducir la confirmación.
export function initializePeople(s){
  if(s.peopleSetup)return false
  const index=relationshipIndex(s)
  for(const p of index.people.values()){
    if(p.config||!p.fields.name)continue
    setPerson(s,{id:p.id,fields:Object.fromEntries(['name','nickname','relation']
      .map(key=>[key,p.fields[key]||'']))})
  }
  s.peopleSetup=true
  return true
}

export function relationshipBlocked(index,value,mode){
  if(typeof value==='string')return index.match(value).some(p=>p.exclude[mode])
  return !!value?.relForgotten||index.sourcePeople.get(value)?.some(p=>p.exclude[mode])||
    value?.dependencies?.some(key=>typeof key==='string'&&key.startsWith('person:')&&index.people.get(key.slice(7))?.exclude[mode])||
    !!value?.text&&index.match(value.text).some(p=>p.exclude[mode])
}

export function relevantPeople(index,query,turn=[],mode){
  const direct=new Set(index.match(query))
  if(!direct.size&&/\bmi companer[oa]\b/.test(fold(query))&&!/ de /i.test(query)){
    const roommates=index.match('mi roomie')
    if(roommates.length===1)direct.add(roommates[0])
  }
  const unresolved=turn.some(m=>index.unclear.some(row=>row.m===m))
  for(const m of turn){
    for(const person of index.sourcePeople.get(m)||[])direct.add(person)
    const p=index.bindings.get(m)
    if(p)direct.add(p)
  }
  return {uncertain:unresolved,people:[...direct].filter(p=>p.label&&(!index.confirmedOnly||p.config)&&!p.exclude[mode]&&(p.timeline.length||p.config)).slice(0,4)}
}

export function personConfig(s,id){
  const list=s.people??=[]
  let config=list.find(person=>person.id===id)
  if(!config){config={id};list.push(config)}
  return config
}

export function setPerson(s,{id=crypto.randomUUID(),fields,exclude}){
  const config=personConfig(s,id)
  config.fields=Object.fromEntries(Object.keys(personFields).filter(key=>typeof fields[key]==='string')
    .map(key=>[key,clip(fields[key],key==='name'||key==='nickname'||key==='relation'?70:300)]))
  config.exclude=Object.fromEntries(permissions.filter(key=>exclude?.[key]).map(key=>[key,true]))
  return id
}

export function forgetPerson(s,p,index){
  if(!p)return
  const linked=new Set(p.timeline.map(row=>row.m).filter(Boolean))
  for(const [m,people] of index?.sourcePeople||[])if(people.some(person=>person.id===p.id))linked.add(m)
  for(const m of linked){
    if(m.relLinks){
      m.relLinks=m.relLinks.filter(id=>id!==p.id)
      if(m.relLinks.length)continue
      delete m.relLinks
    }
    m.relForgotten=true
    delete m.relPerson
    delete m.relKeepIdentity
    delete m.relEdits
    delete m.relOmit
    delete m.relKey
    delete m.relAsked
  }
  for(const [field,i] of Object.entries(s.origins||{}))if(linked.has(s.messages[i])){
    delete s.origins[field]
    delete s.profile?.[field]
    s.learned=0
  }
  s.people=s.people?.filter(config=>config.id!==p.id)||[]
}

export function mergePeople(s,target,other){
  const config=personConfig(s,target.id)
  config.fields={...other.manualFields,...target.manualFields}
  for(const key of ['name','nickname','relation'])if(target.fields[key]&&!(key in target.manualFields))delete config.fields[key]
  config.aliases=[...new Set([...(config.aliases||[]),...(other.config?.aliases||[]),
    other.manualFields.name,other.manualFields.nickname].filter(Boolean))]
  config.exclude={...other.exclude,...target.exclude}
  config.anchorKey=target.fieldSources.name?.m.relKey||target.fieldSources.relation?.m.relKey||config.anchorKey
  config.entries=[...(target.config?.entries||[]),...(other.config?.entries||[])]
  for(const {m} of [...target.timeline,...other.timeline])if(m){m.relPerson=target.id;m.relKeepIdentity=true}
  for(const m of s.messages)if(m.relLinks?.includes(other.id))
    m.relLinks=[...new Set(m.relLinks.map(id=>id===other.id?target.id:id))]
  s.people=s.people.filter(item=>item.id!==other.id)
}

export function moveRelationshipSource(s,m,target){
  personConfig(s,target)
  delete m.relForgotten
  delete m.relLinks
  m.relPerson=target
  delete m.relKeepIdentity
}

// Las personas detectadas requieren confirmación antes de mostrarse como fichas.
export function personSuggestions(s,index=relationshipIndex(s)){
  return [...index.people.values()].filter(p=>!p.config&&p.fields.name).map(p=>{
    const sources=new Set(p.timeline.map(row=>row.m).filter(Boolean))
    const count=sources.size
    const important=p.timeline.some(row=>importance.test(row.text))
    const status=s.personSuggestions?.[p.id]||{}
    return {person:p,count,at:Math.max(0,...[...sources].map(m=>m.at||0)),status,
      visible:!status.never&&(count>=2||important)&&!(status.dismissedAtCount>=count)}
  }).filter(item=>item.visible)
}

export function resolvePersonSuggestion(s,id,choice,count=0){
  const statuses=s.personSuggestions??={}
  if(choice==='never')statuses[id]={never:true}
  else if(choice==='later')statuses[id]={dismissedAtCount:count}
  else if(choice==='read')statuses[id]={...statuses[id],read:true}
}

export function linkMultiplePeople(s,m,ids){
  const valid=[...new Set(ids)].filter(id=>(s.people||[]).some(p=>p.id===id))
  if(!valid.length)return false
  delete m.relPerson
  delete m.relKeepIdentity
  delete m.relForgotten
  m.relLinks=valid
  return true
}

export function invalidatePersonData(s,ids,rows=[]){
  const keys=new Set([...ids.map(id=>'person:'+id),...rows.map(row=>row.m?.at).filter(Boolean)])
  const affected=item=>item?.dependencies?.some(key=>keys.has(key))
  if(affected(s.reflection)||ids.length&&s.reflection?.dependencies?.includes(0))delete s.reflection
  for(const decision of s.decisions||[]){
    if(affected(decision.analysis)||ids.length&&decision.analysis?.dependencies?.includes(0))delete decision.analysis
  }
  for(const m of s.messages){
    if(m.private)continue
    if(affected(m.feeling))delete m.feeling
    if(m.mine||!affected(m))continue
    m.text='Respuesta retirada por un cambio en Personas importantes.'
    m.excluded=true
    delete m.used
    delete m.dependencies
    delete m.ids
    delete m.evidence
  }
  if(s.invitations)delete s.invitations.active
  s.revision=(s.revision||0)+1
  s.decisionRevision=(s.decisionRevision||0)+1
}

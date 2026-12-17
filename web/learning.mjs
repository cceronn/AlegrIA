import {protectedSources} from './follow.mjs'
import {fold} from './chat.mjs'
import {corrected,invalidate} from './knowledge.mjs'
import {action} from './personal.mjs'
import {decisionText,relationshipBlocked,relationshipIndex} from './relationships.mjs'

export const labels={situation:'Situación',goal:'Objetivo',choice:'Elección',why:'Razones',risk:'Riesgo previsto',expected:'Expectativa',
  outcome:'Resultado',positive:'A favor',negative:'En contra',feeling:'Cómo me sentí',lesson:'Aprendizaje',next:'Próximo intento'}

export function extract(text){
  const parts=text.split(/[,;.!?\n]+|\s+(?:pero|porque(?=\s)|y (?=me |terminé|acabé|los |las |aprendí|abandoné))/i)
  const find=re=>parts.find(p=>re.test(fold(p.trim())))?.trim()||''
  return {situation:text,goal:find(/^(queria|mi meta|mi objetivo|buscaba)/),
    choice:find(/^(intente|decidi|probe|empece|elegi|opte|hice|adopte)/),
    why:text.match(/\b(?:porque|ya que) ([^.,;\n]+)/i)?.[1]||'',
    expected:find(/^(esperaba|creia que|pensaba que)/),
    outcome:find(/termine|acabe|abandon(?:e|ando)|logre|consegui|fracase|me (?:fue|ayudo|funciono|sirvio)|resulto|supere|no pude|deje de/),
    positive:find(/^(gane|me ayudo|logre|consegui|me sirvio|me funciono)/),
    negative:find(/^(perdi|abandone|no pude|me costo|no me funciono|me agote)/),
    feeling:find(/^me (senti|sentia|siento)/),lesson:find(/^aprendi/),
    next:find(/^(la proxima|otra vez intentaria|podria|haria|cambiaria)/)}
}

const stop=new Set('para como quiero cuando porque pero antes tengo ahora hacer volver sobre mucho esta este intente decidi termine logre funciono ayudo todos puedo cinco mismo tiempo queria mejor'.split(' '))
function topics(text){
  return new Set((fold(text).match(/[a-z]{4,}/g)||[]).filter(t=>!stop.has(t)).map(t=>t.replace(/s$/,'')))
}
function overlap(a,b){
  return [...a].filter(t=>b.has(t)).length
}
export function lessons(s){
  const rows=[]
  function add(owner,fields,source,at,prior){
    const edit=owner.learning?.prior===prior?.at?owner.learning:undefined
    if(owner.learning?.hidden)return
    const result=fold(fields.outcome||'')
    const bad=/abandon(?:e|ando)|no (me |lo )?(funciono|sirvio|ayudo|logre|consegui|pude)|fracase|me fue mal|deje de|me agote|^mal\b/.test(result)
    const good=!bad&&!/\bno\b/.test(result)&&/me (funciono|sirvio|ayudo|fue bien)|logre|consegui|supere|^bien\b/.test(result)
    const mixed=bad&&/\b(?:pero|aunque|sin embargo)\b/.test(result)
    const kind=edit?.kind||(mixed?'Por comprobar':bad?'Dificultad':good?'Funcionó':'Por comprobar')
    const focus=fields.choice||fields.situation
    const situation=fold(fields.situation+' '+focus)
    const many=/habitos/.test(situation)&&/cinco|varios|simultane|a la vez|juntos|\b[2-9]\b/.test(situation)
    const suggestion=kind==='Dificultad'?(many?'¿Y si empiezas con un solo hábito y revisas cómo te va antes de sumar otro?':'¿Qué podrías reducir o cambiar esta vez?'):
      kind==='Funcionó'?'¿Qué condiciones te ayudaron y siguen presentes?':'¿Qué repetirías o cambiarías?'
    const evidence=focus===fields.outcome?focus.slice(0,180):focus.slice(0,180)+' → '+fields.outcome.slice(0,150)
    const idea=edit?.idea||[fields.lesson,fields.next].filter(Boolean).join(' · ')||evidence+' · '+suggestion
    rows.push({owner,prior,fields,source,at:at||0,kind,idea,confirmed:!!edit?.confirmed,
      keys:topics([focus,fields.goal,fields.situation,idea===edit?.idea?idea:''].join(' '))})
  }
  for(const d of s.decisions||[]){
    if(d.private||d.excluded||!d.choice||!d.outcome)continue
    const f=extract(d.outcome)
    const reasoning=d.snapshot&&d.snapshot.choice!==d.choice?{}:d.reasoning
    add(d,{...f,...reasoning,situation:[d.question,d.context].filter(Boolean).join(' · '),choice:d.choice,outcome:d.outcome},
      'Decisión · '+d.question,d.outcomeAt)
  }
  const blocked=protectedSources(s)
  const hidden=new Set(s.chats?.filter(c=>c.private).map(c=>c.id))
  function visible(m){
    if(!m?.mine||blocked.has(m)||m.private||hidden.has(m.thread)||m.open||m.excluded||m.relForgotten||m.file||
      Object.values(m.follow||{}).some(r=>r.status==='Silenciado'))return ''
    const text=corrected(m).trim()
    return /^(?:📎|["“«>])|\?|^(?:si |supongamos|imagina)/i.test(text)?'':text
  }
  for(const [name,list] of [['Chat',s.messages],['El Espejo',s.mirror]]){
    list?.forEach((m,i)=>{
      let text=visible(m)
      if(!text)return
      let f=extract(text),prior
      const prev=list[i-1]
      if(!f.choice&&f.outcome&&!m.diary&&prev?.at&&prev.thread===m.thread&&m.at>=prev.at&&m.at-prev.at<600000){
        const before=visible(prev)
        const earlier=before&&extract(before)
        if(earlier?.choice&&!earlier.outcome){
          prior=prev
          text=before+'\n'+text
          f=extract(text)
        }
      }
      if(!f.outcome||!(/\b(intente|decidi|probe|empece|elegi|opte|hice|adopte|aprendi|abandone|logre|supere|consegui|fracase|me (funciono|ayudo|sirvio|fue))\b/.test(fold(text))))return
      add(m,f,name+' #'+(prior?i+'–':'')+(i+1)+(m.day?' · '+m.day:''),m.at,prior)
    })
  }
  return rows.sort((a,b)=>b.at-a.at)
}
export function related(s,query,omit,rows=lessons(s)){
  const keys=topics(query)
  return rows.filter(r=>r.owner!==omit&&(!omit||r.prior!==omit)).map(r=>({...r,score:overlap(keys,r.keys)}))
    .filter(r=>r.score).sort((a,b)=>b.score-a.score||Number(b.confirmed)-Number(a.confirmed)).slice(0,3)
}
function node(tag,text){
  const el=document.createElement(tag)
  el.textContent=text
  return el
}
export function hints(box,s,query,omit,rows){
  const matches=related(s,query,omit,rows)
  if(!matches.length)return
  const panel=node('details','')
  panel.append(node('summary','Experiencias similares · '+matches.length))
  for(const r of matches)panel.append(node('p',(r.confirmed?'Confirmado':'Por comprobar')+' · '+r.idea),
    node('small',r.source+' · '+r.fields.situation+' · '+r.fields.outcome))
  box.append(panel)
}
export function categories(rows,now=Date.now()){
  const similar=(r,kind)=>rows.some(o=>o!==r&&o.kind===kind&&o.fields.situation!==r.fields.situation&&overlap(r.keys,o.keys)>=2)
  return {
    'Recientes':()=>true,'Qué me ha funcionado':r=>r.kind==='Funcionó',
    'Qué no me ha funcionado':r=>r.kind==='Dificultad',
    'Errores recurrentes':r=>r.kind==='Dificultad'&&similar(r,r.kind),
    'Experiencias superadas':r=>r.kind==='Superada'||/^supere\b/.test(fold(r.fields.outcome)),
    'Por volver a comprobar':r=>!r.confirmed||r.kind==='Por comprobar'||(r.at&&now-r.at>90*86400000)||
      similar(r,r.kind==='Funcionó'?'Dificultad':'Funcionó')}
}
export function drawLessons(s,refresh,commit){
  const box=document.getElementById('lessons'),relationships=relationshipIndex(s)
  const rows=lessons(s).filter(row=>!relationshipBlocked(relationships,row.owner.text?row.owner:decisionText(row.owner),'evolution')&&
    !relationshipBlocked(relationships,row.prior,'evolution'))
  const groups=categories(rows)
  const select=node('select','')
  select.setAttribute('aria-label','Filtrar aprendizajes')
  for(const key of Object.keys(groups))select.add(new Option(key,key))
  select.value=box.querySelector('select')?.value||'Recientes'
  const list=node('div','')
  box.replaceChildren(node('h2','Mis aprendizajes'),select,list)
  select.onchange=()=>{
    list.replaceChildren()
    if(select.value==='Errores recurrentes')list.append(node('p','Posibles coincidencias entre relatos distintos. Comprueba si se repitió la misma estrategia.'))
    for(const r of rows.filter(groups[select.value])){
      const card=node('details','')
      card.append(node('summary',(r.confirmed?'Confirmado':'Propuesta')+' · '+r.kind+' · '+r.idea),
        node('small',r.source+(r.at?' · '+new Date(r.at).toLocaleDateString('es-CO'):'')))
      for(const [key,label] of Object.entries(labels))if(r.fields[key])card.append(node('p',label+' · '+r.fields[key]))
      function update(value){
        r.owner.learning={...value,prior:r.prior?.at}
        invalidate(s,[{at:r.at}])
        refresh()
        commit()
      }
      const kind=node('select','')
      kind.setAttribute('aria-label','Resultado de la estrategia')
      for(const k of ['Funcionó','Dificultad','Superada','Por comprobar'])kind.add(new Option(k,k))
      kind.value=r.kind
      const tools=node('div','')
      tools.className='actions'
      tools.append(action('Confirmar',()=>update({confirmed:true,kind:kind.value,idea:r.idea})),
        action('Corregir',()=>{
          const idea=prompt('¿Qué aprendiste y en qué circunstancias?',r.idea)?.trim()
          if(idea)update({confirmed:true,kind:kind.value,idea:idea.slice(0,600)})
        }),action('Rechazar',()=>update({hidden:'rejected'})),
        action('Eliminar',()=>{if(confirm('¿Eliminar el aprendizaje y conservar la fuente?'))update({hidden:'deleted'})}))
      card.append(kind,tools)
      list.append(card)
    }
    if(!list.querySelector('details'))list.append(node('p','Sin experiencias en esta vista. Puedes contar en Chat qué probaste y cómo te fue.'))
  }
  select.onchange()
}

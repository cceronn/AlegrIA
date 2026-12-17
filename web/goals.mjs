import {hints,lessons} from './learning.mjs'
import {dayKey,fold} from './chat.mjs'
import {action} from './personal.mjs'
import {forgetAnalyses} from './decisions.mjs'
import {goalText} from './relationships.mjs'

const ordinal=day=>Date.parse(day+'T00:00:00Z')/86400000
const week=day=>Math.floor((ordinal(day)+3)/7)
const clean=text=>fold(text).replace(/[^a-z0-9]+/g,' ').trim()
const terms=['Corto','Mediano','Largo']
const kinds=['Tarea','Subobjetivo','Hábito diario']
const verbs={practiqué:'practicar',estudié:'estudiar',leí:'leer',caminé:'caminar',corrí:'correr',ahorré:'ahorrar',escribí:'escribir',aprendí:'aprender',hice:'hacer',envié:'enviar',compré:'comprar',llamé:'llamar',fui:'ir',entrené:'entrenar',medité:'meditar',tomé:'tomar',bebí:'beber',terminé:'terminar',completé:'completar',aprobé:'aprobar',entregué:'entregar',pagué:'pagar',repasé:'repasar',vi:'ver',organicé:'organizar',cociné:'cocinar'}
const simplify=text=>clean(text).replace(/\b(el|la|los|las|un|una|mi|de|del|al|a)\b/g,' ').replace(/\s+/g,' ').trim()

export function history(messages,today){
  const interests=new Map(), facts=[]
  messages.forEach((m,index)=>{
    if(!m.mine||m.private||m.excluded||m.relForgotten||m.open||m.file||!m.at||
      Object.values(m.follow||{}).some(row=>row.status==='Silenciado')||m.text.startsWith('📎 '))return
    const day=m.day && m.day!=='legacy'?m.day:dayKey(m.at)
    if(!Number.isFinite(ordinal(day))||day>today)return
    for(const sentence of m.text.split(/[.!;\n]+/u)){
      if(/[¿?]/.test(sentence))continue
      const line=sentence.trim().toLowerCase().replace(/^(?:(?:yo|hoy|ya|por fin|esta mañana|también)[, ]+)+/u,'')
      if(/\b(no|nunca|tampoco|sin|ojala|quizas|si|ayer|manana|pero)\b/.test(fold(line)))continue
      const intent=line.match(/^(?:quiero|me gustaría|quisiera|me interesa|sueño con|estoy pensando en|mi meta es|mi objetivo es|tengo ganas de|voy a|necesito|estoy intentando) (.+)$/u)
      if(ordinal(today)-ordinal(day)<=90){
        let title=intent?.[1]?.split(/,| para | porque | desde | cada | todos los /)[0].trim()
        if(/^(?:(?:quiero|me gustaria|quisiera|me interesa|necesito|voy a|sigo pensando en|estoy intentando|estoy pensando en|mi meta es|me encantaria) )?(?:aprender|estudiar|practicar|mejorar)(?: mi)? ingles\b/.test(fold(line)))title='aprender inglés'
        if(title && title.length<=90 && /^[\p{L}]+(?:ar|er|ir)(?: .+)?$/u.test(title)){
          const key=clean(title)
          if(!interests.has(key))interests.set(key,{title:title[0].toUpperCase()+title.slice(1),key,weeks:new Map(),first:day})
          const interest=interests.get(key)
          if(day<interest.first)interest.first=day
          interest.weeks.set(week(day),{index,day})
        }
      }
      const [verb,...rest]=line.split(/\s+/)
      if(!Object.hasOwn(verbs,verb)&&!['logré','cumplí','acabé','conseguí'].includes(verb))continue
      const object=rest.join(' ').replace(/^(?:mi meta de |mi objetivo de |la tarea de |de )/,'')
      const matches=[simplify((verbs[verb]||'')+' '+object)]
      if(['terminé','completé','logré','cumplí','acabé','conseguí','hice'].includes(verb))matches.push(simplify(object))
      facts.push({matches,index,day,at:m.at})
    }
  })
  const proposals=[...interests.values()].filter(p=>{
    const dates=[...p.weeks.values()].map(x=>ordinal(x.day))
    return dates.length>=2 && Math.max(...dates)-ordinal(p.first)>=7
  })
  return {facts,proposals}
}

export function evaluate(goal,facts,today){
  const byTitle=new Map()
  for(const f of facts)for(const key of f.matches){
    if(!key)continue
    if(!byTitle.has(key))byTitle.set(key,new Map())
    byTitle.get(key).set(f.day,f)
  }
  function status(item){
    const habit=item.kind===2
    const evidence=new Map()
    for(const [day,f] of byTitle.get(simplify(item.title))||[]){
      if(f.at>=item.created && f.at>(item.ignoreBefore||0))evidence.set(day,f)
    }
    const days=new Set(evidence.keys())
    if(habit)for(const [day,value] of Object.entries(item.days||{})){
      if(value)days.add(day)
      else days.delete(day)
    }
    const latest=[...days].sort().at(-1)
    const done=habit?days.has(today):!!(item.done||latest)
    const source=habit?[...evidence.values()].reverse().find(f=>days.has(f.day)):evidence.get(latest)
    return {item,done,latest:item.done||latest,source,days,evidence}
  }
  const steps=goal.steps.map(status)
  const milestones=steps.filter(s=>s.item.kind!==2)
  const direct=status(goal)
  const percent=direct.done?100:milestones.length?Math.floor(100*milestones.filter(s=>s.done).length/milestones.length):goal.percent||0
  const last=[goal.start,...steps.map(s=>s.latest).filter(Boolean),goal.updated].filter(Boolean).sort().at(-1)
  const next=steps.find(s=>!s.done)
  const due=[goal,...steps.filter(s=>!s.done).map(s=>s.item)].filter(s=>s.due).sort((a,b)=>a.due.localeCompare(b.due))[0]
  const remaining=due?ordinal(due.due)-ordinal(today):Infinity
  const stalled=ordinal(today)-ordinal(last)>=7
  let advice=''
  if(percent===100)advice='¡Lo lograste! ¿Qué te ayudó a llegar hasta aquí?'
  else if(remaining<0)advice='Pasó la fecha de «'+due.title+'». Ajusta el plazo o divide el trabajo en una tarea más pequeña.'
  else if(remaining<=3)advice='«'+due.title+'» vence '+(remaining===0?'hoy':'en '+remaining+(remaining===1?' día':' días'))+'. Reserva un momento hoy para avanzar.'
  else if(stalled)advice='Llevas '+(ordinal(today)-ordinal(last))+' días sin registrar avances. '+(next?'¿Puedes dedicar cinco minutos a «'+next.item.title+'» hoy?':'Prueba con una tarea de cinco minutos para retomar.')
  else if(!steps.length)advice='Añade un primer paso que puedas hacer esta semana.'
  else if(next)advice='Siguiente paso sugerido · '+next.item.title
  return {steps,percent,direct,advice}
}

const el=id=>document.getElementById(id)
function node(tag,text,css){
  const n=document.createElement(tag)
  if(text)n.textContent=text
  if(css)n.className=css
  return n
}
const dateLabel=day=>new Date(day+'T12:00:00').toLocaleDateString('es-CO',{day:'numeric',month:'short',year:'numeric'})
export function goalsUI(s,{commit,source,relatedPeople,relatedCompass}){
  const dialog=el('goalEditor'),form=el('goalForm'),fields=form.elements
  el('newGoal').onclick=()=>edit()
  el('cancelGoal').onclick=()=>dialog.close()
  function save(){
    draw()
    commit(true)
  }
  function edit(item,parent,suggestion=''){
    const step=!!parent
    el('goalHeading').textContent=(item?'Editar ':'Nuevo ')+(step?'paso':'objetivo')
    fields.titleText.value=item?.title||suggestion
    fields.titleText.placeholder=step?'Practicar inglés':'Aprender inglés'
    fields.term.selectedIndex=item?.term??0
    fields.kind.selectedIndex=item?.kind??0
    fields.due.value=item?.due||''
    fields.percent.value=item?.percent||0
    el('termLabel').hidden=step
    el('kindLabel').hidden=!step
    el('percentLabel').hidden=step||!!item?.steps.some(x=>x.kind!==2)
    fields.kind.onchange=()=>{el('dueLabel').hidden=step&&fields.kind.selectedIndex===2}
    fields.kind.onchange()
    form.onsubmit=e=>{
      e.preventDefault()
      const title=fields.titleText.value.trim()
      if(!title)return
      const today=dayKey(Date.now())
      const record=item||{created:Date.now(),start:today}
      if(!step && item && (item.title!==title||item.due!==fields.due.value))forgetAnalyses(s,{goal:item.title})
      if(step){
        if(record.kind!==fields.kind.selectedIndex){
          delete record.done
          delete record.days
          delete record.ignoreBefore
        }
        record.kind=fields.kind.selectedIndex
        if(!item)parent.steps.push(record)
        if(record.kind!==2)parent.percent=0
      }else{
        record.term=fields.term.selectedIndex
        record.steps??=[]
        const value=Number(fields.percent.value)
        if(!el('percentLabel').hidden && value!==(record.percent||0)){
          record.percent=value
          record.updated=today
          delete record.done
          record.ignoreBefore=Date.now()
        }
        if(!item)(s.goals??=[]).push(record)
      }
      record.title=title
      record.due=el('dueLabel').hidden?'':fields.due.value
      dialog.close()
      save()
    }
    dialog.showModal()
    fields.titleText.focus()
  }
  function controls(item,parent){
    const box=node('div',null,'goalControls')
    const remove=action('Eliminar',()=>{
      if(!confirm('¿Eliminar «'+item.title+'» y sus registros?'))return
      const list=parent?parent.steps:s.goals
      if(!parent)forgetAnalyses(s,{goal:item.title})
      list.splice(list.indexOf(item),1)
      save()
    })
    remove.className='danger'
    box.append(action('Editar',()=>edit(item,parent)),remove)
    return box
  }
  function toggle(status,today){
    const {item,done}=status
    if(item.kind===2){
      item.days??={}
      item.days[today]=!done
    }else if(done){
      delete item.done
      item.ignoreBefore=Date.now()
      if(item.percent===100)item.percent=0
    }else item.done=today
    save()
  }
  function showHabit(box,status,today){
    const days=node('div',null,'habitWeek')
    for(let i=6;i>=0;i--){
      const date=new Date(today+'T12:00:00')
      date.setDate(date.getDate()-i)
      const day=dayKey(date),checked=status.days.has(day)
      const button=action(i?date.toLocaleDateString('es-CO',{weekday:'short'}):'Hoy',()=>{
        toggle({...status,done:checked},day)
      })
      button.disabled=day<status.item.start
      button.title=dateLabel(day)
      button.setAttribute('aria-label',button.title)
      button.setAttribute('aria-pressed',String(checked))
      days.append(button)
    }
    box.append(days,node('small',status.days.size+' días registrados'))
  }
  function card(goal,result,today){
    const box=node('section',null,'sheet goalCard')
    const head=node('div',null,'row')
    head.append(node('h2',goal.title),node('strong',result.percent+'%'))
    const bar=node('progress')
    bar.max=100
    bar.value=result.percent
    bar.setAttribute('aria-label',goal.title)
    box.append(head,bar)
    if(goal.due)box.append(node('small','Fecha límite · '+dateLabel(goal.due)))
    if(result.advice)box.append(node('p',result.advice,'advice'))
    hints(box,s,goal.title,null,experiences)
    if(result.direct.source)box.append(source('Objetivo registrado desde el chat',result.direct.source.index))
    for(const status of result.steps){
      const {item,done}=status
      const row=node('div',null,'goalStep')
      const info=node('div')
      info.append(node('small',kinds[item.kind]+(item.due?' · '+dateLabel(item.due):'')))
      if(item.kind===2){
        info.append(node('b',item.title))
        showHabit(info,status,today)
        hints(info,s,item.title,null,experiences)
      }else{
        const check=action((done?'✓  ':'○  ')+item.title,()=>toggle(status,today))
        check.setAttribute('aria-pressed',String(done))
        info.append(check)
      }
      if(status.source)info.append(source('Desde el chat · '+dateLabel(status.source.day),status.source.index))
      row.append(info,controls(item,goal))
      box.append(row)
    }
    const tools=controls(goal)
    tools.prepend(action('＋ Añadir paso',()=>edit(null,goal)))
    if(result.direct.done||!goal.steps.some(x=>x.kind!==2)||result.percent<100){
      tools.prepend(action(result.percent===100?'Reabrir':'Marcar como logrado',()=>{
        toggle({...result.direct,done:result.percent===100},today)
      }))
    }
    box.append(tools)
    return box
  }
  let experiences
  function draw(){
    const today=dayKey(Date.now())
    const {facts,proposals}=history(s.messages,today)
    const goals=s.goals||[]
    const pending=proposals.filter(p=>!goals.some(g=>clean(g.title)===p.key)&&!s.dismissedGoals?.includes(p.key))
    el('goalHint').hidden=!pending.length
    el('goalHint').textContent=pending.length?'¿Convertimos «'+pending[0].title+'» en un objetivo? →':''
    if(el('objetivos').hidden)return
    experiences=lessons(s)
    const entries=goals.map(goal=>({goal,result:evaluate(goal,facts,today)}))
    const count=entries.filter(e=>e.result.percent===100).length
    el('goalStats').textContent=goals.length?(goals.length-count)+' en curso · '+count+' logrados':'Tu plan personal'
    const list=el('goalList'),suggestions=el('suggestions')
    suggestions.replaceChildren()
    for(const p of pending){
      const box=node('section',null,'sheet proposal')
      box.append(node('small','Una idea de tus conversaciones'),node('h2',p.title),
        node('p','Lo mencionaste en '+p.weeks.size+' semanas distintas. ¿Quieres convertirlo en un objetivo?'))
      const links=node('div',null,'goalControls')
      for(const m of [...p.weeks.values()].slice(-3))links.append(source(dateLabel(m.day),m.index))
      const accept=action('Crear objetivo',()=>edit(null,null,p.title))
      accept.className='primary'
      box.append(links,accept,action('Descartar',()=>{(s.dismissedGoals??=[]).push(p.key);save()}))
      suggestions.append(box)
    }
    list.replaceChildren()
    if(!entries.length){
      const empty=node('section',null,'sheet')
      empty.append(node('h2','¿Qué te gustaría conseguir?'),node('p','Crea tu primer objetivo y añade tareas, subobjetivos o hábitos diarios. También puedo proponerte metas si un interés aparece en varias semanas de chat.'))
      list.append(empty)
    }
    terms.forEach((term,i)=>{
      const group=entries.filter(e=>e.goal.term===i)
      if(!group.length)return
      list.append(node('h3',term+' plazo · '+group.length))
      for(const {goal,result} of group){
        const item=card(goal,result,today)
        relatedPeople?.(item,goalText(goal))
        relatedCompass?.(item,goalText(goal))
        list.append(item)
      }
    })
  }
  return draw
}

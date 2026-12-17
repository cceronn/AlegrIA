import {action} from './personal.mjs'
import {dayKey} from './chat.mjs'
import {compassDate,compassFields,compassProposals,compassRecords,currentCompass,dismissCompass,
  nextCompassReview,recordCompassReview,relevantCompass,saveCompass} from './compass.mjs'

const el=id=>document.getElementById(id)
function node(tag,text,css){
  const element=document.createElement(tag)
  if(text)element.textContent=text
  if(css)element.className=css
  return element
}
const labeled=(label,control)=>{
  const box=node('label',label)
  box.append(control)
  return box
}
const groups=[
  ['Mi identidad',['current','future','motivations','fears']],
  ['Lo que guía mis decisiones',['values','principles','priorities','limits','tradeoffs','essential']],
  ['La vida que quiero',['success','happiness','year1','year3','year5','year10','legacy']]
]

export function compassUI(s,{commit,refresh,messageLink,conversation,canEdit,notice}){
  const panel=el('compassPanel'),box=el('compassContent'),dialog=el('compassDialog'),form=dialog.querySelector('form')
  const evolution=el('compassEvolution')
  const view=(field,at)=>{
    location.hash='perfil'
    panel.open=true
    if(field){
      draw()
      const target=el('compass-'+field+'-'+at)||el('compass-'+field)
      target?.closest('details').setAttribute('open','')
    }
    requestAnimationFrame(()=>(field?el('compass-'+field+'-'+at)||el('compass-'+field):panel)?.scrollIntoView({block:'start'}))
  }
  const allowed=()=>canEdit()||(notice('Espera a que termine la respuesta de Chat.'),false)
  function save(){
    refresh()
    commit()
  }
  function edit(field,proposal){
    if(!allowed())return
    const [label,question]=compassFields[field]
    const current=currentCompass(s).find(row=>row.field===field)
    const value=node('textarea'),reason=node('textarea')
    value.maxLength=reason.maxLength=700
    value.rows=4
    value.required=true
    value.value=proposal?.text||current?.text||''
    reason.rows=2
    form.replaceChildren(node('h2',label),node('p',question),labeled('Mi declaración',value))
    if(proposal){
      const link=messageLink('Ver fuente · '+proposal.origin+' · '+compassDate(proposal.at),proposal.m)
      link.addEventListener('click',()=>dialog.close())
      form.append(link)
    }
    if(current)form.append(labeled('¿Qué cambió? (opcional)',reason))
    const controls=node('div',null,'actions')
    const submit=node('button',proposal?'Confirmar en mi brújula':'Guardar','primary')
    controls.append(submit,action('Cancelar',()=>dialog.close()))
    form.append(controls)
    form.onsubmit=e=>{
      e.preventDefault()
      if(!allowed()||!value.value.trim())return
      if(!saveCompass(s,field,value.value,{from:proposal?.key,reason:reason.value}))
        return notice('La fuente cambió. Revisa de nuevo la propuesta.')
      dialog.close()
      save()
    }
    dialog.showModal()
    value.focus()
  }
  function review(){
    if(!allowed())return
    const cadence=node('select'),notes=node('textarea')
    for(const [days,label] of [[0,'Sin recordatorio'],[30,'Cada 30 días'],[90,'Cada 90 días'],[180,'Cada 180 días'],[365,'Cada año']])
      cadence.add(new Option(label,days))
    cadence.value=String(s.compass?.cadence||0)
    notes.rows=5
    notes.maxLength=700
    form.replaceChildren(node('h2','Revisión personal'),
      node('p','¿Qué sigue siendo importante para ti? ¿Qué cambió? ¿Qué quisieras replantearte?'))
    const active=currentCompass(s)
    if(active.length){
      const details=node('details'),list=node('ul')
      details.append(node('summary','Ver mi brújula vigente'),list)
      for(const row of active)list.append(node('li',row.label+' · '+row.text))
      form.append(details)
    }
    form.append(labeled('Mis reflexiones (opcional)',notes),labeled('Próxima revisión en la app',cadence))
    const controls=node('div',null,'actions')
    controls.append(node('button','Guardar revisión','primary'),action('Cancelar',()=>dialog.close()))
    form.append(controls)
    form.onsubmit=e=>{
      e.preventDefault()
      if(!allowed())return
      recordCompassReview(s,{cadence:Number(cadence.value),notes:notes.value})
      dialog.close()
      save()
    }
    dialog.showModal()
    notes.focus()
  }
  function draw(){
    const due=nextCompassReview(s),today=dayKey(Date.now()),records=compassRecords(s)
    const status=due?(due<=today?'Tienes una revisión disponible desde ':'Próxima revisión · ')+compassDate(new Date(due+'T12:00:00')):''
    const active=new Map(currentCompass(s,records).map(row=>[row.field,row]))
    const reviews=s.compass?.reviews||[]
    evolution.replaceChildren(node('h2','Mi brújula personal'))
    const last=reviews.at(-1)
    if(last)evolution.append(node('p','Última revisión · '+compassDate(last.at)),node('p',last.notes))
    if(status)evolution.append(node('p',status))
    evolution.append(action('Abrir mi brújula',()=>view()),action('Hacer una revisión',review))
    if(!panel.open)return
    const openGroups=new Set([...box.querySelectorAll('details[open][data-section]')].map(n=>n.dataset.section))
    box.replaceChildren(node('p','Explora un tema en Chat o escribe tu propia declaración. Revisa las propuestas antes de confirmarlas.'))
    if(status)box.append(node('p',status,'advice'))
    box.append(action('Hacer una revisión',review))
    const proposals=compassProposals(s,records)
    if(proposals.length){
      const pending=node('details')
      pending.dataset.section='propuestas'
      pending.open=!box.dataset.drawn||openGroups.has('propuestas')
      pending.append(node('summary','Propuestas por revisar ('+proposals.length+')'))
      for(const row of proposals){
        const item=node('article',null,'compass-entry')
        item.append(node('h3',compassFields[row.field][0]),node('p',row.text),
          messageLink(row.origin+' · '+compassDate(row.at)+' · Ver fuente',row.m),
          action('Revisar y confirmar',()=>edit(row.field,row)),
          action('Descartar',()=>{if(allowed()){dismissCompass(s,row.key);save()}}))
        pending.append(item)
      }
      box.append(pending)
    }
    for(const [heading,fields] of groups){
      const group=node('details')
      group.dataset.section=heading
      group.open=openGroups.has(heading)
      group.append(node('summary',heading))
      for(const field of fields){
        const row=active.get(field)
        const item=node('article',null,'compass-entry')
        item.id='compass-'+field
        item.append(node('h3',compassFields[field][0]))
        if(row){
          item.append(node('p',row.text),node('small','Confirmado · '+compassDate(row.at)))
          const evidence=records.get(row.from)
          if(evidence)item.append(messageLink('Ver fuente · '+evidence.origin,evidence.m))
        }
        const controls=node('div',null,'actions')
        controls.append(action('Conversar',()=>{if(allowed())conversation(field)}),action(row?'Editar':'Escribir',()=>edit(field)))
        if(row)controls.append(action('Retirar de mi brújula',()=>{
          if(allowed()&&confirm('¿Retirar esta declaración vigente? Podrás consultarla en tu historial de cambios.')){
            saveCompass(s,field,'')
            save()
          }
        }))
        item.append(controls)
        group.append(item)
      }
      box.append(group)
    }
    const versions=Object.entries(s.compass?.fields||{}).flatMap(([field,rows])=>rows.length>1?
      rows.map(row=>({...row,field,label:compassFields[field][0]})):[]).sort((a,b)=>b.at-a.at)
    if(versions.length||reviews.length){
      const history=node('details')
      history.dataset.section='historia'
      history.open=openGroups.has('historia')
      history.append(node('summary','Historial de cambios y revisiones'))
      const entries=[...versions,...reviews].sort((a,b)=>b.at-a.at)
      for(const entry of entries){
        const item=node('article',null,'compass-entry')
        if(entry.field)item.id='compass-'+entry.field+'-'+entry.at
        item.append(node('h3',entry.label||'Revisión personal'),node('small',compassDate(entry.at)),
          node('p',entry.label?entry.text||'Declaración retirada':entry.notes||'Revisión registrada'))
        if(entry.reason)item.append(node('p',entry.reason))
        history.append(item)
      }
      box.append(history)
    }
    box.dataset.drawn='true'
  }
  function related(container,text,mode){
    const rows=relevantCompass(s,text,{mode})
    if(!rows.length)return
    const details=node('details')
    details.append(node('summary','Mi brújula · ¿Cómo encaja?'))
    for(const row of rows)details.append(node('p',row.label+' · '+row.text),action('Ver en mi brújula',()=>view(row.field)))
    details.append(node('p','¿Qué declaración respalda este plan? ¿Hay algo que quieras proteger o replantear?'))
    container.append(details)
  }
  panel.ontoggle=()=>{if(panel.open)draw()}
  return {draw,view,related,review}
}

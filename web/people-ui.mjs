import {action} from './personal.mjs'
import {dayKey} from './chat.mjs'
import {personFields,relationshipKinds,relationshipIndex,personConfig,setPerson,forgetPerson,
  mergePeople,moveRelationshipSource,invalidatePersonData} from './relationships.mjs'

const filters={
  initiative:'Iniciativas automáticas',mirror:'El Espejo',decision:'Análisis de decisiones',evolution:'Análisis de evolución'
}
function node(tag,text){
  const element=document.createElement(tag)
  if(text!=null)element.textContent=text
  return element
}

export function peopleUI(s,{commit,refresh,notice,messageLink,canEdit}){
  const panel=document.getElementById('peoplePanel'),box=document.getElementById('people')
  let selected='',showNew=false,linking
  function update(ids,rows,change){
    if(!canEdit())return notice('Espera a que termine el envío.')
    change()
    invalidatePersonData(s,ids,rows)
    refresh()
    draw()
    commit()
  }
  function selectPerson(people,placeholder){
    const select=node('select')
    select.append(new Option(placeholder,''))
    for(const p of people)select.append(new Option(p.label,p.id))
    return select
  }
  function entryForm(p,row){
    const form=node('form')
    const note=node('textarea'),kind=node('select'),type=node('select')
    const textLabel=node('label','Detalle'),kindLabel=node('label','Categoría'),typeLabel=node('label','Cómo lo describo')
    const kinds=Object.entries(relationshipKinds)
    for(const [code,title] of kinds)kind.append(new Option(title,code))
    for(const title of ['Relato','Interpretación mía','Cómo me siento','Límite que expresé','Pendiente que mencioné'])
      type.append(new Option(title,title))
    note.required=true
    note.maxLength=300
    note.value=row?.text||''
    kind.value=row?.kind||'event'
    type.value=row?.type||'Relato'
    textLabel.append(note)
    kindLabel.append(kind)
    typeLabel.append(type)
    const save=node('button',row?'Guardar entrada':'Añadir a la línea de tiempo')
    form.append(textLabel,kindLabel,typeLabel)
    let date
    if(!row?.m){
      const label=node('label','Fecha')
      date=node('input')
      date.type='date'
      date.required=true
      date.value=row?.date||dayKey(row?.at||Date.now())
      date.max=dayKey(Date.now())
      label.append(date)
      form.append(label)
    }
    form.append(save)
    form.onsubmit=e=>{
      e.preventDefault()
      if(!note.value.trim())return
      update([p.id],row?[row]:[],()=>{
        const values={text:note.value.trim(),kind:kind.value,type:type.value}
        if(row?.m)(row.m.relEdits??={})[row.pos]={...values,closed:row.closed}
        else {
          Object.assign(values,{date:date.value,at:+new Date(date.value+'T12:00:00')})
          if(row)Object.assign(row,values)
          else (personConfig(s,p.id).entries??=[]).push({...values,key:crypto.randomUUID()})
        }
      })
    }
    return form
  }
  function card(p,others){
    const form=node('form')
    form.className='peopleFields'
    for(const [key,title] of Object.entries(personFields)){
      const label=node('label',title),field=node(key==='name'||key==='nickname'||key==='relation'?'input':'textarea')
      field.name=key
      field.maxLength=field.tagName==='INPUT'?70:300
      field.value=p?.fields[key]||''
      label.append(field)
      if(p?.fieldSources[key])label.append(messageLink('Ver fuente',p.fieldSources[key].m))
      form.append(label)
    }
    const permissions=node('fieldset')
    permissions.append(node('legend','Excluir de'))
    for(const [key,title] of Object.entries(filters)){
      const label=node('label',title),input=node('input')
      input.type='checkbox'
      input.name=key
      input.checked=!!p?.exclude[key]
      label.prepend(input)
      permissions.append(label)
    }
    const save=node('button',p?'Guardar ficha':'Crear ficha')
    save.className='primary'
    form.append(permissions,save)
    form.onsubmit=e=>{
      e.preventDefault()
      const data=new FormData(form)
      if(!['name','nickname','relation'].some(key=>data.get(key).trim()))return notice('Escribe el nombre, el apodo o el tipo de relación.')
      update(p?[p.id]:[],[],()=>{
        const fields={...p?.manualFields}
        for(const key of Object.keys(personFields)){
          const value=data.get(key).trim()
          if(value!==(p?.fields[key]||''))fields[key]=value
        }
        selected=setPerson(s,{id:p?.id,fields,exclude:Object.fromEntries(Object.keys(filters).map(key=>[key,data.has(key)]))})
        if(linking&&!p){moveRelationshipSource(s,linking,selected);linking=null}
        showNew=false
      })
    }
    if(!p)return form

    const view=node('div'),tools=node('div')
    const edit=node('details')
    edit.append(node('summary','Editar ficha y permisos'),form)
    const remove=action('Eliminar ficha',()=>{
      if(confirm('¿Eliminar esta ficha, sus vínculos y los datos derivados? Los mensajes originales se conservan en Chat.'))
        update([p.id],p.timeline,()=>{
          const index=relationshipIndex(s)
          forgetPerson(s,index.people.get(p.id),index)
          selected=''
        })
    })
    tools.className='peopleActions'
    tools.append(remove)
    if(others.length){
      const selector=selectPerson(others,'Elige la ficha duplicada')
      selector.setAttribute('aria-label','Ficha duplicada')
      tools.append(selector,action('Unir en esta ficha',()=>{
        const other=others.find(person=>person.id===selector.value)
        if(other&&confirm('¿Unir ambas fichas y conservar sus líneas de tiempo en «'+p.label+'»?'))
          update([p.id,other.id],[...p.timeline,...other.timeline],()=>mergePeople(s,p,other))
      }))
    }
    const overview=node('dl')
    for(const [key,title] of Object.entries(personFields)){
      if(!p.fields[key])continue
      const dd=node('dd',p.fields[key])
      if(p.fieldSources[key])dd.append(' ',messageLink('Fuente',p.fieldSources[key].m))
      overview.append(node('dt',title),dd)
    }
    const interaction=p.timeline.find(row=>['interaction','conflict','change','positive'].includes(row.kind))
    if(interaction){
      const dd=node('dd',interaction.text)
      if(interaction.m)dd.append(' ',messageLink('Fuente',interaction.m))
      overview.append(node('dt','Última interacción mencionada'),dd)
    }
    const open=p.timeline.filter(row=>row.kind==='pending'&&!row.closed)
    const pending=node('ul')
    for(const row of open){
      const li=node('li',row.text)
      if(row.m)li.append(' ',messageLink('Fuente',row.m))
      pending.append(li)
    }
    const timelines=node('div')
    timelines.className='relationshipTimeline'
    for(const row of p.timeline){
      const item=node('details')
      const date=row.at?new Date(row.at).toLocaleDateString('es-CO'):'Sin fecha'
      item.append(node('summary',date+' · '+relationshipKinds[row.kind]+(row.closed?' · Cerrado':'')+' · '+row.text),
        node('small',row.type),node('div'))
      const actions=item.lastChild
      actions.className='peopleActions'
      if(row.m)actions.append(messageLink('Ver conversación original',row.m))
      if(row.kind==='pending')actions.append(action(row.closed?'Reabrir':'Cerrar pendiente',()=>update([p.id],[row],()=>{
        if(row.m){
          const edits=row.m.relEdits??={}
          edits[row.pos]={...edits[row.pos],closed:!row.closed}
        }else row.closed=!row.closed
      })))
      if(row.m){
        const destination=selectPerson(others,'Elige otra ficha')
        destination.setAttribute('aria-label','Ficha de destino')
        actions.append(destination,action('Mover mensaje',()=>{
          if(destination.value)update([p.id,destination.value],[row],()=>moveRelationshipSource(s,row.m,destination.value))
        }),action('Separar en ficha nueva',()=>{
          const name=prompt('Nombre o apodo de la otra persona')?.trim()
          if(name)update([p.id],[row],()=>{
            selected=setPerson(s,{fields:{name},exclude:p.exclude})
            moveRelationshipSource(s,row.m,selected)
          })
        }))
      }
      actions.append(action('Quitar entrada',()=>{
        if(!confirm('¿Quitar esta entrada de la ficha?'))return
        update([p.id],[row],()=>{
          if(row.m){
            (row.m.relOmit??=[]).push(row.pos)
            if(row.m.relEdits)delete row.m.relEdits[row.pos]
          }else{
            const config=personConfig(s,p.id)
            config.entries=config.entries.filter(item=>item.key!==row.key)
          }
        })
      }))
      const editEntry=node('details')
      editEntry.append(node('summary','Editar entrada'),entryForm(p,row))
      item.append(editEntry)
      timelines.append(item)
    }
    const add=node('details')
    add.append(node('summary','Añadir entrada'),entryForm(p))
    view.append(overview,edit,node('h3','Asuntos pendientes'),open.length?pending:node('p','Sin pendientes registrados.'),
      node('h3','Línea de tiempo'),timelines,add,tools)
    return view
  }
  function draw(){
    const index=relationshipIndex(s),people=[...index.people.values()].filter(p=>p.label)
    people.sort((a,b)=>a.label.localeCompare(b.label,'es-CO'))
    const ambiguous=index.unclear.filter(row=>row.ask).slice(-8).reverse()
    const selector=selectPerson(people,'Elige una persona')
    selector.setAttribute('aria-label','Persona importante')
    if(!selected&&people.length&&!showNew)selected=people[0].id
    selector.value=selected
    selector.onchange=()=>{selected=selector.value;showNew=false;draw()}
    const p=people.find(person=>person.id===selected)
    const buttons=node('div')
    buttons.className='peopleActions'
    if(people.length)buttons.append(selector)
    buttons.append(action('Añadir persona',()=>{showNew=true;selected='';draw();box.querySelector('form input')?.focus()}))
    box.replaceChildren(buttons)
    if(linking){
      const row=node('p'),destination=selectPerson(people,'Elige la persona mencionada')
      destination.setAttribute('aria-label','Persona del mensaje')
      row.append(messageLink(linking.text.slice(0,140),linking),' ',destination,
        action('Vincular mensaje',()=>{
          if(!destination.value)return notice('Elige una ficha o añade una persona.')
          const source=linking
          const from=index.bindings.get(source)?.id
          update([destination.value,from].filter(Boolean),[{m:source}],()=>{
            selected=destination.value
            moveRelationshipSource(s,source,selected)
            showNew=false
            linking=null
          })
        }),action('Cancelar',()=>{linking=null;showNew=false;draw()}))
      box.append(row)
    }
    if(p||showNew)box.append(card(p,people.filter(person=>person!==p)))
    else box.append(node('p','Las fichas aparecen cuando AlegrIA identifica a alguien en una conversación compartida. También puedes añadir una persona aquí.'))
    if(ambiguous.length){
      const details=node('details')
      details.append(node('summary','Referencias por aclarar · '+ambiguous.length))
      for(const row of ambiguous){
        const line=node('p')
        const options=selectPerson(people,'¿A quién te referías?')
        options.setAttribute('aria-label','Persona mencionada')
        line.append(messageLink(row.m.text.slice(0,140),row.m),' ',options,
          action('Vincular',()=>{
            if(options.value)update([options.value],[row],()=>moveRelationshipSource(s,row.m,options.value))
          }))
        details.append(line)
      }
      box.append(details)
    }
  }
  function open(id){
    selected=id
    showNew=false
    panel.open=true
    draw()
    location.hash='perfil'
    requestAnimationFrame(()=>panel.scrollIntoView({block:'start'}))
  }
  return {draw,open(id){linking=null;open(id)},link(m){linking=m;open('')}}
}

import {action} from './personal.mjs'
import {relationshipIndex,setPerson,forgetPerson,moveRelationshipSource,invalidatePersonData,mergePeople,
  linkMultiplePeople,personConfig,personSuggestions,resolvePersonSuggestion} from './relationships.mjs'

function node(tag,text){
  const el=document.createElement(tag)
  if(text!=null)el.textContent=text
  return el
}
const fields={name:'Nombre',nickname:'Apodo',relation:'Tipo de relación'}
const kinds=['Familia','Pareja','Amistad','Trabajo','Conocidos','Otro']

export function peopleUI(s,{commit,refresh,notice,messageLink,canEdit}){
  const panel=document.getElementById('peoplePanel'),box=document.getElementById('people')
  let tab='people',selected='',editing=false,creating=false,linking=null,chosen=new Set(),query=''
  function update(ids,rows,fn){
    if(!canEdit())return notice('Espera a que termine el envío.')
    fn()
    invalidatePersonData(s,ids,rows)
    refresh()
    draw()
    commit()
  }
  function formFor(p,onSave){
    const form=node('form')
    form.className='peopleFields'
    for(const [key,title] of Object.entries(fields)){
      const label=node('label',title+(key==='name'?' *':''))
      const input=key==='relation'?node('select'):node('input')
      input.name=key
      input.required=key==='name'
      if(key==='relation'){
        input.append(new Option('Sin especificar',''))
        for(const kind of kinds)input.append(new Option(kind,kind))
        if(p?.fields.relation&&!kinds.includes(p.fields.relation))input.append(new Option(p.fields.relation,p.fields.relation))
      }else input.maxLength=70
      input.value=p?.fields[key]||''
      label.append(input)
      form.append(label)
    }
    const save=node('button',p?'Guardar cambios':'Crear persona')
    save.className='primary'
    form.append(save)
    form.onsubmit=e=>{
      e.preventDefault()
      const data=new FormData(form),values=Object.fromEntries(Object.keys(fields).map(k=>[k,String(data.get(k)||'').trim()]))
      if(!values.name)return notice('Escribe un nombre.')
      onSave(values)
    }
    return form
  }
  function draw(){
    const index=relationshipIndex(s)
    const people=[...index.people.values()].filter(p=>p.config&&p.fields.name)
      .sort((a,b)=>a.label.localeCompare(b.label,'es'))
    function remove(p){
      if(confirm('¿Eliminar esta persona y sus vínculos?'))update([p.id],p.timeline,()=>{
        forgetPerson(s,p,index);selected='';editing=false
      })
    }
    const nav=node('div')
    nav.className='peopleTabs'
    for(const [key,title] of [['people','Personas importantes'],['refs','Referencias por aclarar']]){
      const b=action(title,()=>{tab=key;creating=false;editing=false;draw()})
      b.setAttribute('aria-pressed',String(tab===key))
      nav.append(b)
    }
    box.replaceChildren(nav)
    const content=node('section')
    content.className='peopleContent'
    box.append(content)
    if(tab==='people'){
      const search=node('input')
      search.type='search'
      search.placeholder='Buscar por nombre o apodo'
      search.setAttribute('aria-label','Buscar personas')
      search.value=query
      const list=node('div')
      list.className='personList'
      function drawList(){
        list.replaceChildren()
        for(const p of people.filter(p=>[p.fields.name,p.fields.nickname].some(v=>v?.toLocaleLowerCase().includes(query.toLocaleLowerCase())))){
          const card=action('',()=>{selected=p.id;creating=false;editing=false;draw()})
          card.className='personCard'
          const avatar=node('span',p.label.slice(0,1).toUpperCase())
          avatar.className='personAvatar'
          card.append(avatar,node('span',p.label+(p.fields.nickname?' · '+p.fields.nickname:'')))
          card.setAttribute('aria-pressed',String(selected===p.id&&!creating))
          const row=node('div'),menu=node('details')
          row.className='personRow'
          menu.className='personMenu'
          const trigger=node('summary','⋯')
          trigger.setAttribute('aria-label','Opciones de '+p.label)
          menu.append(trigger,action('Editar',()=>{
            selected=p.id;editing=true;creating=false;draw()
          }),action('Eliminar',()=>remove(p)))
          row.append(card,menu)
          list.append(row)
        }
      }
      search.oninput=()=>{query=search.value;drawList()}
      content.append(search,action('Añadir persona',()=>{creating=true;editing=false;selected='';draw()}),list)
      drawList()
      const p=people.find(p=>p.id===selected)
      if(creating){
        content.append(formFor(null,values=>update([],[],()=>{
          selected=setPerson(s,{fields:values});creating=false;query=''
        })))
      }else if(p){
        const detail=node('article')
        detail.className='personDetail'
        detail.append(node('h3',p.label))
        if(editing)detail.append(formFor(p,values=>update([p.id],[],()=>{
          setPerson(s,{id:p.id,fields:{...p.manualFields,...values},exclude:p.exclude});editing=false
        })))
        else{
          const dl=node('dl')
          for(const [key,title] of Object.entries(fields))if(p.fields[key])dl.append(node('dt',title),node('dd',p.fields[key]))
          detail.append(dl,action('Editar',()=>{editing=true;draw()}))
        }
        detail.append(action('Eliminar',()=>remove(p)))
        content.append(detail)
      }else if(!people.length)content.append(node('p','Añade tu primera persona o revisa las sugerencias en Notificaciones.'))
    }else{
      const refs=index.unclear.filter(row=>!row.m.relReferenceDismissed)
      if(linking&&!refs.some(row=>row.m===linking))refs.push({m:linking})
      if(!refs.length)content.append(node('p','No hay referencias por aclarar.'))
      for(const row of refs){
        const card=node('article')
        card.className='personDetail'
        card.append(messageLink(row.m.text.slice(0,180),row.m))
        const active=linking===row.m
        if(active){
          const checks=node('div')
          for(const p of people){
            const label=node('label'),check=node('input')
            check.type='checkbox';check.checked=chosen.has(p.id)
            check.onchange=()=>check.checked?chosen.add(p.id):chosen.delete(p.id)
            label.append(check,' '+p.label);checks.append(label)
          }
          card.append(node('p','Selecciona una o varias personas, si quieres.'),checks)
          card.append(action('Crear persona',()=>{
            const holder=node('div')
            holder.append(formFor(null,values=>update([],[],()=>{
              chosen.add(setPerson(s,{fields:values}));creating=false
            })))
            card.append(holder)
          }),action('Confirmar selección',()=>{
            if(!chosen.size)return notice('Selecciona una persona o descarta la referencia.')
            update([...chosen],[row],()=>{
              if(chosen.size===1)moveRelationshipSource(s,row.m,[...chosen][0])
              else linkMultiplePeople(s,row.m,[...chosen])
              linking=null;chosen.clear()
            })
          }))
        }else card.append(action('Aclarar',()=>{linking=row.m;chosen.clear();draw()}))
        card.append(action('Descartar',()=>update([],[row],()=>{
          row.m.relReferenceDismissed=true;linking=null;chosen.clear()
        })))
        content.append(card)
      }
    }
  }
  function open(id){
    tab='people';selected=id||'';creating=false;editing=false;linking=null;query=''
    panel.open=true;draw();location.hash='perfil'
    requestAnimationFrame(()=>panel.scrollIntoView({block:'start'}))
  }
  return {draw,open,link(m){
    tab='refs';linking=m;chosen.clear();panel.open=true;draw();location.hash='perfil'
    requestAnimationFrame(()=>panel.scrollIntoView({block:'start'}))
  },suggest(id){
    const suggestion=personSuggestions(s).find(x=>x.person.id===id)
    if(!suggestion)return
    const p=suggestion.person
    update([id],[],()=>setPerson(s,{id,fields:Object.fromEntries(Object.keys(fields).map(k=>[k,p.fields[k]||''])),exclude:p.exclude}))
    open(id)
  },linkExisting(id,target){
    const index=relationshipIndex(s),source=index.people.get(id),destination=index.people.get(target)
    if(!source||!destination?.config||id===target)return
    update([id,target],source.timeline,()=>mergePeople(s,destination,source))
    open(target)
  },dismiss(id,choice){
    const suggestion=personSuggestions(s).find(x=>x.person.id===id)
    if(!suggestion)return
    update([],[],()=>resolvePersonSuggestion(s,id,choice,suggestion.count))
  }}
}

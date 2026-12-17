import {corrected} from './knowledge.mjs'

const el = id => document.getElementById(id)
const fields = {
  full:['Nombre completo',/^(?:me llamo|mi nombre es) (.{2,70})$/iu],
  nick:['Apodo preferido',/^(?:llámame|mi apodo es|prefiero que me digas) (.{1,35})$/iu],
  birth:['Fecha de nacimiento',/^nací el (\d{4}-\d\d-\d\d)$/iu,'date'],
  gender:['Género',/^mi género es (.+)$/iu],
  studies:['Estudios',/^(?:estudio|mis estudios son) (.+)$/iu],
  job:['Ocupación',/^(?:trabajo como|mi ocupación es) (.+)$/iu],
  email:['Correo electrónico',/^mi correo es (\S+@\S+\.\S+)$/iu,'email']
}
export function learn(s,rebuild=false) {
  s.profile ??= {}
  // Las preferencias de descanso de versiones antiguas ya no afectan al chat.
  s.prefs ??= {}
  delete s.prefs.sleep; delete s.prefs.wake
  s.origins ??= {}
  if(rebuild)for(const [key,index] of Object.entries(s.origins))if(index>=0){
    delete s.origins[key]
    delete s.profile[key]
  }
  const privateIds=new Set(s.chats?.filter(c=>c.private).map(c=>c.id))
  const start = rebuild?0:s.learned??0
  for (let i=start;i<s.messages.length;i++) {
    const m=s.messages[i]
    if (!m.mine||m.private||privateIds.has(m.thread)||m.excluded||m.relForgotten||
      Object.values(m.follow||{}).some(row=>row.status==='Silenciado'))continue
    for (const phrase of corrected(m).split(/(?<=[.!])\s+|\n/u)) {
      const line=phrase.trim().replace(/[.!]$/,'')
      for (const [key,[,rx]] of Object.entries(fields)) {
        const found=line.match(rx)
        if (found && s.origins[key]!==-1 && found[1].length<=100) {
          s.profile[key]=found[1]
          s.origins[key]=i
        }
      }
    }
  }
  s.learned=s.messages.length
  return start!==s.learned
}
export function download(filename,text) {
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}))
  link.download=filename
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
export function action(label,fn) {
  const b=document.createElement('button')
  b.type='button'
  b.textContent=label
  b.onclick=fn
  return b
}
function field(form,key,title,value,options) {
  const label=document.createElement('label')
  label.textContent=title
  const f=document.createElement(Array.isArray(options)?'select':'input')
  f.name=key
  if (Array.isArray(options)) options.forEach(o=>f.add(new Option(o,o)))
  else { f.type=options||'text'; f.maxLength=100 }
  f.value=value ?? f.value
  label.append(f)
  form.append(label)
  return f
}
const prefs={
  trust:['Confianza',['Cercana','Formal','Muy cercana']],
  honesty:['Sinceridad y confrontación',['Directa','Suave','Máxima']],
  humor:['Humor',['Sin bromas','Ligero','Frecuente']],
  colombia:['Expresiones colombianas',['Sí','No']],
  emoji:['Emojis',['No','Sí']],
  length:['Longitud',['Normal','Breve','Detallada']],
  replyMode:['Respuesta de AlegrIA',['Por turnos','Al enviar']],
  delay:['Espera en segundos (por turnos)','number'],
}
export function profileUI(s,session,{commit,request,notice,refresh,source}) {
  const info=el('info'), settings=el('preferences'), security=el('security')
  const submit=(form,text)=>{
    const b=document.createElement('button')
    b.className='primary'
    b.textContent=text
    form.append(b)
  }
  function fill() {
    info.replaceChildren()
    for (const [key,[label,,type]] of Object.entries(fields)) {
      const input=field(info,key,label,s.profile[key],type)
      if (type==='date') input.max=new Date().toLocaleDateString('sv-SE')
      if (s.origins[key]>=0) input.parentNode.append(source('Del chat',s.origins[key]))
    }
    locationFields(info,s.profile,notice)
    submit(info,'Guardar perfil')
  }
  info.onsubmit=e=>{
    e.preventDefault()
    for(const [k,v] of new FormData(info)) {
      if ((s.profile[k]||'')!==v.trim()) { s.profile[k]=v.trim(); s.origins[k]=-1 }
    }
    commit(); refresh(); fill()
  }
  const defaults={delay:5,honesty:'Máxima'}
  for (const [key,[label,options]] of Object.entries(prefs)) {
    const f=field(settings,key,label,s.prefs[key]??defaults[key],options)
    if (key==='delay') {f.min=1;f.max=120;f.required=true}
  }
  submit(settings,'Guardar preferencias')
  settings.onsubmit=e=>{
    e.preventDefault()
    const p=Object.fromEntries(new FormData(settings))
    s.prefs=p
    commit()
  }
  security.elements.username.value=session.name
  security.elements.duration.value=session.duration
  for (const form of [security,el('deleteAccount')]) form.onsubmit=async e=>{
    e.preventDefault()
    const removing=form!==security
    if (!confirm(removing?'¿Eliminar definitivamente tu cuenta, historial y recuerdos?':'Se cerrarán todas tus sesiones. ¿Guardar los cambios?')) return
    const data=Object.fromEntries(new FormData(form))
    data.duration=Number(data.duration)
    if (await request(removing?'delete':'account',data)) {
      try {localStorage.removeItem('alegria.rememberedUser')} catch {}
      location.replace(location.pathname)
    }
  }
  async function devices() {
    const data=await request('devices')
    if (!data) return
    el('devices').replaceChildren()
    for (const d of data.devices) {
      const row=document.createElement('p')
      const browser=d.device.match(/Edg|Firefox|Chrome|Safari/)?.[0]||'Navegador'
      const os=d.device.match(/iPhone|iPad|Android|Windows|Macintosh|Linux/)?.[0]||'Otro'
      row.append(os+' · '+browser+' · vence '+new Date(d.expires).toLocaleString('es-CO'),
        d.current?' · Este dispositivo':action('Cerrar',()=>revoke(d.id)))
      el('devices').append(row)
    }
  }
  async function revoke(device) {
    if (await request('revoke',{device})) devices()
  }
  security.parentNode.ontoggle=()=>{if(security.parentNode.open) devices()}
  el('revoke').onclick=()=>revoke('all')
  el('export').onclick=()=>download('AlegrIA.json',JSON.stringify({usuario:session.name,duracion:session.duration,...s},null,2))
  el('transcript').onclick=()=>download('Chat.txt',s.messages.map(m=>(m.at?new Date(m.at).toLocaleString()+' ':'')+(m.mine?session.name:'AlegrIA')+' — '+m.text).join('\n\n'))
  fill()
  return fill
}

let catalog
const names=new Intl.DisplayNames(['es'],{type:'region'})
const norm=x=>(x||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
export function citiesFor(places,code,dept) {
  return (code==='CO'?places.CO[dept]:places[code]) || []
}
function locationFields(form,profile,notice) {
  const country=field(form,'country','País','',[])
  const dept=field(form,'department','Departamento o distrito','',[])
  const city=field(form,'city','Ciudad o municipio','',[])
  const controls=[country,dept,city]
  controls.forEach(c=>{c.disabled=true;c.add(new Option('Cargando…',''))})
  dept.parentNode.hidden=true
  async function load(){
    try{
      catalog??=fetch('/places.json').then(r=>r.json())
      const places=await catalog
      if(!country.isConnected)return
      const codes=Object.keys(places).sort((a,b)=>names.of(a).localeCompare(names.of(b),'es'))
      function options(select,values,saved,translate=x=>x) {
        const nodes=[new Option('Selecciona…','')]
        for (const v of values) nodes.push(new Option(translate(v),v))
        select.replaceChildren(...nodes)
        select.value=values.find(x=>norm(x)===norm(saved)||norm(translate(x))===norm(saved))||''
        select.disabled=false
      }
      options(country,codes,profile.country,c=>names.of(c))
      function updateCities(saved){
        const towns=citiesFor(places,country.value,dept.value)
        options(city,towns,saved)
        city.required=!!country.value
      }
      function updateCountry(saved){
        const co=country.value==='CO'
        dept.parentNode.hidden=!co
        dept.required=co
        options(dept,co?Object.keys(places.CO).sort((a,b)=>a.localeCompare(b,'es')):[],saved?.department)
        updateCities(saved?.city)
      }
      country.onchange=()=>updateCountry()
      dept.onchange=()=>updateCities()
      updateCountry(profile)
    } catch {
      catalog=null
      notice('No se pudo cargar el catálogo de ciudades. Recarga para intentar de nuevo.')
    }
  }
  if(!el('perfil').hidden)load()
  else {
    const observer=new MutationObserver(()=>{
      if(!country.isConnected) observer.disconnect()
      else if(!el('perfil').hidden){observer.disconnect();load()}
    })
    observer.observe(el('perfil'),{attributes:true,attributeFilter:['hidden']})
  }
}

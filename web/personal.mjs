const el = id => document.getElementById(id)
const fields = {
  full:['Nombre completo',/^(?:me llamo|mi nombre es) (.{2,70})$/iu],
  nick:['Apodo preferido',/^(?:llámame|mi apodo es|prefiero que me digas) (.{1,35})$/iu],
  birth:['Fecha de nacimiento',/^nací el (\d{4}-\d\d-\d\d)$/iu,'date'],
  gender:['Género',/^mi género es (.+)$/iu],
  country:['País',/^mi país es (.+)$/iu],
  city:['Ciudad',/^(?:mi ciudad es|vivo en la ciudad de) (.+)$/iu],
  job:['Ocupación',/^(?:trabajo como|mi ocupación es) (.+)$/iu],
  email:['Correo electrónico',/^mi correo es (\S+@\S+\.\S+)$/iu,'email']
}
const categories = {
  'Personas importantes':/^(?:mi (?:madre|padre|herman[oa]|pareja|mejor amig[oa])|una persona importante)/iu,
  'Gustos y preferencias':/^(?:me gusta|prefiero |me encanta)/iu,
  'Miedos e inseguridades':/^(?:me da miedo|temo |me preocupa|me asusta)/iu,
  'Experiencias significativas':/^(?:hoy logré|logré|recuerdo que|viví |me pasó)/iu,
  'Metas y sueños':/^(?:mi meta es|mi sueño es|quiero lograr|mi prioridad es)/iu,
  'Recuerdos guardados':/^(?:recuerda que|soy |me considero)/iu
}
export function learn(s) {
  s.profile ??= {}
  s.prefs ??= {}
  s.memory ??= []
  s.ratings ??= []
  s.origins ??= {}
  const start = s.learned ?? 0
  for (let i=start;i<s.messages.length;i++) {
    const m=s.messages[i]
    if (!m.mine || m.excluded) continue
    for (const phrase of m.text.split(/(?<=[.!])\s+|\n/u)) {
      const line=phrase.trim().replace(/[.!]$/,'')
      for (const [key,[,rx]] of Object.entries(fields)) {
        const found=line.match(rx)
        if (found && s.origins[key]!==-1 && found[1].length<=100) {
          s.profile[key]=found[1]
          s.origins[key]=i
        }
      }
      const category=Object.keys(categories).find(k=>categories[k].test(line))
      if (category && !s.memory.some(x=>x.text===line)) s.memory.push({category,text:line.slice(0,350),source:i})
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
  delay:['Espera inicial en segundos','number'],
  sleep:['Inicio del descanso','time'], wake:['Fin del descanso','time']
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
    submit(info,'Guardar perfil')
    el('avatar').hidden=el('removePhoto').hidden=!s.photo
    if (s.photo) el('avatar').src=s.photo
    else el('avatar').removeAttribute('src')
    memories()
  }
  info.onsubmit=e=>{
    e.preventDefault()
    for(const [k,v] of new FormData(info)) {
      if ((s.profile[k]||'')!==v.trim()) { s.profile[k]=v.trim(); s.origins[k]=-1 }
    }
    commit(); refresh(); fill()
  }
  el('photo').onchange=async e=>{
    const file=e.target.files[0]
    if (!file) return
    try {
      if (file.size>8000000 || !['image/png','image/jpeg','image/webp'].includes(file.type)) throw Error()
      const img=await createImageBitmap(file)
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=192
      const size=Math.min(img.width,img.height)
      canvas.getContext('2d').drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,192,192)
      img.close()
      s.photo=canvas.toDataURL('image/jpeg',0.78)
      el('avatar').src=s.photo
      el('avatar').hidden=el('removePhoto').hidden=false
      commit()
    } catch {notice('Elige una foto JPG, PNG o WebP de hasta 8 MB.')}
    e.target.value=''
  }
  el('removePhoto').onclick=()=>{delete s.photo; fill(); commit()}
  const defaults={delay:5,sleep:'',wake:'',honesty:'Máxima'}
  for (const [key,[label,options]] of Object.entries(prefs)) {
    const f=field(settings,key,label,s.prefs[key]??defaults[key],options)
    if (key==='delay') {f.min=1;f.max=120;f.required=true}
  }
  submit(settings,'Guardar preferencias')
  settings.onsubmit=e=>{
    e.preventDefault()
    const p=Object.fromEntries(new FormData(settings))
    if (!!p.sleep!==!!p.wake) return notice('Completa las dos horas de descanso.')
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
  const form=el('memory')
  for (const cat of Object.keys(categories)) form.elements.category.add(new Option(cat,cat))
  form.onsubmit=e=>{
    e.preventDefault()
    const data=Object.fromEntries(new FormData(form))
    if(!data.text.trim()) return
    s.memory.push({...data,confirmed:true})
    form.reset(); memories(); commit()
  }
  function forget(item) {
    if (item.source!=null) {
      s.messages[item.source].excluded=true
      for(const k of Object.keys(s.origins)) if(s.origins[k]===item.source) {
        delete s.profile[k]; delete s.origins[k]
      }
    }
    s.memory=s.memory.filter(x=>x!==item && (item.source==null || x.source!==item.source))
  }
  el('exclude').onclick=()=>{
    const choice=el('excludeMessage')
    if(!choice.value || !confirm('¿Excluir este mensaje y olvidar sus datos?'))return
    forget({source:Number(choice.value)})
    fill();commit();refresh()
  }
  function memories() {
    const choice=el('excludeMessage')
    choice.replaceChildren(new Option('Selecciona un mensaje',''))
    for(let i=s.messages.length-1;i>=0;i--){
      const m=s.messages[i]
      if(m.mine && !m.excluded)choice.add(new Option(m.text.slice(0,100),String(i)))
    }
    el('memories').replaceChildren()
    for (const item of s.memory) {
      const row=document.createElement('div')
      const title=document.createElement('small')
      title.textContent=item.category+(item.confirmed?' · Confirmado':' · Del chat')
      const text=document.createElement('p')
      text.textContent=item.text
      row.append(title,text)
      if (item.source!=null) row.append(source('Origen',item.source))
      const update=()=>{memories();commit();refresh()}
      row.append(action('Editar',()=>{
        const value=prompt('Editar recuerdo',item.text)?.trim()
        if(value) {item.text=value.slice(0,350);item.confirmed=true;update()}
      }))
      if(!item.confirmed) row.append(action('Confirmar',()=>{item.confirmed=true;update()}))
      row.append(action('Olvidar',()=>{
        if(!confirm('¿Olvidar este recuerdo y excluir su mensaje de origen del análisis?')) return
        forget(item); fill(); commit();refresh()
      }))
      el('memories').append(row)
    }
    if(!s.memory.length) el('memories').textContent='Aún no hay recuerdos guardados.'
  }
  el('forgetAll').onclick=()=>{
    if(!confirm('¿Olvidar todos los recuerdos y excluir sus mensajes de origen?')) return
    for (const item of [...s.memory]) forget(item)
    fill();commit();refresh()
  }
  el('export').onclick=()=>download('AlegrIA.json',JSON.stringify({usuario:session.name,duracion:session.duration,...s},null,2))
  el('transcript').onclick=()=>download('Chat.txt',s.messages.map(m=>(m.at?new Date(m.at).toLocaleString()+' ':'')+(m.mine?session.name:'AlegrIA')+' — '+m.text).join('\n\n'))
  fill()
  return fill
}

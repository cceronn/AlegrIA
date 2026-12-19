import {removeRetiredFeatures} from './migrations.mjs'
import {insightPlan,transcript,bogotaDay} from './insights.mjs'
import {profileMessageIndex} from './profile-analysis.mjs'
import {download} from './download.mjs'
import {action} from './personal.mjs'
import {resolutions} from './follow.mjs'
import {corrected,trace,sentences,invalidate} from './knowledge.mjs'
import {prepareChats,active,switchChat,newChat,numberChats,fold} from './chat.mjs'
import {learn,profileUI} from './personal.mjs'
import {defaults,sayGoodbye} from './initiative.mjs'
import {dailyMood} from './mood.mjs'
import {notificationDevice} from './notifications.mjs'
import {notificationSummary} from './notification-summary.mjs'
import {feedbackLabels} from './conversation.mjs'
import {forgetAnalyses} from './decisions.mjs'
import {preparePeople,relationshipIndex,invalidatePersonData,personSuggestions,resolvePersonSuggestion,initializePeople} from './relationships.mjs'
import {peopleUI} from './people-ui.mjs'
import {compassActivity,compassDate,compassFields,currentCompass,reconcileCompass} from './compass.mjs'
import {compassUI} from './compass-ui.mjs'
import {chatSummary,revise} from './chat.mjs'
import {evolutionUI} from './evolution.mjs'
import {evolutionAnswer,evolutionEvidence,evolutionIntent} from './evolution-data.mjs'
let fillProfile, evolution, people, peopleIndex, compass, noticeTimer
function notice(text) {
  clearTimeout(noticeTimer)
  el('feedback').textContent=text
  el('feedback').hidden=false
  noticeTimer=setTimeout(()=>{el('feedback').hidden=true},5500)
}
async function commit(silent=false) {
  dirty=true
  await save()
  if(!dirty && !silent) notice('Cambios guardados')
}
async function request(path,body={}) {
  await save()
  if(dirty) return notice('Hay cambios sin guardar. Revisa la conexión.')
  try { return await api(path,{...body,name,version}) }
  catch(e) { notice(e.message) }
}
function refresh() {
  setTimeout(reviewInsights,1200)
  if(preparePeople(state))change()
  if(initializePeople(state))change()
  if(reconcileCompass(state))change()
  peopleIndex=relationshipIndex(state)
  drawNotifications()
  drawMemory()
  if(!el('perfil').hidden&&el('peoplePanel').open)people?.draw()
  document.querySelectorAll('.username').forEach(node=>node.textContent=state.profile.nick||state.profile.full||name)
  dashboard()
  evolution?.draw()
  compass?.draw()
}
import {initial, send, finish, insights, waitTime, restartPrompt,dayKey,prepareDays} from './chat.mjs'

const el = id => document.getElementById(id)
const input = document.querySelector('#chat textarea')
const auth = el('auth')
const rememberedUser = 'alegria.rememberedUser'
try {
  const saved = localStorage.getItem(rememberedUser)
  if (saved) {
    auth.elements.username.value = saved
    el('remember').checked = true
  }
} catch { /* El acceso funciona también sin almacenamiento local. */ }
function rememberUser() {
  try {
    if (el('remember').checked) localStorage.setItem(rememberedUser,auth.elements.username.value.trim())
    else localStorage.removeItem(rememberedUser)
  } catch { /* Guardar el usuario es opcional. */ }
}
el('remember').onchange = () => {
  if (!el('remember').checked) rememberUser()
}
function showPassword(visible) {
  const field = el('password')
  const button = el('reveal')
  field.type = visible ? 'text' : 'password'
  button.title = visible ? 'Ocultar contraseña' : 'Mostrar contraseña'
  button.setAttribute('aria-label',button.title)
}
el('reveal').onclick = () => {
  showPassword(el('password').type === 'password')
  el('password').focus()
}
let registering = false
let state, name, version, timer, expiry, saving, dirty = false
let cloudTimer, cloudPending=false, cloudEnabled=false
async function updateCloudUsage(refresh=false){
  if(!cloudEnabled||cloudPending||document.hidden)return
  cloudPending=true
  el('refreshCloudUsage').disabled=true
  try{
    const usage=await api('cloud-usage',{refresh:refresh===true})
    if(!usage.available)throw Error('Sin métricas')
    const percent=Math.round(usage.used/usage.allocation*100)
    el('cloudProgress').max=usage.allocation
    el('cloudProgress').value=usage.used
    el('cloudProgress').hidden=false
    el('cloudPercent').textContent=percent+' %'
    const format=n=>Math.round(n).toLocaleString('es-CO')
    el('cloudUsageText').textContent=format(usage.used)+' / '+format(usage.allocation)+' neuronas gratuitas diarias · Reinicio 7 p. m. Colombia. Datos con posible retraso.'
    const time=new Date(usage.updatedAt).toLocaleTimeString('es-CO',{timeZone:'America/Bogota',hour:'2-digit',minute:'2-digit',second:'2-digit'})
    el('cloudUsageUpdated').textContent='Consulta '+time+(usage.refreshThrottled?' · Consultado recientemente':'')
  }catch{
    el('cloudProgress').hidden=true
    el('cloudPercent').textContent=''
    el('cloudUsageText').textContent='Consumo de Cloudflare no disponible.'
    el('cloudUsageUpdated').textContent='Puedes volver a intentar con Recargar.'
  }finally{cloudPending=false;el('refreshCloudUsage').disabled=false}
}
el('refreshCloudUsage').onclick=()=>updateCloudUsage(true)
async function api(path, body={}) {
  const response = await fetch('/api/'+path,{
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
  })
  const data = await response.json().catch(()=>null)
  if (!data) {
    const ref = response.headers.get('cf-ray')
    throw Error('El servidor no respondió como se esperaba (HTTP '+response.status+').'+
      (ref ? ' Referencia: '+ref : ''))
  }
  if (response.status === 401 && name) location.reload()
  if (!response.ok) throw Error(data.message)
  if(cloudEnabled&&['dialogue','reflection','decision','insights','profile-analysis'].includes(path))
    setTimeout(updateCloudUsage,1500)
  return data
}
el('switch').onclick = () => {
  registering = !registering
  showPassword(false)
  el('greeting').textContent = registering ? 'Crea tu cuenta' : 'Te damos la bienvenida'
  el('enter').textContent = registering ? 'Crear mi cuenta →' : 'Entrar →'
  el('switch').textContent = registering ? 'Ya tengo cuenta' : 'Crear cuenta'
  auth.elements.password.autocomplete = registering ? 'new-password' : 'current-password'
  el('hint').hidden = !registering
  const field = auth.elements.password
  field.minLength = registering ? 8 : 1
  if (registering) field.pattern = '(?=.*\\p{L})(?=.*[0-9]).*'
  else field.removeAttribute('pattern')
  field.title = registering ? 'Usa al menos 8 caracteres, una letra y un número.' : ''
  el('notice').textContent = registering ? 'Guarda tu contraseña. Aún no hay recuperación por correo.' : ''
}
auth.onsubmit = async event => {
  event.preventDefault()
  el('enter').disabled = el('switch').disabled = true
  try {
    showPassword(false)
    await api(registering?'register':'login',{name:auth.elements.username.value,password:auth.elements.password.value,remember:el('remember').checked})
    rememberUser()
    auth.reset()
    history.replaceState(null,'',location.pathname)
    location.reload()
  } catch (e) {
    el('notice').textContent = e.message
    el('enter').disabled = el('switch').disabled = false
  }
}
function expireAt(time) {
  clearTimeout(expiry)
  expiry = setTimeout(()=>location.reload(),Math.max(0,time-Date.now()))
}
function save() {
  clearTimeout(timer)
  if (saving || !dirty) return saving
  saving = (async()=>{
    while (dirty) {
      dirty = false
      try {
        preparePeople(state)
        if(reconcileCompass(state)){
          compass?.draw()
          if(!el('chat').hidden)render()
        }
        const data = await api('save',{name,version,state})
        version = data.version

      } catch(e) {
        dirty = true
        notice('Sin guardar. '+e.message)
        el('status').textContent = 'Sin guardar. '+e.message
        break
      }
    }
    saving = null
  })()
  return saving
}
function change(delay=0) {
  dirty = true
  clearTimeout(timer)
  timer = setTimeout(save,delay)
}
el('logout').onclick = async () => {
  await save()
  if (dirty && !confirm('Hay cambios sin guardar. ¿Salir de todas formas?')) return
  try {
    await api('logout')
    location.reload()
  } catch { alert('No se pudo cerrar la sesión. Inténtalo de nuevo.') }
}
window.addEventListener('beforeunload',event=>{
  if (dirty || saving) { event.preventDefault(); event.returnValue = true }
})
window.addEventListener('pageshow',event=>{ if(event.persisted) location.reload() })
document.addEventListener('visibilitychange',async()=>{
  if (!name) return
  if (document.hidden) { el('copyDialog').close(); schedulePrompt(); save(); el('private').hidden = true; return }
  try {
    const current = await api('session')
    if (current.name !== name || (!dirty && !saving && current.version !== version)) return location.reload()
    state.insights=current.state?.insights
    state.profileAnalysis=current.state?.profileAnalysis
    drawProfileAnalysis()
    el('private').hidden = false
    updateCloudUsage()
    rollover(); schedulePrompt(); dashboard();syncInitiative();reviewInsights()
  } catch { location.reload() }
})
let selected=null, busy=false, uploading=false, attachment=null
const staged=new Map()
const initiativeThread='alegria-iniciativa'
function openChat(id,notificationId){
  if(id&&id!==state.thread){
    if(busy)return notice('Espera a que termine el envío.')
    staged.set(state.thread,attachment)
    switchChat(state,id)
    attachment=staged.get(id)||null
    staged.delete(id)
    change()
  }
  selected=id
  if(id===initiativeThread)markNotifications(notificationId)
  render()
}
function create(privateChat,{decision=false,draft=''}={}){
  if(busy)return
  staged.set(state.thread,attachment)
  attachment=null
  newChat(state,privateChat,decision)
  if(decision){
    const at=Date.now()
    state.messages.push({thread:state.thread,day:dayKey(at),at,greeting:true,text:'¿Qué decisión estás tratando de tomar?'})
    state.draft=draft
  }
  change()
  openChat(state.thread)
  input.focus()
}
el('newChat').onclick=()=>create(false)
el('newPrivate').onclick=()=>create(true)
el('newDecisionChat').onclick=()=>create(false,{decision:true})
function updateNote(item,m,note){
  if(busy)return notice('Espera a que termine el envío.')
  if(!note?.confirmed)forgetRelationshipSources([m])
  if(!note?.confirmed){
    delete m.resolution
    if(!Object.values(m.follow||{}).some(row=>row.status==='Silenciado'))delete m.follow
  }
  if(note){
    m.notes??={}
    m.notes[item.pos]=note
    if(!note.confirmed)invalidate(state,[m])
  }else{
    const parts=sentences(m)
    parts.splice(item.pos,1)
    const text=parts.join('\n').trim()
    const notes=Object.fromEntries(Object.entries(m.notes||{}).filter(([i])=>+i!==item.pos)
      .map(([i,n])=>[+i>item.pos?i-1:i,n]))
    {
      revise(state,item.index,text||null)
      forgetAnalyses(state,{message:item.index,removed:!text})
      if(text)state.messages[item.index].notes=notes
    }
    invalidate(state,[m])
  }
  learn(state,true);fillProfile();refresh();render();commit()
}
el('deleteChat').onclick=()=>{
  if(busy||!confirm('¿Eliminar esta conversación, su borrador y sus adjuntos?'))return
  const id=state.thread
  if(id===initiativeThread)state.initiativeClearedAt=Date.now()
  const privateChat=active(state)?.private
  const removed=state.messages.filter(m=>m.thread===id)
  if(!privateChat)forgetRelationshipSources(removed)
  for(let i=state.messages.length-1;i>=0;i--){
    if(state.messages[i].thread!==id)continue
    revise(state,i)
    forgetAnalyses(state,{message:i,removed:true})
  }
  staged.delete(id)
  state.chats=state.chats.filter(c=>c.id!==id)
  if(!privateChat&&removed.length)invalidate(state,removed)
  switchChat(state,state.chats[0]?.id??null)
  attachment=staged.get(state.thread)||null
  staged.delete(state.thread)
  selected=null
  learn(state);fillProfile();refresh();render();commit()
}
el('deleteAllChats').onclick=()=>{
  if(busy||!state.chats.length||!confirm('¿Eliminar todos los chats, sus borradores y sus adjuntos?'))return
  const privateThreads=new Set(state.chats.filter(c=>c.private).map(c=>c.id))
  const removed=state.messages.filter(m=>!m.private&&!privateThreads.has(m.thread))
  forgetRelationshipSources(removed)
  state.messages=[]
  state.chats=[]
  state.initiativeClearedAt=Date.now()
  delete state.reflection
  delete state.memory
  delete state.invitations
  delete state.initiativeHistory
  state.revision=(state.revision||0)+1
  switchChat(state,null)
  if(removed.length)invalidate(state,removed)
  forgetAnalyses(state,{chatOnly:true})
  refreshAfterHistoryDeletion()
}
function refreshAfterHistoryDeletion(){
  selected=null
  attachment=null
  staged.clear()
  el('searchChats').value=''
  learn(state,true);fillProfile();refresh();render();commit()
}
el('searchChats').oninput=()=>drawThreads()
function drawThreads(){
  const list=el('threads')
  list.replaceChildren()
  const groups=new Map(state.chats.map(c=>[c.id,[]]))
  state.messages.forEach((m,i)=>groups.get(m.thread)?.push(i))
  const query=el('searchChats').value.trim()
  for(const c of state.chats){
    const indexes=groups.get(c.id)
    const heading=c.id===initiativeThread?'Mensajes de AlegrIA':'AlegrIA '+c.number
    const date=c.day==='legacy'?'Sin fecha':new Date(c.day+'T12:00:00').toLocaleDateString('es-CO',{day:'numeric',month:'short',year:'numeric'})
    const kind=c.decisionMode?'Tomar decisión':c.compassField?compassFields[c.compassField]?.[0]:c.private?'Privado':''
    const description=[date,kind].filter(Boolean).join(' · ')
    if(c.id===state.thread){
      el('chatTitle').textContent=heading
      el('chatDay').textContent=description
    }
    const summary=chatSummary(state.messages,indexes,query)
    if(!summary&&!fold(heading+' '+description).includes(fold(query)))continue
    const last=state.messages[summary?.match??indexes.at(-1)]
    const item=document.createElement('button')
    const title=document.createElement('b')
    const preview=document.createElement('span')
    const icon=document.createElement('i')
    icon.textContent=c.private?'🔒':(c.id===state.thread?state:c).pending?'…':c.number
    title.textContent=heading
    preview.textContent=description+(last?' · '+last.text:'')
    item.append(icon,title,preview)
    item.onclick=()=>{openChat(c.id);if(summary?.match!=null)highlight(summary.match)}
    if(selected===c.id)item.setAttribute('aria-current','true')
    list.append(item)
  }
  el('deleteAllChats').disabled=busy||!state.chats.length
  if(!list.childElementCount)list.textContent=state.chats.length?'No encontré conversaciones.':'Sin conversaciones.'
}
function drawList(){
  drawThreads()
  el('conversation').hidden=!selected
  const chat=active(state)
  el('carry').hidden=!chat||!state.chooseThread
  document.querySelector('#chat form').hidden=!chat||!!state.chooseThread
  if(!el('history').childElementCount)el('history').textContent=chat?.private?
    'Chat privado. Se guarda en tu cuenta y queda fuera de la memoria y los análisis.':'¿Cómo te sientes hoy?'
}
function rollover(){
  if(!state || state.activeDay===dayKey(Date.now()))return
  prepareDays(state)
  change();refresh();render()
}
const initiativeForm=el('initiativeForm')
const initiativeZone=Intl.DateTimeFormat().resolvedOptions().timeZone
function configureInitiative(){
  const prefs={...defaults,...state.initiative}
  for(const key of Object.keys(defaults)){
    const field=initiativeForm.elements[key]
    if(key==='days')for(const day of field)day.checked=prefs.days.includes(Number(day.value))
    else if(field.type==='checkbox')field.checked=prefs[key]
    else field.value=prefs[key]
  }
  el('initiativeZone').textContent='Zona horaria: '+(state.initiativeZone||initiativeZone).replaceAll('_',' ')
  initiativeForm.addEventListener('invalid',event=>{
    const details=event.target.closest('details')
    if(details)details.open=true
  },true)
  initiativeForm.onsubmit=async e=>{
    e.preventDefault()
    const p={}
    for(const key of Object.keys(defaults)){
      const field=initiativeForm.elements[key]
      p[key]=key==='days'?[...field].filter(day=>day.checked).map(day=>Number(day.value)):
        field.type==='checkbox'?field.checked:field.value
    }
    p.limit=Number(p.limit)
    if(p.start>=p.end||p.enabled&&!p.days.length){
      initiativeForm.elements.start.closest('details').open=true
      return notice(p.start>=p.end?'La hora de inicio debe ser anterior a la de cierre.':'Elige al menos un día activo.')
    }
    if(p.enabled&&!Object.keys(defaults).some(key=>typeof defaults[key]==='boolean'&&!['enabled','personal'].includes(key)&&p[key])){
      initiativeForm.elements.morning.closest('details').open=true
      return notice('Selecciona al menos un tema para iniciar conversaciones.')
    }
    state.initiative=p
    state.initiativeZone=initiativeZone
    el('initiativeZone').textContent='Zona horaria: '+initiativeZone.replaceAll('_',' ')
    await commit()
    syncInitiative()
  }
  function pauseStatus(){
    const paused=state.quietUntil>Date.now()
    el('resumeInitiative').hidden=!paused
    el('initiativePauseStatus').textContent=paused?'En pausa hasta el '+new Date(state.quietUntil).toLocaleString('es-CO',{dateStyle:'medium',timeStyle:'short'}):''
  }
  for(const [id,days] of [['pauseDay',1],['pauseWeek',7],['resumeInitiative',0]]){
    el(id).onclick=async()=>{
      state.quietUntil=days?Date.now()+days*86400000:0
      pauseStatus()
      await commit()
      syncInitiative()
    }
  }
  pauseStatus()
}
function openNotificationPanel(){
  el('notifications').showModal()
  drawNotifications()
}
el('notifications').addEventListener('click',event=>{
  if(event.target!==event.currentTarget)return
  const rect=event.currentTarget.getBoundingClientRect()
  if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)
    event.currentTarget.close()
})
function markNotifications(id){
  const messages=state.messages.filter(m=>m.notificationId&&(!id||m.notificationId===id)&&!m.notificationRead)
  const suggestions=id?[]:personSuggestions(state).filter(x=>!x.status.read)
  if(messages.length||suggestions.length){
    for(const message of messages)message.notificationRead=true
    for(const item of suggestions)resolvePersonSuggestion(state,item.person.id,'read')
    change()
  }
  drawNotifications()
}
function drawNotifications(){
  const messages=state.messages.filter(m=>m.notificationId&&!m.excluded).sort((a,b)=>b.notificationId-a.notificationId)
  const suggestions=personSuggestions(state,relationshipIndex(state))
  const unread=messages.filter(m=>!m.notificationRead).length+suggestions.filter(x=>!x.status.read).length
  const badge=el('unreadNotifications')
  badge.hidden=!unread
  badge.textContent=unread>99?'99+':unread
  el('openNotifications').setAttribute('aria-label',unread?'Notificaciones, '+unread+' sin leer':'Notificaciones')
  el('readNotifications').hidden=!unread
  if(!el('notifications').open)return
  const list=el('notificationList')
  list.replaceChildren()
  for(const item of suggestions)list.append(personSuggestionCard(item,true))
  for(const message of messages){
    const button=document.createElement('button')
    button.type='button'
    button.className='notification-message'
    button.dataset.unread=String(!message.notificationRead)
    const icon=document.createElement('span')
    icon.className='notification-icon'
    icon.setAttribute('aria-hidden','true')
    icon.textContent='A'
    const content=document.createElement('span')
    content.className='notification-content'
    const title=document.createElement('span')
    title.className='notification-title'
    title.textContent='AlegrIA'
    const summary=document.createElement('span')
    summary.className='notification-summary'
    summary.textContent=notificationSummary(message.text)
    const date=document.createElement('small')
    date.textContent=new Date(message.at).toLocaleString('es-CO',{dateStyle:'medium',timeStyle:'short'})
    if(!message.notificationRead)date.append(' · Sin leer')
    content.append(title,summary,date)
    button.append(icon,content)
    button.onclick=()=>{location.hash='notificacion-'+message.notificationId;followNotification()}
    list.append(button)
  }
  if(!messages.length&&!suggestions.length)list.textContent='Todavía no tienes notificaciones.'
}
function personSuggestionCard(item,inbox=false){
  const card=document.createElement('section')
  card.className='personSuggestion'
  const title=document.createElement('strong')
  title.textContent='¿Añadir a '+item.person.label+' a Personas importantes?'
  card.append(title)
  const buttons=document.createElement('div')
  buttons.className='peopleActions'
  for(const [label,fn] of [
    ['Añadir',()=>{if(inbox)el('notifications').close();people.suggest(item.person.id);render();drawNotifications()}],
    ['Ahora no',()=>{people.dismiss(item.person.id,'later');render();drawNotifications()}],
    ['No volver a sugerir',()=>{people.dismiss(item.person.id,'never');render();drawNotifications()}]
  ]){
    const button=document.createElement('button')
    button.type='button';button.textContent=label;button.onclick=fn
    buttons.append(button)
  }
  const existing=[...relationshipIndex(state).people.values()].filter(p=>p.config&&p.fields.name&&p.id!==item.person.id)
  if(existing.length){
    const select=document.createElement('select')
    select.setAttribute('aria-label','Vincular con una persona existente')
    select.append(new Option('Vincular con persona existente…',''))
    for(const p of existing)select.append(new Option(p.label,p.id))
    select.onchange=()=>{
      if(!select.value)return
      if(inbox)el('notifications').close()
      people.linkExisting(item.person.id,select.value)
      render();drawNotifications()
    }
    buttons.append(select)
  }
  card.append(buttons)
  return card
}
function followNotification(){
  const id=Number(location.hash.match(/^#notificacion-(\d+)$/)?.[1])
  if(!id||busy)return false
  const index=state.messages.findIndex(m=>m.notificationId===id)
  if(index<0)return false
  el('notifications').close()
  openChat(state.messages[index].thread,id)
  history.replaceState(null,'','#chat')
  navigate()
  requestAnimationFrame(()=>highlight(index))
  return true
}
let syncingInitiative=false
async function syncInitiative(){
  if(syncingInitiative||!state||document.hidden||el('private').hidden||busy||!navigator.onLine)return
  if(!state.initiative?.enabled&&!location.hash.startsWith('#notificacion-'))return
  syncingInitiative=true
  try{
    await save()
    if(dirty||busy)return
    const {cursor,items}=await api('initiative',{
      cursor:state.initiativeCursor,zone:initiativeZone,
      suspend:!!(attachment||[...staged.values()].some(Boolean)||input.value.trim())
    })
    if(busy||dirty)return
    const appended=items.filter(item=>item.at>(state.initiativeClearedAt||0)&&
      !state.messages.some(message=>message.notificationId===item.id))
    if(appended.length&&!state.chats.some(chat=>chat.id===initiativeThread)){
      state.chats.unshift({id:initiativeThread,day:appended[0].day})
      numberChats(state)
    }
    for(const {id,...message} of appended)
      state.messages.push({...message,thread:initiativeThread,initiative:true,notificationId:id})
    if(cursor&&cursor>Number(state.initiativeCursor||0)){
      state.initiativeCursor=cursor
      change()
    }
    if(appended.length){
      drawNotifications()
      if(!el('chat').hidden)render()
    }
    if(location.hash.startsWith('#notificacion-')&&!followNotification()){
      history.replaceState(null,'','#chat')
      navigate()
      notice('Este mensaje ya no está disponible.')
    }
  }catch(error){
    if(location.hash.startsWith('#notificacion-'))notice(error.message)
  }finally{
    syncingInitiative=false
  }
}
el('openNotifications').onclick=()=>{el('notifications').open?el('notifications').close():openNotificationPanel();drawNotifications();syncInitiative()}
el('readNotifications').onclick=()=>markNotifications()
el('notificationSettings').onclick=()=>{
  el('notifications').close()
  location.hash='configuracion'
  el('initiativeSettings').open=true
  requestAnimationFrame(()=>el('initiativeSettings').scrollIntoView({block:'start'}))
}
setInterval(()=>{if(!document.hidden){rollover();syncInitiative();reviewInsights()}},30000)
setInterval(async()=>{
  if(!state||!name||document.hidden||profileBusy||dirty||saving||!navigator.onLine)return
  try{
    const current=await api('session')
    if(current.name===name&&current.version===version&&!profileBusy&&!dirty){
      state.profileAnalysis=current.state?.profileAnalysis
      drawProfileAnalysis()
    }
  }catch{}
},300000)
window.addEventListener('online',syncInitiative)
navigator.serviceWorker?.addEventListener('message',event=>{
  if(Number.isSafeInteger(event.data?.initiativeNotification))
    location.hash='notificacion-'+event.data.initiativeNotification
})
el('back').onclick=()=>openChat(null)
el('resume').onclick=()=>{state.chooseThread=false;change();render();input.focus()}
el('fresh').onclick=()=>create(false)
document.querySelector('nav a[href="#chat"]').onclick=()=>openChat(null)
let promptTimer
function schedulePrompt() {
  clearTimeout(promptTimer)
  el('ask').hidden = true
  if (!state || document.hidden || el('chat').hidden) return
  if (busy || attachment || el('messageActions').open || selected!==state.thread || el('conversation').hidden) return
  const delay = waitTime(state)
  if (delay == null) return
  promptTimer = setTimeout(()=>{
    el('ask').hidden = false
    el('history').scrollTop = el('history').scrollHeight
  },delay)
}
function source(label,index) {
  const button = document.createElement('button')
  button.className = 'source'
  button.textContent = label
  button.title = 'Ver mensaje original'
  button.onclick = ()=>{
    openChat(state.messages[index].thread)
    location.hash = 'chat'
    requestAnimationFrame(()=> {
      navigate()
      highlight(index)
    })
  }
  return button
}
function highlight(index) {
  const row = el('history').querySelector('[data-index="'+index+'"]')
  if (!row) return
  row.scrollIntoView({block:'center'})
  row.querySelector('article').animate([{outline:'3px solid #2196d9'},{outline:'3px solid transparent'}],1600)
}
function dashboard() {
  if(el('inicio').hidden&&el('evolucion').hidden)return
  el('date').textContent = new Date().toLocaleDateString('es-CO',{weekday:'long',day:'numeric',month:'long'})
  const plan=insightPlan(state)
  const mood=plan.mood.cached
  const currentMood=dailyMood(state,bogotaDay(Date.now()),mood,plan.mood.list)
  el('feeling').replaceChildren(currentMood?.label||'Aún no tengo suficiente información para identificar tu ánimo.')
  el('summary').textContent=currentMood?.description||''
  el('summary').hidden=!el('summary').textContent
  const history=el('moodHistory')
  history.hidden=!(mood?.history.length>1)
  history.querySelector('div').replaceChildren(...(mood?.history||[]).map(item=>{
    const p=document.createElement('p')
    p.textContent=new Date(item.at).toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'})+' · '+item.label
    return p
  }))
  if(!el('inicio').hidden){
    drawProfileAnalysis()
  }

}
function update() {
  input.disabled=busy || state.chooseThread
  el('attach').disabled=input.disabled
  el('removeFile').disabled=busy
  el('removeFile').hidden=!attachment
  el('removeFile').textContent=attachment?'× '+fileLabel(attachment):''
  el('send').disabled = input.disabled || (!state.draft.trim()&&!attachment)
  el('finish').hidden=state.prefs?.replyMode!=='Al enviar'
  el('finish').disabled = busy || !state.pending || !!state.draft.trim() || !!attachment
  el('deleteAllChats').disabled=busy||!state.chats.length
  el('analyzeDecision').hidden=!active(state)?.decisionMode
  el('analyzeDecision').disabled=busy||!!attachment||!!state.draft.trim()||state.quote!=null||
    !state.messages.some(m=>m.thread===state.thread&&m.mine&&!m.excluded)
  el('closeWithoutAI').disabled=el('finish').disabled||state.quote!=null
  if(!state.pending)el('closeWithoutAI').hidden=true
  el('status').classList.toggle('typing',busy&&!uploading)
  el('status').textContent = uploading?'Subiendo archivo…':busy?'AlegrIA está escribiendo…':state.draft.trim()||attachment ? 'Mensaje por enviar'
    : state.pending ? state.deferrals===2 ? 'Avísame al terminar' : 'Te leo…' : 'Tu turno'
  input.style.height = 'auto'
  input.style.height = Math.min(120,input.scrollHeight || 42)+'px'
  schedulePrompt()
}
const actions=el('messageActions')
const reactionLabels=new Map([
  ['❤️','Me encanta'], ['👍','Me gusta'], ['😂','Me divierte'],
  ['😮','Me sorprende'], ['😢','Me entristece'], ['🙏','Gracias']
])
actions.onclose=schedulePrompt
el('closeActions').onclick=()=>actions.close()
function options(index){
  if(busy)return notice('Espera a que termine el envío.')
  const m=state.messages[index]
  el('considerDecision').hidden=!m.mine||!!m.excluded||!!m.private||active(state).private
  el('considerDecision').onclick=()=>{
    actions.close()
    create(false,{decision:true,draft:m.text})
  }
  el('linkPerson').hidden=!m.mine||m.private||m.excluded||m.open||state.chats.some(c=>c.id===m.thread&&c.private)
  el('linkPerson').onclick=()=>{actions.close();people.link(m)}
  el('reactions').replaceChildren()
  for(const [emoji,label] of reactionLabels){
    const button=document.createElement('button')
    button.textContent=label
    button.setAttribute('aria-pressed',String(m.reaction===emoji))
    button.onclick=()=>{
      if(m.reaction===emoji)delete m.reaction
      else m.reaction=emoji
      actions.close();change();render();highlight(index)
    }
    el('reactions').append(button)
  }
  const feedback=el('conversationFeedback')
  feedback.hidden=!!(m.mine||m.greeting||m.excluded&&!m.private)
  const choices=el('conversationFeedbackChoices')
  choices.replaceChildren()
  if(!feedback.hidden)for(const [key,label] of Object.entries(feedbackLabels)){
    const button=document.createElement('button')
    button.type='button'
    button.textContent=label
    button.setAttribute('aria-pressed',String(m.conversationFeedback===key))
    button.onclick=()=>{
      if(m.conversationFeedback===key)delete m.conversationFeedback
      else m.conversationFeedback=key
      actions.close();change();render();highlight(index)
    }
    choices.append(button)
  }
  el('editLabel').hidden=el('saveMessage').hidden=!m.mine
  el('editedText').value=m.text
  function apply(text){
    actions.close()
    if(!m.private&&m.mine)forgetRelationshipSources([m])
    if(text&&m.mine){delete m.relPerson;delete m.relKeepIdentity}
    revise(state,index,text)
    if(!m.private&&m.mine)invalidate(state,[m])
    forgetAnalyses(state,{message:index,removed:text==null})
    learn(state);fillProfile();refresh()
    change();render();highlight(index)
  }
  el('saveMessage').onclick=()=>{
    const text=el('editedText').value.trim()
    if(!text)return notice('Escribe un mensaje.')
    apply(text)
  }
  el('deleteMessage').onclick=()=>{
    if(confirm('¿Eliminar este mensaje y su adjunto del historial?'))apply(null)
  }
  actions.showModal()
  schedulePrompt()
}
function fileButton(file){
  const container=document.createElement('div')
  const button=document.createElement('button')
  button.className='download'
  button.textContent='↓ '+file.name
  button.onclick=async()=>{
    button.disabled=true
    const result=await request('file',{id:file.id})
    button.disabled=false
    if(!result)return
    const bytes=Uint8Array.from(atob(result.data),c=>c.charCodeAt(0))
    download(file.name,new Blob([bytes],{type:'application/octet-stream'}))
  }
  if(/\.(png|jpe?g|gif|webp)$/i.test(file.name)){
    const view=document.createElement('button')
    view.className='download'
    view.textContent='Ver imagen'
    view.onclick=async()=>{
      view.disabled=true
      const result=await request('file',{id:file.id})
      view.disabled=false
      if(!result)return
      const img=document.createElement('img')
      img.className='photo'
      img.alt=file.name
      img.onerror=()=>{img.replaceWith(view);notice('No se pudo mostrar la imagen.')}
      img.src='data:image/'+file.name.split('.').pop().toLowerCase().replace(/^jpg$/,'jpeg')+';base64,'+result.data
      view.replaceWith(img)
    }
    container.append(view)
  }
  container.append(button)
  return container
}
function render() {
  const log = el('history')
  log.replaceChildren()
  const suggestions=personSuggestions(state,relationshipIndex(state))
  const evidenceByDay=new Map()
  state.messages.forEach((message, index) => {
    if(message.thread!==selected)return
    const bubble = document.createElement('article')
    const row = document.createElement('div')
    row.dataset.index=index
    row.className = message.mine ? 'message mine' : 'message'
    const quoted=state.messages[message.quote]
    if (quoted) {
      const link = document.createElement('button')
      link.className = 'reference'
      link.textContent = '↳ ' + quoted.text.slice(0,240)
      link.onclick = () => {openChat(quoted.thread);highlight(message.quote)}
      bubble.append(link)
    }
    const cite = document.createElement('button')
    cite.className = 'reply'
    cite.title = 'Responder a este mensaje'
    cite.setAttribute('aria-label',cite.title)
    cite.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 5-7 6 7 6v-4c5 0 8 1 11 6-1-8-4-10-11-10Z"/></svg>'
    cite.onclick = () => {
      state.quote = index
      showQuote()
      update(); change()
      input.focus()
    }
    if(message.evolution&&!message.excluded){
      const {today,intent,questionAt}=message.evolution
      const question=state.messages.find(m=>m.mine&&m.at===questionAt&&m.thread===message.thread&&!m.excluded)
      if(question&&evolutionIntent(corrected(question))===intent){
        if(!evidenceByDay.has(today))evidenceByDay.set(today,evolutionEvidence(state,{today}))
        const answer=evolutionAnswer(evidenceByDay.get(today),corrected(question),intent,today)
        bubble.append(answer.preface,document.createElement('br'),...answer.evidence.map(row=>evidenceLink(citation(row),row)),
          document.createElement('br'),answer.limitation)
      }else bubble.append('La pregunta original ya no está disponible.')
    }else if(message.text!=='📎 '+message.file?.name || !message.file)bubble.append(message.text)
    if(message.file)bubble.append(fileButton(message.file))
    const meta=document.createElement('button')
    meta.className='messageMeta'
    meta.title='Reaccionar o gestionar mensaje'
    const time=message.at?new Date(message.at).toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'}):''
    meta.textContent=[reactionLabels.get(message.reaction),feedbackLabels[message.conversationFeedback],message.edited?'Editado':'',time,'•••'].filter(Boolean).join('  ')
    meta.setAttribute('aria-label',meta.title+' '+meta.textContent)
    meta.onclick=()=>options(index)
    trace(bubble,message)
    bubble.append(meta)
    for(const i of message.ids||[]){
      const original=state.messages[i]
      if(original?.mine&&!original.excluded)bubble.append(source('«'+original.text.slice(0,400)+'» · '+original.day,i))
    }
    if(!message.excluded)showCompassEvidence(bubble,message.evidence)
    row.append(bubble)
    row.append(cite)
    for(const item of suggestions.filter(x=>x.person.timeline.some(entry=>entry.m===message)&&
      message.at===x.at))row.append(personSuggestionCard(item))
    log.append(row)
  })
  drawList()
  input.value = state.draft
  showQuote()
  dashboard()
  update()
  log.scrollTop = log.scrollHeight
}

function showQuote() {
  const quoted=state.messages[state.quote]
  if(!quoted)state.quote=null
  el('quote').hidden=!quoted
  el('quote').textContent=quoted?'× Respondiendo a · '+quoted.text.slice(0,60):''
}
el('quote').onclick = () => { state.quote = null; restartPrompt(state); showQuote(); update(); change() }
input.oninput = () => { state.draft = input.value; restartPrompt(state); update(); change(450) }
input.onkeydown = event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    if (!event.repeat && (state.draft.trim()||attachment)) input.form.requestSubmit()
  }
}
el('later').onclick = () => {
  restartPrompt(state)
  update()
  change()
  input.focus()
}
el('yes').onclick = () => el('finish').click()
el('attach').onclick=()=>el('attachment').click()
el('removeFile').onclick=()=>{attachment=null;update()}
function validFile(file){
  if(!file)return
  if(!file.size || file.size>5242880)return notice('Selecciona un archivo de hasta 5 MB que no esté vacío.')
  if(!el('attachment').accept.split(',').includes('.'+file.name.split('.').pop().toLowerCase()))
    return notice('Selecciona una imagen, PDF, texto o documento de oficina.')
  return true
}
function fileLabel(file){
  return file.name+(/\.(txt|csv)$/i.test(file.name)?' · La IA recibe hasta 2000 caracteres':' · Solo se comparte el nombre con la IA')
}
async function upload(file){
  try{
    const data=await new Promise((resolve,reject)=>{
      const reader=new FileReader()
      reader.onload=()=>resolve(reader.result.split(',')[1])
      reader.onerror=reject
      reader.readAsDataURL(file)
    })
    const result=await request('upload',{data})
    if(result)return {id:result.id,name:file.name,shareText:/\.(txt|csv)$/i.test(file.name)}
  }catch{notice('No se pudo leer el archivo.')}
}
function selectFile(file){
  if(busy||!validFile(file))return
  attachment=file
  update()
}
el('attachment').onchange=e=>{selectFile(e.target.files[0]);e.target.value=''}
input.addEventListener('paste',e=>{
  if(e.clipboardData.files.length){e.preventDefault();selectFile(e.clipboardData.files[0])}
})
document.querySelector('#chat form').onsubmit = async event => {
  event.preventDefault()
  rollover()
  if(!active(state)||busy || state.chooseThread || selected!==state.thread)return
  let file
  if(attachment){
    busy=uploading=true;update()
    file=await upload(attachment)
    busy=uploading=false
    if(!file)return update()
    attachment=null
  }
  send(state,file)
  learn(state); refresh(); fillProfile(); commit(true)
  render()
  if(state.pending && (active(state).decisionMode||state.prefs?.replyMode==='Al enviar'))el('finish').click()
  else input.focus()
}
el('finish').onclick=()=>answerChat()
el('analyzeDecision').onclick=()=>answerChat(true)
async function answerChat(analyzeNow=false){
  if(busy||attachment||state.quote!=null||(!analyzeNow&&!state.pending)||state.draft.trim())return
  if(!active(state)?.decisionMode&&state.pending===1&&state.messages.at(-1)?.thread===state.thread&&sayGoodbye(state)){
    change();refresh();render();return
  }
  busy=true;update()
  const original=state.messages.at(-1),revision=state.revision
  const response=await request('dialogue',{confirmed:true,today:dayKey(Date.now()),analyzeNow})
  busy=false
  if(original!==state.messages.at(-1)||revision!==state.revision)return render()
  if(!response) {
    el('closeWithoutAI').hidden=!state.pending
    restartPrompt(state);update();return
  }
  const lastTurn=state.messages.findLast(m=>m.open&&m.thread===state.thread)
  if(lastTurn&&response.resolution){lastTurn.resolution=response.resolution;delete state.reflection}
  if(response.mood)state.messages[response.mood.index].feeling={...response.mood,dependencies:response.dependencies}
  rollover()
  const start=state.messages.length
  finish(state,response.evolution?'Consultaste tu historia en Evolución.':response.text,{replies:response.replies,analysis:analyzeNow})
  const first=state.messages[start]
  if(response.evolution)first.evolution=response.evolution
  el('closeWithoutAI').hidden=true
  if(first)first.used=response.used
  for(const m of state.messages.slice(start))m.dependencies=response.dependencies
  change();refresh();render()
  if(!el('chat').hidden)input.focus()
}
el('closeWithoutAI').onclick=()=>{
  if(busy||!state.pending||state.draft.trim()||attachment||state.quote!=null)return
  finish(state,'')
  el('closeWithoutAI').hidden=true
  change();refresh();render()
}
el('clear').onclick = () => {
  if (!busy&&confirm('¿Borrar los chats de AlegrIA, los borradores y los datos y recuerdos extraídos del chat?')) {
    Object.assign(state,{messages:[],chats:[],thread:null,draft:'',pending:0,quote:null,deferrals:0,askAt:null,chooseThread:false})
    state.revision=(state.revision||0)+1
    delete state.reflection; delete state.memory; delete state.moodDays
    delete state.dismissedGoals
    state.people=state.people?.filter(p=>Object.values(p.fields||{}).some(Boolean)||p.entries?.length)
    delete state.invitations
    delete state.initiativeHistory
    state.initiativeClearedAt=Date.now()
    forgetAnalyses(state,{})
    refreshAfterHistoryDeletion()
  }
}
function navigate() {
  if(state&&location.hash.startsWith('#notificacion-')){
    if(followNotification())return
    syncInitiative()
  }
  const pages = [...document.querySelectorAll('main > div[id]')]
  const current = pages.find(page => '#' + page.id === location.hash) ?? el('inicio')
  if(location.hash&&location.hash!=='#inicio'&&current.id==='inicio')history.replaceState(null,'','#inicio')
  for (const page of pages) page.hidden = page !== current
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === '#' + current.id) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
  }
  if (state) {
    if(current.id==='evolucion')evolution.draw()
    if(current.id==='perfil'){drawMemory();if(el('peoplePanel').open)people?.draw()}
    if(current.id==='brujula')compass?.draw()
    if (current.id === 'chat') {rollover();render()}
    else { schedulePrompt(); dashboard() }
  }
  window.scrollTo(0, 0)
}
window.addEventListener('hashchange', navigate)

try {
  const session = await api('session')
  name = session.name
  cloudEnabled=!!session.showCloudUsage
  el('cloudUsage').hidden=!cloudEnabled
  if(cloudEnabled){
    updateCloudUsage()
    cloudTimer=setInterval(updateCloudUsage,60000)
  }
  version = session.version
  state = session.state ?? {...initial(),messages:[],chats:[]}
  const migrated=!state.chats||!state.chatNumbers||state.chats.some(c=>!c.number)
  const cleaned=removeRetiredFeatures(state)
  prepareChats(state)
  if(state.pending||location.hash==='#chat'&&state.draft)selected=state.thread
  const learned=learn(state)
  configureInitiative()
  notificationDevice(api,session.notificationDevice,notice)
  compass=compassUI(state,{commit,refresh,messageLink,conversation:compassConversation,canEdit:()=>!busy,notice})
  const tools={canArchive:()=>!busy,commit,request,notice,refresh,source,fileButton,validFile,fileLabel,upload,relatedPeople,evidenceLink,
    showCompassEvidence,relatedCompass:compass.related}
  people=peopleUI(state,{commit,refresh:()=>{learn(state);fillProfile();refresh()},notice,messageLink,canEdit:()=>!busy})
  el('peoplePanel').ontoggle=()=>{if(el('peoplePanel').open)people.draw()}
  fillProfile=profileUI(state,session,tools)
  evolution=evolutionUI(state,{...tools,getMood:()=>{const p=insightPlan(state).mood;return day=>dailyMood(state,day,p.cached,p.list)}})
  refresh()
  if(learned || migrated || cleaned) change()
  el('access').hidden = true
  el('private').hidden = false
  expireAt(session.expires)
  navigate()
  render()
  drawNotifications()
  syncInitiative()
} catch(e) {
  if (e.message !== 'Inicia sesión de nuevo.') el('notice').textContent = e.message
  el('enter').disabled = false
}
function messageLink(label,m){
  if(m.decision)return action(label,()=>{
    const record=state.decisions?.find(d=>d.id===m.decision)
    if(!record)return
    const title=document.createElement('h2')
    title.textContent=record.question
    const content=el('legacyDecisionContent')
    content.replaceChildren(title)
    for(const text of [record.context,record.options?.join(' / '),record.choice,record.outcome].filter(Boolean)){
      const paragraph=document.createElement('p')
      paragraph.textContent=text
      content.append(paragraph)
    }
    el('legacyDecision').showModal()
  })
  const i=state.messages.indexOf(m)
  if(i>=0)return source(label,i)
}
function evidenceLink(label,row){
  if(row.m||row.decision)return messageLink(label,row.m||row)
  if(row.field)return action(label,()=>compass.view(row.field,row.at))
  if(row.person)return action(label,()=>people.open(row.person))
  const text=document.createElement('p')
  text.textContent=label
  return text
}
function compassConversation(field){
  if(busy)return
  create(false)
  const chat=active(state)
  chat.compassField=field
  const at=Date.now()
  state.messages.push({thread:chat.id,day:dayKey(at),at,text:compassFields[field][1],greeting:true})
  location.hash='chat'
  render()
  change()
  requestAnimationFrame(()=>input.focus())
}
function showCompassEvidence(box,keys){
  if(!keys?.length)return
  const anchors=new Map(currentCompass(state).map(row=>[row.key,row]))
  const activity=new Map(compassActivity(state).map(row=>[row.key,row]))
  for(const key of keys){
    const anchor=anchors.get(key),event=activity.get(key)
    if(anchor)box.append(action(anchor.label+' · '+compassDate(anchor.at)+' · «'+anchor.text+'»',()=>compass.view(anchor.field)))
    if(event){
      const label=event.label+' · '+compassDate(event.at)+' · «'+event.text+'»'
      box.append(messageLink(label,event))
    }
  }
}
function relatedPeople(box,text,message){
  const index=peopleIndex??=relationshipIndex(state)
  const matches=message?index.sourcePeople.get(message)||[]:index.match(text)
  for(const person of matches)if(person.label)box.append(action(person.label+' · Ver ficha',()=>people.open(person.id)))
}
function forgetRelationshipSources(messages){
  const index=relationshipIndex(state)
  const affected=new Set(messages)
  const people=[...index.people.values()].filter(p=>p.timeline.some(row=>affected.has(row.m)))
  if(people.length)invalidatePersonData(state,people.map(p=>p.id),messages.map(m=>({m})))
  for(const m of messages){
    delete m.relEdits
    delete m.relOmit
    delete m.relAsked
    delete m.relLinks
    delete m.relReferenceDismissed
  }
}
function drawMemory(){
  drawProfileAnalysis()
}

function drawProfileAnalysis(){
  function fill(id,mode,empty){
    const box=el(id)
    const opened=new Set([...box.querySelectorAll('details[open]')].map(d=>d.dataset.key))
    const items=state.profileAnalysis?.[mode]?.items||[]
    box.replaceChildren()
    if(!items.length){
      box.textContent=state.profileAnalysis?.[mode]?'Todavía no hay señales suficientes en tus mensajes para proponer resultados.':empty
      return
    }
    if(state.profileAnalysis?.[mode]?.degraded){
      const status=document.createElement('small')
      status.textContent='Lectura inicial basada en tus mensajes. Puedes volver a analizar para ampliarla.'
      box.append(status)
    }
    const groups=new Map()
    for(const item of items){
      let parent=box
      if(mode==='knowledge'){
        if(!groups.has(item.category)){
          const section=document.createElement('section'),heading=document.createElement('h3')
          section.className='analysis-category'
          heading.textContent=item.category
          section.append(heading)
          box.append(section)
          groups.set(item.category,section)
        }
        parent=groups.get(item.category)
      }
      const card=document.createElement('details'),title=document.createElement('summary')
      card.className='analysis-result'
      card.dataset.key=item.category+'|'+item.label
      card.open=opened.has(card.dataset.key)
      title.textContent=(mode==='patterns'?item.category+' · ':'')+item.label
      const description=document.createElement('p'),meta=document.createElement('small')
      description.textContent=item.description
      meta.textContent='Certeza '+item.certainty.toLowerCase()+' · '+new Date(item.date).toLocaleDateString('es-CO',{timeZone:'America/Bogota'})
      card.append(title,description,meta)
      for(const index of new Set(item.sources.map(profileMessageIndex))){
        const m=state.messages[index]
        if(m){const link=messageLink('Fuente · '+new Date(m.at).toLocaleDateString('es-CO',{timeZone:'America/Bogota'}),m);if(link)card.append(link)}
      }
      parent.append(card)
    }
  }
  fill('personality','traits','Recarga para identificar tus tres rasgos principales.')
  fill('evolutionPatterns','patterns','Pulsa Analizar para buscar patrones y posibles puntos ciegos.')
  fill('knowledge','knowledge','Pulsa Analizar para reunir lo importante que AlegrIA sabe de ti.')
}

let profileBusy=false
async function runProfileAnalysis(mode,button){
  if(profileBusy||!state)return
  profileBusy=true
  const buttons=['reloadTraits','analyzePatterns','analyzeKnowledge'].map(el)
  buttons.forEach(b=>b.disabled=true)
  const label=button.textContent
  button.textContent='…'
  try{
    await save()
    if(dirty)throw Error('Guarda los cambios antes de analizar.')
    let reset=mode==='traits',retry=true
    for(;;){
      const result=await api('profile-analysis',{name,version,mode,reset,retry})
      reset=false
      retry=false
      state.profileAnalysis=result.profile
      drawProfileAnalysis()
      if(!result.remaining)break
    }
    notice('Análisis actualizado')
  }catch(e){notice(e.message||'No se pudo completar el análisis.')}
  finally{
    profileBusy=false
    button.textContent=label
    buttons.forEach(b=>b.disabled=false)
  }
}
for(const [id,mode] of [['reloadTraits','traits'],['analyzePatterns','patterns'],['analyzeKnowledge','knowledge']]){
  const button=el(id)
  button.onclick=()=>runProfileAnalysis(mode,button)
}

let reviewing=false,nextReview=0
async function reviewInsights(){
  if(reviewing||busy||!state||document.hidden||el('private').hidden||!navigator.onLine||Date.now()<nextReview)return
  const plan=insightPlan(state)
  if(!plan.mood.due&&!plan.traits.due)return
  reviewing=true
  try{
    await save()
    if(dirty||busy)return
    const result=await api('insights',{name,version})
    if(document.hidden||busy)return
    const current=insightPlan(state)
    for(const key of ['traits','mood']){
      if(!result[key]||result[key].hash!==current[key].stamp.hash)continue
      state.insights??={}
      state.insights[key]=result[key]
    }
    state.moodDays=result.days||{}
    dashboard()
    evolution?.draw()
    change()
  }catch{
    nextReview=Date.now()+300000
    if(!el('inicio').hidden)notice('Análisis de ánimo y personalidad pendiente. Volveré a intentarlo más tarde.')
  }finally{reviewing=false}
}

el('copyChat').onclick=()=>{
  const dialog=el('copyDialog'),list=el('copyList'),status=el('copyStatus')
  const author=state.profile.nick||state.profile.full?.split(' ')[0]||name
  const messages=state.messages.filter(m=>m.thread===selected).map(m=>{
    if(!m.evolution||m.excluded)return m
    const {today,intent,questionAt}=m.evolution
    const question=state.messages.find(q=>q.mine&&q.at===questionAt&&q.thread===m.thread&&!q.excluded)
    if(!question||evolutionIntent(corrected(question))!==intent)return {...m,text:'La pregunta original ya no está disponible.'}
    return {...m,text:evolutionAnswer(evolutionEvidence(state,{today}),corrected(question),intent,today).text}
  })
  list.replaceChildren()
  status.textContent=''
  dialog.querySelector('details').open=false
  const checks=messages.map(m=>{
    const row=document.createElement('label'),check=document.createElement('input')
    check.type='checkbox'
    row.append(check,(m.mine?author:'AlegrIA')+' · '+m.text)
    list.append(row)
    return check
  })
  async function copy(rows){
    if(!rows.length){status.textContent='Selecciona al menos un mensaje.';return}
    const text=transcript(rows,el('chatTitle').textContent,author)
    try{
      await navigator.clipboard.writeText(text)
      dialog.close()
      notice('Conversación copiada al portapapeles')
    }catch{
      const area=document.createElement('textarea')
      area.readOnly=true
      area.value=text
      status.replaceChildren('Copia el texto seleccionado.',area)
      area.select()
    }
  }
  el('copySome').onclick=()=>copy(messages.filter((_,i)=>checks[i].checked))
  el('copyAll').onclick=()=>copy(messages)
  dialog.onclose=()=>{list.replaceChildren();status.replaceChildren();el('copySome').onclick=el('copyAll').onclick=null}
  dialog.showModal()
}

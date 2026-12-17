import {drawLessons,hints,lessons} from './learning.mjs'
import {action} from './personal.mjs'
import {moodSources,emotion,events,adjustEvent,resolutions} from './follow.mjs'
import {corrected,drawKnowledge,trace,sentences,invalidate} from './knowledge.mjs'
import {prepareChats,active,switchChat,newChat,threadTitle,fold} from './chat.mjs'
import {learn,profileUI} from './personal.mjs'
import {defaults,invitation,respond,sayGoodbye} from './initiative.mjs'
import {feedbackLabels} from './conversation.mjs'
import {goalsUI} from './goals.mjs'
import {decisionsUI,forgetAnalyses} from './decisions.mjs'
import {mirrorUI} from './mirror.mjs'
import {preparePeople,relationshipIndex,invalidatePersonData} from './relationships.mjs'
import {peopleUI} from './people-ui.mjs'
import {compassActivity,compassDate,compassFields,currentCompass,nextCompassReview,reconcileCompass} from './compass.mjs'
import {compassUI} from './compass-ui.mjs'
let drawMirror
let decisions
let drawGoals
import {chatSummary,revise,resetLearning} from './chat.mjs'
import {evolutionUI} from './evolution.mjs'
import {citation,evolutionAnswer,evolutionEvidence,evolutionIntent,evolutionReflection,positiveMemories} from './evolution-data.mjs'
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
  if(preparePeople(state))change()
  if(reconcileCompass(state))change()
  peopleIndex=relationshipIndex(state)
  drawMemory()
  if(!el('perfil').hidden&&el('peoplePanel').open)people?.draw()
  decisions?.draw()
  drawGoals?.()
  document.querySelectorAll('.username').forEach(node=>node.textContent=state.profile.nick||state.profile.full||name)
  dashboard()
  evolution?.draw()
  compass?.draw()
  if(location.hash==='#evolucion')drawLessons(state,refresh,commit)
  drawMirror?.()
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
          drawMirror?.()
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
  if (document.hidden) { schedulePrompt(); save(); el('private').hidden = true; return }
  try {
    const current = await api('session')
    if (current.name !== name || (!dirty && !saving && current.version !== version)) return location.reload()
    el('private').hidden = false
    rollover(); schedulePrompt(); dashboard();checkInvitation()
  } catch { location.reload() }
})
let selected=null, busy=false, uploading=false, attachment=null
function dateTitle(day){
  if(day==='legacy')return 'Sin fecha'
  const date=new Date(day+'T12:00:00')
  return (day===state.activeDay?'Hoy · ':'')+date.toLocaleDateString('es-CO',{day:'numeric',month:'short',year:'numeric'})
}
const staged=new Map()
function openChat(id){
  if(id&&id!==state.thread){
    if(busy)return notice('Espera a que termine el envío.')
    staged.set(state.thread,attachment)
    switchChat(state,id)
    attachment=staged.get(id)||null
    staged.delete(id)
    change()
  }
  selected=id
  render()
}
function create(privateChat){
  if(busy)return
  staged.set(state.thread,attachment)
  attachment=null
  newChat(state,privateChat)
  change()
  openChat(state.thread)
  input.focus()
}
el('newChat').onclick=()=>create(false)
el('newPrivate').onclick=()=>create(true)
function updateNote(item,m,note){
  if(busy)return notice('Espera a que termine el envío.')
  if(!note?.confirmed)resetLearning(item.origin==='Chat'?state.messages:state.mirror,item.index)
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
    if(item.origin==='Chat'){
      revise(state,item.index,text||null)
      forgetAnalyses(state,{message:item.index,removed:!text})
      if(text)state.messages[item.index].notes=notes
    }else if(text)Object.assign(m,{text,notes})
    else{
      state.mirror.splice(item.index,1)
      if(m.open)state.mirrorTurn.pending--
    }
    invalidate(state,[m])
  }
  learn(state,true);fillProfile();refresh();render();commit()
}
el('deleteChat').onclick=()=>{
  if(busy||!confirm('¿Eliminar esta conversación, su borrador y sus adjuntos?'))return
  const id=state.thread
  const privateChat=active(state).private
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
  if(state.chats.length)switchChat(state,state.chats[0].id)
  else newChat(state)
  attachment=staged.get(state.thread)||null
  staged.delete(state.thread)
  selected=null
  learn(state);fillProfile();refresh();render();commit()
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
    const heading=c.compassField&&compassFields[c.compassField]?'Mi brújula · '+compassFields[c.compassField][0]:
      (c.diary?'Diario · ':c.private?'🔒 Privado · ':'')+threadTitle(state.messages,indexes,dateTitle(c.day))
    if(c.id===state.thread)el('chatDay').textContent=heading
    const summary=chatSummary(state.messages,indexes,query)
    if(!summary&&!fold(heading).includes(fold(query)))continue
    const last=state.messages[summary?.match??indexes.at(-1)]
    const item=document.createElement('button')
    const title=document.createElement('b')
    const preview=document.createElement('span')
    const icon=document.createElement('i')
    icon.textContent=c.mirror?'🪞':c.diary?'📔':(c.id===state.thread?state:c).pending?'…':c.day.slice(-2)
    title.textContent=heading
    preview.textContent=last?.text||'Abrir conversación'
    item.append(icon,title,preview)
    item.onclick=()=>{openChat(c.id);if(summary?.match!=null)highlight(summary.match)}
    if(selected===c.id)item.setAttribute('aria-current','true')
    list.append(item)
  }
  if(!list.childElementCount)list.textContent='No encontré conversaciones.'
}
function drawList(){
  drawThreads()
  el('conversation').hidden=!selected
  el('carry').hidden=active(state).mirror||!state.chooseThread
  document.querySelector('#chat form').hidden=active(state).mirror||!!state.chooseThread
  if(!el('history').childElementCount)el('history').textContent=active(state).private?
    'Chat privado. Se guarda en tu cuenta y queda fuera de la memoria y los análisis.':'¿Cómo te sientes hoy?'
}
function rollover(){
  if(!state || state.activeDay===dayKey(Date.now()))return
  prepareDays(state)
  change();render();refresh()
}
const invitationBox=document.querySelector('.invitation')
const initiativeForm=el('initiativeForm')
function configureInitiative(){
  const prefs={...defaults,...state.initiative}
  for(const key of Object.keys(defaults)){
    const field=initiativeForm.elements[key]
    if(field.type==='checkbox')field.checked=prefs[key]
    else field.value=prefs[key]
  }
  initiativeForm.onsubmit=e=>{
    e.preventDefault()
    const p={}
    for(const key of Object.keys(defaults)){
      const field=initiativeForm.elements[key]
      p[key]=field.type==='checkbox'?field.checked:field.value
    }
    p.limit=Number(p.limit)
    if(p.start>=p.end)return notice('La hora de inicio debe ser anterior a la de cierre.')
    if(p.evening&&(p.night<p.start||p.night>=p.end))return notice('Elige una hora de cierre del día dentro del horario permitido.')
    if(p.morning&&p.start>='12:00')return notice('Para recibir buenos días elige un inicio antes del mediodía.')
    if(p.evening&&p.night<'12:00')return notice('Elige el cierre del día a partir del mediodía.')
    if(p.enabled&&![p.morning,p.evening,p.events,p.commitments,p.routine,p.casual,p.revisit].some(Boolean))
      return notice('Selecciona al menos un tema para iniciar conversaciones.')
    if(state.invitations)delete state.invitations.active
    state.initiative=p
    commit()
  }
}
function availableInvitation(){
  const available=state&&!document.hidden&&!el('private').hidden&&!busy&&!attachment&&
    ![...staged.values()].some(Boolean)&&!el('mirrorFile').files.length&&
    (!el('inicio').hidden||(!el('chat').hidden&&(!selected||selected===state.thread)))&&
    !document.querySelector('dialog[open]')
  if(!available)return null
  const before=state?.invitations?.at
  const item=invitation(state)
  if(item&&state.invitations.at!==before)change()
  return item
}
function checkInvitation(){
  const item=availableInvitation()
  invitationBox.hidden=!item
  if(!item){el('invitationText').textContent='';return}
  if(el('invitationText').textContent!==item.text)el('invitationText').textContent=item.text
  el('acceptInvite').onclick=()=>{
    rollover()
    const current=availableInvitation()
    if(!current||(current.key||current.kind)!==(item.key||item.kind))return checkInvitation()
    respond(state,current)
    change()
    selected=state.thread
    location.hash='chat'
    navigate()
    input.focus()
  }
  el('skipInvite').onclick=()=>{
    delete state.invitations.active
    state.invitations.skippedAt=state.invitations.at
    change();checkInvitation()
  }
  el('pauseInvites').onclick=()=>{
    const tomorrow=new Date()
    tomorrow.setHours(24,0,0,0)
    state.quietUntil=Math.max(state.quietUntil||0,+tomorrow)
    delete state.invitations.active
    change();checkInvitation()
  }
}
setInterval(()=>{if(!document.hidden){rollover();checkInvitation()}},30000)
el('talk').onclick=()=>active(state).mirror?create(false):openChat(state.thread)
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
  const {days} = insights(state.messages)
  el('date').textContent = new Date().toLocaleDateString('es-CO',{weekday:'long',day:'numeric',month:'long'})
  const entries=moodSources(state)
  const last=entries.at(-1)
  const today=last&&dayKey(last.at)===days.at(-1).key
  el('feeling').replaceChildren(today?messageLink(emotion(last),last):'¿Cómo estás?')
  const origin=last?.decision?'Decisiones':last?.diary?'Diario':last?.fromMirror||state.mirror?.includes(last)?'El Espejo':'Chat'
  el('summary').replaceChildren(today?(last.moodOverride?'Tu corrección':origin)+' · «'+corrected(last).slice(0,120)+'»':'Hablemos de cómo va tu día.')
  if(!today&&last)el('summary').append(' Último registro · ',messageLink(dayKey(last.at)+' · '+emotion(last),last))
  if(!el('inicio').hidden){
    const rows=evolutionEvidence(state,{index:peopleIndex??relationshipIndex(state)})
    const review=el('homeReview')
    review.replaceChildren()
    function item(title,row,text){
      const block=document.createElement('div'),heading=document.createElement('h3')
      heading.textContent=title
      block.append(heading)
      if(text){
        const question=document.createElement('p');question.textContent=text;block.append(question)
      }
      block.append(evidenceLink(citation(row),row))
      review.append(block)
    }
    const today=dayKey(Date.now())
    const memory=positiveMemories(rows)[0]
    const advance=rows.findLast(row=>row.day>=days[0].key&&row.tags.includes('Avances')&&row.id!==memory?.id)
    const reflection=evolutionReflection(rows.filter(row=>row.day>=days[0].key))
    if(advance)item('Avance reciente',advance)
    if(memory)item('Vale la pena recordar',memory)
    if(reflection)item('Una pregunta para ti',reflection.row,reflection.text)
    const compassDue=nextCompassReview(state)
    if(compassDue&&compassDue<=today)
      review.append(action('Hacer la revisión de mi brújula',()=>compass.review()))
    if(!review.children.length)review.textContent='Tus avances y recuerdos aparecerán a medida que los registres.'
    drawFollow(today)
  }
  el('talk').textContent = state.pending ? 'Continuar mi turno →' : 'Hablar con AlegrIA →'
  el('daily').replaceChildren()
  for (const d of days) {
    const label = d.date.toLocaleDateString('es-CO',{weekday:'short',day:'numeric'})
    const row = document.createElement('div')
    row.append(label+' · '+d.count+(d.count===1?' mensaje':' mensajes'))
    el('daily').prepend(row)
  }
}
function update() {
  checkInvitation()
  input.disabled=busy || state.chooseThread
  el('attach').disabled=input.disabled
  el('removeFile').disabled=busy
  el('removeFile').hidden=!attachment
  el('removeFile').textContent=attachment?'× '+fileLabel(attachment):''
  el('send').disabled = input.disabled || (!state.draft.trim()&&!attachment)
  el('finish').hidden=state.prefs?.replyMode!=='Al enviar'
  el('finish').disabled = busy || !state.pending || !!state.draft.trim() || !!attachment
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
actions.onclose=schedulePrompt
el('closeActions').onclick=()=>actions.close()
function options(index){
  if(busy)return notice('Espera a que termine el envío.')
  const m=state.messages[index]
  el('considerDecision').hidden=!m.mine||!!m.excluded||!!m.private||active(state).private
  el('considerDecision').onclick=()=>{
    actions.close()
    location.hash='decisiones'
    navigate()
    decisions.fromChat(m.text)
  }
  el('linkPerson').hidden=!m.mine||m.private||m.excluded||m.open||state.chats.some(c=>c.id===m.thread&&c.private)
  el('linkPerson').onclick=()=>{actions.close();people.link(m)}
  el('reactions').replaceChildren()
  for(const emoji of ['❤️','👍','😂','😮','😢','🙏']){
    const button=document.createElement('button')
    button.textContent=emoji
    button.setAttribute('aria-pressed',String(m.reaction===emoji))
    button.onclick=()=>{
      if(m.reaction===emoji)delete m.reaction
      else m.reaction=emoji
      actions.close();change();render();highlight(index)
    }
    el('reactions').append(button)
  }
  const feedback=el('conversationFeedback')
  feedback.hidden=!!(m.mine||m.greeting||m.fromMirror||m.excluded&&!m.private)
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
    const link=document.createElement('a')
    const bytes=Uint8Array.from(atob(result.data),c=>c.charCodeAt(0))
    link.href=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}))
    link.download=file.name
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),10000)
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
  const evidenceByDay=new Map()
  state.messages.forEach((message, index) => {
    if(message.thread!==selected)return
    const bubble = document.createElement('article')
    const row = document.createElement('div')
    row.dataset.index=index
    row.className = message.mine ? 'message mine' : 'message'
    if (message.quote != null) {
      const link = document.createElement('button')
      link.className = 'reference'
      link.textContent = '↳ ' + state.messages[message.quote].text
      link.onclick = () => {openChat(state.messages[message.quote].thread);highlight(message.quote)}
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
    const time=message.fromMirror?new Date(message.at).toLocaleString('es-CO'):message.at?new Date(message.at).toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'}):''
    meta.textContent=[message.reaction,feedbackLabels[message.conversationFeedback],message.edited?'Editado':'',time,'•••'].filter(Boolean).join('  ')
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
    if(!message.fromMirror)row.append(cite)
    log.append(row)
  })
  drawList()
  input.value = state.draft
  showQuote()
  const count = state.messages.filter(m => m.mine&&!m.private).length
  el('count').textContent = count
  el('turns').textContent = state.messages.filter((m,i)=>!m.private&&!m.mine&&!m.continuation&&!m.greeting&&!m.initiative&&(i||m.at)).length
  dashboard()
  update()
  log.scrollTop = log.scrollHeight
}

function showQuote() {
  el('quote').hidden = state.quote == null
  el('quote').textContent = state.quote == null ? '' :
    '× Respondiendo a · ' + state.messages[state.quote].text.slice(0, 60)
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
  if(active(state).mirror||busy || state.chooseThread || selected!==state.thread)return
  let file
  if(attachment){
    busy=uploading=true;update()
    file=await upload(attachment)
    busy=uploading=false
    if(!file)return update()
    attachment=null
  }
  send(state,file)
  if(state.invitations&&!active(state).private)delete state.invitations.active
  learn(state); refresh(); fillProfile(); commit(true)
  render()
  if(state.pending && state.prefs?.replyMode==='Al enviar')el('finish').click()
  else input.focus()
}
el('finish').onclick = async () => {
  if(busy||attachment||state.quote!=null||!state.pending||state.draft.trim())return
  if(state.pending===1&&state.messages.at(-1)?.thread===state.thread&&sayGoodbye(state)){
    change();render();refresh();return
  }
  busy=true;update()
  const original=state.messages.at(-1),revision=state.revision
  const response=await request('dialogue',{confirmed:true,today:dayKey(Date.now())})
  busy=false
  if(original!==state.messages.at(-1)||revision!==state.revision)return render()
  if(!response) {
    el('closeWithoutAI').hidden=false
    restartPrompt(state);update();return
  }
  const lastTurn=state.messages.findLast(m=>m.open&&m.thread===state.thread)
  if(lastTurn&&response.resolution){lastTurn.resolution=response.resolution;delete state.reflection}
  if(response.mood)state.messages[response.mood.index].feeling={...response.mood,dependencies:response.dependencies}
  rollover()
  const start=state.messages.length
  finish(state,response.evolution?'Consultaste tu historia en Evolución.':response.text)
  if(response.evolution)state.messages[start].evolution=response.evolution
  el('closeWithoutAI').hidden=true
  state.messages[start].used=response.used
  for(const m of state.messages.slice(start))m.dependencies=response.dependencies
  change();render();refresh()
  if(!el('chat').hidden)input.focus()
}
el('closeWithoutAI').onclick=()=>{
  if(busy||!state.pending||state.draft.trim()||attachment||state.quote!=null)return
  finish(state,'')
  el('closeWithoutAI').hidden=true
  change();render();refresh()
}
el('clear').onclick = () => {
  if (confirm('¿Borrar los chats de AlegrIA y El espejo, el borrador y los datos y recuerdos extraídos del chat? Se conservan los datos manuales.')) {
    Object.assign(state,initial(),{learned:1,deferrals:0,askAt:null})
    attachment=null
    el('searchChats').value=''
    staged.clear()
    el('mirrorFile').value=''
    delete state.chats;delete state.mirrorTurn
    delete state.mirror; delete state.reflection; delete state.activeDay; delete state.thread; delete state.memory
    delete state.dismissedGoals
    state.people=state.people?.filter(p=>Object.values(p.fields||{}).some(Boolean)||p.entries?.length)
    delete state.invitations
    delete state.initiativeHistory
    forgetAnalyses(state,{})
    prepareChats(state);selected=null
    for (const key of Object.keys(state.origins)) if(state.origins[key]>=0) {
      delete state.origins[key];delete state.profile[key]
    }
    refresh();fillProfile();commit()
    render()
  }
}
function navigate() {
  const pages = [...document.querySelectorAll('main > [id]')]
  const current = pages.find(page => '#' + page.id === location.hash) ?? el('inicio')
  for (const page of pages) page.hidden = page !== current
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === '#' + current.id) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
  }
  if (state) {
    if(current.id==='evolucion'){evolution.draw();drawLessons(state,refresh,commit)}
    if(current.id==='perfil'){drawMemory();compass?.draw();if(el('peoplePanel').open)people?.draw()}
    if(current.id==='espejo')drawMirror?.()
    if(current.id==='objetivos')drawGoals?.()
    if(current.id==='decisiones')decisions?.draw()
    if (current.id === 'chat') {rollover();render()}
    else { schedulePrompt(); dashboard() }
    checkInvitation()
  }
  window.scrollTo(0, 0)
}
window.addEventListener('hashchange', navigate)

try {
  const session = await api('session')
  name = session.name
  version = session.version
  state = session.state ?? initial()
  const migrated=!state.chats
  prepareChats(state)
  if(state.pending||location.hash==='#chat'&&state.draft)selected=state.thread
  const learned=learn(state)
  configureInitiative()
  compass=compassUI(state,{commit,refresh,messageLink,conversation:compassConversation,canEdit:()=>!busy,notice})
  const tools={canArchive:()=>!busy,commit,request,notice,refresh,source,fileButton,validFile,fileLabel,upload,relatedPeople,evidenceLink,
    showCompassEvidence,relatedCompass:compass.related}
  people=peopleUI(state,{commit,refresh:()=>{learn(state);fillProfile();refresh()},notice,messageLink,canEdit:()=>!busy})
  el('peoplePanel').ontoggle=()=>{if(el('peoplePanel').open)people.draw()}
  drawGoals=goalsUI(state,tools)
  decisions=decisionsUI(state,tools)
  fillProfile=profileUI(state,session,tools)
  drawMirror=mirrorUI(state,tools)
  evolution=evolutionUI(state,tools)
  refresh()
  if(learned || migrated) change()
  el('access').hidden = true
  el('private').hidden = false
  expireAt(session.expires)
  navigate()
  render()
} catch(e) {
  if (e.message !== 'Inicia sesión de nuevo.') el('notice').textContent = e.message
  el('enter').disabled = false
}
function diary(text,moodOverride){
  if(!text||busy)return
  let c=state.chats.find(c=>c.diary)
  if(!c){
    c={id:crypto.randomUUID(),day:dayKey(Date.now()),diary:true}
    state.chats.unshift(c)
  }
  state.messages.push({text,mine:true,at:Date.now(),day:dayKey(Date.now()),thread:c.id,diary:true,moodOverride})
  state.revision=(state.revision||0)+1
  refresh()
  render()
  commit()
}
el('journal').onclick=()=>diary(prompt('Entrada de hoy · Se guardará en Chat y en la memoria compartida')?.trim().slice(0,4000))
el('fixMood').onclick=()=>{
  const label=prompt('¿Cómo te sientes ahora? Se guardará en el diario.')?.trim().slice(0,40)
  if(label)diary('Me siento '+label,label)
}
function messageLink(label,m){
  if(m.decision)return action(label,()=>{
    location.hash='decisiones'
    requestAnimationFrame(()=>[...el('decisionList').children].find(c=>c.dataset.decision===m.decision)?.scrollIntoView({block:'center'}))
  })
  const i=state.messages.indexOf(m)
  if(i>=0)return source(label,i)
  return action(label,()=>{
    location.hash='espejo'
    requestAnimationFrame(()=>{
      const row=el('mirrorResults').children[state.mirror.indexOf(m)]
      row?.scrollIntoView({block:'center'})
      row?.animate([{outline:'3px solid #2196d9'},{outline:'3px solid transparent'}],1600)
    })
  })
}
function evidenceLink(label,row){
  if(row.m||row.decision)return messageLink(label,row.m||row)
  if(row.field)return action(label,()=>compass.view(row.field,row.at))
  if(row.goal)return action(label,()=>{
    location.hash='objetivos'
    requestAnimationFrame(()=>[...el('goalList').querySelectorAll('h2')].find(title=>title.textContent===row.goal)?.scrollIntoView({block:'center'}))
  })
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
      box.append(event.decision?messageLink(label,event):action(label,()=>{
        location.hash='objetivos'
        requestAnimationFrame(()=>[...el('goalList').querySelectorAll('h2')].find(title=>title.textContent===event.goal)?.scrollIntoView({block:'center'}))
      }))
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
  }
}
function drawFollow(today){
  const box=el('follow')
  box.replaceChildren()
  const rows=events(state).reverse().filter(r=>r.status!=='Silenciado')
  const experiences=rows.length?lessons(state):[]
  const pending=rows.filter(r=>!['Cancelado','Resuelto','Pasado'].includes(r.status))
  const upcoming=el('upcoming')
  upcoming.replaceChildren()
  const next=pending.filter(r=>r.due>=today).sort((a,b)=>a.due.localeCompare(b.due))[0]
  if(next)upcoming.append(messageLink(next.due+' · '+next.title,next.m))
  else upcoming.textContent='Sin acontecimientos próximos.'
  el('pendingTitle').textContent='Asuntos pendientes · '+pending.length
  if(!pending.length)box.append('Sin asuntos pendientes.')
  for(const r of rows){
    const p=document.createElement('p')
    function changeEvent(changes){
      if(changes.status==='Silenciado')forgetRelationshipSources([r.m])
      adjustEvent(r,changes)
      if(changes.status==='Silenciado'){
        invalidate(state,[r.m])
        learn(state,true)
        fillProfile()
      }
      if(state.invitations)delete state.invitations.active
      refresh()
      checkInvitation()
      commit()
    }
    function edit(postpone){
      const title=postpone?r.title:prompt('Asunto',r.title)?.trim().slice(0,180)
      if(!title)return
      const due=prompt(postpone?'Volver a preguntar el día AAAA-MM-DD':'Fecha AAAA-MM-DD',r.due)
      if(due===null)return
      if(!/^\d{4}-\d\d-\d\d$/.test(due)||dayKey(due+'T12:00:00')!==due||postpone&&due<=dayKey(Date.now()))return notice('Revisa la fecha. Para posponer elige un día futuro.')
      const importance=postpone?r.importance:prompt('¿Qué importancia tiene para ti?',r.importance)?.trim().slice(0,220)
      if(importance==null)return
      changeEvent({title,due,importance,status:postpone?'Aplazado':null,asked:null})
    }
    p.append(messageLink(r.title,r.m),' · '+r.status+' · '+(r.due||'Sin fecha'),document.createElement('br'),
      'Importancia · '+r.importance,document.createElement('br'),action('Corregir',()=>edit(false)))
    if(pending.includes(r))p.append(action('Posponer',()=>edit(true)),action('Cerrar',()=>changeEvent({status:'Resuelto'})),
      action('Cancelar evento',()=>changeEvent({status:'Cancelado'})))
    p.append(action('No volver a hablar',()=>changeEvent({status:'Silenciado'})))
    relatedPeople(p,r.title,r.m)
    box.append(p)
    hints(box,state,r.title,r.m,experiences)
  }
}

function drawMemory(){
  drawKnowledge(state,updateNote,relatedPeople)
  const box=el('knowledge')
  for(const row of resolutions(state).reverse()){
    if(row.m.open)continue
    const p=document.createElement('p')
    p.append(row.type,' · ',messageLink(corrected(row.m),row.m))
    for(const ref of row.refs)if(ref!==row.m)p.append(' ',messageLink('Fuente · '+ref.text.slice(0,50),ref))
    box.append(p)
  }
}

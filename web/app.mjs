import {learn,profileUI} from './personal.mjs'
import {reportUI} from './report.mjs'
let fillProfile, drawReport, noticeTimer
function notice(text) {
  clearTimeout(noticeTimer)
  el('feedback').textContent=text
  el('feedback').hidden=false
  noticeTimer=setTimeout(()=>{el('feedback').hidden=true},5500)
}
async function commit() {
  dirty=true
  await save()
  if(!dirty) notice('Cambios guardados')
}
async function request(path,body={}) {
  await save()
  if(dirty) return notice('Hay cambios sin guardar. Revisa la conexión.')
  try { return await api(path,{...body,name,version}) }
  catch(e) { notice(e.message) }
}
function refresh() {
  document.querySelectorAll('.username').forEach(node=>node.textContent=state.profile.nick||state.profile.full||name)
  dashboard()
  drawReport?.()
}
import {initial, send, finish, insights, waitTime, restartPrompt, defer} from './chat.mjs'

const el = id => document.getElementById(id)
const input = document.querySelector('textarea')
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
    schedulePrompt(); dashboard()
  } catch { location.reload() }
})
let promptTimer
function schedulePrompt() {
  clearTimeout(promptTimer)
  el('ask').hidden = true
  if (!state || document.hidden || el('chat').hidden) return
  const now=new Date().toTimeString().slice(0,5)
  const {sleep,wake}=state.prefs
  if (sleep && wake && (sleep<wake ? now>=sleep && now<wake : now>=sleep || now<wake)) return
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
    location.hash = 'chat'
    requestAnimationFrame(()=> {
      navigate()
      highlight(index)
    })
  }
  return button
}
function highlight(index) {
  const row = el('history').children[index]
  if (!row) return
  row.scrollIntoView({block:'center'})
  row.querySelector('article').animate([{outline:'3px solid #2196d9'},{outline:'3px solid transparent'}],1600)
}
function dashboard() {
  const {days,traits,important} = insights(state.messages)
  el('date').textContent = new Date().toLocaleDateString('es-CO',{weekday:'long',day:'numeric',month:'long'})
  const today = days.at(-1).mood
  const previous = days.slice(0,-1).findLast(day=>day.mood)
  el('feeling').replaceChildren(today ? source(today.label,today.index) : '¿Cómo estás?')
  el('summary').textContent = today ? 'Lo último que me contaste hoy.' : 'Cuéntame en el chat, por ejemplo, «Hoy me siento bien».'
  if (previous) {
    const when = previous.date.toLocaleDateString('es-CO',{weekday:'long'})
    el('summary').replaceChildren('El '+when+' dijiste que te sentías ',source(previous.mood.label,previous.mood.index),'.')
    if (!today) el('summary').append(' ¿Cómo te sientes hoy?')
  }
  el('talk').textContent = state.pending ? 'Continuar mi turno →' : 'Hablar con AlegrIA →'
  el('traits').replaceChildren(...(traits.length ? traits.map(([label,index])=>source(label,index)) :
    ['Puedes empezar con «Soy una persona creativa».']))
  el('priority').replaceChildren(important ? source(important.label.length>140 ? important.label.slice(0,137)+'…' : important.label,important.index) :
    'Cuéntame algo que quieras recordar con «Mi prioridad es…».')
  const total = days.reduce((sum,d)=>sum+d.count,0)
  el('weekSummary').textContent = total+(total===1?' mensaje':' mensajes')+' en los últimos 7 días'
  el('week').replaceChildren()
  el('daily').replaceChildren()
  const peak = Math.max(1,...days.map(d=>d.count))
  for (const d of days) {
    const label = d.date.toLocaleDateString('es-CO',{weekday:'short',day:'numeric'})
    const col = document.createElement('div')
    const bar = document.createElement('i')
    bar.style.height = (4+48*d.count/peak)+'px'
    col.append(String(d.count),bar,d.date.toLocaleDateString('es-CO',{weekday:'narrow'}))
    col.title = label
    el('week').append(col)
    const row = document.createElement('div')
    row.append(label,d.mood ? source(d.mood.label,d.mood.index) : ' · Sin registro de ánimo')
    el('daily').prepend(row)
  }
}
function update() {
  el('send').disabled = !state.draft.trim()
  el('finish').disabled = !state.pending || !!state.draft.trim()
  el('status').textContent = state.draft.trim() ? 'Mensaje por enviar'
    : state.pending ? state.deferrals===2 ? 'Avísame al terminar' : 'Te leo…' : 'Tu turno'
  input.style.height = 'auto'
  input.style.height = Math.min(120,input.scrollHeight || 42)+'px'
  schedulePrompt()
}
function render() {
  const log = el('history')
  log.replaceChildren()
  state.messages.forEach((message, index) => {
    const bubble = document.createElement('article')
    const row = document.createElement('div')
    row.className = message.mine ? 'message mine' : 'message'
    if (message.quote != null) {
      const link = document.createElement('button')
      link.className = 'reference'
      link.textContent = '↳ ' + state.messages[message.quote].text
      link.onclick = () => highlight(message.quote)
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
    bubble.append(message.text)
    row.append(bubble,cite)
    log.append(row)
  })
  input.value = state.draft
  showQuote()
  const count = state.messages.filter(m => m.mine).length
  el('count').textContent = count
  el('turns').textContent = state.messages.length - count - 1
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
    if (!event.repeat && state.draft.trim()) input.form.requestSubmit()
  }
}
el('later').onclick = () => {
  defer(state)
  update()
  change()
  input.focus()
}
el('yes').onclick = () => el('finish').click()
document.querySelector('#chat form').onsubmit = event => {
  event.preventDefault()
  send(state); learn(state); refresh(); fillProfile(); change()
  render()
  input.focus()
}
el('finish').onclick = () => { finish(state); change(); render() }
el('clear').onclick = () => {
  if (confirm('¿Borrar el historial, el borrador y los datos y recuerdos extraídos del chat? Se conservan los datos manuales.')) {
    Object.assign(state,initial(),{learned:1,deferrals:0,askAt:null})
    state.memory=state.memory.filter(x=>x.source==null)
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
    if (current.id === 'chat') { update(); el('history').scrollTop = el('history').scrollHeight }
    else { schedulePrompt(); dashboard() }
  }
  window.scrollTo(0, 0)
}
window.addEventListener('hashchange', navigate)

try {
  const session = await api('session')
  name = session.name
  version = session.version
  state = session.state ?? initial()
  const learned=learn(state)
  const tools={commit,request,notice,refresh,source}
  fillProfile=profileUI(state,session,tools)
  drawReport=reportUI(state,tools)
  refresh()
  if(learned) change()
  el('access').hidden = true
  el('private').hidden = false
  expireAt(session.expires)
  navigate()
  render()
} catch(e) {
  if (e.message !== 'Inicia sesión de nuevo.') el('notice').textContent = e.message
  el('enter').disabled = false
}

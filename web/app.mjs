import {initial, send, finish} from './chat.mjs'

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
  if (document.hidden) { save(); el('private').hidden = true; return }
  try {
    const current = await api('session')
    if (current.name !== name || (!dirty && !saving && current.version !== version)) return location.reload()
    el('private').hidden = false
  } catch { location.reload() }
})
el('date').textContent = new Date().toLocaleDateString('es-CO', {
  weekday: 'long', day: 'numeric', month: 'long'
})

function update() {
  el('send').disabled = !state.draft.trim()
  el('finish').disabled = !state.pending || !!state.draft.trim()
  el('status').textContent = state.draft.trim() ? 'Mensaje por enviar'
    : state.pending ? 'Sigo respondiendo' : 'Sin turno abierto'
}
function render() {
  const log = el('history')
  log.replaceChildren()
  state.messages.forEach((message, index) => {
    const bubble = document.createElement('article')
    if (message.mine) bubble.className = 'mine'
    if (message.quote != null) {
      const link = document.createElement('button')
      link.className = 'reference'
      link.textContent = '↳ ' + state.messages[message.quote].text
      link.onclick = () => log.children[message.quote].scrollIntoView({block:'center'})
      bubble.append(link)
    }
    const cite = document.createElement('button')
    cite.textContent = 'Citar'
    cite.onclick = () => {
      state.quote = index
      showQuote()
      update(); change()
      input.focus()
    }
    bubble.append(message.text, cite)
    log.append(bubble)
  })
  input.value = state.draft
  showQuote()
  const count = state.messages.filter(m => m.mine).length
  el('count').textContent = count
  el('turns').textContent = state.messages.length - count - 1
  el('summary').textContent = state.pending ? 'Tienes un turno abierto. Puedes agregar más mensajes.'
    : 'Envía uno o varios mensajes y pide una respuesta cuando termines.'
  update()
  log.scrollTop = log.scrollHeight
}

function showQuote() {
  el('quote').hidden = state.quote == null
  el('quote').textContent = state.quote == null ? '' :
    '× Quitar cita · ' + state.messages[state.quote].text.slice(0, 60)
}
el('quote').onclick = () => { state.quote = null; showQuote(); update(); change() }
input.oninput = () => { state.draft = input.value; update(); change(450) }
document.querySelector('#chat form').onsubmit = event => {
  event.preventDefault()
  send(state); change()
  render()
  input.focus()
}
el('finish').onclick = () => { finish(state); change(); render() }
el('clear').onclick = () => {
  if (confirm('¿Borrar el historial y el borrador de tu cuenta?')) {
    state = initial(); change()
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
  if (current.id === 'chat') el('history').scrollTop = el('history').scrollHeight
  window.scrollTo(0, 0)
}
window.addEventListener('hashchange', navigate)

try {
  const session = await api('session')
  name = session.name
  version = session.version
  state = session.state ?? initial()
  document.querySelectorAll('.username').forEach(node=>node.textContent=name)
  el('access').hidden = true
  el('private').hidden = false
  expireAt(session.expires)
  navigate()
  render()
} catch(e) {
  if (e.message !== 'Inicia sesión de nuevo.') el('notice').textContent = e.message
  el('enter').disabled = false
}

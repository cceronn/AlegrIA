import {initial, send, finish} from './chat.mjs'

const el = id => document.getElementById(id)
const input = document.querySelector('textarea')
const key = 'alegria.demo.v1'
let state = initial()
try {
  state = JSON.parse(localStorage.getItem(key)) ?? initial()
} catch {
  alert('No se pudo leer el historial local.')
}
el('date').textContent = new Date().toLocaleDateString('es-CO', {
  weekday: 'long', day: 'numeric', month: 'long'
})

function update() {
  el('send').disabled = !state.draft.trim()
  el('finish').disabled = !state.pending || !!state.draft.trim()
  el('status').textContent = state.draft.trim() ? 'Mensaje por enviar'
    : state.pending ? 'Sigo respondiendo' : 'Sin turno abierto'
  try {
    localStorage.setItem(key, JSON.stringify(state))
  } catch {
    el('status').textContent = 'No se pudo guardar en este navegador'
  }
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
      update()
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
el('quote').onclick = () => { state.quote = null; showQuote(); update() }
input.oninput = () => { state.draft = input.value; update() }
document.querySelector('form').onsubmit = event => {
  event.preventDefault()
  send(state)
  render()
  input.focus()
}
el('finish').onclick = () => { finish(state); render() }
el('clear').onclick = () => {
  if (confirm('¿Borrar el historial y el borrador de este navegador?')) {
    state = initial()
    render()
  }
}
render()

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
navigate()

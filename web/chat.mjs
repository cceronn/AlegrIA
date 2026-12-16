export function initial() {
  return {
    messages: [{text: 'Hola, Carlos. ¿Qué tienes en mente hoy?'}],
    draft: '', quote: null, pending: 0
  }
}

export function send(state) {
  const text = state.draft.trim()
  if (!text) return
  state.messages.push({text, mine: true, quote: state.quote})
  state.pending++
  state.draft = ''
  state.quote = null
}

export function finish(state) {
  if (!state.pending || state.draft.trim()) return
  const turn = state.messages.slice(-state.pending)
  const decision = turn.some(m => /decid|elegir|opci[oó]n|duda/i.test(m.text))
  state.messages.push({text: decision
    ? '¿Qué ganarías y qué tendrías que dejar de lado con cada opción?'
    : '¿Qué parte de lo que me cuentas te gustaría explorar primero?'})
  state.pending = 0
}

export function initial() {
  return {
    messages: [{text: 'Hola. ¿Qué tienes en mente hoy?'}],
    draft: '', quote: null, pending: 0
  }
}

export function send(state) {
  const text = state.draft.trim()
  if (!text) return
  state.messages.push({text, mine: true, quote: state.quote, at: Date.now()})
  state.pending++
  restartPrompt(state)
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
  state.deferrals = 0
  state.askAt = null
}

export function restartPrompt(state, now = Date.now()) {
  state.askAt = state.pending && state.deferrals !== 2
    ? now + (state.deferrals ? 30000 : 5000) : null
}

export function defer(state, now = Date.now()) {
  state.deferrals = Math.min(2, (state.deferrals || 0) + 1)
  restartPrompt(state, now)
}

export function waitTime(state, now = Date.now()) {
  if (!state.pending || state.draft.trim() || state.quote != null || state.deferrals === 2) return null
  return Math.max(0, (state.askAt ?? now + 5000) - now)
}

// Solo declaraciones directas. Cada resultado conserva su mensaje de origen.
const mood = /^(?:hoy )?(?:estoy|me siento|ando) (?:muy |algo |un poco )?(feliz|alegre|content[oa]|motivad[oa]|emocionad[oa]|tranquil[oa]|bien|mal|triste|cansad[oa]|estresad[oa]|preocupad[oa]|ansios[oa]|agotad[oa]|frustrad[oa]|nervios[oa]|en calma|regular)(?=$|[.,!]| (?:por|porque|con) )/iu
const trait = /^(?:(?:yo )?soy|me considero) (?:una persona )?(?:muy )?(creativ[oa]|curios[oa]|responsable|paciente|organizad[oa]|disciplinad[oa]|sociable|reservad[oa]|perseverante|optimista|sensible|empátic[oa]|introvertid[oa]|extrovertid[oa]|analític[oa]|independiente|puntual|perfeccionista|tranquil[oa]|tímid[oa]|amistos[oa]|amable)(?=$|[.,!])/iu
const dayKey = date => new Date(date).toLocaleDateString('sv-SE')

export function insights(messages, now = new Date()) {
  const days = Array.from({length:7},(_,i)=>{
    const date = new Date(now)
    date.setDate(date.getDate()-6+i)
    return {date,key:dayKey(date),count:0}
  })
  const traits = new Map()
  let important
  messages.forEach((m,index)=>{
    if (!m.mine) return
    const day = m.at && days.find(d=>d.key === dayKey(m.at))
    if (day) day.count++
    for (const line of m.text.split(/(?<=[.!?])\s+|\n/u)) {
      const text = line.trim()
      const feeling = text.match(mood)
      if (day && feeling) day.mood = {label:feeling[1],index}
      const quality = text.match(trait)
      if (quality) traits.set(quality[1].toLowerCase(),index)
      const denial = text.match(/^(?:ya )?no (?:soy|me considero) (?:una persona )?([\p{L}]+)/iu)
      if (denial) traits.delete(denial[1].toLowerCase())
      if (/^(?:mi prioridad es|mi meta es|es importante para mí|quiero lograr|tengo que|necesito|debo|me importa|decidí) .+/iu.test(text))
        important = {label:text,index}
    }
  })
  return {days,traits:[...traits].reverse().slice(0,5),important}
}

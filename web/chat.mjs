export function initial() {
  return {
    messages: [{text: 'Hola. ¿Qué tienes en mente hoy?'}],
    draft: '', quote: null, pending: 0
  }
}

export function send(state) {
  const text = state.draft.trim()
  if (!text) return
  state.messages.push({text, mine: true, quote: state.quote, at: Date.now(),day:dayKey(Date.now()),thread:state.thread||'original'})
  state.pending++
  restartPrompt(state)
  state.draft = ''
  state.quote = null
}

export function finish(state,answer='¿Cómo te sientes con esto?') {
  if (!state.pending || state.draft.trim()) return
  state.messages.push({text:answer,at:Date.now(),day:dayKey(Date.now()),thread:state.thread||'original'})
  state.pending = 0
  state.deferrals = 0
  state.askAt = null
}

export function restartPrompt(state, now = Date.now()) {
  state.askAt = state.pending && state.deferrals !== 2
    ? now + (state.deferrals ? 30000 : (Number(state.prefs?.delay)||5)*1000) : null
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
export const mood = /^(?:hoy )?(?:estoy|me siento|ando) (?:muy |algo |un poco )?(feliz|alegre|content[oa]|motivad[oa]|emocionad[oa]|tranquil[oa]|bien|mal|triste|cansad[oa]|estresad[oa]|preocupad[oa]|ansios[oa]|agotad[oa]|frustrad[oa]|nervios[oa]|en calma|regular)(?=$|[.,!]| (?:por|porque|con) )/iu
const trait = /^(?:(?:yo )?soy|me considero) (?:una persona )?(?:muy )?(creativ[oa]|curios[oa]|responsable|paciente|organizad[oa]|disciplinad[oa]|sociable|reservad[oa]|perseverante|optimista|sensible|empátic[oa]|introvertid[oa]|extrovertid[oa]|analític[oa]|independiente|puntual|perfeccionista|tranquil[oa]|tímid[oa]|amistos[oa]|amable)(?=$|[.,!])/iu
export const dayKey = date => new Date(date).toLocaleDateString('sv-SE')

export function insights(messages, now = new Date()) {
  const days = Array.from({length:7},(_,i)=>{
    const date = new Date(now)
    date.setDate(date.getDate()-6+i)
    return {date,key:dayKey(date),count:0}
  })
  const traits = new Map()
  let important
  messages.forEach((m,index)=>{
    if (!m.mine || m.excluded) return
    const day = m.at && days.find(d=>d.key === dayKey(m.at))
    if (day) day.count++
    for (const line of m.text.split(/(?<=[.!?])\s+|\n/u)) {
      const text = line.trim()
      const feeling = text.match(mood)
      if (day && feeling) day.mood = {label:feeling[1],index}
      if(day && m.feeling) day.mood={label:m.feeling.label,index}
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

export function prepareDays(state,today=dayKey(Date.now())) {
  let prior='legacy'
  for (const [i,m] of state.messages.entries()){
    if(!m.day) {
      if(m.at) m.day=dayKey(m.at)
      else if(!i && !m.mine) {
        const next=state.messages[1]
        m.day=next?(next.at?dayKey(next.at):'legacy'):today
      } else m.day=prior
    }
    m.thread??='original'
    prior=m.day
  }
  const previous=state.messages.at(-1)
  state.thread??=previous?.thread||'original'
  if(state.activeDay===today)return
  state.activeDay=today
  state.chooseThread=!!(previous && previous.day!==today && state.messages.some(m=>m.mine)
    && !state.pending && !state.draft?.trim() && state.quote==null)
}
export function chooseThread(state,index) {
  state.thread=index==null?state.activeDay:state.messages[index].thread
  state.chooseThread=false
}
export function dailyChats(state) {
  const days=new Map([[state.activeDay,[]]])
  state.messages.forEach((m,i)=>{
    if(!days.has(m.day)) days.set(m.day,[])
    days.get(m.day).push(i)
  })
  return [...days].sort(([a],[b])=>a==='legacy'?1:b==='legacy'?-1:b.localeCompare(a))
}

export function initial() {
  return {
    messages: [{text: 'Hola. ¿Qué tienes en mente hoy?',at:Date.now(),greeting:true}],
    draft: '', quote: null, pending: 0
  }
}

export function send(state,file) {
  const text = state.draft.trim() || (file?'📎 '+file.name:'')
  if (!text) return
  state.messages.push({text, ...(file?{file}:{}), mine: true, quote: state.quote, at: Date.now(),day:dayKey(Date.now()),thread:state.thread||'original'})
  state.pending++
  restartPrompt(state)
  state.draft = ''
  state.quote = null
}

export function finish(state,answer='¿Cómo te sientes con esto?') {
  if (!state.pending || state.draft.trim()) return
  const at=Date.now()
  const parts=answer.trim().split(/\n+|(?<=[.!?])\s+(?=[¿¡A-ZÁÉÍÓÚÑ])/u).map(t=>t.trim()).filter(Boolean)
  if(parts.length>3) parts.push(parts.splice(2).join(' '))
  for(const [i,text] of parts.entries())
    state.messages.push({text,at,day:dayKey(at),thread:state.thread||'original',continuation:i>0})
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

export const fold=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()

export function chatSummary(messages,indexes,search=''){
  const query=fold(search.trim())
  let title='',score=-1,match
  for(const i of indexes){
    const m=messages[i]
    if(query && fold(m.text+' '+(m.file?.name||'')).includes(query))match=i
    if(!m.mine || m.excluded)continue
    const phrase=m.text.replace(/^(?:hola[,! ]*|buenos días[,! ]*|quiero hablar (?:de|sobre) )+/iu,'')
      .split(/[.!?\n]/u)[0].trim().replace(/\s+/g,' ')
    const weight=Math.min(6,new Set(fold(phrase).match(/[a-z]{4,}/g)).size)
    if(phrase && weight>score){
      score=weight
      title=phrase.length>44?phrase.slice(0,43).replace(/\s+\S*$/,'')+'…':phrase
    }
  }
  if(query && match==null && !fold(title).includes(query))return null
  return {title,match}
}

export function revise(s,index,text){
  const m=s.messages[index]
  if(!m)return
  if(text==null){
    if(index>=s.messages.length-s.pending)s.pending--
    s.messages.splice(index,1)
    const adjust=i=>i===index?null:i>index?i-1:i
    s.quote=adjust(s.quote)
    for(const item of s.messages){
      if(item.quote!=null)item.quote=adjust(item.quote)
      if(item.feeling)item.feeling.index=adjust(item.feeling.index)
    }
    if(!m.mine && !m.continuation && s.messages[index]?.continuation)
      s.messages[index].continuation=false
  }else{
    if(!m.mine || !text.trim())return
    s.messages[index]={...m,text:text.trim(),edited:true}
    delete s.messages[index].feeling
  }
  if(s.mirror){
    let affected=false
    s.mirror=s.mirror.filter(turn=>{
      if(turn.ids){
        affected=turn.ids.includes(index)
        if(text==null)turn.ids=turn.ids.map(i=>i>index?i-1:i)
      }
      return !affected||turn.mine
    })
  }
  delete s.reflection
  s.revision=(s.revision||0)+1
  delete s.memory
  s.learned=0
  for(const key of Object.keys(s.origins||{}))if(s.origins[key]>=0){
    delete s.origins[key]
    delete s.profile[key]
  }
  if(!s.messages.some(item=>item.mine))s.chooseThread=false
  restartPrompt(s)
}

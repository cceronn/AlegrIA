export function initial() {
  return {
    messages: [{text: 'Hola. ¿Qué tienes en mente hoy?',at:Date.now(),greeting:true}],
    draft: '', quote: null, pending: 0
  }
}

export function send(state,file) {
  const text = state.draft.trim() || (file?'📎 '+file.name:'')
  if (!text) return
  state.deferrals=0
  state.messages.push({...flags(state),open:true,text, ...(file?{file}:{}), mine: true, quote: state.quote, at: Date.now(),day:dayKey(Date.now()),thread:state.thread||'original'})
  state.pending++
  restartPrompt(state)
  state.draft = ''
  state.quote = null
}

export const dialogueParts=text=>text.split(/\n+|(?<=[.!?])\s+(?=¿)/).map(t=>t.trim()).filter(Boolean)

export function finish(state,answer='¿Cómo te sientes con esto?',{replies=[],analysis=false}={}) {
  if ((!state.pending&&!analysis) || state.draft.trim()) return
  const at=Date.now()
  const messages=(replies.length?replies:[{text:answer}]).flatMap(({text,quote})=>
    dialogueParts(text).map((text,i)=>({text,quote:i?undefined:quote})))
  for(const [i,{text,quote}] of messages.entries())
    state.messages.push({...flags(state),text,quote,at,day:dayKey(at),thread:state.thread||'original',continuation:i>0})
  for(const m of state.messages)if(m.open&&m.thread===(state.thread||"original"))delete m.open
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
export const mood = /^(?:hoy )?(?:estoy|me siento|ando) (?:muy |algo |un poco )?(feliz|alegre|content[oa]|motivad[oa]|emocionad[oa]|tranquil[oa]|bien|mal|triste|cansad[oa]|estresad[oa]|preocupad[oa]|ansios[oa]|agotad[oa]|frustrad[oa]|nervios[oa]|desanimad[oa]|en calma|regular)(?=$|[.,!]| (?:por|porque|con) | hoy\b)/iu
export const trait = /^(?:(?:yo )?soy|me considero) (?:una persona )?(?:muy )?(creativ[oa]|curios[oa]|responsable|paciente|organizad[oa]|disciplinad[oa]|sociable|reservad[oa]|perseverante|optimista|sensible|empátic[oa]|introvertid[oa]|extrovertid[oa]|analític[oa]|independiente|puntual|perfeccionista|tranquil[oa]|tímid[oa]|amistos[oa]|amable)(?=$|[.,!])/iu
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
    if (!m.mine || m.private || m.excluded) return
    const day = m.at && days.find(d=>d.key === dayKey(m.at))
    if (day) day.count++
    if(m.relForgotten)return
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
  const previous=state.chats?state.messages.findLast(m=>m.thread===state.thread):state.messages.at(-1)
  if(!state.chats||previous)state.thread??=previous?.thread||'original'
  if(state.activeDay===today)return
  state.activeDay=today
  state.chooseThread=!!(previous && previous.day!==today && state.messages.some(m=>m.mine&&(!state.chats||m.thread===state.thread))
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

export function resetLearning(list,index){
  const source=list[index],next=list[index+1]
  if(!source)return
  delete source.learning
  if(source.at&&next?.learning?.prior===source.at)delete next.learning
}

export function revise(s,index,text){
  const m=s.messages[index]
  if(!m)return
  if(text==null||m.mine&&text.trim())resetLearning(s.messages,index)
  if(text==null){
    if(s.chats){
      if(m.open){
        const slot=m.thread===s.thread?s:s.chats.find(c=>c.id===m.thread)
        if(slot?.pending)slot.pending--
      }
    }else if(index>=s.messages.length-s.pending)s.pending--
    s.messages.splice(index,1)
    const adjust=i=>i===index?null:i>index?i-1:i
    s.quote=adjust(s.quote)
    for(const c of s.chats||[])if(c.quote!=null)c.quote=adjust(c.quote)
    for(const item of s.messages){
      if(item.ids)item.ids=item.ids.map(adjust).filter(i=>i!=null)
      if(item.quote!=null)item.quote=adjust(item.quote)
      if(item.feeling)item.feeling.index=adjust(item.feeling.index)
    }
    if(!m.mine && !m.continuation && s.messages[index]?.continuation)
      s.messages[index].continuation=false
  }else{
    if(!m.mine || !text.trim())return
    s.messages[index]={...m,text:text.trim(),edited:true}
    delete s.messages[index].feeling
    delete s.messages[index].notes
    delete s.messages[index].resolution
    delete s.messages[index].follow
    delete s.messages[index].moodOverride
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
  if(!m.private)delete s.reflection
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
export const active=s=>s.chats?.find(c=>c.id===s.thread)
const flags=s=>active(s)?.private?{private:true,excluded:true}:{}
export function prepareChats(s){
  prepareDays(s)
  if(!s.chats){
    const groups=new Map()
    for(const m of s.messages)if(!groups.has(m.thread))groups.set(m.thread,{id:m.thread,day:m.day})
    if(!groups.has(s.thread))groups.set(s.thread,{id:s.thread,day:s.activeDay})
    s.chats=[...groups.values()].reverse()
    if(s.pending)for(const m of s.messages.slice(-s.pending))if(m.mine)m.open=true
  }
  numberChats(s)
  if(s.pending&&(!s.askAt||s.deferrals)){s.deferrals=0;restartPrompt(s)}
}
const turnKeys=['draft','pending','quote','askAt','deferrals']
export function switchChat(s,id){
  if(s.thread===id)return
  const old=active(s)
  if(old)for(const key of turnKeys)old[key]=s[key]
  s.thread=id
  const next=active(s)
  Object.assign(s,{draft:'',pending:0,quote:null,askAt:null,deferrals:0})
  for(const key of turnKeys){
    if(next?.[key]!=null)s[key]=next[key]
    if(next)delete next[key]
  }
  s.chooseThread=false
}
export function numberChats(s){
  const counters=s.chatNumbers??={}
  for(const c of s.chats){
    if(c.number>0)counters[c.day]=Math.max(counters[c.day]||0,c.number)
  }
  for(const c of [...s.chats].reverse()){
    if(!(c.number>0))c.number=counters[c.day]=(counters[c.day]||0)+1
  }
}
export function newChat(s,privateChat=false,decisionMode=false){
  const id=crypto.randomUUID()
  s.chats.unshift({id,day:dayKey(Date.now()),private:privateChat,decisionMode})
  numberChats(s)
  switchChat(s,id)
}
export function threadTitle(messages,indexes,day){
  const first=indexes.filter(i=>!messages[i].greeting).slice(0,10)
  if(first.length<10)return day
  const useful=first.filter(i=>messages[i].mine&&(!messages[i].excluded||messages[i].private)&&
    !/^(hola|gracias|ok|si|no|bien|buenos dias|como estas|que tal)[ !?.¿]*$/.test(fold(messages[i].text)))
  const candidates=useful.map(i=>({...messages[i],excluded:false}))
  const title=chatSummary(candidates,candidates.map((_,i)=>i)).title
  if(title)return title
  const words=first.flatMap(i=>messages[i].excluded&&!messages[i].private?[]:
    messages[i].text.match(/[\p{L}]{5,}/gu)||[])
  return [...new Set(words)].slice(0,4).join(' · ').slice(0,44)||day
}

// El historial de la cuenta es la única copia persistente de los recuerdos.
const topics = {
  personas: /\b(mama|papa|madre|padre|herman[oa]|hij[oa]|abuel[oa]|pareja|novi[oa]|espos[oa]|amig[oa]|familia|importante para mi|se llama|mi ex)\b/,
  alegrias: /\b(feliz|alegria|me alegro|logre|celebre|gane|disfrute|me fue bien|me hizo feliz)\b/,
  dificultades: /\b(triste|dolor|me dolio|perdi|fracase|me fue mal|sufri|falle|murio|me despidieron)\b/,
  gustos: /\b(gustan?|gusto|encantan?|prefiero|favorit[oa]|odio|disfruto|adoro|detesto)\b/,
  temores: /\b(miedo|temo|asusta|terror|insegur[oa]|inseguridades?|verguenza|me preocupa|me cuesta)\b/,
  decisiones: /\b(decidi|decision|elegi|opte|renuncie|consecuencia|resultado|por eso|desde entonces|gracias a eso|me arrepiento)\b/,
  compromisos: /\b(prometi|promesa|quede en|pendientes?|tengo que|me falta|debo|cumpli|ya hice|resolvi|termine|cancele)\b/,
  cambios: /\b(antes|ahora soy|soy mas|soy menos|ya no|deje de|solia|cambie|he cambiado|aprendi|me volvi|suelo|soy)\b/
}
const normalize = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
const ignored = new Set('que como para con por del las los una unos unas hoy ayer eso esta esto estoy tengo sobre sabes recuerdas contar quiero hablar pero mas muy cuando fue'.split(' '))
const words = text => new Set((text.match(/[a-z]{3,}/g)||[]).filter(w=>!ignored.has(w)))

export function recall(messages, lines, relevantOnly=false) {
  const visible = new Set(lines.map(line=>line.i))
  const query = normalize(lines.filter(l=>l.role==='persona').slice(-3)
    .map(l=>l.text+' '+(l.replyTo||'')).join(' '))
  const terms = words(query)
  const rules = Object.entries(topics)
  const relevant = new Set(rules.filter(([,re])=>re.test(query)).map(([name])=>name))
  const candidates = []
  const seen = new Set()
  for(let i=messages.length-1;i>=0;i--){
    const m=messages[i]
    if(!m.mine || m.excluded || m.relForgotten || typeof m.text!=='string') continue
    const key=normalize(m.text.trim())
    if(!key || seen.has(key)) continue
    seen.add(key)
    if(visible.has(i)) continue
    const tags=rules.filter(([,re])=>re.test(key)).map(([name])=>name)
    const matches=[...words(key)].filter(w=>terms.has(w))
    if(!tags.length && !matches.length) continue
    const score=matches.length*3 + Number(tags.some(t=>relevant.has(t)))
    if(relevantOnly&&!score)continue
    const anchor=matches.length?key.indexOf(matches[0]):key.search(topics[tags[0]])
    const start=Math.max(0,anchor-90)
    const text=(start?'…':'')+m.text.trim().slice(start,start+240)+(key.length>start+240?'…':'')
    candidates.push({score,tags,source:{i,date:m.day||null,text}})
  }
  // A igual relevancia gana el mensaje más reciente. Reserva variedad temática.
  candidates.sort((a,b)=>b.score-a.score)
  const selected=new Set(candidates.filter(c=>c.score>0).slice(0,4))
  for(const [name] of rules){
    const best=candidates.find(c=>c.tags.includes(name))
    if(best) selected.add(best)
  }
  for(const c of candidates){
    if(selected.size>=12) break
    selected.add(c)
  }
  return [...selected].map(c=>c.source).sort((a,b)=>a.i-b.i)
}

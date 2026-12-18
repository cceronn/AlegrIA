import {fold} from './chat.mjs'
import {action} from './personal.mjs'

const categories=[
  ['Personas y relaciones','Hecho relatado',/\b(?:mis (?:papas|padres)|mi (?:mama|papa|madre|padre|roomie|companer[oa]|pareja|herman[oa]|amig[oa]))\b/],
  ['Valores y principios','Opinión',/^(valoro|me importa|mis valores|para mi es (fundamental|importante)|creo en|mi prioridad)/],
  ['Gustos y preferencias','Opinión',/^(me gusta|me encanta|prefiero|disfruto|odio|no me gusta|mi favorit)/],
  ['Fortalezas y dificultades','Percepción',/^(mi fortaleza|mi debilidad|se me da|soy buen|me cuesta|tengo facilidad)/],
  ['Inseguridades y miedos','Percepción',/^(tengo miedo|me da miedo|me asusta|temo|me preocupa|me siento insegur)/],
  ['Sueños y aspiraciones','Opinión',/^(sueno con|mi sueno|aspiro|quiero lograr|mi meta|me gustaria|quiero ser)/],
  ['Experiencias significativas','Hecho relatado',/^(me marco|cuando tenia|perdi|logre|me gradue|vivi|decidi|aprendi|me despidieron)/],
  ['Límites personales','Opinión',/^(no tolero|no acepto|mi limite|no permito|no estoy dispuest)/],
  ['Felicidad y malestar','Percepción',/^(me hace feliz|me alegra|me molesta|me incomoda|me duele|me frustra|me estresa)/],
  ['Estrategias útiles','Hecho relatado',/^(me (ha )?(ayud|funcion|sirv)|me va bien cuando|lo que me ayud)/],
  ['Personalidad e hipótesis','Interpretación',/^(soy |suelo |tiendo a |creo que soy|me considero|a veces soy)/]
]
export const sentences=m=>m.text.split(/(?<=[.!?])\s+|\n+/u)
export function knowledge(s){
  const entries=[]
  for(const [origin,list] of [['Chat',s.messages],['El Espejo',s.mirror||[]]]){
    list.forEach((m,index)=>{
      if(!m.mine||m.private||m.excluded||m.relForgotten)return
      sentences(m).forEach((line,pos)=>{
        if(!line.trim()||line.includes('?'))return
        const group=categories.find(([, ,rx])=>rx.test(fold(line.trim())))
        const note=m.notes?.[pos]
        if(!group&&!note?.category)return
        const [category,type]=note?.category?[note.category,note.type]:group
        const certainty=note?.confirmed?'Confirmado':type==='Interpretación'?'Baja · hipótesis':'Media · sin confirmar'
        entries.push({category,type,certainty,text:note?.text||line.trim(),origin,index,pos,at:m.at})
      })
    })
  }
  return entries
}
export function corrected(m){
  return m.notes?sentences(m).map((line,i)=>m.notes[i]?.text||line).join('\n'):m.text
}
export function drawKnowledge(s,update,relatedPeople){
  const box=document.getElementById('knowledge')
  const entries=knowledge(s)
  box.replaceChildren()
  if(!entries.length)box.textContent='Aquí aparecen frases tuyas como «Valoro la honestidad» o «Me ayuda caminar».'
  for(const [category] of categories){
    const items=entries.filter(e=>e.category===category)
    if(!items.length)continue
    const title=document.createElement('h3')
    title.textContent=category
    box.append(title)
    for(const item of items.reverse()){
      const {origin,index,pos,type,certainty,text,at}=item
      const m=(origin==='Chat'?s.messages:s.mirror)[index]
      const row=document.createElement('p'),meta=document.createElement('small')
      meta.textContent=[origin+' #'+(index+1),at?new Date(at).toLocaleDateString('es-CO'):'Sin fecha',type,certainty].join(' · ')
      row.append(meta,document.createElement('br'),text,document.createElement('br'),
        action('Editar',()=>{
          const value=prompt('Corregir recuerdo para futuras consultas',text)?.trim()
          if(value)update(item,m,{text:value.slice(0,1000),category,type})
        }),action('Confirmar',()=>update(item,m,{...m.notes?.[pos],confirmed:true})),
        action('Olvidar',()=>{
          if(confirm('¿Eliminar esta frase del mensaje original y descartar las conclusiones derivadas?'))update(item,m,null)
        }))
      relatedPeople?.(row,text,m)
      box.append(row)
    }
  }
}
export function trace(bubble,m){
  if(!m.used?.length)return
  const details=document.createElement('details'),title=document.createElement('summary')
  title.textContent='Contexto enviado a AlegrIA'
  details.append(title)
  for(const label of m.used){
    const row=document.createElement('p')
    row.textContent=label
    details.append(row)
  }
  bubble.append(details)
}

export function invalidate(state,sources){
  delete state.insights
  const dates=new Set(sources.map(m=>m.at||0))
  const affected=m=>!m.dependencies||m.dependencies.some(at=>!at||dates.has(at))
  if(state.reflection&&affected(state.reflection))delete state.reflection
  if(state.invitations)delete state.invitations.active
  state.revision=(state.revision||0)+1
  state.decisionRevision=(state.decisionRevision||0)+1
  for(const d of state.decisions||[])if(d.analysis&&affected(d.analysis))delete d.analysis
  for(const m of state.messages){
    if(m.private||!affected(m)||!m.dependencies&&!m.mine&&sources.every(source=>source.at>m.at))continue
    delete m.used
    if(!m.mine&&!m.greeting)m.excluded=true
    if(m.feeling&&(dates.has(m.at||0)||m.feeling.dependencies?.some(at=>!at||dates.has(at))))delete m.feeling
  }
  if(state.mirror)state.mirror=state.mirror.filter(m=>m.mine||
    (m.dependencies?!affected(m):!sources.some(source=>source.at<=m.at)))
}

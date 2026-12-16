import {mirrorLines} from './mirror.mjs'
import {action} from './personal.mjs'
import {mood} from './chat.mjs'
const el=id=>document.getElementById(id)
const dateKey=t=>new Date(t).toLocaleDateString('sv-SE')
const localDate=t=>new Date(t).toLocaleDateString('es-CO',{day:'numeric',month:'short'})
const rules=[
 ['Avances',/\b(logré|conseguí|mejoré|avancé|terminé|aprendí|pude|cumplí)\s/iu],
 ['Retrocesos',/\b(empeoré|volví a|no pude|dejé de|fallé|no cumplí|retrocedí)\s/iu],
 ['Pendientes',/^(?:tengo que|debo|me falta|mi meta es|quiero) /iu],
 ['Bienestar',/me (?:hace bien|relaja|alegra|da paz)|me siento (?:bien|feliz) (?:por|con)|disfruto /iu],
 ['Estrés',/me (?:estresa|agobia|preocupa)|estresad[oa] por|me da estrés/iu],
 ['Fortalezas',/^(?:se me da bien|soy buen[oa] en|mi fortaleza|me destaco|soy capaz)/iu],
 ['Dificultades',/^(?:me cuesta|mi debilidad|me resulta difícil|soy mal[oa] en)/iu],
 ['Hábitos que ayudan',/^(?:mi buen hábito|me ayuda|tengo el buen hábito|me sirve)/iu],
 ['Hábitos que perjudican',/^(?:mi mal hábito|tengo el mal hábito|me perjudica|suelo posponer)/iu],
 ['Patrones que mencionas',/^(?:siempre |suelo |cada vez que|a menudo|normalmente|todos los días)/iu],
 ['Posibles contradicciones',/\b(?:quiero|decidí|dije|prometí|debería) .+(?:pero|sin embargo|aunque) /iu],
 ['Cambios de perspectiva',/^(?:antes (?:creía|pensaba)|ahora (?:creo|pienso|entiendo)|cambié de opinión|me di cuenta)/iu]
]
export function evolutionData(s,from,to) {
  const days=new Map(), groups=rules.map(()=>[]), lines=[]
  s.messages.forEach((m,index)=>{
    if(!m.mine||m.excluded||!(m.at>=from && m.at<to)) return
    lines.push({index,text:m.text,at:m.at})
    for(const phrase of m.text.split(/(?<=[.!?])\s+|\n/u)){
      const text=phrase.trim()
      const match=text.match(mood)
      if(match){
        const label=match[1].toLowerCase()
        const level=/^(feliz|alegre|emocion|motivad|content)/.test(label)?5:
          /^(bien|tranquil|en calma)/.test(label)?4:label==='regular'?3:/^(mal|triste|agotad)/.test(label)?1:2
        days.set(dateKey(m.at),{label,level,index,at:m.at})
      }
      if(m.feeling) days.set(dateKey(m.at),{...m.feeling,index,at:m.at})
      rules.forEach(([,rule],i)=>{
        if (rule.test(text) && !(i===0 && /\bno (?:pude|logré|cumplí|conseguí|mejoré|terminé|avancé)/iu.test(text)))
          groups[i].push({text,index,at:m.at})
      })
    }
  })
  return {days,groups,lines}
}
function svg(tag,attrs) {
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const [key,value] of Object.entries(attrs)) node.setAttribute(key,value)
  return node
}
function graph(id,width,height,title) {
  const node=svg('svg',{viewBox:'0 0 '+width+' '+height,role:'img','aria-label':title})
  el(id).replaceChildren(node)
  return node
}
function curve(data,from,to) {
  if(!data.length){el('curve').textContent='Aún no hay registros de ánimo en este período.';return}
  const chart=graph('curve',500,140,'Ánimo de 1 a 5. Consulta cada día en el calendario.')
  for(let i=1;i<=5;i++){
    const y=140-i*25
    chart.append(svg('line',{x1:24,x2:488,y1:y,y2:y,stroke:'#dce8f2'}))
    const label=svg('text',{x:4,y:y+4,fill:'#496580','font-size':12})
    label.textContent=i
    chart.append(label)
  }
  let last
  for(const d of data){
    const x=24+460*(d.at-from)/(to-from), y=140-d.level*25
    if(last && d.at-last.at<172800000) chart.append(svg('line',{x1:last.x,y1:last.y,x2:x,y2:y,stroke:'#1879ba','stroke-width':3}))
    const circle=svg('circle',{cx:x,cy:y,r:5,fill:'#126fb3'})
    const t=svg('title',{});t.textContent=localDate(d.at)+' · '+d.label
    circle.append(t);chart.append(circle);last={x,y,at:d.at}
  }
}
export function evolutionUI(s,{commit,request,source,notice}) {
  let month=new Date(), data, start, end, loading=false
  month.setDate(1);month.setHours(0,0,0,0)
  function calendar() {
    const grid=el('calendar')
    grid.replaceChildren()
    el('dayInfo').replaceChildren()
    el('month').textContent=month.toLocaleDateString('es-CO',{month:'long',year:'numeric'})
    for(const name of 'LMXJVSD') {
      const day=document.createElement('small');day.textContent=name;grid.append(day)
    }
    const year=month.getFullYear(), n=month.getMonth()
    const next=+new Date(year,n+1,1)
    curve([...data.days.values()].filter(d=>d.at>=+month&&d.at<next),+month,next)
    el('prevMonth').disabled=+month<=start
    el('nextMonth').disabled=+new Date(year,n+1,1)>=end
    for(let i=0;i<(month.getDay()+6)%7;i++) grid.append(document.createElement('span'))
    for(let i=1;i<=new Date(year,n+1,0).getDate();i++){
      const date=new Date(year,n,i)
      const record=data.days.get(dateKey(date))
      const b=action(i,()=>el('dayInfo').replaceChildren(source(localDate(date)+' · '+record.label,record.index)))
      b.disabled=!record
      if(record) { b.className='tone'+record.level; b.title=record.label; b.setAttribute('aria-label',i+' '+record.label) }
      grid.append(b)
    }
  }
  el('prevMonth').onclick=()=>{month.setMonth(month.getMonth()-1);calendar()}
  el('nextMonth').onclick=()=>{month.setMonth(month.getMonth()+1);calendar()}
  const run=el('mirrorRun'), results=el('mirrorResults'), info=el('mirrorInfo')
  let reviewing=false, snapshot, findings
  function drawMirror(){
    const lines=mirrorLines(s.messages)
    if(snapshot!==JSON.stringify(lines))findings=undefined
    run.disabled=reviewing||lines.length<2
    run.textContent=reviewing?'Comparando…':findings?'Volver a revisar':'Mirarme en el espejo'
    results.replaceChildren()
    info.textContent=lines.length<2?'Necesito al menos dos mensajes tuyos con fecha.':
      'Cada revisión envía a Workers AI hasta 400 caracteres de cada uno de tus últimos '+lines.length+' mensajes incluidos y usa una consulta.'
    if(!findings)return
    if(!findings.length)info.textContent+=' No encontré suficiente evidencia para una conclusión.'
    for(const item of findings){
      const card=document.createElement('article')
      const heading=document.createElement('h3'), reading=document.createElement('p'), question=document.createElement('b')
      heading.textContent=item.tipo
      reading.textContent=item.lectura
      question.textContent=item.pregunta
      card.append(heading,reading)
      for(const id of item.ids){
        const m=s.messages[id]
        const date=new Date(m.at).toLocaleDateString('es-CO',{dateStyle:'medium'})
        card.append(source(date+' · «'+m.text.slice(0,400)+(m.text.length>400?'…':'')+'» ↗',id))
      }
      card.append(question)
      results.append(card)
    }
  }
  run.onclick=async()=>{
    if(reviewing)return
    reviewing=true
    snapshot=JSON.stringify(mirrorLines(s.messages))
    drawMirror()
    try{
      const result=await request('mirror')
      if(snapshot!==JSON.stringify(mirrorLines(s.messages)))notice('Cambió tu historial. Vuelve a revisar El espejo.')
      else if(result)findings=result.items
    }finally{reviewing=false;drawMirror()}
  }
  function draw(){
    drawMirror()
    const now=new Date()
    end=+new Date(now.getFullYear(),now.getMonth(),now.getDate()+1)
    start=+new Date(now.getFullYear(),now.getMonth()-11,1)
    data=evolutionData(s,start,end)
    const {groups,days}=data
    const moods=[...days.values()]
    el('analyze').disabled=loading||!s.messages.some(m=>m.mine&&!m.excluded)
    el('recent').textContent=loading?'Pensando…':s.reflection?.at?'Último cambio · '+localDate(s.reflection.at):'A partir de nuestras conversaciones'
    el('analysis').textContent=s.reflection?.text||'Todavía no tengo una reflexión para mostrarte.'
    for(const id of ['progress','changes','personality']) el(id).replaceChildren()
    rules.forEach(([label],i)=>{
      const entries=groups[i].slice(-3)
      const row=document.createElement('div')
      const heading=document.createElement('b');heading.textContent=label
      row.append(heading)
      if(!entries.length) row.append('Sin evidencia suficiente')
      for(const item of entries) row.append(source(localDate(item.at)+' · '+item.text.slice(0,180),item.index))
      el(i<3?'progress':i<5?'changes':'personality').append(row)
    })
    const first=moods[0],last=moods.at(-1)
    const comparison=moods.length<2?'Se necesitan dos días para comparar.':
      'Del '+localDate(first.at)+' al '+localDate(last.at)+' pasaste de «'+first.label+'» a «'+last.label+'».'
    el('moodInfo').textContent=comparison+' '+moods.length+(moods.length===1?' día registrado.':' días registrados.')+' Última emoción expresada por día, en escala orientativa de 1 (difícil) a 5 (positivo).'
    calendar()
  }
  async function rethink(force=false) {
    const last=s.messages.findLastIndex(m=>m.mine&&!m.excluded)
    const today=dateKey(Date.now())
    if(loading || last<0 || (!force && (s.reflection?.checked===today || s.reflection?.last===last))) return
    const original=s.messages[last], revision=s.revision
    loading=true;draw()
    const result=await request('reflection',{force})
    loading=false
    if(result && s.messages[last]===original && s.revision===revision){
      const old=s.reflection||{}
      const changed=result.text && result.text!==old.text
      s.reflection={last,checked:today,text:changed?result.text:old.text,at:changed?Date.now():old.at}
      await commit(true)
      if(force)notice(changed?'Reflexión actualizada':'Mi opinión sigue siendo la misma.')
    }
    draw()
  }
  el('analyze').onclick=()=>rethink(true)
  draw()
  return {draw,rethink}
}

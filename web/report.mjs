import {action,download} from './personal.mjs'
import {mood} from './chat.mjs'
const el=id=>document.getElementById(id)
const dateKey=t=>new Date(t).toLocaleDateString('sv-SE')
const localDate=t=>new Date(t).toLocaleDateString('es-CO',{day:'numeric',month:'short'})
export const areas=['Bienestar emocional','Estudios','Trabajo','Finanzas','Familia','Relaciones sentimentales','Amistades','Disciplina']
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
export function summarize(s,from,to) {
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
      rules.forEach(([,rule],i)=>{
        if (rule.test(text) && !(i===0 && /\bno (?:pude|logré|cumplí|conseguí|mejoré|terminé|avancé)/iu.test(text)))
          groups[i].push({text,index,at:m.at})
      })
    }
  })
  const ratings=s.ratings.filter(r=>r.at>=from&&r.at<to)
  return {lines,days,groups,ratings}
}
// La estimación resume únicamente el balance de avances y retrocesos declarados.
const topics=[/ánimo|emocion|bienestar|ansiedad/iu,/estudi|universidad|clase|examen|materia/iu,/trabajo|laboral|empleo|oficina/iu,/finanza|dinero|ahorr|deuda|presupuesto/iu,/familia|mi madre|mi padre|mi herman/iu,/mi pareja|mi novi|mi espos|relación sentimental/iu,/amistad|amig[ao]/iu,/disciplina|rutina|constancia|hábito/iu]
export function estimate(groups,i) {
  const evidence=groups.slice(0,2).map(list=>list.filter(x=>topics[i].test(x.text)))
  const [up,down]=evidence.map(list=>list.length)
  if(!up&&!down)return null
  const value=Math.max(1,Math.min(100,50+10*(up-down)))
  return {value,why:'Estimación del período. Avances: '+up+'. Retrocesos: '+down+'.',evidence:evidence.flat()}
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
function radar(scores) {
  const chart=graph('radar',260,260,'Valoraciones de las ocho dimensiones en el orden de la lista')
  const point=(v,i)=>[130+v*Math.sin(i*Math.PI/4),130-v*Math.cos(i*Math.PI/4)]
  for (const v of [25,50,75,100]) chart.append(svg('polygon',{points:areas.map((_,i)=>point(v,i)).join(' '),fill:'none',stroke:'#c6dfea'}))
  if(scores.every(Boolean)) chart.append(svg('polygon',{points:scores.map((r,i)=>point(r.value,i)).join(' '),fill:'#d5efff',stroke:'#1671b6'}))
  scores.forEach((r,i)=>{
    const [x,y]=point(118,i)
    const label=svg('text',{x,y:y+5,'text-anchor':'middle',fill:'#274d6a'})
    label.textContent=i+1
    chart.append(label)
    const [x2,y2]=point(r?.value??100,i)
    chart.append(svg('line',{x1:130,y1:130,x2,y2,stroke:r?'#126fb3':'#d0e1ec','stroke-width':r?3:1}))
    if(r)chart.append(svg('circle',{cx:x2,cy:y2,r:5,fill:'#126fb3'}))
  })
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
export function reportUI(s,{commit,request,source,notice}) {
  const from=el('from'), to=el('to'), period=el('period')
  let month, report, data, start, end, generation=0
  function calendar() {
    const grid=el('calendar')
    grid.replaceChildren()
    el('dayInfo').replaceChildren()
    el('month').textContent=month.toLocaleDateString('es-CO',{month:'long',year:'numeric'})
    for(const name of 'LMXJVSD') {
      const day=document.createElement('small');day.textContent=name;grid.append(day)
    }
    const year=month.getFullYear(), n=month.getMonth()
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
  function draw(){
    generation++
    el('analysis').textContent=''
    start=+new Date(from.value+'T00:00:00')
    const until=new Date(to.value+'T00:00:00')
    month=new Date(until.getFullYear(),until.getMonth(),1)
    until.setDate(until.getDate()+1)
    end=+until
    const valid=end>start
    el('downloadReport').disabled=!valid
    if(!valid){notice('Selecciona un intervalo de fechas válido.');el('analyze').disabled=true;return}
    data=summarize(s,start,end)
    const {groups,lines,days,ratings}=data
    const moods=[...days.values()]
    const latest=lines.at(-1)
    el('analyze').disabled=!latest
    el('recent').replaceChildren(latest?'Último mensaje del período · ':'No encuentro mensajes fechados para este período.')
    if(latest) el('recent').append(source(latest.text.slice(0,150),latest.index))
    report=['AlegrIA · '+from.value+' — '+to.value,lines.length+' mensajes propios']
    for(const id of ['progress','changes','personality']) el(id).replaceChildren()
    rules.forEach(([label],i)=>{
      const entries=groups[i].slice(-3)
      const row=document.createElement('div')
      const heading=document.createElement('b');heading.textContent=label
      row.append(heading)
      if(!entries.length) row.append('Sin evidencia suficiente')
      for(const item of entries) row.append(source(localDate(item.at)+' · '+item.text.slice(0,180),item.index))
      el(i<3?'progress':i<5?'changes':'personality').append(row)
      report.push(label+' — '+(entries.map(x=>x.text).join(' / ')||'Sin evidencia suficiente'))
    })
    const first=moods[0],last=moods.at(-1)
    const comparison=moods.length<2?'Se necesitan dos días para comparar.':
      'Del '+localDate(first.at)+' al '+localDate(last.at)+' pasaste de «'+first.label+'» a «'+last.label+'».'
    el('moodInfo').textContent=comparison+' '+moods.length+(moods.length===1?' día registrado.':' días registrados.')+' Última emoción expresada por día, en escala orientativa de 1 (difícil) a 5 (positivo).'
    report.push(comparison,...moods.map(d=>dateKey(d.at)+' · '+d.label+' '+d.level+'/5'))
    curve(moods,start,end);calendar()
    const scores=areas.map((area,i)=>ratings.findLast(r=>r.area===area)??estimate(groups,i))
    radar(scores)
    el('scores').replaceChildren()
    areas.forEach((area,i)=>{
      const r=scores[i]
      const previous=ratings.filter(x=>x.area===area).at(-2)
      const diff=previous?r.value-previous.value:0
      const p=document.createElement('p')
      p.textContent=(i+1)+'. '+area+' · '+(r?r.value+'/100'+(previous?' ('+(diff>0?'+':'')+diff+')':'')+' — '+r.why:'Sin valorar')
      report.push(p.textContent)
      if(r?.evidence) for(const item of r.evidence.slice(-2)) p.append(source(item.text.slice(0,90),item.index))
      el('scores').append(p)
    })
    el('ratings').replaceChildren()
    for (const r of [...ratings].reverse()){
      const p=document.createElement('p')
      p.append(localDate(r.at)+' · '+r.area+' '+r.value+' · '+r.why,
        action('Eliminar',()=>{s.ratings=s.ratings.filter(x=>x!==r);commit();draw()}))
      el('ratings').append(p)
    }
  }
  function range(){
    if(period.value==='custom')return
    const now=new Date();to.value=dateKey(now)
    now.setDate(now.getDate()-Number(period.value)+1)
    from.value=dateKey(now);draw()
  }
  period.onchange=range
  from.onchange=to.onchange=()=>{period.value='custom';draw()}
  el('downloadReport').onclick=()=>download('Evolucion-'+to.value+'.txt',report.join('\n\n'))
  el('analyze').onclick=async()=>{
    const current=generation
    el('analyze').disabled=true
    el('analysis').textContent='Preparando la reflexión…'
    const answer=await request('report',{from:start,to:end})
    if(current!==generation)return
    el('analyze').disabled=false
    el('analysis').textContent=answer?.text||'Análisis no disponible. Puedes consultar los registros de abajo.'
    if(answer) report.push(answer.text)
  }
  const form=el('rating')
  for (const area of areas) form.elements.area.add(new Option(area,area))
  form.onsubmit=e=>{
    e.preventDefault()
    const r=Object.fromEntries(new FormData(form))
    if (!r.why.trim()) return
    s.ratings.push({...r,value:Number(r.value),at:Date.now()})
    form.reset();commit()
    if(Date.now()>=end || Date.now()<start){period.value='30';range()} else draw()
  }
  range()
  return draw
}

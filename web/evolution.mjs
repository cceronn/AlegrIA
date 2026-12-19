import {moodBands} from './mood.mjs'
import {action} from './personal.mjs'
import {dayKey} from './chat.mjs'
import {citation,evolutionEvidence,evolutionPatterns} from './evolution-data.mjs'

const el=id=>document.getElementById(id)
function node(tag,text){
  const item=document.createElement(tag)
  if(text)item.textContent=text
  return item
}
export function evolutionUI(s,{evidenceLink,getMood}){
  const legend=el('moodLegend')
  for(const band of moodBands){const item=node('span',band.label+' · '+band.states);item.style.setProperty('--mood-color',band.color);legend.append(item)}
  const calendar=new Date()
  calendar.setDate(1)
  let today,rows=[]
  function evidence(row,label=citation(row)){
    return evidenceLink(label,row)
  }
  function showPatterns(box,patterns){
    for(const pattern of patterns){
      box.append(node('h4',pattern.label+' · '+pattern.title),...pattern.rows.map(row=>evidence(row)))
      if(pattern.negative)box.append(node('p','Posible punto ciego para revisar · ¿Qué pasó justo antes en ambos episodios? ¿Cuándo reaccionaste de otra manera?'))
    }
  }
  function showCalendar(){
    const grid=el('calendar')
    grid.replaceChildren()
    el('dayInfo').replaceChildren()
    el('month').textContent=calendar.toLocaleDateString('es-CO',{month:'long',year:'numeric'})
    const year=calendar.getFullYear(),month=calendar.getMonth()
    const moodFor=getMood()

    const start=dayKey(new Date(year,month,1)),end=dayKey(new Date(year,month+1,1))
    el('prevMonth').disabled=false
    el('nextMonth').disabled=end>today
    let count=0
    for(const name of 'LMXJVSD')grid.append(node('small',name))
    for(let i=0;i<(calendar.getDay()+6)%7;i++)grid.append(node('span'))
    for(let i=1;i<=new Date(year,month+1,0).getDate();i++){
      const day=dayKey(new Date(year,month,i)),row=moodFor(day)
      const button=action(String(i),()=>{el('dayInfo').textContent=row.label+(row.band?' · '+moodBands[row.band-1].label:'')+(row.description?' · '+row.description:'')})
      button.disabled=!row
      if(row){
        count++
        button.className='recorded'
        if(row.band){button.dataset.mood=String(row.band);button.style.background=moodBands[row.band-1].color}
        button.setAttribute('aria-label',i+' · '+row.label)
      }
      grid.append(button)
    }
    el('moodInfo').textContent=count+' días con registros de ánimo. Selecciona una fecha para ver el ánimo registrado.'
  }
  function draw(){
    if(el('evolucion').hidden)return
    today=dayKey(Date.now())
    rows=evolutionEvidence(s,{today})
    showCalendar()
    const box=el('evolutionPatterns')
    box.replaceChildren()
    const patterns=evolutionPatterns(rows)
    if(!patterns.length)box.textContent='Harán falta episodios distintos con un tema compartido para proponer una recurrencia.'
    showPatterns(box,patterns)
  }
  el('prevMonth').onclick=()=>{calendar.setMonth(calendar.getMonth()-1);showCalendar()}
  el('nextMonth').onclick=()=>{calendar.setMonth(calendar.getMonth()+1);showCalendar()}
  return {draw}
}

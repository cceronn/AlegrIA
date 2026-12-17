import {action} from './personal.mjs'
import {dayKey} from './chat.mjs'
import {areas,automaticReports,citation,compareEvidence,dateLabel,evolutionEvidence,evolutionPatterns,
  frequencies,periods,personalReport,positiveMemories,presets,rangeLabel,recordCount,reportPeriod} from './evolution-data.mjs'

const el=id=>document.getElementById(id)
function node(tag,text){
  const item=document.createElement(tag)
  if(text)item.textContent=text
  return item
}
function options(select,values){
  for(const [key,label] of Object.entries(values))select.add(new Option(label,key))
}

export function evolutionUI(s,{commit,evidenceLink}){
  const comparison=el('comparisonForm'),reports=el('reportForm'),moment=el('memoryType')
  const selection=el('evolutionScope')
  let calendar=new Date(),today,rows=[],archiveSignature
  calendar.setDate(1)
  options(comparison.elements.preset,presets)
  options(comparison.elements.area,{all:'Todos los aspectos',...areas})
  options(reports.elements.period,frequencies)
  reports.elements.period.value='week'
  options(moment,{all:'Todos los recuerdos'})
  function evidence(row,label=citation(row)){
    return evidenceLink(label,row)
  }
  function comparisonView(){
    const preset=comparison.elements.preset.value
    el('customPeriods').hidden=preset!=='custom'
    for(const input of el('customPeriods').querySelectorAll('input'))input.required=preset==='custom'
    const range=periods(preset,today,rows,Object.fromEntries(new FormData(comparison)))
    const box=el('comparisonResult')
    box.replaceChildren()
    if(!range){
      box.textContent='Selecciona dos periodos válidos, en orden y sin fechas compartidas.'
      return
    }
    const result=compareEvidence(rows,range,comparison.elements.area.value)
    const separate=range[0].to<range[1].from
    const coverage=node('div')
    coverage.className='period-grid'
    for(const [i,group] of [result.before,result.after].entries()){
      const pane=node('div')
      pane.append(node('b',i?'Periodo reciente':'Periodo anterior'),node('span',rangeLabel(range[i])),
        node('small',recordCount(group)+' fuentes · '+new Set(group.map(row=>row.day)).size+' días con registros'))
      coverage.append(pane)
    }
    box.append(coverage)
    if(!separate||!result.before.length||!result.after.length)
      box.append(node('p','Faltan registros independientes en los dos periodos para sostener un cambio.'))
    for(const change of result.changes){
      const item=node('section')
      item.append(node('h3',change.label),node('p',change.note))
      if(change.before)item.append(evidence(change.before,'Anterior · '+citation(change.before)))
      if(change.after&&change.after.id!==change.before?.id)item.append(evidence(change.after,'Reciente · '+citation(change.after)))
      box.append(item)
    }
    if(result.changes.length)box.append(node('p','Las fechas corresponden al registro. Periodos con distinta cobertura se comparan cualitativamente.'))
  }
  const savedKey=period=>period.kind+'|'+period.from
  function reportView(){
    const box=el('reportResult'),button=el('saveReport')
    box.replaceChildren()
    const period=reportPeriod(reports.elements.period.value,reports.elements.anchor.value)
    button.disabled=true
    if(!period||period.from>today){
      box.textContent='Elige una fecha hasta hoy.'
      return
    }
    const report=personalReport(rows,period,today)
    const previous=s.evolutionReports?.[savedKey(period)]
    box.append(node('h3',frequencies[period.kind]+' · '+rangeLabel(period)),
      node('p',report.count+' fuentes · '+report.days+' días con registros'+(report.partial?' · En curso':'')+
        (previous?' · Revisado el '+dateLabel(dayKey(previous)):'')))
    button.textContent=previous?'Actualizar informe':'Guardar informe'
    if(!report.sufficient){
      box.append(node('p','Aún faltan datos. Se requieren al menos '+report.minimum+
        (period.kind==='day'?' registros independientes.':' días con registros.')))
      return
    }
    button.disabled=false
    for(const {tag,items} of report.sections){
      const title=tag==='Ánimo'?'Resumen emocional':tag
      box.append(node('h4',title))
      if(tag==='Ánimo')box.append(node('p','Última expresión de cada día registrado · '+
        [...report.moodSummary].map(([mood,count])=>mood+' ('+count+')').join(', ')))
      for(const row of items){
        const detail=tag==='Ánimo'?row.feeling:row.detail
        box.append(evidence(row,detail?detail+' · '+citation(row):citation(row)))
      }
    }
    if(report.pattern.length)showPatterns(box,report.pattern)
    if(report.focus){
      box.append(node('h4','Para reflexionar'))
      if(report.recommendation)box.append(node('p',report.recommendation))
      box.append(node('p',report.prompt),evidence(report.focus))
    }
    box.append(node('p','El informe refleja lo que registraste. Los días sin fuentes quedan sin interpretar.'))
  }
  function reportList(){
    const automatic=automaticReports(rows,today)
    const saved=Object.entries(s.evolutionReports||{}).sort((a,b)=>b[1]-a[1]).flatMap(([key])=>{
      const [kind,from]=key.split('|')
      const period=reportPeriod(kind,from)
      return period?[period]:[]
    })
    const combined=new Map([...automatic,...saved].map(period=>[savedKey(period),period]))
    const signature=JSON.stringify([...combined.keys()])
    if(signature===archiveSignature)return
    archiveSignature=signature
    const archive=el('reportArchive')
    archive.replaceChildren(new Option(combined.size?'Elige un informe':'Aún no hay informes disponibles',''))
    for(const [key,p] of combined)archive.add(new Option(frequencies[p.kind]+' · '+rangeLabel(p),key))
  }
  function showPatterns(box,patterns){
    for(const pattern of patterns){
      box.append(node('h4',pattern.label+' · '+pattern.title),...pattern.rows.map(row=>evidence(row)))
      if(pattern.negative)box.append(node('p','Posible punto ciego para revisar · ¿Qué pasó justo antes en ambos episodios? ¿Cuándo reaccionaste de otra manera?'))
    }
  }
  function showMemories(){
    const all=positiveMemories(rows)
    const types=[...new Set(all.flatMap(row=>row.positive))].sort()
    const selected=moment.value
    moment.replaceChildren()
    options(moment,{all:'Todos los recuerdos',...Object.fromEntries(types.map(type=>[type,type]))})
    moment.value=types.includes(selected)?selected:'all'
    const choices=all.filter(row=>moment.value==='all'||row.positive.includes(moment.value))
    const box=el('evolutionMemories')
    box.replaceChildren()
    if(!choices.length)box.textContent='Aquí verás experiencias positivas que hayas compartido o registrado.'
    for(const row of choices.slice(0,20)){
      const entry=node('li')
      entry.append(node('small',row.positive.join(' · ')),evidence(row))
      box.append(entry)
    }
    if(choices.length>20){
      const more=action('Mostrar '+(choices.length-20)+' recuerdos más',()=>{
        more.remove()
        for(const row of choices.slice(20)){
          const entry=node('li')
          entry.append(node('small',row.positive.join(' · ')),evidence(row))
          box.append(entry)
        }
      })
      const entry=node('li');entry.append(more);box.append(entry)
    }
  }
  function showCalendar(){
    const grid=el('calendar')
    grid.replaceChildren()
    el('dayInfo').replaceChildren()
    el('month').textContent=calendar.toLocaleDateString('es-CO',{month:'long',year:'numeric'})
    const year=calendar.getFullYear(),month=calendar.getMonth()
    const moods=new Map()
    for(const row of rows.filter(item=>item.tags.includes('Ánimo')))moods.set(row.day,row)
    const start=dayKey(new Date(year,month,1)),end=dayKey(new Date(year,month+1,1))
    el('prevMonth').disabled=start<=(moods.keys().next().value||today).slice(0,7)+'-01'
    el('nextMonth').disabled=end>today
    let count=0
    for(const name of 'LMXJVSD')grid.append(node('small',name))
    for(let i=0;i<(calendar.getDay()+6)%7;i++)grid.append(node('span'))
    for(let i=1;i<=new Date(year,month+1,0).getDate();i++){
      const row=moods.get(dayKey(new Date(year,month,i)))
      const button=action(String(i),()=>el('dayInfo').replaceChildren(evidence(row,row.feeling+' · '+citation(row))))
      button.disabled=!row
      if(row){
        count++
        button.className='recorded'
        button.setAttribute('aria-label',i+' · '+row.feeling)
      }
      grid.append(button)
    }
    el('moodInfo').textContent=count+' días con registros de ánimo. Selecciona una fecha para leer la última expresión registrada.'
  }
  function draw(){
    if(el('evolucion').hidden)return
    today=dayKey(Date.now())
    rows=evolutionEvidence(s,{today})
    for(const input of el('evolucion').querySelectorAll('input[type=date]'))input.max=today
    if(!reports.elements.anchor.value)reports.elements.anchor.value=today
    const recent=periods('week',today)[1]
    if(!comparison.elements.currentFrom.value)comparison.elements.currentFrom.value=recent.from
    if(!comparison.elements.currentTo.value)comparison.elements.currentTo.value=recent.to
    comparisonView()
    reportList()
    reportView()
    showMemories()
    showCalendar()
    const box=el('evolutionPatterns')
    box.replaceChildren()
    const patterns=evolutionPatterns(rows)
    if(!patterns.length)box.textContent='Harán falta episodios distintos con un tema compartido para proponer una recurrencia.'
    showPatterns(box,patterns)
    const mirror=rows.filter(row=>row.tags.includes('Lecturas de El Espejo')).slice(-3)
    if(mirror.length)box.append(node('h3','Lecturas vigentes de El Espejo'),...mirror.map(row=>evidence(row)))
  }
  comparison.onchange=comparisonView
  comparison.onsubmit=e=>{e.preventDefault();comparisonView()}
  reports.onchange=reportView
  reports.onsubmit=e=>{e.preventDefault();reportView()}
  el('saveReport').onclick=()=>{
    const period=reportPeriod(reports.elements.period.value,reports.elements.anchor.value)
    if(!period||!personalReport(rows,period,today).sufficient)return
    s.evolutionReports??={}
    s.evolutionReports[savedKey(period)]=Date.now()
    reportList()
    reportView()
    commit()
  }
  el('reportArchive').onchange=e=>{
    if(!e.target.value)return
    const [kind,from]=e.target.value.split('|')
    reports.elements.period.value=kind
    reports.elements.anchor.value=from
    reportView()
  }
  moment.onchange=showMemories
  el('prevMonth').onclick=()=>{calendar.setMonth(calendar.getMonth()-1);showCalendar()}
  el('nextMonth').onclick=()=>{calendar.setMonth(calendar.getMonth()+1);showCalendar()}
  for(const link of selection.querySelectorAll('button'))link.onclick=()=>{
    const target=el(link.dataset.section)
    if(target instanceof HTMLDetailsElement)target.open=true
    target.scrollIntoView({block:'start'})
  }
  return {draw}
}

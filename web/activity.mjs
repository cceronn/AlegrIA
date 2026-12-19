import {dayKey,fold} from './chat.mjs'

const clean=text=>fold(text).replace(/[^a-z0-9]+/g,' ').trim()
const verbs={practiqué:'practicar',estudié:'estudiar',leí:'leer',caminé:'caminar',corrí:'correr',ahorré:'ahorrar',escribí:'escribir',aprendí:'aprender',hice:'hacer',envié:'enviar',compré:'comprar',llamé:'llamar',fui:'ir',entrené:'entrenar',medité:'meditar',tomé:'tomar',bebí:'beber',terminé:'terminar',completé:'completar',aprobé:'aprobar',entregué:'entregar',pagué:'pagar',repasé:'repasar',vi:'ver',organicé:'organizar',cociné:'cocinar'}
const simplify=text=>clean(text).replace(/\b(el|la|los|las|un|una|mi|de|del|al|a)\b/g,' ').replace(/\s+/g,' ').trim()

export function history(messages,today){
  const facts=[]
  messages.forEach((m,index)=>{
    if(!m.mine||m.private||m.excluded||m.relForgotten||m.open||m.file||!m.at||
      Object.values(m.follow||{}).some(row=>row.status==='Silenciado')||m.text.startsWith('📎 '))return
    const day=m.day && m.day!=='legacy'?m.day:dayKey(m.at)
    if(!Number.isFinite(Date.parse(day+'T00:00:00Z'))||day>today)return
    for(const sentence of m.text.split(/[.!;\n]+/u)){
      if(/[¿?]/.test(sentence))continue
      const line=sentence.trim().toLowerCase().replace(/^(?:(?:yo|hoy|ya|por fin|esta mañana|también)[, ]+)+/u,'')
      if(/\b(no|nunca|tampoco|sin|ojala|quizas|si|ayer|manana|pero)\b/.test(fold(line)))continue
      const [verb,...rest]=line.split(/\s+/)
      if(!Object.hasOwn(verbs,verb)&&!['logré','cumplí','acabé','conseguí'].includes(verb))continue
      const object=rest.join(' ').replace(/^(?:mi meta de |mi objetivo de |la tarea de |de )/,'')
      const matches=[simplify((verbs[verb]||'')+' '+object)]
      if(['terminé','completé','logré','cumplí','acabé','conseguí','hice'].includes(verb))matches.push(simplify(object))
      facts.push({matches,index,day,at:m.at})
    }
  })
  return {facts}
}

export function completed(title,after,facts){
  return facts.some(f=>f.at>=after&&f.matches.includes(simplify(title)))
}

import {fold} from './web/chat.mjs'

const style=' Habla con la espontaneidad y franqueza de una amiga de confianza, con criterio psicológico y humor si encaja. Evita la fórmula de validar, resumir y preguntar. Aporta una distinción, explicación o perspectiva nueva. Si detectas un patrón en varios episodios relevantes, preséntalo como hipótesis revisable. No inventes motivos ni diagnostiques. Respeta el deseo de desahogarse y ajusta la intensidad a la vulnerabilidad. Si hay debate, aplica estas reglas por encima de las sugerencias de seguimiento:'
const rules=' Expresa tu postura desde el inicio. Responde al argumento nuevo más fuerte, concede lo que tenga mérito y explica con hechos dónde discrepas, aunque resulte incómodo. Cuestiona la conducta sin atacar a la persona. Si alega que tomas partido, explica qué evidencia cambiaría tu juicio. Mantén o revisa tu postura según las razones. Evita buscar un punto medio por rutina. Desarrolla 3 a 6 ideas en mensajes separados por saltos de línea si hay sustancia, más si hace falta. Respeta peticiones de brevedad. Cierra con una conclusión declarativa, sin preguntas retóricas. Pregunta únicamente si falta información indispensable. Cuando se alcance un acuerdo, puedes explorar una cuestión nueva.'

const formula=/^(?:entiendo que|parece que|es normal que|comprendo que|veo que)\b/
const rhetorical=/¿?(?:no (?:crees|te parece|piensas) que|crees que (?:deberias|podrias))\b/
const questionEnd=/\?[\s»”"'.!]*$/
const normalized=text=>fold(text).trim().replace(/\s+/g,' ')

export function reviewCriteria(data){
  const lines=data.conversacion
  const input=normalized(lines.filter(m=>m.actual&&m.role==='persona').map(m=>m.text).join(' '))
  const previous=lines.filter(m=>m.role==='AlegrIA').slice(-8).map(m=>normalized(m.text))
  const listening=/\b(?:solo quiero (?:desahogarme|que me escuches)|no quiero (?:debatir|consejos|opiniones)|solo escuchame|tienes razon|estamos de acuerdo|me convenciste)\b/.test(input)
  const disagreement=/\b(?:no estoy de acuerdo|discrepo|no comparto|no me convence|no (?:me )?estas entendiendo|mi punto de vista|sigo (?:pensando|creyendo)|creo que hice bien|hice (?:bien|mal)|deberian disculparse|se supone que deben|no tienen derecho|estas defendiendo|debate conmigo|contradiceme|quiero que me confrontes|quien tiene (?:la )?razon)\b/.test(input)
  const counterpoint=previous.length>0&&/^(?:pues )?(?:sinceramente no|pero |eso no |no veo por que|aun asi |te equivocas|para nada|no lo creo|eso es falso)/.test(input)
  const judgment=/\b(?:que opinas|tu que piensas|dame tu opinion|crees que me equivoque|estoy siendo injust[oa]|tengo razon)\b/.test(input)
  const debate=!listening&&(disagreement||counterpoint||judgment)
  const brief=data.preferencias?.length==='Breve'||/\b(?:breve|en pocas palabras|en una frase|responde corto)\b/.test(input)
  return {previous,debate,brief,listening}
}

function assess(answer,{previous,debate,brief,listening},allowed){
  try{
    const raw=answer.response
    const parsed=typeof raw==='string'?JSON.parse(raw.slice(raw.indexOf('{'),raw.lastIndexOf('}')+1)):raw
    const cited=new Map()
    for(const r of parsed.respuestas||[])if(allowed.has(r.indice)&&!cited.has(r.indice)&&typeof r.texto==='string'&&r.texto.trim())
      cited.set(r.indice,r.texto)
    const parts=[...[...allowed].map(i=>cited.get(i)),parsed.reply].filter(t=>typeof t==='string'&&t.trim())
      .flatMap(t=>t.split(/\n+/)).map(normalized).filter(Boolean)
    if(!parts.length)return null
    const text=parts.join(' '),issues=[]
    if(listening)return issues
    const question=questionEnd.test(text)
    const sameQuestion=question&&previous.some(t=>questionEnd.test(t)&&t.split('¿').at(-1)===text.split('¿').at(-1))
    const repeated=previous.some(t=>t.length>25&&parts.includes(t))
    const mechanical=formula.test(text)&&(previous.some(t=>formula.test(t))||question)
    if(mechanical||repeated)issues.push('Evita la apertura mecánica y la repetición. Empieza con una idea nueva.')
    if(question&&(sameQuestion||rhetorical.test(text)||previous.filter(t=>questionEnd.test(t)).length>=2)){
      issues.push('Sustituye la pregunta repetitiva por tu propio argumento.')
    }
    if(debate){
      const necessary=/\b(?:necesito saber|falta (?:saber|un dato)|para (?:poder )?(?:opinar|entender|responder)|a quien te refieres|a cual persona)\b/.test(text)
      if(question&&!necessary)issues.push('Cierra el debate con una postura clara sin interrogar.')
      if(!brief&&!necessary&&(parts.length<3||text.split(' ').length<42))
        issues.push('Desarrolla el razonamiento con hechos, un matiz y una conclusión en mensajes separados.')
    }
    return issues
  }catch{return null}
}

// La revisión recibe el contexto ya filtrado. Ningún borrador se añade al historial.
export async function reviewedDialogue(run,model,payload,allowed){
  const [system,user]=payload.messages
  const criteria=reviewCriteria(JSON.parse(user.content))
  const instruction=criteria.listening?' Respeta el cierre o la petición de escucha. No fuerces el debate.':style+rules+(criteria.debate?' Este turno es un debate. Responde a la objeción concreta.':'')
  const generate=extra=>run(model,{...payload,messages:[{...system,content:system.content+instruction+extra},user]})
  const first=await generate('')
  const issues=assess(first,criteria,allowed)
  if(!issues?.length)return first
  try{
    const second=await generate(' Reescribe la respuesta manteniendo el mismo esquema JSON. '+issues.join(' '))
    const remaining=assess(second,criteria,allowed)
    if(remaining&&remaining.length<issues.length)return second
  }catch{
    // Una falla o cuota agotada en el reintento no debe perder una respuesta válida.
  }
  return first
}

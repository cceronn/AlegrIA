// Solo registra categorías técnicas. Nunca incluye mensajes, respuestas ni credenciales.
export function failureCategory(error,stage){
  if(stage!=='proveedor')return {stage}
  // Workers AI puede lanzar Error, cadenas u objetos con una causa anidada.
  const chain=[]
  let current=error
  for(let i=0;i<4&&current!=null;i++){
    chain.push(current)
    if(typeof current!=='object')break
    const next=current.cause||current.errors?.[0]
    if(next===current)break
    current=next
  }
  const message=chain.map(e=>typeof e==='string'?e:typeof e?.message==='string'?e.message:'').join(' ')
  const status=chain.map(e=>Number(e?.status||e?.statusCode)).find(n=>n>=400&&n<=599)
  const http=Number.isInteger(status)&&status>=400&&status<=599?status:
    Number(message.match(/\b(?:HTTP|status)\s*[:=]?\s*(4\d\d|5\d\d)\b/i)?.[1])||undefined
  const rawCode=Number(chain.map(e=>e?.code).find(c=>c!=null)||
    message.match(/\b(?:code|código)\s*[:=]\s*(\d{1,8})\b/i)?.[1]||
    message.match(/\b(?:AiError|AIError|Inference error)\s*:\s*(\d{3,8})\b/i)?.[1])
  const code=Number.isInteger(rawCode)&&rawCode>0&&rawCode<=99999999?rawCode:undefined
  const details=chain.map(e=>String(e?.name||'')).join(' ')+' '+message
  const kind=http===429||/rate.?limit|quota|daily limit|too many requests|neurons.*(?:limit|exceed)/i.test(details)?'limite_proveedor':
    http===401||http===403||/unauthori[sz]ed|forbidden|authentication|permission denied/i.test(details)?'autorizacion_proveedor':
    code===3040||/out of capacity/i.test(details)?'capacidad_proveedor':
    /context (?:length|window)|too many tokens|input.*too (?:long|large)/i.test(details)?'contexto_excedido':
    /model.*(?:not found|not available|does not exist|unsupported)/i.test(details)?'modelo_no_disponible':
    /timeout|timed out|abort/i.test(details)?'tiempo_agotado':
    http>=500||/service unavailable|internal server error|overloaded/i.test(details)?'servicio_no_disponible':
    http===400||code===7003||/invalid (?:request|input|argument)|validation error|user input error/i.test(details)?'solicitud_invalida':'error_proveedor'
  const fromAI=chain.some(e=>e?.name==='WorkersAIError')
  const type=chain.map(e=>e?.name).find(n=>['TypeError','RangeError','SyntaxError','AiError','AIError','Error'].includes(n))
  const cloudflareReference=message.match(/\breference\s*[:=]\s*([a-f0-9]{8,64}(?:-[a-f0-9]{4,12})*)\b/i)?.[1]
  return {stage,kind,...(http?{http}:{}),...(code?{code}:{}),
    ...(fromAI?{origin:'workers_ai'}:{}),...(fromAI&&type?{type}:{}),
    ...(fromAI&&cloudflareReference?{cloudflareReference}:{})}
}

export function dialogueRunner(run,setStage){
  let retried=false
  function valid(answer){
    try{
      const raw=answer?.response
      const data=typeof raw==='string'?JSON.parse(raw.slice(raw.indexOf('{'),raw.lastIndexOf('}')+1)):raw
      return data&&((typeof data.reply==='string'&&data.reply.trim())||
        (Array.isArray(data.respuestas)&&data.respuestas.some(r=>typeof r?.texto==='string'&&r.texto.trim())))
    }catch{return false}
  }
  return async(model,payload)=>{
    async function call(input){
      setStage('proveedor')
      const answer=await run(model,input)
      setStage('formato')
      return answer
    }
    let answer
    try{
      answer=await call(payload)
    }catch(error){
      const kind=failureCategory(error,'proveedor').kind
      const local=['Cuota de AlegrIA','Turno en curso'].includes(error?.message)
      if(local||retried||payload.response_format?.type!=='json_schema'||
        !['error_proveedor','solicitud_invalida'].includes(kind))throw error
      // Workers AI puede rechazar el esquema durante la generación.
      retried=true
      const schema=payload.response_format.json_schema
      answer=await call({...payload,response_format:{type:'json_object'},
        messages:payload.messages.map((m,i)=>i===0?{...m,
          content:m.content+' Devuelve un objeto JSON válido que cumpla este esquema: '+JSON.stringify(schema)}:m)})
    }
    if(!valid(answer)&&!retried){
      retried=true
      answer=await call({...payload,messages:payload.messages.map((m,i)=>i===0?{...m,
        content:m.content+' Devuelve un único objeto JSON válido y completo. Prioriza una respuesta breve en reply. Incluye todas las claves del esquema.'}:m)})
    }
    if(!valid(answer))throw Error('Formato de respuesta inválido')
    setStage('procesamiento')
    return answer
  }
}

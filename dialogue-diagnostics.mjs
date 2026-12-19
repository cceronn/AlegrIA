export function failureMessage({stage,kind}){
  if(stage==='formato')return 'La IA devolvió una respuesta incompleta.'
  return ({
    cuota_diaria:'Se agotó la cuota diaria de Cloudflare. Se renueva a las 7 p. m. de Colombia.',
    limite_proveedor:'Cloudflare alcanzó un límite de IA. Intenta más tarde.',
    autorizacion_proveedor:'Cloudflare rechazó el acceso a la IA. Revisa los permisos del Worker.',
    capacidad_proveedor:'Cloudflare no tiene capacidad disponible ahora.',
    contexto_excedido:'El contexto supera el límite del modelo. Prueba con un turno más corto.',
    modelo_no_disponible:'El modelo de IA no está disponible.',
    tiempo_agotado:'La IA tardó demasiado en responder.',
    servicio_no_disponible:'El servicio de IA no está disponible ahora.',
    solicitud_invalida:'Cloudflare rechazó el formato de la consulta.',
    error_proveedor:'Falló la llamada a Workers AI.'
  })[kind]||'La IA no pudo responder ahora.'
}

// Solo registra categorías técnicas. Nunca incluye mensajes, respuestas ni credenciales.
export function failureCategory(error,stage){
  if(stage!=='proveedor')return {stage}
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
    message.match(/\b(?:AiError|AIError|Inference error)\s*:\s*(\d{3,8})\b/i)?.[1]||
    message.match(/^(?:Workers AI )?(\d{4,8}):/)?.[1])
  const code=Number.isInteger(rawCode)&&rawCode>0&&rawCode<=99999999?rawCode:undefined
  const details=chain.map(e=>String(e?.name||'')).join(' ')+' '+message
  const kind=code===4006||/daily free allocation|used up.*neurons/i.test(details)?'cuota_diaria':
    code===3040||/out of capacity|capacity temporarily exceeded/i.test(details)?'capacidad_proveedor':
    code===3036||http===429||/rate.?limit|quota|daily limit|too many requests|neurons.*(?:limit|exceed)/i.test(details)?'limite_proveedor':
    http===401||http===403||/unauthori[sz]ed|forbidden|authentication|permission denied/i.test(details)?'autorizacion_proveedor':
    /context (?:length|window)|too many tokens|input.*too (?:long|large)/i.test(details)?'contexto_excedido':
    [3042,5007,5028].includes(code)||/model.*(?:not found|not available|does not exist|unsupported)/i.test(details)?'modelo_no_disponible':
    http===408||[3007,3008].includes(code)||/timeout|timed out|abort/i.test(details)?'tiempo_agotado':
    http>=500||/service unavailable|internal server error|overloaded/i.test(details)?'servicio_no_disponible':
    http===400||[5006,7003].includes(code)||/invalid (?:request|input|argument)|bad input|validation error|user input error|json (?:mode|schema)/i.test(details)?'solicitud_invalida':'error_proveedor'
  const fromAI=chain.some(e=>e?.name==='WorkersAIError')
  const type=chain.map(e=>e?.name).find(n=>['TypeError','RangeError','SyntaxError','AiError','AIError','Error'].includes(n))
  const cloudflareReference=message.match(/\breference\s*[:=]\s*([a-f0-9]{8,64}(?:-[a-f0-9]{4,12})*)\b/i)?.[1]
  return {stage,kind,...(http?{http}:{}),...(code?{code}:{}),
    ...(fromAI?{origin:'workers_ai'}:{}),...(fromAI&&type?{type}:{}),
    ...(fromAI&&cloudflareReference?{cloudflareReference}:{})}
}

const alternateModel='@cf/meta/llama-3.3-70b-instruct-fp8-fast'
const alternateModelFailures=['error_proveedor','capacidad_proveedor','servicio_no_disponible','modelo_no_disponible','tiempo_agotado']

export function dialogueRunner(run,setStage,allowed){
  let retried=false
  function valid(answer){
    try{
      const raw=answer?.response
      const data=typeof raw==='string'?JSON.parse(raw.slice(raw.indexOf('{'),raw.lastIndexOf('}')+1)):raw
      return data&&((typeof data.reply==='string'&&data.reply.trim())||
        (Array.isArray(data.respuestas)&&data.respuestas.some(r=>
          allowed.has(r?.indice)&&typeof r.texto==='string'&&r.texto.trim())))
    }catch{return false}
  }
  return async(model,payload)=>{
    async function call(selectedModel,input){
      setStage('proveedor')
      const answer=await run(selectedModel,input)
      setStage('formato')
      return answer
    }
    function retry(selectedModel){
      retried=true
      // Ambos modos JSON del modelo principal usan la misma ruta de inferencia.
      const {response_format:format,messages,...options}=payload
      const [system,...history]=messages
      const schema=format?.json_schema
      const instruction=' Devuelve un único objeto JSON válido y completo. Prioriza una respuesta breve en reply.'+
        (schema?' Respeta este esquema: '+JSON.stringify(schema):'')
      return call(selectedModel,{...options,messages:[{...system,content:system.content+instruction},...history]})
    }
    let answer
    try{
      answer=await call(model,payload)
    }catch(error){
      const kind=failureCategory(error,'proveedor').kind
      if(retried||payload.response_format?.type!=='json_schema'||error?.name!=='WorkersAIError')throw error
      if(kind==='solicitud_invalida')answer=await retry(model)
      else if(alternateModelFailures.includes(kind))answer=await retry(alternateModel)
      else throw error
    }
    if(!valid(answer)&&!retried)answer=await retry(model)
    if(!valid(answer))throw Error('Formato de respuesta inválido')
    setStage('procesamiento')
    return answer
  }
}

// Solo registra categorías técnicas. Nunca incluye mensajes, respuestas ni credenciales.
export function failureCategory(error,stage){
  const status=Number(error?.status||error?.statusCode)
  const message=String(error?.message||'')
  if(stage!=='proveedor')return {stage}
  const http=Number.isInteger(status)&&status>=400&&status<=599?status:
    Number(message.match(/\b(?:HTTP|status)\s*[:=]?\s*(4\d\d|5\d\d)\b/i)?.[1])||undefined
  const rawCode=Number(error?.code||message.match(/\bcode\s*[:=]\s*(\d{1,8})\b/i)?.[1])
  const code=Number.isInteger(rawCode)&&rawCode>0&&rawCode<=99999999?rawCode:undefined
  const kind=http===429?'limite_proveedor':http===401||http===403?'autorizacion_proveedor':
    /timeout|timed out|abort/i.test(String(error?.name||'')+' '+message)?'tiempo_agotado':'error_proveedor'
  return {stage,kind,...(http?{http}:{}),...(code?{code}:{})}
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
    let answer=await call(payload)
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

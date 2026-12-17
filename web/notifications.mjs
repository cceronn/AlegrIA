const box=document.getElementById('notificationDevicePanel')
const button=document.getElementById('notificationDevice')
const status=document.getElementById('notificationDeviceStatus')
let android,registration,kind,key,api,pending=false,answer

window.addEventListener('message',event=>{
  if(event.data!=='alegria-notifications'||!event.ports[0])return
  android?.close()
  android=event.ports[0]
  android.onmessage=event=>answer?.(event.data)
  if(api)draw()
})

function native(message){
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{answer=null;reject(Error('El dispositivo no respondió.'))},45000)
    answer=value=>{clearTimeout(timer);answer=null;resolve(value)}
    android.postMessage(message)
  })
}

function supported(){
  return !!registration?.pushManager
}

function draw(){
  button.textContent=kind?'Desactivar avisos':'Activar avisos'
  button.disabled=pending||!(kind||android||supported()&&key)
  if(kind)status.textContent='Los avisos están activos para esta sesión.'
  else if(android||supported()&&key)status.textContent='Recibe el mensaje también cuando la app esté cerrada.'
  else if(/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
    status.textContent='En iPhone y iPad, abre AlegrIA desde su icono en la pantalla de inicio para activar avisos.'
  else status.textContent='Puedes ver los mensajes en la bandeja de AlegrIA.'
}

export function notificationDevice(call,initialKind,notice){
  api=call
  kind=initialKind
  draw()
  if('serviceWorker' in navigator)navigator.serviceWorker.ready.then(value=>{registration=value;draw()})
  async function prepare(){
    try{({kind,key}=await api('initiative-device',{kind:'status'}));draw()}
    catch(error){status.textContent=error.message}
  }
  box.ontoggle=()=>{if(box.open)prepare()}
  button.onclick=async()=>{
    if(pending)return
    pending=true
    draw()
    try{
      if(kind){
        await api('initiative-device',{kind:'off'})
        kind=null
        if(android)await native('disable')
        await (await registration?.pushManager?.getSubscription())?.unsubscribe()
      }else if(android){
        if(await native('permission')!=='allowed')throw Error('Permite las notificaciones de AlegrIA en Ajustes de Android.')
        const {token}=await api('initiative-device',{kind:'android'})
        try{
          if(await native('enable:'+token)!=='enabled')throw Error('Android no pudo programar los avisos.')
        }catch(error){
          await api('initiative-device',{kind:'off'})
          throw error
        }
        kind='android'
      }else{
        const base64=key.replaceAll('-','+').replaceAll('_','/')
        const applicationServerKey=Uint8Array.from(atob(base64),char=>char.charCodeAt(0))
        const subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey})
        try{await api('initiative-device',{kind:'web',subscription:subscription.toJSON()})}
        catch(error){await subscription.unsubscribe();throw error}
        kind='web'
      }
    }catch(error){
      notice(error.name==='NotAllowedError'?'Permite las notificaciones de AlegrIA en los ajustes del dispositivo.':error.message)
    }finally{pending=false;draw()}
  }
}

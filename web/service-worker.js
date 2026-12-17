const offlinePage = '/offline'
const offlineCache = 'alegria-offline-v3'
const offlineAssets = ['/style.css', '/brand/icon-64.png', '/brand/icon-192.png']

self.addEventListener('push', event => {
  let message
  try { message=event.data?.json() } catch { return }
  if(!Number.isSafeInteger(message?.id)||typeof message.text!=='string')return
  event.waitUntil(self.registration.showNotification('AlegrIA',{
    body:message.text,icon:'/brand/icon-192.png',tag:'alegria-'+message.id,data:{id:message.id}
  }))
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  const url='/#notificacion-'+event.notification.data.id
  event.waitUntil((async()=>{
    const tabs=await self.clients.matchAll({type:'window',includeUncontrolled:true})
    const tab=tabs.find(client=>new URL(client.url).pathname==='/')
    if(tab){
      tab.postMessage({initiativeNotification:event.notification.data.id})
      await tab.focus()
    }else await self.clients.openWindow(url)
  })())
})

self.addEventListener('install', event => {
  self.skipWaiting()
  event.waitUntil(caches.open(offlineCache).then(cache => cache.addAll([offlinePage, ...offlineAssets])))
})

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('alegria-offline-') && key !== offlineCache)
    .map(key => caches.delete(key)))).then(()=>self.clients.claim()))
})

self.addEventListener('fetch', event => {
  // The public entry and its offline assets use the network first.
  const {request} = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  const fallback = request.mode === 'navigate' && url.pathname === '/' ? offlinePage :
    offlineAssets.includes(url.pathname) ? url.pathname : null
  if (!fallback) return
  event.respondWith(fetch(request).catch(async () =>
    (await (await caches.open(offlineCache)).match(fallback)) ?? Response.error()))
})

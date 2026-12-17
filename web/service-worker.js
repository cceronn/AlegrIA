const offlinePage = '/offline'
const offlineCache = 'alegria-offline-v3'
const offlineAssets = ['/style.css', '/brand/icon-64.png', '/brand/icon-192.png']

self.addEventListener('install', event => {
  event.waitUntil(caches.open(offlineCache).then(cache => cache.addAll([offlinePage, ...offlineAssets])))
})

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('alegria-offline-') && key !== offlineCache)
    .map(key => caches.delete(key)))))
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

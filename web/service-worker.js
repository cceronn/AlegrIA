const offlinePage = '/offline'
const offlineCache = 'alegria-offline-v2'

self.addEventListener('install', event => {
  event.waitUntil(caches.open(offlineCache).then(cache => cache.add(offlinePage)))
})

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('alegria-offline-') && key !== offlineCache)
    .map(key => caches.delete(key)))))
})

self.addEventListener('fetch', event => {
  // Only the public entry can fall back to the offline page. API and downloads use the network directly.
  const {request} = event
  const url = new URL(request.url)
  if (request.mode !== 'navigate' || request.method !== 'GET' ||
      url.origin !== self.location.origin || url.pathname !== '/') return
  event.respondWith(fetch(request).catch(async () =>
    (await caches.match(offlinePage)) ?? Response.error()))
})

const cacheName='lumen-v1.0.1'
const files=['./','./index.html','./app.css','./app.js','./camera.js','./icons.js','./storage.js','./engine.js','./icon.png','./icon.svg','./tokyo.jpg','./manifest.webmanifest']
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName)
 await cache.addAll(files.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const old=(await caches.keys()).filter(k=>k.startsWith('lumen-v')&&k!==cacheName)
 await Promise.all(old.map(k=>caches.delete(k)));await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||!files.some(f=>new URL(f,self.registration.scope).href===event.request.url))return
 event.respondWith((async()=>{
  const cache=await caches.open(cacheName)
  return await cache.match(event.request)||fetch(event.request)
 })())
})

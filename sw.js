"use strict";
/* Installable app: always take the newest files when online, keep a copy to open offline. Prices are never cached. */
const NAME='chartview-v202612082342',LIB=['cdnjs.cloudflare.com','cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'];
self.addEventListener('install',e=>{e.waitUntil((async()=>{
  const c=await caches.open(NAME),html=await (await fetch('./',{cache:'no-cache'})).text();
  const own=[...html.matchAll(/(?:src|href)="((?:js|css|icons)\/[^"]+)"/g)].map(m=>m[1]);
  await Promise.allSettled(['./','manifest.webmanifest',...own,'https://cdnjs.cloudflare.com/ajax/libs/lightweight-charts/4.1.3/lightweight-charts.standalone.production.js'].map(u=>c.add(u)));
  await self.skipWaiting();
})())});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('chartview-')&&k!==NAME)await caches.delete(k);
  await self.clients.claim();
})())});
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||!(u.origin===location.origin||LIB.includes(u.hostname)))return;
  e.respondWith((async()=>{
    const c=await caches.open(NAME);
    try{const res=await fetch(r);if(res.ok||res.type==='opaque')c.put(r,res.clone());return res}
    catch(err){const hit=await c.match(r)||(r.mode==='navigate'?await c.match('./'):null);if(hit)return hit;throw err}
  })());
});

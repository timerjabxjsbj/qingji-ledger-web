'use strict';
const cachePrefix='qingji-'+self.registration.scope+'-';
const cacheKey=cachePrefix+'532ecdf276a05431';
const assets=['./','index.html','app.webmanifest','main.css','icons.js','ledger.js','storage.js','supabase.js','cloud.js','app.js','entry.js','scan.js','manage.js','mark.svg','icon192.png','icon512.png','lake.webp','engine.js','credits.txt'];
const urls=assets.concat('qr-lib.js').map(a=>new URL(a,self.registration.scope).href);
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(cacheKey);
 await cache.addAll(urls.filter(u=>!u.endsWith('/engine.js')).map(u=>new Request(u,{cache:'reload'})));
 await cache.add(urls.find(u=>u.endsWith('/engine.js'))).catch(()=>{});
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(cachePrefix)&&k!==cacheKey)await caches.delete(k);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const req=e.request;
 if(req.method!=='GET'||!urls.includes(req.url))return;
 e.respondWith((async()=>{
   const cache=await caches.open(cacheKey);
   const existing=await cache.match(req);
   if(existing)return existing;
   try{
     const response=await fetch(req);
     if(!response.redirected&&response.status===200&&response.type==='basic')await cache.put(req,response.clone()).catch(()=>{});
     return response;
   }catch(err){
     const found=await cache.match(req);if(found)return found;
     throw err;
   }
 })());
});

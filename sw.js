'use strict';
const build='1ba5c3828c839782';
const scope=self.registration.scope;
const prefix='qingji-'+scope+'-';
const cacheKey=prefix+build;
const assets=['index.html','app.webmanifest','main.css','icons.js','ledger.js','storage.js','supabase.js','cloud.js','app.js','entry.js','scan.js','manage.js','mark.svg','icon192.png','icon512.png','lake.webp','engine.js','credits.txt','qr-lib.js'];
const absolute=file=>new URL(file,scope).href;
const versioned=file=>absolute(file)+'?v='+build;
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheKey);
  // Stage a complete release before switching. The old worker remains active on failure.
  const index=await fetch(versioned('index.html'),{cache:'no-store'});
  if(!index.ok||!((await index.clone().text()).includes('name="qingji-build" content="'+build+'"')))throw Error('Incomplete release');
  await cache.put(absolute('index.html'),index);
  await Promise.all(assets.slice(1).map(async file=>{
    const response=await fetch(versioned(file),{cache:'no-store'});
    if(!response.ok||response.redirected)throw Error('Asset unavailable');
    await cache.put(absolute(file),response);
  }));
  await self.skipWaiting();
})()));
self.addEventListener('message',e=>{
  if(e.data==='qingji:build'&&e.ports[0])e.ports[0].postMessage(build);
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  const obsolete=keys.filter(k=>k.startsWith(prefix)&&k!==cacheKey);
  const legacy=obsolete.length&&(await Promise.all(obsolete.map(async k=>{
    const old=await (await caches.open(k)).match(absolute('index.html'));
    return old&&!(await old.text()).includes('name="qingji-build"');
  }))).some(Boolean);
  await self.clients.claim();
  await Promise.all(obsolete.map(k=>caches.delete(k)));
  // Older pages only display a toast. Migrate a foreground legacy start page once.
  if(!legacy)return;
  const windows=await self.clients.matchAll({type:'window'});
  await Promise.all(windows.map(async client=>{
    if(client.url!==scope||client.visibilityState!=='visible'||client.frameType!=='top-level')return;
    const supported=await new Promise(resolve=>{
      const ch=new MessageChannel();
      ch.port1.onmessage=()=>resolve(true);
      client.postMessage('qingji:can-update',[ch.port2]);
      setTimeout(()=>resolve(false),1200);
    });
    if(supported)return;
    const current=await self.clients.get(client.id);
    if(current&&current.url===scope&&current.visibilityState==='visible')current.navigate(scope).catch(()=>{});
  }));
})()));
self.addEventListener('fetch',event=>{
  const r=event.request;
  if(r.method!=='GET'||!r.url.startsWith(scope))return;
  const url=new URL(r.url);
  const file=url.pathname.slice(new URL(scope).pathname.length)||'index.html';
  if(!assets.includes(file))return;
  if(url.searchParams.has('v')&&url.searchParams.get('v')!==build)return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheKey);
    return await cache.match(absolute(file))||fetch(r);
  })());
});

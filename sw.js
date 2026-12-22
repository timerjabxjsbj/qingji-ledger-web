'use strict';
const build='e2520aa7bc3cfa7f';
const scope=self.registration.scope;
const prefix='qingji-'+scope+'-';
const cacheKey=prefix+build;
const assets=['index.html','app.webmanifest','main.css','icons.js','ledger.js','storage.js','supabase.js','cloud.js','app.js','entry.js','scan.js','manage.js','mark.svg','icon192.png','icon512.png','lake.webp','engine.js','credits.txt','qr-lib.js'];
const absolute=file=>new URL(file,scope).href;
const versioned=file=>absolute(file)+'?v='+build;
const hashes={"app.webmanifest":"39fa75368d1a6a84e26101ff2829f81e848809160b924a54797484e1fc63ff6f","main.css":"7fc154a0fdd815ae3cdd6b0dcbf1223c15423d82e633d2c4210d0fba10a1b495","icons.js":"cbc48adca96fa173e4ea9f1374fd0d2b01c82adedfd16aa496b317ce01e44a58","qr-lib.js":"18ae399f81182bc9de916e9c77b195df20cc58d6f2d55a62b085a299f1bf1780","ledger.js":"e2fbad5760f8cf34d524b41ed44ecf389c5d69072ed26c3155460fd3351187ed","storage.js":"df97a0499a7ab7a0b04d74f328734524cc8927a3adb70cac02a2065b619d2a34","supabase.js":"cd6b2c20154d569a06b18f3e73493db0e2d59b2ae44dd8317a046a8613ca5246","cloud.js":"1561e278888507f17a62c3277408d066b6a835411f41d1b757b265fe65d04eec","app.js":"683b76075a257a76478969e5957625d6c6488877e45264e0a4ab8aea5f692247","entry.js":"3bdba31fcd36a4f048bbd4ad69b2c375d67e7235e799cdbc2cadbb0eb50f95db","scan.js":"f0c9ae050e853376edb7dc506471e5d793fadbc9be9692ea42209ed59c3d3a43","manage.js":"59b947c8daa475cbcabd29f79d2eda867deca9a8c65750c4689d64068577f502","mark.svg":"fb01911d3af2214b15fe9cea5844a70e16b22288aa5f94cd3806bfd6a8bad8a0","icon192.png":"b76e125090a46da9f3f1d31384f774f00228e11ad4fad02d0d8b27592898e22f","icon512.png":"c35013e128943d9f67c455ae17d156354979cfae8ce6f4f8d4cbd80fc0f7cd3b","lake.webp":"be269e09161fb2ea257d9953933feec3f6816fdf4b07274e40c7142b3c2917b4","engine.js":"608d29811d6682dba208d227697f1b18d2daa9ac58d3d376aacdba457481fc03","credits.txt":"997828f5d53dc9c8c64c5377bcd95612ec531b4027fc3171313fd2e5c91d8074"};
async function matches(response,file){
  if(!response?.ok||response.redirected)return false;
  const digest=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')===hashes[file];
}
async function stage(cache,file,allowNetwork=true){
  const path=absolute(file);
  const existing=await caches.match(path);
  if(await matches(existing,file)){
    await cache.put(path,existing);
    return;
  }
  if(!allowNetwork)return;
  const response=await fetch(versioned(file),{cache:'no-store'});
  if(!await matches(response,file))throw Error('Invalid asset '+file);
  await cache.put(path,response);
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheKey);
  // Stage a complete release before switching. The old worker remains active on failure.
  const index=await fetch(versioned('index.html'),{cache:'no-store'});
  if(!index.ok||!((await index.clone().text()).includes('name="qingji-build" content="'+build+'"')))throw Error('Incomplete release');
  await cache.put(absolute('index.html'),index);
  await Promise.all(assets.slice(1).map(file=>file==='engine.js'?
    stage(cache,file,false).catch(()=>{}):stage(cache,file)));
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
  if(file==='index.html'&&r.mode==='navigate'&&!url.searchParams.has('v')){
    event.respondWith((async()=>{
      const saved=await caches.match(absolute(file),{cacheName:cacheKey});
      try{
        const abort=new AbortController();
        const timer=setTimeout(()=>abort.abort(),3500);
        try{
          const response=await fetch(versioned(file)+'&open='+Date.now(),{cache:'no-store',signal:abort.signal});
          if(response.ok&&!response.redirected&&(await response.clone().text()).includes('name="qingji-build"'))return response;
        }finally{clearTimeout(timer)}
      }catch(_){}
      return saved||fetch(r);
    })());
    return;
  }
  event.respondWith((async()=>{
    const cache=await caches.open(cacheKey);
    const saved=await cache.match(absolute(file));
    if(saved)return saved;
    if(file==='engine.js'){
      await stage(cache,file);
      return cache.match(absolute(file));
    }
    return fetch(r);
  })());
});

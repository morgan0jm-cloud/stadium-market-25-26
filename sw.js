const CACHE='cardvault-shell-v163';
const CORE=['./','./index.html','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png','./assets/css/cardvault.css?v=144','./assets/js/catalog-data.js','./assets/js/data-safety.js','./assets/js/app.js','./assets/js/collection-repair.js','./assets/js/quick-add.js','./assets/js/tools-ui.js','./assets/js/folders.js','./assets/js/collection-ui.js','./assets/js/card-modal-ui.js','./assets/js/views-ui.js','./assets/js/explore-ui.js','./assets/js/price-history-ui.js','./assets/js/install.js','./assets/js/cloud-sync.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>(k.startsWith('stadium-market-shell-')||k.startsWith('cardvault-shell-'))&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const req=e.request;
 if(req.method!=='GET')return;
 const url=new URL(req.url);
 if(url.origin===location.origin){
  const navigation=req.mode==='navigate'||url.pathname.endsWith('/index.html')||url.pathname.endsWith('/');
  if(navigation){
   e.respondWith(fetch(req).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy))}return res}).catch(()=>caches.match(req).then(hit=>hit||caches.match('./index.html'))));
  }else{
   e.respondWith(fetch(req).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy))}return res}).catch(()=>caches.match(req)));
  }
 }else if(url.hostname==='cdn.jsdelivr.net'&&url.pathname.includes('/@supabase/supabase-js@2.49.1/')){
  e.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy))}return res})));
 }else if(url.hostname.includes('cdn.shopify.com')){
  e.respondWith(fetch(req).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy))}return res}).catch(()=>caches.match(req)));
 }
});

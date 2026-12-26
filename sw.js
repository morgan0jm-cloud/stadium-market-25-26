const CACHE='cardvault-shell-v175';
const CORE=['./','./index.html','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png','./assets/css/cardvault.css?v=150','./assets/js/catalog-data.js','./assets/js/data-safety.js','./assets/js/app.js','./assets/js/card-market.js','./assets/js/cardmarket-images.js','./assets/js/price-finder.js','./assets/js/collection-repair.js','./assets/js/quick-add.js','./assets/js/tools-ui.js','./assets/js/folders.js','./assets/js/collection-picker.js','./assets/js/fx.js','./assets/js/review-queue.js','./assets/js/wanted.js','./assets/vendor/supabase-js-2.49.1.js','./assets/js/collection-ui.js','./assets/js/card-modal-ui.js','./assets/js/views-ui.js','./assets/js/explore-ui.js','./assets/js/price-history-ui.js','./assets/js/install.js','./assets/js/cloud-sync.js'];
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
 }else if(url.hostname.includes('cdn.shopify.com')){
  e.respondWith(fetch(req).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy))}return res}).catch(()=>caches.match(req)));
 }
});

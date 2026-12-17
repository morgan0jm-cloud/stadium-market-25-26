// CardVault · protección de datos locales.
// Se carga ANTES de app.js para capturar el inventario tal y como estaba al abrir la app,
// antes de cualquier migración. Nunca modifica ni borra las claves del inventario.
(function(){
 'use strict';
 const DATA_KEYS=['sc_multi_collection_state_v1','sc_active_collection_id','sc_collection_items','sc_prices','sc_favs','sc_sales','sc_watch','cardvault_personal_market_refs','cardvault_graded_market_refs'];
 const DB_NAME='cardvault-recovery',STORE='snapshots',MAX_SNAPSHOTS=10;
 const STATE_KEY='sc_multi_collection_state_v1';

 function readRaw(){const raw={};for(const k of DATA_KEYS){try{const v=localStorage.getItem(k);if(v!==null)raw[k]=v}catch(e){}}return raw}
 function hasInventory(raw){
  const parse=v=>{try{return JSON.parse(v)}catch(e){return null}};
  const store=parse(raw[STATE_KEY]);
  if(store&&typeof store==='object'&&Object.values(store).some(s=>s&&((Array.isArray(s.collectionItems)&&s.collectionItems.length)||(s.prices&&Object.keys(s.prices).length)||(Array.isArray(s.favs)&&s.favs.length)||(s.sales&&Object.keys(s.sales).length))))return true;
  const items=parse(raw.sc_collection_items),prices=parse(raw.sc_prices),sales=parse(raw.sc_sales);
  return (Array.isArray(items)&&items.length>0)||(prices&&Object.keys(prices).length>0)||(sales&&Object.keys(sales).length>0);
 }
 function fingerprint(raw){return DATA_KEYS.map(k=>k+'='+(raw[k]??'')).join('\u0001')}

 function openDb(){return new Promise((resolve,reject)=>{if(!('indexedDB' in window)){reject(new Error('IndexedDB no disponible'));return}const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'id'})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
 async function listSnapshots(){const db=await openDb();try{return await new Promise((resolve,reject)=>{const req=db.transaction(STORE,'readonly').objectStore(STORE).getAll();req.onsuccess=()=>resolve((req.result||[]).sort((a,b)=>b.at.localeCompare(a.at)));req.onerror=()=>reject(req.error)})}finally{db.close()}}
 async function writeSnapshot(snap){
  const existing=await listSnapshots();
  if(existing[0]&&existing[0].fingerprint===snap.fingerprint)return existing[0];
  const db=await openDb();
  try{
   await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');const os=tx.objectStore(STORE);os.put(snap);existing.slice(MAX_SNAPSHOTS-1).forEach(old=>os.delete(old.id));tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)});
  }finally{db.close()}
  return snap;
 }
 // La captura es síncrona (refleja el estado exacto en este instante); la escritura es asíncrona.
 function snapshot(reason){
  const raw=readRaw();
  if(!hasInventory(raw))return Promise.resolve(null);
  const at=new Date().toISOString();
  const snap={id:at+'-'+Math.random().toString(36).slice(2,8),at,reason:String(reason||'manual'),fingerprint:fingerprint(raw),bytes:Object.values(raw).reduce((n,v)=>n+v.length,0),raw};
  return writeSnapshot(snap).catch(e=>{console.warn('CardVault: no se pudo guardar el punto de recuperación',e);return null});
 }
 // Igual que snapshot, pero dice si el punto de recuperación quedó guardado (ok=false solo si había inventario y falló).
 async function snapshotChecked(reason){
  const raw=readRaw();
  if(!hasInventory(raw))return {ok:true,snap:null,empty:true};
  const at=new Date().toISOString();
  const snap={id:at+'-'+Math.random().toString(36).slice(2,8),at,reason:String(reason||'manual'),fingerprint:fingerprint(raw),bytes:Object.values(raw).reduce((n,v)=>n+v.length,0),raw};
  try{return {ok:true,snap:await writeSnapshot(snap)}}catch(e){console.warn('CardVault: no se pudo guardar el punto de recuperación',e);return {ok:false,error:e}}
 }
 function backupPayload(snap){
  const parse=(k,fallback,check)=>{try{const v=JSON.parse(snap.raw[k]);return check(v)?v:fallback}catch(e){return fallback}};
  const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  const payload={app:'CardVault · The Collector Hub',version:4,
   prices:parse('sc_prices',{},isObj),favs:parse('sc_favs',[],Array.isArray),sales:parse('sc_sales',{},isObj),watch:parse('sc_watch',{},isObj),collectionItems:parse('sc_collection_items',[],Array.isArray),
   personalMarketRefs:parse('cardvault_personal_market_refs',[],Array.isArray),gradedMarketRefs:parse('cardvault_graded_market_refs',[],Array.isArray),
   exported_at:snap.at,recovery_point:{at:snap.at,reason:snap.reason}};
  const store=parse(STATE_KEY,null,isObj);
  if(store){payload.collectionStateStore=store;payload.activeCollectionId=snap.raw.sc_active_collection_id||undefined}
  return payload;
 }
 async function downloadSnapshot(id){
  const snap=(await listSnapshots()).find(s=>s.id===id);if(!snap){alert('No se encuentra ese punto de recuperación.');return}
  const blob=new Blob([JSON.stringify(backupPayload(snap),null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='cardvault-recuperacion-'+snap.at.slice(0,19).replace(/[:T]/g,'-')+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function countCopies(snap){
  const sum=items=>Array.isArray(items)?items.reduce((m,x)=>m+(Number(x?.qty)||0),0):0;
  let fromStore=0,flat=0;
  try{const store=JSON.parse(snap.raw[STATE_KEY]||'null');if(store&&typeof store==='object')fromStore=Object.values(store).reduce((n,s)=>n+sum(s?.collectionItems),0)}catch(e){}
  try{flat=sum(JSON.parse(snap.raw.sc_collection_items||'[]'))}catch(e){}
  return Math.max(fromStore,flat);
 }
 async function renderRecoveryList(){
  const box=document.getElementById('recoveryList');if(!box)return;
  const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  try{
   const list=await listSnapshots();
   if(!list.length){box.innerHTML='<p class="source">Todavía no hay puntos de recuperación en este dispositivo.</p>';return}
   box.innerHTML=list.map(s=>'<div class="recovery-row"><span><b>'+esc(new Date(s.at).toLocaleString('es-ES'))+'</b><small class="source"> · '+esc(s.reason)+' · '+countCopies(s)+' copias</small></span><button type="button" class="btn" data-recovery-id="'+esc(s.id)+'">Descargar</button></div>').join('');
   box.querySelectorAll('[data-recovery-id]').forEach(b=>b.addEventListener('click',()=>downloadSnapshot(b.getAttribute('data-recovery-id'))));
  }catch(e){box.innerHTML='<p class="source">Este navegador no permite guardar puntos de recuperación ('+esc(e.message)+'). Usa «Backup JSON» con frecuencia.</p>'}
 }

 // Sincroniza el estado en memoria cuando otra pestaña o la PWA guardan cambios,
 // para que esta pestaña no sobrescriba después el inventario con datos antiguos.
 window.addEventListener('storage',e=>{
  if(e.key!==STATE_KEY||e.storageArea!==localStorage||!e.newValue)return;
  try{
   const next=JSON.parse(e.newValue);if(!next||typeof next!=='object'||Array.isArray(next))return;
   if(typeof collectionStateStore==='undefined')return;
   collectionStateStore=next;
   const s=next[activeCollectionId];
   if(s&&typeof s==='object'){
    prices=s.prices&&typeof s.prices==='object'?s.prices:{};favs=Array.isArray(s.favs)?s.favs:[];sales=s.sales&&typeof s.sales==='object'?s.sales:{};watch=s.watch&&typeof s.watch==='object'?s.watch:{};collectionItems=Array.isArray(s.collectionItems)?s.collectionItems:[];
   }
   for(const fn of ['stats','render','renderFavs','renderRadar','renderCollection']){try{typeof window[fn]==='function'&&window[fn]()}catch(err){console.warn('CardVault sync '+fn,err)}}
  }catch(err){console.warn('CardVault: no se pudo sincronizar entre pestañas',err)}
 });

 // Pide al navegador que no borre el almacenamiento local por falta de espacio (sin coste ni permisos especiales).
 try{navigator.storage?.persist?.().then(granted=>{window.cardVaultStoragePersisted=!!granted}).catch(()=>{})}catch(e){}

 // Copia de seguridad pendiente: compara el inventario actual con el de la última copia (archivo o nube).
 const BACKUP_KEY='cardvault_last_backup_v1';
 function inventoryFingerprint(){const raw=readRaw();return hasInventory(raw)?String((raw[STATE_KEY]||'')+'\u0001'+(raw.sc_collection_items||'')).length+':'+hash((raw[STATE_KEY]||'')+(raw.sc_collection_items||'')):''}
 function hash(str){let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)}
 function markBackup(kind){try{localStorage.setItem(BACKUP_KEY,JSON.stringify({at:new Date().toISOString(),kind:String(kind||''),fp:inventoryFingerprint()}))}catch(e){}}
 function backupStatus(){const fp=inventoryFingerprint();if(!fp)return {needed:false};let last=null;try{last=JSON.parse(localStorage.getItem(BACKUP_KEY)||'null')}catch(e){}return {needed:!last||last.fp!==fp,last}}
 function storageWritable(){try{const k='cardvault_write_test';localStorage.setItem(k,'1');localStorage.removeItem(k);return true}catch(e){return false}}
 window.CardVaultSafety={snapshot,snapshotChecked,listSnapshots,downloadSnapshot,renderRecoveryList,backupPayload,DATA_KEYS,markBackup,backupStatus,storageWritable};
 window.cardVaultBootSnapshot=snapshot('al abrir la app');
})();

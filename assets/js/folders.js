// CardVault · Carpetas de la colección.
// El nombre de la carpeta se guarda en la propia copia (item.folder): entra en backups y sincronización
// sin claves nuevas. Una copia está en una carpeta o en ninguna. Borrar una carpeta no borra copias.
(function(){
 'use strict';
 const NONE='__none__';
 let filter='';try{filter=sessionStorage.getItem('cv:folder')||''}catch(e){}
 const clean=s=>String(s||'').replace(/\s+/g,' ').trim().slice(0,40);
 const money=v=>Number(v||0).toLocaleString('es-ES',{style:'currency',currency:'EUR',maximumFractionDigits:2});

 function allItems(){
  if(typeof saveCollectionState==='function')saveCollectionState();
  return Object.entries(collectionStateStore||{}).flatMap(([cid,st])=>(Array.isArray(st?.collectionItems)?st.collectionItems:[]).map(item=>({cid,item})));
 }
 function live(x){return x.item.saleStatus!=='Vendida'&&Number(x.item.qty||0)>0}
 function list(){
  const m=new Map();
  allItems().filter(live).forEach(({item})=>{const f=clean(item.folder);if(!f)return;const r=m.get(f)||{name:f,copies:0,value:0,cost:0,valued:0};const q=Number(item.qty||0);r.copies+=q;r.cost+=q*Number(item.unitCost||0);if(Number(item.marketValue)>0){r.value+=q*Number(item.marketValue);r.valued+=q}m.set(f,r)});
  return [...m.values()].sort((a,b)=>a.name.localeCompare(b.name,'es'));
 }
 function names(){return list().map(f=>f.name)}
 function matches(item){if(!filter)return true;const f=clean(item.folder);return filter===NONE?!f:f===filter}
 function setFilter(v){filter=v||'';try{sessionStorage.setItem('cv:folder',filter)}catch(e){}if(typeof renderCollection==='function')renderCollection()}
 function save(){if(typeof restoreCollectionState==='function')restoreCollectionState(activeCollectionId);else if(typeof persist==='function')persist()}

 function setItemFolder(cid,id,name){
  const st=collectionStateStore?.[cid];const item=st?.collectionItems?.find(x=>x.id===id);if(!item)return false;
  const f=clean(name);if(f)item.folder=f;else delete item.folder;
  save();return true;
 }
 function rename(oldName,newName){
  const o=clean(oldName),n=clean(newName);if(!o||!n||o===n)return 0;let c=0;
  allItems().forEach(({item})=>{if(clean(item.folder)===o){item.folder=n;c++}});
  save();if(filter===o)filter=n;try{sessionStorage.setItem('cv:folder',filter)}catch(e){}
  return c;
 }
 function remove(name){
  const o=clean(name);let c=0;
  allItems().forEach(({item})=>{if(clean(item.folder)===o){delete item.folder;c++}});
  save();if(filter===o)setFilter('');
  return c;
 }
 function askNew(){const n=clean(prompt('Nombre de la carpeta nueva (por ejemplo: Real Madrid, Para vender, PC):')||'');return n||null}

 function render(){
  const host=document.getElementById('cvFolders');if(!host)return;
  const fl=list();
  if(filter&&filter!==NONE&&!fl.some(f=>f.name===filter))filter='';
  const none=allItems().filter(live).filter(({item})=>!clean(item.folder)).reduce((n,{item})=>n+Number(item.qty||0),0);
  const chip=(val,label,count,on)=>`<button type="button" class="cv-folder-chip${on?' on':''}" data-folder="${esc(val)}" aria-pressed="${on}">${esc(label)}${count!=null?' <small>'+count+'</small>':''}</button>`;
  const cur=fl.find(f=>f.name===filter);
  host.innerHTML=`<div class="cv-folder-bar" role="toolbar" aria-label="Carpetas">${chip('','Todas',null,!filter)}${fl.map(f=>chip(f.name,'▤ '+f.name,f.copies,filter===f.name)).join('')}${fl.length?chip(NONE,'Sin carpeta',none,filter===NONE):''}<button type="button" class="cv-folder-chip cv-folder-new" data-folder-new>+ Carpeta</button></div>
  ${cur?`<div class="cv-folder-info"><span><b>${esc(cur.name)}</b> · ${cur.copies} copia(s) · coste ${money(cur.cost)}${cur.valued?' · valor '+money(cur.value)+(cur.valued<cur.copies?' ('+cur.valued+' valoradas)':''):''}</span><span><button type="button" class="btn" data-folder-rename>Renombrar</button><button type="button" class="btn cv-danger" data-folder-delete>Quitar carpeta</button></span></div>`:''}
  ${!fl.length?'<p class="source cv-folder-hint">Crea carpetas para agrupar tus copias (por equipo, para vender, PC…). Se asignan desde la hoja de cada carta.</p>':''}`;
  host.querySelectorAll('[data-folder]').forEach(b=>b.addEventListener('click',()=>setFilter(b.getAttribute('data-folder'))));
  host.querySelector('[data-folder-new]')?.addEventListener('click',()=>{const n=askNew();if(!n)return;alert('Carpeta «'+n+'» lista. Ahora abre una carta de tu colección y elige esta carpeta en sus copias.');pending.add(n);render()});
  host.querySelector('[data-folder-rename]')?.addEventListener('click',()=>{const n=clean(prompt('Nuevo nombre para «'+cur.name+'»:',cur.name)||'');if(!n||n===cur.name)return;rename(cur.name,n);renderCollection()});
  host.querySelector('[data-folder-delete]')?.addEventListener('click',()=>{if(!confirm('¿Quitar la carpeta «'+cur.name+'»? Las '+cur.copies+' copia(s) se quedan en tu colección, solo dejan de estar en esta carpeta.'))return;remove(cur.name);renderCollection()});
 }
 // Carpetas creadas en esta sesión que aún no tienen copias (para poder elegirlas en la hoja).
 const pending=new Set();
 function optionsFor(current){
  const all=[...new Set([...names(),...pending])].sort((a,b)=>a.localeCompare(b,'es'));
  const cur=clean(current);if(cur&&!all.includes(cur))all.push(cur);
  return `<option value="">Sin carpeta</option>${all.map(n=>`<option value="${esc(n)}"${n===cur?' selected':''}>${esc(n)}</option>`).join('')}<option value="__new__">+ Nueva carpeta…</option>`;
 }
 function bindSheet(root,cid){
  root.querySelectorAll('[data-cv-folder]').forEach(sel=>sel.addEventListener('change',()=>{
   const id=decodeURIComponent(sel.getAttribute('data-cv-folder'));let v=sel.value;
   if(v==='__new__'){const n=askNew();if(!n){sel.value=clean(collectionStateStore?.[cid]?.collectionItems?.find(x=>x.id===id)?.folder);return}v=n}
   setItemFolder(cid,id,v);pending.delete(v);
   if(typeof renderCollection==='function')renderCollection();
  }));
 }
 window.cvFolders={list,names,matches,render,setFilter,setItemFolder,rename,remove,optionsFor,bindSheet,get filter(){return filter},NONE};
})();

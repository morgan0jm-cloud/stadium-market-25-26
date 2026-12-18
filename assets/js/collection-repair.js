// CardVault · copias guardadas en una colección donde su carta no existe.
// Detecta cada copia cuya carta no está en el checklist de su colección y busca en el catálogo
// (solo lectura) la única colección donde existe esa misma carta con ese mismo paralelo.
// Nada se mueve sin que el usuario lo confirme; antes se guarda un punto de recuperación.
(function(){
 'use strict';
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
 const state={status:'idle',moves:[],unresolved:[],undo:null,lastMoved:0,error:''};
 let auditPromise=null;

 function sb(path){
  const headers={apikey:SUPABASE_PUBLISHABLE_KEY,'Accept-Profile':'stadium_market'};
  return fetch(SUPABASE_URL+'/rest/v1/'+path,{headers}).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json()});
 }
 function loadedCollections(){return new Set((typeof allCollectionCards!=='undefined'?allCollectionCards:[]).map(c=>c.collectionId))}
 function cardExists(collectionId,cardKey){
  if(allCollectionCards.some(c=>c.collectionId===collectionId&&key(c)===cardKey))return true;
  return collectionId===activeCollectionId&&Array.isArray(cards)&&cards.some(c=>key(c)===cardKey);
 }
 function colName(id){return collectionCatalog.find(c=>c.id===id)?.name||'Colección desconocida'}
 function parseKey(k){const p=String(k||'').split('|');return {section:p[0]||'',code:p[1]||'',name:p.slice(2).join('|')}}

 // Copias cuya carta no está en el checklist de su colección (solo colecciones cuyo checklist se ha cargado).
 function orphans(){
  if(typeof saveCollectionState==='function')saveCollectionState();
  const loaded=loadedCollections();
  const out=[];
  Object.entries(collectionStateStore||{}).forEach(([collectionId,st])=>{
   if(!loaded.has(collectionId))return;
   (Array.isArray(st?.collectionItems)?st.collectionItems:[]).forEach(item=>{
    if(item&&typeof item.cardKey==='string'&&!cardExists(collectionId,item.cardKey))out.push({collectionId,item});
   });
  });
  return out;
 }

 async function findTarget(o){
  const {item,collectionId}=o;const k=parseKey(item.cardKey);
  const variantWanted=norm(item.variant||'Base');
  const toTarget=(card,variant)=>({collectionId:card.collection_id,cardKey:(card.subset||'Base')+'|'+card.card_number+'|'+card.player_name,variantId:variant?.id||null,variantName:variant?.variant_name||item.variant||'Base'});
  // 1) La copia ya guarda el id exacto del paralelo: es inequívoco.
  if(item.variantId){
   const v=(await sb('card_variants?id=eq.'+encodeURIComponent(item.variantId)+'&select=id,card_id,variant_name'))[0];
   if(v){
    const c=(await sb('cards?id=eq.'+encodeURIComponent(v.card_id)+'&select=id,collection_id,card_number,player_name,subset'))[0];
    if(c&&norm(c.player_name)===norm(k.name)&&String(c.card_number)===k.code&&collectionCatalog.some(x=>x.id===c.collection_id))return {target:toTarget(c,v)};
   }
  }
  // 2) Mismo jugador y número; sección y paralelo idénticos. Solo vale si hay exactamente una carta así.
  const rows=await sb('cards?player_name=eq.'+encodeURIComponent(k.name)+'&card_number=eq.'+encodeURIComponent(k.code)+'&select=id,collection_id,card_number,player_name,subset&limit=200');
  const inCatalog=rows.filter(c=>collectionCatalog.some(x=>x.id===c.collection_id)&&!(c.collection_id===collectionId&&(c.subset||'Base')+'|'+c.card_number+'|'+c.player_name===item.cardKey));
  if(!inCatalog.length)return {reason:'No existe ninguna carta '+k.name+' #'+k.code+' en el catálogo.'};
  const ids=inCatalog.map(c=>c.id);
  const variants=ids.length?await sb('card_variants?card_id=in.('+ids.join(',')+')&select=id,card_id,variant_name&limit=2000'):[];
  const matches=[];
  inCatalog.forEach(c=>{
   if(norm(c.subset||'Base')!==norm(k.section))return;
   const vs=variants.filter(v=>v.card_id===c.id);
   const v=vs.find(v=>norm(v.variant_name)===variantWanted);
   if(v)matches.push({c,v});
   else if(variantWanted==='base'&&!vs.length)matches.push({c,v:null});
  });
  if(matches.length===1)return {target:toTarget(matches[0].c,matches[0].v)};
  // Si hay varias, solo se acepta la de la misma colección.
  const same=matches.filter(m=>m.c.collection_id===collectionId);
  if(same.length===1)return {target:toTarget(same[0].c,same[0].v)};
  if(matches.length>1)return {reason:'Esa carta y ese paralelo existen en '+matches.length+' colecciones: '+[...new Set(matches.map(m=>colName(m.c.collection_id)))].join(', ')+'.'};
  return {reason:'Ninguna colección tiene '+k.name+' #'+k.code+' ('+k.section+') con el paralelo «'+(item.variant||'Base')+'».'};
 }

 async function audit(){
  const list=orphans();
  state.moves=[];state.unresolved=[];
  for(const o of list){
   try{const r=await findTarget(o);if(r.target)state.moves.push({...o,target:r.target});else state.unresolved.push({...o,reason:r.reason})}
   catch(e){state.unresolved.push({...o,reason:'No se ha podido consultar el catálogo ('+e.message+').'})}
  }
  state.status='done';
  return state;
 }
 function check(force){
  if(!navigator.onLine&&!force)return Promise.resolve(state);
  if(!loadedCollections().size)return Promise.resolve(state);
  if(auditPromise&&!force)return auditPromise;
  state.status='checking';
  auditPromise=audit().catch(e=>{state.status='error';state.error=e.message;return state}).finally(()=>{render();try{if(typeof refreshCollectionGroupSheet==='function')refreshCollectionGroupSheet()}catch(e){}});
  return auditPromise;
 }

 function describe(m){const k=parseKey(m.item.cardKey);return k.name+' #'+k.code+' · '+(m.item.variant||'Base')}

 async function apply(){
  if(!state.moves.length)return;
  const lines=state.moves.map(m=>'• '+describe(m)+'\n   '+colName(m.collectionId)+' → '+colName(m.target.collectionId)+(m.target.cardKey!==m.item.cardKey?' ('+parseKey(m.target.cardKey).section+' #'+parseKey(m.target.cardKey).code+')':''));
  if(!confirm('Se van a recolocar '+state.moves.length+' copia(s) en la colección donde existe su carta. Se conservan precio, fecha, numeración, notas y estado.\n\n'+lines.join('\n')+'\n\nAntes se guarda un punto de recuperación. ¿Continuar?'))return;
  const safety=window.CardVaultSafety;
  if(safety?.snapshotChecked){const s=await safety.snapshotChecked('antes de recolocar copias');if(!s.ok){alert('No se ha podido guardar el punto de recuperación. No se ha movido nada.');return}}
  saveCollectionState();
  const before=JSON.stringify(collectionStateStore);
  const at=new Date().toISOString();
  let moved=0;
  for(const m of state.moves){
   const src=collectionStateStore[m.collectionId];if(!src||!Array.isArray(src.collectionItems))continue;
   const idx=src.collectionItems.findIndex(x=>x.id===m.item.id);if(idx<0)continue;
   const dst=collectionStateStore[m.target.collectionId]||(collectionStateStore[m.target.collectionId]={prices:{},favs:[],sales:{},watch:{},collectionItems:[]});
   if(!Array.isArray(dst.collectionItems))dst.collectionItems=[];
   const item=src.collectionItems[idx];
   if(dst.collectionItems.some(x=>x.id===item.id||(item.importId&&x.importId===item.importId)))continue; // ya está allí: no duplicar
   const movedItem={...item,cardKey:m.target.cardKey,variant:m.target.variantName||item.variant,variantId:m.target.variantId||item.variantId||null,relocatedFrom:{collectionId:m.collectionId,cardKey:item.cardKey,at}};
   src.collectionItems.splice(idx,1);
   dst.collectionItems.push(movedItem);
   // Valoraciones y favoritos de esa carta: se copian (no se borran del origen).
   const oldK=item.cardKey,newK=m.target.cardKey;
   ['prices','sales','watch'].forEach(f=>{if(src[f]&&src[f][oldK]!==undefined){dst[f]=dst[f]||{};if(dst[f][newK]===undefined)dst[f][newK]=src[f][oldK]}});
   if(Array.isArray(src.favs)&&src.favs.includes(oldK)){dst.favs=Array.isArray(dst.favs)?dst.favs:[];if(!dst.favs.includes(newK))dst.favs.push(newK)}
   moved++;
  }
  if(!moved){alert('No había nada que mover.');return}
  restoreCollectionState(activeCollectionId);
  state.undo=before;state.lastMoved=moved;
  await loadGlobalCollectionCards();
  renderCollection();
  await check(true);
 }

 function undo(){
  if(!state.undo)return;
  if(!confirm('¿Deshacer la recolocación y dejar las copias como estaban?'))return;
  const restored=JSON.parse(state.undo);
  Object.keys(collectionStateStore).forEach(k=>delete collectionStateStore[k]);
  Object.assign(collectionStateStore,restored);
  restoreCollectionState(activeCollectionId);
  state.undo=null;state.lastMoved=0;
  renderCollection();
  check(true);
 }

 function render(){
  const host=document.getElementById('cvRelocateNotice');if(!host)return;
  const parts=[];
  if(state.lastMoved&&state.undo)parts.push('<div class="cv-nag" role="status"><span>Recolocadas '+state.lastMoved+' copia(s) en su colección.</span><button type="button" class="cv-btn" data-cv-relocate-undo>Deshacer</button></div>');
  if(state.moves.length)parts.push('<div class="cv-nag cv-nag-alert" role="alert"><span>'+state.moves.length+' copia(s) están guardadas en una colección donde su carta no existe. Por eso no salen fotos ni se abre la ficha.</span><button type="button" class="cv-btn" data-cv-relocate>Recolocar</button></div>');
  if(state.unresolved.length)parts.push('<div class="cv-nag" role="note"><span>'+state.unresolved.length+' copia(s) no coinciden con ninguna carta del catálogo y se dejan como están: '+state.unresolved.map(u=>esc(describe(u))).join('; ')+'.</span></div>');
  host.innerHTML=parts.join('');host.hidden=!parts.length;
  host.querySelector('[data-cv-relocate]')?.addEventListener('click',()=>apply().catch(e=>alert('No se ha movido nada: '+e.message)));
  host.querySelector('[data-cv-relocate-undo]')?.addEventListener('click',undo);
 }

 function infoFor(collectionId,cardKey){
  const m=state.moves.find(x=>x.collectionId===collectionId&&x.item.cardKey===cardKey);
  if(m)return {status:'move',target:m.target,targetName:colName(m.target.collectionId)};
  const u=state.unresolved.find(x=>x.collectionId===collectionId&&x.item.cardKey===cardKey);
  if(u)return {status:'unresolved',reason:u.reason};
  if(loadedCollections().has(collectionId)&&!cardExists(collectionId,cardKey))return {status:state.status==='checking'?'checking':'missing'};
  return null;
 }

 window.cvRelocation={check,apply,undo,render,infoFor,orphans,cardExists,state};
})();

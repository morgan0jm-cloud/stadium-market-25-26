// Si el navegador no deja guardar (almacenamiento lleno o bloqueado), se avisa de forma visible en lugar de perder cambios en silencio.
function cvStorageFailed(e){console.error('No se pudo guardar en el dispositivo',e);let b=document.getElementById('cvStorageAlert');if(!b){b=document.createElement('div');b.id='cvStorageAlert';b.className='box cv-corrupt-banner';b.setAttribute('role','alert');document.querySelector('main.wrap')?.prepend(b)}b.innerHTML='<b>No se ha podido guardar el último cambio en este dispositivo</b><p class="source">El almacenamiento del navegador está lleno o bloqueado. No cierres la app: exporta ahora una copia de seguridad desde Más › Datos / exportar y libera espacio.</p>';b.scrollIntoView?.({block:'start'})}
function cvNotice(id,title,text,actions,opts){let b=document.getElementById(id);if(!title){b?.remove();return}const compact=!!(opts&&opts.compact);if(!b){b=document.createElement('div');b.id=id;b.setAttribute('role','status');document.querySelector('main.wrap')?.prepend(b)}b.className=compact?'cv-notice-strip':'box cv-corrupt-banner';if(compact){b.title=text||'';b.innerHTML='<span class="cv-notice-strip-text">⚠ '+esc(title)+'<span class="cv-visually-hidden">. '+esc(text)+'</span></span>'+(actions||[]).map((a,i)=>'<button type="button" class="cv-notice-strip-btn" data-notice-action="'+i+'">'+esc(a.label)+'</button>').join('');(actions||[]).forEach((a,i)=>b.querySelector('[data-notice-action="'+i+'"]')?.addEventListener('click',a.run));return}b.innerHTML='<b>'+esc(title)+'</b><p class="source">'+esc(text)+'</p>'+((actions||[]).length?'<p class="cv-notice-actions">'+actions.map((a,i)=>'<button type="button" class="btn" data-notice-action="'+i+'">'+esc(a.label)+'</button>').join(' ')+'</p>':'');(actions||[]).forEach((a,i)=>b.querySelector('[data-notice-action="'+i+'"]')?.addEventListener('click',a.run))}
async function cvConfirmRecoveryPoint(reason){const r=await (window.CardVaultSafety?.snapshotChecked?.(reason)||Promise.resolve({ok:true}));if(r.ok)return true;return confirm('No se ha podido guardar el punto de recuperación de tus datos actuales en este dispositivo. Si continúas, no podrás volver atrás desde «Puntos de recuperación».\n\nRecomendado: cancela y exporta antes un «Backup JSON».\n\n¿Continuar igualmente?')}
// Lectura protegida: un dato guardado ilegible ya no deja la app en blanco. El texto original se aparta (no se borra) y se avisa.
const cvCorruptKeys=[];function cvSafeParse(k,def){const raw=localStorage.getItem(k);const fallback=JSON.parse(def);if(raw===null)return fallback;try{const v=JSON.parse(raw);if(Array.isArray(fallback)?Array.isArray(v):(v&&typeof v==='object'&&!Array.isArray(v)))return v;throw new Error('tipo inesperado')}catch(e){try{const aside='cardvault_corrupt_'+k;if(localStorage.getItem(aside)===null)localStorage.setItem(aside,raw)}catch(_){}if(!cvCorruptKeys.includes(k))cvCorruptKeys.push(k);console.error('Dato guardado ilegible:',k,e);return fallback}}
// Supabase devuelve como máximo 1.000 filas por petición: se pide por páginas y se devuelve todo junto, con la misma forma que fetch().
async function sbFetchAll(url,opts){const PAGE=1000,base=url.replace(/([?&])limit=\d+/,'$1limit='+PAGE);let all=[];for(let off=0;;off+=PAGE){if(off>=100000){console.warn('sbFetchAll: más de 100.000 filas, se corta la lectura',url);break}const r=await fetch(base+'&offset='+off,opts);if(!r.ok)return r;const rows=await r.json();if(!Array.isArray(rows))return new Response(JSON.stringify(rows),{status:r.status,headers:{'Content-Type':'application/json'}});all=all.concat(rows);if(rows.length<PAGE)break}return new Response(JSON.stringify(all),{status:200,headers:{'Content-Type':'application/json'}})}

let cards=window.CARDVAULT_DATA.cards;
let odds=window.CARDVAULT_DATA.odds;let oddsConfigurations=['Hobby','Members Only','Value Box'];let prices=cvSafeParse('sc_prices','{}'),favs=cvSafeParse('sc_favs','[]'),sales=cvSafeParse('sc_sales','{}'),watch=cvSafeParse('sc_watch','{}');let collectionItems=cvSafeParse('sc_collection_items','[]');function migrateLegacyCollection(){Object.entries(prices).forEach(([cardKey,p])=>{if(Number(p.qty)>0&&!collectionItems.some(x=>x.cardKey===cardKey&&x.legacy)){const qty=Math.max(1,parseInt(p.qty,10)||1);collectionItems.push({id:'legacy-'+encodeURIComponent(cardKey),cardKey,variant:p.variant||'Variante anterior (sin especificar)',qty,condition:p.condition||'Raw / sin graduar',unitCost:(Number(p.paid)||0)/qty,date:'',notes:'Migrado automáticamente desde la colección anterior',legacy:true})}});localStorage.setItem('sc_collection_items',JSON.stringify(collectionItems))}migrateLegacyCollection();
const marketRefs=[];let activeView='cards',page=0,pageSize=36,currentCard=null;const bulkSelected=new Set();
const LEGACY_COLLECTION_ID='9a79ed29-a28a-4ce4-9c22-684574d47ff8';const UCC_COLLECTION_ID='3e938d51-3535-47b1-ba31-fdec1c653b36';let activeCollectionId=LEGACY_COLLECTION_ID,collectionCatalog=[{id:LEGACY_COLLECTION_ID,name:'UEFA Stadium Club Chrome',season:'2025/26',brand:'Topps',product_line:'Stadium Club Chrome',cards:535,odds:290}];let allCollectionCards=[];let collectionStateStore=cvSafeParse('sc_multi_collection_state_v1','{}');
const storedActiveCollectionId=localStorage.getItem('sc_active_collection_id')||LEGACY_COLLECTION_ID;
const bootstrapState=collectionStateStore[storedActiveCollectionId]||{};
// Las claves planas (sc_*) reflejan la última colección activa. Si sus ejemplares ya están guardados en otra colección, no se copian aquí (evita duplicados).
const flatStateOwnedElsewhere=Object.entries(collectionStateStore).some(([id,state])=>id!==storedActiveCollectionId&&Array.isArray(state?.collectionItems)&&collectionItems.some(f=>state.collectionItems.some(x=>x&&f&&x.id===f.id)));
if(flatStateOwnedElsewhere){prices={};favs=[];sales={};watch={};collectionItems=[]}
collectionStateStore[storedActiveCollectionId]={
 ...bootstrapState,
 prices:Object.keys(bootstrapState.prices||{}).length?bootstrapState.prices:prices,
 favs:Array.isArray(bootstrapState.favs)&&bootstrapState.favs.length?bootstrapState.favs:favs,
 sales:Object.keys(bootstrapState.sales||{}).length?bootstrapState.sales:sales,
 watch:Object.keys(bootstrapState.watch||{}).length?bootstrapState.watch:watch,
 collectionItems:Array.isArray(bootstrapState.collectionItems)&&bootstrapState.collectionItems.length?bootstrapState.collectionItems:collectionItems
};
if(!collectionStateStore[LEGACY_COLLECTION_ID])collectionStateStore[LEGACY_COLLECTION_ID]={prices:{},favs:[],sales:{},watch:{},collectionItems:[]};
let initialCollectionStateResolved=false;
if(storedActiveCollectionId&&collectionStateStore[storedActiveCollectionId]){activeCollectionId=storedActiveCollectionId;initialCollectionStateResolved=true;}
else{
 const snapshot=JSON.stringify({prices,favs,sales,watch,collectionItems});
 const matchingState=Object.entries(collectionStateStore).find(([,state])=>JSON.stringify({prices:state.prices||{},favs:state.favs||[],sales:state.sales||{},watch:state.watch||{},collectionItems:state.collectionItems||[]})===snapshot);
 if(matchingState){activeCollectionId=matchingState[0];initialCollectionStateResolved=true;}
}
function activeCollection(){return collectionCatalog.find(x=>x.id===activeCollectionId)||collectionCatalog[0]}
function saveCollectionState(){collectionStateStore[activeCollectionId]={prices,favs,sales,watch,collectionItems};try{localStorage.setItem('sc_multi_collection_state_v1',JSON.stringify(collectionStateStore));localStorage.setItem('sc_active_collection_id',activeCollectionId)}catch(e){cvStorageFailed(e)}}
function restoreCollectionState(id){const s=collectionStateStore[id]||{};prices=s.prices&&typeof s.prices==='object'?s.prices:{};favs=Array.isArray(s.favs)?s.favs:[];sales=s.sales&&typeof s.sales==='object'?s.sales:{};watch=s.watch&&typeof s.watch==='object'?s.watch:{};collectionItems=Array.isArray(s.collectionItems)?s.collectionItems:[];if(id===LEGACY_COLLECTION_ID&&Object.keys(prices).length===0&&Object.keys(s).length===0){prices=cvSafeParse('sc_prices','{}');favs=cvSafeParse('sc_favs','[]');sales=cvSafeParse('sc_sales','{}');watch=cvSafeParse('sc_watch','{}');collectionItems=cvSafeParse('sc_collection_items','[]')}persist()}
function renderCollectionPicker(){const sel=document.getElementById('collectionSelect');if(!sel)return;if(window.cvCollectionPicker)cvCollectionPicker.render();else{sel.innerHTML=collectionCatalog.filter(c=>c.cardTotal!==0||c.id===activeCollectionId).map(c=>`<option value="${esc(c.id)}">${esc(c.name)} · ${esc(c.season||'')}</option>`).join('');sel.value=activeCollectionId}const c=activeCollection();document.getElementById('collectionContext').textContent=`${c.brand||'Topps'} · ${c.product_line||c.name} · ${c.cards??cards.length} cartas catalogadas`}
async function loadGlobalCollectionCards(){
 try{
  const headers={apikey:SUPABASE_PUBLISHABLE_KEY,'Accept-Profile':'stadium_market'};
  // Solo las colecciones con copias guardadas (y la activa): con cientos de catálogos no se descarga todo al arrancar.
  const needed=new Set([activeCollectionId]);
  Object.entries(collectionStateStore||{}).forEach(([id,st])=>{if(Array.isArray(st?.collectionItems)&&st.collectionItems.length)needed.add(id)});
  const targets=collectionCatalog.filter(col=>needed.has(col.id));
  const results=[];
  for(let i=0;i<targets.length;i+=6)results.push(...await Promise.all(targets.slice(i,i+6).map(async col=>{
   const r=await sbFetchAll(SUPABASE_URL+'/rest/v1/cards?collection_id=eq.'+col.id+'&select=id,collection_id,card_number,player_name,team_name,subset,is_rookie,is_autograph,card_type,image_url&order=subset,card_number,id&limit=5000',{headers});
   if(!r.ok)throw new Error('Catálogo global HTTP '+r.status+' · '+col.name);
   const rows=await r.json();
   col.cards=rows.length;
   return rows.map(x=>({code:String(x.card_number),name:x.player_name,team:x.team_name||'',rookie:!!x.is_rookie,autograph:!!x.is_autograph,cardType:x.card_type||'',section:x.subset||'Base',collectionId:col.id,collectionName:col.name,collectionSeason:col.season||'',dbId:x.id,image_url:x.image_url||'',variants:[]}));
  })));
  allCollectionCards=results.flat();
 }catch(error){console.warn('Catálogo global de colección incompleto; se mostrarán también registros sin ficha vinculada.',error)}
}
function globalInventoryRecords(){
 saveCollectionState();
 return Object.entries(collectionStateStore).flatMap(([collectionId,state])=>{
  const meta=collectionCatalog.find(c=>c.id===collectionId);
  return (Array.isArray(state?.collectionItems)?state.collectionItems:[]).map(item=>({...item,collectionId,collectionName:meta?.name||'Colección anterior',collectionSeason:meta?.season||''}));
 });
}
function openGlobalInventoryCard(collectionId,encodedCardKey){
 collectionId=decodeURIComponent(String(collectionId||''));
 const go=async()=>{if(collectionId&&collectionId!==activeCollectionId)await switchCollection(collectionId);if(collectionId&&collectionId!==activeCollectionId)return;const k=decodeURIComponent(String(encodedCardKey||''));if(!cards.some(c=>key(c)===k)){alert('Esta carta no existe en '+(activeCollection()?.name||'esta colección')+'. Revisa el aviso de Mi colección para recolocarla.');setActiveView('collection');return}setActiveView('cards');openCard(encodedCardKey)};
 go();
}
function editGlobalCollectionItem(collectionId,id){
 collectionId=decodeURIComponent(String(collectionId||''));
 const go=async()=>{if(collectionId&&collectionId!==activeCollectionId)await switchCollection(collectionId);if(collectionId&&collectionId!==activeCollectionId)return;editCollectionItem(id)};
 go();
}
function deleteGlobalCollectionItem(collectionId,id){
 collectionId=decodeURIComponent(String(collectionId||''));
 if(!collectionId||collectionId===activeCollectionId){deleteCollectionItem(id);return}
 // Otra colección: se elimina en su propio inventario sin cambiar el catálogo activo (funciona sin conexión).
 const itemId=decodeURIComponent(String(id));const state=collectionStateStore[collectionId];
 if(!state||!Array.isArray(state.collectionItems)||!state.collectionItems.some(x=>x.id===itemId))return;
 if(!confirm('¿Eliminar esta variante de tu colección?'))return;
 state.collectionItems=state.collectionItems.filter(x=>x.id!==itemId);
 persist();renderCollection();
}
async function loadCollectionCatalog(){try{const headers={apikey:SUPABASE_PUBLISHABLE_KEY,'Accept-Profile':'stadium_market'};const colUrl=SUPABASE_URL+'/rest/v1/collections?select=id,name,season,brand,product_line,region,checklist_source_url,odds_source_url';let r=await fetch(colUrl+',cards(count)&order=season.desc,name.asc',{headers});if(!r.ok)r=await fetch(colUrl+'&order=season.desc,name.asc',{headers});if(!r.ok)throw new Error('collections HTTP '+r.status);const rows=await r.json();if(!rows.length)return;collectionCatalog=rows.map(c=>({...c,cardTotal:Array.isArray(c.cards)&&Number.isFinite(Number(c.cards[0]?.count))?Number(c.cards[0].count):undefined,cards:undefined,odds:undefined}));await loadGlobalCollectionCards();if(!collectionCatalog.some(c=>c.id===activeCollectionId)){activeCollectionId=collectionCatalog.some(c=>c.id===LEGACY_COLLECTION_ID)?LEGACY_COLLECTION_ID:(collectionCatalog.find(c=>collectionStateStore[c.id])||collectionCatalog[0]).id;initialCollectionStateResolved=!!collectionStateStore[activeCollectionId]}if(initialCollectionStateResolved)restoreCollectionState(activeCollectionId);else collectionStateStore[activeCollectionId]=collectionStateStore[activeCollectionId]||{prices,favs,sales,watch,collectionItems};renderCollectionPicker();await loadCollectionData(activeCollectionId);}catch(e){console.warn('Catálogo de colecciones: se usa catálogo local',e);renderCollectionPicker()}}
async function loadCollectionData(id){const headers={apikey:SUPABASE_PUBLISHABLE_KEY,'Accept-Profile':'stadium_market'};const [cr,or]=await Promise.all([sbFetchAll(SUPABASE_URL+'/rest/v1/cards?collection_id=eq.'+id+'&select=id,card_number,player_name,team_name,subset,is_rookie,is_autograph,card_type,image_url&order=subset,card_number,id&limit=5000',{headers}),sbFetchAll(SUPABASE_URL+'/rest/v1/odds?collection_id=eq.'+id+'&select=product_name,configuration,variant_name,odds_text&order=id&limit=1000',{headers})]);if(!cr.ok)throw new Error('cards HTTP '+cr.status);if(!or.ok)throw new Error('odds HTTP '+or.status);const [db,od]=await Promise.all([cr.json(),or.json()]);if(!db.length)throw new Error('La colección no tiene checklist cargada');const cardIds=db.map(x=>x.id);
const VSEL='id,card_id,variant_name,parallel_group,serial_number,print_run,is_numbered,is_auto,is_relic,source,source_odds_name';
const variantBatches=Array.from({length:Math.ceil(cardIds.length/100)},(_,i)=>cardIds.slice(i*100,(i+1)*100));
const variantBatchRows=[];
for(let i=0;i<variantBatches.length;i+=4){
 const group=await Promise.all(variantBatches.slice(i,i+4).map(async(batch,j)=>{
  const response=await sbFetchAll(SUPABASE_URL+'/rest/v1/card_variants?card_id=in.('+batch.join(',')+')&select='+VSEL+'&order=card_id.asc,variant_name.asc,id.asc&limit=1000',{headers});
  if(!response.ok)throw new Error('card_variants HTTP '+response.status+' (bloque '+(i+j+1)+')');
  return response.json();
 }));
 variantBatchRows.push(...group);
}
const variantRows=variantBatchRows.flat();
const variantsByCard=new Map();
for(const v of variantRows){if(!variantsByCard.has(v.card_id))variantsByCard.set(v.card_id,[]);variantsByCard.get(v.card_id).push(v)}
cards=db.map(x=>({code:String(x.card_number),name:x.player_name,team:x.team_name||'',rookie:!!x.is_rookie,autograph:!!x.is_autograph,cardType:x.card_type||'',section:x.subset||'Base',collectionId:id,dbId:x.id,image_url:x.image_url||'',variants:variantsByCard.get(x.id)||[]}));cards.sort((a,b)=>String(a.section||'').localeCompare(String(b.section||''),'es',{numeric:true,sensitivity:'base'})||String(a.code||'').localeCompare(String(b.code||''),'es',{numeric:true,sensitivity:'base'})||String(a.name||'').localeCompare(String(b.name||''),'es',{sensitivity:'base'}));window.cardVaultLoadedCollectionId=id;window.cardVaultLoadedVariantCount=variantRows.length;const meta=collectionCatalog.find(c=>c.id===id);if(meta){meta.cards=db.length;meta.odds=od.length}oddsConfigurations=[...new Set(od.map(x=>String(x.configuration||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es',{numeric:true,sensitivity:'base'}));const grouped=new Map();for(const x of od){const name=String(x.variant_name||'').trim();if(!name)continue;const o=grouped.get(name)||{name,values:{}};o.values[String(x.configuration||'').trim()]=x.odds_text||'-';grouped.set(name,o)}odds=[...grouped.values()];sections.length=0;sections.push(...[...new Set(cards.map(c=>c.section))].sort((a,b)=>a.localeCompare(b,'es')));section.innerHTML='<option value="">Todas las categorías</option>';sections.forEach(s=>section.add(new Option(s,s)));team.innerHTML='<option value="">Todos los equipos</option>';[...new Set(cards.map(c=>c.team).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es')).forEach(t=>team.add(new Option(t,t)));populateCardTypeFilter();total.textContent=cards.length;oddsCount.textContent=odds.length;page=0;render();renderOdds();renderFavs();renderRadar();renderCollectionPicker();renderCollection();await loadCardImagesFromSupabase();await loadMarketObservationsFromSupabase()}
async function switchCollection(id){if(!id||id===activeCollectionId)return;const previous=activeCollectionId;saveCollectionState();activeCollectionId=id;restoreCollectionState(id);const c=activeCollection();imageSyncStatus.textContent='cargando '+c.name;try{await loadCollectionData(id);imageSyncStatus.textContent='catálogo · '+cards.length+' cartas';}catch(e){activeCollectionId=previous;restoreCollectionState(previous);renderCollectionPicker();imageSyncStatus.textContent='catálogo · '+cards.length+' cartas';console.warn(e);alert('Esta colección todavía no tiene checklist y probabilidades cargadas. Se ha mantenido la colección anterior.')}}
document.getElementById('collectionSelect').addEventListener('change',e=>switchCollection(e.target.value));
const sections=[...new Set(cards.map(c=>c.section))].sort((a,b)=>a.localeCompare(b,'es'));sections.forEach(s=>section.add(new Option(s,s)));[...new Set(cards.map(c=>c.team).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es')).forEach(t=>team.add(new Option(t,t)));
total.textContent=cards.length;oddsCount.textContent=odds.length;function persist(){try{collectionStateStore[activeCollectionId]={prices,favs,sales,watch,collectionItems};localStorage.setItem('sc_multi_collection_state_v1',JSON.stringify(collectionStateStore));localStorage.setItem('sc_active_collection_id',activeCollectionId);localStorage.setItem('sc_collection_items',JSON.stringify(collectionItems));localStorage.setItem('sc_prices',JSON.stringify(prices));localStorage.setItem('sc_favs',JSON.stringify(favs));localStorage.setItem('sc_sales',JSON.stringify(sales));localStorage.setItem('sc_watch',JSON.stringify(watch))}catch(e){cvStorageFailed(e)}stats();window.scheduleCardVaultCloudSync?.()};function stats(){favCount.textContent=favs.length;priced.textContent=Object.values(prices).filter(p=>p.estimate||p.sold||p.buy).length+Object.keys(seedMarket).length}
function esc(s){return String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]))}
function key(c){return c.section+'|'+c.code+'|'+c.name}
function encKey(k){return encodeURIComponent(String(k)).replace(/'/g,'%27')}
function queryCard(c){const col=(c&&c.collectionId&&c.collectionId!==activeCollectionId&&collectionCatalog.find(x=>x.id===c.collectionId))||activeCollection();return (col.season||'')+' Topps '+(col.product_line||col.name)+' '+c.name+' card '+c.code+' '+c.section}function marketLinks(c){let q=queryCard(c),e=encodeURIComponent(q);return `<div class="marketlinks"><a target="_blank" rel="noopener" href="https://www.ebay.es/sch/i.html?_nkw=${e}">eBay activos</a><a target="_blank" rel="noopener" href="https://www.ebay.es/sch/i.html?_nkw=${e}&LH_Sold=1&LH_Complete=1">eBay vendidos</a><a target="_blank" rel="noopener" href="https://www.cardmarket.com/en/Search?searchString=${e}">Cardmarket</a><a target="_blank" rel="noopener" href="https://130point.com/sales/?search=${e}">130point</a><a target="_blank" rel="noopener" href="https://www.google.com/search?q=${e}">Google</a></div>`}// Precios de referencia verificados en fuentes externas (29/11/2026). No son cotizaciones en vivo; se mantienen en su moneda original.
const seedMarket={};
function seedFor(c){return null}
// Imágenes de cartas verificadas y asociadas por set + código + jugador.
const verifiedCardImages={
 'Postcard|PO-1|Jude Bellingham':'https://cdn.shopify.com/s/files/1/0662/9749/5709/files/7b275d19ded1b70cd1022c7d5471e6aafcefbeab_26USCC_2701_FR_f5a8a81f-80a1-434e-815c-af2dfd9a90cc.jpg?v=1791237942',
 'Say Cheese|SC-9|Lamine Yamal':'https://cdn.shopify.com/s/files/1/0662/9749/5709/files/4a1b563a2c85df2838e45f1d3db676c084bd9931_26USCC_2209_FR_5633abb4-5cc4-4a34-98b5-02823a4a7c10.jpg?v=1791237942'
};
// Las imágenes verificadas se guardan en Supabase y se descargan al abrir la app.
// La publishable key es apta para cliente; el acceso queda limitado por RLS de solo lectura.
const SUPABASE_URL='https://brxjcglpfqmapoeibaed.supabase.co';
const SUPABASE_PUBLISHABLE_KEY='sb_publishable_gf7WKPac1eYX4p6c28ov3g_bLnVzHyG';
const supabaseImageMap={...verifiedCardImages};const imageStatusMap={};
function cardImage(c){return (c&&c.remote?c.image_url:(supabaseImageMap[key(c)]||c.image_url))||''}
const imageNoteMap={};
async function loadCardImagesFromSupabase(){
 const status=document.getElementById('imageSyncStatus');
 try{
  const headers={apikey:SUPABASE_PUBLISHABLE_KEY,'Accept-Profile':'stadium_market'};
  const [ir,cr]=await Promise.all([sbFetchAll(SUPABASE_URL+'/rest/v1/card_images?select=card_id,image_url,verification_status,source_name,notes,cards!inner(collection_id)&cards.collection_id=eq.'+encodeURIComponent(activeCollectionId)+'&order=id&limit=5000',{headers}),fetch(SUPABASE_URL+'/rest/v1/cards?select=id,collection_id,card_number,player_name,subset,image_url&collection_id=eq.'+encodeURIComponent(activeCollectionId)+'&limit=5000',{headers})]);
  if(!ir.ok)throw new Error('card_images HTTP '+ir.status);if(!cr.ok)throw new Error('cards HTTP '+cr.status);
  const [images,dbCards]=await Promise.all([ir.json(),cr.json()]);const byId=new Map(dbCards.map(x=>[x.id,x]));Object.keys(dbCardIdMap).forEach(k=>delete dbCardIdMap[k]);for(const d of dbCards){const c=cards.find(x=>x.code===String(d.card_number)&&x.section===d.subset&&x.name===d.player_name);if(c)dbCardIdMap[key(c)]=d.id}let added=0;
  // Fotos de paralelos primero: si la carta tiene foto base, esa es la que queda.
  const parOf=row=>(String(row.notes||'').match(/Paralelo: ([^.]+)\./)||[])[1]||'';images.sort((a,b)=>Number(!!parOf(b))-Number(!!parOf(a)));
  for(const row of images){if(!row.image_url||!['official_preview','verified'].includes(row.verification_status))continue;const d=byId.get(row.card_id);if(!d)continue;const c=cards.find(x=>x.code===String(d.card_number)&&x.section===d.subset&&x.name===d.player_name);if(c){const k=key(c);c.dbId=d.id;c.image_url=row.image_url;supabaseImageMap[k]=row.image_url;imageStatusMap[k]=row.verification_status;imageNoteMap[k]={parallel:parOf(row),source:row.source_name||''};added++}}
  for(const d of dbCards){if(!d.image_url)continue;const c=cards.find(x=>x.code===String(d.card_number)&&x.section===d.subset&&x.name===d.player_name);if(c){c.dbId=d.id;if(d.image_url){c.image_url=d.image_url;if(!supabaseImageMap[key(c)])supabaseImageMap[key(c)]=d.image_url;added++}}}
  status.textContent='Catálogo · '+added+' fotos';status.title='Imágenes oficiales y verificadas desde Supabase';render();if(typeof renderFavs==='function')renderFavs();
 }catch(error){status.textContent='Catálogo pendiente';status.title='No se pudieron cargar las imágenes: '+error.message;console.warn('Stadium Market: carga de imágenes Supabase fallida',error)}
}
const marketObservationMap={};const dbCardIdMap={};let personalMarketRefs=cvSafeParse('cardvault_personal_market_refs','[]');if(!Array.isArray(personalMarketRefs))personalMarketRefs=[];
let gradedMarketRefs=cvSafeParse('cardvault_graded_market_refs','[]');if(!Array.isArray(gradedMarketRefs))gradedMarketRefs=[];function saveGradedMarketRefs(){localStorage.setItem("cardvault_graded_market_refs",JSON.stringify(gradedMarketRefs))}function renderGradedMarket(){const box=document.getElementById("gradedMarketTable");if(!box||!currentCard)return;const rows=gradedMarketRefs.filter(r=>r.cardKey===currentCard).sort((a,b)=>a.company.localeCompare(b.company)||Number(b.grade)-Number(a.grade));if(!rows.length){box.innerHTML="<p class=source>Sin comparables guardados para esta carta. Añade ventas verificables de PSA, CGC, BGS o SGC.</p>";return}const grouped={};rows.forEach(r=>{const company=String(r.company||"Other").toUpperCase();(grouped[company]||(grouped[company]=[])).push(r)});box.innerHTML=Object.entries(grouped).map(([company,list])=>'<div class="graded-company-group"><b>'+esc(company)+'</b>'+list.map(r=>{const grade=String(r.grade),canApply=company==="PSA"&&(grade==="10"||grade==="9");return '<div class="graded-comp-row"><div><strong>'+esc(company)+' '+esc(grade)+'</strong><small>'+esc(r.source||"Fuente no indicada")+' · '+esc(r.date||"Fecha no indicada")+' · '+Number(r.count||1)+' venta(s)</small></div><div class="graded-comp-value"><b>'+Number(r.price).toLocaleString("es-ES",{style:"currency",currency:"EUR"})+'</b><small>Objetivo compra −10%: '+(Number(r.price)*.9).toFixed(2)+' €</small></div><div class="graded-comp-actions">'+(r.url&&safeMarketUrl(r.url)?'<a target="_blank" rel="noopener noreferrer" href="'+esc(r.url)+'">Fuente</a>':'')+(canApply?'<button class="btn" type="button" data-cv-act="applyGradedToCalculator">Usar en calculadora</button>':'')+'<button class="btn" type="button" data-grade-delete="'+esc(r.id)+'">×</button></div></div>'}).join("")+'</div>').join("")+'<p class="source">Comparables manuales guardados en este dispositivo. Las ventas deben corresponder a la misma carta y variante; no se mezclan empresas ni notas.</p>'}
function applyGradedToCalculator(changedGrade){const rows=gradedMarketRefs.filter(r=>r.cardKey===currentCard&&String(r.company).toUpperCase()==="PSA");const pricesFor=g=>rows.filter(r=>String(r.grade)===String(g)&&Number(r.price)>0).map(r=>Number(r.price)).sort((a,b)=>a-b);const median=a=>!a.length?0:(a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2);const p=prices[currentCard]||{},c=cards.find(c=>key(c)===currentCard),ref=c?marketRefFor(c):null,raw=Number(p.estimate||0)||Number(p.sold||0)||(ref&&ref.currency==="EUR"?Number(ref.price):0);if(raw>0)gradeRaw.value=raw.toFixed(2);const p10=median(pricesFor("10")),p9=median(pricesFor("9"));if(p10>0)grade10.value=p10.toFixed(2);if(p9>0)grade9.value=p9.toFixed(2);calculateGrading();setActiveView("grading");window.scrollTo({top:0,behavior:"smooth"});const result=document.getElementById("gradingResult");if(result)result.insertAdjacentHTML("beforeend",'<p class="source">Valores cargados desde los comparables PSA guardados para '+esc(c?.name||"la carta")+'. Revisa costes y probabilidades antes de decidir.</p>')}function marketObservationsFor(c){return marketObservationMap[key(c)]||[]}
function marketRefFor(c){const r=marketObservationsFor(c).filter(x=>String(x.variant||'Base').trim().toLowerCase()==='base'&&marketUrlIsCardSpecific(x.source_url)&&x.verification_status==='reviewed'&&x.match_level==='exact').sort((a,b)=>(b.sale_date||'').localeCompare(a.sale_date||''))[0];return r?{price:r.price,currency:r.currency,kind:(r.source_name==='CardZone'?'Mediana 30 días':'Última referencia publicada')+' · '+Number(r.sample_count||1)+' venta(s) resumidas',date:r.sale_date,source:r.source_name,url:r.source_url,detail:r.notes}:null}
function marketObservationsHTML(c){
 const rows=marketObservationsFor(c).slice().sort((a,b)=>(b.sale_date||'').localeCompare(a.sale_date||''));if(!rows.length)return '';
 return '<div class="box" style="margin:8px 0;padding:10px"><b>Referencias de mercado por variante</b><p class="source">Las ventas, anuncios y estimaciones se distinguen. Los precios de paralelos no se aplican a la versión base; los resúmenes con enlace general tienen menor nivel de comprobación.</p>'+rows.map(r=>{const specific=marketUrlIsCardSpecific(r.source_url),verified=r.verification_status==='reviewed'&&r.match_level==='exact',type=({sold_comp:'Venta individual',sold_comp_summary:'Resumen de ventas · '+Number(r.sample_count||1)+' muestra(s)',listing:'Anuncio activo',estimate:'Estimación'})[r.observation_type]||'Referencia sin clasificar';return '<div class="market-modal-observation"><div><b>'+esc(r.variant)+'</b><small>'+esc(type)+' · '+esc(r.sale_date||r.created_at||'Fecha no indicada')+'</small></div><strong>'+Number(r.price).toLocaleString('es-ES',{style:'currency',currency:['EUR','USD','GBP','CAD','AUD'].includes(r.currency)?r.currency:'EUR'})+'</strong><span class="market-evidence '+(specific?'direct':'summary')+'">'+(verified?'Revisada · coincidencia exacta':r.verification_status==='pending_review'?'Pendiente de revisión':specific?'Enlace específico, sin validar':'Catálogo general')+'</span>'+(safeMarketUrl(r.source_url)?'<a target="_blank" rel="noopener noreferrer" href="'+esc(r.source_url)+'">'+(specific?'Comprobar ficha':'Consultar catálogo')+'</a>':'<small class="source">Enlace externo no válido</small>')+'</div>'}).join('')+'</div>';
}
// Ventas de stadium_market.price_history: se añaden como ventas cerradas revisadas, sin repetir las que ya
// están en market_observations (misma carta, variante, fecha, precio y moneda). Solo lectura.
async function cvMergePriceHistory(headers,byId){
 const col=activeCollectionId;
 const r=await sbFetchAll(SUPABASE_URL+'/rest/v1/price_history?select=id,card_variant_id,observed_at,price,currency,condition,source_url,card_variants!inner(card_id,variant_name,cards!inner(collection_id))&card_variants.cards.collection_id=eq.'+col+'&order=observed_at.desc,id&limit=1000',{headers});
 if(!r.ok)throw new Error('price_history HTTP '+r.status);
 const rows=await r.json();if(col!==activeCollectionId)return 0;
 const sig=(cardId,variant,date,price,cur)=>[cardId,String(variant||'Base').trim().toLowerCase(),date,Number(price).toFixed(2),String(cur||'').toUpperCase()].join('|');
 const seen=new Set();const sigCv=(cv,date,price,cur)=>cv?['cv',cv,date,Number(price).toFixed(2),String(cur||'').toUpperCase()].join('|'):'';Object.values(marketObservationMap).flat().forEach(o=>{seen.add(sig(o.card_id,o.variant,o.sale_date,o.price,o.currency));if(o.card_variant_id)seen.add(sigCv(o.card_variant_id,o.sale_date,o.price,o.currency))});
 let added=0;
 for(const h of rows){const v=h.card_variants||{};const d=byId.get(v.card_id);if(!d||d.collection_id!==col)continue;const date=String(h.observed_at||'').slice(0,10);if(!date||!(Number(h.price)>=0))continue;
  const s0=sig(v.card_id,v.variant_name,date,h.price,h.currency),s1=sigCv(h.card_variant_id,date,h.price,h.currency);if(seen.has(s0)||(s1&&seen.has(s1)))continue;seen.add(s0);if(s1)seen.add(s1);
  let host='';try{host=new URL(h.source_url).hostname.replace(/^www\./,'')}catch(e){}
  const k=d.subset+'|'+d.card_number+'|'+d.player_name;
  (marketObservationMap[k]||(marketObservationMap[k]=[])).push({id:'ph-'+h.id,card_id:v.card_id,card_variant_id:h.card_variant_id,variant:v.variant_name||'Base',price:Number(h.price),currency:String(h.currency||'EUR').toUpperCase(),sale_date:date,sample_count:1,condition:h.condition||'',source_name:host?'Historial de precios · '+host:'Historial de precios',source_url:h.source_url||'',notes:'Venta guardada en el historial de precios de CardVault.',observation_type:'sold_comp',verification_status:'reviewed',match_level:'exact',grader:null,grade:null,origin:'price_history'});added++}
 return added;
}
async function loadMarketObservationsFromSupabase(){
 try{
  const headers={apikey:SUPABASE_PUBLISHABLE_KEY,'Accept-Profile':'stadium_market'};
  const [or,cr]=await Promise.all([sbFetchAll(SUPABASE_URL+'/rest/v1/market_observations?select=id,card_id,card_variant_id,variant,price,currency,sale_date,sample_count,condition,source_name,source_url,notes,observation_type,verification_status,match_level,grader,grade,cards!inner(collection_id)&cards.collection_id=eq.'+activeCollectionId+'&order=sale_date.desc,id&limit=1000',{headers}),sbFetchAll(SUPABASE_URL+'/rest/v1/cards?select=id,collection_id,card_number,player_name,subset&collection_id=eq.'+activeCollectionId+'&order=id&limit=5000',{headers})]);
  if(!or.ok)throw new Error('market_observations HTTP '+or.status);if(!cr.ok)throw new Error('cards HTTP '+cr.status);
  const [rows,dbCards]=await Promise.all([or.json(),cr.json()]);const byId=new Map(dbCards.map(x=>[x.id,x]));Object.keys(marketObservationMap).forEach(k=>delete marketObservationMap[k]);
  for(const r of rows){const d=byId.get(r.card_id);if(!d||d.collection_id!==activeCollectionId)continue;const k=d.subset+'|'+d.card_number+'|'+d.player_name;(marketObservationMap[k]||(marketObservationMap[k]=[])).push(r)}
  try{await cvMergePriceHistory(headers,byId)}catch(e){console.warn('CardVault: price_history no disponible',e)}
  cvNotice('cvPriceAlert');window.cvMarketLoadFailed=false;
  render();if(typeof renderFavs==='function')renderFavs();if(typeof renderMarket==='function'&&activeView==='market')renderMarket();
 }catch(error){console.warn('Stadium Market: precios de Supabase pendientes',error);window.cvMarketLoadFailed=true;cvNotice('cvPriceAlert','No se han podido cargar los precios','Las cartas pueden aparecer sin precio aunque lo tengan. Tus datos y tus propios registros no se han tocado.',[{label:'Reintentar',run:()=>loadMarketObservationsFromSupabase()},{label:'Cerrar',run:()=>cvNotice('cvPriceAlert')}],{compact:true})}
}
function photoHTML(c,large=false){const url=cardImage(c),k=key(c),status=imageStatusMap[k],note=imageNoteMap[k]||{},tag=status==='official_preview'?'Preview de checklist'+(note.source?' · '+note.source:'')+(note.parallel?' · paralelo '+note.parallel:''):status==='verified'?'Imagen verificada':status==='cardmarket'?'Imagen: cardmarket.pro':url?'Imagen de catálogo · sin verificar':'';return url?`<div class="card-photo-wrap"><img class="${large?'modalphoto':'cardphoto'}" src="${esc(url)}" alt="Carta Topps ${esc(c.section)} ${esc(c.code)} ${esc(c.name)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'photo-placeholder',textContent:'Fotografía no disponible'}))">${tag?`<small class="photo-provenance ${status==='verified'?'verified':status==='official_preview'?'preview':status==='cardmarket'?'cardmarket':'unverified'}">${status==='cardmarket'?'<a href="https://cardmarket.pro" target="_blank" rel="noopener">Imagen: cardmarket.pro</a>':tag}</small>`:''}</div>`:(large?'':'<div class="photo-placeholder"><b>Foto pendiente</b><span>La imagen exacta de esta carta aún no está disponible.</span></div>')}
function cardOwnershipInfo(c){const items=collectionItems.filter(x=>x.cardKey===key(c)&&Number(x.qty||0)>0&&x.saleStatus!=='Vendida');return {items,copies:items.reduce((n,x)=>n+Number(x.qty||0),0),variants:[...new Set(items.map(x=>x.variant||'Variante'))]}}

const cardMarketLiveCache={};
let cardmarketImageScanRunning=false,cardmarketImageScanStop=false,cardmarketImageScanStatus='';
function cardMarketLiveDetailHTML(c){
 const r=cardMarketLiveCache[key(c)],p=r?.prices||{},fmt=n=>Number(n).toLocaleString('es-ES',{style:'currency',currency:'EUR',maximumFractionDigits:2});
 if(!r)return `<div id="cardMarketLiveDetail" class="cm-live-detail"><b>Cardmarket.pro</b><small>Consulta referencias EUR de esta impresión.</small><button type="button" class="btn cm-refresh" data-cv-act="refreshCardMarketPrice" data-cv-arg="${encKey(key(c))}">Consultar precio</button><small class="source"><a href="https://cardmarket.pro/es/api" target="_blank" rel="noopener">Datos: cardmarket.pro</a> · Requiere activar la clave API.</small></div>`;
 const has=p.trendMinor!=null||p.lowMinor!=null;
 return `<div id="cardMarketLiveDetail" class="cm-live-detail"><b>Cardmarket.pro · ${has?'Precio de referencia':'Sin precio publicado'}</b><small>${esc(r.setName||'')} · ${esc(r.collectorNumber||'')} · ${esc(r.asOf||'Fecha no disponible')}</small>${has?'<div class="cm-live-values">'+(p.trendMinor!=null?'<span><small>Tendencia</small><strong>'+fmt(p.trendMinor/100)+'</strong></span>':'')+(p.lowMinor!=null?'<span><small>Mínimo ref.</small><strong>'+fmt(p.lowMinor/100)+'</strong></span>':'')+'</div>':'<small>'+esc(r.message||'No hay datos de precio para esta impresión.')+'</small>'}<button type="button" class="btn cm-refresh" data-cv-act="refreshCardMarketPrice" data-cv-arg="${encKey(key(c))}">Actualizar precio</button><small class="source"><a href="https://cardmarket.pro" target="_blank" rel="noopener">Datos: cardmarket.pro</a> · Referencia, no oferta garantizada.</small></div>`;
}
async function refreshCardMarketPrice(enc,options={}){
 const silent=!!options.silent,k=decodeURIComponent(enc),c=cards.find(x=>key(x)===k);if(!c)return {error:'Carta no encontrada'};
 const cached=cardMarketLiveCache[k];if(cached&&Date.now()-cached.fetchedAt<300000){if(!silent){render();const d=document.getElementById('cardMarketLiveDetail');if(d)d.outerHTML=cardMarketLiveDetailHTML(c)}return cached}
 const buttons=[...document.querySelectorAll('button[onclick*="refreshCardMarketPrice"]')].filter(x=>x.getAttribute('onclick')?.includes(enc));buttons.forEach(x=>{x.disabled=true;x.textContent='Consultando…'});
 try{
  const client=window.stadiumMarketSupabase;if(!client)throw new Error('Conexión aún no disponible. Recarga la app.');
  const sessionResult=await client.auth.getSession();if(sessionResult.error)throw sessionResult.error;
  const token=sessionResult.data.session?.access_token;if(!token)throw new Error('Inicia sesión en Datos / exportar para consultar precios.');
  const response=await fetch(SUPABASE_URL+'/functions/v1/cardmarket-prices',{method:'POST',headers:{'Content-Type':'application/json','apikey':SUPABASE_PUBLISHABLE_KEY,'Authorization':'Bearer '+token},body:JSON.stringify({name:c.name,number:c.code,section:c.section,season:activeCollection().season||'',productLine:activeCollection().product_line||activeCollection().name||''})});
  const result=await response.json().catch(()=>({}));if(!response.ok)throw Object.assign(new Error(result.message||result.error||('Error HTTP '+response.status)),{status:response.status,code:result.error||''});
  cardMarketLiveCache[k]={...result,fetchedAt:Date.now()};
  if(result.imageUrl&&/^https:\/\//i.test(result.imageUrl)){supabaseImageMap[k]=result.imageUrl;imageStatusMap[k]='cardmarket';c.image_url=result.imageUrl;}
  if(!silent){render();const d=document.getElementById('cardMarketLiveDetail');if(d)d.outerHTML=cardMarketLiveDetailHTML(c)}return result;
 }catch(e){
  if(!silent){const d=document.getElementById('cardMarketLiveDetail');if(d)d.outerHTML=`<div id="cardMarketLiveDetail" class="cm-live-detail"><b>Cardmarket.pro</b><small class="cm-error">${esc(e.message)}</small><button type="button" class="btn cm-refresh" data-cv-act="refreshCardMarketPrice" data-cv-arg="${encKey(k)}">Reintentar</button><small class="source"><a href="https://cardmarket.pro/es/api" target="_blank" rel="noopener">Datos: cardmarket.pro</a></small></div>`;}
  return {error:e.message,status:e.status||0,code:e.code||''};
 }finally{buttons.forEach(x=>{x.disabled=false;if(x.textContent==='Consultando…')x.textContent='Consultar precio'})}
}

const cardSalesLiveCache={};
// Fotos de ventas reales (130point vía /api/market-search). Solo se muestran: no se guardan
// en el dispositivo ni en la base de datos (son fotos de los vendedores). Caché en memoria de la sesión.
const cardSoldPhotoCache={};
function soldPhotoCollection(c,cid){return (cid&&collectionCatalog.find(x=>x.id===cid))||(c&&c.collectionId&&collectionCatalog.find(x=>x.id===c.collectionId))||activeCollection()||{}}
function soldPhotoMatches(c,sales,col){
 col=col||soldPhotoCollection(c);
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const name=norm(c.name),code=String(c.code||'').trim();
 const sm=String(col.season||'').match(/(20\d{2})\s*[/–-]\s*(\d{2,4})/);
 const seasonRe=sm?new RegExp(sm[1]+'\\s*[-/]\\s*(?:20)?'+sm[2].slice(-2)+'(?!\\d)|\\b'+sm[1]+'\\b','i'):null;
 const stop=new Set(['team','set','official','uefa','club','competitions','competition','champions','league','topps','the','edition','c','f','cf','soccer','football']);
 const product=String(col.product_line||col.name||'').replace(/^\d{4}\/\d{2}\s*/,'');
 const tokens=norm(product).split(' ').filter(t=>t&&!stop.has(t)&&!/^\d+$/.test(t));
 const esCode=code.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const codeRe=!code?null:/^\d+$/.test(code)?new RegExp('(?:#|no\\.?\\s*|card\\s*)0*'+esCode+'(?!\\d)','i'):new RegExp('(?:^|[^a-z0-9])'+esCode+'(?![a-z0-9])','i');
 return sales.filter(s=>{
  const title=String(s.title||''),padded=' '+norm(title)+' ';
  if(!s.image||!/^https:\/\//i.test(String(s.image)))return false;
  if(!name||!padded.includes(' '+name+' '))return false;
  if(codeRe&&!codeRe.test(title))return false;
  if(seasonRe&&!seasonRe.test(title))return false;
  return tokens.every(t=>padded.includes(' '+t+' '));
 });
}
function cvSoldPhotoFailed(img){const f=img.closest('figure');if(!f)return;const a=f.querySelector('a');const tile=document.createElement('div');tile.className='sold-photo-missing';tile.textContent='La foto no se ha podido cargar';img.replaceWith(tile);if(a&&!f.querySelector('.sold-photo-open')){const l=document.createElement('a');l.className='sold-photo-open';l.href=a.href;l.target='_blank';l.rel='noopener noreferrer';l.textContent='Ver en la venta ↗';f.appendChild(l)}const sec=f.closest('.card-sold-photos');if(sec&&!sec.querySelector('.sold-photo-warning')){const w=document.createElement('small');w.className='sale-provider-error sold-photo-warning';w.textContent='Algunas fotos no se han podido cargar en este dispositivo. Puedes verlas en la venta original.';sec.appendChild(w)}}
// Contexto de cada carta (carta + colección), para poder buscar fotos de cartas de cualquier colección.
const cardSoldPhotoCtx={};
function soldPhotoKey(c,cid){const col=soldPhotoCollection(c,cid);return (col.id||'')+'::'+key(c)}
// Ventas en directo desactivadas: la fuente (130point vía ReefAPI) no tiene permiso de 130point.
// El circuito queda listo para una fuente con API oficial; solo se activa con window.CV_LIVE_SALES_ENABLED=true.
function cvLiveSalesOn(){return window.CV_LIVE_SALES_ENABLED===true}
function cvSoldSearchLinksHTML(q){const e=encodeURIComponent(q);return '<span class="cv-sold-links"><a target="_blank" rel="noopener noreferrer" href="https://www.ebay.es/sch/i.html?_nkw='+e+'&LH_Sold=1&LH_Complete=1">eBay España ↗</a><a target="_blank" rel="noopener noreferrer" href="https://www.ebay.com/sch/i.html?_nkw='+e+'&LH_Sold=1&LH_Complete=1">eBay.com ↗</a><a target="_blank" rel="noopener noreferrer" href="https://www.cardmarket.com/es/Football/Products/Search?searchString='+e+'">Cardmarket ↗</a></span>'}
function cardSoldPhotosHTML(c,cid,sectionId){
 if(!cvLiveSalesOn()){const col=soldPhotoCollection(c,cid);const q=[c.name,c.code&&/^\d+$/.test(c.code)?'#'+c.code:c.code,String(col.season||'').replace('/','-'),'Topps'].filter(Boolean).join(' ');return '<section'+(sectionId?' id="'+sectionId+'"':'')+' class="card-sold-photos cv-sold-off"><b>Ventas y fotos de vendedores</b><small class="source">Se abren en la web de cada tienda; CardVault no las copia.</small>'+cvSoldSearchLinksHTML(q)+'</section>'}
 const col=soldPhotoCollection(c,cid),k=(col.id||'')+'::'+key(c);cardSoldPhotoCtx[k]={c,col};
 const r=cardSoldPhotoCache[k],enc=encKey(k),idAttr=sectionId?' id="'+sectionId+'"':'';
 const open='<section'+idAttr+' class="card-sold-photos" data-sold-key="'+esc(k)+'">';
 const head='<b>Fotos de ventas reales · 130point</b><small class="source">Fotos de los vendedores en eBay. Se muestran con enlace a la venta y no se guardan. Puede ser otro paralelo o ejemplar: comprueba el título.</small>';
 if(!r)return open+head+'<button type="button" class="btn" data-cv-act="loadCardSoldPhotos" data-cv-arg="'+enc+'">Ver fotos de ventas</button></section>';
 if(r.loading)return open+head+'<button type="button" class="btn" disabled>Buscando fotos…</button></section>';
 if(r.error)return open+head+'<small class="sale-provider-error">'+esc(r.error)+'</small>'+(r.retry?'<button type="button" class="btn" data-cv-act="loadCardSoldPhotos" data-cv-arg="'+enc+'" data-cv-arg2="1">Reintentar</button>':'')+'</section>';
 const items=r.items||[];
 const grid=items.length?'<div class="sold-photo-grid">'+items.map(s=>{const link=s.url&&safeMarketUrl(s.url)?s.url:'';const img='<img src="'+esc(s.image)+'" alt="'+esc(s.title)+'" loading="lazy" referrerpolicy="no-referrer" onerror="cvSoldPhotoFailed(this)">';return '<figure>'+(link?'<a href="'+esc(link)+'" target="_blank" rel="noopener noreferrer">'+img+'</a>':img)+'<figcaption>'+esc(s.title)+(s.soldAt?' · '+esc(String(s.soldAt).slice(0,10)):'')+'</figcaption></figure>'}).join('')+'</div>':'<small>No hay fotos de ventas que coincidan con esta carta (nombre, número y temporada).</small>';
 return open+head+grid+'<small class="source">'+items.length+' fotos coincidentes de '+(r.total||0)+' ventas recibidas · búsqueda: '+esc(r.query||'')+'</small></section>';
}
async function loadCardSoldPhotos(enc,force=false){
 if(!cvLiveSalesOn())return;
 let k=decodeURIComponent(enc);
 if(!k.includes('::')){const c0=cards.find(x=>key(x)===k);if(!c0)return;k=soldPhotoKey(c0)}
 const ctx=cardSoldPhotoCtx[k];if(!ctx)return;const {c,col}=ctx;
 if(cardSoldPhotoCache[k]&&!cardSoldPhotoCache[k].error&&!cardSoldPhotoCache[k].loading&&!force)return;
 const paint=()=>{document.querySelectorAll('.card-sold-photos').forEach(n=>{if(n.getAttribute('data-sold-key')===k){const html=cardSoldPhotosHTML(c,col.id,n.id||'');n.outerHTML=html}});
  if(currentCard!==key(c))return;const art=document.getElementById('cvModalArt'),first=cardSoldPhotoCache[k]?.items?.[0];
  if(art&&first&&document.getElementById('modal')?.classList.contains('show')&&!art.querySelector('.card-photo-wrap')){art.innerHTML='<div class="card-photo-wrap"><img class="modalphoto" src="'+esc(first.image)+'" alt="'+esc(first.title)+'" referrerpolicy="no-referrer" onerror="this.parentElement.outerHTML=\'<div class=&quot;photo-placeholder&quot;>Sin foto</div>\'"><small class="photo-provenance unverified">Foto de una venta · 130point</small></div>'}};
 const product=String(col.product_line||col.name||'').replace(/^\d{4}\/\d{2}\s*/,'').replace(/^Topps\s+/i,'');
 const query=[c.name,c.code&&/^\d+$/.test(c.code)?'#'+c.code:c.code,String(col.season||'').replace('/','-'),'Topps',product].filter(Boolean).join(' ').replace(/\s+/g,' ').slice(0,170);
 cardSoldPhotoCache[k]={loading:true};paint();
 try{
  const response=await fetch('/api/market-search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,limit:30})});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw Object.assign(new Error(result.error||('Error HTTP '+response.status)),{retry:result.code!=='API_NOT_CONFIGURED'&&result.code!=='LOCAL_RATE_LIMIT'});
  const sales=Array.isArray(result.sales)?result.sales:[];
  const seen=new Set();const items=soldPhotoMatches(c,sales,col).filter(s=>!seen.has(s.image)&&seen.add(s.image)).slice(0,8);
  cardSoldPhotoCache[k]={items,total:sales.length,query};
 }catch(e){cardSoldPhotoCache[k]={error:e.message||'No se ha podido consultar la fuente de ventas.',retry:e.retry!==false}}
 paint();
}

function cardSalesLiveHTML(c){
 const r=cardSalesLiveCache[key(c)];
 if(!r)return '<section id="cardSalesLive" hidden class="cm-live-detail card-sales-live"><b>Ventas cerradas · The Card API</b><small>Conector preparado. La consulta pública se activará cuando esté configurada una licencia que permita mostrar estos datos en CardVault.</small><button type="button" class="btn cm-refresh" disabled>Proveedor pendiente de activar</button><small class="source">No se consulta ni se almacena información del proveedor hasta habilitar el acceso autorizado.</small></section>';
 const rows=Array.isArray(r.sales)?r.sales:[];
 const money=x=>x.price==null?'Precio no confirmado':Number(x.price).toLocaleString('es-ES',{style:'currency',currency:['EUR','USD','GBP','CAD','AUD'].includes(x.currency)?x.currency:'USD'});
 const quality=x=>x.matchLevel==='strong'?'Coincidencia alta':x.matchLevel==='possible'?'Coincidencia parcial':'Revisar manualmente';
 const errorBlock=r.error?'<small class="sale-provider-error">No se ha podido consultar: '+esc(r.note||'Error del proveedor')+'</small>':'';
 const retryBlock=r.error?(r.status===401||r.status===403?'':'<button type="button" class="btn cm-refresh" data-cv-act="refreshCardSales" data-cv-arg="'+encKey(key(c))+'" data-cv-arg2="1">Reintentar</button>'):'<button type="button" class="btn cm-refresh" data-cv-act="refreshCardSales" data-cv-arg="'+encKey(key(c))+'" data-cv-arg2="1">Actualizar ventas</button>';
 const results=rows.length?rows.map(x=>'<article class="card-sale-result"><div><strong>'+esc(x.title||'Venta sin título')+'</strong><small><span class="sale-match '+esc(x.matchLevel||'weak')+'">'+quality(x)+'</span> · '+esc(x.saleDate||'Fecha no indicada')+' · '+esc(x.platform||'Marketplace')+' · '+(x.priceConfirmed?'Precio final confirmado':'Precio estimado / pendiente')+(x.grader?' · '+esc(x.grader)+' '+esc(x.grade||''):'')+'</small>'+(x.cardSet||x.cardNumber?'<small>Ficha detectada: '+esc([x.year,x.cardSet,x.cardNumber].filter(Boolean).join(' · '))+'</small>':'')+'</div><b>'+esc(money(x))+'</b>'+(x.listingUrl&&safeMarketUrl(x.listingUrl)?'<a href="'+esc(x.listingUrl)+'" target="_blank" rel="noopener noreferrer">Ver venta original</a>':'')+'</article>').join(''):(r.error?'':'<small>No se han encontrado ventas con estos términos y filtros.</small>');
 return '<section id="cardSalesLive" class="cm-live-detail card-sales-live"><b>The Card API · '+rows.length+' ventas candidatas</b><small>'+esc(r.generatedAt||'')+' · '+esc(r.note||'')+'</small>'+errorBlock+results+retryBlock+'<small class="source">Los niveles indican coincidencia textual, no autenticación de la carta. Verifica edición, número, insert, paralelo, estado y moneda antes de valorar.</small></section>';
}
async function refreshCardSales(enc,force=false){
 const k=decodeURIComponent(enc),c=cards.find(x=>key(x)===k);if(!c)return {error:'Carta no encontrada'};
 const cached=cardSalesLiveCache[k];if(cached&&!force&&Date.now()-cached.fetchedAt<300000)return cached;
 const panel=document.getElementById('cardSalesLive');if(panel){const b=panel.querySelector('button');if(b){b.disabled=true;b.textContent='Buscando ventas…'}}
 try{
  const client=window.stadiumMarketSupabase;if(!client)throw new Error('El módulo de acceso todavía no está disponible.');
  const session=await client.auth.getSession();if(session.error)throw session.error;
  const token=session.data.session?.access_token;if(!token)throw new Error('Inicia sesión para consultar ventas cerradas.');
  const response=await fetch(SUPABASE_URL+'/functions/v1/thecardapi-sales',{method:'POST',headers:{'Content-Type':'application/json','apikey':SUPABASE_PUBLISHABLE_KEY,'Authorization':'Bearer '+token},body:JSON.stringify({name:c.name,number:c.code,productLine:activeCollection().product_line||activeCollection().name||'',section:c.section,graded:false})});
  const result=await response.json().catch(()=>({}));if(!response.ok)throw Object.assign(new Error(result.message||result.error||('Error HTTP '+response.status)),{status:response.status});
  cardSalesLiveCache[k]={...result,fetchedAt:Date.now()};
 }catch(e){cardSalesLiveCache[k]={sales:[],generatedAt:'',note:e.message,error:true,status:e.status||0,fetchedAt:Date.now()};}
 const fresh=cardSalesLiveCache[k];if(currentCard===k){const node=document.getElementById('cardSalesLive');if(node)node.outerHTML=cardSalesLiveHTML(c)}
 return fresh;
}

const MARKET_TYPE_LABELS={sold_comp:'Venta individual',sold_comp_summary:'Resumen de ventas',listing:'Anuncio activo',estimate:'Estimación'};
function marketTypeLabel(t){return MARKET_TYPE_LABELS[t]||'Referencia sin clasificar'}
// Estadística de referencias de mercado de una carta: solo variante Base, sin graduar, EUR y tipos de venta cerrada.
// Anuncios activos y estimaciones nunca entran en el cálculo. Los resúmenes ya son medianas de varias ventas: por eso
// mínimo y máximo se presentan como rango de referencias, no como la venta más barata o más cara.
function marketStatsFor(c){
 const k=key(c);
 const personal=personalMarketRefs.filter(r=>r.cardKey===k&&(!r.collectionId||r.collectionId===activeCollectionId));
 // Observaciones externas: solo las enlazadas a la ficha concreta de la carta (verificables). Las de catálogo general se muestran pero no puntúan.
 const verifiedExternal=marketObservationsFor(c).filter(r=>(marketUrlIsCardSpecific(r.source_url)&&r.verification_status==='reviewed'&&r.match_level==='exact')||window.cvPriceHistory?.reviewOk?.(r));
 const all=verifiedExternal.concat(personal).filter(r=>String(r.variant||'Base').trim().toLowerCase()==='base'&&['sold_comp','sold_comp_summary'].includes(String(r.observation_type||''))&&/^[A-Z]{3}$/.test(String(r.currency||'').toUpperCase())&&!/\b(psa|bgs|cgc|sgc|beckett)\b/i.test(String(r.condition||''))&&Number(r.price)>0&&!window.cvPriceHistory?.isExcluded?.(r));
 if(!all.length)return null;
 // Nunca se mezclan ni convierten monedas: se usa la moneda con más referencias y se informa de las excluidas.
 const byCur={};all.forEach(r=>{const cur=String(r.currency).toUpperCase();(byCur[cur]||(byCur[cur]=[])).push(r)});
 const currency=Object.keys(byCur).sort((a,b)=>byCur[b].length-byCur[a].length||(a==='EUR'?-1:b==='EUR'?1:0))[0],rows=byCur[currency],otherCurrencies=all.length-rows.length;
 const prices=rows.map(r=>Number(r.price)).sort((a,b)=>a-b),mid=prices.length>>1;
 const median=prices.length%2?prices[mid]:(prices[mid-1]+prices[mid])/2;
 const dates=rows.map(r=>String(r.sale_date||'').slice(0,10)).filter(Boolean).sort();
 const samples=rows.reduce((n,r)=>n+Math.max(1,Math.round(Number(r.sample_count)||1)),0);
 const summaries=rows.filter(r=>r.observation_type==='sold_comp_summary').length;
 // Tendencia: compara la mediana de la mitad más reciente con la de la más antigua (mínimo 4 referencias fechadas).
 let trend=null;const dated=rows.filter(r=>r.sale_date).sort((a,b)=>String(a.sale_date).localeCompare(String(b.sale_date)));
 if(dated.length>=4){const med=a=>{const s=a.map(r=>Number(r.price)).sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};const h=dated.length>>1,old=med(dated.slice(0,h)),now=med(dated.slice(dated.length-h));if(old>0)trend=(now-old)/old}
 return {min:prices[0],max:prices[prices.length-1],median,n:rows.length,samples,summaries,singles:rows.length-summaries,latest:dates[dates.length-1]||'',trend,currency,otherCurrencies};
}
function cardMarketSignalHTML(c){
 const k=key(c),max=Number(watch[k]?.max||0),live=cardMarketLiveCache[k],p=live?.prices||{},st=marketStatsFor(c);
 const fmtIn=(n,cur)=>{try{return Number(n).toLocaleString('es-ES',{style:'currency',currency:cur,maximumFractionDigits:2})}catch{return Number(n).toFixed(2)+' '+cur}},fmt=n=>fmtIn(n,'EUR'),fmtSt=n=>fmtIn(n,st.currency);
 const apiTrend=p.trendMinor!=null?Number(p.trendMinor)/100:null,apiLow=p.lowMinor!=null?Number(p.lowMinor)/100:null;
 const trendTxt=st&&st.trend!==null?(st.trend>0.03?'▲ '+(st.trend*100).toFixed(0)+'%':st.trend<-0.03?'▼ '+(Math.abs(st.trend)*100).toFixed(0)+'%':'＝ estable'):'';
 const trendCls=st&&st.trend!==null?(st.trend>0.03?'up':st.trend<-0.03?'down':'flat'):'';
 const date=st&&st.latest?new Date(st.latest+'T12:00:00').toLocaleDateString('es-ES',{day:'2-digit',month:'short'}):'';
 const stats=st?`<div class="card-market-signal" title="Rango de referencias de venta cerrada (variante Base, sin graduar, moneda original sin convertir). Los resúmenes de ventas ya son medianas: mínimo y máximo no son operaciones individuales."><span><small>Mín. ref.</small><b>${fmtSt(st.min)}</b></span><span class="trend"><small>Mediana · ${esc(st.currency)}</small><b>${fmtSt(st.median)}</b></span><span><small>Máx. ref.</small><b>${fmtSt(st.max)}</b></span></div><small class="cm-attribution">${st.n} ref. · ${st.singles} venta(s) individual(es) · ${st.summaries} resumen(es) · ${st.samples} venta(s) analizadas${date?' · hasta '+esc(date):''}${st.otherCurrencies?' · '+st.otherCurrencies+' ref. en otra moneda excluida(s)':''}${trendTxt?' · <span class="market-trend '+trendCls+'">'+trendTxt+'</span>':''}</small>`:'<div class="card-market-signal empty"><span><small>Mercado</small><b>Sin datos suficientes</b></span></div>';
 const cm=apiTrend!==null||apiLow!==null?`<small class="cm-attribution">Cardmarket.pro (precio de referencia, no venta cerrada): ${apiTrend!==null?'tendencia '+fmt(apiTrend):''}${apiLow!==null?' · mín. '+fmt(apiLow):''} · ${esc(live.asOf||'fecha no disponible')}</small>`:'';
 const radar=max>0?`<small class="radar-target">Tu máximo de compra (radar): <b>${fmt(max)}</b></small>`:'';
 return stats+cm+radar+`<button type="button" class="cm-mini-refresh" data-cv-act="refreshCardMarketPrice" data-cv-arg="${encKey(k)}">${live?'↻':'＋'} Cardmarket</button>`;
}
function catalogTileTap(enc,btn){if(document.body.classList.contains('cv-selecting')){const k=decodeURIComponent(enc),on=!bulkSelected.has(k),box=btn?.closest('.card')?.querySelector('.bulk-card-check');if(box)box.checked=on;btn?.closest('.card')?.classList.toggle('bulk-picked',on);toggleBulkCard(enc,on);return}openCard(enc)}
function toggleBulkMode(force){const on=typeof force==='boolean'?force:!document.body.classList.contains('cv-selecting');document.body.classList.toggle('cv-selecting',on);const b=document.getElementById('toggleBulkMode');if(b){b.setAttribute('aria-pressed',String(on));b.textContent=on?'Hecho':'Seleccionar'}if(!on&&bulkSelected.size===0)renderBulkToolbar(filtered())}
function cardHTML(c){const k=key(c),e=encKey(k),fav=favs.includes(k),owned=cardOwnershipInfo(c),url=cardImage(c),status=imageStatusMap[k],picked=bulkSelected.has(k),st=marketStatsFor(c);const prov=url?(status==='verified'?'':status==='official_preview'?'Preview':status==='cardmarket'?'cardmarket.pro':'Sin verificar'):'';const money=n=>{try{return Number(n).toLocaleString('es-ES',{style:'currency',currency:st.currency,maximumFractionDigits:2})}catch{return Number(n).toFixed(2)+' '+st.currency}};const kind=[c.section,c.autograph?'Autógrafo':''].filter(Boolean).join(' · ');return `<article class="card cv-ctile${picked?' bulk-picked':''}${owned.copies?' is-owned':''}"><button type="button" class="cv-ctile-main" data-cv-act="catalogTileTap" data-cv-arg="${e}"><span class="cv-tile-img"><span class="cv-tile-noimg" aria-hidden="true">${esc(c.code)}</span>${url?`<img src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:''}${prov?`<small class="cv-prov">${prov}</small>`:''}${owned.copies?`<span class="cv-qty">Tengo ×${owned.copies}</span>`:''}${c.rookie?'<span class="cv-rc">RC</span>':''}</span><span class="cv-tile-body"><span class="cv-name">${esc(c.name)}</span><span class="cv-meta">#${esc(c.code)} · ${esc(c.team||'')}</span>${watch[key(c)]?'<span class="cv-want-badge">Busco</span>':''}${kind?`<span class="cv-variant">${esc(kind)}</span>`:''}${st?`<span class="cv-price"><b>${money(st.median)}</b><small>mediana · ${st.n} ref.</small></span>`:''}</span></button><button type="button" class="cv-qa-btn" data-cv-act="cvQuickAdd.open" data-cv-arg="${e}" aria-label="Añadir ${esc(c.name)} a mi colección">+</button><button type="button" class="fav ${fav?'on':''}" data-cv-act="toggleFav" data-cv-arg="${e}" aria-label="${fav?'Quitar de favoritos':'Añadir a favoritos'}" aria-pressed="${fav}">${fav?'★':'☆'}</button><label class="bulk-select-label"><input class="bulk-card-check" type="checkbox" ${picked?'checked':''} onchange="toggleBulkCard('${e}',this.checked);this.closest('.card').classList.toggle('bulk-picked',this.checked)" aria-label="Seleccionar ${esc(c.name)}"></label></article>`}
function populateCardTypeFilter(){const el=document.getElementById('cardTypeFilter');if(!el)return;const current=el.value;const types=[...new Set(cards.map(c=>String(c.cardType||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es',{numeric:true,sensitivity:'base'}));el.innerHTML='<option value="">Todos los tipos de carta</option>'+types.map(t=>'<option value="'+esc(t)+'">'+esc(t)+'</option>').join('');if(types.includes(current))el.value=current}
// Número de carta: coincidencia exacta con el código completo ("SC-9") o con su parte numérica ("9", "10" no encuentra "100").
function cardCodeMatches(code,q){code=String(code||'').toLowerCase().trim();q=String(q||'').toLowerCase().trim().replace(/^#/,'');if(!q)return true;if(code===q)return true;const n=code.match(/(\d+)\s*$/);return /^\d+$/.test(q)&&!!n&&Number(n[1])===Number(q)}
function looksLikeCardCode(q){return /^#?([a-z]{1,6}-?)?\d{1,4}$/i.test(String(q||'').trim())}
// Orden del checklist: secciones en el orden de carga y, dentro de cada una, número natural (1, 2… 10… 100).
function checklistOrder(arr){const sec=new Map();cards.forEach(c=>{if(!sec.has(c.section))sec.set(c.section,sec.size)});return arr.slice().sort((a,b)=>(sec.get(a.section)??0)-(sec.get(b.section)??0)||String(a.code||'').localeCompare(String(b.code||''),'es',{numeric:true,sensitivity:'base'}))}
function filtered(){let q=search.value.toLowerCase().trim(),num=(document.getElementById('cardNumberSearch')?.value||'').toLowerCase().trim(),s=section.value,t=team.value,ct=document.getElementById('cardTypeFilter')?.value||'',im=document.getElementById('imageFilter')?.value||'',st=document.getElementById('catalogStatusFilter')?.value||'';return cards.filter(c=>{const url=!!cardImage(c),status=imageStatusMap[key(c)]||'',owned=collectionItems.some(x=>x.cardKey===key(c)&&Number(x.qty||0)>0&&x.saleStatus!=='Vendida'),code=String(c.code||'').toLowerCase();return (!s||c.section===s)&&(!t||c.team===t)&&(!ct||String(c.cardType||'')===ct)&&(!num||cardCodeMatches(code,num))&&(!q||(looksLikeCardCode(q)?cardCodeMatches(code,q):[c.name,c.team,c.code,c.section,c.cardType,c.autograph?'autograph':'',c.rookie?'rookie':'',...(c.variants||[]).flatMap(v=>[v.variant_name,v.parallel_group,v.serial_number,v.print_run])].join(' ').toLowerCase().includes(q)))&&(!im||(im==='with'&&url)||(im==='missing'&&!url)||(im==='verified'&&url&&['verified','official_preview'].includes(status))||(im==='cardmarket'&&url&&status==='cardmarket')||(im==='unverified'&&url&&! ['verified','official_preview','cardmarket'].includes(status)))&&(!st||(st==='rookie'&&c.rookie)||(st==='autograph'&&(c.autograph||(c.variants||[]).some(v=>v.is_auto)))||(st==='numbered'&&(c.variants||[]).some(v=>v.is_numbered||v.serial_number||v.print_run))||(st==='relic'&&(c.variants||[]).some(v=>v.is_relic))||(st==='owned'&&owned)||(st==='missing-owned'&&!owned))})}
function renderPhotoCoverage(){const el=document.getElementById("photoCoverage");if(!el)return;const total=cards.length,withPhoto=cards.filter(c=>!!cardImage(c)).length,verified=cards.filter(c=>imageStatusMap[key(c)]==='verified').length,previews=cards.filter(c=>imageStatusMap[key(c)]==="official_preview").length,cardmarket=cards.filter(c=>imageStatusMap[key(c)]==='cardmarket').length,missing=total-withPhoto,unknown=withPhoto-verified-previews-cardmarket,coverage=total?withPhoto/total*100:0,current=document.getElementById("imageFilter")?.value||"";const item=(filter,count,label,sub)=>`<button type="button" class="photo-coverage-item ${current===filter?"active":""}" data-photo-filter="${filter}"><strong>${count}</strong><span>${label}<br>${sub}</span></button>`;el.innerHTML=`<div class="photo-coverage-head"><b>Cobertura fotográfica</b><small>${withPhoto} de ${total} cartas · ${coverage.toFixed(1).replace(".",",")}% con imagen</small></div><div class="photo-coverage-grid">${item("with",withPhoto,"Con fotografía","Cualquier imagen")}${item("verified",verified+previews,"Verificadas / preview",verified+" verificadas · "+previews+" previews")}${item("cardmarket",cardmarket,"Cardmarket temporal","Caché de 5 minutos")}${item("missing",missing,"Sin fotografía","Pendientes de imagen")}${item("unverified",unknown,"Sin verificar","Revisar procedencia")}</div><div class="photo-coverage-track"><div class="photo-coverage-fill" style="width:${coverage.toFixed(2)}%"></div></div><div class="photo-scan-controls"><button type="button" class="btn" id="cardmarketImageScanButton" data-cv-act="${cardmarketImageScanRunning?'stopCardmarketImageScan':'startCardmarketImageScan'}">${cardmarketImageScanRunning?'Detener búsqueda':'Buscar fotos con Cardmarket'}</button><small>Busca coincidencias exactas. Cardmarket solo permite caché temporal de 5 minutos; para conservar fotos, sube una imagen propia o utiliza una fuente con permiso de almacenamiento. <a href="https://uk.topps.com/pages/topps-stadium-club-chrome-uefa-champions-league" target="_blank" rel="noopener noreferrer">Checklist y lanzamiento oficial de Topps</a>.</small></div>${cardmarketImageScanStatus?`<div class="photo-scan-status" role="status">${esc(cardmarketImageScanStatus)}</div>`:''}`;el.querySelectorAll("[data-photo-filter]").forEach(b=>b.addEventListener("click",()=>{const f=document.getElementById("imageFilter");f.value=b.dataset.photoFilter;page=0;render()}))}
async function startCardmarketImageScan(){
 if(cardmarketImageScanRunning)return;
 const pending=cards.filter(c=>!cardImage(c));
 if(!pending.length){cardmarketImageScanStatus='Todas las cartas de esta colección ya tienen imagen.';renderPhotoCoverage();return}
 cardmarketImageScanRunning=true;cardmarketImageScanStop=false;cardmarketImageScanStatus='Preparando búsqueda de '+pending.length+' cartas…';renderPhotoCoverage();
 let done=0,found=0,noMatch=0,errors=0;
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 try{
  for(let i=0;i<pending.length;i+=10){
   if(cardmarketImageScanStop)break;
   const batch=pending.slice(i,i+10);
   for(let j=0;j<batch.length;j++){
    const c=batch[j];
    if(cardmarketImageScanStop)break;
    const result=await refreshCardMarketPrice(encKey(key(c)),{silent:true});done++;
    if(result?.imageUrl)found++;else if(!result?.error)noMatch++;else if(result?.error){errors++;if(result.code==='api_key_missing'||result.status===401||result.status===403||/Inicia sesión|Falta configurar|cuenta con sesión/.test(result.error)){cardmarketImageScanStop=true;cardmarketImageScanStatus=result.error;break}}
    cardmarketImageScanStatus='Buscando imágenes · '+done+'/'+pending.length+' · '+found+' encontradas · '+noMatch+' sin coincidencia · '+errors+' errores';
    renderPhotoCoverage();
    if(result?.status===429){cardmarketImageScanStop=true;cardmarketImageScanStatus='Límite de Cardmarket alcanzado. Espera antes de volver a intentarlo.';break}
    if(!cardmarketImageScanStop&&j<batch.length-1)await wait(1500);
   }
   render();
   if(!cardmarketImageScanStop&&i+10<pending.length){cardmarketImageScanStatus+=' · Pausa de 20 s para respetar el límite de la API';renderPhotoCoverage();await wait(20000)}
  }
 }finally{
  cardmarketImageScanRunning=false;
  if(cardmarketImageScanStop){if(!cardmarketImageScanStatus.includes('Límite')&&!cardmarketImageScanStatus.includes('configurar')&&!cardmarketImageScanStatus.includes('sesión'))cardmarketImageScanStatus='Búsqueda detenida · '+done+'/'+pending.length+' procesadas · '+found+' imágenes encontradas.'}
  else cardmarketImageScanStatus='Búsqueda terminada · '+done+'/'+pending.length+' procesadas · '+found+' imágenes encontradas · '+noMatch+' sin coincidencia exacta.';
  render();renderPhotoCoverage();
 }
}
function stopCardmarketImageScan(){cardmarketImageScanStop=true;cardmarketImageScanStatus='Deteniendo la búsqueda después de la carta actual…';renderPhotoCoverage()}
function renderChecklistProgress(){const owned=new Set(collectionItems.filter(x=>Number(x.qty||0)>0&&x.saleStatus!=='Vendida').map(x=>x.cardKey));const total=cards.length,have=cards.filter(c=>owned.has(key(c))).length,missing=Math.max(0,total-have),pct=total?have/total*100:0;const el=document.getElementById('checklistProgress');if(el)el.innerHTML=`<div class="progress-head"><b>Progreso de colección</b><strong>${pct.toFixed(1).replace('.',',')}%</strong></div><div class="progress-track"><div class="progress-fill" style="width:${pct.toFixed(2)}%"></div></div><div class="progress-meta"><span>${have} de ${total} cartas registradas</span><span>${missing} pendientes</span></div>`}
function render(){let arr=filtered();const sort=document.getElementById('catalogSort')?.value||'checklist';if(sort==='checklist')arr=checklistOrder(arr);else{const checklistIdx=new Map(checklistOrder(arr).map((c,i)=>[key(c),i]));const owned=new Set(collectionItems.filter(x=>Number(x.qty||0)>0&&x.saleStatus!=='Vendida').map(x=>x.cardKey));arr=arr.slice().sort((a,b)=>{if(sort==='name')return String(a.name||'').localeCompare(String(b.name||''),'es',{sensitivity:'base'});if(sort==='team')return String(a.team||'').localeCompare(String(b.team||''),'es',{sensitivity:'base'})||String(a.name||'').localeCompare(String(b.name||''),'es',{sensitivity:'base'});if(sort==='code')return String(a.code||'').localeCompare(String(b.code||''),'es',{numeric:true,sensitivity:'base'});if(sort==='rookie')return Number(!!b.rookie)-Number(!!a.rookie)||String(a.code||'').localeCompare(String(b.code||''),'es',{numeric:true});if(sort==='photo')return Number(!!cardImage(b))-Number(!!cardImage(a))||checklistIdx.get(key(a))-checklistIdx.get(key(b));if(sort==='price'){const ha=window.cvPriceHistory?window.cvPriceHistory.salePoints(a).length:0,hb=window.cvPriceHistory?window.cvPriceHistory.salePoints(b).length:0;return Number(hb>0)-Number(ha>0)||hb-ha||checklistIdx.get(key(a))-checklistIdx.get(key(b))}if(sort==='owned')return Number(owned.has(key(b)))-Number(owned.has(key(a)))||String(a.code||'').localeCompare(String(b.code||''),'es',{numeric:true});return 0})}const pages=Math.max(1,Math.ceil(arr.length/pageSize));page=Math.min(page,pages-1);const visible=(page+1)*pageSize;cardsDiv.innerHTML=arr.slice(0,visible).map(cardHTML).join('')||'<div class="empty">No hay resultados</div>';renderActiveCatalogFilters();renderBulkToolbar(arr);renderChecklistProgress();renderPhotoCoverage();pagination.innerHTML=`<span style="text-align:center">Mostrando ${Math.min(visible,arr.length)} de ${arr.length} cartas</span>${page<pages-1?`<button type="button" class="btn" data-cv-act="pageMore">Cargar ${Math.min(pageSize,arr.length-visible)} más</button>`:''}`}
const cardsDiv=document.getElementById('cards'),pagination=document.getElementById('pagination');search.oninput=()=>{page=0;render()};document.getElementById('cardNumberSearch')?.addEventListener('input',()=>{page=0;render()});section.onchange=team.onchange=()=>{page=0;render()};document.getElementById('cardTypeFilter')?.addEventListener('change',()=>{page=0;render()});document.getElementById('imageFilter').onchange=()=>{page=0;render()};document.getElementById('catalogStatusFilter').onchange=()=>{page=0;render()};document.getElementById('catalogSort').onchange=()=>{page=0;render()};
function toggleBulkCard(enc,checked){const k=decodeURIComponent(enc);if(checked)bulkSelected.add(k);else bulkSelected.delete(k);renderBulkToolbar(filtered());}
function renderBulkToolbar(arr){let el=document.getElementById('bulkCatalogToolbar');if(!el){el=document.createElement('div');el.id='bulkCatalogToolbar';el.className='bulk-catalog-toolbar';const target=document.querySelector('.catalog-toolbar');target?.insertAdjacentElement('afterend',el)}if(!el)return;const valid=arr.filter(c=>bulkSelected.has(key(c))).length;el.innerHTML='<div><b>'+bulkSelected.size+' seleccionadas</b><small>La selección se conserva al cambiar de página.</small></div><div class="bulk-actions"><button type="button" class="btn" data-cv-act="selectVisibleCards">Seleccionar resultados</button><button type="button" class="btn" data-cv-act="clearBulkSelection">Limpiar</button><button type="button" class="btn bulk-add" '+(bulkSelected.size?'':'disabled')+' data-cv-act="bulkAddToCollection">＋ Añadir a mi colección</button></div>'}
function selectVisibleCards(){filtered().forEach(c=>bulkSelected.add(key(c)));render()}
function clearBulkSelection(){bulkSelected.clear();render()}
function bulkAddToCollection(){const chosen=cards.filter(c=>bulkSelected.has(key(c)));if(!chosen.length)return;if(!confirm('¿Añadir '+chosen.length+' cartas a tu colección como 1 copia Base, sin coste registrado?'))return;let added=0;for(const c of chosen){const cardKey=key(c),existing=collectionItems.find(x=>x.cardKey===cardKey&&String(x.variant||'Base').trim().toLowerCase()==='base'&&x.condition==='Raw / sin graduar'&&x.saleStatus==='En colección');if(existing)existing.qty=Number(existing.qty||0)+1;else collectionItems.push({id:'ci-'+Date.now()+'-'+Math.floor(Math.random()*100000)+'-'+added,cardKey,variant:'Base',qty:1,condition:'Raw / sin graduar',unitCost:0,marketValue:0,saleStatus:'En colección',date:'',notes:'Añadida mediante selección múltiple',createdAt:new Date().toISOString()});added++}bulkSelected.clear();persist();render();renderCollection();renderFavs();alert('Se han añadido '+added+' cartas. Puedes editar después la variante, coste y estado de cada una.')}

const catalogFilterPanel=document.getElementById('catalogFilters'),catalogFilterToggle=document.getElementById('toggleCatalogFilters');
catalogFilterToggle?.addEventListener('click',()=>{const open=catalogFilterPanel.hidden;catalogFilterPanel.hidden=!open;catalogFilterToggle.setAttribute('aria-expanded',String(open));catalogFilterToggle.classList.toggle('active',open)});
function renderActiveCatalogFilters(){
 const chips=document.getElementById('catalogActiveChips'),count=document.getElementById('catalogFilterCount');if(!chips||!count)return;
 const active=[{id:'section',label:'Categoría',value:section.value,text:section.selectedOptions[0]?.textContent},{id:'team',label:'Equipo',value:team.value,text:team.selectedOptions[0]?.textContent},{id:'cardTypeFilter',label:'Tipo',value:document.getElementById('cardTypeFilter')?.value||'',text:document.getElementById('cardTypeFilter')?.selectedOptions[0]?.textContent},{id:'cardNumberSearch',label:'N.º',value:document.getElementById('cardNumberSearch')?.value||'',text:document.getElementById('cardNumberSearch')?.value},{id:'imageFilter',label:'Foto',value:imageFilter.value,text:imageFilter.selectedOptions[0]?.textContent},{id:'catalogStatusFilter',label:'Estado',value:document.getElementById('catalogStatusFilter')?.value||'',text:document.getElementById('catalogStatusFilter')?.selectedOptions[0]?.textContent}].filter(x=>x.value);
 count.textContent=String(active.length);catalogFilterToggle?.classList.toggle('has-filters',active.length>0);
 chips.innerHTML=active.map(x=>'<button type="button" class="catalog-chip" data-clear-filter="'+x.id+'" aria-label="Quitar filtro '+esc(x.label)+'">'+esc(x.label)+': '+esc(x.text)+' <b>×</b></button>').join('')+(active.length?'<button type="button" class="catalog-clear" data-clear-all>Limpiar filtros</button>':'');
 chips.querySelectorAll('[data-clear-filter]').forEach(b=>b.addEventListener('click',()=>{const el=document.getElementById(b.dataset.clearFilter);if(el)el.value='';page=0;render()}));
 chips.querySelector('[data-clear-all]')?.addEventListener('click',()=>{section.value='';team.value='';document.getElementById('cardTypeFilter').value='';document.getElementById('cardNumberSearch').value='';imageFilter.value='';document.getElementById('catalogStatusFilter').value='';document.getElementById('catalogSort').value='checklist';page=0;render()});
}

function toggleFav(enc){let k=decodeURIComponent(enc);favs=favs.includes(k)?favs.filter(x=>x!==k):[...favs,k];persist();render();renderFavs()}
function toggleWatch(enc){let k=decodeURIComponent(enc);if(watch[k])delete watch[k];else watch[k]={max:0,offer:0};persist();render();renderFavs();renderRadar()}function renderRadar(){let entries=Object.entries(watch).map(([k,w])=>({k,w,c:cards.find(c=>key(c)===k)})).filter(x=>!!x.c);let bargains=entries.filter(x=>x.w.max>0&&x.w.offer>0&&x.w.offer<=x.w.max).length;radarSummary.innerHTML=`<div class="stat"><small>Cartas en radar</small><strong>${entries.length}</strong></div><div class="stat"><small>Ofertas bajo objetivo</small><strong>${bargains}</strong></div>`;radarList.innerHTML=entries.length?entries.map(({k,w,c})=>{let status=w.offer>0&&w.max>0?(w.offer<=w.max?'🟢 OPORTUNIDAD':'🔴 SOBRE OBJETIVO'):(w.max>0?'🎯 OBJETIVO FIJADO':'📝 COMPLETAR');let saving=w.max>0&&w.offer>0?Math.max(0,w.max-w.offer):0;return `<div class="oddsrow" style="grid-template-columns:1.5fr 1fr 1fr 1fr auto"><span><b>${esc(c.name)}</b><br><small>${esc(c.section)} · ${esc(c.code)} · ${esc(c.team||'')}</small></span><span>${status}<br><small>${saving?`Ahorro vs máximo: ${saving.toFixed(2)} €`:''}</small></span><label>Máximo €<input class="input" type="number" step="0.01" value="${w.max||''}" onchange="updateWatch('${encKey(k)}','max',this.value)"></label><label>Oferta €<input class="input" type="number" step="0.01" value="${w.offer||''}" onchange="updateWatch('${encKey(k)}','offer',this.value)"></label><button type="button" class="btn" data-cv-act="openCard" data-cv-arg="${encKey(k)}">Ficha</button></div>`}).join(''):'<p class="empty">Aún no has añadido cartas. Pulsa “＋ Radar” desde una carta del checklist.</p>'}function updateWatch(enc,field,value){let k=decodeURIComponent(enc);watch[k]=watch[k]||{max:0,offer:0};watch[k][field]=Number(value)||0;if(!watch[k].max&&!watch[k].offer)delete watch[k];persist();renderRadar();render()}function renderFavs(){favCards.innerHTML=favs.map(k=>{let c=cards.find(c=>key(c)===k);return c?cardHTML(c):''}).join('')||'<div class="empty">Aún no tienes favoritos.</div>'}
function cardVariantOptions(card){
 const records=Array.isArray(card?.variants)?card.variants:[];
 return [...new Set(['Base',...records.map(v=>String(v.variant_name||'').trim()).filter(Boolean)])];
}
const STADIUM_VARIANT_METADATA={
 'The Grail':{'Base':{run:35,label:'The Grail',family:'The Grail · insert'}},
 'Star Attitude':{'Base':{run:50,label:'Golden Star',family:'Star Attitude'},'Red Star':{run:5,label:'Red Star',family:'Star Attitude'}},
 'Behind the Lens Autos':{'Gold':{run:50,family:'Behind the Lens Autographs'},'Photo Negative':{run:25,family:'Behind the Lens Autographs'},'Black & White':{run:10,family:'Behind the Lens Autographs'},'Dark Room':{run:5,family:'Behind the Lens Autographs'}},
 'Classic Kits Autos':{'Base':{run:99,family:'Classic Kits Autographs'},'Purple':{run:75,family:'Classic Kits Autographs'},'Gold':{run:50,family:'Classic Kits Autographs'},'Orange':{run:25,family:'Classic Kits Autographs'},'Black':{run:10,family:'Classic Kits Autographs'},'Red':{run:5,family:'Classic Kits Autographs'}},
 'Dual Autographs':{'Orange':{run:25,family:'Dual Autographs'},'Black':{run:10,family:'Dual Autographs'},'Red':{run:5,family:'Dual Autographs'}},
 'Seat Relics':{'Orange':{run:25,family:'Stadium Spirit Seat Relics'},'Black':{run:10,family:'Stadium Spirit Seat Relics'},'Red':{run:5,family:'Stadium Spirit Seat Relics'}},
 'Autograph Relics':{'Black':{run:10,family:'Stadium Spirit Autographed Relics'},'Red':{run:5,family:'Stadium Spirit Autographed Relics'}},
 'UCL Final Stadium':{'Orange':{run:25,family:'UCL Final Stadium'},'Black':{run:10,family:'UCL Final Stadium'},'Red':{run:5,family:'UCL Final Stadium'}},
 'Members Only Image Variations':{'Gold':{run:50,family:'Members Only Image Variations'},'Orange':{run:25,family:'Members Only Image Variations'},'Black':{run:10,family:'Members Only Image Variations'},'Red':{run:5,family:'Members Only Image Variations'}},
 'Members Only Champions Club Autographs':{'Base':{run:75,family:'Champions Club Autographs'},'Gold':{run:50,label:'Gold Wave',family:'Champions Club Autographs'},'Orange':{run:25,label:'Orange Wave',family:'Champions Club Autographs'},'Purple':{run:15,label:'Purple Wave',family:'Champions Club Autographs'},'Black':{run:10,label:'Black Wave',family:'Champions Club Autographs'},'Red':{run:5,label:'Red Wave',family:'Champions Club Autographs'}},
 'Chrome Autographs':{'Aqua':{run:199,family:'Chrome Autographs · Refractor'},'Blue':{run:150,family:'Chrome Autographs · Refractor'},'Green':{run:99,family:'Chrome Autographs · Refractor'},'Purple':{run:75,family:'Chrome Autographs · Refractor'},'Gold':{run:50,family:'Chrome Autographs · Refractor'},'Orange':{run:25,family:'Chrome Autographs · Refractor'},'Black':{run:10,family:'Chrome Autographs · Refractor'},'Red':{run:5,family:'Chrome Autographs · Refractor'},'Aqua Blue Electric':{run:175,label:'Aqua/Blue Electric Charge',family:'Chrome Autographs · Electric Charge'},'Blue Green Electric':{run:125,label:'Blue/Green Electric Charge',family:'Chrome Autographs · Electric Charge'},'Green Purple Electric':{run:80,label:'Green/Purple Electric Charge',family:'Chrome Autographs · Electric Charge'},'Purple Gold Electric':{run:60,label:'Purple/Gold Electric Charge',family:'Chrome Autographs · Electric Charge'},'Gold Orange Electric':{run:30,label:'Gold/Orange Electric Charge',family:'Chrome Autographs · Electric Charge'},'Orange Black Electric':{run:12,label:'Orange/Black Electric Charge',family:'Chrome Autographs · Electric Charge'},'Black Red Electric':{run:8,label:'Black/Red Electric Charge',family:'Chrome Autographs · Electric Charge'},'Red Gold Electric':{run:3,label:'Red/Gold Electric Charge',family:'Chrome Autographs · Electric Charge'},'Green Members Only Geometric':{run:99,family:'Chrome Autographs · Members Only Geometric'},'Purple Members Only Geometric':{run:75,family:'Chrome Autographs · Members Only Geometric'},'Gold Members Only Geometric':{run:50,family:'Chrome Autographs · Members Only Geometric'},'Orange Members Only Geometric':{run:25,family:'Chrome Autographs · Members Only Geometric'},'Black Members Only Geometric':{run:10,family:'Chrome Autographs · Members Only Geometric'},'Red Members Only Geometric':{run:5,family:'Chrome Autographs · Members Only Geometric'}}
};
function variantMetadataOverride(card,record){if(!record)return null;const subset=String(card?.section||card?.subset||'').trim(),name=String(record.variant_name||'').trim();if(card?.collectionId===UCC_COLLECTION_ID&&subset==='Base'&&name==='First 11'){return {...record,display_name:'First 11 Refractor',parallel_group:record.parallel_group||'First 11',metadata_note:'Nombre contrastado con checklist UCC 2025/26'};}if(card?.collectionId!==LEGACY_COLLECTION_ID)return record;const meta=STADIUM_VARIANT_METADATA[subset]?.[name];if(!meta)return record;return {...record,print_run:Number(record.print_run)>0?record.print_run:meta.run,is_numbered:Number(record.print_run)>0?record.is_numbered:true,display_name:meta.label||name,parallel_group:record.parallel_group||meta.family,metadata_note:'Tirada complementada con checklist/odds contrastados'};}
function variantRecordFor(cardKey,variantName){
 const card=cards.find(c=>key(c)===cardKey);if(!card)return null;
 const record=(card.variants||[]).find(v=>String(v.variant_name||'').trim().toLowerCase()===String(variantName||'Base').trim().toLowerCase())||null;
 return variantMetadataOverride(card,record);
}
function parseSerialNumbers(raw){return String(raw||'').split(/[;,\n]+/).map(x=>x.trim()).filter(Boolean)}
function validateSerialNumbers(raw,qty,variantRecord){const entries=parseSerialNumbers(raw),isFrozen=/frozenfractor/i.test(String(variantRecord?.variant_name||''));if(isFrozen&&qty>5)return {ok:false,message:'FrozenFractor tiene un máximo de cinco ejemplares por carta.'};if(!entries.length)return {ok:true,entries:[]};if(entries.length>qty)return {ok:false,message:'Has indicado más numeraciones que copias. Reduce las numeraciones o aumenta la cantidad.'};const seen=new Set();if(isFrozen){for(const entry of entries){const m=entry.match(/^(-[1-5])\s*\/\s*0$/);if(!m)return {ok:false,message:'FrozenFractor utiliza numeración negativa: -5/0, -4/0, -3/0, -2/0 o -1/0.'};if(seen.has(entry))return {ok:false,message:'Has repetido la numeración '+entry+'.'};seen.add(entry)}return {ok:true,entries}}let expectedDenominator=Number(variantRecord?.print_run)>0?Number(variantRecord.print_run):null;for(const entry of entries){const m=entry.match(/^(\d+)\s*\/\s*(\d+)$/);if(!m)return {ok:false,message:'Formato de numeración incorrecto: usa, por ejemplo, 12/50.'};const serial=Number(m[1]),denominator=Number(m[2]);if(serial<1||denominator<1||serial>denominator)return {ok:false,message:'La numeración '+entry+' no es válida.'};if(expectedDenominator!==null&&denominator!==expectedDenominator)return {ok:false,message:variantRecord?.print_run?'La variante seleccionada está catalogada /'+variantRecord.print_run+'. La numeración '+entry+' no coincide. Comprueba el paralelo antes de guardar.':'Todas las copias de una misma variante deben compartir denominador.'};if(expectedDenominator===null)expectedDenominator=denominator;const key=serial+'/'+denominator;if(seen.has(key))return {ok:false,message:'Has repetido la numeración '+key+'.'};seen.add(key)}return {ok:true,entries}}
function variantDisplayName(record){const name=String(record?.display_name||record?.variant_name||'Base').trim()||'Base';if(/frozenfractor/i.test(String(record?.variant_name||name)))return name+' · 5 copias · -5/0 a -1/0';const run=Number(record?.print_run);if(!Number.isInteger(run)||run<=0)return name;const suffix=name.match(/\/(\d+)\s*$/);if(suffix)return Number(suffix[1])===run?name:name+' · catálogo '+(run===1?'1/1':'/'+run);return name+(run===1?' 1/1':' /'+run);}
function variantFamilyLabel(record,name,card){const explicit=String(record?.parallel_group||'').trim();if(explicit&&explicit.toLowerCase()!=='base')return explicit;const n=String(name||record?.variant_name||'').toLowerCase();let family='';if(n==='base')family='Base';else if(/frozenfractor/.test(n))family='FrozenFractor';else if(/mini[\s-]*diamonds/.test(n))family='Mini-Diamonds';else if(/lava/.test(n))family='Lava Refractor';else if(/x-fractor/.test(n))family='X-Fractor';else if(/geometric/.test(n))family='Geometric';else if(/electric charge/.test(n))family='Electric Charge';else if(/sapphire/.test(n))family='Sapphire';else if(/logofractor/.test(n)&&/starball/.test(n))family='Logofractor · Starball';else if(/logofractor/.test(n))family='Logofractor';else if(/starball/.test(n))family='Starball';else if(/hongbao/.test(n)&&/foil/.test(n))family='Hongbao Foil';else if(/hongbao/.test(n)&&/refractor/.test(n))family='Hongbao Refractor';else if(/hongbao/.test(n))family='Hongbao';else if(/superfractor/.test(n))family='Superfractor';else if(/first 11/.test(n))family='First 11';else if(/raywave/.test(n))family='RayWave';else if(/wave/.test(n))family='Wave';else if(/negative/.test(n))family='Negative';else if(/prism/.test(n))family='Prism';else if(/pulsar/.test(n))family='Pulsar';else if(/refractor/.test(n))family='Refractor';else family='Paralelos del subset';if(card?.collectionId===UCC_COLLECTION_ID&&/autograph/i.test(String(card.section||'')))return 'Autógrafos · '+family;return family}
function updateSerialNumberGuidance(selectId){const isEdit=selectId==='editCiVariant',select=document.getElementById(selectId),field=document.getElementById(isEdit?'editCiSerialNumbers':'ciSerialNumbers'),hint=document.getElementById(isEdit?'editCiSerialNumbersHint':'ciSerialNumbersHint');if(!select||!field||!hint)return;const cardKey=isEdit?collectionItems.find(x=>x.id===editingCollectionItemId)?.cardKey:currentCard,record=variantRecordFor(cardKey,select.value);if(/frozenfractor/i.test(String(record?.variant_name||''))){field.placeholder='Ej.: -5/0, -4/0';hint.textContent='FrozenFractor: numeración negativa especial (-5/0 a -1/0), cinco copias por carta. No se registra como /5.'}else if(Number(record?.print_run)>0){field.placeholder='Ej.: 12/'+record.print_run+', 13/'+record.print_run;hint.textContent='Introduce el número estampado en cada ejemplar. Se comprobará que el denominador coincida con la tirada /'+record.print_run+'.'}else{field.placeholder='Ej.: 12/50, 13/50';hint.textContent='Introduce la numeración tal como aparece en la carta. Si la tirada no está confirmada, se comprobará que todas las copias compartan denominador.'}}
function populateVariantSelect(id,card,selected){const el=document.getElementById(id);if(!el)return;const records=Array.isArray(card?.variants)?card.variants:[],options=cardVariantOptions(card);if(selected&&!options.some(x=>x.toLowerCase()===selected.toLowerCase()))options.push(selected);const groups=new Map();options.forEach(name=>{const rawRecord=records.find(v=>String(v.variant_name||'').trim().toLowerCase()===name.toLowerCase())||null,record=variantMetadataOverride(card,rawRecord);const group=record?variantFamilyLabel(record,record.display_name||name,card):'Sin verificar · registro anterior';if(!groups.has(group))groups.set(group,[]);groups.get(group).push({name,record})});el.innerHTML=[...groups.entries()].map(([group,items])=>'<optgroup label="'+esc(group)+'">'+items.map(({name,record})=>'<option value="'+esc(name)+'">'+esc(priceFinderVariantLabel(record,name))+'</option>').join('')+'</optgroup>').join('');el.value=options.find(x=>x.toLowerCase()===(selected||'Base').toLowerCase())||'Base';el.onchange=()=>updateSerialNumberGuidance(id);updateSerialNumberGuidance(id);const hint=document.getElementById('ciVariantSourceHint');if(id==='ciVariant'&&hint){const verifiedNames=[...new Set(records.map(v=>String(v.variant_name||'').trim()).filter(Boolean))],numbered=records.filter(v=>Number(variantMetadataOverride(card,v)?.print_run)>0||/frozenfractor/i.test(String(v.variant_name||''))).length,nonBase=verifiedNames.filter(v=>v.toLowerCase()!=='base');hint.textContent=!records.length?'Sin paralelos verificados para esta carta: de momento solo puedes registrar la Base.':nonBase.length?'Paralelos del catálogo · '+verifiedNames.length+' nombres; '+numbered+' variantes con numeración o tirada especial. Agrupadas por acabado para evitar confusiones.':'Solo se ha verificado la variante Base; no hay paralelos confirmados para esta colección.';}}
function openCard(enc){const collectionDetails=document.getElementById('cvCollectionDetails');if(collectionDetails)collectionDetails.open=false;currentCard=decodeURIComponent(enc);let c=cards.find(c=>key(c)===currentCard);if(!c){console.warn('CardVault: carta no encontrada',currentCard);return}let p=prices[currentCard]||{};populateVariantSelect('ciVariant',c,'Base');modalTitle.textContent=c.name+' · '+c.code;modalMeta.textContent=c.section+' | '+c.team+(c.rookie?' | Rookie':'')+(c.autograph?' | Autógrafo':'');modalPhoto.innerHTML=photoHTML(c,true)+cardSoldPhotosHTML(c,null,'cardSoldPhotos')+marketObservationsHTML(c)+`<details class="cv-details"><summary>Precio de mercado · Cardmarket y enlaces</summary>`+cardMarketLiveDetailHTML(c)+cardSalesLiveHTML(c)+`<div class="row marketlinks" style="gap:7px;margin:8px 0;${activeCollectionId===LEGACY_COLLECTION_ID?'':'display:none'}"><a class="btn" target="_blank" rel="noopener" href="https://www.collectosk.com/2025-26-topps-stadium-club-chrome-uefa-champions-league-soccer-cards/">Checklist Collectosk</a><a class="btn" target="_blank" rel="noopener" href="https://footcards.eu/cards/uefa-champions-league/topps-stadium-club-chrome-uefa-club-competitions/">Ofertas FootCards</a><a class="btn" target="_blank" rel="noopener" href="https://comps.no/sett/2025-26-topps-stadium-club-chrome-ucl">Ventas cerradas Comps</a><a class="btn" target="_blank" rel="noopener" href="https://www.cardzillo.com/collections/topps-stadium-club-chrome-uefa-club-competitions-2025-2026/">Tracker Cardzillo</a><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(queryCard(c))}">Buscar imagen exacta</a></div></details><details class="cv-details cv-photo-details"><summary>Fotos de mi ejemplar</summary><div class="box" style="margin:8px 0;padding:10px"><b>Fotos reales de tu ejemplar</b><p class="source">Función opcional en la nube: para guardar y consultar fotos privadas entre dispositivos necesitas iniciar sesión. No hace falta cuenta para usar el resto de CardVault.</p><div class="row" style="gap:7px;flex-wrap:wrap"><select id="userCardPhotoVariant" class="input" aria-label="Variante de la fotografía"></select><input id="userCardPhotoInput" type="file" accept="image/*" multiple><button type="button" class="btn" data-cv-act="uploadUserCardPhoto">Guardar fotos</button></div><div id="userCardPhotoStatus" class="source">Fotos privadas en la nube: acceso opcional con cuenta. El resto de la ficha funciona sin registro.</div><div id="userCardPhotoGallery" class="grid"></div></div></details>`;['Estimate','Sold','Buy','BuyDate','Target','Date','Source','Notes'].forEach(x=>{let el=document.getElementById('p'+x);if(el)el.value=p[x==='BuyDate'?'buyDate':x.toLowerCase()]??(x==='Qty'?'0':x==='Condition'?'Raw / sin graduar':'')});let w=watch[currentCard]||{};watchMax.value=w.max||'';watchOffer.value=w.offer||'';watchInfo.textContent=w.max?'Esta carta está en tu radar.':'Añádela al radar indicando precio máximo u oferta observada.';updateMargin();renderCardSales();renderCardCollectionItems();renderSaleInventoryOptions();saleInventoryItem.value='';ciVariant.value='Base';ciQty.value='1';ciCondition.value='Raw / sin graduar';ciUnitCost.value='';ciMarketValue.value='';ciSaleStatus.value='En colección';ciDate.value='';ciNotes.value='';populateVariantSelect('userCardPhotoVariant',c,'Base');renderGradedMarket();modal.classList.add('show');if(window.loadUserCardPhotos)window.loadUserCardPhotos(currentCard)}
function closeModal(){document.getElementById('modal')?.classList.remove('show')}function jumpToCollectionEntry(){const details=document.getElementById('cvCollectionDetails');if(details)details.open=true;const el=document.getElementById('ciVariant');if(el){if(!el.value.trim())el.value='Base';el.scrollIntoView({behavior:'smooth',block:'center'});setTimeout(()=>el.focus({preventScroll:true}),250)}}function openCardForCollection(enc){openCard(enc);const details=document.getElementById('cvCollectionDetails');if(details)details.open=true;setTimeout(jumpToCollectionEntry,180)}function saveCard(){
 if(!currentCard){alert('No hay ninguna carta seleccionada.');return}
 const value=id=>document.getElementById(id)?.value??'';
 try{
  prices[currentCard]={...(prices[currentCard]||{}),estimate:value('pEstimate'),sold:value('pSold'),buy:value('pBuy'),buyDate:value('pBuyDate'),target:value('pTarget'),date:value('pDate'),source:value('pSource'),notes:value('pNotes')};
  const max=value('watchMax'),offer=value('watchOffer');
  if(max!==''||offer!=='')watch[currentCard]={max:Number(max)||0,offer:Number(offer)||0};
  else delete watch[currentCard];
  persist();
  closeModal();
  render();
  renderFavs();
  renderRadar();
  stats();
 }catch(error){
  console.error('CardVault: no se pudo guardar la ficha',error);
  const feedback=document.getElementById('cardActionFeedback');
  if(feedback)feedback.textContent='No se ha podido guardar: '+(error&&error.message?error.message:'error inesperado');
  alert('No se ha podido guardar la ficha. Tus cambios siguen en pantalla; inténtalo de nuevo.');
 }
}
function renderSaleInventoryOptions(){const sel=document.getElementById('saleInventoryItem');if(!sel)return;const items=collectionItems.filter(x=>x.cardKey===currentCard&&Number(x.qty||0)>0);sel.innerHTML='<option value="">Venta sin vincular a inventario</option>'+items.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.variant)+' · '+esc(x.condition)+' · disponibles '+Number(x.qty)+' · coste '+Number(x.unitCost||0).toFixed(2)+' €/ud</option>').join('')}
function addSale(){if(!currentCard)return;const price=Number(salePrice.value),qty=Math.max(1,parseInt(saleQty.value,10)||1),fees=Math.max(0,Number(saleFees.value)||0),expenses=Math.max(0,Number(saleExpenses.value)||0);if(!(price>0)||!saleDate.value||!saleSource.value.trim()){alert('Indica precio, fecha y fuente para registrar una venta.');return}const inventoryId=saleInventoryItem.value||'',inventory=inventoryId?collectionItems.find(x=>x.id===inventoryId&&x.cardKey===currentCard):null;if(inventoryId&&!inventory){alert('No se encuentra la variante de inventario seleccionada.');return}if(inventory&&qty>Number(inventory.qty||0)){alert('No hay suficientes copias disponibles de esta variante.');return}let cost=Math.max(0,Number(saleCost.value)||0),fifo=null;if(inventory){fifo=consumeInventoryLots(inventory,qty);if(!fifo){alert('Los lotes de compra no cuadran con las existencias. Revisa el inventario antes de registrar la venta.');return}if(saleCost.value.trim()==='')cost=fifo.cost}const net=price-fees-expenses-cost,sale={id:'sale-'+Date.now()+'-'+Math.floor(Math.random()*10000),price,qty,fees,expenses,cost,costPerUnit:qty?cost/qty:0,pricePerUnit:qty?price/qty:0,net,netPerUnit:qty?net/qty:0,roi:cost>0?net/cost*100:null,date:saleDate.value,condition:saleCondition.value,source:saleSource.value.trim(),url:saleUrl.value.trim()};if(inventory){sale.collectionItemId=inventory.id;sale.variantSnapshot=inventory.variant;sale.inventoryStatusBefore=inventory.saleStatus||'En colección';sale.consumedLots=fifo.consumedLots;sale.fifoCost=fifo.cost;inventory.qty=Number(inventory.qty)-qty;refreshInventoryUnitCost(inventory);if(inventory.qty<=0){inventory.qty=0;inventory.saleStatus='Vendida'}else if(inventory.saleStatus==='Vendida')inventory.saleStatus='En colección'}sales[currentCard]=sales[currentCard]||[];sales[currentCard].push(sale);persist();renderSaleInventoryOptions();renderCardCollectionItems();renderCollection();salePrice.value='';saleDate.value='';saleSource.value='';saleUrl.value='';saleQty.value='1';saleFees.value='0';saleExpenses.value='0';saleCost.value='';saleInventoryItem.value='';renderCardSales();renderSalesDashboard()}
function renderCardSales(){const list=sales[currentCard]||[];let sorted=list.map(x=>Number(x.price)).filter(x=>x>0).sort((a,b)=>a-b),median=sorted.length?(sorted.length%2?sorted[(sorted.length-1)/2]:(sorted[sorted.length/2-1]+sorted[sorted.length/2])/2):0;let summary=sorted.length?`<div class="box"><b>Histórico registrado: ${sorted.length} ventas</b><br>Media: ${(sorted.reduce((a,b)=>a+b,0)/sorted.length).toFixed(2)} € · Mediana: ${median.toFixed(2)} € · Rango: ${sorted[0].toFixed(2)}–${sorted.at(-1).toFixed(2)} €</div>`:'';cardSales.innerHTML=summary+(list.length?list.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>{const net=Number(x.net??(Number(x.price||0)-Number(x.fees||0)-Number(x.expenses||0)-Number(x.cost||0))),roi=Number(x.cost)>0?net/Number(x.cost)*100:null;return `<div class="oddsrow"><span>${esc(x.date)} · ${esc(x.condition)}<br><small>${esc(x.source)} · ${Number(x.qty||1)} ud.${x.variantSnapshot?' · '+esc(x.variantSnapshot):''} · Coste ${Number(x.cost||0).toFixed(2)} €</small></span><b>${Number(x.price).toFixed(2)} €<br><small>Neto: ${net.toFixed(2)} €${roi===null?'':' · '+(roi>=0?'+':'')+roi.toFixed(1)+'% ROI'}</small></b><span>${x.url&&safeMarketUrl(x.url)?`<a target="_blank" rel="noopener noreferrer" href="${esc(x.url)}">Abrir</a>`:''}</span><button type="button" class="btn" data-cv-act="deleteSale" data-cv-arg="${encKey(x.id)}">×</button></div>`}).join(''):'<p class="source">Todavía no has guardado ventas para esta carta.</p>')}
function deleteSale(id){id=decodeURIComponent(String(id));const sale=(sales[currentCard]||[]).find(x=>String(x.id)===String(id));if(!sale)return;if(sale.collectionItemId){const item=collectionItems.find(x=>x.id===sale.collectionItemId);if(item){restoreInventoryLots(item,sale);if(item.saleStatus==='Vendida')item.saleStatus=sale.inventoryStatusBefore||'En colección'}}sales[currentCard]=(sales[currentCard]||[]).filter(x=>String(x.id)!==String(id));persist();renderSaleInventoryOptions();renderCardCollectionItems();renderCollection();renderCardSales();renderSalesDashboard()}
function marketUrlIsCardSpecific(url){try{const u=new URL(url);return /\/(kort|card|item|product)\//i.test(u.pathname)}catch{return false}}
function renderMarket(){
 try{window.cvReviewQueue?.render()}catch(e){console.warn(e)}
 const heading=document.getElementById('marketHeading');
 if(heading)heading.textContent='Mis registros de precios · '+(activeCollection().product_line||activeCollection().name)+' · '+(activeCollection().season||'');
 const sourceLinks=document.getElementById('stadiumOnlyMarketLinks');if(sourceLinks)sourceLinks.style.display=activeCollectionId===LEGACY_COLLECTION_ID?'block':'none';
 const all=Object.entries(marketObservationMap).flatMap(([k,rows])=>rows.map(r=>({k,...r,personal:false}))).concat(personalMarketRefs.filter(r=>r.collectionId===activeCollectionId).map(r=>({k:key(cards.find(c=>key(c)===r.cardKey)||{section:'',code:'',name:''}),...r,source_name:r.source_name||'Referencia manual',source_url:r.source_url||'',sale_date:r.sale_date,price:r.price,currency:r.currency,sample_count:r.sample_count,variant:r.variant,condition:r.condition||'Sin graduar',notes:r.notes,observation_type:r.observation_type,personal:true}))).sort((a,b)=>(b.sale_date||'').localeCompare(a.sale_date||''));
 const direct=all.filter(r=>marketUrlIsCardSpecific(r.source_url));
 const summary=all.filter(r=>!marketUrlIsCardSpecific(r.source_url));
 const status=document.getElementById('marketDataStatus');
 if(status)status.innerHTML=all.length?`<b>${all.length} observaciones registradas</b> · ${direct.length} con enlace a página específica de carta · ${summary.length} enlazan solo al catálogo general. Son referencias recopiladas, no cotizaciones en directo; comprueba el enlace y la variante antes de usarlas.`:'Aún no hay observaciones externas cargadas para esta colección. Puedes consultar ventas cerradas en los buscadores de cada carta y registrar tus propias operaciones.';
 const q=(document.getElementById('marketSearch')?.value||'').trim().toLocaleLowerCase('es');
 const evidence=document.getElementById('marketEvidence')?.value||'';
 const type=document.getElementById('marketType')?.value||'';
 const review=document.getElementById('marketReview')?.value||'';
 const filtered=all.filter(r=>{
  const [section,code,name]=r.k.split('|');
  const specific=marketUrlIsCardSpecific(r.source_url);
  return (!q||[section,code,name,r.variant,r.source_name,r.notes].join(' ').toLocaleLowerCase('es').includes(q))&&(!evidence||(evidence==='direct'?specific:!specific))&&(!type||(type==='database'?!r.personal:r.observation_type===type))&&(!review||(review==='verified'?(r.personal||r.verification_status==='reviewed'&&r.match_level==='exact'):!(r.personal||r.verification_status==='reviewed'&&r.match_level==='exact')));
 });
 const target=document.getElementById('marketHighlights');
 if(target)target.innerHTML=filtered.length?filtered.map(r=>{
  const [section,code,name]=r.k.split('|'),specific=marketUrlIsCardSpecific(r.source_url),verified=r.personal||r.verification_status==='reviewed'&&r.match_level==='exact';
  const currency=['EUR','USD','GBP','CAD','AUD'].includes(r.currency)?r.currency:'EUR';
  const date=r.sale_date?new Date(r.sale_date+'T12:00:00').toLocaleDateString('es-ES'):'Fecha no indicada';
  return `<article class="market-observation-card">
   <div class="market-observation-top"><span class="code">${esc(section)} · ${esc(code)}</span><span class="market-evidence ${specific?'direct':'summary'}">${esc(marketTypeLabel(r.observation_type))}${r.personal?' (manual)':''} · ${verified?'revisada exacta':r.verification_status==='pending_review'?'pendiente de revisión':specific?'enlace específico sin validar':'catálogo general'}</span></div>
   <b class="market-player">${esc(name)}</b><span class="market-variant">${esc(r.variant||'Variante no especificada')}</span>
   <strong class="market-observation-price">${Number(r.price).toLocaleString('es-ES',{style:'currency',currency})}</strong>
   <div class="market-observation-meta">${date} · ${r.observation_type==='sold_comp_summary'?Number(r.sample_count||1)+' venta(s) resumidas':r.observation_type==='sold_comp'?'1 venta':'no es venta cerrada'} · ${esc(r.condition||'Estado no indicado')}</div>
   <p class="source">${esc(r.source_name)} · ${esc(r.notes||'Sin notas adicionales.')}</p>
   ${safeMarketUrl(r.source_url)?`<a class="btn" target="_blank" rel="noopener noreferrer" href="${esc(r.source_url)}">${specific?'Abrir página de la carta':'Abrir catálogo de origen'}</a>`:'<small class="source">Sin enlace externo válido guardado.</small>'}
   ${verified?'':'<small class="source">Esta referencia no está validada como coincidencia exacta y queda excluida de los cálculos de mercado.</small>'}${r.personal?'<button class="btn" type="button" data-cv-act="deletePersonalMarketRef" data-cv-arg="'+encKey(r.id)+'">Eliminar referencia privada</button>':''}
  </article>`;
 }).join(''):'<p class="empty">No hay observaciones que coincidan con ese filtro.</p>';
 const count=document.getElementById('marketFilterCount');if(count)count.textContent=filtered.length+' de '+all.length+' observaciones';populateMarketManualCard();
}
function inventoryToday(){const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10)}
function inventoryHistoryChart(history,fmt){const rows=(Array.isArray(history)?history:[]).filter(h=>Number(h.value)>0).slice(-30);if(rows.length<2)return '';const vals=rows.map(h=>Number(h.value)),min=Math.min(...vals),max=Math.max(...vals),span=max-min||Math.max(max*.1,1),w=300,h=82,pad=9;const pts=vals.map((v,i)=>({x:pad+i*(w-pad*2)/Math.max(1,vals.length-1),y:h-pad-(v-min)/span*(h-pad*2)}));const line=pts.map(p=>p.x.toFixed(1)+','+p.y.toFixed(1)).join(' '),first=vals[0],last=vals[vals.length-1],change=last-first;return '<div class="cv-history-chart"><b>Evolución de la valoración manual</b><svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Gráfica de '+rows.length+' valoraciones manuales"><polyline points="'+line+'" fill="none" stroke="#69b9ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+pts.map((p,i)=>'<circle cx="'+p.x.toFixed(1)+'" cy="'+p.y.toFixed(1)+'" r="'+(i===pts.length-1?4:2.5)+'" fill="#69b9ff"/>').join('')+'</svg><small>'+esc(rows[0].date||'Inicio')+' · '+fmt(first)+' → '+esc(rows[rows.length-1].date||'Última')+' · '+fmt(last)+' · '+(change>=0?'+':'')+fmt(change)+'</small></div>'}function recordInventoryMarketValue(item,value,date){const n=Number(value)||0;if(!(n>0))return;const history=Array.isArray(item.marketHistory)?item.marketHistory:[];const last=history.length?Number(history[history.length-1].value)||0:0;if(history.length&&Math.abs(last-n)<0.000001)return;history.push({value:n,date:date||inventoryToday(),recordedAt:new Date().toISOString(),source:'manual'});item.marketHistory=history.slice(-100)}
function ensurePurchaseLots(item){
 if(!Array.isArray(item.purchaseLots)){
  const qty=Math.max(0,Number(item.qty)||0);
  item.purchaseLots=qty?[{id:'lot-est-'+item.id,qty,unitCost:Math.max(0,Number(item.unitCost)||0),date:item.date||'',source:'Lote inicial estimado',estimated:true,createdAt:item.createdAt||new Date().toISOString()}]:[];
 }
 const lots=item.purchaseLots,lotQty=lots.reduce((n,l)=>n+Math.max(0,Number(l.qty)||0),0),target=Math.max(0,Number(item.qty)||0);
 if(lotQty>target){
  let excess=lotQty-target;
  for(const lot of lots.slice().reverse()){if(excess<=0)break;const take=Math.min(excess,Math.max(0,Number(lot.qty)||0));lot.qty-=take;excess-=take}
 }else if(lotQty<target){
  lots.push({id:'lot-adjust-'+Date.now()+'-'+Math.floor(Math.random()*10000),qty:target-lotQty,unitCost:Math.max(0,Number(item.unitCost)||0),date:item.date||'',source:'Ajuste manual de existencias',adjustment:true,createdAt:new Date().toISOString()});
 }
 item.purchaseLots=lots.filter(l=>Number(l.qty)>0);
 return item.purchaseLots;
}
function inventoryLotsCost(item){const lots=ensurePurchaseLots(item);const qty=lots.reduce((n,l)=>n+Math.max(0,Number(l.qty)||0),0),total=lots.reduce((n,l)=>n+Math.max(0,Number(l.qty)||0)*Math.max(0,Number(l.unitCost)||0),0);return {qty,total,average:qty?total/qty:0}}
function refreshInventoryUnitCost(item){const c=inventoryLotsCost(item);if(c.qty>0)item.unitCost=c.average;return c}
function consumeInventoryLots(item,qty){
 const lots=ensurePurchaseLots(item),ordered=lots.slice().sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.createdAt||'').localeCompare(String(b.createdAt||''))),consumed=[];let remaining=qty,cost=0;
 for(const lot of ordered){if(remaining<=0)break;const available=Math.max(0,Number(lot.qty)||0),take=Math.min(available,remaining);if(!take)continue;const unitCost=Math.max(0,Number(lot.unitCost)||0);lot.qty=available-take;remaining-=take;cost+=take*unitCost;consumed.push({lotId:lot.id,qty:take,unitCost,date:lot.date||'',source:lot.source||'',estimated:!!lot.estimated,adjustment:!!lot.adjustment})}
 if(remaining>0)return null;
 item.purchaseLots=lots.filter(l=>Number(l.qty)>0);return {consumedLots:consumed,cost};
}
function restoreInventoryLots(item,sale){
 const lots=ensurePurchaseLots(item);
 if(Array.isArray(sale.consumedLots)&&sale.consumedLots.length){
  for(const used of sale.consumedLots){let lot=lots.find(l=>l.id===used.lotId);if(!lot){lot={id:used.lotId||'lot-restored-'+Date.now()+'-'+Math.floor(Math.random()*10000),qty:0,unitCost:Number(used.unitCost)||0,date:used.date||'',source:used.source||'Lote restaurado',estimated:!!used.estimated,adjustment:!!used.adjustment};lots.push(lot)}lot.qty=Number(lot.qty||0)+Number(used.qty||0)}
 }else{
  const qty=Math.max(1,Number(sale.qty)||1),unitCost=Math.max(0,Number(sale.costPerUnit)||0);
  lots.push({id:'lot-return-'+sale.id,qty,unitCost,date:sale.date||'',source:'Restitución de venta anterior',adjustment:true,createdAt:new Date().toISOString()});
 }
 item.purchaseLots=lots.filter(l=>Number(l.qty)>0);item.qty=Number(item.qty||0)+Math.max(1,Number(sale.qty)||1);refreshInventoryUnitCost(item);
}
function addCollectionItem(){if(!currentCard){alert('Abre primero la ficha de una carta.');return}if(!cards.some(c=>key(c)===currentCard)){alert('Esta carta no pertenece a la colección activa ('+(activeCollection()?.name||'')+'). Ábrela desde su colección para añadirla. No se ha guardado nada.');return}const el=id=>document.getElementById(id);const variant=(el('ciVariant')?.value||'Base').trim()||'Base',variantRecord=variantRecordFor(currentCard,variant);const qty=Math.max(1,parseInt(el('ciQty')?.value||'1',10)||1),costUnknown=String(el('ciUnitCost')?.value??'').trim()==='',origin=el('ciOrigin')?.value||'',unitCost=Math.max(0,Number(el('ciUnitCost')?.value)||0),marketValue=Math.max(0,Number(el('ciMarketValue')?.value)||0),condition=el('ciCondition')?.value||'Raw / sin graduar',saleStatus=el('ciSaleStatus')?.value||'En colección',date=el('ciDate')?.value||'',notes=el('ciNotes')?.value?.trim()||'',serialCheck=validateSerialNumbers(el('ciSerialNumbers')?.value||'',qty,variantRecord);if(!serialCheck.ok){alert(serialCheck.message);return}const existing=collectionItems.find(x=>x.cardKey===currentCard&&(variantRecord&&x.variantId?x.variantId===variantRecord.id:String(x.variant||'Base').trim().toLowerCase()===variant.toLowerCase())&&x.condition===condition&&x.saleStatus===saleStatus);if(existing&&!confirm('Ya tienes '+variant+' ×'+Number(existing.qty||0)+'. ¿Registrar una nueva compra de '+qty+' copia(s)? Se guardará como un lote independiente.'))return;if(existing){ensurePurchaseLots(existing);existing.variantId=variantRecord?.id||existing.variantId||null;existing.serialNumbers=[...new Set([...(Array.isArray(existing.serialNumbers)?existing.serialNumbers:[]),...serialCheck.entries])];existing.purchaseLots.push({id:'lot-'+Date.now()+'-'+Math.floor(Math.random()*10000),qty,unitCost,date,source:origin||'Compra registrada',notes,createdAt:new Date().toISOString(),...(costUnknown?{costUnknown:true}:{})});existing.qty=Number(existing.qty||0)+qty;if(costUnknown)existing.costUnknown=true;refreshInventoryUnitCost(existing);if(marketValue>0){recordInventoryMarketValue(existing,marketValue);existing.marketValue=marketValue}if(date&&!existing.date)existing.date=date;if(notes)existing.notes=[existing.notes,notes].filter(Boolean).join(' · ')}else{const item={id:'ci-'+Date.now()+'-'+Math.floor(Math.random()*10000),cardKey:currentCard,variant,variantId:variantRecord?.id||null,serialNumbers:serialCheck.entries,qty,condition,unitCost,marketValue,saleStatus,date,notes,createdAt:new Date().toISOString(),marketHistory:[],...(costUnknown?{costUnknown:true}:{}),...(origin?{origin}:{}),purchaseLots:[{id:'lot-'+Date.now()+'-'+Math.floor(Math.random()*10000),qty,unitCost,date,source:origin||'Compra registrada',notes,createdAt:new Date().toISOString(),...(costUnknown?{costUnknown:true}:{})}]};if(marketValue>0)recordInventoryMarketValue(item,marketValue);collectionItems.push(item)}persist();renderCardCollectionItems();renderCollection();renderSaleInventoryOptions();render();const info=el('cardCollectionItems');if(info)info.scrollIntoView({behavior:'smooth',block:'nearest'});for(const id of ['ciQty','ciUnitCost','ciMarketValue','ciDate','ciNotes','ciSerialNumbers']){const field=el(id);if(field)field.value=id==='ciQty'?'1':''}const statusEl=el('ciSaleStatus');if(statusEl)statusEl.value='En colección';const button=document.querySelector('#modal .modalbox button[data-cv-act="addCollectionItem"]');if(button){const previous=button.textContent;button.textContent='✓ COMPRA REGISTRADA';setTimeout(()=>{if(button.isConnected)button.textContent=previous},1800)}}function addCurrentCardToRadar(){if(!currentCard)return;const el=id=>document.getElementById(id);const max=Number(el('watchMax')?.value)||0,offer=Number(el('watchOffer')?.value)||0;watch[currentCard]={max,offer};persist();renderRadar();render();const info=el('watchInfo');if(info)info.textContent='✓ Carta añadida al radar. Puedes completar o cambiar tu precio máximo y oferta cuando quieras.';const button=document.querySelector('#modal .modalbox button[data-cv-act="addCurrentCardToRadar"]');if(button){const previous=button.textContent;button.textContent='✓ AÑADIDA AL RADAR';setTimeout(()=>{if(button.isConnected)button.textContent=previous},1800)}}function renderCardCollectionItems(){const items=collectionItems.filter(x=>x.cardKey===currentCard);cardCollectionItems.innerHTML=items.length?items.map(x=>{const qty=Math.max(0,Number(x.qty)||0),lotCost=inventoryLotsCost(x),cost=lotCost.average||Math.max(0,Number(x.unitCost)||0),market=Math.max(0,Number(x.marketValue)||0),hasCost=cost>0,hasMarket=market>0,delta=market-cost,pct=hasCost?(delta/cost)*100:null,fmt=n=>Number(n).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' €',history=Array.isArray(x.marketHistory)?x.marketHistory:[],chartHTML=inventoryHistoryChart(history,fmt),historyHTML=history.length?'<details class="cv-more" style="margin-top:7px"><summary>Historial de valoraciones · '+history.length+'</summary><div class="source" style="padding:6px 0">'+history.slice().reverse().map(h=>'<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid #2c4352"><span>'+esc(h.date||'Fecha desconocida')+'</span><b>'+fmt(h.value)+'</b></div>').join('')+'<small>Registro manual guardado desde esta versión; no recupera precios históricos anteriores.</small></div></details>':'<div class="source" style="margin-top:5px">El historial empezará a registrarse cuando guardes nuevas valoraciones.</div>',lots=ensurePurchaseLots(x),lotsHTML='<details class="cv-more" style="margin-top:7px"><summary>Historial de compras · '+lots.length+' lote(s)</summary><div class="source" style="padding:6px 0">'+lots.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).map(l=>'<div style="display:flex;justify-content:space-between;gap:8px;padding:5px 0;border-bottom:1px solid #2c4352"><span>'+esc(l.date||'Sin fecha')+' · ×'+Number(l.qty||0)+(l.estimated?' · estimado':l.adjustment?' · ajuste':'')+'</span><b>'+fmt(Number(l.unitCost||0))+'/ud</b></div>').join('')+'<small>Coste restante: '+fmt(lotCost.total)+' · Coste medio ponderado: '+fmt(lotCost.average)+'/copia. Las compras antiguas sin detalle se muestran como lote inicial estimado.</small></div></details>',performance=hasCost&&hasMarket?'<div class="source" style="margin-top:5px">Valoración manual: <b>'+fmt(market)+'/copia</b> · Diferencia estimada: <b class="'+(delta>=0?'positive':'negative')+'">'+(delta>=0?'+':'')+fmt(delta)+'/copia</b> ('+(pct>=0?'+':'')+pct.toFixed(1)+'%) · Total: <b class="'+(delta>=0?'positive':'negative')+'">'+(delta>=0?'+':'')+fmt(delta*qty)+'</b></div>':hasMarket?'<div class="source" style="margin-top:5px">Valoración manual: '+fmt(market)+'/copia · Añade el coste de compra para calcular la diferencia.</div>':'';return '<div class="box" style="margin:8px 0;padding:10px"><b>'+esc(x.variant)+'</b> · ×'+qty+'<br><small>'+esc(x.condition)+' · '+(hasCost?'Coste medio '+fmt(cost)+'/copia · Coste restante '+fmt(lotCost.total):'<b>Sin precio de compra</b> · pulsa Editar')+(x.date?' · '+esc(x.date):'')+(Array.isArray(x.serialNumbers)&&x.serialNumbers.length?' · Numeración: '+esc(x.serialNumbers.join(', ')):'')+'</small>'+performance+lotsHTML+chartHTML+historyHTML+'<div class="source" style="margin-top:6px">Para registrar otra compra de esta variante, introduce cantidad, coste y fecha arriba y guarda una nueva copia: se añadirá un lote independiente.</div><div class="row" style="margin-top:7px"><button type="button" class="btn" data-cv-act="editCollectionItem" data-cv-arg="'+encKey(x.id)+'">Editar</button><button type="button" class="btn" data-cv-act="deleteCollectionItem" data-cv-arg="'+encKey(x.id)+'">Eliminar</button></div></div>'}).join(''):'<p class="source">Aún no tienes esta carta. Elige variante y precio y pulsa «Guardar copia nueva».</p>'}let editingCollectionItemId=null;
function editCollectionItem(id){id=decodeURIComponent(String(id));const x=collectionItems.find(v=>v.id===id);if(!x)return;editingCollectionItemId=id;const set=(field,value)=>{const el=document.getElementById(field);if(el)el.value=value??''};const card=cards.find(c=>key(c)===x.cardKey);populateVariantSelect('editCiVariant',card,x.variant||'Base');const editHint=document.getElementById('editCiVariantHint');if(editHint)editHint.textContent=variantRecordFor(x.cardKey,x.variant)?.id?'Paralelo vinculado al catálogo.':'Esta variante guardada no coincide con un paralelo del catálogo actual; selecciona el paralelo correcto si puedes identificarlo.';set('editCiSerialNumbers',(x.serialNumbers||[]).join(', '));set('editCiQty',x.qty||1);set('editCiCondition',x.condition||'Raw / sin graduar');set('editCiUnitCost',x.unitCost??0);set('editCiMarketValue',Number(x.marketValue||0)>0?x.marketValue:'');set('editCiSaleStatus',x.saleStatus||'En colección');set('editCiDate',x.date||'');set('editCiNotes',x.notes||'');document.getElementById('collectionEditModal')?.classList.add('show')}
function closeCollectionEdit(){document.getElementById('collectionEditModal')?.classList.remove('show');editingCollectionItemId=null}
function saveCollectionItemEdit(){const x=collectionItems.find(v=>v.id===editingCollectionItemId);if(!x)return;const val=id=>document.getElementById(id)?.value??'';const qty=parseInt(val('editCiQty'),10),cost=Number(val('editCiUnitCost')||0),market=Number(val('editCiMarketValue')||0);const selectedVariant=val('editCiVariant').trim(),selectedRecord=variantRecordFor(x.cardKey,selectedVariant),serialCheck=validateSerialNumbers(val('editCiSerialNumbers'),qty,selectedRecord);if(!selectedVariant||!Number.isInteger(qty)||qty<1||!Number.isFinite(cost)||cost<0||!Number.isFinite(market)||market<0){alert('Revisa variante, cantidad y precios.');return}if(!serialCheck.ok){alert(serialCheck.message);return}x.variant=selectedVariant;x.variantId=selectedRecord?.id||null;x.serialNumbers=serialCheck.entries;ensurePurchaseLots(x);x.qty=qty;x.condition=val('editCiCondition')||'Raw / sin graduar';refreshInventoryUnitCost(x);if(market>0&&Math.abs((Number(x.marketValue)||0)-market)>0.000001)recordInventoryMarketValue(x,market);x.marketValue=market;x.saleStatus=val('editCiSaleStatus')||'En colección';x.date=val('editCiDate');x.notes=val('editCiNotes').trim();persist();closeCollectionEdit();renderCardCollectionItems();renderCollection();renderSaleInventoryOptions();render()}function deleteCollectionItem(id){id=decodeURIComponent(String(id));if(!confirm('¿Eliminar esta variante de tu colección?'))return;collectionItems=collectionItems.filter(x=>x.id!==id);persist();renderCardCollectionItems();renderCollection();render()}function closeCollectionGroup(){const el=document.getElementById('cvGroupSheet');if(el){el.hidden=true;el.removeAttribute('data-group');document.body.classList.remove('cv-sheet-open')}}
function openCollectionGroup(gk){let el=document.getElementById('cvGroupSheet');if(!el){el=document.createElement('div');el.id='cvGroupSheet';el.className='cv-sheet';el.hidden=true;el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-cv-close]'))closeCollectionGroup()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!el.hidden)closeCollectionGroup()});document.body.appendChild(el)}el.setAttribute('data-group',gk);if(!renderCollectionGroupSheet())return;el.hidden=false;document.body.classList.add('cv-sheet-open')}
function refreshCollectionGroupSheet(){const el=document.getElementById('cvGroupSheet');if(el&&!el.hidden&&!renderCollectionGroupSheet())closeCollectionGroup()}
function cvGroupBodyHTML(g){const info=window.cvRelocation?.infoFor(g.collectionId,key(g.card));
 if(!info)return cardSoldPhotosHTML(g.card,g.collectionId,'')+'<button type="button" class="btn cv-open-card" data-cv-card>Ver ficha de la carta</button>';
 const head='<section class="card-sold-photos cv-misplaced" role="alert"><b>Esta carta no existe en «'+esc(g.collectionName)+'».</b>';
 if(info.status==='move')return head+'<p>Su colección es <b>'+esc(info.targetName)+'</b>. Hasta recolocarla no se pueden buscar fotos ni abrir la ficha.</p><button type="button" class="btn primary" data-cv-relocate-sheet>Recolocar en su colección</button></section>';
 if(info.status==='unresolved')return head+'<p>No se ha podido saber a qué colección pertenece: '+esc(info.reason)+' Puedes eliminarla y añadirla de nuevo desde la carta correcta.</p></section>';
 return head+'<p>Buscando a qué colección pertenece…</p></section>'}
function renderCollectionGroupSheet(){const el=document.getElementById('cvGroupSheet');const gk=el?.getAttribute('data-group');const g=gk&&window.cardVaultCollectionGroups?.get(gk);if(!g)return false;const money=v=>Number(v||0).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' €';const img=cardImage(g.card);const cid=encKey(g.collectionId);
 el.innerHTML=`<div class="cv-sheet-panel"><div class="cv-sheet-head">${img?`<img src="${esc(img)}" alt="Carta ${esc(g.card.name)}">`:`<span class="cv-tile-noimg">${esc(g.card.code)}</span>`}<div><b>${esc(g.card.name)}</b><small>${esc(g.card.team||'')}${g.card.rookie?' · RC':''}</small><small>#${esc(g.card.code)} · ${esc(g.card.section)}</small><small>${esc(g.collectionName)}</small></div><button type="button" class="cv-close" data-cv-close aria-label="Cerrar">✕</button></div>
 <div class="cv-sheet-kpis"><div><small>Copias</small><b>${g.qty}</b></div><div><small>Coste</small><b>${money(g.cost)}</b></div><div><small>Valor</small><b>${g.valuedQty?money(g.value):'—'}</b></div></div>
 <div class="cv-copies">${g.items.map(x=>{const serials=Array.isArray(x.serialNumbers)?x.serialNumbers.filter(Boolean).join(', '):'';return `<div class="cv-copy"><div class="cv-copy-main"><b>${esc(x.variant||'Base')}</b><span class="cv-copy-qty">×${Number(x.qty||0)}</span></div><small>${esc(x.condition||'Raw / sin graduar')} · ${esc(x.saleStatus||'En colección')}${serials?' · Nº '+esc(serials):''}${x.date?' · '+esc(x.date):''}</small><small>Coste ${money(x.unitCost)} / u · ${Number(x.marketValue||0)>0?'valor '+money(x.marketValue)+' / u':'sin valoración'}</small>${window.cvFolders?`<label class="cv-copy-folder">Carpeta<select class="input" data-cv-folder="${encKey(x.id)}">${cvFolders.optionsFor(x.folder)}</select></label>`:''}<div class="cv-copy-actions"><button type="button" class="btn" data-cv-edit="${encKey(x.id)}">Editar</button><button type="button" class="btn cv-danger" data-cv-delete="${encKey(x.id)}">Eliminar</button></div></div>`}).join('')}</div>
 ${cvGroupBodyHTML(g)}</div>`;
 el.querySelector('[data-cv-relocate-sheet]')?.addEventListener('click',()=>{closeCollectionGroup();setActiveView('collection');window.cvRelocation?.apply()});
 el.querySelectorAll('[data-cv-edit]').forEach(b=>b.addEventListener('click',()=>{closeCollectionGroup();editGlobalCollectionItem(cid,b.getAttribute('data-cv-edit'))}));window.cvFolders?.bindSheet(el,g.collectionId);
 el.querySelectorAll('[data-cv-delete]').forEach(b=>b.addEventListener('click',()=>deleteGlobalCollectionItem(cid,b.getAttribute('data-cv-delete'))));
 el.querySelector('[data-cv-card]')?.addEventListener('click',()=>{closeCollectionGroup();openGlobalInventoryCard(cid,encKey(key(g.card)))});
 return true}
function renderCollection(){
 const records=globalInventoryRecords();
 const productFilter=document.getElementById('collectionProductFilter');
 if(productFilter){
  const current=productFilter.value;
  productFilter.innerHTML='<option value="">Todas las colecciones</option>'+collectionCatalog.map(col=>'<option value="'+esc(col.id)+'">'+esc(col.name)+' · '+esc(col.season||'')+'</option>').join('');
  if(collectionCatalog.some(col=>col.id===current))productFilter.value=current;
 }
 const resolveCard=item=>{
  let found=(allCollectionCards.find(card=>card.collectionId===item.collectionId&&key(card)===item.cardKey)||(item.collectionId===activeCollectionId?cards.find(card=>key(card)===item.cardKey):undefined));
  if(!found&&item.collectionId===activeCollectionId)found=cards.find(card=>key(card)===item.cardKey);
  if(found)return found;
  const parts=String(item.cardKey||'').split('|');
  return {section:parts[0]||'Base',code:parts[1]||'—',name:parts.slice(2).join('|')||'Carta sin identificar',team:'',rookie:false,collectionId:item.collectionId,collectionName:item.collectionName||'Colección anterior',collectionSeason:item.collectionSeason||'',variants:[],image_url:''};
 };
 const owned=records.map(x=>({...x,c:resolveCard(x)})).filter(x=>x.saleStatus!=="Vendida"&&Number(x.qty||0)>0);
 const copies=owned.reduce((n,x)=>n+Number(x.qty||0),0);
 const cost=owned.reduce((n,x)=>n+Number(x.qty||0)*Number(x.unitCost||0),0);
 const valued=owned.filter(x=>Number(x.marketValue||0)>0);
 const value=valued.reduce((n,x)=>n+Number(x.qty||0)*Number(x.marketValue||0),0);
 const valuedKnown=valued.filter(x=>!x.costUnknown);
 const valuedCost=valuedKnown.reduce((n,x)=>n+Number(x.qty||0)*Number(x.unitCost||0),0);
 const valueKnown=valuedKnown.reduce((n,x)=>n+Number(x.qty||0)*Number(x.marketValue||0),0);
 const noCostCopies=owned.filter(x=>x.costUnknown).reduce((n,x)=>n+Number(x.qty||0),0);
 const unvaluedCopies=owned.filter(x=>!(Number(x.marketValue||0)>0)).reduce((n,x)=>n+Number(x.qty||0),0);
 const distinct=new Set(owned.map(x=>x.collectionId+'|'+x.cardKey)).size;
 const ownedByCollection=new Map();
 owned.forEach(x=>{if(!ownedByCollection.has(x.collectionId))ownedByCollection.set(x.collectionId,new Set());ownedByCollection.get(x.collectionId).add(x.cardKey)});
 const totalChecklist=collectionCatalog.filter(col=>ownedByCollection.has(col.id)).reduce((n,col)=>n+Number(col.cards||allCollectionCards.filter(card=>card.collectionId===col.id).length||0),0);
 const haveChecklist=[...ownedByCollection.values()].reduce((n,set)=>n+set.size,0);
 const missingChecklist=Math.max(0,totalChecklist-haveChecklist);
 const duplicateCopies=owned.reduce((n,x)=>n+Math.max(0,Number(x.qty||0)-1),0);
 const listed=owned.filter(x=>x.saleStatus==='Disponible para vender').reduce((n,x)=>n+Number(x.qty||0),0);
 const tradeCopies=owned.filter(x=>x.saleStatus==='Disponible para intercambio').reduce((n,x)=>n+Number(x.qty||0),0);
 const roi=valuedCost>0?(valueKnown-valuedCost)/valuedCost*100:null;
 const products=new Set(owned.map(x=>x.collectionId)).size;
 const money=v=>v.toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' €';
 const pctDone=totalChecklist?Math.round(haveChecklist/totalChecklist*100):0;
 const reserved=owned.filter(x=>x.saleStatus==='Reservada').reduce((n,x)=>n+Number(x.qty||0),0);
 collectionSummary.className='cv-summary';
 const detailsOpen=sessionStorage.getItem('cv:details')==='1';
 const result=valueKnown-valuedCost;
 collectionSummary.innerHTML=`<div class="cv-strip"><div><small>Valor</small><b>${valued.length?money(value):'—'}</b></div><div><small>Invertido</small><b>${money(cost)}</b></div><div><small>Resultado</small><b class="${valuedKnown.length?(result>=0?'cv-pos':'cv-neg'):''}">${valuedKnown.length?(result>=0?'+':'')+money(result):'—'}</b></div></div>${noCostCopies?`<p class="source cv-nocost">${noCostCopies} copia${noCostCopies===1?'':'s'} sin precio de compra: no cuenta${noCostCopies===1?'':'n'} en el resultado.</p>`:''}
  <button type="button" class="cv-more-btn" aria-expanded="${detailsOpen}" data-cv-details>${detailsOpen?'Menos detalles ▴':'Más detalles ▾'+(unvaluedCopies?' · '+unvaluedCopies+' sin valorar':'')}</button>
  ${detailsOpen?`<div class="cv-kpis">${[['Cartas',distinct,products+' colección(es)'],['Copias',copies,duplicateCopies+' repetidas'],['Checklist',pctDone+'%',haveChecklist+' de '+totalChecklist+' · faltan '+missingChecklist],['Rentabilidad',roi===null?'—':(roi>=0?'+':'')+roi.toFixed(1)+'%','Solo copias valoradas'],['Sin valorar',unvaluedCopies,'copias sin precio de mercado'],['Venta / cambio',listed+' / '+tradeCopies,reserved+' reservadas']].map(([k,v,sub])=>`<div class="cv-kpi"><small>${k}</small><b>${v}</b><span>${sub}</span></div>`).join('')}</div>`:''}`;
 collectionSummary.querySelector('[data-cv-details]')?.addEventListener('click',()=>{sessionStorage.setItem('cv:details',detailsOpen?'0':'1');renderCollection()});
 const sectionFilter=document.getElementById('collectionSection');
 if(sectionFilter){
  const current=sectionFilter.value;
  const sections=[...new Set(owned.map(x=>x.c.section).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
  sectionFilter.innerHTML='<option value="">Todas las secciones</option>'+sections.map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join('');
  if(sections.includes(current))sectionFilter.value=current;
 }
 const q=(document.getElementById('collectionSearch')?.value||'').trim().toLocaleLowerCase('es');
 const cond=document.getElementById('collectionCondition')?.value||'';
 const status=document.getElementById('collectionStatus')?.value||'';
 const section=document.getElementById('collectionSection')?.value||'';
 const product=productFilter?.value||'';
 const filtered=owned.filter(x=>(!window.cvFolders||cvFolders.matches(x))&&(!product||x.collectionId===product)&&(!cond||x.condition===cond)&&(!status||x.saleStatus===status)&&(!section||x.c.section===section)&&(!q||[x.c.name,x.c.team,x.c.code,x.c.section,x.collectionName,x.collectionSeason,x.variant,x.condition,x.saleStatus,x.folder||''].join(' ').toLocaleLowerCase('es').includes(q)));
 const activeChips=[];
 if(product){const label=collectionCatalog.find(col=>col.id===product);activeChips.push(['product',label?.name||'Colección'])}
 if(cond)activeChips.push(['condition',cond]);
 if(status)activeChips.push(['status',status]);
 if(section)activeChips.push(['section',section]);
 if(q)activeChips.push(['search','Búsqueda: '+q]);
 const chipHost=document.getElementById('collectionActiveChips');
 if(chipHost)chipHost.innerHTML=activeChips.length?activeChips.map(([type,label])=>'<button type="button" class="collection-filter-chip" data-clear-collection-filter="'+type+'" aria-label="Quitar '+esc(label)+'">'+esc(label)+' <span aria-hidden="true">✕</span></button>').join('')+'<button type="button" class="collection-filter-clear" data-clear-collection-filter="all">Quitar todos</button>':'';const filterToggle=document.getElementById('cvFiltersToggle');if(filterToggle)filterToggle.textContent='Filtros ('+activeChips.filter(([type])=>type!=='search').length+')';

 const groups=new Map();
 filtered.forEach(x=>{const groupKey=x.collectionId+'::'+x.cardKey;let g=groups.get(groupKey);if(!g){g={card:x.c,collectionId:x.collectionId,collectionName:x.collectionName,items:[],qty:0,cost:0,value:0,valuedCost:0,valuedQty:0,unknownValue:0,noCost:0,change:0,changed:false};groups.set(groupKey,g)}g.items.push(x);g.qty+=Number(x.qty||0);{const h=(Array.isArray(x.marketHistory)?x.marketHistory:[]).filter(v=>Number(v.value)>0);if(h.length>=2&&Number(x.marketValue||0)>0){g.change+=Number(x.qty||0)*(Number(h[h.length-1].value)-Number(h[h.length-2].value));g.changed=true}}g.cost+=Number(x.qty||0)*Number(x.unitCost||0);if(x.costUnknown)g.noCost+=Number(x.qty||0);if(Number(x.marketValue||0)>0){g.value+=Number(x.qty||0)*Number(x.marketValue||0);if(x.costUnknown)g.unknownValue+=Number(x.qty||0)*Number(x.marketValue||0);else g.valuedCost+=Number(x.qty||0)*Number(x.unitCost||0);g.valuedQty+=Number(x.qty||0)}});
 const sortMode=document.getElementById("collectionSort")?.value||"value";
 const groupArray=[...groups.values()];
 groupArray.sort((a,b)=>sortMode==="name"?a.card.name.localeCompare(b.card.name,"es"):sortMode==="cost"?b.cost-a.cost:sortMode==="roi"?((b.valuedCost>0?(b.value-b.valuedCost)/b.valuedCost:0)-(a.valuedCost>0?(a.value-a.valuedCost)/a.valuedCost:0)):sortMode==="recent"?Math.max(...b.items.map(x=>Date.parse(x.createdAt||x.date||0)||0))-Math.max(...a.items.map(x=>Date.parse(x.createdAt||x.date||0)||0)):sortMode==="profit"?(b.value-b.valuedCost)-(a.value-a.valuedCost):sortMode==="change"?(Math.abs(b.change)-Math.abs(a.change))||(Number(b.changed)-Number(a.changed)):b.value-a.value);
 window.cardVaultCollectionGroups=new Map(groupArray.map(g=>[g.collectionId+'::'+key(g.card),g]));
 const countEl=document.getElementById('cvResultCount');if(countEl)countEl.textContent=groups.size?groups.size+(groups.size===1?' carta · ':' cartas · ')+filtered.reduce((n,x)=>n+Number(x.qty||0),0)+' copias':'';
 collectionList.innerHTML=groups.size?`<div class="cv-grid">${groupArray.map(g=>{
  const img=cardImage(g.card),profit=g.value-g.unknownValue-g.valuedCost,gk=g.collectionId+'::'+key(g.card);
  const variantLabel=g.items.length===1?(g.items[0].variant||'Base'):g.items.length+' variantes';
  const destinations=[...new Set(g.items.map(x=>x.saleStatus).filter(st=>st&&st!=='En colección'))];
  return `<button type="button" class="cv-tile" data-cv-group="${esc(gk)}">
   <span class="cv-tile-img">${img?`<img src="${esc(img)}" alt="" loading="lazy">`:`<span class="cv-tile-noimg">${esc(g.card.code)}</span>`}<span class="cv-qty">×${g.qty}</span>${destinations.length?`<span class="cv-dest">${esc(destinations[0]==='Disponible para vender'?'Venta':destinations[0]==='Disponible para intercambio'?'Cambio':destinations[0])}</span>`:''}</span>
   <span class="cv-tile-body"><b class="cv-name">${esc(g.card.name)}</b><small class="cv-meta">#${esc(g.card.code)} · ${esc(g.collectionName)}</small><small class="cv-variant">${esc(variantLabel)}</small>
   <span class="cv-price">${(()=>{const dc=window.cvPriceHistory?.dayChange?.(gk,g.value);return dc?`<small class="cv-day ${dc.diff>0?'cv-pos':'cv-neg'}" title="Cambio desde el ${dc.since}">Hoy ${dc.diff>0?'▲ +':'▼ '}${money(Math.abs(dc.diff))}</small>`:''})()}${g.changed&&Math.abs(g.change)>=0.005?`<small class="cv-change ${g.change>0?'cv-pos':'cv-neg'}" title="Cambio desde tu valoración anterior">${g.change>0?'▲ +':'▼ '}${money(g.change)}</small>`:''}${g.valuedQty?`<b>${money(g.value)}</b>${g.value-g.unknownValue>0?`<small class="${profit>=0?'cv-pos':'cv-neg'}">${profit>=0?'+':''}${money(profit)}</small>`:'<small>Sin precio de compra</small>'}`:`<small>Sin valorar · ${g.noCost>=g.qty?'sin precio de compra':'coste '+money(g.cost)}</small>`}</span></span>
  </button>`
 }).join('')}</div>`:(owned.length?'<p class="empty">No hay resultados con esos filtros.</p>':'<div class="collection-empty"><div class="collection-empty-icon">▤</div><b>Tu colección empieza aquí</b><p>Añade cartas desde el checklist. Después podrás controlar variantes, copias, coste y evolución de valor.</p></div>');
 collectionList.querySelectorAll('[data-cv-group]').forEach(el=>el.addEventListener('click',()=>openCollectionGroup(el.getAttribute('data-cv-group'))));
 refreshCollectionGroupSheet();window.renderCardVaultBackupNag?.();window.cvRelocation?.render();window.cvRelocation?.check();window.cvFolders?.render();
 const ranking=[...groups.values()].filter(g=>g.valuedQty>0).map(g=>({...g,profit:g.value-g.valuedCost,roi:g.valuedCost>0?(g.value-g.valuedCost)/g.valuedCost*100:null})).sort((a,b)=>b.profit-a.profit);
 const pp=document.getElementById('playerProfit');
 const sectionStats=[...new Set(owned.map(x=>x.c.section))].map(sec=>{const rows=owned.filter(x=>x.c.section===sec),q=rows.reduce((n,x)=>n+Number(x.qty||0),0),v=rows.filter(x=>Number(x.marketValue||0)>0).reduce((n,x)=>n+Number(x.qty||0)*Number(x.marketValue||0),0),costVal=rows.filter(x=>Number(x.marketValue||0)>0).reduce((n,x)=>n+Number(x.qty||0)*Number(x.unitCost||0),0);return {sec,q,v,profit:v-costVal}}).filter(x=>x.v>0).sort((a,b)=>b.v-a.v);
 const maxSection=sectionStats[0]?.v||1;
 const sectionHTML=sectionStats.length?'<h4>Valor por categoría</h4>'+sectionStats.map(x=>'<div class="portfolio-bar-row"><div><b>'+esc(x.sec)+'</b><small>'+x.q+' copias · resultado '+x.profit.toFixed(2)+' €</small></div><strong>'+x.v.toFixed(2)+' €</strong><div class="portfolio-bar"><span style="width:'+Math.max(3,x.v/maxSection*100)+'%"></span></div></div>').join(''):'';
 if(pp)pp.innerHTML=sectionHTML+(ranking.length?'<h4>Ranking por beneficio potencial</h4>'+ranking.map(g=>'<div class="oddsrow" style="grid-template-columns:1.5fr repeat(3,1fr)"><span><b>'+esc(g.card.name)+'</b><br><small>'+esc(g.collectionName)+' · '+g.items.length+' variante(s) · '+g.qty+' copia(s)</small></span><span><small>Coste valorado</small><br>'+g.valuedCost.toFixed(2)+' €</span><span><small>Valor</small><br>'+g.value.toFixed(2)+' €</span><span style="color:'+(g.profit>=0?'var(--green)':'#ff9b9b')+'"><b>'+g.profit.toFixed(2)+' €</b><br><small>'+(g.roi===null?'ROI n/d':g.roi.toFixed(1)+'% ROI')+'</small></span></div>').join(''):'<p class="source">Añade coste y valor estimado para ver el ranking.</p>');
}
function renderSalesDashboard(){let all=Object.entries(sales).flatMap(([k,arr])=>arr.map(x=>({k,...x})));let vals=all.map(x=>Number(x.price)).filter(x=>x>0).sort((a,b)=>a-b);let med=vals.length?(vals.length%2?vals[(vals.length-1)/2]:(vals[vals.length/2-1]+vals[vals.length/2])/2):0;let mean=vals.length?(vals.reduce((a,b)=>a+b,0)/vals.length).toFixed(2):'—',gross=all.reduce((n,x)=>n+Number(x.price||0),0),fees=all.reduce((n,x)=>n+Number(x.fees||0),0),expenses=all.reduce((n,x)=>n+Number(x.expenses||0),0),cost=all.reduce((n,x)=>n+Number(x.cost||0),0),net=all.reduce((n,x)=>n+Number(x.net??(Number(x.price||0)-Number(x.fees||0)-Number(x.expenses||0)-Number(x.cost||0))),0),roi=cost>0?net/cost*100:null,linked=all.filter(x=>x.collectionItemId).length,unlinked=all.length-linked;salesDashboard.innerHTML=`<div class="stats"><div class="stat"><small>Ventas registradas</small><strong>${all.length}</strong></div><div class="stat"><small>Bruto ventas</small><strong>${gross.toFixed(2)} €</strong></div><div class="stat"><small>Fees</small><strong>${fees.toFixed(2)} €</strong></div><div class="stat"><small>Gastos envío</small><strong>${expenses.toFixed(2)} €</strong></div><div class="stat"><small>Coste declarado</small><strong>${cost.toFixed(2)} €</strong></div><div class="stat"><small>Beneficio neto</small><strong style="color:${net>=0?'var(--green)':'#ff9b9b'}">${net.toFixed(2)} €</strong></div><div class="stat"><small>Rentabilidad realizada</small><strong>${roi===null?'—':(roi>=0?'+':'')+roi.toFixed(1)+'%'}</strong><small>Sobre coste declarado</small></div><div class="stat"><small>Ventas vinculadas</small><strong>${linked}</strong><small>${unlinked} sin descontar inventario</small></div><div class="stat"><small>Precio medio</small><strong>${mean} €</strong></div><div class="stat"><small>Mediana</small><strong>${vals.length?med.toFixed(2):'—'} €</strong></div></div>`+(all.length?all.sort((a,b)=>b.date.localeCompare(a.date)).map(x=>{const n=Number(x.price||0)-Number(x.fees||0)-Number(x.expenses||0)-Number(x.cost||0);return `<div class="oddsrow"><span>${esc(x.k.replaceAll('|',' · '))}<br><small>${esc(x.date)} · ${esc(x.source)} · ${Number(x.qty||1)} ud.</small></span><b>${Number(x.price).toFixed(2)} €<br><small>Neto ${n.toFixed(2)} €</small></b><span>${esc(x.condition)}</span><span>${x.url&&safeMarketUrl(x.url)?`<a target="_blank" rel="noopener noreferrer" href="${esc(x.url)}">Ver</a>`:''}</span></div>`}).join(''):'<p class="source">Aún no hay ventas guardadas. Abre una carta y registra ventas comprobadas para construir tu histórico.')}function cardPurchaseCost(k){const it=collectionItems.filter(x=>x.cardKey===k&&Number(x.unitCost||0)>0&&x.saleStatus!=='Vendida');if(it.length){const q=it.reduce((n,x)=>n+Number(x.qty||0),0);return q?it.reduce((n,x)=>n+Number(x.qty||0)*Number(x.unitCost||0),0)/q:0}return Number(prices[k]?.buy||0)}function updateMargin(){let buy=cardPurchaseCost(currentCard),target=Number(pTarget.value),fee=Number(feePct.value||0)/100,shipOutVal=Number(shipOut.value||0),shipInVal=Number(shipIn.value||0),minProfitVal=Number(minProfit.value||0);if(target>0){let net=target*(1-fee)-shipOutVal-(buy||0)-shipInVal;let maxBuy=target*(1-fee)-shipOutVal-shipInVal-minProfitVal;marginInfo.innerHTML=`<b>Simulación de venta</b><br>Beneficio neto estimado: <b>${net.toFixed(2)} €</b> ${buy>0?`(${(net/buy*100).toFixed(1)}% sobre coste)`:''}<br>Precio máximo de compra para ganar ${minProfitVal.toFixed(2)} €: <b>${Math.max(0,maxBuy).toFixed(2)} €</b><br><small>Supone comisión ${ (fee*100).toFixed(1)}% y envío salida ${shipOutVal.toFixed(2)} €. Estimación, ajusta las comisiones reales de la plataforma.</small>`}else marginInfo.textContent='Introduce un precio objetivo para calcular beneficio neto y precio máximo de compra.'} [pTarget,feePct,shipOut,shipIn,minProfit].forEach(el=>el.oninput=updateMargin);
function ebayQuick(enc){let q=decodeURIComponent(enc);window.open('https://www.ebay.es/sch/i.html?_nkw='+encodeURIComponent(q)+'&LH_Sold=1&LH_Complete=1','_blank')};function searchSold(){let c=cards.find(c=>key(c)===currentCard);ebayQuick(encodeURIComponent(queryCard(c)))}function searchImages(){let c=cards.find(c=>key(c)===currentCard);window.open('https://www.google.com/search?tbm=isch&q='+encodeURIComponent(queryCard(c)),'_blank')}
function search130(){let c=cards.find(c=>key(c)===currentCard);window.open('https://130point.com/sales/?search='+encodeURIComponent(queryCard(c)),'_blank')}function searchSCP(){let c=cards.find(c=>key(c)===currentCard);window.open('https://www.google.com/search?q='+encodeURIComponent('site:sportscardspro.com/game/soccer-cards-2025-topps-stadium-club-chrome-uefa '+queryCard(c)),'_blank')}function searchCardZone(){let c=cards.find(c=>key(c)===currentCard);window.open('https://www.google.com/search?q='+encodeURIComponent('site:cardzone.cl/deportes/card '+queryCard(c)),'_blank')}
function searchCM(){let c=cards.find(c=>key(c)===currentCard);window.open('https://www.cardmarket.com/en/Search?searchString='+encodeURIComponent(queryCard(c)),'_blank')}

let priceFinderCard=null;
function priceFinderVariantLabel(record,name){
 if(!record)return String(name||'Base')+' · sin verificar';
 const label=variantDisplayName(record);
 if(Number(record.print_run)>0)return label;
 if(record.is_numbered===false&&String(name||'Base').toLowerCase()!=='base')return label+' · sin numerar';
 if(record.is_numbered===true)return label+' · tirada por confirmar';
 return label;
}
function renderPriceFinderSelection(){
 const note=document.getElementById('priceFinderSelected'),select=document.getElementById('priceFinderVariant');
 if(!note||!select)return;
 const label=select.closest('label');
 if(priceFinderCard){
  const records=Array.isArray(priceFinderCard.variants)?priceFinderCard.variants:[];
  const options=cardVariantOptions(priceFinderCard);
  const groups=new Map();
  options.forEach(name=>{
   const raw=records.find(v=>String(v.variant_name||'').trim().toLowerCase()===name.toLowerCase())||null;
   const record=variantMetadataOverride(priceFinderCard,raw);
   const group=record?variantFamilyLabel(record,record.display_name||name,priceFinderCard):'Sin verificar · registro anterior';
   if(!groups.has(group))groups.set(group,[]);
   groups.get(group).push({name,record});
  });
  const cardIdentity=[priceFinderCard.collectionId,priceFinderCard.section,priceFinderCard.code,priceFinderCard.name].join('|');
  const previous=select.dataset.cardIdentity===cardIdentity?select.value:'';
  select.innerHTML=[...groups.entries()].map(([group,items])=>'<optgroup label="'+esc(group)+'">'+items.map(({name,record})=>'<option value="'+esc(name)+'">'+esc(record?variantDisplayName(record):name)+'</option>').join('')+'</optgroup>').join('');
  const chosen=options.includes(previous)?previous:(options.includes('Base')?'Base':(options[0]||'Base'));
  select.value=chosen;
  select.dataset.cardIdentity=cardIdentity;
  const chosenRecord=variantMetadataOverride(priceFinderCard,records.find(v=>String(v.variant_name||'').trim().toLowerCase()===chosen.toLowerCase())||null);
  const run=Number(chosenRecord?.print_run)||0;
  const hint=document.getElementById('priceFinderVariantHint');
  if(hint)hint.textContent=run>0?'Paralelo numerado: exige ventas con /'+run+' (ej. 12/'+run+').':chosenRecord?.is_numbered===false?'Este paralelo figura como no numerado en el checklist; no se le añadirá un /50 ficticio.':'La tirada no está confirmada en el catálogo; no se inventará un denominador.';
  select.disabled=options.length<=1;
  if(label)label.hidden=options.length<=1;
  note.textContent='Carta del catálogo: '+priceFinderCard.name+' · '+priceFinderCard.section+' · '+priceFinderCard.code+' · '+(priceFinderCard.team||'')+(options.length<=1?' · Variante: '+chosen:'');
 }else{
  note.textContent='Búsqueda libre: los resultados se mostrarán como pistas, sin calcular una tasación automática. Para valorar con filtros exactos, selecciona una carta del catálogo.';
  select.disabled=true;
  delete select.dataset.cardIdentity;
  select.innerHTML='<option value="Base">Base</option>';
  if(label)label.hidden=true;
  const hint=document.getElementById('priceFinderVariantHint');if(hint)hint.textContent='Selecciona una carta del catálogo para identificar con precisión su paralelo y numeración.';
 }
}
let priceFinderSuggestSeq=0;
function priceFinderScopeFill(){
 const el=document.getElementById('priceFinderScope');if(!el||el.dataset.filled||!collectionCatalog.length)return;el.dataset.filled='1';
 el.insertAdjacentHTML('beforeend',collectionCatalog.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join(''));
}
// Media de ventas cerradas revisadas de una carta (cada registro pondera por su número de ventas).
function priceFinderMean(rows){let n=0,t=0;rows.forEach(r=>{const p=Number(r.price),w=Math.max(1,Number(r.sample_count)||1);if(Number.isFinite(p)&&p>0){n+=w;t+=p*w}});return n?t/n:null}
function priceFinderAvgBadge(obs){
 const sold=(obs||[]).filter(r=>['sold_comp','sold_comp_summary'].includes(r.observation_type)&&r.verification_status==='reviewed'&&r.match_level==='exact'&&Number(r.price)>0&&String(r.variant||'Base').trim().toLowerCase()==='base'&&!r.grader);
 if(!sold.length)return '';
 const counts={};sold.forEach(r=>{const c=String(r.currency||'EUR').toUpperCase();counts[c]=(counts[c]||0)+1});
 const cur=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0][0],rows=sold.filter(r=>String(r.currency||'EUR').toUpperCase()===cur);
 const n=rows.reduce((a,r)=>a+Math.max(1,Number(r.sample_count)||1),0),m=priceFinderMean(rows);
 return '<span class="price-finder-avg">Media '+m.toLocaleString('es-ES',{style:'currency',currency:cur})+' · '+n+(n===1?' venta':' ventas')+'</span>';
}
function priceFinderSuggestHTML(list){
 let last=null;
 return list.map((c,i)=>{const head=c.collectionName!==last?'<div class="price-finder-colhead">'+esc(c.collectionName||'')+'</div>':'';last=c.collectionName;
  return head+'<button type="button" class="price-finder-suggestion" data-finder-index="'+i+'"><b>'+esc(c.name)+'</b><small>'+esc(c.section)+' · '+esc(c.code)+(c.team?' · '+esc(c.team):'')+'</small>'+(c._qty?'<span class="price-finder-qty">Tienes ×'+c._qty+'</span>':'')+(c._avg||'')+'</button>'}).join('');
}
// Precios de mi colección: todas las cartas que tienes (cualquier colección), con su media de ventas y un valor estimado.
async function priceFinderMine(q,seq,box){
 box.hidden=false;
 const recs=globalInventoryRecords().filter(x=>x.saleStatus!=='Vendida'&&Number(x.qty||0)>0);
 if(!recs.length){box._matches=[];box.innerHTML='<p class="source">Aún no tienes cartas en tu colección.</p>';return}
 const groups=new Map();
 recs.forEach(x=>{const g=groups.get(x.collectionId+'|'+x.cardKey)||{collectionId:x.collectionId,cardKey:x.cardKey,qty:0,rawBase:0};g.qty+=Number(x.qty||0);if(String(x.variant||'Base').trim().toLowerCase()==='base'&&!priceFinderIsGraded(x.condition))g.rawBase+=Number(x.qty||0);groups.set(x.collectionId+'|'+x.cardKey,g)});
 let list=[...groups.values()].map(g=>{
  const col=collectionCatalog.find(c=>c.id===g.collectionId)||{};
  const remote=allCollectionCards.find(c=>c.collectionId===g.collectionId&&key(c)===g.cardKey);
  const local=g.collectionId===activeCollectionId?cards.find(c=>key(c)===g.cardKey):null;
  const parts=String(g.cardKey).split('|');
  const base=local||(remote?Object.assign({},remote,{remote:true}):{section:parts[0]||'Base',code:parts[1]||'—',name:parts.slice(2).join('|')||'Carta',team:'',collectionId:g.collectionId,variants:[],image_url:'',remote:true});
  return Object.assign(base,{collectionName:col.name||base.collectionName||'Otra colección',collectionSeason:col.season||'',_qty:g.qty,_rawBase:g.rawBase,_dbId:remote?remote.dbId:null});
 });
 if(q)list=list.filter(c=>[c.name,c.code,c.section,c.team,c.collectionName].join(' ').toLocaleLowerCase('es').includes(q));
 list.sort((a,b)=>String(b.collectionSeason).localeCompare(String(a.collectionSeason))||String(a.collectionName).localeCompare(String(b.collectionName))||String(a.section).localeCompare(String(b.section),'es',{numeric:true})||String(a.code).localeCompare(String(b.code),'es',{numeric:true}));
 if(!list.length){box._matches=[];box.innerHTML='<p class="source">Ninguna carta de tu colección coincide con «'+esc(q)+'».</p>';return}
 box._matches=list;box.innerHTML='<p class="source">'+list.length+' carta(s) de tu colección · buscando precios…</p>'+priceFinderSuggestHTML(list);
 const headers={apikey:SUPABASE_PUBLISHABLE_KEY,'Accept-Profile':'stadium_market'},ids=[...new Set(list.map(c=>c._dbId).filter(Boolean))],obs=new Map();
 try{
  for(let i=0;i<ids.length;i+=80){
   const part=await fetch(SUPABASE_URL+'/rest/v1/market_observations?card_id=in.('+ids.slice(i,i+80).join(',')+')&select=card_id,variant,price,currency,sample_count,observation_type,verification_status,match_level,grader',{headers}).then(x=>x.ok?x.json():[]);
   part.forEach(r=>{const a=obs.get(r.card_id)||[];a.push(r);obs.set(r.card_id,a)});
  }
 }catch(e){}
 if(seq!==priceFinderSuggestSeq)return;
 let priced=0,total=0,mixed=false;
 list.forEach(c=>{
  const rows=c._dbId?obs.get(c._dbId):(c.collectionId===activeCollectionId?marketObservationMap[key(c)]:null);
  if(c.remote&&rows)c._obs=rows;
  c._avg=priceFinderAvgBadge(rows);
  const sold=(rows||[]).filter(r=>['sold_comp','sold_comp_summary'].includes(r.observation_type)&&r.verification_status==='reviewed'&&r.match_level==='exact'&&Number(r.price)>0&&String(r.variant||'Base').trim().toLowerCase()==='base'&&!r.grader);
  c._meanEUR=null;if(sold.length){priced++;const eur=sold.filter(r=>String(r.currency||'EUR').toUpperCase()==='EUR');if(eur.length){c._meanEUR=Math.round(priceFinderMean(eur)*100)/100;total+=c._meanEUR*c._rawBase}else mixed=true}
 });
 const fillable=priceFinderFillable(list),fillN=fillable.reduce((n,f)=>n+f.items.length,0);
 const fmt=n=>n.toLocaleString('es-ES',{style:'currency',currency:'EUR'});
 box._matches=list;
 box.innerHTML='<p class="source">'+list.length+' carta(s) de tu colección · '+priced+' con precio'+(priced?' · valor estimado de tus copias Base sin graduar <b>'+fmt(total)+'</b>'+(mixed?' + ventas en otras monedas':''):'')+'</p>'+(fillN?'<p class="source"><button type="button" class="btn price-finder-fill">Poner la media como valor en '+fillN+(fillN===1?' copia sin valorar':' copias sin valorar')+'</button></p>':'')+priceFinderSuggestHTML(list);
 box.querySelector('.price-finder-fill')?.addEventListener('click',()=>priceFinderFillValues(fillable));
}
// Copias que pueden recibir la media: Base, sin graduar, no vendidas y SIN valor de mercado (nunca se pisa un valor puesto por ti).
function priceFinderIsGraded(cond){return /\b(psa|bgs|sgc|cgc|beckett)\b/i.test(String(cond||''))||/^gradu/i.test(String(cond||'').trim())}
function priceFinderFillable(list){
 saveCollectionState();
 return list.filter(c=>c._meanEUR>0).map(c=>{
  const st=collectionStateStore[c.collectionId],items=(Array.isArray(st?.collectionItems)?st.collectionItems:[]).filter(x=>x.cardKey===key(c)&&String(x.variant||'Base').trim().toLowerCase()==='base'&&!priceFinderIsGraded(x.condition)&&x.saleStatus!=='Vendida'&&Number(x.qty||0)>0&&!(Number(x.marketValue||0)>0));
  return {c,items,value:c._meanEUR};
 }).filter(f=>f.items.length);
}
async function priceFinderFillValues(fillable){
 const n=fillable.reduce((m,f)=>m+f.items.length,0);if(!n)return;
 if(!confirm('Se pondrá la media de ventas como valor de mercado en '+n+(n===1?' copia que no tenía valor':' copias que no tenían valor')+'. Las copias que ya tienen valor no se tocan. ¿Continuar?'))return;
 await window.CardVaultSafety?.snapshot('antes de valorar copias con la media de ventas');
 const today=new Date().toISOString().slice(0,10);
 fillable.forEach(f=>f.items.forEach(item=>{if(Number(item.marketValue||0)>0)return;item.marketValue=f.value;recordInventoryMarketValue(item,f.value,today);const h=item.marketHistory;if(h&&h.length)h[h.length-1].source='media de ventas'}));
 if(collectionStateStore[activeCollectionId])collectionItems=collectionStateStore[activeCollectionId].collectionItems||collectionItems;
 persist();
 try{renderCollection()}catch(e){}
 priceFinderSuggest();
}

function priceFinderSuggest(){
 priceFinderScopeFill();
 const input=document.getElementById('priceFinderSearch'),box=document.getElementById('priceFinderSuggestions'),q=String(input?.value||'').trim().toLocaleLowerCase('es');
 if(!box)return;
 const seq=++priceFinderSuggestSeq,scope=document.getElementById('priceFinderScope')?.value||'';
 if(scope==='__mine__'){priceFinderMine(q,seq,box);return}
 if(q.length<2){box.hidden=true;box.innerHTML='';box._matches=[];return}
 // Colección activa: se busca en local, sin límite práctico.
 if(scope&&scope===activeCollectionId){
  const name=activeCollection().name||'';
  const found=cards.filter(c=>[c.name,c.code,c.section,c.team,c.cardType].join(' ').toLocaleLowerCase('es').includes(q)).slice(0,300).map(c=>Object.assign(c,{collectionName:name,_avg:priceFinderAvgBadge(marketObservationMap[key(c)])}));
  box._matches=found;box.hidden=false;box.innerHTML=found.length?'<p class="source">'+found.length+(found.length===1?' carta en ':' cartas en ')+esc(name)+'</p>'+priceFinderSuggestHTML(found):'<p class="source">No aparece en esta colección. Puedes continuar con la búsqueda libre.</p>';
  return;
 }
 const clean=q.replace(/[*,()"\\%.:]/g,' ').replace(/\s+/g,' ').trim();
 box.hidden=false;
 if(clean.length<3){box._matches=[];box.innerHTML='<p class="source">Escribe al menos 3 letras.</p>';return}
 box.innerHTML='<p class="source">Buscando en '+(scope?'la colección elegida':'todas las colecciones')+'…</p>';
 clearTimeout(priceFinderSuggest._t);
 priceFinderSuggest._t=setTimeout(async()=>{
  try{
   const headers={apikey:SUPABASE_PUBLISHABLE_KEY,'Accept-Profile':'stadium_market'};
   const pat=encodeURIComponent('*'+clean.split(' ').join('*')+'*'),LIM=300;
   const r=await fetch(SUPABASE_URL+'/rest/v1/cards?or=(player_name.ilike.'+pat+',card_number.ilike.'+pat+')'+(scope?'&collection_id=eq.'+encodeURIComponent(scope):'')+'&select=id,collection_id,card_number,player_name,team_name,subset,is_rookie,is_autograph,card_type&order=player_name.asc&limit='+LIM,{headers});
   if(!r.ok)throw new Error('HTTP '+r.status);
   const rows=await r.json();
   if(seq!==priceFinderSuggestSeq)return;
   const list=rows.map(x=>{const col=collectionCatalog.find(c=>c.id===x.collection_id)||{};return {code:String(x.card_number),name:x.player_name,team:x.team_name||'',rookie:!!x.is_rookie,autograph:!!x.is_autograph,cardType:x.card_type||'',section:x.subset||'Base',collectionId:x.collection_id,collectionName:col.name||'Otra colección',collectionSeason:col.season||'',dbId:x.id,image_url:'',variants:[],remote:true}})
    .sort((a,b)=>String(b.collectionSeason).localeCompare(String(a.collectionSeason))||String(a.collectionName).localeCompare(String(b.collectionName))||String(a.section).localeCompare(String(b.section),'es',{numeric:true})||String(a.code).localeCompare(String(b.code),'es',{numeric:true}));
   // Media de ventas registradas para cada carta de la lista.
   const ids=list.map(c=>c.dbId),obs=new Map();
   for(let i=0;i<ids.length;i+=80){
    const part=await fetch(SUPABASE_URL+'/rest/v1/market_observations?card_id=in.('+ids.slice(i,i+80).join(',')+')&select=card_id,variant,price,currency,sample_count,observation_type,verification_status,match_level,grader',{headers}).then(x=>x.ok?x.json():[]).catch(()=>[]);
    part.forEach(o=>{(obs.get(o.card_id)||obs.set(o.card_id,[]).get(o.card_id)).push(o)});
   }
   if(seq!==priceFinderSuggestSeq)return;
   list.forEach(c=>c._avg=priceFinderAvgBadge(obs.get(c.dbId)));
   const cols=new Set(list.map(c=>c.collectionId)).size;
   box._matches=list;
   box.innerHTML=list.length?'<p class="source">'+list.length+(list.length>=LIM?'+':'')+(list.length===1?' carta en ':' cartas en ')+cols+(cols===1?' colección':' colecciones')+(list.length>=LIM?' · hay más: afina la búsqueda o elige una colección':'')+'</p>'+priceFinderSuggestHTML(list):'<p class="source">No aparece en '+(scope?'esta colección':'ninguna colección')+'. Puedes continuar con la búsqueda libre.</p>';
  }catch(e){if(seq===priceFinderSuggestSeq){box._matches=[];box.innerHTML='<p class="source">No se pudo consultar el catálogo ('+esc(e.message)+').</p>'}}
 },300);
}
// Carta leída del catálogo en la nube: se cargan sus variantes, su foto y sus ventas registradas.
async function priceFinderHydrate(c){
 if(!c||!c.remote||c._loaded)return c;
 const headers={apikey:SUPABASE_PUBLISHABLE_KEY,'Accept-Profile':'stadium_market'},id=encodeURIComponent(c.dbId);
 const get=u=>fetch(SUPABASE_URL+'/rest/v1/'+u,{headers}).then(r=>r.ok?r.json():[]).catch(()=>[]);
 const [v,o,i]=await Promise.all([get('card_variants?card_id=eq.'+id+'&select=id,card_id,variant_name,parallel_group,serial_number,print_run,is_numbered,is_auto,is_relic,source,source_odds_name&order=variant_name.asc,id.asc&limit=1000'),get('market_observations?card_id=eq.'+id+'&select=card_id,card_variant_id,variant,price,currency,sale_date,sample_count,condition,source_name,source_url,notes,observation_type,verification_status,match_level,grader,grade&order=sale_date.desc&limit=500'),get('card_images?card_id=eq.'+id+'&select=image_url,notes&verification_status=in.(official_preview,verified)')]);
 c.variants=Array.isArray(v)?v:[];c._obs=Array.isArray(o)?o:[];
 const img=(i||[]).find(x=>!/Paralelo:/.test(x.notes||''))||(i||[])[0];if(img)c.image_url=img.image_url;
 c._loaded=true;return c;
}
async function priceFinderPick(match){
 priceFinderCard=match||null;if(!priceFinderCard)return;
 const box=document.getElementById('priceFinderSuggestions');document.getElementById('priceFinderSearch').value=priceFinderCard.name+' · '+priceFinderCard.code;box.hidden=true;box.innerHTML='';const custom=document.getElementById('priceFinderCustomVariant');if(custom)custom.value='';
 if(match.remote&&!match._loaded){const note=document.getElementById('priceFinderSelected');if(note)note.textContent='Cargando variantes y ventas de '+match.name+'…';await priceFinderHydrate(match);if(priceFinderCard!==match)return}
 renderPriceFinderSelection();
}
function priceFinderLinks(query){
 const e=encodeURIComponent(query);
 const links=[
 ['eBay · ventas cerradas','https://www.ebay.es/sch/i.html?_nkw='+e+'&LH_Sold=1&LH_Complete=1'],
 ['eBay · anuncios activos','https://www.ebay.es/sch/i.html?_nkw='+e],
 ['Cardmarket','https://www.cardmarket.com/en/Search?searchString='+e],
 ['130point · ventas','https://130point.com/sales/?search='+e],
 ['SportsCardsPro','https://www.google.com/search?q='+encodeURIComponent('site:sportscardspro.com '+query)],
 ['FootCards','https://www.google.com/search?q='+encodeURIComponent('site:footcards.eu '+query)],
 ['Google · búsqueda amplia','https://www.google.com/search?q='+e]
 ];
 return '<div class="price-finder-links">'+links.map(([label,url])=>'<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+label+' ↗</a>').join('')+'</div>';
}
function priceFinderComparableRows(card,variant,condition,currency='auto'){
 if(!card)return [];
 const rows=(Array.isArray(card._obs)?card._obs:(marketObservationMap[key(card)]||[])).filter(r=>{
  const sameVariant=String(r.variant||'Base').trim().toLocaleLowerCase('es')===String(variant||'Base').trim().toLocaleLowerCase('es');
  const sold=['sold_comp','sold_comp_summary'].includes(r.observation_type);
  const exact=r.verification_status==='reviewed'&&r.match_level==='exact';
  const rowCurrency=String(r.currency||'EUR').toUpperCase(),currencyOk=currency==='auto'||rowCurrency===currency;
  const price=Number(r.price)>0;
  let sameCondition=false;
  if(condition==='Raw / sin graduar')sameCondition=!r.grader&&!r.grade&&(!r.condition||/raw|sin graduar|nm|near mint/i.test(String(r.condition)));
  else if(condition==='PSA 10')sameCondition=String(r.grader||'').toUpperCase()==='PSA'&&String(r.grade||'')==='10';
  else if(condition==='PSA 9')sameCondition=String(r.grader||'').toUpperCase()==='PSA'&&String(r.grade||'')==='9';
  else sameCondition=!!r.grader;
  const recent=!r.sale_date||((Date.now()-new Date(r.sale_date+'T23:59:59').getTime())<=365*86400000);
  return sameVariant&&sold&&exact&&currencyOk&&price&&sameCondition&&recent;
 }).sort((a,b)=>Number(a.price)-Number(b.price));
 return rows;
}
function priceFinderMedian(values){const a=values.map(Number).filter(x=>Number.isFinite(x)&&x>0).sort((x,y)=>x-y);if(!a.length)return null;return a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2}
function runPriceFinder(){
 const input=document.getElementById('priceFinderSearch'),variantEl=document.getElementById('priceFinderVariant'),customEl=document.getElementById('priceFinderCustomVariant'),conditionEl=document.getElementById('priceFinderCondition'),marginEl=document.getElementById('priceFinderMargin'),target=document.getElementById('priceFinderResult');
 const typed=String(input?.value||'').trim();if(!typed){target.innerHTML='<p class="empty">Escribe el nombre o número de la carta que quieres valorar.</p>';return}
 const variant=(String(customEl?.value||'').trim()||(priceFinderCard?variantEl.value:'Base'));
 const condition=conditionEl?.value||'Raw / sin graduar',margin=Math.min(50,Math.max(0,Number(marginEl?.value)||0));
 const setHint=String(document.getElementById('priceFinderSet')?.value||'').trim(),query=priceFinderCard?queryCard(priceFinderCard)+' '+variant:([setHint,typed,variant].filter(Boolean).join(' '));
 const links=priceFinderLinks(query);
 let currency=document.getElementById('priceFinderCurrency')?.value||'auto';let rows=priceFinderComparableRows(priceFinderCard,variant,condition,currency);if(currency==='auto'&&rows.length){const counts={};rows.forEach(r=>{const code=String(r.currency||'EUR').toUpperCase();counts[code]=(counts[code]||0)+1});currency=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0][0];rows=rows.filter(r=>String(r.currency||'EUR').toUpperCase()===currency)}const median=priceFinderMean(rows);
 const money=n=>Number(n).toLocaleString('es-ES',{style:'currency',currency:currency==='auto'?'EUR':currency});
 const count=rows.reduce((n,r)=>n+Math.max(1,Number(r.sample_count)||1),0);
 const newest=rows.map(r=>r.sale_date).filter(Boolean).sort().at(-1)||'';
 const comparableHtml=rows.length?'<div class="price-finder-comparables"><b>Ventas cerradas comparables</b><div class="price-finder-price-grid"><span><small>Mínimo</small><strong>'+money(Number(rows[0].price))+'</strong></span><span><small>Media</small><strong>'+money(median)+'</strong></span><span><small>Máximo</small><strong>'+money(Number(rows[rows.length-1].price))+'</strong></span></div><p class="source">'+rows.length+' registros exactos · '+count+' ventas/muestras declaradas · '+(newest?'última fecha: '+esc(newest):'fecha no disponible')+' · moneda original '+esc(currency)+' · mismo paralelo y estado compatible.'+(rows.length<3?' Muestra limitada: toma el máximo como orientación, no como tasación firme.':'')+'</p><div class="price-finder-sales-list">'+rows.map(r=>'<div><span>'+esc(r.source_name||'Fuente')+' · '+esc(r.sale_date||'Fecha no indicada')+'</span><b>'+money(Number(r.price))+'</b></div>').join('')+'</div><div class="price-finder-recommendation"><small>Tu precio máximo orientativo · margen de seguridad '+margin+'%</small><strong>'+money(median*(1-margin/100))+'</strong><span>Calculado sobre la media de todas las ventas cerradas comparables (cada registro pondera por su número de ventas), no sobre anuncios activos.</span></div>'+(priceFinderCard?'<button type="button" class="btn" data-cv-act="priceFinderAddToRadar" data-cv-arg="'+esc(key(priceFinderCard))+'" data-cv-arg2="'+(median*(1-margin/100)).toFixed(2)+'">Añadir al Radar con este máximo</button>':'')+'</div>':'<div class="price-finder-no-data"><b>No hay suficientes ventas verificadas para calcular un máximo fiable.</b><p class="source">No vamos a inventar una tasación ni a utilizar anuncios activos como ventas. Abre los enlaces, comprueba año, número, variante, estado y moneda; si encuentras una venta, podrás guardar la referencia en Mercado.</p></div>';
 const image=priceFinderCard?photoHTML(priceFinderCard,true):'';
 target.innerHTML='<div class="box"><h3>'+esc(priceFinderCard?priceFinderCard.name:typed)+'</h3><p class="source">'+esc(priceFinderCard?priceFinderCard.section+' · '+priceFinderCard.code+' · '+(priceFinderCard.team||''):'Búsqueda externa · carta no identificada en el catálogo activo')+' · '+esc(variant)+' · '+esc(condition)+'</p>'+image+comparableHtml+'<div class="price-finder-marketplaces"><b>Buscar precios y ofertas</b><p class="source">Los enlaces abren búsquedas externas; verifica que el resultado sea exactamente la misma carta.</p>'+links+'</div></div>';
}
function priceFinderAddToRadar(cardKey,maxPrice){
 if(!cardKey||!Number.isFinite(Number(maxPrice))||Number(maxPrice)<=0)return;
 watch[cardKey]={...(watch[cardKey]||{}),max:Number(maxPrice),offer:Number(watch[cardKey]?.offer)||0};persist();renderRadar();
 const msg=document.getElementById('priceFinderSelected');if(msg)msg.textContent='✓ Carta añadida al Radar con un máximo de '+Number(maxPrice).toFixed(2)+' €.';
}
function clearPriceFinder(){
 priceFinderCard=null;
 for(const id of ['priceFinderSearch','priceFinderCustomVariant','priceFinderSet']){const el=document.getElementById(id);if(el)el.value=''}
 const suggestions=document.getElementById('priceFinderSuggestions');if(suggestions){suggestions.hidden=true;suggestions.innerHTML=''}
 const condition=document.getElementById('priceFinderCondition');if(condition)condition.value='Raw / sin graduar';
 const margin=document.getElementById('priceFinderMargin');if(margin)margin.value='15';const currency=document.getElementById('priceFinderCurrency');if(currency)currency.value='auto';
 const result=document.getElementById('priceFinderResult');if(result)result.innerHTML='';
 renderPriceFinderSelection();
}
document.getElementById('priceFinderSearch')?.addEventListener('input',()=>{priceFinderCard=null;renderPriceFinderSelection();priceFinderSuggest()});
document.getElementById('priceFinderSuggestions')?.addEventListener('click',e=>{const b=e.target.closest('[data-finder-index]');if(!b)return;const box=document.getElementById('priceFinderSuggestions');priceFinderPick(box._matches?.[Number(b.dataset.finderIndex)]);});
document.getElementById('priceFinderScope')?.addEventListener('change',()=>{priceFinderCard=null;renderPriceFinderSelection();priceFinderSuggest()});
document.getElementById('priceFinderScope')?.addEventListener('focus',priceFinderScopeFill);
function priceFinderSaveLive(rows,card,variant,condition){
 // Guarda en el dispositivo las ventas cerradas que superan los filtros exactos de la carta. Solo añade; nunca modifica ni borra referencias.
 if(!card||!Array.isArray(rows)||!rows.length)return 0;
 const cardKey=key(card),collectionId=card.collectionId||activeCollectionId,cond=condition==='Raw / sin graduar'?'Sin graduar':condition;
 const seen=new Set(personalMarketRefs.map(r=>r.source_url?'u|'+r.source_url:'t|'+r.cardKey+'|'+r.price+'|'+r.sale_date+'|'+(r.notes||'')));
 let added=0;
 rows.forEach((s,i)=>{
  const price=Number(s.price),currency=String(s.currency||'').toUpperCase(),date=s.soldAt&&!isNaN(Date.parse(s.soldAt))?new Date(s.soldAt).toISOString().slice(0,10):'';
  if(!(price>0)||!/^[A-Z]{3}$/.test(currency)||!date)return;
  const url=s.url&&safeMarketUrl(s.url)?String(s.url):'',title=String(s.title||'').slice(0,200);
  const sig=url?'u|'+url:'t|'+cardKey+'|'+price+'|'+date+'|'+title;
  if(seen.has(sig))return;seen.add(sig);
  personalMarketRefs.push({id:'live-'+Date.now()+'-'+i,collectionId,cardKey,variant:variant||'Base',observation_type:'sold_comp',price,currency,sale_date:date,sample_count:1,source_name:'130point · '+String(s.marketplace||'venta').slice(0,40),source_url:url,condition:cond,notes:title,auto:true});
  added++;
 });
 if(added){
  // Tope de 40 ventas automáticas por carta: se conservan las más recientes. Las referencias manuales nunca se tocan.
  const mine=personalMarketRefs.filter(r=>r.auto&&r.cardKey===cardKey&&r.collectionId===collectionId).sort((a,b)=>String(b.sale_date).localeCompare(String(a.sale_date)));
  if(mine.length>40){const drop=new Set(mine.slice(40));personalMarketRefs=personalMarketRefs.filter(r=>!drop.has(r));added=Math.max(0,added-drop.size)}
  try{localStorage.setItem('cardvault_personal_market_refs',JSON.stringify(personalMarketRefs))}catch(e){cvStorageFailed(e)}
 }
 return added;
}
async function priceFinderLiveSales(ev,attempt){attempt=typeof attempt==="number"?attempt:0;
 const input=document.getElementById('priceFinderSearch'),target=document.getElementById('priceFinderResult'),variantEl=document.getElementById('priceFinderVariant');
 const typed=String(input?.value||'').trim();
 if(!typed){target.innerHTML='<p class="empty">Escribe primero el nombre de una carta.</p>';return}
 if(!cvLiveSalesOn()){const q=priceFinderCard?[priceFinderCard.name,priceFinderCard.code?'#'+priceFinderCard.code:'','Topps'].filter(Boolean).join(' '):typed;target.innerHTML='<div class="box cv-sold-off"><b>Búsqueda de ventas en directo desactivada</b><p class="source">La fuente anterior (130point a través de ReefAPI) no tenía permiso de 130point y se ha retirado. Volverá solo con una API oficial. Mientras tanto, abre las ventas en la tienda:</p>'+cvSoldSearchLinksHTML(q)+'<p class="source">Tus precios guardados y las ventas que registras siguen funcionando igual.</p></div>';return}
 const setHint=String(document.getElementById('priceFinderSet')?.value||'').trim();
 const variant=String(document.getElementById('priceFinderCustomVariant')?.value||'').trim()||(priceFinderCard?variantEl.value:'Base');
 const condition=document.getElementById('priceFinderCondition')?.value||'Raw / sin graduar';
 const col=priceFinderCard?collectionCatalog.find(x=>x.id===priceFinderCard.collectionId)||activeCollection():activeCollection();
 const season=String(col?.season||'').trim();
 const brand=String(col?.brand||'Topps').trim();
 const product=String(col?.product_line||col?.name||'').replace(/^\d{4}\/\d{2}\s*/,'').replace(/^Topps\s+/i,'').trim();
 const broadName=priceFinderCard?priceFinderCard.name:typed.split(/[·|]/)[0].trim();
 const subset=priceFinderCard?String(priceFinderCard.section||'').trim():'';
 const cardCode=priceFinderCard?String(priceFinderCard.code||'').trim():'';
 const selectedRecord=priceFinderCard?variantRecordFor(key(priceFinderCard),variant):null;
 const expectedRun=Number(selectedRecord?.print_run)||(()=>{const m=variant.match(/\/(\d+)\s*$/);return m?Number(m[1]):0})();
 let query=priceFinderCard?[broadName,cardCode,subset,season,brand,product].filter(Boolean).join(' '):[setHint,typed].filter(Boolean).join(' ');
 if(variant&&variant.toLowerCase()!=='base')query+=' '+variant;
 if(expectedRun>0&&!query.includes('/'+expectedRun))query+=' /'+expectedRun;
 if(condition==='PSA 10')query+=' PSA 10';else if(condition==='PSA 9')query+=' PSA 9';
 const button=document.getElementById('priceFinderLive');
 button.disabled=true;button.textContent='Consultando ventas…';
 target.innerHTML='<div class="box"><p class="source">Consultando una búsqueda para ahorrar créditos. Solo se considerarán ventas con identificación suficiente.</p></div>';
 try{
  const response=await fetch('/api/market-search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,limit:30,graded:condition==='Raw / sin graduar'?'raw':undefined})});
  const result=await response.json();
  if(!response.ok&&attempt<1&&(result.code==='UPSTREAM_WARMING'||response.status===503||response.status===504)){target.innerHTML='<div class="box"><p class="source">La fuente de ventas se está iniciando. Reintentando en unos segundos…</p></div>';await new Promise(r=>setTimeout(r,6000));return await priceFinderLiveSales(null,attempt+1)}
  if(!response.ok){const retryable=result.code!=='API_NOT_CONFIGURED'&&result.code!=='LOCAL_RATE_LIMIT';target.innerHTML='<div class="box"><b>'+esc(result.error||'No se pudo consultar la fuente.')+'</b>'+(retryable?'<p><button type="button" class="btn" data-pf-retry>Reintentar</button></p>':'')+(result.code==='API_NOT_CONFIGURED'?'<p class="source">La conexión necesita una clave gratuita de ReefAPI configurada de forma privada en el servidor. No introduzcas ninguna clave en esta pantalla.</p>':'')+'</div>';return}
  const sales=Array.isArray(result.sales)?result.sales:[];
  const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const money=(n,c)=>Number(n).toLocaleString('es-ES',{style:'currency',currency:c});
  if(!priceFinderCard){
   target.innerHTML='<div class="box"><h3>Resultados para revisar</h3><p class="source">'+(sales.length===1?'1 venta recibida':sales.length+' ventas recibidas')+' para «'+esc(query)+'». Sin seleccionar una carta concreta del catálogo no calculamos mediana ni máximo de compra.</p>'+(sales.length?'<div class="price-finder-sales-list">'+sales.map(s=>'<div><span>'+esc(s.title||'Sin título')+' · '+esc(s.marketplace||'Fuente')+' · '+esc(s.soldAt?String(s.soldAt).slice(0,10):'Fecha no indicada')+(s.url&&safeMarketUrl(s.url)?' · <a href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">ver venta ↗</a>':'')+'</span><b>'+money(s.price,s.currency||'EUR')+'</b></div>').join('')+'</div>':'<p class="empty">No se han encontrado resultados. Prueba con el nombre completo del jugador y la colección.</p>')+'</div>';
   return;
  }
  const wantedName=norm(priceFinderCard.name),wantedCode=cardCode;
  const seasonMatch=season.match(/(20\d{2})\s*[/–-]\s*(\d{2,4})/);
  const seasonRegex=seasonMatch?new RegExp(seasonMatch[1]+'\\s*[-/]\\s*'+seasonMatch[2].slice(-2),'i'):null;
  const collectionTokens=norm(product||col?.name||'').split(' ').filter(Boolean);
  const variantNorm=norm(variant);
  const wantsBase=!variantNorm||variantNorm==='base';
  const parallelTerms=['refractor','raywave','wave','beam team','auto','autograph','signature','numbered','orange','blue','red','green','gold','purple','pink','black','aqua','speckle','prism','electric','mini diamonds'];
  const escapedCode=wantedCode.replace(/[.*+?^\${}()|[\]\\]/g,'\\$&');
  const codeRegex=/^\d+$/.test(wantedCode)?new RegExp('(?:#|no\\.?\\s*|card\\s*(?:number\\s*)?)0*'+escapedCode+'(?!\\d)','i'):new RegExp('(?:#|no\\.?\\s*|card\\s*)'+escapedCode+'(?![a-z0-9])','i');
  const exact=sales.filter(s=>{
   const title=String(s.title||''),t=norm(title),padded=' '+t+' ';
   if(!wantedName||!padded.includes(' '+wantedName+' '))return false;
   if(!collectionTokens.every(token=>padded.includes(' '+token+' ')))return false;
   if(seasonRegex&&!seasonRegex.test(title))return false;
   if(!wantedCode||!codeRegex.test(title))return false;
   if(subset&&norm(subset)!=='base'&&!padded.includes(' '+norm(subset)+' '))return false;
   const titleHasParallel=parallelTerms.some(term=>padded.includes(' '+term+' '))||/\/(?:5|10|15|25|50|75|99|150|199)\b/i.test(title);
   if(wantsBase&&titleHasParallel)return false;
   if(!wantsBase&&!padded.includes(' '+variantNorm+' '))return false;
   if(expectedRun>0&&!new RegExp('/\\s*'+expectedRun+'\\b','i').test(title))return false;
   const graded=['psa','bgs','cgc','sgc','tag'].some(g=>padded.includes(' '+g+' '));
   if(condition==='Raw / sin graduar'&&graded)return false;
   if(condition==='PSA 10'&&!padded.includes(' psa 10 '))return false;
   if(condition==='PSA 9'&&!padded.includes(' psa 9 '))return false;
   const soldDate=s.soldAt?new Date(s.soldAt).getTime():NaN;
   if(Number.isFinite(soldDate)&&(Date.now()-soldDate)>365*86400000)return false;
   return Number(s.price)>0&&/^(EUR|USD|GBP|CAD|AUD)$/i.test(String(s.currency||''));
  });
  const savedLive=priceFinderSaveLive(exact,priceFinderCard,variant,condition);
  const groups={};exact.forEach(s=>{const currency=String(s.currency).toUpperCase();(groups[currency]||(groups[currency]=[])).push(s)});
  const marginRaw=Number(document.getElementById('priceFinderMargin')?.value??15);
  const margin=Math.max(0,Math.min(50,Number.isFinite(marginRaw)?marginRaw:15));
  const sections=Object.entries(groups).map(([currency,rows])=>{
   const values=rows.map(x=>Number(x.price)).sort((a,b)=>a-b),med=values.reduce((a,b)=>a+b,0)/values.length;
   const sufficient=rows.length>=3,maximum=med*(1-margin/100);
   return '<section class="price-finder-comparables"><b>'+esc(currency)+' · '+rows.length+' ventas coincidentes</b>'+(sufficient?'<div class="price-finder-price-grid"><span><small>Mínimo</small><strong>'+money(values[0],currency)+'</strong></span><span><small>Media</small><strong>'+money(med,currency)+'</strong></span><span><small>Máximo</small><strong>'+money(values[values.length-1],currency)+'</strong></span></div><p><b>Máximo orientativo de compra: '+money(maximum,currency)+'</b> <small>(media menos '+margin+'% de margen de seguridad)</small></p>':'<p class="source">Muestra insuficiente para recomendar un máximo de compra. Se necesitan al menos 3 ventas coincidentes; la media actual es solo orientativa: '+money(med,currency)+'.</p>')+'<div class="price-finder-sales-list">'+rows.map(s=>'<div><span>'+esc(s.marketplace||'Fuente')+' · '+esc(s.soldAt?String(s.soldAt).slice(0,10):'Fecha no indicada')+'<br>'+esc(s.title)+(s.url&&safeMarketUrl(s.url)?' · <a href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">ver venta ↗</a>':'')+'</span><b>'+money(s.price,currency)+'</b></div>').join('')+'</div></section>';
  }).join('');
  const rejected=sales.length-exact.length;
  target.innerHTML='<div class="box"><h3>Ventas cerradas encontradas</h3><p class="source">'+sales.length+' resultados recibidos · '+exact.length+' coincidencias que superan los filtros · '+rejected+' descartadas · búsqueda: '+esc(query)+'</p>'+(savedLive?'<p class="source price-finder-saved">✓ '+(savedLive===1?'1 venta nueva guardada':savedLive+' ventas nuevas guardadas')+' en tu dispositivo. Ya cuentan en la ficha, Mi colección y el radar.</p>':'')+'<p class="source"><b>Carta:</b> '+esc(brand+' '+product+' '+season)+' · '+esc(priceFinderCard.name)+' · nº '+esc(wantedCode)+' · '+esc(subset||'Base')+' · '+esc(variant)+(expectedRun?' /'+expectedRun:'')+'. No se mezclan monedas, variantes ni estados de graduación.</p>'+(exact.length?sections:'<p class="empty">No hay ventas con identificación suficientemente exacta para esta carta. No calculamos un precio ni un máximo de compra con coincidencias dudosas.</p>')+(rejected?'<details><summary>Ver resultados descartados ('+rejected+')</summary><div class="price-finder-sales-list">'+sales.filter(s=>!exact.includes(s)).map(s=>'<div><span>'+esc(s.title||'Sin título')+(s.url&&safeMarketUrl(s.url)?' · <a href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">ver venta ↗</a>':'')+'</span><b>'+money(s.price,s.currency||'EUR')+'</b></div>').join('')+'</div></details>':'')+'</div>';
 }catch(error){target.innerHTML='<div class="box"><b>No se pudo conectar con el buscador de ventas.</b><p class="source">'+esc(error.message||'Error de conexión')+'</p></div>'}
 finally{button.disabled=false;button.textContent='Buscar ventas y precios'}
}
document.getElementById('priceFinderAnalyse')?.addEventListener('click',runPriceFinder);
document.getElementById('priceFinderLive')?.addEventListener('click',priceFinderLiveSales);document.addEventListener('click',e=>{const b=e.target.closest('[data-go-view]');if(b){e.preventDefault();setActiveView(b.dataset.goView)}});document.getElementById('priceFinderResult')?.addEventListener('click',e=>{if(e.target.closest('[data-pf-retry]'))priceFinderLiveSales()});
document.getElementById('priceFinderClear')?.addEventListener('click',clearPriceFinder);
document.getElementById('priceFinderSearch')?.addEventListener('keydown',e=>{if(e.key==='Enter'){const box=document.getElementById('priceFinderSuggestions');if(!box.hidden&&box._matches?.length){priceFinderPick(box._matches[0])}else runPriceFinder()}});

function renderOdds(){const q=String(oddsSearch.value||'').toLowerCase().trim(),configs=oddsConfigurations.length?oddsConfigurations:['Hobby','Members Only','Value Box'],rows=odds.filter(o=>String(o.name||'').toLowerCase().includes(q));const values=o=>o.values||{Hobby:o.hobby||'-','Members Only':o.members||'-','Value Box':o.value||'-'};const head='<div class="odds-matrix-scroll" tabindex="0" role="region" aria-label="Tabla de probabilidades"><table class="odds-matrix"><thead><tr><th>Tipo de carta / paralelo</th>'+configs.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>';const body=rows.map(o=>'<tr><td>'+esc(o.name)+'</td>'+configs.map(cfg=>'<td>'+esc(values(o)[cfg]||'—')+'</td>').join('')+'</tr>').join('');oddsList.innerHTML=head+(body||'<tr><td colspan="'+(configs.length+1)+'" class="odds-empty">No hay resultados para esta búsqueda.</td></tr>')+'</tbody></table></div>'}oddsSearch.oninput=renderOdds;
function setActiveView(view){activeView=view;cardView.classList.toggle('hide',activeView!=='cards');oddsView.classList.toggle('hide',activeView!=='odds');favView.classList.toggle('hide',activeView!=='favorites');radarView.classList.toggle('hide',activeView!=='radar');priceFinderView.classList.toggle('hide',activeView!=='pricefinder');dataView.classList.toggle('hide',activeView!=='data');gradingView.classList.toggle('hide',activeView!=='grading');marketView.classList.toggle('hide',activeView!=='market');collectionView.classList.toggle('hide',activeView!=='collection');document.getElementById('toolsView')?.classList.toggle('hide',activeView!=='tools');document.querySelectorAll('.bottom-nav [data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));moreNavMenu.classList.add('hide');moreNavButton.setAttribute('aria-expanded','false');if(activeView==='collection')renderCollection();if(activeView==='market'){renderMarket();renderSalesDashboard()}if(activeView==='favorites')renderFavs();if(activeView==='radar')renderRadar();if(activeView==='odds')renderOdds();if(activeView==='pricefinder')renderPriceFinderSelection();if(activeView==='tools')window.cvTools?.render()}document.querySelectorAll('.bottom-nav [data-view]').forEach(b=>b.addEventListener('click',()=>setActiveView(b.dataset.view)));moreNavButton.addEventListener('click',()=>{const open=moreNavMenu.classList.toggle('hide')===false;moreNavButton.setAttribute('aria-expanded',open?'true':'false')});document.addEventListener('click',e=>{if(!e.target.closest('.more-wrap')){moreNavMenu.classList.add('hide');moreNavButton.setAttribute('aria-expanded','false')}});
function exportCSV(){let rows=[['Section','Card','Name','Team','Rookie','Estimate','Last sold','Buy price','Target','Date','Source','Owned copies','Variant','Condition','Acquisition cost','Market value per copy','Inventory status','Notes','Collection']];cards.forEach(c=>{let p=prices[key(c)]||{};rows.push([c.section,c.code,c.name,c.team,c.rookie?'Yes':'No',p.estimate||'',p.sold||'',p.buy||'',p.target||'',p.date||'',p.source||'',p.qty||0,p.variant||'',p.condition||'',p.paid||'',p.marketValue||'',p.status||'',p.notes||'',activeCollection().name])});globalInventoryRecords().forEach(x=>{const card=(allCollectionCards.find(v=>v.collectionId===x.collectionId&&key(v)===x.cardKey)||(x.collectionId===activeCollectionId?cards.find(v=>key(v)===x.cardKey):undefined))||{section:String(x.cardKey||'').split('|')[0]||'Base',code:String(x.cardKey||'').split('|')[1]||'',name:String(x.cardKey||'').split('|').slice(2).join('|')||'Carta sin identificar',team:'',rookie:false};rows.push([card.section,card.code,card.name,card.team,card.rookie?'Yes':'No','','','','','','',x.qty,x.variant,x.condition,(Number(x.qty)*Number(x.unitCost||0)).toFixed(2),x.marketValue||0,x.saleStatus||'En colección',x.notes||'',x.collectionName||''])});let csv=rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\n');download('cardvault-collection.csv',csv,'text/csv')}
function exportSalesCSV(){const rows=[['Card key','Date','Source','Condition','Quantity','Gross sale','Fees','Expenses','Cost basis','Net profit','URL']];Object.entries(sales).forEach(([k,arr])=>(arr||[]).forEach(x=>rows.push([k,x.date||'',x.source||'',x.condition||'',x.qty||1,x.price||0,x.fees||0,x.expenses||0,x.cost||0,Number(x.price||0)-Number(x.fees||0)-Number(x.expenses||0)-Number(x.cost||0),x.url||''])));const csv=rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\n');download('cardvault-sales.csv',csv,'text/csv')}function exportJSON(){saveCollectionState();const payload={app:'CardVault · The Collector Hub',version:4,activeCollectionId,collectionStateStore,prices,favs,sales,watch,collectionItems,personalMarketRefs,gradedMarketRefs,valueHistory:window.cvPriceHistory?.readHistory?.()||{},excludedSales:window.cvPriceHistory?.readExcluded?.()||{},reviewOk:window.cvPriceHistory?.readReviewOk?.()||{},exported_at:new Date().toISOString()};const encoded=JSON.stringify(payload,null,2);JSON.parse(encoded);download('cardvault-backup-'+new Date().toISOString().slice(0,10)+'.json',encoded,'application/json');window.CardVaultSafety?.markBackup?.('archivo')}function download(n,d,t){const url=URL.createObjectURL(new Blob([d],{type:t}));const a=document.createElement('a');a.href=url;a.download=n;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}function importJSON(e){const f=e.target.files?.[0];if(!f)return;const r=new FileReader();r.onload=async()=>{try{const d=JSON.parse(r.result);if(d&&d.type==='cardvault-add-items'){try{await cvAddItemsData(d)}catch(addErr){alert('No se ha añadido nada: '+(addErr.message||'archivo inválido'))}return}const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);if(!obj(d)||!Number.isInteger(Number(d.version))||Number(d.version)<1||Number(d.version)>4)throw new Error('Versión de backup no compatible.');if(d.collectionStateStore!==undefined&&!obj(d.collectionStateStore))throw new Error('Estructura de colecciones inválida.');for(const k of ['prices','sales','watch'])if(d[k]!==undefined&&!obj(d[k]))throw new Error('El campo '+k+' no es válido.');for(const k of ['favs','collectionItems','personalMarketRefs','gradedMarketRefs'])if(d[k]!==undefined&&!Array.isArray(d[k]))throw new Error('El campo '+k+' no es válido.');if(d.valueHistory!==undefined&&!obj(d.valueHistory))throw new Error('El campo valueHistory no es válido.');if(!confirm('Vas a sustituir los datos locales de CardVault por el backup del '+(d.exported_at||'archivo seleccionado')+'. ¿Continuar?'))return;if(!await cvConfirmRecoveryPoint('antes de importar backup'))return;personalMarketRefs=Array.isArray(d.personalMarketRefs)?d.personalMarketRefs:personalMarketRefs;gradedMarketRefs=Array.isArray(d.gradedMarketRefs)?d.gradedMarketRefs:gradedMarketRefs;saveGradedMarketRefs();localStorage.setItem('cardvault_personal_market_refs',JSON.stringify(personalMarketRefs));window.cvPriceHistory?.mergeHistory?.(d.valueHistory);window.cvPriceHistory?.mergeExcluded?.(d.excludedSales);window.cvPriceHistory?.mergeReviewOk?.(d.reviewOk);let catalogError=null;if(obj(d.collectionStateStore)){collectionStateStore=d.collectionStateStore;activeCollectionId=d.activeCollectionId||activeCollectionId;restoreCollectionState(activeCollectionId);persist();renderCollectionPicker();try{await loadCollectionData(activeCollectionId)}catch(loadErr){catalogError=loadErr}}else{prices=d.prices||prices;favs=d.favs||favs;sales=d.sales||sales;watch=d.watch||watch;collectionItems=Array.isArray(d.collectionItems)?d.collectionItems:collectionItems;persist()}renderCollectionPicker();render();renderFavs();renderRadar();renderCollection();alert(catalogError?'Backup importado y guardado en este dispositivo. No se ha podido cargar el catálogo de la colección ('+(catalogError.message||'sin conexión')+'); vuelve a abrir la app cuando tengas conexión.':'Backup importado correctamente. Se recomienda guardar una nueva copia en la nube.')}catch(err){alert('No se ha importado el backup: '+(err.message||'archivo inválido')+'. Tus datos actuales no se han cambiado.')}finally{e.target.value=''}};r.readAsText(f)}// Añadir cartas desde archivo: SOLO añade copias a la colección. No sustituye ni borra nada,
// guarda antes un punto de recuperación y no repite las que ya se añadieron con el mismo archivo.
function addItemsFromFile(e){const f=e.target.files?.[0];if(!f)return;const r=new FileReader();r.onload=async()=>{try{await cvAddItemsData(JSON.parse(r.result))}catch(err){alert('No se ha añadido nada: '+(err.message||'archivo inválido'))}finally{e.target.value=''}};r.readAsText(f)}
async function cvAddItemsData(d){{if(!d||d.type!=='cardvault-add-items'||!Array.isArray(d.items))throw new Error('Este archivo no es una lista de cartas para añadir. Para sustituir todos los datos usa «Importar backup».');
 const clean=[];for(const x of d.items){const qty=Math.max(1,parseInt(x.qty,10)||1),unitCost=Math.max(0,Number(x.unitCost)||0);if(!x||typeof x.collectionId!=='string'||typeof x.cardKey!=='string'||!x.cardKey.includes('|')||typeof x.importId!=='string')throw new Error('Hay una carta sin colección, clave o identificador.');clean.push({collectionId:x.collectionId,cardKey:x.cardKey,variant:String(x.variant||'Base').trim()||'Base',variantId:typeof x.variantId==='string'?x.variantId:null,qty,unitCost,date:String(x.date||''),notes:String(x.notes||''),condition:String(x.condition||'Raw / sin graduar'),importId:x.importId,label:String(x.label||x.cardKey)})}
 saveCollectionState();
 const itemsOf=cid=>cid===activeCollectionId?collectionItems:(Array.isArray(collectionStateStore[cid]?.collectionItems)?collectionStateStore[cid].collectionItems:[]);
 const fresh=clean.filter(x=>!itemsOf(x.collectionId).some(i=>i.importId===x.importId));
 const blocked=fresh.filter(x=>x.collectionId===LEGACY_COLLECTION_ID&&x.collectionId!==activeCollectionId&&!collectionStateStore[x.collectionId]);
 const todo=fresh.filter(x=>!blocked.includes(x));
 if(!todo.length){alert(clean.length-fresh.length?'Estas cartas ya estaban añadidas. No se ha cambiado nada.':'No hay cartas que añadir.');return}
 const total=todo.reduce((n,x)=>n+x.qty*x.unitCost,0);
 if(!confirm('Se van a AÑADIR '+todo.length+' carta(s) a tu colección (pagado: '+total.toFixed(2).replace('.',',')+' €). No se borra ni se sustituye nada.'+(clean.length-fresh.length?'\n'+(clean.length-fresh.length)+' ya estaban añadidas y se omiten.':'')+'\n\n'+todo.map(x=>'· '+x.label+' — '+x.unitCost.toFixed(2).replace('.',',')+' €').join('\n')+'\n\n¿Continuar?'))return;
 if(!await cvConfirmRecoveryPoint('antes de añadir cartas desde archivo'))return;
 const now=new Date().toISOString();
 for(const x of todo){const item={id:'ci-'+Date.now()+'-'+Math.floor(Math.random()*100000),cardKey:x.cardKey,variant:x.variant,variantId:x.variantId,serialNumbers:[],qty:x.qty,condition:x.condition,unitCost:x.unitCost,marketValue:0,saleStatus:'En colección',date:x.date,notes:x.notes,createdAt:now,marketHistory:[],importId:x.importId,purchaseLots:[{id:'lot-'+Date.now()+'-'+Math.floor(Math.random()*100000),qty:x.qty,unitCost:x.unitCost,date:x.date,source:'Añadido desde archivo',notes:x.notes,createdAt:now}]};
  if(x.collectionId===activeCollectionId)collectionItems.push(item);else{const st=collectionStateStore[x.collectionId]||(collectionStateStore[x.collectionId]={prices:{},favs:[],sales:{},watch:{},collectionItems:[]});if(!Array.isArray(st.collectionItems))st.collectionItems=[];st.collectionItems.push(item)}}
 persist();renderCollectionPicker();render();renderCollection();
 alert('Añadidas '+todo.length+' carta(s). Tus datos anteriores siguen igual.'+(blocked.length?'\n'+blocked.length+' no se han añadido: abre primero su colección y vuelve a usar el archivo.':''));
}}
function resetData(){if(confirm('¿Borrar todos los precios guardados y favoritos?')){window.CardVaultSafety?.snapshot('antes de borrar valoraciones');prices={};favs=[];watch={};persist();render();renderFavs()}}
// Acciones de ficha enlazadas por JavaScript (sin depender de onclick inline).
document.getElementById('gradedSave')?.addEventListener('click',()=>{const company=document.getElementById('gradedCompany').value,grade=document.getElementById('gradedGrade').value.trim(),price=Number(document.getElementById('gradedPrice').value),count=Math.max(1,Number(document.getElementById('gradedCount').value||1)),source=document.getElementById('gradedSource').value.trim(),date=document.getElementById('gradedDate').value,url=document.getElementById('gradedUrl').value.trim(),fb=document.getElementById('gradedFeedback');if(!grade||!Number.isFinite(price)||price<=0){fb.textContent='Introduce nota y precio válidos.';return}if(url&&!safeMarketUrl(url)){fb.textContent='URL inválida. Usa http o https.';return}gradedMarketRefs.push({id:'gm-'+Date.now(),cardKey:currentCard,company,grade,price,count,source,date,url});saveGradedMarketRefs();renderGradedMarket();fb.textContent='Comparable guardado localmente.';document.getElementById('gradedPrice').value='';});document.addEventListener('click',e=>{const b=e.target.closest('[data-grade-delete]');if(!b)return;if(!confirm('¿Eliminar este comparable?'))return;gradedMarketRefs=gradedMarketRefs.filter(r=>r.id!==b.dataset.gradeDelete);saveGradedMarketRefs();renderGradedMarket()});
document.addEventListener('click',function(event){
 const target=event.target&&event.target.nodeType===1?event.target:event.target&&event.target.parentElement;
 const collectionButton=target&&target.closest('#btnAddToCollection');
 const radarButton=target&&target.closest('#btnAddToRadar');
 if(!collectionButton&&!radarButton)return;
 event.preventDefault();
 event.stopPropagation();
 const feedback=document.getElementById('cardActionFeedback');
 const button=collectionButton||radarButton;
 const original=button.textContent;
 button.disabled=true;
 button.textContent='Guardando…';
 try{
  if(collectionButton){const d=document.getElementById('cvCollectionDetails');if(d)d.open=true;jumpToCollectionEntry();if(feedback)feedback.textContent=''}
  else{addCurrentCardToRadar();if(feedback)feedback.textContent='✓ Carta añadida al radar.'}
 }catch(error){
  console.error('CardVault: error en acción de ficha',error);
  if(feedback)feedback.textContent='No se ha podido guardar: '+(error&&error.message?error.message:'error inesperado');
  else alert('No se ha podido guardar: '+(error&&error.message?error.message:'error inesperado'));
 }finally{
  button.disabled=false;
  button.textContent=original;
 }
},true);
if(initialCollectionStateResolved)restoreCollectionState(activeCollectionId);render();renderOdds();stats();renderCollectionPicker();loadCardImagesFromSupabase();loadMarketObservationsFromSupabase();loadCollectionCatalog();document.getElementById('collectionSearch')?.addEventListener('input',renderCollection);document.getElementById('collectionProductFilter')?.addEventListener('change',renderCollection);document.getElementById('collectionActiveChips')?.addEventListener('click',event=>{const button=event.target.closest('[data-clear-collection-filter]');if(!button)return;const type=button.dataset.clearCollectionFilter;const ids={product:'collectionProductFilter',condition:'collectionCondition',status:'collectionStatus',section:'collectionSection',search:'collectionSearch'};if(type==='all')Object.values(ids).forEach(id=>{const el=document.getElementById(id);if(el)el.value=''});else{const el=document.getElementById(ids[type]);if(el)el.value=''}renderCollection()});document.getElementById('collectionCondition')?.addEventListener('change',renderCollection);document.getElementById('collectionStatus')?.addEventListener('change',renderCollection);document.getElementById('collectionSection')?.addEventListener('change',renderCollection);document.getElementById('collectionSort')?.addEventListener('change',renderCollection);document.getElementById('marketSearch')?.addEventListener('input',renderMarket);document.getElementById('marketEvidence')?.addEventListener('change',renderMarket);document.getElementById('marketType')?.addEventListener('change',renderMarket);document.getElementById('marketReview')?.addEventListener('change',renderMarket);function safeMarketUrl(url){try{const u=new URL(String(url||''));return u.protocol==='http:'||u.protocol==='https:'}catch{return false}}function deletePersonalMarketRef(id){id=decodeURIComponent(String(id));if(!confirm('¿Eliminar esta referencia de precio guardada en tu dispositivo?'))return;personalMarketRefs=personalMarketRefs.filter(r=>r.id!==id);localStorage.setItem('cardvault_personal_market_refs',JSON.stringify(personalMarketRefs));renderMarket()}function populateMarketManualCard(){const el=document.getElementById('marketManualCard');if(!el)return;const value=el.value;el.innerHTML=cards.map(c=>'<option value="'+esc(key(c))+'">'+esc(c.section+' · '+c.code+' · '+c.name)+'</option>').join('');if(value&&cards.some(c=>key(c)===value))el.value=value}document.getElementById('marketManualSave')?.addEventListener('click',()=>{const feedback=document.getElementById('marketManualFeedback'),val=id=>document.getElementById(id)?.value.trim()||'';const card=cards.find(c=>key(c)===val('marketManualCard'));const price=Number(val('marketManualPrice'));if(!card||!Number.isFinite(price)||price<=0){if(feedback)feedback.textContent='Selecciona carta e introduce un precio válido.';return}const rawUrl=val('marketManualUrl');if(rawUrl&&!safeMarketUrl(rawUrl)){if(feedback)feedback.textContent='URL inválida: usa únicamente http:// o https://';return}const row={id:'pmr-'+Date.now(),collectionId:activeCollectionId,cardKey:key(card),variant:val('marketManualVariant')||'Base',observation_type:val('marketManualType'),price,currency:val('marketManualCurrency')||'EUR',sale_date:val('marketManualDate')||new Date().toISOString().slice(0,10),sample_count:Math.max(1,parseInt(val('marketManualCount')||'1',10)),source_name:val('marketManualSource')||'Referencia manual',source_url:rawUrl,condition:'Sin graduar',notes:val('marketManualNotes')};personalMarketRefs.push(row);localStorage.setItem('cardvault_personal_market_refs',JSON.stringify(personalMarketRefs));if(feedback)feedback.textContent='Referencia guardada localmente. Etiquetada como '+row.observation_type+'.';const priceField=document.getElementById('marketManualPrice'),notesField=document.getElementById('marketManualNotes');if(priceField)priceField.value='';if(notesField)notesField.value='';renderMarket()});
function calculateGrading(){const raw=Number(gradeRaw.value||0),p10=Number(grade10.value||0),p9=Number(grade9.value||0),cost=Number(gradeCost.value||0),prob=Math.min(100,Math.max(0,Number(gradeProb.value||0)))/100,fees=Math.min(100,Math.max(0,Number(gradeFees.value||0)))/100;const net10=p10*(1-fees)-cost,net9=p9*(1-fees)-cost,expected=prob*net10+(1-prob)*net9,delta=expected-raw*(1-fees);gradingResult.innerHTML='<div><small>Beneficio PSA 10 neto</small><strong>'+net10.toFixed(2)+' €</strong></div><div style="margin-top:8px"><small>Escenario PSA 9</small><strong>'+net9.toFixed(2)+' €</strong></div><div style="margin-top:8px"><small>Valor esperado según probabilidades introducidas</small><strong>'+expected.toFixed(2)+' €</strong></div><div style="margin-top:8px"><small>Comparación con vender raw (neto de comisión)</small><strong class="'+(delta>=0?'positive':'negative')+'">'+(delta>=0?'+':'')+delta.toFixed(2)+' €</strong></div><p class="source">Supone PSA 10 '+(prob*100).toFixed(0)+'%, PSA 9 '+((1-prob)*100).toFixed(0)+'%, comisión '+(fees*100).toFixed(0)+'% y grading/envío '+cost.toFixed(2)+' €. Orientativo; no incluye garantías de nota ni precio.</p>'} [gradeRaw,grade10,grade9,gradeCost,gradeProb,gradeFees].forEach(el=>el.addEventListener('input',calculateGrading));document.querySelectorAll('.gradeCheck').forEach(el=>el.addEventListener('change',()=>{const done=[...document.querySelectorAll('.gradeCheck')].filter(x=>x.checked).length;document.querySelector('h4')?.setAttribute('data-progress',done+'/4')}));calculateGrading();if(cvCorruptKeys.length){const b=document.createElement('div');b.className='box cv-corrupt-banner';b.setAttribute('role','alert');b.innerHTML='<b>Algunos datos guardados en este dispositivo estaban dañados</b><p class="source">CardVault ha arrancado igualmente y ha apartado una copia del texto original sin borrarlo ('+cvCorruptKeys.map(esc).join(', ')+'). Si falta parte de tu colección, restaura un punto de recuperación o una copia de seguridad desde Más › Datos / exportar.</p>';document.querySelector('main.wrap')?.prepend(b)}

// Gestor único de acciones (sustituye a los onclick en línea): data-cv-act="función", data-cv-arg="1.er argumento",
// data-cv-arg2="1" (true) o un número, data-cv-arg2s="texto". Solo llama a funciones globales de esta lista.
const CV_ACTIONS=new Set(['addCollectionItem','addSale','closeCollectionEdit','closeModal','exportCSV','exportJSON','exportSalesCSV','resetData','saveCard','saveCollectionItemEdit','search130','searchCM','searchCardZone','searchImages','searchSCP','searchSold','toggleBulkMode','addCurrentCardToRadar','applyGradedToCalculator','bulkAddToCollection','catalogTileTap','clearBulkSelection','cvQuickAdd.open','deleteCollectionItem','deletePersonalMarketRef','deleteSale','editCollectionItem','loadCardSoldPhotos','openCard','pageMore','priceFinderAddToRadar','refreshCardMarketPrice','refreshCardSales','selectVisibleCards','toggleFav','uploadUserCardPhoto','startCardmarketImageScan','stopCardmarketImageScan','deleteUserCardPhoto']);
document.addEventListener('click',ev=>{const el=ev.target.closest?.('[data-cv-act]');if(!el||el.disabled)return;const name=el.dataset.cvAct;if(!CV_ACTIONS.has(name)){console.warn('CardVault: acción no permitida',name);return}
 if(name==='pageMore'){page++;render();return}
 const fn=name.split('.').reduce((o,p)=>o==null?o:o[p],window);if(typeof fn!=='function'){console.warn('CardVault: acción no disponible',name);return}
 const ctx=name.includes('.')?name.split('.').slice(0,-1).reduce((o,p)=>o[p],window):window;const args=[];
 if(el.dataset.cvArg!==undefined)args.push(el.dataset.cvArg);
 if(name==='catalogTileTap')args.push(el);
 else if(el.dataset.cvArg2!==undefined){const v=el.dataset.cvArg2;args.push(v==='1'?true:Number(v))}
 else if(el.dataset.cvArg2s!==undefined)args.push(el.dataset.cvArg2s);
 fn.apply(ctx,args)});

// CardVault · Precios (buscador de precios y ventas cerradas). Separado de app.js sin cambios de comportamiento.
// Script clásico: comparte globales con app.js y se carga justo después de él.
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

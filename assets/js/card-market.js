// CardVault · Ficha: precio de Cardmarket, ventas cerradas y fotos de ventas. Separado de app.js sin cambios de comportamiento.
// Script clásico: comparte globales con app.js y se carga justo después de él.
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
function cvSoldSearchLinksHTML(q){const e=encodeURIComponent(q);return '<span class="cv-sold-links"><a target="_blank" rel="noopener noreferrer" href="https://www.ebay.es/sch/i.html?_nkw='+e+'&LH_Sold=1&LH_Complete=1">eBay España ↗</a><a target="_blank" rel="noopener noreferrer" href="https://www.ebay.com/sch/i.html?_nkw='+e+'&LH_Sold=1&LH_Complete=1">eBay.com ↗</a><a target="_blank" rel="noopener noreferrer" href="https://www.cardmarket.com/es/Football/Products/Search?searchString='+e+'">Cardmarket ↗</a><a target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?tbm=isch&q='+e+'">Fotos en Google ↗</a></span>'}
// Fotos de anuncios activos de eBay (API oficial vía /api/ebay-photos). Solo se muestran con enlace; no se guardan.
const cvEbayCache={};let cvEbayOff=false;
function cvEbayKey(c,col){return (col.id||'')+'::'+key(c)}
function cvEbayQuery(c,col){const line=String(col.product_line||col.name||'').replace(/^\d{4}\/\d{2}\s*/,'').replace(/^Topps\s+/i,'').split(/\s+/)[0]||'';const yr=(String(col.season||'').match(/20\d{2}/)||[''])[0];return [c.name,c.code,yr,'Topps',/^(uefa|official|team)$/i.test(line)?'':line].filter(Boolean).join(' ').replace(/\s+/g,' ').slice(0,140)}
function cvEbayMatches(c,col,items){const strict=soldPhotoMatches(c,items,col);if(strict.length)return {items:strict,exact:true};const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();const sur=norm(c.name);const code=String(c.code||'').toLowerCase();return {items:items.filter(x=>/^https:\/\//.test(x.image)&&(' '+norm(x.title)+' ').includes(' '+sur+' ')&&(!code||norm(x.title).split(' ').includes(norm(code).replace(/ /g,''))||norm(x.title).includes(norm(code)))),exact:false}}
function cvEbayPhotosHTML(c,col){const k=cvEbayKey(c,col),r=cvEbayCache[k],enc=encKey(k);const head='<div class="cv-ebay-photos" data-ebay-key="'+esc(k)+'"><b>Fotos de anuncios en eBay</b>';
 if(cvEbayOff&&!r)return '';
 if(!r)return head+'<button type="button" class="btn" data-cv-act="loadEbayPhotos" data-cv-arg="'+enc+'">Ver fotos de eBay</button></div>';
 if(r.loading)return head+'<small>Buscando en eBay…</small></div>';
 if(r.error)return head+'<small class="sale-provider-error">'+esc(r.error)+'</small></div>';
 if(!r.items.length)return head+'<small>No hay anuncios en eBay con este jugador y número ahora mismo.</small></div>';
 return head+'<small class="source">'+(r.exact?'Coinciden jugador, número y temporada.':'Coincidencia aproximada (jugador y número, sin confirmar colección): comprueba el título.')+' Puede ser otro paralelo. Fotos de los vendedores, con enlace al anuncio; no se guardan.</small><div class="sold-photo-grid">'+r.items.slice(0,8).map(x=>{const img='<img src="'+esc(x.image)+'" alt="'+esc(x.title)+'" loading="lazy" referrerpolicy="no-referrer" onerror="cvSoldPhotoFailed(this)">';return '<figure>'+(x.url&&safeMarketUrl(x.url)?'<a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">'+img+'</a>':img)+'<figcaption>'+esc(x.title)+'</figcaption></figure>'}).join('')+'</div></div>'}
async function loadEbayPhotos(enc,auto=false){
 if(cvEbayOff)return;const k=decodeURIComponent(enc),[cid,...rest]=k.split('::'),ck=rest.join('::');
 const col=(cid&&collectionCatalog.find(x=>x.id===cid))||activeCollection()||{};const c=cards.find(x=>key(x)===ck)||(cardSoldPhotoCtx[k]||{}).c;if(!c)return;
 if(cvEbayCache[k]&&!cvEbayCache[k].error)return;
 const paint=()=>{document.querySelectorAll('.cv-ebay-photos').forEach(n=>{if(n.getAttribute('data-ebay-key')===k){const t=document.createElement('div');t.innerHTML=cvEbayPhotosHTML(c,col);n.replaceWith(...t.childNodes)}});
  const first=cvEbayCache[k]?.items?.[0],art=document.getElementById('cvModalArt');
  if(first&&cvEbayCache[k].exact&&typeof currentCard!=='undefined'&&currentCard===key(c)&&art&&!cardImage(c)&&document.getElementById('modal')?.classList.contains('show')){const w=art.querySelector('.card-photo-wrap');if(!w||w.classList.contains('cv-sample'))art.innerHTML='<div class="card-photo-wrap cv-ebay-main"><img class="modalphoto" src="'+esc(first.image)+'" alt="'+esc(first.title)+'" referrerpolicy="no-referrer"><small class="photo-provenance unverified">Foto de un anuncio de eBay · puede ser otro paralelo</small></div>'}};
 cvEbayCache[k]={loading:true};paint();
 try{const r=await fetch('/api/ebay-photos?q='+encodeURIComponent(cvEbayQuery(c,col)));const j=await r.json().catch(()=>({}));
  if(r.status===503||r.status===404){cvEbayOff=true;delete cvEbayCache[k];document.querySelectorAll('.cv-ebay-photos').forEach(n=>{if(!auto)n.innerHTML='<b>Fotos de anuncios en eBay</b><small>'+esc(j.error||'Las fotos de eBay aún no están activadas.')+'</small>';else n.remove()});return}
  if(!r.ok)throw new Error(j.error||('Error '+r.status));const m=cvEbayMatches(c,col,Array.isArray(j.items)?j.items:[]);cvEbayCache[k]={items:m.items,exact:m.exact}}
 catch(e){cvEbayCache[k]={error:e.message||'No se ha podido consultar eBay.',items:[]}}
 paint();
}
function cardSoldPhotosHTML(c,cid,sectionId){
 if(!cvLiveSalesOn()){const col=soldPhotoCollection(c,cid);const q=[c.name,c.code&&/^\d+$/.test(c.code)?'#'+c.code:c.code,String(col.season||'').replace('/','-'),'Topps'].filter(Boolean).join(' ');return '<section'+(sectionId?' id="'+sectionId+'"':'')+' class="card-sold-photos cv-sold-off"><b>Ventas y fotos de vendedores</b><small class="source">Se abren en la web de cada tienda; CardVault no las copia.</small>'+cvSoldSearchLinksHTML(q)+cvEbayPhotosHTML(c,col)+'</section>'}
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


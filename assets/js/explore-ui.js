// Explorar: buscador global, página de jugador y «más cartas de esta serie».
// Solo lectura: consulta el catálogo público de Supabase y no modifica la colección del usuario.
(function(){
  const LIMIT=120;
  const h=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const cardKeyOf=r=>(r.subset||'Base')+'|'+String(r.card_number)+'|'+r.player_name;
  function colInfo(id){return (typeof collectionCatalog!=='undefined'&&collectionCatalog.find(c=>c.id===id))||{id,name:'Colección',season:''}}
  function ownedQty(colId,k){
    const items=colId===activeCollectionId?collectionItems:(collectionStateStore?.[colId]?.collectionItems||[]);
    return (items||[]).filter(x=>x.cardKey===k&&x.saleStatus!=='Vendida').reduce((s,x)=>s+Number(x.qty||0),0);
  }
  async function query(filter,limit=LIMIT){
    const headers={apikey:SUPABASE_PUBLISHABLE_KEY,'Accept-Profile':'stadium_market'};
    const url=SUPABASE_URL+'/rest/v1/cards?'+filter+'&select=id,collection_id,card_number,player_name,team_name,subset,is_rookie,is_autograph,image_url&order=player_name.asc,collection_id.asc,subset.asc,card_number.asc&limit='+limit;
    const r=await fetch(url,{headers});
    if(!r.ok)throw new Error('HTTP '+r.status);
    return r.json();
  }
  // PostgREST: los caracteres reservados se quitan para no romper el filtro.
  const clean=q=>String(q||'').replace(/[*,()"\\%]/g,' ').replace(/\s+/g,' ').trim();

  function panel(){
    let el=document.getElementById('cvExplore');
    if(el)return el;
    el=document.createElement('div');el.id='cvExplore';el.className='cv-explore';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Explorar todas las colecciones');
    el.innerHTML='<div class="cv-explore-box"><div class="cv-explore-head"><input id="cvExploreInput" class="input" type="search" placeholder="Buscar jugador en todas las colecciones…" aria-label="Buscar jugador en todas las colecciones" autocomplete="off"><button type="button" class="btn" id="cvExploreClose" aria-label="Cerrar">✕</button></div><div id="cvExploreTitle" class="cv-explore-title"></div><div id="cvExploreBody" class="cv-explore-body"><p class="source">Escribe al menos 3 letras del nombre del jugador.</p></div></div>';
    document.body.appendChild(el);
    el.addEventListener('click',e=>{if(e.target===el)close()});
    el.querySelector('#cvExploreClose').onclick=close;
    let t;el.querySelector('#cvExploreInput').addEventListener('input',e=>{clearTimeout(t);t=setTimeout(()=>search(e.target.value),350)});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&el.classList.contains('show'))close()});
    return el;
  }
  function close(){document.getElementById('cvExplore')?.classList.remove('show')}
  function open(){const el=panel();el.classList.add('show');return el}

  function render(rows,title,limit=LIMIT){
    const body=document.getElementById('cvExploreBody');
    document.getElementById('cvExploreTitle').innerHTML=title;
    if(!rows.length){body.innerHTML='<p class="empty">No hay resultados</p>';return}
    const groups=new Map();
    rows.forEach(r=>{(groups.get(r.collection_id)||groups.set(r.collection_id,[]).get(r.collection_id)).push(r)});
    const ordered=[...groups.entries()].sort((a,b)=>String(colInfo(b[0]).season).localeCompare(String(colInfo(a[0]).season))||String(colInfo(a[0]).name).localeCompare(String(colInfo(b[0]).name)));
    body.innerHTML=(rows.length>=limit?`<p class="source">Se muestran las primeras ${limit} cartas. Afina la búsqueda para ver más.</p>`:'')+ordered.map(([colId,list])=>{
      const col=colInfo(colId);
      return `<section class="cv-explore-group"><h3>${h(col.name)}${col.season?` <span class="source">${h(col.season)}</span>`:''}</h3>`+list.map(r=>{
        const k=cardKeyOf(r),q=ownedQty(colId,k);
        return `<button type="button" class="cv-explore-row" data-col="${h(colId)}" data-key="${h(encodeURIComponent(k))}" data-id="${h(r.id)}"><span class="cv-explore-code">${h(r.card_number)}</span><span class="cv-explore-main"><b>${h(r.player_name)}</b><small>${h(r.subset||'Base')}${r.team_name?' · '+h(r.team_name):''}${r.is_rookie?' · RC':''}${r.is_autograph?' · Auto':''}</small></span>${q?`<span class="cv-explore-owned" title="En tu colección">×${q}</span>`:''}</button>`;
      }).join('')+'</section>';
    }).join('');
    body.querySelectorAll('.cv-explore-row').forEach(b=>b.onclick=()=>goTo(b.dataset.col,b.dataset.key));
    attachThumbs(body,rows);
    attachPrices(body,rows);
  }
  // Miniaturas: fotos de card_images de las cartas mostradas (la foto base tiene prioridad sobre la de un paralelo).
  async function attachThumbs(body,rows){
    const ids=[...new Set(rows.map(r=>r.id).filter(Boolean))];
    if(!ids.length)return;
    const headers={apikey:SUPABASE_PUBLISHABLE_KEY,'Accept-Profile':'stadium_market'};
    const best=new Map();
    const batches=[];for(let i=0;i<ids.length;i+=80)batches.push(ids.slice(i,i+80));
    try{
      for(let i=0;i<batches.length;i+=4){
        const res=await Promise.all(batches.slice(i,i+4).map(b=>fetch(SUPABASE_URL+'/rest/v1/card_images?select=card_id,image_url,notes&verification_status=in.(official_preview,verified)&card_id=in.('+b.join(',')+')',{headers}).then(r=>r.ok?r.json():[])));
        res.flat().forEach(x=>{const par=/Paralelo:/.test(x.notes||'');const cur=best.get(x.card_id);if(!cur||(cur.par&&!par))best.set(x.card_id,{url:x.image_url,par})});
      }
    }catch(e){return}
    if(!body.isConnected)return;
    body.querySelectorAll('.cv-explore-row').forEach(b=>{
      const img=best.get(b.dataset.id);
      if(!img||b.querySelector('.cv-explore-thumb'))return;
      const el=document.createElement('img');el.className='cv-explore-thumb';el.alt='';el.loading='lazy';el.referrerPolicy='no-referrer';el.src=img.url;el.onerror=()=>el.remove();
      b.insertBefore(el,b.firstChild);
    });
    const n=best.size,t=document.getElementById('cvExploreTitle');
    if(n&&t&&!t.querySelector('.cv-photo-count'))t.insertAdjacentHTML('beforeend',` <span class="source cv-photo-count">· ${n} con foto</span>`);
  }
  async function run(filter,title,limit){
    const body=document.getElementById('cvExploreBody');
    body.innerHTML='<p class="source">Buscando…</p>';
    try{const rows=await query(filter,limit);render(rows,title+` <span class="source">· ${rows.length} cartas</span>`,limit)}catch(e){body.innerHTML='<p class="empty">No se pudo consultar el catálogo ('+h(e.message)+').</p>'}
  }
  let seq=0;
  async function search(q){
    q=clean(q);
    if(q.length<3){++seq;document.getElementById('cvExploreBody').innerHTML='<p class="source">Escribe al menos 3 letras del nombre del jugador.</p><div id="cvCatalogStats" class="cv-catalog-stats"></div>';document.getElementById('cvExploreTitle').textContent='';showStats();return}
    const mine=++seq;
    const filter='player_name=ilike.'+encodeURIComponent('*'+q.split(' ').join('*')+'*');
    const body=document.getElementById('cvExploreBody');body.innerHTML='<p class="source">Buscando…</p>';
    try{const rows=await query(filter);if(mine===seq)render(rows,'Resultados para «'+h(q)+'» en todas las colecciones')}catch(e){if(mine===seq)body.innerHTML='<p class="empty">No se pudo consultar el catálogo ('+h(e.message)+').</p>'}
  }
  // Cifras del catálogo (consultas de recuento, sin descargar filas). Se guardan 12 h en este dispositivo.
  const STATS_KEY='cvCatalogStatsV1';
  async function countOf(table){
    const r=await fetch(SUPABASE_URL+'/rest/v1/'+table+'?select=id',{method:'HEAD',headers:{apikey:SUPABASE_PUBLISHABLE_KEY,'Accept-Profile':'stadium_market',Prefer:'count=exact',Range:'0-0'}});
    const m=(r.headers.get('content-range')||'').match(/\/(\d+)$/);
    if(!m)throw new Error('HTTP '+r.status);
    return Number(m[1]);
  }
  async function showStats(){
    let st=null;
    try{st=JSON.parse(localStorage.getItem(STATS_KEY)||'null')}catch(e){}
    if(!st||Date.now()-st.at>12*3600e3){
      try{const [p,c,v]=await Promise.all(['collections','cards','card_variants'].map(countOf));st={at:Date.now(),p,c,v};localStorage.setItem(STATS_KEY,JSON.stringify(st))}catch(e){st=null}
    }
    const el=document.getElementById('cvCatalogStats');
    if(!el||!st)return;
    const n=x=>Number(x).toLocaleString('es-ES');
    el.innerHTML=`<div><b>${n(st.p)}</b><span>productos</span></div><div><b>${n(st.c)}</b><span>cartas</span></div><div><b>${n(st.v)}</b><span>variantes</span></div>`;
  }
  async function goTo(colId,encKey){
    close();
    if(colId!==activeCollectionId){
      const sel=document.getElementById('collectionSelect');
      await switchCollection(colId);
      if(sel)sel.value=activeCollectionId;
      if(activeCollectionId!==colId)return;
    }
    if(typeof setActiveView==='function')try{setActiveView('cards');document.querySelectorAll('.bottom-nav .nav-item').forEach(n=>n.classList.toggle('active',n.dataset.view==='cards'))}catch(e){}
    openCard(encKey);
  }

  window.cvOpenGlobalSearch=function(){const el=open();const input=el.querySelector('#cvExploreInput');input.value='';search('');setTimeout(()=>input.focus(),50)};
  // Precio medio (Base, sin graduar): ventas cerradas revisadas + las guardadas en este dispositivo. Nunca estimaciones ni anuncios.
  async function attachPrices(body,rows){
    const ids=[...new Set(rows.map(r=>r.id).filter(Boolean))];
    if(!ids.length)return;
    const headers={apikey:SUPABASE_PUBLISHABLE_KEY,'Accept-Profile':'stadium_market'};
    const byCard=new Map(),push=(id,p,cur,n)=>{if(!(p>0))return;const a=byCard.get(id)||[];a.push({p,cur:cur||'EUR',n:Math.max(1,n||1)});byCard.set(id,a)};
    const batches=[];for(let i=0;i<ids.length;i+=80)batches.push(ids.slice(i,i+80));
    try{
      for(let i=0;i<batches.length;i+=4){
        const res=await Promise.all(batches.slice(i,i+4).map(b=>fetch(SUPABASE_URL+'/rest/v1/market_observations?select=card_id,variant,price,currency,sample_count,grader&observation_type=in.(sold_comp,sold_comp_summary)&verification_status=eq.reviewed&card_id=in.('+b.join(',')+')',{headers}).then(r=>r.ok?r.json():[])));
        res.flat().forEach(x=>{if(String(x.grader||'').trim())return;if(String(x.variant||'Base').trim().toLowerCase()!=='base')return;push(x.card_id,Number(x.price),x.currency,Number(x.sample_count))});
      }
    }catch(e){}
    const mine=typeof personalMarketRefs!=='undefined'&&Array.isArray(personalMarketRefs)?personalMarketRefs:[];
    if(!body.isConnected)return;
    let priced=0;
    body.querySelectorAll('.cv-explore-row').forEach(b=>{
      const k=decodeURIComponent(b.dataset.key);
      mine.filter(r=>r.cardKey===k&&r.collectionId===b.dataset.col&&(r.observation_type==='sold_comp'||r.observation_type==='sold_comp_summary')&&String(r.variant||'Base').trim().toLowerCase()==='base').forEach(r=>push(b.dataset.id,Number(r.price),r.currency,Number(r.sample_count)));
      const list=byCard.get(b.dataset.id);if(!list||b.querySelector('.cv-explore-price'))return;
      const w={};list.forEach(x=>w[x.cur]=(w[x.cur]||0)+x.n);const cur=Object.keys(w).sort((a,c)=>w[c]-w[a])[0];
      const use=list.filter(x=>x.cur===cur),n=use.reduce((m,x)=>m+x.n,0),mean=use.reduce((m,x)=>m+x.p*x.n,0)/n;
      const el=document.createElement('span');el.className='cv-explore-price';el.textContent=mean.toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+(cur==='EUR'?'€':cur);el.title='Media de '+n+' venta(s) Base sin graduar';
      const owned=b.querySelector('.cv-explore-owned');owned?b.insertBefore(el,owned):b.appendChild(el);priced++;
    });
    const t=document.getElementById('cvExploreTitle');
    if(priced&&t&&!t.querySelector('.cv-price-count'))t.insertAdjacentHTML('beforeend',` <span class="source cv-price-count">· ${priced} con precio</span>`);
  }
  window.cvOpenPlayer=function(name){
    const el=open();el.querySelector('#cvExploreInput').value='';
    seq++;
    run('player_name=eq.'+encodeURIComponent(name),'Todas las cartas de <b>'+h(name)+'</b>',1000);
  };

  // Ficha de carta: «Más de jugador» y «Más cartas de esta serie».
  function factsHTML(c){
    const col=typeof activeCollection==='function'?activeCollection():colInfo(activeCollectionId);
    const tags=[c.rookie?'Rookie':'',c.autograph?'Autógrafo':''].filter(Boolean).join(' · ');
    const rows=[['Temporada',col.season],['Producto',col.name],['Serie',c.section],['Número',c.code],['Equipo',c.team],['Variantes',(c.variants||[]).length||''],['Tipo',tags]].filter(r=>r[1]!==''&&r[1]!=null);
    return '<dl class="cv-card-facts">'+rows.map(r=>`<div><dt>${h(r[0])}</dt><dd>${h(r[1])}</dd></div>`).join('')+'</dl>';
  }
  function offersHTML(c){
    const q=encodeURIComponent(typeof queryCard==='function'?queryCard(c):c.name+' '+c.code);
    return `<div class="cv-offers"><h4>Ver ofertas externas</h4><div class="row" style="gap:7px;flex-wrap:wrap"><a class="btn" target="_blank" rel="noopener" href="https://www.cardmarket.com/en/Search?searchString=${q}">Cardmarket</a><a class="btn" target="_blank" rel="noopener" href="https://www.ebay.es/sch/i.html?_nkw=${q}">eBay en venta</a><a class="btn" target="_blank" rel="noopener" href="https://www.ebay.es/sch/i.html?_nkw=${q}&LH_Sold=1&LH_Complete=1">eBay vendidas</a></div></div>`;
  }
  function relatedHTML(c){
    const same=cards.filter(x=>x.section===c.section&&key(x)!==key(c));
    const shown=same.slice(0,30);
    const tiles=shown.map(x=>{
      const k=key(x),q=ownedQty(activeCollectionId,k),img=typeof cardImage==='function'?cardImage(x):'';
      return `<button type="button" class="cv-related-tile" data-key="${h(encodeURIComponent(k))}" title="${h(x.name)}">${img?`<img src="${h(img)}" alt="" loading="lazy">`:`<span class="cv-related-ph">${h(x.code)}</span>`}<small>${h(x.code)} · ${h(x.name)}</small>${q?`<span class="cv-explore-owned">×${q}</span>`:''}</button>`;
    }).join('');
    return `<div class="cv-related"><button type="button" class="btn cv-more-player" data-name="${h(c.name)}">Más de ${h(c.name)} en todas las colecciones</button>`+
      (same.length?`<h4>Más cartas de esta serie <span class="source">${h(c.section)} · ${same.length}</span></h4><div class="cv-related-strip">${tiles}</div>`:'')+offersHTML(c)+'</div>';
  }
  const baseOpenCard=window.openCard;
  if(typeof baseOpenCard==='function'){
    window.openCard=function(enc){
      baseOpenCard(enc);
      const c=cards.find(x=>key(x)===decodeURIComponent(enc));
      const modal=document.getElementById('modal');
      if(!c||!modal)return;
      modal.querySelectorAll('.cv-related,.cv-card-facts').forEach(x=>x.remove());
      document.getElementById('cvModalOwned')?.insertAdjacentHTML('afterend',factsHTML(c));
      const panels=modal.querySelectorAll('[data-cv-panel]'),last=panels[panels.length-1];
      // Debajo de las pestañas, visible en cualquiera de ellas.
      if(last)last.insertAdjacentHTML('afterend',relatedHTML(c));else document.getElementById('modalPhoto')?.insertAdjacentHTML('beforeend',relatedHTML(c));
      const host=modal.querySelector('.cv-related');if(!host)return;
      host.querySelector('.cv-more-player').onclick=e=>cvOpenPlayer(e.currentTarget.dataset.name);
      host.querySelectorAll('.cv-related-tile').forEach(b=>b.onclick=()=>{openCard(b.dataset.key);modal.querySelector('.modal-content,.box')?.scrollTo?.({top:0})});
    };
  }

  // Botón en la barra superior.
  function addButton(){
    const bar=document.querySelector('header.cv-appbar');
    if(!bar||document.getElementById('cvGlobalSearchBtn'))return;
    const b=document.createElement('button');b.type='button';b.id='cvGlobalSearchBtn';b.className='btn cv-global-search-btn';b.setAttribute('aria-label','Buscar en todas las colecciones');b.textContent='⌕ Todas';
    b.onclick=window.cvOpenGlobalSearch;
    const sel=document.getElementById('collectionSelect');
    sel&&sel.nextSibling?bar.insertBefore(b,sel.nextSibling):bar.appendChild(b);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addButton);else addButton();
})();

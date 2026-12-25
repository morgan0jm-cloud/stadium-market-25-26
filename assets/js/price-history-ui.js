// Evolución de precios y del valor de la colección.
// Solo lee datos existentes (market_observations revisadas y referencias guardadas en este dispositivo)
// y guarda una foto diaria del valor total de la colección en una clave local nueva.
// No modifica el inventario ni escribe en Supabase.
(function(){
  const VALUE_KEY='cardvault_value_history_v1';
  const STALE_DAYS=60;
  const SOLD=new Set(['sold_comp','sold_comp_summary']);
  const REPO_ISSUES='https://github.com/morgan0jm-cloud/stadium-market-25-26/issues/new';

  const money=(n,cur)=>Number(n).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+(cur==='EUR'||!cur?'€':cur);
  const daysSince=d=>{const t=Date.parse(d);return isNaN(t)?null:Math.floor((Date.now()-t)/86400000)};
  const ageText=n=>n===null?'fecha desconocida':n<=0?'hoy':n===1?'hace 1 día':n<60?'hace '+n+' días':n<730?'hace '+Math.round(n/30)+' meses':'hace '+Math.round(n/365)+' años';
  const isGraded=r=>{if(String(r.grader||'').trim())return true;const c=String(r.condition||'');if(!c||/ungraded|non[- ]?graded|sin graduar|raw/i.test(c))return false;return /\b(psa|bgs|sgc|cgc)\b|graded|graduad/i.test(c)};

  // Ventas excluidas por el usuario (no pagadas, erróneas, otra carta). Se guardan en el dispositivo, el backup y la nube.
  const EXCL_KEY='cardvault_excluded_sales_v1';
  function readExcluded(){try{const v=JSON.parse(localStorage.getItem(EXCL_KEY)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch{return {}}}
  function saleId(r){return r.id?String(r.id):[r.source_url||r.source_name||'',String(r.sale_date||'').slice(0,10),Number(r.price),String(r.currency||'').toUpperCase(),String(r.variant||'Base').trim()].join('|')}
  function isExcluded(r){return !!readExcluded()[saleId(r)]}
  function setExcluded(id,on,reason){const m=readExcluded();if(on)m[id]={reason:reason||'manual',at:new Date().toISOString()};else delete m[id];try{localStorage.setItem(EXCL_KEY,JSON.stringify(m))}catch{}if(typeof persist==='function')try{window.scheduleCardVaultCloudSync?.()}catch{}}
  // Revisión personal: observaciones pendientes que el usuario decide contar (solo para él).
  const OK_KEY='cardvault_review_ok_v1';
  function readReviewOk(){try{const v=JSON.parse(localStorage.getItem(OK_KEY)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch{return {}}}
  function reviewOk(r){return !!readReviewOk()[saleId(r)]}
  function setReviewOk(id,on){const m=readReviewOk();if(on)m[id]={at:new Date().toISOString()};else delete m[id];try{localStorage.setItem(OK_KEY,JSON.stringify(m))}catch{}try{window.scheduleCardVaultCloudSync?.()}catch{}}
  function mergeReviewOk(src){if(!src||typeof src!=='object'||Array.isArray(src))return;const m=readReviewOk();Object.entries(src).forEach(([k,v])=>{if(!m[k]&&v&&typeof v==='object')m[k]=v});try{localStorage.setItem(OK_KEY,JSON.stringify(m))}catch{}}
  function mergeExcluded(src){if(!src||typeof src!=='object'||Array.isArray(src))return;const m=readExcluded();Object.entries(src).forEach(([k,v])=>{if(!m[k]&&v&&typeof v==='object')m[k]=v});try{localStorage.setItem(EXCL_KEY,JSON.stringify(m))}catch{}}

  // Ventas cerradas de una carta: revisadas en la nube + las que el usuario guardó en este dispositivo.
  function salePoints(c,opts){
    const k=key(c),all=opts&&opts.includeExcluded;
    const mk=(r,mine)=>({id:saleId(r),price:Number(r.price),currency:String(r.currency||'EUR').toUpperCase(),date:String(r.sale_date||'').slice(0,10),n:Math.max(1,Number(r.sample_count)||1),variant:String(r.variant||'Base').trim()||'Base',source:r.source_name||(mine?'Tu referencia':''),url:r.source_url||'',mine,excluded:isExcluded(r)});
    const cloud=(typeof marketObservationMap!=='undefined'&&marketObservationMap[k]||[])
      .filter(r=>SOLD.has(r.observation_type)&&(r.verification_status==='reviewed'||reviewOk(r))&&!isGraded(r)).map(r=>mk(r,false));
    const mine=(typeof personalMarketRefs!=='undefined'?personalMarketRefs:[])
      .filter(r=>r.cardKey===k&&(!r.collectionId||r.collectionId===activeCollectionId)&&SOLD.has(r.observation_type)).map(r=>mk(r,true));
    return cloud.concat(mine).filter(p=>p.price>0&&(all||!p.excluded));
  }
  const eurOf=p=>window.cvFx?cvFx.toEUR(p.price,p.currency):(p.currency==='EUR'?p.price:null);
  const curSym=c=>({EUR:'€',USD:'US$',GBP:'£',CAD:'C$',AUD:'A$',CHF:'CHF',JPY:'¥'})[c]||c;
  const orig=p=>p.currency==='EUR'?'':' ('+Number(p.price).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+curSym(p.currency)+')';
  // Valor estimado: mediana de las ventas recientes en euros, con confianza de 1 a 5 y explicación.
  function estimate(c,variant){
    const v=variant||'Base';
    const rows=salePoints(c).filter(p=>p.variant===v);
    const conv=rows.map(p=>({...p,eur:eurOf(p)}));
    const usable=conv.filter(p=>p.eur!=null&&p.eur>0),skipped=conv.length-usable.length;
    if(!usable.length)return {value:null,n:0,skipped,rows:conv};
    const age=p=>daysSince(p.date);
    let windowDays=90,pool=usable.filter(p=>age(p)!==null&&age(p)<=90);
    if(pool.reduce((n,p)=>n+p.n,0)<3){windowDays=365;pool=usable.filter(p=>age(p)!==null&&age(p)<=365)}
    if(!pool.length){windowDays=null;pool=usable.slice()}
    pool.sort((a,b)=>String(b.date).localeCompare(String(a.date)));pool=pool.slice(0,10);
    const vals=[];pool.forEach(p=>{for(let i=0;i<Math.min(p.n,20);i++)vals.push(p.eur)});vals.sort((a,b)=>a-b);
    const m=vals.length>>1,median=vals.length%2?vals[m]:(vals[m-1]+vals[m])/2;
    const n=vals.length,newest=age(pool[0]);
    let conf=n>=8?5:n>=5?4:n>=3?3:n===2?2:1;
    if(newest===null||newest>STALE_DAYS)conf--;
    if(vals[0]>0&&vals[vals.length-1]/vals[0]>3)conf--;
    conf=Math.max(1,Math.min(5,conf));
    const converted=pool.filter(p=>p.currency!=='EUR').length;
    const why='Mediana de '+n+' venta'+(n===1?'':'s')+(windowDays?' de los últimos '+windowDays+' días':' (todas antiguas)')+
      (converted?' · '+converted+' convertida'+(converted===1?'':'s')+' a euros con el cambio del BCE'+(window.cvFx?.date?' del '+cvFx.date:''):'')+
      (skipped?' · '+skipped+' en otra moneda sin cambio disponible, no cuenta'+(skipped===1?'':'n'):'');
    return {value:Math.round(median*100)/100,conf,n,why,windowDays,newest,skipped,rows:conv};
  }

  function lineSVG(pts,w,h,label){
    if(pts.length<2)return '';
    const xs=pts.map(p=>Date.parse(p.date)||0),ys=pts.map(p=>p.v);
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    const px=x=>x1===x0?w/2:8+(x-x0)/(x1-x0)*(w-16),py=y=>y1===y0?h/2:h-8-(y-y0)/(y1-y0)*(h-16);
    const d=pts.map((p,i)=>(i?'L':'M')+px(xs[i]).toFixed(1)+' '+py(p.v).toFixed(1)).join(' ');
    return '<svg class="cv-ph-svg" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(label)+'"><path d="'+d+'" fill="none" stroke="currentColor" stroke-width="2"/>'+pts.map((p,i)=>'<circle cx="'+px(xs[i]).toFixed(1)+'" cy="'+py(p.v).toFixed(1)+'" r="3" fill="currentColor"/>').join('')+'</svg>';
  }

  const RANGES=[['30','30 días'],['90','90 días'],['365','1 año'],['all','Todo']];
  function cardBlockHTML(c,variant,range){
    const all=salePoints(c);
    const allIncl=salePoints(c,{includeExcluded:true});
    const variants=[...new Set(allIncl.map(p=>p.variant))].sort((a,b)=>a==='Base'?-1:b==='Base'?1:a.localeCompare(b,'es'));
    const v=variants.includes(variant)?variant:(variants[0]||'Base');
    range=range||'all';
    const pts=all.filter(p=>p.variant===v).map(p=>({...p,eur:eurOf(p)})).filter(p=>p.eur!=null).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
    const cur='EUR';
    const report='<a class="cv-ph-report" target="_blank" rel="noopener noreferrer" href="'+esc(REPO_ISSUES+'?title='+encodeURIComponent('Error en carta: '+c.section+' · '+c.code+' · '+c.name)+'&body='+encodeURIComponent('Colección: '+((activeCollection()||{}).name||'')+'\nCarta: '+c.section+' · '+c.code+' · '+c.name+'\n\n¿Qué está mal? (nombre, número, variante, foto, precio…)\n\n'))+'">Reportar un error en esta carta</a>';
    const add='<button type="button" class="btn cv-ph-add">＋ Añadir una venta que hayas visto</button>';
    const inCmp=cmpList().some(x=>x.k===key(c)&&x.col===activeCollectionId);
    const cmpBtn='<button type="button" class="btn cv-ph-cmp" aria-pressed="'+inCmp+'">'+(inCmp?'✓ En comparación':'⇄ Comparar')+'</button>';
    const chips=variants.length>1?'<div class="cv-ph-chips" role="group" aria-label="Variante">'+variants.map(x=>'<button type="button" class="cv-ph-chip" aria-pressed="'+(x===v)+'" data-variant="'+esc(x)+'">'+esc(x)+'</button>').join('')+'</div>':'';
    const list=salesListHTML(c,v);
    if(!pts.length)return '<section class="cv-ph box" aria-label="Evolución de precio"><h4>Evolución de precio'+(variants.length?' · '+esc(v):'')+'</h4>'+chips+'<p class="source">Todavía no hay ventas cerradas registradas de esta carta'+(variants.length?' en este paralelo':'')+'. CardVault no inventa precios: solo usa ventas revisadas y las que tú añadas.</p>'+list+'<div class="cv-ph-actions">'+add+cmpBtn+report+'</div></section>';
    const total=pts.reduce((n,p)=>n+p.n,0),mean=pts.reduce((n,p)=>n+p.eur*p.n,0)/total,last=pts[pts.length-1],age=daysSince(last.date);
    const est=estimate(c,v);
    const dots=k=>'<span class="cv-conf" aria-label="Confianza '+k+' de 5">'+'●'.repeat(k)+'<span class="cv-conf-off">'+'●'.repeat(5-k)+'</span></span>';
    const estBox=est.value!=null?'<div class="cv-est"><div><small>Valor estimado</small><b>'+money(est.value,'EUR')+'</b></div><div><small>Confianza</small>'+dots(est.conf)+' <small>'+est.conf+'/5</small></div><p class="source cv-est-why">'+esc(est.why)+'.</p></div>':'';
    const cut=range==='all'?null:Number(range);
    const shown=cut?pts.filter(p=>{const a=daysSince(p.date);return a!==null&&a<=cut}):pts;
    const rangeChips='<div class="cv-ph-chips cv-ph-ranges" role="group" aria-label="Periodo">'+RANGES.map(([k,l])=>'<button type="button" class="cv-ph-range" aria-pressed="'+(k===range)+'" data-range="'+k+'">'+l+'</button>').join('')+'</div>';
    const chart=shown.length>1?lineSVG(shown.map(p=>({date:p.date,v:p.eur})),320,90,'Precio de '+c.name+' ('+v+') entre '+shown[0].date+' y '+shown[shown.length-1].date):(shown.length===pts.length?'<p class="source">Solo hay una venta: hace falta al menos otra para dibujar la evolución.</p>':'<p class="source">En este periodo hay '+(shown.length?'una sola venta':'ninguna venta')+'.</p>');
    return '<section class="cv-ph box" aria-label="Evolución de precio"><h4>Evolución de precio · '+esc(v)+'</h4>'+chips+estBox+
      '<div class="cv-ph-kpis"><div><small>Última venta</small><b>'+money(last.eur,cur)+'</b><small>'+esc(orig(last))+'</small></div><div><small>Media</small><b>'+money(mean,cur)+'</b></div><div><small>Ventas</small><b>'+total+'</b></div></div>'+
      '<p class="cv-ph-age'+(age!==null&&age>STALE_DAYS?' cv-ph-stale':'')+'">Último dato '+ageText(age)+(last.date?' ('+esc(last.date)+')':'')+(age!==null&&age>STALE_DAYS?' · precio antiguo, compruébalo antes de comprar o vender':'')+'</p>'+
      (pts.length>1?rangeChips:'')+chart+'<p class="source">En euros; la moneda original va entre paréntesis. Sin graduar. Ventas cerradas revisadas'+(pts.some(p=>p.mine)?' y tus referencias guardadas en este dispositivo':'')+'. Anuncios, estimaciones y ventas que excluyas no cuentan.</p>'+
      list+'<div class="cv-ph-actions">'+add+cmpBtn+report+'</div></section>';
  }
  function salesListHTML(c,v){
    const rows=salePoints(c,{includeExcluded:true}).filter(p=>p.variant===v).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
    if(!rows.length)return '';
    const exc=rows.filter(p=>p.excluded).length;
    return '<details class="cv-ph-sales"><summary>Ver las '+rows.length+' venta'+(rows.length===1?'':'s')+(exc?' · '+exc+' excluida'+(exc===1?'':'s'):'')+'</summary>'+rows.map(p=>{const e=eurOf(p);const rep=REPO_ISSUES+'?title='+encodeURIComponent('Venta errónea: '+c.code+' · '+c.name)+'&body='+encodeURIComponent('Carta: '+c.section+' · '+c.code+' · '+c.name+' ('+v+')\nVenta: '+p.date+' · '+p.price+' '+p.currency+' · '+p.source+(p.url?'\n'+p.url:'')+'\n\nMotivo (no pagada, otra carta, otro paralelo, graduada…):\n');
      return '<div class="cv-ph-sale'+(p.excluded?' cv-ph-excluded':'')+'"><span><b>'+(e!=null?money(e,'EUR'):esc(p.price+' '+p.currency))+'</b>'+esc(e!=null?orig(p):' · sin cambio')+'<small>'+esc(p.date||'Fecha no indicada')+' · '+esc(p.source||'Fuente')+(p.mine?' · tuya':'')+(p.excluded?' · excluida':'')+'</small></span><span class="cv-ph-sale-act">'+(p.url&&/^https?:\/\//i.test(p.url)?'<a href="'+esc(p.url)+'" target="_blank" rel="noopener noreferrer">Ver ↗</a>':'')+'<button type="button" class="btn" data-sale-toggle="'+esc(p.id)+'" data-on="'+(p.excluded?'0':'1')+'">'+(p.excluded?'Volver a contar':'Excluir')+'</button>'+(!p.mine?'<a href="'+esc(rep)+'" target="_blank" rel="noopener noreferrer">Reportar</a>':'')+'</span></div>'}).join('')+'<p class="source">Excluye las ventas no pagadas, de otra carta o erróneas: dejan de contar en el valor y en tu colección. Puedes volver a contarlas cuando quieras.</p></details>';
  }

  function mountCard(c,variant,range){
    const panel=document.getElementById('cvPanel-market');if(!panel)return;
    const wasOpen=!!panel.querySelector('.cv-ph-sales[open]');
    panel.querySelector('.cv-ph')?.remove();
    panel.insertAdjacentHTML('afterbegin',cardBlockHTML(c,variant,range));
    const host=panel.querySelector('.cv-ph');
    const v=host.querySelector('.cv-ph-chip[aria-pressed="true"]')?.dataset.variant||variant;
    host.querySelectorAll('.cv-ph-chip').forEach(b=>b.onclick=()=>mountCard(c,b.dataset.variant,range));
    host.querySelectorAll('.cv-ph-range').forEach(b=>b.onclick=()=>mountCard(c,v,b.dataset.range));
    host.querySelectorAll('[data-sale-toggle]').forEach(b=>b.onclick=()=>{const on=b.dataset.on==='1';if(on&&!confirm('¿Excluir esta venta del valor estimado? Úsalo si no se pagó, es otra carta o el precio es erróneo.'))return;setExcluded(b.dataset.saleToggle,on);mountCard(c,v,range);const d=document.querySelector('#cvPanel-market .cv-ph-sales');if(d)d.open=true;if(typeof renderCollection==='function')try{renderCollection()}catch(e){}});
    if(wasOpen){const d=host.querySelector('.cv-ph-sales');if(d)d.open=true}
    host.querySelector('.cv-ph-add').onclick=()=>goAddSale(c);
    host.querySelector('.cv-ph-cmp').onclick=()=>{toggleCmp(c);mountCard(c,v,range)};
  }

  function goAddSale(c){
    const k=key(c);
    if(typeof closeModal==='function')closeModal();else document.getElementById('modal')?.classList.add('hide');
    if(typeof setActiveView==='function')setActiveView('market');
    if(typeof populateMarketManualCard==='function')populateMarketManualCard();
    const sel=document.getElementById('marketManualCard');if(sel){sel.value=k;sel.closest('details')?.setAttribute('open','')}
    const type=document.getElementById('marketManualType');if(type)type.value='sold_comp';
    const price=document.getElementById('marketManualPrice');if(price){price.scrollIntoView({behavior:'smooth',block:'center'});price.focus({preventScroll:true})}
  }

  if(typeof window.openCard==='function'){
    const base=window.openCard;
    window.openCard=function(enc){
      base(enc);
      const c=cards.find(x=>key(x)===decodeURIComponent(enc));
      if(c)mountCard(c);
    };
  }

  // ---- Comparar cartas (máx. 4, de la colección activa) ----
  const CMP_KEY='cardvault_compare_v1',CMP_MAX=4,CMP_COLORS=['#0f6e6e','#965812','#5b4fb3','#b3261e'];
  function cmpList(){try{const v=JSON.parse(localStorage.getItem(CMP_KEY)||'[]');return Array.isArray(v)?v.filter(x=>x&&x.k&&x.col):[]}catch{return []}}
  function cmpSave(l){try{localStorage.setItem(CMP_KEY,JSON.stringify(l))}catch{}renderCmpFab()}
  function toggleCmp(c){
    const k=key(c),l=cmpList(),i=l.findIndex(x=>x.k===k&&x.col===activeCollectionId);
    if(i>=0)l.splice(i,1);else{if(l.length>=CMP_MAX){alert('Puedes comparar hasta '+CMP_MAX+' cartas. Quita alguna primero.');return}l.push({k,col:activeCollectionId,name:c.code+' · '+c.name})}
    cmpSave(l);
  }
  function renderCmpFab(){
    const l=cmpList();let fab=document.getElementById('cvCmpFab');
    if(!l.length){fab?.remove();return}
    if(!fab){document.body.insertAdjacentHTML('beforeend','<button type="button" id="cvCmpFab" class="cv-cmp-fab"></button>');fab=document.getElementById('cvCmpFab');fab.onclick=openCmp}
    fab.textContent='⇄ '+l.length;fab.setAttribute('aria-label','Comparar '+l.length+(l.length===1?' carta':' cartas'));fab.title='Comparar cartas';
  }
  function openCmp(){
    document.getElementById('cvCmp')?.remove();
    const l=cmpList(),here=l.filter(x=>x.col===activeCollectionId),away=l.filter(x=>x.col!==activeCollectionId);
    const series=here.map((x,i)=>{const c=cards.find(y=>key(y)===x.k);const pts=c?salePoints(c).filter(p=>p.variant==='Base'&&p.currency==='EUR').sort((a,b)=>String(a.date).localeCompare(String(b.date))):[];return {x,c,pts,color:CMP_COLORS[i%CMP_COLORS.length]}});
    const all=series.flatMap(s=>s.pts);
    let chart='<p class="source">Ninguna de estas cartas tiene aún ventas cerradas en euros para dibujar.</p>';
    if(all.length){
      const W=340,H=160,xs=all.map(p=>Date.parse(p.date)||0),ys=all.map(p=>p.price),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
      const px=t=>x1===x0?W/2:10+(t-x0)/(x1-x0)*(W-20),py=v=>y1===y0?H/2:H-10-(v-y0)/(y1-y0)*(H-20);
      chart='<svg class="cv-cmp-svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Comparación de precios">'+series.map(s=>{if(!s.pts.length)return '';const d=s.pts.map((p,i)=>(i?'L':'M')+px(Date.parse(p.date)||0).toFixed(1)+' '+py(p.price).toFixed(1)).join(' ');return (s.pts.length>1?'<path d="'+d+'" fill="none" stroke="'+s.color+'" stroke-width="2.5"/>':'')+s.pts.map(p=>'<circle cx="'+px(Date.parse(p.date)||0).toFixed(1)+'" cy="'+py(p.price).toFixed(1)+'" r="3.5" fill="'+s.color+'"/>').join('')}).join('')+'</svg><small class="source">'+esc(new Date(x0).toISOString().slice(0,10))+' → '+esc(new Date(x1).toISOString().slice(0,10))+' · '+money(y0)+' – '+money(y1)+'</small>';
    }
    const rows=series.map(s=>{const n=s.pts.reduce((m,p)=>m+p.n,0),mean=n?s.pts.reduce((m,p)=>m+p.price*p.n,0)/n:null,last=s.pts[s.pts.length-1];return '<tr><th scope="row"><span class="cv-cmp-dot" style="background:'+s.color+'"></span>'+esc(s.x.name)+'</th><td>'+(last?money(last.price):'—')+'</td><td>'+(mean!==null?money(mean):'—')+'</td><td>'+n+'</td><td>'+(last?esc(ageText(daysSince(last.date))):'—')+'</td><td><button type="button" class="cv-cmp-rm" data-k="'+esc(encodeURIComponent(s.x.k))+'" aria-label="Quitar '+esc(s.x.name)+'">✕</button></td></tr>'}).join('');
    document.body.insertAdjacentHTML('beforeend','<div id="cvCmp" class="cv-cmp" role="dialog" aria-modal="true" aria-label="Comparar cartas"><div class="cv-cmp-box"><div class="cv-cmp-head"><b>Comparar cartas · Base sin graduar</b><button type="button" class="btn" data-close>Cerrar</button></div>'+(here.length?chart+'<div class="cv-cmp-tablewrap"><table class="cv-cmp-table"><thead><tr><th>Carta</th><th>Última</th><th>Media</th><th>Ventas</th><th>Dato</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<p class="source">No hay cartas de esta colección en la comparación.</p>')+(away.length?'<p class="source">'+away.length+' carta(s) de otra colección: cambia a esa colección para verlas.</p>':'')+'<button type="button" class="btn" data-clear>Vaciar comparación</button></div></div>');
    const box=document.getElementById('cvCmp');
    box.querySelector('[data-close]').onclick=()=>box.remove();
    box.onclick=e=>{if(e.target===box)box.remove()};
    box.querySelector('[data-clear]').onclick=()=>{cmpSave([]);box.remove()};
    box.querySelectorAll('.cv-cmp-rm').forEach(b=>b.onclick=()=>{const k=decodeURIComponent(b.dataset.k);cmpSave(cmpList().filter(x=>!(x.k===k&&x.col===activeCollectionId)));openCmp()});
    box.querySelector('[data-close]').focus();
  }
  document.addEventListener('keydown',e=>{if(e.key==='Escape')document.getElementById('cvCmp')?.remove()});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',renderCmpFab);else renderCmpFab();

  // ---- Valor de la colección a lo largo del tiempo ----
  function readHistory(){try{const h=JSON.parse(localStorage.getItem(VALUE_KEY)||'{}');return h&&typeof h==='object'&&!Array.isArray(h)?h:{}}catch{return {}}}
  function totals(){
    const recs=typeof globalInventoryRecords==='function'?globalInventoryRecords():[];
    let value=0,cost=0,copies=0,valued=0;
    for(const x of recs){const q=Number(x.qty||0);if(x.saleStatus==='Vendida'||!(q>0))continue;copies+=q;cost+=q*Number(x.unitCost||0);const m=Number(x.marketValue||0);if(m>0){value+=q*m;valued+=q}}
    return {value,cost,copies,valued};
  }
  // Valor de cada carta por día (últimos 8 días), para la variación diaria por carta.
  const CARD_DAY_KEY='cardvault_card_day_values_v1';
  function readCardDays(){try{const v=JSON.parse(localStorage.getItem(CARD_DAY_KEY)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch{return {}}}
  function snapshotCards(){
    const recs=typeof globalInventoryRecords==='function'?globalInventoryRecords():[];const vals={};
    for(const x of recs){const q=Number(x.qty||0),m=Number(x.marketValue||0);if(x.saleStatus==='Vendida'||!(q>0)||!(m>0))continue;const gk=x.collectionId+'::'+x.cardKey;vals[gk]=Math.round(((vals[gk]||0)+q*m)*100)/100}
    const h=readCardDays(),day=new Date().toISOString().slice(0,10);h[day]=vals;const days=Object.keys(h).sort();while(days.length>8)delete h[days.shift()];
    try{localStorage.setItem(CARD_DAY_KEY,JSON.stringify(h))}catch{}
  }
  function prevDay(h){const today=new Date().toISOString().slice(0,10);return Object.keys(h).filter(d=>d<today).sort().pop()||null}
  function dayChange(gk,current){const h=readCardDays(),d=prevDay(h);if(!d)return null;const before=Number(h[d]?.[gk]);if(!(before>0)||!(current>0))return null;const diff=Math.round((current-before)*100)/100;return diff?{diff,since:d}:null}
  function snapshot(){
    try{snapshotCards()}catch{}
    const t=totals();if(!(t.value>0))return readHistory();
    const h=readHistory(),day=new Date().toISOString().slice(0,10);
    h[day]={value:Math.round(t.value*100)/100,cost:Math.round(t.cost*100)/100,copies:t.copies,valued:t.valued};
    const days=Object.keys(h).sort();while(days.length>400)delete h[days.shift()];
    try{localStorage.setItem(VALUE_KEY,JSON.stringify(h))}catch{}
    return h;
  }
  function renderValueHistory(){
    const summary=document.getElementById('collectionSummary');if(!summary)return;
    document.getElementById('cvValueHistory')?.remove();
    const h=snapshot(),days=Object.keys(h).sort();if(!days.length)return;
    const pts=days.map(d=>({date:d,v:h[d].value})),first=pts[0],last=pts[pts.length-1],diff=last.v-first.v;
    const body=pts.length>1
      ?lineSVG(pts,320,80,'Valor de la colección entre '+first.date+' y '+last.date)+'<small>'+esc(first.date)+' · '+money(first.v)+' → '+esc(last.date)+' · '+money(last.v)+' · <b class="'+(diff>=0?'cv-pos':'cv-neg')+'">'+(diff>=0?'+':'')+money(diff)+'</b></small>'
      :'<small>Primer registro: '+esc(last.date)+' · '+money(last.v)+'. CardVault guarda una foto del valor cada día que abres tu colección; con dos días ya verás la evolución.</small>';
    const pd=prevDay(h),dd=pd&&days[days.length-1]>pd?Math.round((last.v-h[pd].value)*100)/100:null;
    const daily=dd?'<small class="cv-vh-day">Desde el '+esc(pd)+': <b class="'+(dd>=0?'cv-pos':'cv-neg')+'">'+(dd>0?'▲ +':'▼ ')+money(Math.abs(dd))+'</b></small>':'';
    summary.insertAdjacentHTML('afterend','<div id="cvValueHistory" class="cv-vh"><b>Evolución del valor</b>'+daily+body+'<small class="source">Calculado con el valor de mercado que has puesto a cada copia. Se guarda solo en este dispositivo.</small></div>');
  }
  // ---- Panel de resumen (Mi colección) ----
  function renderPanel(){
    const anchor=document.getElementById('cvValueHistory')||document.getElementById('collectionSummary');if(!anchor)return;
    document.getElementById('cvPanel')?.remove();
    const recs=(typeof globalInventoryRecords==='function'?globalInventoryRecords():[]).filter(x=>x.saleStatus!=='Vendida'&&Number(x.qty||0)>0);
    if(!recs.length)return;
    const t=totals(),h=readHistory(),days=Object.keys(h).sort(),today=days[days.length-1];
    const weekAgo=new Date(Date.now()-7*86400000).toISOString().slice(0,10),ref=days.filter(d=>d<=weekAgo).pop()||days[0];
    const delta=today&&ref&&ref!==today?h[today].value-h[ref].value:null;
    const unvalued=recs.filter(x=>!(Number(x.marketValue||0)>0)).reduce((n,x)=>n+Number(x.qty||0),0);
    const hits=radarHits().length;
    // Últimas ventas de tus cartas (colección activa: es la que tiene sus ventas cargadas).
    const ownedKeys=new Set(recs.filter(x=>x.collectionId===activeCollectionId).map(x=>x.cardKey));
    const recent=[];ownedKeys.forEach(k=>{const c=cards.find(x=>key(x)===k);if(!c)return;salePoints(c).forEach(p=>recent.push({c,p}))});
    recent.sort((a,b)=>String(b.p.date).localeCompare(String(a.p.date)));
    const tile=(label,val,sub,attr)=>'<'+(attr?'button type="button" '+attr:'div')+' class="cv-panel-tile"><small>'+label+'</small><b>'+val+'</b>'+(sub?'<span>'+sub+'</span>':'')+'</'+(attr?'button':'div')+'>';
    const html='<section id="cvPanel" class="cv-panel" aria-label="Resumen"><div class="cv-panel-tiles">'+
      tile('Valor',t.value>0?money(t.value):'—',delta===null?'sin histórico aún':(delta>=0?'+':'')+money(delta)+' en 7 días')+
      tile('Sin valorar',unvalued,unvalued?'Valorar con medias ›':'todo valorado',unvalued?'data-panel="fill"':'')+
      tile('Radar',hits,hits?'a tu precio objetivo ›':'sin avisos',hits?'data-panel="radar"':'')+
      '</div>'+(recent.length?'<div class="cv-panel-recent"><b>Últimas ventas de tus cartas</b>'+recent.slice(0,5).map(x=>'<button type="button" class="cv-panel-sale" data-key="'+esc(encodeURIComponent(key(x.c)))+'"><span>'+esc(x.c.code+' · '+x.c.name)+(x.p.variant!=='Base'?' · '+esc(x.p.variant):'')+'</span><b>'+money(x.p.price,x.p.currency)+'</b><small>'+esc(x.p.date||'sin fecha')+(x.p.mine?' · tu referencia':'')+'</small></button>').join('')+'<small class="source">Colección activa · ventas cerradas sin graduar.</small></div>':'')+'</section>';
    anchor.insertAdjacentHTML('afterend',html);
    const el=document.getElementById('cvPanel');
    el.querySelector('[data-panel="fill"]')?.addEventListener('click',()=>{setActiveView('pricefinder');document.querySelectorAll('.bottom-nav .nav-item').forEach(n=>n.classList.toggle('active',n.dataset.view==='pricefinder'));if(typeof priceFinderScopeFill==='function')priceFinderScopeFill();const sc=document.getElementById('priceFinderScope');if(sc){sc.value='__mine__';sc.dispatchEvent(new Event('change'))}});
    el.querySelector('[data-panel="radar"]')?.addEventListener('click',()=>{setActiveView('radar');document.querySelectorAll('.bottom-nav .nav-item').forEach(n=>n.classList.toggle('active',n.dataset.view==='radar'));if(typeof renderRadar==='function')renderRadar()});
    el.querySelectorAll('.cv-panel-sale').forEach(b=>b.onclick=()=>{openCard(b.dataset.key);window.cardVaultShowCardTab?.('market')});
  }

  if(typeof window.renderCollection==='function'){
    const baseRC=window.renderCollection;
    window.renderCollection=function(){const r=baseRC.apply(this,arguments);try{renderValueHistory()}catch(e){console.warn('CardVault: evolución del valor',e)}try{renderPanel()}catch(e){console.warn('CardVault: panel',e)}return r};
  }
  // ---- Radar: avisa si una venta reciente quedó en o por debajo de tu precio objetivo ----
  function radarHits(){
    if(typeof watch==='undefined'||!watch)return [];
    const out=[];
    for(const [k,w] of Object.entries(watch)){
      const max=Number(w&&w.max)||0;if(!(max>0))continue;
      const c=cards.find(x=>key(x)===k);if(!c)continue;
      const pts=salePoints(c).filter(p=>p.variant==='Base'&&p.currency==='EUR').sort((a,b)=>String(a.date).localeCompare(String(b.date)));
      const last=pts[pts.length-1];if(!last)continue;
      const age=daysSince(last.date);if(age!==null&&age>STALE_DAYS)continue;
      if(last.price<=max)out.push({c,k,max,last});
    }
    return out;
  }
  function radarBoxHTML(hits){
    return '<div class="cv-radar-hits box"><b>🔔 '+hits.length+' carta'+(hits.length>1?'s':'')+' de tu radar se vendi'+(hits.length>1?'eron':'ó')+' a tu precio objetivo o menos</b>'+hits.map(x=>'<button type="button" class="cv-radar-hit" data-key="'+esc(encodeURIComponent(x.k))+'"><span>'+esc(x.c.code+' · '+x.c.name)+'</span><small>Última venta '+money(x.last.price)+' ('+esc(x.last.date||'sin fecha')+') · objetivo '+money(x.max)+'</small></button>').join('')+'<small class="source">Solo ventas cerradas sin graduar de los últimos '+STALE_DAYS+' días. No es una oferta disponible: compruébalo en la tienda.</small></div>';
  }
  function wireHits(root){root.querySelectorAll('.cv-radar-hit').forEach(b=>b.onclick=()=>{document.getElementById('cvRadarBanner')?.remove();openCard(b.dataset.key);window.cardVaultShowCardTab?.('market')})}
  if(typeof window.renderRadar==='function'){
    const baseRR=window.renderRadar;
    window.renderRadar=function(){const r=baseRR.apply(this,arguments);try{const list=document.getElementById('radarList');document.querySelector('.cv-radar-hits')?.remove();const hits=radarHits();if(list&&hits.length){list.insertAdjacentHTML('beforebegin',radarBoxHTML(hits));wireHits(list.parentNode)}}catch(e){console.warn('CardVault: aviso de radar',e)}return r};
  }
  function bannerOnce(){
    const flag='cv:radar-banner:'+activeCollectionId;
    if(sessionStorage.getItem(flag))return;
    const hits=radarHits();if(!hits.length)return;
    sessionStorage.setItem(flag,'1');
    document.getElementById('cvRadarBanner')?.remove();
    document.body.insertAdjacentHTML('beforeend','<div id="cvRadarBanner" class="cv-radar-banner" role="status"><span>🔔 '+hits.length+' carta'+(hits.length>1?'s':'')+' de tu radar a tu precio objetivo o menos</span><button type="button" class="btn" data-go>Ver</button><button type="button" class="cv-radar-x" aria-label="Cerrar aviso" data-x>✕</button></div>');
    const el=document.getElementById('cvRadarBanner');
    el.querySelector('[data-x]').onclick=()=>el.remove();
    el.querySelector('[data-go]').onclick=()=>{el.remove();setActiveView('radar');document.querySelectorAll('.bottom-nav .nav-item').forEach(n=>n.classList.toggle('active',n.dataset.view==='radar'));if(typeof renderRadar==='function')renderRadar()};
  }
  (function waitForPrices(tries){
    if(typeof marketObservationMap!=='undefined'&&Object.keys(marketObservationMap).length){try{bannerOnce()}catch(e){}return}
    if(tries>0)setTimeout(()=>waitForPrices(tries-1),1000);else try{bannerOnce()}catch(e){}
  })(15);

  // Backup: añade los días del archivo que no existan en este dispositivo (nunca borra ni pisa días locales).
  function mergeHistory(src){
    if(!src||typeof src!=='object'||Array.isArray(src))return 0;
    const h=readHistory();let added=0;
    for(const [d,v] of Object.entries(src)){if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||h[d]||!v||!(Number(v.value)>0))continue;h[d]={value:Number(v.value),cost:Number(v.cost)||0,copies:Number(v.copies)||0,valued:Number(v.valued)||0};added++}
    if(added){const days=Object.keys(h).sort();while(days.length>400)delete h[days.shift()];try{localStorage.setItem(VALUE_KEY,JSON.stringify(h))}catch{}}
    return added;
  }
  window.addEventListener('cv:fx',()=>{try{if(document.getElementById('modal')?.classList.contains('show')&&currentCard){const c=cards.find(x=>key(x)===currentCard);if(c&&document.querySelector('#cvPanel-market .cv-ph'))mountCard(c)}}catch(e){}});
  window.cvPriceHistory={salePoints,snapshot,readHistory,mergeHistory,dayChange,radarHits,cmpList,openCmp,estimate,isExcluded,setExcluded,readExcluded,mergeExcluded,saleId,reviewOk,setReviewOk,readReviewOk,mergeReviewOk};
})();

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
  const isGraded=r=>!!String(r.grader||'').trim()||(r.condition&&/psa|bgs|sgc|cgc|graded/i.test(String(r.condition)));

  // Ventas cerradas de una carta: revisadas en la nube + las que el usuario guardó en este dispositivo.
  function salePoints(c){
    const k=key(c);
    const cloud=(typeof marketObservationMap!=='undefined'&&marketObservationMap[k]||[])
      .filter(r=>SOLD.has(r.observation_type)&&r.verification_status==='reviewed'&&!isGraded(r))
      .map(r=>({price:Number(r.price),currency:r.currency||'EUR',date:r.sale_date||'',n:Math.max(1,Number(r.sample_count)||1),variant:String(r.variant||'Base').trim()||'Base',source:r.source_name||'',mine:false}));
    const mine=(typeof personalMarketRefs!=='undefined'?personalMarketRefs:[])
      .filter(r=>r.cardKey===k&&(!r.collectionId||r.collectionId===activeCollectionId)&&SOLD.has(r.observation_type))
      .map(r=>({price:Number(r.price),currency:r.currency||'EUR',date:r.sale_date||'',n:Math.max(1,Number(r.sample_count)||1),variant:String(r.variant||'Base').trim()||'Base',source:r.source_name||'Tu referencia',mine:true}));
    return cloud.concat(mine).filter(p=>p.price>0);
  }

  function lineSVG(pts,w,h,label){
    if(pts.length<2)return '';
    const xs=pts.map(p=>Date.parse(p.date)||0),ys=pts.map(p=>p.v);
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    const px=x=>x1===x0?w/2:8+(x-x0)/(x1-x0)*(w-16),py=y=>y1===y0?h/2:h-8-(y-y0)/(y1-y0)*(h-16);
    const d=pts.map((p,i)=>(i?'L':'M')+px(xs[i]).toFixed(1)+' '+py(p.v).toFixed(1)).join(' ');
    return '<svg class="cv-ph-svg" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(label)+'"><path d="'+d+'" fill="none" stroke="currentColor" stroke-width="2"/>'+pts.map((p,i)=>'<circle cx="'+px(xs[i]).toFixed(1)+'" cy="'+py(p.v).toFixed(1)+'" r="3" fill="currentColor"/>').join('')+'</svg>';
  }

  function cardBlockHTML(c,variant){
    const all=salePoints(c);
    const variants=[...new Set(all.map(p=>p.variant))].sort((a,b)=>a==='Base'?-1:b==='Base'?1:a.localeCompare(b,'es'));
    const v=variants.includes(variant)?variant:(variants[0]||'Base');
    const rows=all.filter(p=>p.variant===v);
    const curCount={};rows.forEach(p=>curCount[p.currency]=(curCount[p.currency]||0)+p.n);
    const cur=Object.keys(curCount).sort((a,b)=>curCount[b]-curCount[a])[0]||'EUR';
    const pts=rows.filter(p=>p.currency===cur).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
    const report='<a class="cv-ph-report" target="_blank" rel="noopener noreferrer" href="'+esc(REPO_ISSUES+'?title='+encodeURIComponent('Error en carta: '+c.section+' · '+c.code+' · '+c.name)+'&body='+encodeURIComponent('Colección: '+((activeCollection()||{}).name||'')+'\nCarta: '+c.section+' · '+c.code+' · '+c.name+'\n\n¿Qué está mal? (nombre, número, variante, foto, precio…)\n\n'))+'">Reportar un error en esta carta</a>';
    const add='<button type="button" class="btn cv-ph-add">＋ Añadir una venta que hayas visto</button>';
    if(!pts.length)return '<section class="cv-ph box" aria-label="Evolución de precio"><h4>Evolución de precio</h4><p class="source">Todavía no hay ventas cerradas registradas de esta carta. CardVault no inventa precios: solo usa ventas revisadas y las que tú añadas.</p><div class="cv-ph-actions">'+add+report+'</div></section>';
    const total=pts.reduce((n,p)=>n+p.n,0),mean=pts.reduce((n,p)=>n+p.price*p.n,0)/total,last=pts[pts.length-1],age=daysSince(last.date);
    const chips=variants.length>1?'<div class="cv-ph-chips" role="group" aria-label="Variante">'+variants.map(x=>'<button type="button" class="cv-ph-chip" aria-pressed="'+(x===v)+'" data-variant="'+esc(x)+'">'+esc(x)+'</button>').join('')+'</div>':'';
    const chart=pts.length>1?lineSVG(pts.map(p=>({date:p.date,v:p.price})),320,90,'Precio de '+c.name+' ('+v+') entre '+pts[0].date+' y '+last.date):'<p class="source">Solo hay una venta: hace falta al menos otra para dibujar la evolución.</p>';
    return '<section class="cv-ph box" aria-label="Evolución de precio"><h4>Evolución de precio · '+esc(v)+'</h4>'+chips+
      '<div class="cv-ph-kpis"><div><small>Última venta</small><b>'+money(last.price,cur)+'</b></div><div><small>Media</small><b>'+money(mean,cur)+'</b></div><div><small>Ventas</small><b>'+total+'</b></div></div>'+
      '<p class="cv-ph-age'+(age!==null&&age>STALE_DAYS?' cv-ph-stale':'')+'">Último dato '+ageText(age)+(last.date?' ('+esc(last.date)+')':'')+(age!==null&&age>STALE_DAYS?' · precio antiguo, compruébalo antes de comprar o vender':'')+'</p>'+
      chart+'<p class="source">Sin graduar. Ventas cerradas revisadas'+(pts.some(p=>p.mine)?' y tus referencias guardadas en este dispositivo':'')+'. Anuncios y estimaciones no cuentan.</p>'+
      '<div class="cv-ph-actions">'+add+report+'</div></section>';
  }

  function mountCard(c,variant){
    const panel=document.getElementById('cvPanel-market');if(!panel)return;
    panel.querySelector('.cv-ph')?.remove();
    panel.insertAdjacentHTML('afterbegin',cardBlockHTML(c,variant));
    const host=panel.querySelector('.cv-ph');
    host.querySelectorAll('.cv-ph-chip').forEach(b=>b.onclick=()=>mountCard(c,b.dataset.variant));
    host.querySelector('.cv-ph-add').onclick=()=>goAddSale(c);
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

  // ---- Valor de la colección a lo largo del tiempo ----
  function readHistory(){try{const h=JSON.parse(localStorage.getItem(VALUE_KEY)||'{}');return h&&typeof h==='object'&&!Array.isArray(h)?h:{}}catch{return {}}}
  function totals(){
    const recs=typeof globalInventoryRecords==='function'?globalInventoryRecords():[];
    let value=0,cost=0,copies=0,valued=0;
    for(const x of recs){const q=Number(x.qty||0);if(x.saleStatus==='Vendida'||!(q>0))continue;copies+=q;cost+=q*Number(x.unitCost||0);const m=Number(x.marketValue||0);if(m>0){value+=q*m;valued+=q}}
    return {value,cost,copies,valued};
  }
  function snapshot(){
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
    summary.insertAdjacentHTML('afterend','<div id="cvValueHistory" class="cv-vh"><b>Evolución del valor</b>'+body+'<small class="source">Calculado con el valor de mercado que has puesto a cada copia. Se guarda solo en este dispositivo.</small></div>');
  }
  if(typeof window.renderCollection==='function'){
    const baseRC=window.renderCollection;
    window.renderCollection=function(){const r=baseRC.apply(this,arguments);try{renderValueHistory()}catch(e){console.warn('CardVault: evolución del valor',e)}return r};
  }
  window.cvPriceHistory={salePoints,snapshot,readHistory};
})();

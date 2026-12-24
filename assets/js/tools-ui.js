// CardVault · Herramientas: calculadora de lotes, calculadora de centrado y checklist en CSV.
// Los valores sugeridos salen solo de datos reales (mediana de ventas registradas o tu propia valoración);
// si no hay dato, la línea queda sin valor y lo rellenas tú.
(function(){
 'use strict';
 const $=id=>document.getElementById(id);
 const LOT_KEY='cv:lot:v1';
 let lot=[];try{lot=JSON.parse(sessionStorage.getItem(LOT_KEY)||'[]');if(!Array.isArray(lot))lot=[]}catch(e){lot=[]}
 const saveLot=()=>{try{sessionStorage.setItem(LOT_KEY,JSON.stringify(lot))}catch(e){}};
 const eur=n=>Number(n||0).toLocaleString('es-ES',{style:'currency',currency:'EUR',maximumFractionDigits:2});
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

 function suggest(line){
  const c=cards.find(x=>key(x)===line.cardKey)&&line.collectionId===activeCollectionId?cards.find(x=>key(x)===line.cardKey):null;
  if(c&&norm(line.variant||'Base')==='base'&&typeof marketStatsFor==='function'){const st=marketStatsFor(c);if(st&&st.currency==='EUR'&&st.median>0)return {value:Math.round(st.median*100)/100,source:'Mediana de '+st.n+' venta(s) registradas'}}
  const state=collectionStateStore?.[line.collectionId];
  const own=(state?.collectionItems||[]).find(x=>x.cardKey===line.cardKey&&norm(x.variant||'Base')===norm(line.variant||'Base')&&Number(x.marketValue)>0);
  if(own)return {value:Number(own.marketValue),source:'Tu valoración de tu copia'};
  return null;
 }

 function renderLot(){
  const host=$('lotLines');if(!host)return;
  host.innerHTML=lot.length?lot.map((l,i)=>`<div class="lot-line" data-i="${i}"><div class="lot-line-head"><b>${esc(l.name)} #${esc(l.code)}</b><button type="button" class="lot-del" data-lot-del="${i}" aria-label="Quitar ${esc(l.name)}">✕</button></div><small>${esc(l.collectionName||'')}</small>
   <div class="lot-line-fields"><label>Paralelo<select class="input" data-lot-variant="${i}"></select></label><label>Copias<input class="input" type="number" min="1" step="1" inputmode="numeric" value="${Number(l.qty)||1}" data-lot-qty="${i}"></label><label>Valor por copia (€)<input class="input" type="number" min="0" step="0.01" inputmode="decimal" value="${l.value!==''&&l.value!=null?l.value:''}" placeholder="Sin dato" data-lot-value="${i}"></label></div>
   <small class="lot-src">${esc(l.source||'Sin dato: escribe tu estimación si la tienes')}</small></div>`).join(''):'<p class="empty">Añade cartas al lote con el buscador.</p>';
  lot.forEach((l,i)=>{
   const sel=host.querySelector(`[data-lot-variant="${i}"]`);
   const card=l.collectionId===activeCollectionId?cards.find(x=>key(x)===l.cardKey):null;
   if(card)populateVariantSelect(sel.id='lotVar'+i,card,l.variant||'Base');else sel.innerHTML=`<option>${esc(l.variant||'Base')}</option>`;
   sel.value=l.variant||'Base';
   sel.addEventListener('change',()=>{l.variant=sel.value;const s=suggest(l);l.value=s?s.value:'';l.source=s?s.source:'';saveLot();renderLot()});
  });
  host.querySelectorAll('[data-lot-qty]').forEach(el=>el.addEventListener('input',()=>{lot[+el.dataset.lotQty].qty=Math.max(1,parseInt(el.value,10)||1);saveLot();renderTotals()}));
  host.querySelectorAll('[data-lot-value]').forEach(el=>el.addEventListener('input',()=>{const l=lot[+el.dataset.lotValue];l.value=el.value===''?'':Math.max(0,Number(el.value)||0);l.source=el.value===''?'':'Tu estimación';saveLot();renderTotals()}));
  host.querySelectorAll('[data-lot-del]').forEach(el=>el.addEventListener('click',()=>{lot.splice(+el.dataset.lotDel,1);saveLot();renderLot()}));
  renderTotals();
 }
 function lotTotals(){
  let total=0,copies=0,missing=0;
  lot.forEach(l=>{const q=Number(l.qty)||1;copies+=q;if(l.value!==''&&l.value!=null&&Number(l.value)>0)total+=q*Number(l.value);else missing+=q});
  return {total,copies,missing};
 }
 function renderTotals(){
  const out=$('lotTotals');if(!out)return;const t=lotTotals();const ask=Number($('lotAsk')?.value||0);
  let verdict='';
  if(ask>0&&t.total>0){const pct=ask/t.total*100;verdict=t.missing?`<p class="lot-verdict">Pagas ${eur(ask)} por ${t.copies} carta(s); solo se conoce el valor de ${t.copies-t.missing} (${eur(t.total)}). Rellena las que faltan para comparar.</p>`:`<p class="lot-verdict ${pct<=100?'cv-pos':'cv-neg'}">Pagas el <b>${pct.toFixed(0)}%</b> del valor · ${pct<=100?'ahorras '+eur(t.total-ask):'pagas '+eur(ask-t.total)+' más'}</p>`}
  out.innerHTML=`<div class="lot-sum"><div><small>Cartas</small><b>${t.copies}</b></div><div><small>Valor conocido</small><b>${t.total>0?eur(t.total):'—'}</b></div><div><small>Sin valor</small><b>${t.missing}</b></div></div>${t.missing&&t.total?'<p class="source">El valor no incluye las '+t.missing+' carta(s) sin dato.</p>':''}${verdict}`;
  const add=$('lotAdd');if(add)add.disabled=!lot.length;
 }
 function searchCards(q){
  const n=norm(q).trim();if(n.length<2)return [];
  const words=n.split(/\s+/);
  return cards.filter(c=>{const hay=norm([c.name,c.team,c.code,'#'+c.code,c.section].join(' '));return words.every(w=>hay.includes(w))}).slice(0,8);
 }
 function renderSearch(){
  const box=$('lotResults');if(!box)return;const res=searchCards($('lotSearch')?.value||'');
  box.innerHTML=res.map(c=>`<button type="button" class="lot-result" data-lot-add="${encKey(key(c))}"><b>${esc(c.name)}</b> <small>#${esc(c.code)} · ${esc(c.section)}</small></button>`).join('');
  box.querySelectorAll('[data-lot-add]').forEach(b=>b.addEventListener('click',()=>{
   const k=decodeURIComponent(b.dataset.lotAdd),c=cards.find(x=>key(x)===k);if(!c)return;
   const l={cardKey:k,name:c.name,code:c.code,collectionId:activeCollectionId,collectionName:activeCollection()?.name||'',variant:'Base',qty:1,value:'',source:''};
   const s=suggest(l);if(s){l.value=s.value;l.source=s.source}
   lot.push(l);saveLot();$('lotSearch').value='';box.innerHTML='';renderLot();
  }));
 }
 async function addLotToCollection(){
  if(!lot.length)return;
  const t=lotTotals(),ask=Number($('lotAsk')?.value||0);
  const allValued=t.missing===0&&t.total>0;
  const costFor=l=>{if(!(ask>0))return 0;if(allValued)return Math.round(ask*Number(l.value)/t.total*100)/100;return Math.round(ask/t.copies*100)/100};
  const how=ask>0?(allValued?'El precio pagado ('+eur(ask)+') se reparte en proporción al valor de cada carta.':'El precio pagado ('+eur(ask)+') se reparte a partes iguales por copia, porque hay cartas sin valor.'):'No has indicado precio pagado: se guardarán con coste 0 €.';
  if(!confirm('Se añadirán '+t.copies+' copia(s) a tu colección.\n'+how+'\n\n¿Continuar?'))return;
  const byCol=new Map();lot.forEach(l=>{if(!byCol.has(l.collectionId))byCol.set(l.collectionId,[]);byCol.get(l.collectionId).push(l)});
  const start=activeCollectionId;let added=0;const failed=[];
  for(const [cid,lines] of byCol){
   if(cid!==activeCollectionId){await switchCollection(cid);if(activeCollectionId!==cid){failed.push(...lines);continue}}
   for(const l of lines){
    const c=cards.find(x=>key(x)===l.cardKey);if(!c){failed.push(l);continue}
    const before=collectionItems.reduce((n,x)=>n+Number(x.qty||0),0);
    const prev=currentCard;currentCard=l.cardKey;populateVariantSelect('ciVariant',c,l.variant||'Base');
    const set=(id,v)=>{const f=$(id);if(f)f.value=v};
    set('ciVariant',l.variant||'Base');set('ciQty',String(Number(l.qty)||1));set('ciUnitCost',String(costFor(l)));set('ciMarketValue',l.value!==''&&Number(l.value)>0&&l.source!=='Tu estimación'?String(l.value):'');set('ciCondition','Raw / sin graduar');set('ciSaleStatus','En colección');set('ciDate',new Date().toISOString().slice(0,10));set('ciNotes','Lote calculado en Herramientas');set('ciSerialNumbers','');
    addCollectionItem();currentCard=prev;
    if(collectionItems.reduce((n,x)=>n+Number(x.qty||0),0)>before)added++;else failed.push(l);
   }
  }
  if(activeCollectionId!==start)await switchCollection(start);
  if(typeof setActiveView==='function')setActiveView('tools');
  const done=lot.filter(l=>!failed.includes(l));lot=failed;saveLot();renderLot();
  alert(added?'Añadidas '+done.length+' línea(s) del lote a tu colección.'+(failed.length?' '+failed.length+' no se pudieron añadir y siguen en el lote.':''):'No se ha añadido nada.');
 }

 // Centrado: límites publicados por PSA (grading standards). Frontal / trasera, peor eje.
 const PSA=[[10,55,75,'GEM MT 10'],[9,60,90,'MINT 9'],[8,65,90,'NM-MT 8'],[7,70,90,'NM 7'],[6,80,90,'EX-MT 6'],[5,85,90,'EX 5'],[4,85,90,'VG-EX 4'],[3,90,90,'VG 3']];
 function ratio(a,b){a=Number(a);b=Number(b);if(!(a>=0)||!(b>=0)||a+b<=0)return null;const big=Math.max(a,b)/(a+b)*100;return big}
 function renderCentering(){
  const v=id=>$(id)?.value;
  const fH=ratio(v('ctFL'),v('ctFR')),fV=ratio(v('ctFT'),v('ctFB')),bH=ratio(v('ctBL'),v('ctBR')),bV=ratio(v('ctBT'),v('ctBB'));
  const out=$('ctResult');if(!out)return;
  if(fH==null&&fV==null){out.innerHTML='<p class="source">Mide los cuatro bordes de la cara frontal (en mm o en píxeles de una foto recta). La trasera es opcional.</p>';return}
  const front=Math.max(fH??0,fV??0),back=Math.max(bH??0,bV??0),hasBack=bH!=null||bV!=null;
  const fmt=x=>x==null?'—':Math.round(x)+'/'+Math.round(100-x);
  const best=PSA.find(([,f,b])=>front<=f+1e-9&&(!hasBack||back<=b+1e-9));
  out.innerHTML=`<div class="lot-sum"><div><small>Frontal I/D</small><b>${fmt(fH)}</b></div><div><small>Frontal Arr/Ab</small><b>${fmt(fV)}</b></div><div><small>Trasera</small><b>${hasBack?fmt(back):'—'}</b></div></div>
  <p class="lot-verdict ${best&&best[0]>=9?'cv-pos':'cv-neg'}">${best?'Por centrado, como máximo <b>PSA '+best[0]+'</b> ('+best[3]+').':'Centrado peor que 90/10: por debajo de PSA 3.'}</p>
  <p class="source">Solo mide el centrado: esquinas, bordes y superficie también cuentan. Límites según los estándares publicados por PSA (frontal 55/45 para un 10; trasera 75/25). Comprueba la tabla oficial en psacard.com.</p>`;
 }

 function exportChecklistCSV(){
  const owned=new Map();(collectionItems||[]).filter(x=>x.saleStatus!=='Vendida').forEach(x=>{const r=owned.get(x.cardKey)||{q:0,v:new Set()};r.q+=Number(x.qty||0);r.v.add(x.variant||'Base');owned.set(x.cardKey,r)});
  const q=s=>'"'+String(s??'').replace(/"/g,'""')+'"';
  const rows=[['Sección','Número','Jugador','Equipo','RC','Copias','Paralelos que tengo','Estado'].map(q).join(',')];
  (typeof checklistOrder==='function'?checklistOrder(cards):cards).forEach(c=>{const o=owned.get(key(c));rows.push([c.section,c.code,c.name,c.team,c.rookie?'RC':'',o?o.q:0,o?[...o.v].join(' | '):'',o?'Tengo':'Falta'].map(q).join(','))});
  const name=(activeCollection()?.name||'checklist').replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'');
  const blob=new Blob(['\ufeff'+rows.join('\r\n')],{type:'text/csv;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='checklist-'+name+'.csv';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);
  const have=cards.filter(c=>owned.has(key(c))).length;const st=$('ckStatus');if(st)st.textContent='Descargado: '+cards.length+' cartas · tienes '+have+' · faltan '+(cards.length-have)+'.';
 }

 function render(){
  const host=$('toolsView');if(!host)return;
  if(!host.dataset.ready){
   host.dataset.ready='1';
   host.innerHTML=`<div class="box"><h3>Herramientas</h3><p class="source">Calcula lo que vale un lote, mide el centrado antes de graduar y descarga el checklist con lo que te falta.</p>
   <details class="tool-card" open><summary><b>Calculadora de lotes</b><small>¿Merece la pena ese lote?</small></summary>
    <p class="source">Busca en la colección activa (<span id="lotCol"></span>). El valor sale de las ventas registradas o de tu propia valoración; si no hay dato, escribe tu estimación.</p>
    <input id="lotSearch" class="input" placeholder="Jugador, número o equipo…" autocomplete="off"><div id="lotResults" class="lot-results"></div>
    <div id="lotLines"></div>
    <label class="lot-ask">Precio que piden / que pagas por el lote (€)<input id="lotAsk" class="input" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0,00"></label>
    <div id="lotTotals"></div>
    <div class="btn-row"><button type="button" class="btn primary" id="lotAdd">Añadir el lote a mi colección</button><button type="button" class="btn" id="lotClear">Vaciar lote</button></div>
   </details>
   <details class="tool-card"><summary><b>Calculadora de centrado</b><small>Antes de mandar a PSA</small></summary>
    <p class="source">Mide el ancho de cada borde (mm, o píxeles en una foto recta).</p>
    <div class="ct-grid"><b>Frontal</b><label>Izquierda<input id="ctFL" class="input" type="number" min="0" step="0.1" inputmode="decimal"></label><label>Derecha<input id="ctFR" class="input" type="number" min="0" step="0.1" inputmode="decimal"></label><label>Arriba<input id="ctFT" class="input" type="number" min="0" step="0.1" inputmode="decimal"></label><label>Abajo<input id="ctFB" class="input" type="number" min="0" step="0.1" inputmode="decimal"></label>
    <b>Trasera (opcional)</b><label>Izquierda<input id="ctBL" class="input" type="number" min="0" step="0.1" inputmode="decimal"></label><label>Derecha<input id="ctBR" class="input" type="number" min="0" step="0.1" inputmode="decimal"></label><label>Arriba<input id="ctBT" class="input" type="number" min="0" step="0.1" inputmode="decimal"></label><label>Abajo<input id="ctBB" class="input" type="number" min="0" step="0.1" inputmode="decimal"></label></div>
    <div id="ctResult"></div>
   </details>
   <details class="tool-card"><summary><b>Checklist en CSV</b><small>Para imprimir o llevar a un evento</small></summary>
    <p class="source">Descarga el checklist de la colección activa con tus copias, tus paralelos y lo que te falta. Se abre en Excel o Google Sheets.</p>
    <button type="button" class="btn" id="ckDownload">Descargar checklist</button><p id="ckStatus" class="source"></p>
   </details></div>`;
   $('lotSearch').addEventListener('input',renderSearch);
   $('lotAsk').addEventListener('input',renderTotals);
   $('lotAdd').addEventListener('click',()=>addLotToCollection().catch(e=>alert('No se ha añadido nada: '+e.message)));
   $('lotClear').addEventListener('click',()=>{if(lot.length&&!confirm('¿Vaciar el lote?'))return;lot=[];saveLot();renderLot()});
   host.querySelectorAll('.ct-grid input').forEach(i=>i.addEventListener('input',renderCentering));
   $('ckDownload').addEventListener('click',exportChecklistCSV);
  }
  $('lotCol').textContent=activeCollection()?.name||'';
  renderLot();renderCentering();
 }
 window.cvTools={render,exportChecklistCSV,lot:()=>lot};
})();

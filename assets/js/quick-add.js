// CardVault · añadir una copia directamente desde el checklist (botón «+» de cada carta).
// Usa el mismo registro que la ficha (addCollectionItem): mismas validaciones y mismo formato de datos.
(function(){
 'use strict';
 let sheet=null,cardKeyOpen=null;
 const $=id=>document.getElementById(id);
 function ensure(){
  if(sheet)return sheet;
  sheet=document.createElement('div');sheet.id='cvQuickAdd';sheet.className='cv-sheet';sheet.hidden=true;sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');sheet.setAttribute('aria-labelledby','qaTitle');
  sheet.addEventListener('click',e=>{if(e.target===sheet||e.target.closest('[data-qa-close]'))close()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sheet&&!sheet.hidden)close()});
  document.body.appendChild(sheet);return sheet;
 }
 function close(){if(!sheet)return;sheet.hidden=true;document.body.classList.remove('cv-sheet-open');cardKeyOpen=null}
 function open(enc){
  const k=decodeURIComponent(String(enc||''));const c=cards.find(x=>key(x)===k);if(!c)return;
  cardKeyOpen=k;const el=ensure();const img=cardImage(c);
  el.innerHTML=`<div class="cv-sheet-panel qa-panel"><div class="cv-sheet-head">${img?`<img src="${esc(img)}" alt="">`:`<span class="cv-tile-noimg">${esc(c.code)}</span>`}<div><b id="qaTitle">Añadir ${esc(c.name)}</b><small>#${esc(c.code)} · ${esc(c.section)}</small><small>${esc(activeCollection()?.name||'')}</small></div><button type="button" class="cv-close" data-qa-close aria-label="Cerrar">✕</button></div>
  <div class="qa-fields"><label>Paralelo<select id="qaVariant" class="input"></select></label>
  <div class="qa-row"><label>Copias<input id="qaQty" class="input" type="number" min="1" step="1" value="1" inputmode="numeric"></label><label>Pagado por copia (€)<input id="qaCost" class="input" type="number" min="0" step="0.01" inputmode="decimal" placeholder="Opcional"></label></div>
  <label>Origen<select id="qaOrigin" class="input"><option value="">Sin indicar</option><option>Compra</option><option>Sobre</option><option>Caja</option><option>Intercambio</option><option>Regalo</option><option>Otro</option></select></label>
  <label>Numeración (opcional)<input id="qaSerial" class="input" placeholder="Ej.: 76/150"></label></div>
  <button type="button" class="btn primary qa-save" data-qa-save>Añadir a mi colección</button>
  <button type="button" class="btn qa-more" data-qa-more>Más opciones (estado, fecha, notas…)</button></div>`;
  populateVariantSelect('qaVariant',c,'Base');
  const sel=$('qaVariant');if(sel&&[...sel.options].some(o=>o.value==='Base'))sel.value='Base';
  el.querySelector('[data-qa-save]').addEventListener('click',save);
  el.querySelector('[data-qa-more]').addEventListener('click',()=>{close();openCard(encKey(k))});
  el.hidden=false;document.body.classList.add('cv-sheet-open');
 }
 function copies(){return collectionItems.reduce((n,x)=>n+Number(x.qty||0),0)}
 function save(){
  const k=cardKeyOpen;const c=cards.find(x=>key(x)===k);if(!c)return;
  const variant=$('qaVariant')?.value||'Base',qty=Math.max(1,parseInt($('qaQty')?.value||'1',10)||1),cost=$('qaCost')?.value||'',serial=$('qaSerial')?.value||'';
  const prevCard=currentCard;currentCard=k;
  populateVariantSelect('ciVariant',c,variant);
  const set=(id,v)=>{const f=$(id);if(f)f.value=v};
  set('ciVariant',variant);set('ciQty',String(qty));set('ciUnitCost',cost);set('ciMarketValue','');set('ciCondition','Raw / sin graduar');set('ciSaleStatus','En colección');set('ciDate',new Date().toISOString().slice(0,10));set('ciNotes','');set('ciSerialNumbers',serial);set('ciOrigin',$('qaOrigin')?.value||'');
  const before=copies();
  addCollectionItem();
  const added=copies()-before;
  if(!document.getElementById('modal')?.classList.contains('show'))currentCard=prevCard;
  if(added>0){close();toast('✓ Añadida: '+c.name+' · '+variant+(added>1?' ×'+added:''))}
 }
 function toast(msg){let t=$('cvToast');if(!t){t=document.createElement('div');t.id='cvToast';t.className='cv-toast';t.setAttribute('role','status');document.body.appendChild(t)}t.textContent=msg;t.classList.add('show');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('show'),2600)}
 window.cvQuickAdd={open,close};
})();

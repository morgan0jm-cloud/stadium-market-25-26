// CardVault · Selector de colección: buscador y lista agrupada por temporada y marca, sin colecciones vacías.
// El <select id="collectionSelect"> sigue existiendo (accesible y usado por el resto del código); este botón lo sustituye a la vista.
(function(){
 'use strict';
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const visible=()=>(collectionCatalog||[]).filter(c=>c.cardTotal!==0||c.id===activeCollectionId);
 const label=c=>String(c.name||'').replace(/^\d{4}(\/\d{2})?\s*/,'')||c.name;
 function groups(list){
  const m=new Map();
  list.forEach(c=>{const k=(c.season||'Sin temporada')+' · '+(c.brand||'Topps');if(!m.has(k))m.set(k,{season:c.season||'',brand:c.brand||'Topps',items:[]});m.get(k).items.push(c)});
  return [...m.values()].sort((a,b)=>String(b.season).localeCompare(String(a.season))||a.brand.localeCompare(b.brand));
 }
 function fillSelect(){
  const sel=document.getElementById('collectionSelect');if(!sel)return;
  sel.innerHTML=groups(visible()).map(g=>`<optgroup label="${esc(g.season+' · '+g.brand)}">${g.items.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</optgroup>`).join('');
  sel.value=activeCollectionId;
 }
 function render(){
  fillSelect();
  const sel=document.getElementById('collectionSelect');if(!sel)return;
  sel.classList.add('cv-visually-hidden');sel.tabIndex=-1;sel.setAttribute('aria-hidden','true');
  let btn=document.getElementById('cvColPickerBtn');
  if(!btn){btn=document.createElement('button');btn.type='button';btn.id='cvColPickerBtn';btn.className='btn cv-colpick-btn';btn.setAttribute('aria-haspopup','dialog');btn.addEventListener('click',open);sel.insertAdjacentElement('afterend',btn)}
  const c=activeCollection();btn.innerHTML=`<span class="cv-colpick-season">${esc(c?.season||'')}</span><span class="cv-colpick-name">${esc(label(c||{}))}</span><span aria-hidden="true">▾</span>`;
  btn.setAttribute('aria-label','Colección activa: '+(c?.name||'')+'. Cambiar de colección');
 }
 function listHTML(q){
  const n=norm(q).trim(),words=n?n.split(/\s+/):[];
  const list=visible().filter(c=>{const hay=norm([c.name,c.season,c.brand,c.product_line,c.region].join(' '));return words.every(w=>hay.includes(w))});
  if(!list.length)return '<p class="empty">No hay colecciones con esa búsqueda.</p>';
  return groups(list).map(g=>`<section class="cv-colpick-group"><h4>${esc(g.season)} · ${esc(g.brand)} <small>${g.items.length}</small></h4>${g.items.map(c=>`<button type="button" class="cv-colpick-item${c.id===activeCollectionId?' on':''}" data-colpick="${esc(c.id)}"${c.id===activeCollectionId?' aria-current="true"':''}><span>${esc(label(c))}</span>${Number.isFinite(c.cardTotal)?`<small>${c.cardTotal.toLocaleString('es-ES')} cartas</small>`:''}</button>`).join('')}</section>`).join('');
 }
 function open(){
 document.body.classList.add('cv-sheet-open');
  let el=document.getElementById('cvColPicker');
  if(!el){el=document.createElement('div');el.id='cvColPicker';el.className='cv-sheet';el.innerHTML=`<div class="cv-sheet-panel cv-colpick" role="dialog" aria-modal="true" aria-labelledby="cvColPickTitle"><div class="cv-colpick-head"><b id="cvColPickTitle">Elegir colección</b><button type="button" class="btn" data-colpick-close aria-label="Cerrar">✕</button></div><input id="cvColPickSearch" class="input" type="search" placeholder="Buscar: temporada, producto, Chrome, Merlin…" autocomplete="off"><div id="cvColPickList" class="cv-colpick-list"></div></div>`;document.body.appendChild(el);
   el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-colpick-close]'))close();const b=e.target.closest('[data-colpick]');if(b)choose(b.getAttribute('data-colpick'))});
   el.querySelector('#cvColPickSearch').addEventListener('input',e=>{el.querySelector('#cvColPickList').innerHTML=listHTML(e.target.value)});
   document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!el.hidden)close()});
  }
  el.hidden=false;const input=el.querySelector('#cvColPickSearch');input.value='';el.querySelector('#cvColPickList').innerHTML=listHTML('');
  setTimeout(()=>{input.focus({preventScroll:true});el.querySelector('.cv-colpick-item.on')?.scrollIntoView({block:'center'})},30);
 }
 function close(){document.body.classList.remove('cv-sheet-open');const el=document.getElementById('cvColPicker');if(el)el.hidden=true;document.getElementById('cvColPickerBtn')?.focus({preventScroll:true})}
 async function choose(id){close();if(id===activeCollectionId)return;await switchCollection(id);render()}
 window.cvCollectionPicker={render,open,close,visible};
 try{if(Array.isArray(collectionCatalog)&&collectionCatalog.length)render()}catch(e){}
})();

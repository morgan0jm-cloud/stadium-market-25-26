// CardVault · Cola de revisión (vista Registros).
// Ventas de la nube pendientes de revisar que no cuentan en ningún valor
// hasta que decides: «Contar para mí» (solo en tus datos) o «Descartar». Nada se cambia en la base común.
(function(){
 'use strict';
 const SOLD=new Set(['sold_comp','sold_comp_summary']);
 const PH=()=>window.cvPriceHistory;
 function items(){
  const ph=PH();if(!ph)return [];
  const byKey=new Map(cards.map(c=>[key(c),c]));
  const cloud=Object.entries(marketObservationMap||{}).flatMap(([k,rows])=>rows.map(r=>({k,r,mine:false})))
   .filter(({r})=>SOLD.has(r.observation_type)&&r.verification_status!=='reviewed');
  const mine=[];
  return cloud.concat(mine).map(x=>{const id=ph.saleId(x.r);return {...x,id,c:byKey.get(x.k),ok:x.mine?!!x.r.confirmed:ph.reviewOk(x.r),no:ph.isExcluded(x.r)}}).filter(x=>x.c);
 }
 function render(){
  const view=document.getElementById('marketView');if(!view)return;
  let box=document.getElementById('cvReviewQueue');
  if(!box){box=document.createElement('div');box.id='cvReviewQueue';box.className='box cv-review';const head=view.querySelector('.market-view-heading-box');head?head.insertAdjacentElement('afterend',box):view.prepend(box)}
  const all=items(),todo=all.filter(x=>!x.ok&&!x.no),done=all.length-todo.length;
  if(!all.length){box.hidden=true;return}
  const wasOpen=!!box.querySelector('details[open]');
  box.hidden=false;
  const money=(p,cur)=>{try{return Number(p).toLocaleString('es-ES',{style:'currency',currency:/^[A-Z]{3}$/.test(cur)?cur:'EUR'})}catch(e){return p+' '+cur}};
  const row=x=>{const r=x.r;const [sec,code,name]=x.k.split('|');const rep='https://github.com/morgan0jm-cloud/stadium-market-25-26/issues/new?title='+encodeURIComponent('Revisar venta: '+code+' · '+name)+'&body='+encodeURIComponent('Carta: '+sec+' · '+code+' · '+name+'\nVariante: '+(r.variant||'Base')+'\nVenta: '+(r.sale_date||'')+' · '+r.price+' '+r.currency+' · '+(r.source_name||'')+(r.source_url?'\n'+r.source_url:'')+'\n\n¿Es correcta? (paralelo, número, pagada…)\n');
   return `<div class="cv-review-item${x.ok?' ok':x.no?' no':''}" data-review="${esc(x.id)}"><div><b>${esc(name)} #${esc(code)}</b> <small>${esc(r.variant||'Base')}</small><small>${esc(r.sale_date||'Fecha no indicada')} · ${esc(r.source_name||(x.mine?'Guardada automáticamente':'Fuente'))}${x.mine?' · tuya':' · pendiente en CardVault'}</small></div><strong>${money(r.price,String(r.currency||'').toUpperCase())}</strong><div class="cv-review-act">${x.ok||x.no?`<span class="source">${x.ok?'Cuenta para ti':'Descartada'}</span><button type="button" class="btn" data-review-undo>Deshacer</button>`:`<button type="button" class="btn primary" data-review-ok>Contar para mí</button><button type="button" class="btn" data-review-no>Descartar</button>`}${r.source_url&&/^https?:\/\//i.test(r.source_url)?`<a href="${esc(r.source_url)}" target="_blank" rel="noopener noreferrer">Ver ↗</a>`:''}${x.mine?'':`<a href="${esc(rep)}" target="_blank" rel="noopener noreferrer">Reportar</a>`}</div></div>`};
  box.innerHTML=`<details${todo.length||wasOpen?' open':''}><summary><b>Cola de revisión</b> <small>${todo.length} por revisar${done?' · '+done+' revisada'+(done===1?'':'s'):''}</small></summary><p class="source">Ventas que todavía no cuentan en ningún valor: comprueba que son de esta carta y este paralelo, y que se pagaron. «Contar para mí» solo cambia tus datos; la base común de CardVault no se toca.</p>${todo.concat(all.filter(x=>x.ok||x.no)).map(row).join('')}</details>`;
  box.querySelectorAll('[data-review]').forEach(el=>{const x=all.find(i=>i.id===el.dataset.review);if(!x)return;
   el.querySelector('[data-review-ok]')?.addEventListener('click',()=>{if(x.mine){x.r.confirmed=true;localStorage.setItem('cardvault_personal_market_refs',JSON.stringify(personalMarketRefs));PH().setExcluded(x.id,false)}else PH().setReviewOk(x.id,true);after()});
   el.querySelector('[data-review-no]')?.addEventListener('click',()=>{PH().setExcluded(x.id,true,'revision');after()});
   el.querySelector('[data-review-undo]')?.addEventListener('click',()=>{if(x.mine){delete x.r.confirmed;localStorage.setItem('cardvault_personal_market_refs',JSON.stringify(personalMarketRefs))}PH().setReviewOk(x.id,false);PH().setExcluded(x.id,false);after()});
  });
 }
 function after(){try{renderMarket()}catch(e){render()}try{if(typeof renderCollection==='function')renderCollection()}catch(e){}}
 window.cvReviewQueue={render,items};
})();

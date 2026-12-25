// CardVault · «La busco»: marca una carta con un toque desde la ficha. Usa el radar (watch) de la colección
// activa, así que se guarda, se copia en el backup y en la nube igual que el resto del radar.
(function(){
 'use strict';
 function is(k){return !!(typeof watch!=='undefined'&&watch[k])}
 function toggle(k){
  if(!k||typeof watch==='undefined')return;
  if(is(k)){const w=watch[k]||{};if((Number(w.max)>0||Number(w.offer)>0)&&!confirm('Esta carta tiene un precio objetivo en el radar ('+(Number(w.max)||0)+' €). ¿Dejar de buscarla?'))return;delete watch[k]}
  else watch[k]={max:0,offer:0,wanted:true,since:new Date().toISOString().slice(0,10)};
  persist();
  try{if(typeof renderRadar==='function')renderRadar()}catch(e){}
  try{render()}catch(e){}
  paint();
 }
 function paint(){
  const meta=document.getElementById('modalMeta');if(!meta||typeof currentCard==='undefined'||!currentCard)return;
  let b=document.getElementById('cvWantBtn');
  if(!b){b=document.createElement('button');b.type='button';b.id='cvWantBtn';b.className='btn cv-want-btn';b.addEventListener('click',()=>toggle(currentCard));meta.insertAdjacentElement('afterend',b)}
  const on=is(currentCard);b.setAttribute('aria-pressed',String(on));b.classList.toggle('on',on);
  b.textContent=on?'✓ La busco · en tu radar':'🔍 La busco';
 }
 const orig=window.openCard;
 if(typeof orig==='function'){window.openCard=function(){const r=orig.apply(this,arguments);try{paint()}catch(e){}return r}}
 window.cvWanted={is,toggle,paint};
})();

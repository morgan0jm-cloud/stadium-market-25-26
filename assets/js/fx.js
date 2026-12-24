// CardVault · Cambio de moneda del día (BCE vía Frankfurter: gratis, sin clave). Solo se envían códigos de moneda.
// Si no hay cambio disponible, no se convierte nada: las ventas en otra moneda se muestran aparte y no cuentan.
(function(){
 'use strict';
 const KEY='cardvault_fx_v1';
 let fx=null;try{fx=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){fx=null}
 const today=()=>new Date().toISOString().slice(0,10);
 function rate(cur){cur=String(cur||'').toUpperCase();if(cur==='EUR')return 1;const r=fx&&fx.rates&&Number(fx.rates[cur]);return r>0?r:null}
 function toEUR(price,cur){const r=rate(cur);return r?Number(price)/r:null}
 async function refresh(){
  if(fx&&fx.fetched===today())return fx;
  try{const r=await fetch('https://api.frankfurter.dev/v1/latest?base=EUR',{cache:'no-store'});if(!r.ok)throw new Error('HTTP '+r.status);const d=await r.json();if(!d||typeof d.rates!=='object')throw new Error('sin datos');fx={date:d.date,rates:d.rates,fetched:today()};try{localStorage.setItem(KEY,JSON.stringify(fx))}catch(e){}window.dispatchEvent(new Event('cv:fx'))}catch(e){}
  return fx;
 }
 window.cvFx={rate,toEUR,refresh,get date(){return fx?.date||null},set(v){fx=v}};
 refresh();
})();

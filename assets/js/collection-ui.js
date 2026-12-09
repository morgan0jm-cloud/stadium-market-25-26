// CardVault · Mi colección: comportamiento de la interfaz (inspirado en Siesta TCG, del mismo autor).
// - Buscador siempre visible y botón «Filtros (n)» que despliega el resto.
// - Filtros, orden, búsqueda y posición se recuerdan mientras la app está abierta.
// - Aviso amable cuando hay cambios sin copia de seguridad.
(function(){
 'use strict';
 const $=id=>document.getElementById(id);
 const FIELDS=['collectionSearch','collectionSort','collectionProductFilter','collectionCondition','collectionStatus','collectionSection'];
 const SKEY='cv:filters',SCROLL='cv:scroll';
 const ss={get(k){try{return sessionStorage.getItem(k)}catch(e){return null}},set(k,v){try{sessionStorage.setItem(k,v)}catch(e){}}};

 function saveFilters(){const v={};FIELDS.forEach(id=>{const el=$(id);if(el)v[id]=el.value});ss.set(SKEY,JSON.stringify(v))}
 function restoreFilters(){
  let v=null;try{v=JSON.parse(ss.get(SKEY)||'null')}catch(e){}
  if(!v)return;
  FIELDS.forEach(id=>{const el=$(id);if(!el||v[id]==null)return;
   if(el.tagName==='SELECT'&&![...el.options].some(o=>o.value===v[id])){
    // Las opciones de colección y sección se rellenan al cargar: se añade la opción para no perder el filtro.
    if(!v[id])return;el.add(new Option(v[id],v[id]));
   }
   el.value=v[id];
  });
 }

 function setFiltersOpen(open){const d=$('collectionFilters'),b=$('cvFiltersToggle');if(d)d.open=open;if(b)b.setAttribute('aria-expanded',String(open))}

 function renderBackupNag(){
  const host=$('cvBackupNag');const safety=window.CardVaultSafety;if(!host||!safety)return;
  if(!safety.storageWritable()){host.hidden=false;host.className='cv-nag cv-nag-alert';host.setAttribute('role','alert');host.innerHTML='<span>Este navegador no deja guardar datos: lo que apuntes se perderá al cerrar. Abre la web en Chrome normal (no en modo incógnito) o instala la app.</span>';return}
  const st=safety.backupStatus();
  if(!st.needed){host.hidden=true;host.innerHTML='';return}
  host.hidden=false;host.className='cv-nag';host.setAttribute('role','note');
  host.innerHTML='<span>'+(st.last?'Tienes cambios sin copia desde el '+new Date(st.last.at).toLocaleDateString('es-ES')+'.':'Aún no has guardado ninguna copia de tu colección.')+' Guárdala por si cambias de móvil.</span><button type="button" class="cv-btn" data-cv-backup>Guardar copia</button>';
  host.querySelector('[data-cv-backup]').addEventListener('click',()=>{try{exportJSON()}catch(e){alert('No se pudo crear la copia: '+e.message)}renderBackupNag()});
 }
 window.renderCardVaultBackupNag=renderBackupNag;

 function init(){
  restoreFilters();
  $('cvFiltersToggle')?.addEventListener('click',()=>setFiltersOpen(!$('collectionFilters')?.open));
  $('collectionFilters')?.addEventListener('toggle',()=>$('cvFiltersToggle')?.setAttribute('aria-expanded',String(!!$('collectionFilters')?.open)));
  $('cvFiltersDone')?.addEventListener('click',()=>{setFiltersOpen(false);$('collectionList')?.scrollIntoView({block:'start',behavior:'smooth'})});
  FIELDS.forEach(id=>{const el=$(id);el?.addEventListener('input',saveFilters);el?.addEventListener('change',saveFilters)});
  $('collectionActiveChips')?.addEventListener('click',()=>setTimeout(saveFilters,0));
  let t;window.addEventListener('scroll',()=>{if($('collectionView')?.classList.contains('hide'))return;clearTimeout(t);t=setTimeout(()=>ss.set(SCROLL,String(Math.round(window.scrollY))),150)},{passive:true});
  // Volver a la posición al regresar a Mi colección dentro de la misma sesión.
  if(typeof window.setActiveView==='function'){
   const original=window.setActiveView;
   window.setActiveView=function(view){const r=original.apply(this,arguments);if(view==='collection'){renderBackupNag();const y=Number(ss.get(SCROLL))||0;if(y>0)requestAnimationFrame(()=>window.scrollTo(0,y))}return r};
  }
  try{renderCollection()}catch(e){}
  renderBackupNag();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

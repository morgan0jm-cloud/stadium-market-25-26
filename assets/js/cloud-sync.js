
(function(){
 const URL='https://brxjcglpfqmapoeibaed.supabase.co';
 const KEY='sb_publishable_gf7WKPac1eYX4p6c28ov3g_bLnVzHyG';
 const status=document.getElementById('cloudStatus'),message=document.getElementById('cloudMessage');
 const login=document.getElementById('cloudLogin'),logout=document.getElementById('cloudLogout'),save=document.getElementById('cloudSave'),load=document.getElementById('cloudLoad'),email=document.getElementById('cloudEmail');
 if(!window.supabase||!window.supabase.createClient){message.textContent='No se ha podido cargar el módulo de sincronización. Tus datos locales siguen intactos.';return}
 const client=window.supabase.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 let currentUser=null,cloudSyncTimer=null,cloudSyncBusy=false,cloudSyncPending=false,cloudVersion=null,cloudSyncEnabled=localStorage.getItem('cardvault_cloud_autosync_v1')==='1';window.stadiumMarketSupabase=client;window.getStadiumMarketCurrentUser=()=>currentUser;
 const KNOWN='cardvault_cloud_known_version_v1';function knownVersion(){try{return localStorage.getItem(KNOWN)||null}catch(e){return null}}function setKnown(v){cloudVersion=v||null;try{v?localStorage.setItem(KNOWN,v):localStorage.removeItem(KNOWN)}catch(e){}}
 function sameStamp(a,b){const x=Date.parse(a),y=Date.parse(b);return Number.isFinite(x)&&Number.isFinite(y)?x===y:String(a)===String(b)}
 async function autoCloudSync(){
  if(!currentUser||!cloudSyncEnabled||cloudSyncBusy)return;
  cloudSyncBusy=true;
  try{
    const table=client.schema('stadium_market').from('user_state');
    const {data,error}=await table.select('updated_at').eq('user_id',currentUser.id).maybeSingle();
    if(error)throw error;
    if(data&&cloudVersion&&!sameStamp(data.updated_at,cloudVersion)){
      cloudSyncEnabled=false;localStorage.removeItem('cardvault_cloud_autosync_v1');buttons();
      say('Sincronización automática pausada: la copia en la nube cambió desde otro dispositivo. Revisa antes de guardar para no sobrescribir datos.');
      return;
    }
    if(data&&!cloudVersion){cloudSyncEnabled=false;localStorage.removeItem('cardvault_cloud_autosync_v1');buttons();say('Sincronización automática pausada: en la nube hay una copia que este dispositivo todavía no ha descargado. Restáurala o guarda manualmente para elegir cuál conservar.');return}
    const stamp=new Date().toISOString();
    if(data){
      // Escritura condicional: solo actualiza si la copia remota sigue siendo la versión conocida (evita carreras entre dispositivos).
      const {data:updated,error:writeError}=await table.update({payload:snapshot(),updated_at:stamp}).eq('user_id',currentUser.id).eq('updated_at',data.updated_at).select('updated_at');
      if(writeError)throw writeError;
      if(!updated||!updated.length){cloudSyncEnabled=false;localStorage.removeItem('cardvault_cloud_autosync_v1');buttons();say('Sincronización automática pausada: otro dispositivo guardó una copia a la vez. Revisa antes de guardar.');return}
      setKnown(updated[0].updated_at);
    }else{
      const {data:inserted,error:writeError}=await table.insert({user_id:currentUser.id,payload:snapshot(),updated_at:stamp}).select('updated_at');
      if(writeError)throw writeError;
      setKnown(inserted?.[0]?.updated_at||stamp);
    }
    window.CardVaultSafety?.markBackup?.('nube');
    say('Copia de seguridad sincronizada automáticamente · '+new Date(stamp).toLocaleTimeString('es-ES'));
  }catch(e){say('Aviso de copia automática: '+e.message)}
  finally{cloudSyncBusy=false;if(cloudSyncPending){cloudSyncPending=false;window.scheduleCardVaultCloudSync()}}
}
window.scheduleCardVaultCloudSync=()=>{
  if(!currentUser||!cloudSyncEnabled)return;
  cloudSyncPending=true;clearTimeout(cloudSyncTimer);
  cloudSyncTimer=setTimeout(()=>{cloudSyncPending=false;autoCloudSync()},1800);
};
 function say(t){message.textContent=t;syncAlert(t)}
 function syncAlert(t){if(typeof cvNotice!=='function')return;const problem=/pausada|Aviso de copia automática|Error al/i.test(t);if(!problem){cvNotice('cvSyncAlert');return}cvNotice('cvSyncAlert','Copia en la nube: revisa la sincronización',t,[{label:'Abrir Datos',run:()=>{cvNotice('cvSyncAlert');if(typeof setActiveView==='function')setActiveView('data');document.getElementById('cloudMessage')?.scrollIntoView?.({block:'center'})}},{label:'Cerrar',run:()=>cvNotice('cvSyncAlert')}])}
 function buttons(){const ok=!!currentUser;status.value=ok?'Conectado: '+(currentUser.email||'cuenta privada'):'No conectado';login.style.display=ok?'none':'inline-block';logout.style.display=ok?'inline-block':'none';save.disabled=load.disabled=!ok;save.textContent=cloudSyncEnabled?'Guardar copia · auto activa':'Guardar copia y activar auto'}
 function snapshot(){saveCollectionState();return {version:4,app:'CardVault',activeCollectionId,collectionStateStore,prices,favs,sales,watch,collectionItems,personalMarketRefs,gradedMarketRefs,valueHistory:window.cvPriceHistory?.readHistory?.()||{},excludedSales:window.cvPriceHistory?.readExcluded?.()||{},reviewOk:window.cvPriceHistory?.readReviewOk?.()||{},exported_at:new Date().toISOString()}}
 async function refresh(){const {data,error}=await client.auth.getSession();if(error)throw error;currentUser=data.session?.user||null;if(currentUser){const {data:cloud,error:cloudError}=await client.schema('stadium_market').from('user_state').select('updated_at').eq('user_id',currentUser.id).maybeSingle();if(cloudError)throw cloudError;cloudVersion=knownVersion();if(cloud&&cloudVersion&&!sameStamp(cloud.updated_at,cloudVersion)&&cloudSyncEnabled)say('La copia de la nube es más reciente que la de este dispositivo. La sincronización automática se pausará antes de sobrescribirla.')}buttons()}
 login.addEventListener('click',async()=>{const addr=email.value.trim();if(!addr||!addr.includes('@')){say('Escribe un correo electrónico válido.');return}login.disabled=true;try{const {error}=await client.auth.signInWithOtp({email:addr,options:{emailRedirectTo:'https://stadium-market-25-26-web.vercel.app/'}});if(error)throw error;say('Te hemos enviado un enlace de acceso. Abre el correo en este mismo dispositivo o navegador.')}catch(e){say('No se pudo enviar el enlace: '+e.message)}finally{login.disabled=false}});
 logout.addEventListener('click',async()=>{const {error}=await client.auth.signOut();if(error){say(error.message);return}currentUser=null;buttons();say('Sesión cerrada. Tus datos locales no se han borrado.')});
 save.addEventListener('click',async()=>{if(!currentUser)return;save.disabled=true;try{const {data,error:readError}=await client.schema('stadium_market').from('user_state').select('updated_at').eq('user_id',currentUser.id).maybeSingle();if(readError)throw readError;if(data&&!confirm('Ya existe una copia en la nube del '+new Date(data.updated_at).toLocaleString('es-ES')+'. ¿Quieres reemplazarla por los datos de este dispositivo?'))return;const stamp=new Date().toISOString();const {error}=await client.schema('stadium_market').from('user_state').upsert({user_id:currentUser.id,payload:snapshot(),updated_at:stamp},{onConflict:'user_id'});if(error)throw error;setKnown(stamp);window.CardVaultSafety?.markBackup?.('nube');localStorage.setItem('cardvault_cloud_autosync_v1','1');cloudSyncEnabled=true;buttons();say('Copia guardada correctamente. Sincronización automática activada en este dispositivo.')}catch(e){say('Error al guardar: '+e.message)}finally{save.disabled=false}});
 load.addEventListener('click',async()=>{if(!currentUser)return;if(!confirm('La restauración reemplazará los datos locales de este navegador por la copia de la nube. Exporta antes un backup si quieres conservarlos. ¿Continuar?'))return;if(typeof cvConfirmRecoveryPoint==='function'&&!await cvConfirmRecoveryPoint('antes de restaurar desde la nube'))return;load.disabled=true;try{const {data,error}=await client.schema('stadium_market').from('user_state').select('payload,updated_at').eq('user_id',currentUser.id).maybeSingle();if(error)throw error;if(!data){say('Todavía no existe una copia en la nube para esta cuenta.');return}const p=data.payload||{};let catalogError=null;if(p.valueHistory&&typeof p.valueHistory==='object'&&!Array.isArray(p.valueHistory))window.cvPriceHistory?.mergeHistory?.(p.valueHistory);window.cvPriceHistory?.mergeExcluded?.(p.excludedSales);window.cvPriceHistory?.mergeReviewOk?.(p.reviewOk);if(p.collectionStateStore&&typeof p.collectionStateStore==='object'){personalMarketRefs=Array.isArray(p.personalMarketRefs)?p.personalMarketRefs:personalMarketRefs;if(Array.isArray(p.gradedMarketRefs)){gradedMarketRefs=p.gradedMarketRefs;saveGradedMarketRefs()}localStorage.setItem('cardvault_personal_market_refs',JSON.stringify(personalMarketRefs));collectionStateStore=p.collectionStateStore;activeCollectionId=p.activeCollectionId||activeCollectionId;restoreCollectionState(activeCollectionId);persist();renderCollectionPicker();try{await loadCollectionData(activeCollectionId)}catch(loadErr){catalogError=loadErr}}else{prices=p.prices&&typeof p.prices==='object'?p.prices:{};favs=Array.isArray(p.favs)?p.favs:[];sales=p.sales&&typeof p.sales==='object'?p.sales:{};watch=p.watch&&typeof p.watch==='object'?p.watch:{};collectionItems=Array.isArray(p.collectionItems)?p.collectionItems:[];personalMarketRefs=Array.isArray(p.personalMarketRefs)?p.personalMarketRefs:[];gradedMarketRefs=Array.isArray(p.gradedMarketRefs)?p.gradedMarketRefs:[];saveGradedMarketRefs();localStorage.setItem('cardvault_personal_market_refs',JSON.stringify(personalMarketRefs));migrateLegacyCollection();persist();render();renderFavs();renderRadar();renderCollection()}setKnown(data.updated_at);say('Datos restaurados desde la copia del '+new Date(data.updated_at).toLocaleString('es-ES')+'.'+(catalogError?' No se ha podido cargar el catálogo de la colección ('+catalogError.message+'); tus datos ya están guardados en este dispositivo.':'')+(cloudSyncEnabled?' La sincronización automática queda activa.':''))}catch(e){say('Error al restaurar: '+e.message+'. Tus datos locales no se han cambiado.')}finally{load.disabled=false}});
 client.auth.onAuthStateChange((_event,session)=>{currentUser=session?.user||null;cloudVersion=null;buttons();if(currentUser)setTimeout(async()=>{try{const {data,error}=await client.schema('stadium_market').from('user_state').select('updated_at').eq('user_id',currentUser.id).maybeSingle();if(error)throw error;cloudVersion=knownVersion();say('Sesión iniciada. Puedes guardar o restaurar tu copia privada.')}catch(e){say('No se pudo comprobar la copia en la nube: '+e.message)}},0)});
 window.loadUserCardPhotos=async function(cardKey){
  const statusEl=document.getElementById('userCardPhotoStatus'),gallery=document.getElementById('userCardPhotoGallery');if(!statusEl||!gallery)return;
  if(!currentUser){statusEl.textContent='Inicia sesión en Datos / exportar para guardar y consultar tus fotos privadas.';gallery.innerHTML='';return}
  let cardId=dbCardIdMap[cardKey];if(!cardId){await loadCardImagesFromSupabase();cardId=dbCardIdMap[cardKey]}
  if(!cardId){statusEl.textContent='No se ha podido identificar esta carta en la base de datos. Inténtalo de nuevo en unos segundos.';return}
  statusEl.textContent='Cargando tus fotografías…';
  try{
   const {data,error}=await client.schema('stadium_market').from('user_card_photos').select('id,variant,image_path,created_at').eq('card_id',cardId).order('created_at',{ascending:false});
   if(error)throw error;
   if(!data.length){statusEl.textContent='Aún no has subido fotos de esta carta.';gallery.innerHTML='';return}
   const prepared=await Promise.all(data.map(async row=>{const {data:signed,error}=await client.storage.from('stadium-market-photos').createSignedUrl(row.image_path,3600);if(error)throw error;return {...row,url:signed.signedUrl}}));
   gallery.innerHTML=prepared.map(row=>'<div class="box" style="padding:7px"><img src="'+esc(row.url)+'" alt="Foto privada '+esc(row.variant)+'" style="width:100%;max-height:230px;object-fit:contain;border-radius:8px"><small>'+esc(row.variant)+' · '+new Date(row.created_at).toLocaleDateString('es-ES')+'</small><button type="button" class="btn" style="margin-top:5px" data-cv-act="deleteUserCardPhoto" data-cv-arg="'+encKey(row.id)+'" data-cv-arg2s="'+encKey(row.image_path)+'">Eliminar</button></div>').join('');
   statusEl.textContent=prepared.length+' foto(s) privada(s) guardada(s).';
  }catch(e){statusEl.textContent='No se pudieron cargar las fotos: '+e.message}
 };
 window.uploadUserCardPhoto=async function(){
  const statusEl=document.getElementById('userCardPhotoStatus'),input=document.getElementById('userCardPhotoInput'),variantEl=document.getElementById('userCardPhotoVariant');
  if(!currentUser){if(statusEl)statusEl.textContent='Inicia sesión primero en Datos / exportar.';return}
  const files=Array.from(input?.files||[]);
  if(!files.length){if(statusEl)statusEl.textContent='Selecciona una o varias fotografías.';return}
  if(files.length>10){statusEl.textContent='Puedes subir hasta 10 fotos por lote.';return}
  if(files.some(file=>!file.type.startsWith('image/')||file.size>25*1024*1024)){statusEl.textContent='Cada archivo debe ser una imagen de menos de 25 MB.';return}
  const variant=(variantEl?.value||'Base').trim()||'Base';
  let cardId=dbCardIdMap[currentCard];if(!cardId){await loadCardImagesFromSupabase();cardId=dbCardIdMap[currentCard]}
  if(!cardId){statusEl.textContent='No se ha podido identificar la carta. Prueba de nuevo.';return}
  const button=document.querySelector('button[data-cv-act="uploadUserCardPhoto"]');if(button)button.disabled=true;
  let uploaded=0;
  try{
   for(let index=0;index<files.length;index++){
    const file=files[index];statusEl.textContent='Optimizando foto '+(index+1)+' de '+files.length+'…';
    const bitmap=await createImageBitmap(file);const max=1800,scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
    const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
    const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('No se pudo comprimir '+file.name)),'image/jpeg',0.84));
    if(blob.size>5242880)throw new Error('La foto '+file.name+' optimizada supera los 5 MB.');
    const path=currentUser.id+'/'+cardId+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.jpg';
    statusEl.textContent='Subiendo foto '+(index+1)+' de '+files.length+'…';
    const {error:uploadError}=await client.storage.from('stadium-market-photos').upload(path,blob,{contentType:'image/jpeg',upsert:false});if(uploadError)throw uploadError;
    const {error:insertError}=await client.schema('stadium_market').from('user_card_photos').insert({user_id:currentUser.id,card_id:cardId,variant,image_path:path});
    if(insertError){await client.storage.from('stadium-market-photos').remove([path]);throw insertError}
    uploaded++;
   }
   input.value='';await window.loadUserCardPhotos(currentCard);
   statusEl.textContent=uploaded+' foto(s) privada(s) guardada(s) correctamente.';
  }catch(e){statusEl.textContent=(uploaded?uploaded+' foto(s) guardada(s). ':'')+'No se pudo completar el lote: '+e.message;await window.loadUserCardPhotos(currentCard)}
  finally{if(button)button.disabled=false}
 };window.deleteUserCardPhoto=async function(id,path){
  id=decodeURIComponent(String(id));path=decodeURIComponent(String(path));
  if(!currentUser||!confirm('¿Eliminar esta fotografía privada?'))return;
  const statusEl=document.getElementById('userCardPhotoStatus');
  try{const {error:removeError}=await client.storage.from('stadium-market-photos').remove([path]);if(removeError)throw removeError;const {error}=await client.schema('stadium_market').from('user_card_photos').delete().eq('id',id);if(error)throw error;await window.loadUserCardPhotos(currentCard)}catch(e){if(statusEl)statusEl.textContent='No se pudo eliminar: '+e.message}
 };
 refresh().catch(e=>say('No se pudo comprobar la sesión: '+e.message));
})();

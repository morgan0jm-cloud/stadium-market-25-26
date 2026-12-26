// CardVault · Escaneo de imágenes de Cardmarket (Herramientas › Fotos). Separado de app.js sin cambios de comportamiento.
// Script clásico: comparte globales con app.js y se carga justo después de él.
async function startCardmarketImageScan(){
 if(cardmarketImageScanRunning)return;
 const pending=cards.filter(c=>!cardImage(c));
 if(!pending.length){cardmarketImageScanStatus='Todas las cartas de esta colección ya tienen imagen.';renderPhotoCoverage();return}
 cardmarketImageScanRunning=true;cardmarketImageScanStop=false;cardmarketImageScanStatus='Preparando búsqueda de '+pending.length+' cartas…';renderPhotoCoverage();
 let done=0,found=0,noMatch=0,errors=0;
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 try{
  for(let i=0;i<pending.length;i+=10){
   if(cardmarketImageScanStop)break;
   const batch=pending.slice(i,i+10);
   for(let j=0;j<batch.length;j++){
    const c=batch[j];
    if(cardmarketImageScanStop)break;
    const result=await refreshCardMarketPrice(encKey(key(c)),{silent:true});done++;
    if(result?.imageUrl)found++;else if(!result?.error)noMatch++;else if(result?.error){errors++;if(result.code==='api_key_missing'||result.status===401||result.status===403||/Inicia sesión|Falta configurar|cuenta con sesión/.test(result.error)){cardmarketImageScanStop=true;cardmarketImageScanStatus=result.error;break}}
    cardmarketImageScanStatus='Buscando imágenes · '+done+'/'+pending.length+' · '+found+' encontradas · '+noMatch+' sin coincidencia · '+errors+' errores';
    renderPhotoCoverage();
    if(result?.status===429){cardmarketImageScanStop=true;cardmarketImageScanStatus='Límite de Cardmarket alcanzado. Espera antes de volver a intentarlo.';break}
    if(!cardmarketImageScanStop&&j<batch.length-1)await wait(1500);
   }
   render();
   if(!cardmarketImageScanStop&&i+10<pending.length){cardmarketImageScanStatus+=' · Pausa de 20 s para respetar el límite de la API';renderPhotoCoverage();await wait(20000)}
  }
 }finally{
  cardmarketImageScanRunning=false;
  if(cardmarketImageScanStop){if(!cardmarketImageScanStatus.includes('Límite')&&!cardmarketImageScanStatus.includes('configurar')&&!cardmarketImageScanStatus.includes('sesión'))cardmarketImageScanStatus='Búsqueda detenida · '+done+'/'+pending.length+' procesadas · '+found+' imágenes encontradas.'}
  else cardmarketImageScanStatus='Búsqueda terminada · '+done+'/'+pending.length+' procesadas · '+found+' imágenes encontradas · '+noMatch+' sin coincidencia exacta.';
  render();renderPhotoCoverage();
 }
}
function stopCardmarketImageScan(){cardmarketImageScanStop=true;cardmarketImageScanStatus='Deteniendo la búsqueda después de la carta actual…';renderPhotoCoverage()}

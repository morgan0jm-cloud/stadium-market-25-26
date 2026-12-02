
let deferredInstallPrompt;
const installBtn=document.getElementById('installApp');
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstallPrompt=e;installBtn.style.display='inline-block'});
installBtn?.addEventListener('click',async()=>{if(!deferredInstallPrompt)return;deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;installBtn.style.display='none'});
window.addEventListener('appinstalled',()=>{installBtn.style.display='none'});
if('serviceWorker' in navigator && location.protocol!=='file:'){
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{reg.update().catch(()=>{});console.log('PWA offline ready')}).catch(e=>console.warn('SW register failed',e));
}

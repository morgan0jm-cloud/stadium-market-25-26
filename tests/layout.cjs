// Comprueba que ningún botón, campo o enlace se monte sobre otro en ninguna vista ni en la ficha,
// a 320/360/412 px y con texto ampliado (ZOOM=1.3). Datos ficticios; no toca datos reales.
// Uso: python3 -m http.server 4173 (desde el repo) y node tests/layout.cjs
const { chromium } = require('playwright');
const views=['cards','collection','data','favorites','grading','market','odds','pricefinder','radar','tools'];
(async()=>{const b=await chromium.launch();const out=[];
for(const [w,z] of [[320,0],[360,0],[412,0],[412,1.3]]){
 const p=await b.newPage({viewport:{width:w,height:900}});
 await p.route(u=>!u.toString().startsWith('http://127.0.0.1:4173'),r=>r.abort());
 await p.addInitScript(()=>{if(sessionStorage.s)return;sessionStorage.s=1;const L='9a79ed29-a28a-4ce4-9c22-684574d47ff8';const ks=['Base|1|Bukayo Saka','Base|2|Malik Tillman','Base|19|Jude Bellingham'];const items=ks.map((k,i)=>({id:'t'+i,cardKey:k,variant:i?'Refractor':'Base',qty:i+1,condition:'Raw / sin graduar',unitCost:3.5+i,marketValue:8+i,saleStatus:i==2?'En venta':'En colección',date:'2026-12-01',notes:'Nota de prueba larga para ver si el texto se monta con los botones de la ficha',serialNumbers:i==1?['12/150']:[]}));localStorage.setItem('sc_multi_collection_state_v1',JSON.stringify({[L]:{prices:{'Base|1|Bukayo Saka':{estimate:9,sold:8,buy:3}},favs:ks,sales:{'Base|1|Bukayo Saka':[{date:'2026-12-02',source:'Vinted',qty:1,price:12,fees:1,expenses:0,cost:3.5}]},watch:{'Base|2|Malik Tillman':{max:5,offer:6}},collectionItems:items}}));localStorage.setItem('sc_active_collection_id',L)});
 await p.goto('http://127.0.0.1:4173/');if(z)await p.addStyleTag({content:'html{zoom:'+z+'}'});await p.waitForTimeout(2500);
 const check=async(label)=>{const r=await p.evaluate(()=>{
  const sel='button,a.btn,label.btn,input:not([type=hidden]):not([hidden]),select,textarea,summary,.chip,[role=tab]';
  const floating=e=>{for(let n=e;n&&n!==document.body;n=n.parentElement){const ps=getComputedStyle(n).position;if(ps==='fixed'||ps==='absolute'||ps==='sticky')return true}return false};
  const els=[...document.querySelectorAll(sel)].filter(e=>{if(floating(e))return false;{const d=e.closest('details:not([open])');if(d&&!(e.tagName==='SUMMARY'&&e.parentElement===d))return false}const s=getComputedStyle(e);if(s.visibility==='hidden'||s.display==='none')return false;const r=e.getBoundingClientRect();return r.width>2&&r.height>2&&e.offsetParent!==null});
  const res=[];
  for(let i=0;i<els.length;i++)for(let j=i+1;j<els.length;j++){const a=els[i],c=els[j];if(a.contains(c)||c.contains(a))continue;
   const A=a.getBoundingClientRect(),C=c.getBoundingClientRect();const ox=Math.min(A.right,C.right)-Math.max(A.left,C.left),oy=Math.min(A.bottom,C.bottom)-Math.max(A.top,C.top);
   if(ox>3&&oy>3){const d=e=>(e.tagName+(e.id?'#'+e.id:'')+' «'+(e.textContent||e.value||e.placeholder||'').trim().slice(0,30)+'»');res.push(d(a)+' ⟂ '+d(c)+' ('+Math.round(ox)+'x'+Math.round(oy)+')')}}
  return res});r.forEach(x=>out.push(w+(z?'@'+z:'')+' '+label+': '+x))};
 const bottom=async(label)=>{const r=await p.evaluate(()=>{window.scrollTo(0,document.documentElement.scrollHeight);const nav=[...document.querySelectorAll('nav.bottom-nav,.bottom-nav')].find(n=>getComputedStyle(n).position==='fixed'&&n.getBoundingClientRect().height>0);if(!nav)return [];const top=nav.getBoundingClientRect().top;const sel='button,a.btn,input:not([type=hidden]),select,textarea,summary';return [...document.querySelectorAll('main '+sel.split(',').join(',main '))].filter(e=>{const b=e.getBoundingClientRect();if(!b.width||!b.height||e.closest('.bottom-nav'))return false;for(let n=e;n&&n!==document.body;n=n.parentElement){const ps=getComputedStyle(n);if(ps.position==='fixed'||ps.display==='none'||ps.visibility==='hidden')return false}const d=e.closest('details:not([open])');if(d&&!(e.tagName==='SUMMARY'&&e.parentElement===d))return false;return b.bottom>top+2}).map(e=>'tapado por la barra inferior al final del scroll: '+e.tagName+' «'+(e.textContent||e.value||'').trim().slice(0,30)+'»')});r.forEach(x=>out.push(w+(z?'@'+z:'')+' '+label+': '+x))};
 for(const v of views){await p.evaluate(v=>setActiveView(v),v);await p.waitForTimeout(500);await check(v);await bottom(v);await p.evaluate(()=>document.querySelectorAll('main details, .view details, section details').forEach(d=>d.open=true));await p.waitForTimeout(300);await check(v+'+abierto');await p.evaluate(()=>document.querySelectorAll('details').forEach(d=>d.open=false))}
 await p.evaluate(()=>{setActiveView('cards');openCard(encodeURIComponent(key(cards[0])))});await p.waitForTimeout(500);
 for(const t of ['mine','market','more']){await p.click('[data-cv-tab='+t+']').catch(()=>{});await p.evaluate(()=>document.querySelectorAll('#modal details').forEach(d=>d.open=true));await p.waitForTimeout(300);await check('ficha/'+t)}
 await p.close()}
const uniq=[...new Set(out)];console.log(uniq.join('\n')||'Sin elementos montados');console.log('\n'+(uniq.length?0:1)+'/1 comprobaciones correctas');await b.close();process.exit(uniq.length?1:0)})();

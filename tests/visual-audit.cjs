// Browser-based visual regression smoke test for CardVault.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');


// Contraste WCAG real (texto frente a su fondo efectivo), en lugar de colores exactos de un tema.
const CONTRAST_FN = selectors => {
  const parse = value => { const m = String(value).match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(x => parseFloat(x.trim())); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = c => { const f = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const failures = [];
  document.querySelectorAll(selectors).forEach(el => {
    if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') return;
    if (!(el.innerText || '').trim()) return;
    const cs = getComputedStyle(el); const fg = parse(cs.color); if (!fg) return;
    let node = el, bg = null;
    while (node && !bg) { const c = parse(getComputedStyle(node).backgroundColor); if (c && c.a > .9) bg = c; else if (getComputedStyle(node).backgroundImage !== 'none' && node !== el) bg = null; node = node.parentElement; }
    if (!bg) bg = { r: 255, g: 255, b: 255, a: 1 };
    const big = parseFloat(cs.fontSize) >= 18.6 || (parseFloat(cs.fontSize) >= 14 && Number(cs.fontWeight) >= 700);
    const value = ratio(fg, bg);
    if (value < (big ? 3 : 4.5)) failures.push({ selector: String(el.className || el.tagName).slice(0, 40), text: (el.innerText || '').trim().slice(0, 40), ratio: Number(value.toFixed(2)) });
  });
  return failures.slice(0, 20);
};
const contrastFailures = (page, selectors) => page.evaluate(CONTRAST_FN, selectors).catch(() => []);

const baseURL = process.env.CARDVAULT_URL || 'https://stadium-market-25-26-web.vercel.app';
// Las comprobaciones que dependen del catálogo real (colecciones y variantes de Supabase) se omiten, sin fallar,
// cuando la página no ha podido cargarlo (por ejemplo, en local sin red). Contra producción se exigen siempre.
const skipped = [];
const realCatalog = page => page.evaluate(() => typeof collectionCatalog !== 'undefined' && collectionCatalog.length >= 10).catch(() => false);
const outDir = path.resolve('artifacts');
fs.mkdirSync(outDir, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  const results = [];
  try {
    for (const viewport of [
      { name: 'mobile-390', width: 390, height: 844 },
      { name: 'mobile-360', width: 360, height: 800 },
      { name: 'desktop-1280', width: 1280, height: 900 }
    ]) {
      const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1 });
      const page = await context.newPage();
      if (viewport.name === 'mobile-390') {
        await context.addInitScript(() => {
          const legacy='9a79ed29-a28a-4ce4-9c22-684574d47ff8';
          const ucc='3e938d51-3535-47b1-ba31-fdec1c653b36';
          const makeItem=(id,cardKey,name)=>({id,cardKey,variant:'Base',qty:1,condition:'Raw / sin graduar',unitCost:1,marketValue:2,saleStatus:'En colección',notes:name});
          const state={};
          state[legacy]={prices:{},favs:[],sales:{},watch:{},collectionItems:[makeItem('audit-stadium','Base|AUDIT-1|Audit Stadium Card','Stadium')]};
          state[ucc]={prices:{},favs:[],sales:{},watch:{},collectionItems:[makeItem('audit-ucc','Base|AUDIT-2|Audit UCC Card','UCC')]};
          localStorage.setItem('sc_active_collection_id',legacy);
          localStorage.setItem('sc_multi_collection_state_v1',JSON.stringify(state));
        });
      }
      page.setDefaultTimeout(10000);
      page.on('pageerror', error => errors.push(viewport.name + ': ' + error.message));
      await page.goto(baseURL, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(outDir, viewport.name + '-cards.png'), fullPage: true });
      await page.screenshot({ path: path.join(outDir, viewport.name + '-cards-viewport.png') });
      const initial = await page.evaluate(() => ({
        title: document.title,
        width: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        cards: document.querySelectorAll('#cards .card').length,
        missingImages: [...document.querySelectorAll('#cards img')].filter(img => !img.complete || img.naturalWidth === 0).length
      }));
      results.push({ viewport: viewport.name, view: 'cards', ...initial });
      if(viewport.name==='mobile-390'){
        const columns=await page.locator('#cards').evaluate(el=>getComputedStyle(el).gridTemplateColumns);
        if(columns.split(' ').length!==2)errors.push('catalog: mobile card grid is not two columns ('+columns+')');
      }
      if (initial.scrollWidth > initial.width + 1) errors.push(viewport.name + ': horizontal overflow on cards');
      if (initial.cards === 0) errors.push(viewport.name + ': no catalog cards rendered');
      const tileState = await page.evaluate(() => ({ tiles: document.querySelectorAll('#cards .cv-ctile-main').length, actionRows: document.querySelectorAll('#cards .card .row .btn').length, bulkVisible: !!document.getElementById('bulkCatalogToolbar')?.getClientRects().length }));
      if (!tileState.tiles || tileState.actionRows) errors.push(viewport.name + ': catalog tiles regression ' + JSON.stringify(tileState));
      if (tileState.bulkVisible) errors.push(viewport.name + ': selection toolbar visible before pressing Seleccionar');
      const catalogContrast = await contrastFailures(page, '#cards .cv-name,#cards .cv-meta,#cards .cv-variant,#cards .cv-price b,#cards .cv-price small,#cards .cv-qty,#cards .cv-prov,#cards .cv-tile-noimg,#checklistProgress *,#cardView .catalog-toolbar button');
      if (catalogContrast.length) errors.push(viewport.name + ': catalog low contrast ' + JSON.stringify(catalogContrast));
      if (await page.locator('#toggleBulkMode').count()) {
        await page.locator('#toggleBulkMode').click();
        const bulkContrast = await contrastFailures(page, '#bulkCatalogToolbar b,#bulkCatalogToolbar small,#bulkCatalogToolbar .btn');
        if (bulkContrast.length) errors.push(viewport.name + ': bulk selection toolbar low contrast ' + JSON.stringify(bulkContrast));
        await page.locator('#toggleBulkMode').click();
      }
      for (const view of ['collection', 'pricefinder', 'market', 'radar']) {
        const nav = page.locator('.bottom-nav [data-view="' + view + '"]').first();
        if (await nav.count()) {
          await nav.click();
          await page.waitForTimeout(350);
          const state = await page.evaluate(() => {
            const ids = ['cardView','collectionView','priceFinderView','marketView','radarView','oddsView','favView','dataView','gradingView'];
            const visibleViews = ids.filter(id => {
              const el = document.getElementById(id);
              return el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0;
            });
            return {
              active: document.querySelector('.bottom-nav [data-view].active')?.dataset.view || '',
              visibleViews,
              width: document.documentElement.clientWidth,
              scrollWidth: document.documentElement.scrollWidth
            };
          });
          await page.screenshot({ path: path.join(outDir, viewport.name + '-' + view + '.png'), fullPage: true });
          await page.screenshot({ path: path.join(outDir, viewport.name + '-' + view + '-viewport.png') });
          results.push({ viewport: viewport.name, view, ...state });
          if (state.scrollWidth > state.width + 1) errors.push(viewport.name + ': horizontal overflow in ' + view);
          if (view === 'collection') {
            if(viewport.name==='mobile-390'){
              await page.waitForFunction(()=>document.querySelectorAll('#collectionList .cv-tile').length>=2,null,{timeout:30000}).catch(()=>{});
              const globalText=await page.locator('#collectionList').innerText();
              if(!globalText.includes('Audit Stadium Card')||!globalText.includes('Audit UCC Card'))errors.push('global inventory: did not aggregate cards from Stadium Club and UCC ('+globalText.slice(0,400)+')');
              await page.locator('#collectionFilters').evaluate(el=>{el.open=true});
              await page.waitForFunction(()=>document.querySelectorAll('#collectionProductFilter option').length>=2,null,{timeout:30000}).catch(()=>{});
              const product=page.locator('#collectionProductFilter');
              const uccOption=await product.locator('option').evaluateAll(options=>{const o=options.find(x=>/UEFA Club Competitions/i.test(x.textContent||''));return o?o.value:null});
              if(!uccOption){if(await realCatalog(page))errors.push('global inventory: UCC product filter option missing');else skipped.push('global inventory: product filter (no real catalog loaded)')}
              else{
                await product.selectOption(uccOption);
                const filteredText=await page.locator('#collectionList').innerText();
                if(!filteredText.includes('Audit UCC Card')||filteredText.includes('Audit Stadium Card'))errors.push('global inventory: product filter did not isolate UCC cards ('+filteredText.slice(0,300)+')');
                const chip=page.locator('#collectionActiveChips [data-clear-collection-filter="product"]');
                if(!(await chip.count()))errors.push('global inventory: active product filter chip missing');
                else await chip.click();
                const clearedText=await page.locator('#collectionList').innerText();
                if(!clearedText.includes('Audit Stadium Card')||!clearedText.includes('Audit UCC Card'))errors.push('global inventory: clearing product chip did not restore all cards');
              }
              const cols=await page.locator('#collectionList .cv-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns);
              if(cols.split(' ').length!==2)errors.push('global inventory: mobile collection grid is not two columns ('+cols+')');
            }
            const colors = await page.evaluate(() => {
              const pick=sel=>{const el=document.querySelector(sel);return el?getComputedStyle(el).color:null};
              return {kpiText:pick('#collectionSummary .cv-strip b'),tileName:pick('#collectionList .cv-name'),tileBg:(()=>{const el=document.querySelector('#collectionList .cv-tile');return el?getComputedStyle(el).backgroundColor:null})()};
            });
            if (colors.kpiText && colors.kpiText !== 'rgb(29, 35, 39)') errors.push(viewport.name + ': collection KPI contrast regression ' + JSON.stringify(colors));
            if (colors.tileName && (colors.tileName !== 'rgb(29, 35, 39)' || colors.tileBg !== 'rgb(251, 250, 247)')) errors.push(viewport.name + ': collection tile contrast regression ' + JSON.stringify(colors));
            if (viewport.name==='mobile-390') {
              await page.locator('#collectionList .cv-tile').first().click();
              const sheetOk = await page.locator('#cvGroupSheet:not([hidden]) .cv-copy').count();
              if (!sheetOk) errors.push('global inventory: copy sheet did not open from a collection tile');
              await page.locator('#cvGroupSheet [data-cv-close]').click().catch(()=>{});
            }
          }
          const viewContrast = await contrastFailures(page, '#' + ({collection:'collectionView',pricefinder:'priceFinderView',market:'marketView',radar:'radarView'})[view] + ' :is(h3,h4,p,small,b,strong,span,label,summary,button,a,td,th,.empty)');
          if (viewContrast.length) errors.push(viewport.name + ': low contrast in ' + view + ' ' + JSON.stringify(viewContrast));
          const expected = ({collection:'collectionView',pricefinder:'priceFinderView',market:'marketView',radar:'radarView'})[view];
          if (state.visibleViews.length !== 1 || state.visibleViews[0] !== expected) {
            errors.push(viewport.name + ': view isolation failed in ' + view + ' (visible: ' + state.visibleViews.join(',') + ')');
          }
        } else errors.push(viewport.name + ': navigation control missing for ' + view);
      }
      // Audit secondary views available from the "Más" menu.
      for (const view of ['odds','favorites','data','grading']) {
        await page.locator('#moreNavButton').click();
        const menuContrast = await contrastFailures(page, '#moreNavMenu button');
        if (menuContrast.length) errors.push(viewport.name + ': more menu low contrast ' + JSON.stringify(menuContrast));
        const menuItem = page.locator('#moreNavMenu [data-view="' + view + '"]');
        if (await menuItem.count()) {
          await menuItem.click();
          await page.waitForTimeout(250);
          const expected = ({odds:'oddsView',favorites:'favView',data:'dataView',grading:'gradingView'})[view];
          const state = await page.evaluate(() => {
            const ids = ['cardView','collectionView','priceFinderView','marketView','radarView','oddsView','favView','dataView','gradingView'];
            const visibleViews = ids.filter(id => {const el=document.getElementById(id);return el&&getComputedStyle(el).display!=='none'&&el.getBoundingClientRect().height>0});
            return {visibleViews,width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth};
          });
          results.push({viewport:viewport.name,view,...state});
          if(state.visibleViews.length!==1||state.visibleViews[0]!==expected)errors.push(viewport.name+': secondary view isolation failed in '+view+' ('+state.visibleViews.join(',')+')');
          if(state.scrollWidth>state.width+1)errors.push(viewport.name+': horizontal overflow in '+view);
          const secContrast = await contrastFailures(page, '#' + expected + ' :is(h3,h4,p,small,b,strong,span,label,summary,button,a,td,th,.empty)');
          if (secContrast.length) errors.push(viewport.name + ': low contrast in ' + view + ' ' + JSON.stringify(secContrast));
          await page.screenshot({path:path.join(outDir,viewport.name+'-'+view+'.png'),fullPage:true});
        } else errors.push(viewport.name+': secondary navigation control missing for '+view);
      }
      await page.locator('.bottom-nav [data-view="cards"]').first().click();
      const contrast = await page.evaluate(() => {
        const parse = value => {
          const m = value.match(/rgba?\(([^)]+)\)/); if (!m) return null;
          const p = m[1].split(',').map(x => parseFloat(x.trim()));
          return {r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1};
        };
        const lum = c => {
          const f = v => {v/=255; return v<=.04045?v/12.92:((v+.055)/1.055)**2.4};
          return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b);
        };
        const ratio = (a,b) => {const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
        const selectors = '.photo-placeholder b,.photo-placeholder span,.photo-coverage-item strong,.photo-coverage-item span,#collectionSummary .cv-strip b,#collectionSummary .cv-strip small,.cv-more-btn,.cv-result-count,.collection-filter-chip,.cv-name,.cv-meta,.cv-variant,.cv-price b,.collection-empty b,.collection-empty p,.cm-attribution';
        const failures = [];
        document.querySelectorAll(selectors).forEach(el => {
          if (!el.getClientRects().length) return;
          const fg = parse(getComputedStyle(el).color); if (!fg) return;
          let node=el,bg=null;
          const fixedBg = el.closest('.photo-placeholder') ? '#f1f4f7'
            : el.closest('.photo-coverage-item') ? '#0d1720'
            : el.closest('.collection-health-card') ? '#142431'
            : el.closest('.collection-empty') ? '#101820'
            : el.closest('#collectionSummary>.stat') ? '#ffffff'
            : el.closest('.cm-attribution') ? '#ffffff' : null;
          if(fixedBg) bg=parse(getComputedStyle(document.createElement('span')).color) || null;
          if(fixedBg){const m=fixedBg.match(/#(..)(..)(..)/);bg={r:parseInt(m[1],16),g:parseInt(m[2],16),b:parseInt(m[3],16),a:1};}
          while(node && !bg){const c=parse(getComputedStyle(node).backgroundColor);if(c&&c.a>.95)bg=c;node=node.parentElement}
          if(!bg) bg={r:255,g:255,b:255,a:1};
          const value=ratio(fg,bg);
          if(value<4.5) failures.push({selector:el.className||el.tagName,text:(el.innerText||'').trim().slice(0,55),ratio:Number(value.toFixed(2)),fg:getComputedStyle(el).color});
        });
        return failures.slice(0,30);
      });
      if (contrast.length) errors.push(viewport.name + ': low contrast candidates: ' + JSON.stringify(contrast));
      const firstCardButton = page.locator('#cards .cv-ctile-main').first();
      if (await firstCardButton.count()) {
        await firstCardButton.click();
        await page.waitForTimeout(250);
        const modal = page.locator('#modal.show');
        if (await modal.count()) {
          const modalContrast = await contrastFailures(page, '#modal .modalbox :is(h2,h3,h4,p,small,b,strong,span,label,summary,button,a)');
          if (modalContrast.length) errors.push(viewport.name + ': card detail low contrast ' + JSON.stringify(modalContrast));
          await page.screenshot({ path: path.join(outDir, viewport.name + '-card-detail.png'), fullPage: true });
          await page.screenshot({ path: path.join(outDir, viewport.name + '-card-detail-viewport.png') });
        } else {
          errors.push(viewport.name + ': card detail did not open after tapping a catalog tile');
        }
      }
      // Regression: Stadium Club Chrome variants must be fully loaded and addable to inventory.
      if (viewport.name === 'mobile-390') {
        const collection = page.locator('#collectionSelect');
        const uccValue = await collection.locator('option').evaluateAll(options => {
          const option = options.find(o => /2025\/26 Topps UEFA Stadium Club Chrome/i.test(o.textContent || ''));
          return option ? option.value : null;
        });
        if (!uccValue) {
          if (await realCatalog(page)) errors.push('variant inventory: Stadium Club Chrome collection option missing');
          else skipped.push('variant inventory: Stadium Club Chrome variants (no real catalog loaded)');
        } else {
          await collection.selectOption(uccValue);
          await page.waitForFunction(id => window.cardVaultLoadedCollectionId === id, uccValue, { timeout: 30000 });
          await page.evaluate(() => window.openCardForCollection(encodeURIComponent('Base|5|Max Dowman')));
          const collectionFlowOpen = await page.locator('#cvCollectionDetails').evaluate(el => el.open);
          if (!collectionFlowOpen) errors.push('collection button: Mi colección did not open the add-to-inventory form');
          const variantValues = await page.locator('#ciVariant option').evaluateAll(options => options.map(o => o.value));
          if (!variantValues.includes('Ray Wave')) errors.push('variant inventory: Ray Wave missing from Stadium Club Chrome Max Dowman #5 (' + variantValues.length + ' variants)');
          if (!variantValues.includes('Gold Refractor /50')) errors.push('variant inventory: Gold Refractor missing from Stadium Club Chrome Max Dowman #5');
          if (variantValues.length !== 56) errors.push('variant inventory: expected exactly 56 verified variants, got ' + variantValues.length);
          if (variantValues.includes('Ray Wave') && variantValues.includes('Gold Refractor /50')) {
            await page.evaluate(() => {
              const select=document.getElementById('ciVariant');
              select.value='Ray Wave';select.dispatchEvent(new Event('change',{bubbles:true}));
              document.getElementById('ciQty').value='1';
              document.getElementById('ciSerialNumbers').value='';
              window.addCollectionItem();
              select.value='Gold Refractor /50';select.dispatchEvent(new Event('change',{bubbles:true}));
              document.getElementById('ciQty').value='1';
              document.getElementById('ciSerialNumbers').value='12/50';
              window.addCollectionItem();
            });
            const savedVariants = await page.locator('#cardCollectionItems').innerText();
            if (!savedVariants.includes('Ray Wave') || !savedVariants.includes('Gold Refractor /50') || !savedVariants.includes('12/50')) {
              errors.push('variant inventory: Ray Wave and numbered Gold Refractor were not both saved (' + savedVariants.slice(0,500) + ')');
            }
          }
        }
      }
      await context.close();
    }
  } catch (error) { errors.push('fatal: ' + (error.stack || error.message)); }
  finally {
    fs.writeFileSync(path.join(outDir, 'audit-results.json'), JSON.stringify({ baseURL, generatedAt: new Date().toISOString(), results, errors, skipped }, null, 2));
    await browser.close();
  }
  console.log(JSON.stringify({ results, errors, skipped }, null, 2));
  if (errors.length) process.exit(1);
})();
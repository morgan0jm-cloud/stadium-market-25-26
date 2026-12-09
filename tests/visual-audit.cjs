// Browser-based visual regression smoke test for CardVault.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const baseURL = process.env.CARDVAULT_URL || 'https://stadium-market-25-26-web.vercel.app';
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
      const coverageColors = await page.evaluate(() => ({
        heading: getComputedStyle(document.querySelector('#photoCoverage .photo-coverage-head b')).color,
        summary: getComputedStyle(document.querySelector('#photoCoverage .photo-coverage-head small')).color,
        scanText: getComputedStyle(document.querySelector('#photoCoverage .photo-scan-controls small')).color,
        tileNumber: getComputedStyle(document.querySelector('#photoCoverage .photo-coverage-item strong')).color
      }));
      if (coverageColors.heading !== 'rgb(27, 43, 64)' || coverageColors.summary !== 'rgb(93, 110, 130)' || coverageColors.scanText !== 'rgb(82, 101, 121)' || coverageColors.tileNumber !== 'rgb(255, 255, 255)') {
        errors.push(viewport.name + ': photo coverage contrast regression ' + JSON.stringify(coverageColors));
      }
      if (initial.scrollWidth > initial.width + 1) errors.push(viewport.name + ': horizontal overflow on cards');
      if (initial.cards === 0) errors.push(viewport.name + ': no catalog cards rendered');
      const bulkColors = await page.locator('#bulkCatalogToolbar').evaluate(el => ({
        text: getComputedStyle(el).color,
        small: el.querySelector('small') ? getComputedStyle(el.querySelector('small')).color : null
      })).catch(() => null);
      if (bulkColors && (bulkColors.text !== 'rgb(234, 242, 248)' || bulkColors.small !== 'rgb(196, 210, 222)')) {
        errors.push(viewport.name + ': bulk selection toolbar contrast regression ' + JSON.stringify(bulkColors));
      }
      const actionBoxes = await page.locator('#cards .card').first().locator('.row .btn').evaluateAll(nodes => nodes.map(n => {
        const r = n.getBoundingClientRect(); return {x:r.x,y:r.y,width:r.width,height:r.height};
      }));
      if (actionBoxes.length >= 3 && Math.abs(actionBoxes[1].y - actionBoxes[2].y) > 3) {
        errors.push(viewport.name + ': Collection and Radar actions are not on the same row');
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
              await page.waitForFunction(()=>document.querySelectorAll('#collectionList .collection-card').length>=2,null,{timeout:30000}).catch(()=>{});
              const globalText=await page.locator('#collectionList').innerText();
              if(!globalText.includes('Audit Stadium Card')||!globalText.includes('Audit UCC Card'))errors.push('global inventory: did not aggregate cards from Stadium Club and UCC ('+globalText.slice(0,400)+')');
              await page.locator('#collectionFilters').evaluate(el=>{el.open=true});
              await page.waitForFunction(()=>document.querySelectorAll('#collectionProductFilter option').length>=2,null,{timeout:30000}).catch(()=>{});
              const product=page.locator('#collectionProductFilter');
              const uccOption=await product.locator('option').evaluateAll(options=>{const o=options.find(x=>/UEFA Club Competitions/i.test(x.textContent||''));return o?o.value:null});
              if(!uccOption)errors.push('global inventory: UCC product filter option missing');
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
              const cols=await page.locator('#collectionList .collection-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns);
              if(cols.split(' ').length!==2)errors.push('global inventory: mobile collection grid is not two columns ('+cols+')');
            }
            const colors = await page.evaluate(() => ({
              kpiText: getComputedStyle(document.querySelector('#collectionSummary>.stat strong')).color,
              kpiBg: getComputedStyle(document.querySelector('#collectionSummary>.stat')).backgroundColor,
              healthText: document.querySelector('.collection-health-card strong') ? getComputedStyle(document.querySelector('.collection-health-card strong')).color : null,
              emptyText: document.querySelector('.collection-empty b') ? getComputedStyle(document.querySelector('.collection-empty b')).color : null
            }));
            if (colors.kpiText !== 'rgb(23, 43, 59)' || colors.kpiBg !== 'rgb(255, 255, 255)') errors.push(viewport.name + ': collection KPI contrast regression ' + JSON.stringify(colors));
            if (colors.healthText && colors.healthText !== 'rgb(255, 255, 255)') errors.push(viewport.name + ': collection health text contrast regression ' + JSON.stringify(colors));
            if (colors.emptyText && colors.emptyText !== 'rgb(255, 255, 255)') errors.push(viewport.name + ': collection empty-state contrast regression ' + JSON.stringify(colors));
            const inventory = await page.evaluate(() => {
              const root=document.querySelector('#collectionView');
              const card=document.createElement('article');card.className='collection-card';
              card.innerHTML='<div class="collection-card-title"><b>Player</b><small>Season</small></div><div class="collection-card-metrics"><div><small>Copies</small><b>1</b></div></div><div class="collection-variant"><div class="collection-variant-main"><b>Gold /50</b><small>Parallel detail</small></div></div>';
              root.appendChild(card);
              const values={card:getComputedStyle(card).color,titleSmall:getComputedStyle(card.querySelector('.collection-card-title small')).color,metricSmall:getComputedStyle(card.querySelector('.collection-card-metrics small')).color,variantSmall:getComputedStyle(card.querySelector('.collection-variant-main small')).color};
              card.remove();return values;
            });
            if(inventory.card!=='rgb(234, 242, 248)'||inventory.titleSmall!=='rgb(196, 210, 222)'||inventory.metricSmall!=='rgb(196, 210, 222)'||inventory.variantSmall!=='rgb(196, 210, 222)')errors.push(viewport.name+': collection inventory contrast regression '+JSON.stringify(inventory));
          }
          if (view === 'radar') {
            const color = await page.locator('#radarList .empty').evaluate(el => getComputedStyle(el).color).catch(() => null);
            if (color && color !== 'rgb(234, 242, 248)') errors.push(viewport.name + ': radar empty-state text is not light enough (' + color + ')');
          }
          if (view === 'odds') {
            const colors = await page.evaluate(() => ({
              header: document.querySelector('#oddsView .odds-matrix thead th') ? getComputedStyle(document.querySelector('#oddsView .odds-matrix thead th')).color : null,
              firstCell: document.querySelector('#oddsView .odds-matrix tbody td:first-child') ? getComputedStyle(document.querySelector('#oddsView .odds-matrix tbody td:first-child')).color : null,
              duplicateHeader: !!document.querySelector('#oddsView .oddsrow.head')
            }));
            if (colors.header !== 'rgb(234, 242, 248)' || colors.firstCell !== 'rgb(234, 242, 248)' || colors.duplicateHeader) errors.push(viewport.name + ': odds matrix contrast/header regression ' + JSON.stringify(colors));
          }
          if (view === 'favorites') {
            const color = await page.locator('#favView .empty').evaluate(el => getComputedStyle(el).color).catch(() => null);
            if (color && color !== 'rgb(234, 242, 248)') errors.push(viewport.name + ': favorites empty-state text is not light enough (' + color + ')');
          }
          if (view === 'pricefinder') {
            const colors = await page.evaluate(() => {
              const parent=document.querySelector('#priceFinderSuggestions');
              const b=document.createElement('button');b.className='price-finder-suggestion';b.innerHTML='<b>Probe</b><small>Detalle</small>';parent.appendChild(b);
              const recommendation=document.createElement('div');recommendation.className='price-finder-recommendation';recommendation.innerHTML='<small>Label</small><strong>10 €</strong><span>Details</span>';document.querySelector('#priceFinderView').appendChild(recommendation);
              const result={suggestion:getComputedStyle(b).color,suggestionSmall:getComputedStyle(b.querySelector('small')).color,recommendation:getComputedStyle(recommendation).color,recommendationSmall:getComputedStyle(recommendation.querySelector('small')).color};
              b.remove();recommendation.remove();return result;
            });
            if(colors.suggestion!=='rgb(234, 242, 248)'||colors.suggestionSmall!=='rgb(196, 210, 222)'||colors.recommendation!=='rgb(234, 242, 248)'||colors.recommendationSmall!=='rgb(196, 210, 222)')errors.push(viewport.name+': price finder dark-panel contrast regression '+JSON.stringify(colors));
          }
          const expected = ({collection:'collectionView',pricefinder:'priceFinderView',market:'marketView',radar:'radarView'})[view];
          if (state.visibleViews.length !== 1 || state.visibleViews[0] !== expected) {
            errors.push(viewport.name + ': view isolation failed in ' + view + ' (visible: ' + state.visibleViews.join(',') + ')');
          }
        } else errors.push(viewport.name + ': navigation control missing for ' + view);
      }
      // Audit secondary views available from the "Más" menu.
      for (const view of ['odds','favorites','data','grading']) {
        await page.locator('#moreNavButton').click();
        const menuColors = await page.locator('#moreNavMenu').evaluate(el => ({
          background: getComputedStyle(el).backgroundColor,
          text: getComputedStyle(el.querySelector('button')).color
        })).catch(() => null);
        if(menuColors && (menuColors.background !== 'rgb(20, 34, 46)' || menuColors.text !== 'rgb(234, 242, 248)')) errors.push(viewport.name+': more menu contrast regression '+JSON.stringify(menuColors));
        const menuColor = await page.locator('#moreNavMenu button').first().evaluate(el => getComputedStyle(el).color).catch(() => null);
        if(menuColor && menuColor!=='rgb(234, 242, 248)')errors.push(viewport.name+': more menu text contrast regression ('+menuColor+')');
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
        const selectors = '.photo-placeholder b,.photo-placeholder span,.photo-coverage-item strong,.photo-coverage-item span,#collectionSummary>.stat strong,#collectionSummary>.stat small,.collection-health-card strong,.collection-health-card small,.collection-empty b,.collection-empty p,.cm-attribution';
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
      const firstCardButton = page.locator('#cards .card button[onclick^="openCard("]').first();
      if (await firstCardButton.count()) {
        await firstCardButton.click();
        await page.waitForTimeout(250);
        const modal = page.locator('#modal.show');
        if (await modal.count()) {
          const modalColors = await page.evaluate(() => {
            const modal=document.querySelector('#modal');
            const group=document.createElement('div');group.className='graded-company-group';group.innerHTML='<b>PSA</b><div class="graded-comp-row"><div><small>Fuente</small></div><div class="graded-comp-value"><small>Objetivo</small></div><div class="graded-comp-actions"><a>Link</a></div></div>';modal.appendChild(group);
            const help=document.createElement('div');help.className='cv-sale-help';modal.appendChild(help);
            const photo=document.createElement('div');photo.id='modalPhoto';photo.innerHTML='<div class="marketlinks"><a>Link</a></div>';modal.appendChild(photo);
            const colors={grade:getComputedStyle(group).color,gradeSmall:getComputedStyle(group.querySelector('small')).color,gradeLink:getComputedStyle(group.querySelector('a')).color,help:getComputedStyle(help).color,photoLink:getComputedStyle(photo.querySelector('a')).color};
            group.remove();help.remove();photo.remove();return colors;
          });
          if(modalColors.grade!=='rgb(234, 242, 248)'||modalColors.gradeSmall!=='rgb(196, 210, 222)'||modalColors.gradeLink!=='rgb(141, 202, 255)'||modalColors.help!=='rgb(220, 231, 238)'||modalColors.photoLink!=='rgb(141, 202, 255)')errors.push(viewport.name+': modal dark-panel contrast regression '+JSON.stringify(modalColors));
          await page.screenshot({ path: path.join(outDir, viewport.name + '-card-detail.png'), fullPage: true });
          await page.screenshot({ path: path.join(outDir, viewport.name + '-card-detail-viewport.png') });
        } else {
          errors.push(viewport.name + ': card detail did not open after clicking Ficha / valorar');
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
          errors.push('variant inventory: Stadium Club Chrome collection option missing');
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
    fs.writeFileSync(path.join(outDir, 'audit-results.json'), JSON.stringify({ baseURL, generatedAt: new Date().toISOString(), results, errors }, null, 2));
    await browser.close();
  }
  console.log(JSON.stringify({ results, errors }, null, 2));
  if (errors.length) process.exit(1);
})();
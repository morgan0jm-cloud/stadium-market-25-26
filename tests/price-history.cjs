// Regresión de «Evolución de precio» (ficha) y «Evolución del valor» (Mi colección).
// Cartas del checklist público; copias, ventas e historial SOLO ficticios, navegador aislado, Supabase simulado y el resto de la red bloqueada.
// Uso: servir el repo (p. ej. `python3 -m http.server 4173`) y ejecutar
//   CARDVAULT_LOCAL_URL=http://127.0.0.1:4173/ node tests/price-history.cjs
const { chromium } = require('playwright');

const BASE = process.env.CARDVAULT_LOCAL_URL || 'http://127.0.0.1:4173/';
const L = '9a79ed29-a28a-4ce4-9c22-684574d47ff8';
const day = n => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
const results = [];
function check(name, ok, detail = '') { results.push(ok); console.log((ok ? 'OK   ' : 'FAIL ') + name + (detail ? ' · ' + detail : '')); }

const cardsRows = [
  { id: 't1', collection_id: L, card_number: '1', player_name: 'Bukayo Saka', team_name: 'Test FC', subset: 'Base' },
  { id: 't2', collection_id: L, card_number: '2', player_name: 'Malik Tillman', team_name: 'Test FC', subset: 'Base' },
  { id: 't3', collection_id: L, card_number: '3', player_name: "Jun'ai Byfield", team_name: 'Test FC', subset: 'Base' }
];
const obs = [
  { card_id: 't1', variant: 'Base', price: 10, currency: 'EUR', sample_count: 3, observation_type: 'sold_comp_summary', verification_status: 'reviewed', match_level: 'exact', sale_date: day(120) },
  { card_id: 't1', variant: 'Base', price: 14, currency: 'EUR', sample_count: 1, observation_type: 'sold_comp', verification_status: 'reviewed', match_level: 'exact', sale_date: day(40) },
  { card_id: 't1', variant: 'Base', price: 99, currency: 'EUR', sample_count: 1, observation_type: 'listing', verification_status: 'reviewed', sale_date: day(30) },
  { card_id: 't1', variant: 'Base', price: 500, currency: 'EUR', sample_count: 1, observation_type: 'sold_comp', verification_status: 'pending', sale_date: day(30) },
  { card_id: 't1', variant: 'Base', price: 300, currency: 'EUR', sample_count: 1, observation_type: 'sold_comp', verification_status: 'reviewed', grader: 'PSA', grade: '10', sale_date: day(25) },
  { card_id: 't1', card_variant_id: 'v9', variant: 'Aqua Wave Refractor /199', price: 33, currency: 'EUR', sample_count: 1, observation_type: 'sold_comp', verification_status: 'reviewed', match_level: 'exact', sale_date: day(60) },
  { card_id: 't1', variant: 'Gold', price: 80, currency: 'EUR', sample_count: 1, observation_type: 'sold_comp', verification_status: 'reviewed', sale_date: day(90) }
];
// price_history: una fila repetida de market_observations (Saka 14 € hace 40 días) y una nueva (Saka Gold 7 US$ hace 20 días).
const phRows = [
  { id: 1, card_variant_id: 'v1', observed_at: day(40) + 'T12:00:00+00:00', price: 14, currency: 'EUR', condition: 'Raw / sin graduar', source_url: 'https://example.test/saka', card_variants: { card_id: 't1', variant_name: 'Base', cards: { collection_id: L } } },
  { id: 2, card_variant_id: 'v2', observed_at: day(20) + 'T12:00:00+00:00', price: 7, currency: 'USD', condition: 'Ungraded', source_url: 'https://example.test/tillman', card_variants: { card_id: 't1', variant_name: 'Gold', cards: { collection_id: L } } }
  ,{ id: 3, card_variant_id: 'v9', observed_at: day(60) + 'T12:00:00+00:00', price: 33, currency: 'EUR', condition: 'Raw / sin graduar', source_url: 'https://example.test/aqua', card_variants: { card_id: 't1', variant_name: 'Aqua Wave /199', cards: { collection_id: L } } }
];
const item2 = { id: 't-ci2', cardKey: 'Base|1|Bukayo Saka', variant: 'Base', qty: 1, condition: 'Raw / sin graduar', unitCost: 3, marketValue: 0, saleStatus: 'En colección', notes: 'TEST' };
const item3 = { id: 't-ci3', cardKey: 'Base|1|Bukayo Saka', variant: 'Base', qty: 1, condition: 'PSA 10', unitCost: 3, marketValue: 0, saleStatus: 'En colección', notes: 'TEST' };
const item = { id: 't-ci1', cardKey: 'Base|1|Bukayo Saka', variant: 'Base', qty: 2, condition: 'Raw / sin graduar', unitCost: 5, marketValue: 21, saleStatus: 'En colección', notes: 'TEST' };
const watch = { 'Base|1|Bukayo Saka': { max: 13, offer: 0 } };
const store = { [L]: { prices: {}, favs: [], sales: {}, watch, collectionItems: [item, item2, item3] } };

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
    const origin = new URL(BASE).origin;
    await ctx.route(url => new URL(url).origin !== origin, route => route.abort());
    await ctx.route(/supabase\.co/, route => {
      const u = decodeURIComponent(route.request().url());
      if (u.includes('/collections?')) return route.fulfill({ json: [{ id: L, name: 'Test Collection', season: '2025/26' }] });
      if (u.includes('/market_observations?')) return route.fulfill({ json: u.includes('verification_status=eq.reviewed') ? obs.filter(o => o.verification_status === 'reviewed' && /sold_comp/.test(o.observation_type)) : obs });
      if (u.includes('/price_history?')) return route.fulfill({ json: phRows });
      if (u.includes('/cards?')) { const m = u.match(/player_name=eq\.([^&]+)/); return route.fulfill({ json: m ? cardsRows.filter(r => r.player_name === m[1]) : cardsRows }); }
      return route.fulfill({ json: [] });
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(({ store, L, item, d }) => {
      if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
      localStorage.clear();
      localStorage.setItem('sc_multi_collection_state_v1', JSON.stringify(store));
      localStorage.setItem('sc_active_collection_id', L);
      localStorage.setItem('sc_collection_items', JSON.stringify(store[L].collectionItems));
      localStorage.setItem('sc_watch', JSON.stringify(store[L].watch));
      localStorage.setItem('cardvault_personal_market_refs', JSON.stringify([{ id: 'r1', cardKey: 'Base|1|Bukayo Saka', collectionId: L, variant: 'Base', observation_type: 'sold_comp', price: 12, currency: 'EUR', sale_date: d, sample_count: 1, source_name: 'TEST' }, { id: 'r3', cardKey: "Base|3|Jun'ai Byfield", collectionId: L, variant: 'Base', observation_type: 'sold_comp', price: 4, currency: 'EUR', sale_date: d, sample_count: 1, source_name: 'TEST' }, { id: 'r2', cardKey: 'Base|1|Bukayo Saka', collectionId: L, variant: 'Base', observation_type: 'estimate', price: 777, currency: 'EUR', sale_date: d, sample_count: 1 }]));
      localStorage.setItem('cardvault_value_history_v1', JSON.stringify({ '2000-01-01': { value: 30, cost: 10, copies: 2, valued: 2 } }));
    }, { store, L, item, d: day(10) });
    await page.goto(BASE);
    await page.waitForFunction(() => typeof marketObservationMap !== 'undefined' && Object.keys(marketObservationMap).length > 0, null, { timeout: 15000 });
    const inventoryBefore = await page.evaluate(() => localStorage.getItem('sc_collection_items'));
    await page.waitForFunction(() => (marketObservationMap['Base|1|Bukayo Saka'] || []).some(r => r.origin === 'price_history'), null, { timeout: 8000 }).catch(() => {});
    const ph = await page.evaluate(() => ({ t2: (marketObservationMap['Base|1|Bukayo Saka'] || []).filter(r => r.origin === 'price_history').map(r => r.variant + ' ' + r.price + ' ' + r.currency + ' ' + r.observation_type + ' ' + r.verification_status), sakaDup: (marketObservationMap['Base|1|Bukayo Saka'] || []).filter(r => Number(r.price) === 14).length, pts: cvPriceHistory.salePoints(cards.find(c => key(c) === 'Base|1|Bukayo Saka')).filter(p => p.variant === 'Gold').map(p => p.price + ' ' + p.currency) }));
    check('price_history: la app lee sus ventas y las suma a la carta', ph.t2.length === 1 && /^Gold 7 USD sold_comp reviewed/.test(ph.t2[0]) && ph.pts.includes('7 USD'), JSON.stringify(ph));
    check('Sin graduar: una venta «Ungraded» cuenta como sin graduar', ph.pts.includes('7 USD'), JSON.stringify(ph.pts));
    check('price_history: no duplica una venta que ya está en market_observations', ph.sakaDup === 1, String(ph.sakaDup));
    check('price_history: tampoco la duplica si el nombre de la variante está escrito distinto (mismo card_variant_id)', await page.evaluate(() => (marketObservationMap['Base|1|Bukayo Saka'] || []).filter(r => Number(r.price) === 33).length) === 1);

    await page.waitForSelector('#cvRadarBanner', { timeout: 8000 }).catch(() => {});
    const banner = await page.locator('#cvRadarBanner').count() ? await page.locator('#cvRadarBanner').innerText() : '';
    check('Radar: aviso al abrir si una venta reciente está en tu objetivo', /1 carta de tu radar/.test(banner), banner);
    await page.getByRole('button', { name: 'Cerrar aviso' }).click();
    await page.evaluate(() => { setActiveView('radar'); renderRadar(); });
    const hits = await page.locator('.cv-radar-hits').innerText().catch(() => '');
    check('Radar: lista con última venta y objetivo', /12,00 €/.test(hits) && /objetivo 13,00 €/.test(hits), hits.replace(/\n/g, ' | ').slice(0, 160));

    await page.evaluate(() => cvOpenPlayer('Bukayo Saka'));
    await page.waitForSelector('.cv-explore-price', { timeout: 8000 }).catch(() => {});
    const prices = await page.$$eval('.cv-explore-price', e => e.map(x => x.textContent));
    check('Página de jugador: precio medio por carta (sin pendientes, graduadas ni Gold)', prices.length === 1 && prices[0] === '11,20 €', JSON.stringify(prices));
    await page.evaluate(() => document.getElementById('cvExplore')?.classList.remove('show'));

    await page.evaluate(() => { openCard(encodeURIComponent('Base|1|Bukayo Saka')); window.cardVaultShowCardTab('market'); });
    const block = await page.locator('#cvPanel-market .cv-ph').innerText();
    check('Ficha: última venta (la tuya, la más reciente)', /Última venta\s+12,00 €/.test(block), block.replace(/\n/g, ' | ').slice(0, 160));
    check('Ficha: media ponderada sin anuncios, pendientes, graduadas ni estimaciones', /Media\s+11,20 €/.test(block) && /Ventas\s+5/.test(block));
    check('Ficha: antigüedad del último dato', /Último dato hace 10 días/.test(block));
    check('Ficha: gráfico con 3 puntos', await page.locator('#cvPanel-market .cv-ph svg circle').count() === 3);
    check('Ficha: selector de variantes', (await page.getByRole('button', { name: 'Gold' }).count()) === 1);
    await page.getByRole('button', { name: 'Gold' }).click();
    const gold = await page.locator('#cvPanel-market .cv-ph').innerText();
    check('Variante Gold: aviso de precio antiguo (>60 días)', /precio antiguo/.test(gold));
    check('Variante Gold: una sola venta, sin gráfico inventado', /Solo hay una venta/.test(gold) && await page.locator('#cvPanel-market .cv-ph svg').count() === 0);
    const href = await page.getByRole('link', { name: 'Reportar un error en esta carta' }).getAttribute('href');
    check('Reportar error abre una incidencia con la carta', href.startsWith('https://github.com/') && decodeURIComponent(href).includes('Base · 1 · Bukayo Saka'));

    // Mejora 1: valor estimado con confianza y explicación, en euros con la moneda original, y ventas excluibles.
    await page.getByRole('button', { name: 'Base', exact: true }).click();
    const est = await page.locator('#cvPanel-market .cv-est').innerText().catch(() => '');
    check('Valor estimado: importe, confianza de 1 a 5 y explicación', /Valor estimado\s+\d+,\d{2} €/.test(est) && /[1-5]\/5/.test(est) && /Mediana de \d+ ventas? de los últimos \d+ días/.test(est), est.replace(/\n/g, ' | '));
    await page.evaluate(() => { cvFx.set({ date: '2026-12-24', rates: { USD: 1.25 } }); personalMarketRefs.push({ id: 'usd1', cardKey: 'Base|1|Bukayo Saka', collectionId: activeCollectionId, variant: 'Base', observation_type: 'sold_comp', price: 15, currency: 'USD', sale_date: new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10), sample_count: 1, source_name: 'TEST USD' }); openCard(encodeURIComponent('Base|1|Bukayo Saka')); window.cardVaultShowCardTab('market'); });
    const usd = await page.locator('#cvPanel-market .cv-ph').innerText();
    check('Moneda: la venta en dólares se pasa a euros y se ve la original', /Última venta\s+12,00 €\s*\(15,00 US\$\)/.test(usd) && /convertida a euros con el cambio del BCE del 2026-12-24/.test(usd), usd.replace(/\n/g, ' | ').slice(0, 300));
    await page.locator('#cvPanel-market .cv-ph-sales summary').click();
    page.once('dialog', d => d.accept());
    await page.locator('#cvPanel-market .cv-ph-sale', { hasText: 'TEST USD' }).getByRole('button', { name: 'Excluir' }).click();
    await page.waitForTimeout(200);
    const exAfter = await page.locator('#cvPanel-market .cv-ph').innerText();
    check('Excluir: la venta deja de contar en la última venta y queda marcada', !/15,00 US\$\)\s*\n?\s*Media/.test(exAfter) && /Última venta\s+12,00 €\s*\n/.test(exAfter) && /1 excluida/.test(exAfter), exAfter.replace(/\n/g, ' | ').slice(0, 300));
    check('Excluir: se guarda en el dispositivo', await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('cardvault_excluded_sales_v1') || '{}')).includes('usd1')));
    check('Excluir: tampoco cuenta en el precio de referencia', await page.evaluate(() => cvPriceHistory.salePoints(cards.find(c => key(c) === 'Base|1|Bukayo Saka')).every(p => p.id !== 'usd1')));
    await page.locator('#cvPanel-market .cv-ph-sale', { hasText: 'TEST USD' }).getByRole('button', { name: 'Volver a contar' }).click();
    check('Excluir: se puede volver a contar', await page.evaluate(() => !Object.keys(JSON.parse(localStorage.getItem('cardvault_excluded_sales_v1') || '{}')).includes('usd1')));
    const rep = await page.locator('#cvPanel-market .cv-ph-sale').filter({ hasNotText: 'tuya' }).first().getByRole('link', { name: 'Reportar' }).getAttribute('href').catch(() => '');
    check('Reportar: las ventas de la nube se pueden reportar con sus datos', rep.startsWith('https://github.com/') && /Venta%20err%C3%B3nea/.test(rep), rep.slice(0, 120));
    await page.locator('#cvPanel-market .cv-ph-range[data-range="30"]').click();
    check('Gráfica: rangos de tiempo (30 días, 90 días, 1 año, todo)', await page.locator('#cvPanel-market .cv-ph-range').count() === 4 && await page.locator('#cvPanel-market .cv-ph-range[aria-pressed="true"]').getAttribute('data-range') === '30');
    await page.evaluate(() => { personalMarketRefs = personalMarketRefs.filter(r => r.id !== 'usd1'); });
    await page.getByRole('button', { name: '⇄ Comparar', exact: true }).click();
    check('Comparar: la carta queda marcada', (await page.getByRole('button', { name: '✓ En comparación' }).count()) === 1);
    await page.evaluate(() => { closeModal(); openCard(encodeURIComponent('Base|2|Malik Tillman')); window.cardVaultShowCardTab('market'); });
    const empty = await page.locator('#cvPanel-market .cv-ph').innerText();
    check('Carta sin ventas: estado vacío sin precio', /no hay ventas cerradas/.test(empty) && !/€/.test(empty));
    await page.getByRole('button', { name: '⇄ Comparar', exact: true }).click();
    await page.evaluate(() => closeModal());
    await page.locator('#cvCmpFab').click();
    const cmpRows = await page.locator('.cv-cmp-table tbody tr').count();
    const cmpText = await page.locator('#cvCmp').innerText();
    check('Comparar: 2 cartas, gráfico y tabla', cmpRows === 2 && await page.locator('.cv-cmp-svg').count() === 1 && /Bukayo Saka/.test(cmpText) && /Malik Tillman/.test(cmpText), cmpText.replace(/\n/g, ' | ').slice(0, 200));
    await page.keyboard.press('Escape');
    await page.evaluate(() => { openCard(encodeURIComponent('Base|2|Malik Tillman')); window.cardVaultShowCardTab('market'); });
    await page.getByRole('button', { name: /Añadir una venta/ }).click();
    const form = await page.evaluate(() => ({ view: activeView, card: document.getElementById('marketManualCard').value, type: document.getElementById('marketManualType').value }));
    check('«Añadir una venta» abre Mercado con la carta elegida', form.view === 'market' && form.card === 'Base|2|Malik Tillman' && form.type === 'sold_comp', JSON.stringify(form));

    await page.evaluate(() => { setActiveView('collection'); renderCollection(); });
    const vh = await page.locator('#cvValueHistory').innerText();
    check('Colección: evolución del valor 30 → 42 €', /30,00 €.*42,00 €.*\+12,00 €/s.test(vh), vh.replace(/\n/g, ' | ').slice(0, 160));
    if (process.env.SHOT_DIR) await page.locator('#cvPanel').screenshot({ path: process.env.SHOT_DIR + '/panel.png' }).catch(() => {});
    const panel = await page.locator('#cvPanel').innerText().catch(() => '');
    check('Panel: valor, cambio, sin valorar y radar', /Valor\s+42,00 €/.test(panel) && /\+12,00 € en 7 días/.test(panel) && /Sin valorar\s+2/.test(panel) && /Radar\s+1/.test(panel), panel.replace(/\n/g, ' | ').slice(0, 200));
    check('Panel: últimas ventas de tus cartas (la más reciente primero)', /Últimas ventas de tus cartas\s+1 · Bukayo Saka\s+12,00 €/.test(panel));
    await page.locator('#cvPanel [data-panel="fill"]').click();
    const nav = await page.evaluate(() => ({ view: activeView, scope: document.getElementById('priceFinderScope').value }));
    check('Panel: «Valorar con medias» abre Precios › Mi colección', nav.view === 'pricefinder' && nav.scope === '__mine__', JSON.stringify(nav));
    await page.evaluate(() => { setActiveView('cards'); document.getElementById('catalogSort').value = 'price'; render(); });
    const order = await page.evaluate(() => { const t = document.getElementById('cardView').innerText; return [t.indexOf('Bukayo Saka'), t.indexOf('Byfield'), t.indexOf('Malik Tillman')]; });
    check('Catálogo: «Con precio primero»', order[0] >= 0 && order[0] < order[1] && order[1] < order[2], JSON.stringify(order));
    await page.evaluate(() => { setActiveView('collection'); renderCollection(); });
    const hist = await page.evaluate(() => JSON.parse(localStorage.getItem('cardvault_value_history_v1')));
    check('Colección: foto de hoy guardada', !!hist[new Date().toISOString().slice(0, 10)] && hist['2000-01-01'].value === 30);
    const dl = page.waitForEvent('download');
    await page.evaluate(() => exportJSON());
    const file = await (await dl).path();
    const backup = JSON.parse(require('node:fs').readFileSync(file, 'utf8'));
    check('Backup incluye la evolución del valor', backup.valueHistory && backup.valueHistory['2000-01-01'] && backup.valueHistory['2000-01-01'].value === 30);
    const merged = await page.evaluate(() => { const n = cvPriceHistory.mergeHistory({ '2000-01-01': { value: 999 }, '2001-01-01': { value: 50 }, 'x': { value: 1 } }); const h = cvPriceHistory.readHistory(); return { n, keep: h['2000-01-01'].value, add: h['2001-01-01'] && h['2001-01-01'].value, bad: !!h.x }; });
    check('Restaurar backup añade días sin pisar los existentes', merged.n === 1 && merged.keep === 30 && merged.add === 50 && !merged.bad, JSON.stringify(merged));
    await page.evaluate(() => { setActiveView('pricefinder'); });
    await page.selectOption('#priceFinderScope', '__mine__');
    await page.waitForFunction(() => /con precio/.test(document.getElementById('priceFinderSuggestions').innerText), null, { timeout: 8000 }).catch(() => {});
    const mineTxt = await page.locator('#priceFinderSuggestions').innerText();
    check('Precios › Mi colección: lista tus cartas con precio y valor estimado', /1 carta\(s\) de tu colección · 1 con precio/.test(mineTxt) && /33,00\s€/.test(mineTxt) && /Tienes ×4/.test(mineTxt) && /Media 11,00\s€/.test(mineTxt) && !/Malik/.test(mineTxt), mineTxt.replace(/\n/g, ' | ').slice(0, 220));
    if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + '/mine.png' }).catch(() => {});
    await page.locator('.price-finder-suggestion').first().click();
    await page.waitForTimeout(300);
    check('Precios › Mi colección: elegir una carta la selecciona', /Bukayo Saka/.test(await page.locator('#priceFinderSelected').innerText()));
    await page.fill('#priceFinderSearch', 'zzz');
    await page.evaluate(() => priceFinderSuggest());
    check('Precios › Mi colección: filtra por texto', /Ninguna carta de tu colección/.test(await page.locator('#priceFinderSuggestions').innerText()));
    check('Precios: las colecciones siguen en el selector', await page.locator('#priceFinderScope option').count() >= 3);
    check('Inventario intacto', inventoryBefore === await page.evaluate(() => localStorage.getItem('sc_collection_items')));
    await page.evaluate(() => { document.getElementById('priceFinderSearch').value = ''; priceFinderSuggest(); });
    await page.waitForSelector('.price-finder-fill', { timeout: 8000 }).catch(() => {});
    const fillTxt = await page.locator('.price-finder-fill').innerText().catch(() => '');
    check('Valorar con la media: solo la copia Base sin graduar y sin valor', /en 1 copia sin valorar/.test(fillTxt), fillTxt);
    page.once('dialog', d => d.accept());
    await page.locator('.price-finder-fill').click();
    await page.waitForTimeout(500);
    const after = await page.evaluate(() => globalInventoryRecords().map(x => x.id + ':' + x.marketValue).sort().join(','));
    check('Valorar con la media: no pisa valores ni toca graduadas', after === 't-ci1:21,t-ci2:11,t-ci3:0', after);
    // Ventas en directo: las coincidencias exactas se guardan en el dispositivo, sin duplicar y sin mezclar graduadas.
    await page.locator('.price-finder-suggestion').first().click();
    await page.waitForTimeout(300);
    const pc = await page.evaluate(() => ({ name: priceFinderCard.name, code: priceFinderCard.code }));
    const base = '2025/26 Topps Test Collection ' + pc.name + ' #' + pc.code;
    await page.route('**/api/market-search', r => r.fulfill({ json: { ok: true, sales: [
      { title: base, price: 12, currency: 'EUR', soldAt: '2026-12-01', url: 'https://example.com/s1', marketplace: 'eBay' },
      { title: base, price: 14, currency: 'EUR', soldAt: '2026-12-05', url: 'https://example.com/s2', marketplace: 'eBay' },
      { title: base + ' PSA 10', price: 90, currency: 'EUR', soldAt: '2026-12-05', url: 'https://example.com/s3', marketplace: 'eBay' },
      { title: 'Otro jugador cualquiera', price: 3, currency: 'EUR', soldAt: '2026-12-05', url: 'https://example.com/s4', marketplace: 'eBay' }
    ] } }));
    const refsBefore = await page.evaluate(() => personalMarketRefs.length);
    await page.evaluate(() => { window.CV_LIVE_SALES_ENABLED = true; }); // circuito para una fuente oficial futura
    await page.click('#priceFinderLive');
    await page.waitForFunction(() => /Ventas cerradas encontradas/.test(document.getElementById('priceFinderResult').innerText), null, { timeout: 8000 }).catch(() => {});
    const live1 = await page.locator('#priceFinderResult').innerText();
    const saved = await page.evaluate(() => personalMarketRefs.filter(r => r.auto));
    check('Ventas en directo: guarda solo las coincidencias exactas sin graduar', /2 ventas nuevas guardadas/.test(live1) && saved.length === 2 && saved.every(r => r.condition === 'Sin graduar' && r.observation_type === 'sold_comp' && r.source_url) && JSON.parse(await page.evaluate(() => localStorage.getItem('cardvault_personal_market_refs'))).length === refsBefore + 2, live1.replace(/\n/g, ' | ').slice(0, 200));
    await page.click('#priceFinderLive');
    await page.waitForFunction(() => !document.getElementById('priceFinderLive').disabled, null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(200);
    const live2 = await page.locator('#priceFinderResult').innerText();
    check('Ventas en directo: repetir la búsqueda no duplica', !/guardada/.test(live2) && await page.evaluate(() => personalMarketRefs.length) === refsBefore + 2);
    check('Ventas en directo: las ventas guardadas aparecen en la evolución de la carta', await page.evaluate(k => cvPriceHistory.salePoints(cards.find(c => key(c) === k)).filter(p => p.mine && /130point/.test(p.source)).length === 2, await page.evaluate(() => key(priceFinderCard))));
    // Mejora 2: cola de revisión en Registros. Lo pendiente no cuenta hasta que decides; solo cambia tus datos.
    await page.evaluate(() => { closeModal?.(); setActiveView('market'); renderMarket(); });
    const q = await page.locator('#cvReviewQueue').innerText().catch(() => '');
    check('Cola de revisión: muestra solo la venta pendiente de la nube (500 €)', /Cola de revisión/.test(q) && /1 por revisar/.test(q) && /500,00\s€/.test(q) && !/tuya/.test(q), q.replace(/\n/g, ' | ').slice(0, 900));
    const saka = () => page.evaluate(() => cvPriceHistory.salePoints(cards.find(c => key(c) === 'Base|1|Bukayo Saka')).some(p => p.price === 500));
    check('Cola de revisión: lo pendiente no cuenta', !(await saka()));
    await page.locator('#cvReviewQueue .cv-review-item', { hasText: '500,00' }).getByRole('button', { name: 'Contar para mí' }).click();
    check('Cola de revisión: «Contar para mí» la suma a tus precios', await saka() && /Cuenta para ti/.test(await page.locator('#cvReviewQueue').innerText()));
    check('Cola de revisión: la decisión se guarda en el dispositivo', await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('cardvault_review_ok_v1') || '{}')).length === 1));
    await page.locator('#cvReviewQueue .cv-review-item', { hasText: '500,00' }).getByRole('button', { name: 'Deshacer' }).click();
    await page.locator('#cvReviewQueue .cv-review-item', { hasText: '500,00' }).getByRole('button', { name: 'Descartar' }).click();
    check('Cola de revisión: «Descartar» la deja fuera y se puede deshacer', !(await saka()) && /Descartada/.test(await page.locator('#cvReviewQueue').innerText()) && await page.locator('#cvReviewQueue .cv-review-item', { hasText: '500,00' }).getByRole('button', { name: 'Deshacer' }).count() === 1);
    const rq = await page.locator('#cvReviewQueue').getByRole('link', { name: 'Reportar' }).getAttribute('href');
    check('Cola de revisión: se puede reportar a CardVault', rq.startsWith('https://github.com/') && /Revisar%20venta/.test(rq));
    check('Inventario intacto tras guardar ventas', after === await page.evaluate(() => globalInventoryRecords().map(x => x.id + ':' + x.marketValue).sort().join(',')));
    check('Sin errores JavaScript', errors.length === 0, errors.join(' | '));
  } finally { await browser.close(); }
  const ok = results.filter(Boolean).length;
  console.log('\n' + ok + '/' + results.length + ' comprobaciones correctas');
  process.exit(ok === results.length ? 0 : 1);
})();

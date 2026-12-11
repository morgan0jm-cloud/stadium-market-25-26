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
  { id: 't2', collection_id: L, card_number: '2', player_name: 'Malik Tillman', team_name: 'Test FC', subset: 'Base' }
];
const obs = [
  { card_id: 't1', variant: 'Base', price: 10, currency: 'EUR', sample_count: 3, observation_type: 'sold_comp_summary', verification_status: 'reviewed', match_level: 'exact', sale_date: day(120) },
  { card_id: 't1', variant: 'Base', price: 14, currency: 'EUR', sample_count: 1, observation_type: 'sold_comp', verification_status: 'reviewed', match_level: 'exact', sale_date: day(40) },
  { card_id: 't1', variant: 'Base', price: 99, currency: 'EUR', sample_count: 1, observation_type: 'listing', verification_status: 'reviewed', sale_date: day(30) },
  { card_id: 't1', variant: 'Base', price: 500, currency: 'EUR', sample_count: 1, observation_type: 'sold_comp', verification_status: 'pending', sale_date: day(30) },
  { card_id: 't1', variant: 'Base', price: 300, currency: 'EUR', sample_count: 1, observation_type: 'sold_comp', verification_status: 'reviewed', grader: 'PSA', grade: '10', sale_date: day(25) },
  { card_id: 't1', variant: 'Gold', price: 80, currency: 'EUR', sample_count: 1, observation_type: 'sold_comp', verification_status: 'reviewed', sale_date: day(90) }
];
const item = { id: 't-ci1', cardKey: 'Base|1|Bukayo Saka', variant: 'Base', qty: 2, condition: 'Raw / sin graduar', unitCost: 5, marketValue: 21, saleStatus: 'En colección', notes: 'TEST' };
const store = { [L]: { prices: {}, favs: [], sales: {}, watch: {}, collectionItems: [item] } };

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const origin = new URL(BASE).origin;
    await ctx.route(url => new URL(url).origin !== origin, route => route.abort());
    await ctx.route(/supabase\.co/, route => {
      const u = decodeURIComponent(route.request().url());
      if (u.includes('/collections?')) return route.fulfill({ json: [{ id: L, name: 'Test Collection', season: '2025/26' }] });
      if (u.includes('/market_observations?')) return route.fulfill({ json: obs });
      if (u.includes('/cards?')) return route.fulfill({ json: cardsRows });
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
      localStorage.setItem('sc_collection_items', JSON.stringify([item]));
      localStorage.setItem('cardvault_personal_market_refs', JSON.stringify([{ id: 'r1', cardKey: 'Base|1|Bukayo Saka', collectionId: L, variant: 'Base', observation_type: 'sold_comp', price: 12, currency: 'EUR', sale_date: d, sample_count: 1, source_name: 'TEST' }, { id: 'r2', cardKey: 'Base|1|Bukayo Saka', collectionId: L, variant: 'Base', observation_type: 'estimate', price: 777, currency: 'EUR', sale_date: d, sample_count: 1 }]));
      localStorage.setItem('cardvault_value_history_v1', JSON.stringify({ '2000-01-01': { value: 30, cost: 10, copies: 2, valued: 2 } }));
    }, { store, L, item, d: day(10) });
    await page.goto(BASE);
    await page.waitForFunction(() => typeof marketObservationMap !== 'undefined' && Object.keys(marketObservationMap).length > 0, null, { timeout: 15000 });
    const inventoryBefore = await page.evaluate(() => localStorage.getItem('sc_collection_items'));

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

    await page.evaluate(() => { closeModal(); openCard(encodeURIComponent('Base|2|Malik Tillman')); window.cardVaultShowCardTab('market'); });
    const empty = await page.locator('#cvPanel-market .cv-ph').innerText();
    check('Carta sin ventas: estado vacío sin precio', /no hay ventas cerradas/.test(empty) && !/€/.test(empty));
    await page.getByRole('button', { name: /Añadir una venta/ }).click();
    const form = await page.evaluate(() => ({ view: activeView, card: document.getElementById('marketManualCard').value, type: document.getElementById('marketManualType').value }));
    check('«Añadir una venta» abre Mercado con la carta elegida', form.view === 'market' && form.card === 'Base|2|Malik Tillman' && form.type === 'sold_comp', JSON.stringify(form));

    await page.evaluate(() => { setActiveView('collection'); renderCollection(); });
    const vh = await page.locator('#cvValueHistory').innerText();
    check('Colección: evolución del valor 30 → 42 €', /30,00 €.*42,00 €.*\+12,00 €/s.test(vh), vh.replace(/\n/g, ' | ').slice(0, 160));
    const hist = await page.evaluate(() => JSON.parse(localStorage.getItem('cardvault_value_history_v1')));
    check('Colección: foto de hoy guardada', !!hist[new Date().toISOString().slice(0, 10)] && hist['2000-01-01'].value === 30);
    check('Inventario intacto', inventoryBefore === await page.evaluate(() => localStorage.getItem('sc_collection_items')));
    check('Sin errores JavaScript', errors.length === 0, errors.join(' | '));
  } finally { await browser.close(); }
  const ok = results.filter(Boolean).length;
  console.log('\n' + ok + '/' + results.length + ' comprobaciones correctas');
  process.exit(ok === results.length ? 0 : 1);
})();

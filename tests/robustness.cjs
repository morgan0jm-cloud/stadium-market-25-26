// Robustez: datos guardados dañados, almacenamiento lleno, catálogos de más de 1.000 cartas,
// fallos del buscador de ventas y enlaces peligrosos. Solo datos ficticios; red externa bloqueada.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const BASE = process.env.CARDVAULT_URL || 'http://127.0.0.1:4173';
const L = '9a79ed29-a28a-4ce4-9c22-684574d47ff8';
const results = [];
function check(name, ok, detail) { results.push(!!ok); console.log((ok ? 'OK   ' : 'FAIL ') + name + (ok || !detail ? '' : ' · ' + detail)); }


// Supabase falso (en memoria) para probar la sincronización con la nube sin tocar ningún servicio real.
const FAKE_SUPABASE = `(function(){
  const cloud = window.__cloud = window.__cloud || { row: null, writes: 0 };
  function builder(){
    const q = { op: 'select', filters: [], body: null };
    const exec = () => {
      const match = r => r && q.filters.every(([k, v]) => String(r[k]) === String(v));
      if (q.op === 'select') return { data: cloud.row && match(cloud.row) ? { updated_at: cloud.row.updated_at, payload: cloud.row.payload } : null, error: null };
      if (q.op === 'update') { if (match(cloud.row)) { Object.assign(cloud.row, q.body); cloud.writes++; return { data: [{ updated_at: cloud.row.updated_at }], error: null }; } return { data: [], error: null }; }
      if (q.op === 'insert') { if (cloud.row) return { data: null, error: { message: 'duplicado' } }; cloud.row = Object.assign({}, q.body); cloud.writes++; return { data: [{ updated_at: cloud.row.updated_at }], error: null }; }
      if (q.op === 'upsert') { cloud.row = Object.assign({}, q.body); cloud.writes++; return { data: null, error: null }; }
    };
    const b = {
      select(){ return b; }, eq(k, v){ q.filters.push([k, v]); return b; }, order(){ return b; }, limit(){ return b; },
      update(o){ q.op = 'update'; q.body = o; return b; }, insert(o){ q.op = 'insert'; q.body = o; return b; }, upsert(o){ q.op = 'upsert'; q.body = o; return b; },
      maybeSingle(){ return Promise.resolve(exec()); }, then(res, rej){ return Promise.resolve(exec()).then(res, rej); }
    };
    return b;
  }
  const db = { from: () => builder() };
  const user = { id: 'u-test', email: 'prueba@example.com' };
  window.supabase = { createClient(){ return {
    schema: () => db, from: () => builder(),
    auth: { getSession: async () => ({ data: { session: { user } }, error: null }), onAuthStateChange(){ return { data: { subscription: { unsubscribe(){} } } }; }, signInWithOtp: async () => ({}), signOut: async () => ({}) },
    storage: { from: () => ({ list: async () => ({ data: [], error: null }) }) }
  }; } };
})();`;

const flags = { marketFail: false, cardsFail: false };
const bigCards = Array.from({ length: 1138 }, (_, i) => ({ id: 'big-' + i, collection_id: L, card_number: String(i + 1), player_name: 'Jugador Ficticio ' + (i + 1), team_name: 'Test FC', subset: 'Base' }));

async function newPage(browser, init, cloud) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route(u => !u.toString().startsWith(BASE), r => r.abort());
  // Con nube simulada el supabase-js falso no puede cumplir el integrity del real: solo en estas pruebas se quita del HTML.
  if (cloud) await ctx.route(u => { const x = new URL(u.toString()); return x.origin === BASE && (x.pathname === '/' || x.pathname === '/index.html'); }, async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/ integrity="[^"]*"/, '') }); });
  if (cloud) await ctx.route(/(cdn\.jsdelivr\.net\/npm\/@supabase|\/assets\/vendor\/supabase-js-[\d.]+\.js)/, r => r.fulfill({ contentType: 'application/javascript', body: FAKE_SUPABASE }));
  await ctx.route(/supabase\.co/, r => {
    const u = decodeURIComponent(r.request().url());
    if (u.includes('/collections?')) return r.fulfill({ json: [{ id: L, name: 'Test Collection', season: '2025/26' }] });
    if (u.includes('/market_observations?') && flags.marketFail) return r.fulfill({ status: 500, json: { message: 'fallo simulado' } });
    if (u.includes('/cards?') && flags.cardsFail) return r.fulfill({ status: 503, json: { message: 'sin conexión simulada' } });
    if (u.includes('/cards?')) {
      const off = Number((u.match(/[?&]offset=(\d+)/) || [])[1] || 0), lim = Number((u.match(/[?&]limit=(\d+)/) || [])[1] || 1000);
      return r.fulfill({ json: bigCards.slice(off, off + Math.min(lim, 1000)) }); // como Supabase: nunca más de 1.000
    }
    return r.fulfill({ json: [] });
  });
  const page = await ctx.newPage();
  const errors = [], dialogs = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => { dialogs.push(d.message()); return page.__policy ? page.__policy(d) : d.accept(); });
  if (init) await page.addInitScript(init);
  await page.goto(BASE + '/');
  await page.waitForTimeout(2500);
  return { page, errors, ctx, dialogs };
}

(async () => {
  const browser = await chromium.launch();
  try {
    // 1. Un dato guardado ilegible ya no deja la app en blanco y se aparta sin borrarlo.
    {
      const { page, errors, ctx } = await newPage(browser, () => { if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.setItem('sc_prices', '{roto'); localStorage.setItem('sc_favs', 'null'); } });
      check('Dato dañado: la app arranca y muestra cartas', await page.locator('#cards > *').count() > 0);
      check('Dato dañado: aviso visible', /estaban dañados/.test(await page.locator('.cv-corrupt-banner').first().innerText().catch(() => '')));
      check('Dato dañado: se conserva el texto original aparte', await page.evaluate(() => localStorage.getItem('cardvault_corrupt_sc_prices')) === '{roto');
      check('Dato dañado: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 1b. A1: la clave de ventas graduadas dañada tampoco deja el catálogo vacío.
    {
      const { page, errors, ctx } = await newPage(browser, () => { if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.setItem('cardvault_graded_market_refs', '{roto'); } });
      check('A1 ventas graduadas dañadas: el catálogo se pinta', await page.locator('#cards > *').count() > 0);
      check('A1 ventas graduadas dañadas: se conserva el texto original aparte', await page.evaluate(() => localStorage.getItem('cardvault_corrupt_cardvault_graded_market_refs')) === '{roto');
      await page.reload(); await page.waitForTimeout(2000);
      check('A1 ventas graduadas dañadas: al recargar también funciona', await page.locator('#cards > *').count() > 0);
      check('A1 ventas graduadas dañadas: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 1c. A12: los documentos de estado reflejan el catálogo actual y el README no niega la sincronización.
    {
      const fs = require('node:fs');
      const docs = fs.readdirSync(path.join(__dirname, '..', 'docs')).filter(f => /^ESTADO-TECNICO-\d{4}-\d{2}-\d{2}\.md$/.test(f)).sort();
      const latest = docs.length ? fs.readFileSync(path.join(__dirname, '..', 'docs', docs[docs.length - 1]), 'utf8') : '';
      check('A12 estado técnico: recoge 64.258 cartas, 557.275 variantes y 281 colecciones', /64\.258/.test(latest) && /557\.275/.test(latest) && /281/.test(latest), docs.join(','));
      const readme = fs.readFileSync(path.join(__dirname, '..', 'README.txt'), 'utf8');
      check('A12 README: no dice que no hay sincronización y no tiene \\n literales', !/not synced between devices/.test(readme) && !readme.includes('\\n'), readme.slice(0, 120));
    }
    // 2. Catálogo de 1.138 cartas: se cargan todas aunque Supabase devuelva 1.000 por petición.
    {
      const { page, errors, ctx } = await newPage(browser);
      const n = await page.evaluate(() => cards.length);
      check('Catálogo grande: se cargan las 1.138 cartas', n === 1138, String(n));
      // 3. Almacenamiento lleno: aviso visible en lugar de perder el cambio en silencio.
      await page.evaluate(() => { const orig = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/^sc_/.test(k)) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return orig.call(this, k, v); }; collectionItems.push({ id: 'q-1', cardKey: key(cards[0]), variant: 'Base', qty: 1 }); persist(); });
      check('Almacenamiento lleno: aviso visible', /No se ha podido guardar/.test(await page.locator('#cvStorageAlert').innerText().catch(() => '')));
      check('Almacenamiento lleno: la app sigue funcionando', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 4. Buscador de ventas: fallos en español, reintento solo cuando la fuente arranca, sin guardar nada.
    {
      const { page, errors, ctx } = await newPage(browser);
      await page.evaluate(() => { window.CV_LIVE_SALES_ENABLED = true; }); // circuito listo para una fuente oficial futura
      let calls = 0, mode = 'warm';
      await page.route('**/api/market-search', r => {
        calls++;
        if (mode === 'warm') return r.fulfill({ status: 503, json: { ok: false, code: 'UPSTREAM_WARMING', error: 'La fuente de ventas se está iniciando. Vuelve a intentarlo en unos segundos.' } });
        if (mode === 'limit') return r.fulfill({ status: 429, json: { ok: false, code: 'UPSTREAM_RATE_LIMIT', error: 'La fuente de ventas ha alcanzado su límite de consultas. Inténtalo más tarde.' } });
        return r.fulfill({ json: { ok: true, sales: [{ title: 'Venta con enlace peligroso', price: 5, currency: 'EUR', soldAt: '2026-12-01', url: 'javascript:alert(1)', marketplace: 'eBay' }] } });
      });
      await page.evaluate(() => setActiveView('pricefinder'));
      await page.fill('#priceFinderSearch', 'Jugador Ficticio');
      const before = await page.evaluate(() => personalMarketRefs.length);
      await page.click('#priceFinderLive');
      await page.waitForTimeout(7500);
      check('Ventas: la fuente arrancando se reintenta una sola vez', calls === 2, String(calls));
      check('Ventas: el botón vuelve a estar activo', !(await page.locator('#priceFinderLive').isDisabled()));
      mode = 'limit'; calls = 0;
      await page.click('#priceFinderLive');
      await page.waitForTimeout(800);
      const txt = await page.locator('#priceFinderResult').innerText();
      check('Ventas: límite de la fuente en español y sin reintento', calls === 1 && /límite de consultas/.test(txt), txt.slice(0, 120));
      mode = 'ok';
      await page.click('#priceFinderLive');
      await page.waitForTimeout(800);
      check('Ventas: un enlace javascript: no se convierte en enlace', await page.locator('#priceFinderResult a[href^="javascript"]').count() === 0);
      check('Ventas: sin carta seleccionada no se guarda nada', await page.evaluate(() => personalMarketRefs.length) === before);
      check('Ventas: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 5. A4: la fuente 130point/ReefAPI está retirada. El endpoint no llama a nadie aunque exista la clave.
    {
      process.env.REEFAPI_API_KEY = 'dummy-test-key';
      const mod = await import(pathToFileURL(path.join(__dirname, '..', 'api', 'market-search.js')).href);
      let fetched = 0; const realFetch = global.fetch; global.fetch = async () => { fetched++; return { ok: true, status: 200, json: async () => ({ data: [] }) }; };
      let status = 0, json = null;
      const res = { setHeader() {}, status(s) { status = s; return this; }, json(j) { json = j; return this; } };
      await mod.default({ method: 'POST', body: { query: 'jugador ficticio uno' }, headers: {}, socket: {} }, res);
      global.fetch = realFetch;
      check('A4 fuente retirada: el endpoint responde 410 SOURCE_REMOVED', status === 410 && json?.code === 'SOURCE_REMOVED', status + ' ' + JSON.stringify(json));
      check('A4 fuente retirada: no llama a ningún tercero', fetched === 0, String(fetched));
      check('A4 fuente retirada: nunca devuelve la clave', !JSON.stringify(json).includes('dummy-test-key'));
    }
    // 5b. A4 en la app: por defecto no se consulta ninguna fuente de ventas; solo enlaces a las tiendas.
    {
      const { page, errors, ctx } = await newPage(browser);
      let calls = 0; await page.route(/\/api\/market-search/, r => { calls++; return r.fulfill({ status: 410, json: { ok: false } }); });
      await page.evaluate(() => openCard(encodeURIComponent('Base|5|Jugador Ficticio 5'))); await page.waitForTimeout(300);
      const sec = await page.$eval('#cardSoldPhotos', e => ({ t: e.innerText, links: [...e.querySelectorAll('a')].map(a => a.href), btn: e.querySelectorAll('button').length }));
      check('A4 ficha: sin botón de fotos de 130point, con enlaces a eBay y Cardmarket', sec.btn === 0 && sec.links.some(h => h.includes('ebay.es')) && sec.links.some(h => h.includes('cardmarket')) && !/130point/.test(sec.t), JSON.stringify(sec));
      await page.evaluate(() => { closeModal?.(); setActiveView('pricefinder'); });
      await page.fill('#priceFinderSearch', 'Jugador Ficticio'); await page.click('#priceFinderLive'); await page.waitForTimeout(400);
      const txt = await page.locator('#priceFinderResult').innerText();
      check('A4 Precios: explica que la búsqueda en directo está desactivada', /desactivada/.test(txt), txt.slice(0, 160));
      check('A4: ninguna llamada a /api/market-search', calls === 0, String(calls));
      check('A4: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 6. Sincronización con la nube: nunca sobrescribe una copia que este dispositivo no conoce.
    {
      const T1 = '2026-12-01T10:00:00.000Z';
      const seed = (known) => `window.__cloud = window.__cloud || { row: { user_id: 'u-test', payload: { otro: 'dispositivo' }, updated_at: '${T1}' }, writes: 0 }; if (!sessionStorage.s) { sessionStorage.s = 1; localStorage.setItem('cardvault_cloud_autosync_v1', '1'); ${known ? `localStorage.setItem('cardvault_cloud_known_version_v1', '${known}');` : ''} }`;
      const run = async (known) => {
        const { page, errors, ctx } = await newPage(browser, seed(known), true);
        await page.evaluate(() => { collectionItems.push({ id: 'cloud-1', cardKey: key(cards[0]), variant: 'Base', qty: 1 }); persist(); });
        await page.waitForTimeout(3000);
        const r = await page.evaluate(() => ({ writes: window.__cloud.writes, payload: window.__cloud.row.payload, msg: document.getElementById('cloudMessage')?.textContent || '', banner: document.getElementById('cvSyncAlert')?.innerText || '', auto: localStorage.getItem('cardvault_cloud_autosync_v1'), known: localStorage.getItem('cardvault_cloud_known_version_v1') }));
        await ctx.close();
        return { r, errors };
      };
      const unknown = await run(null);
      check('Nube: copia desconocida en la nube → pausa sin sobrescribir', unknown.r.writes === 0 && unknown.r.payload.otro === 'dispositivo' && /pausada/.test(unknown.r.msg) && unknown.r.auto === null, JSON.stringify(unknown.r).slice(0, 200));
      const stale = await run('2026-11-01T10:00:00.000Z');
      check('Nube: copia más nueva de otro dispositivo → pausa sin sobrescribir', stale.r.writes === 0 && stale.r.payload.otro === 'dispositivo' && /pausada/.test(stale.r.msg), JSON.stringify(stale.r).slice(0, 200));
      const same = await run(T1);
      check('Nube: copia conocida → se sincroniza y se recuerda la nueva versión', same.r.writes >= 1 && !same.r.payload.otro && same.r.known && same.r.known !== T1, JSON.stringify(same.r).slice(0, 200));
      check('Nube: la pausa se avisa fuera del panel Datos', /pausada/.test(unknown.r.banner) && /Abrir Datos/.test(unknown.r.banner), unknown.r.banner);
      check('Nube: si todo va bien no hay aviso', same.r.banner === '', same.r.banner);
      check('Nube: sin errores JavaScript', [unknown, stale, same].every(x => x.errors.length === 0), [unknown, stale, same].map(x => x.errors.join(' | ')).join(' / '));
    }
    // 6b. A7: la copia en la nube guarda la evolución del valor y la restaura sin perder la local.
    {
      const T1 = '2026-12-01T10:00:00.000Z';
      const seed = `window.__cloud = window.__cloud || { row: { user_id: 'u-test', payload: { otro: 'dispositivo' }, updated_at: '${T1}' }, writes: 0 }; if (!sessionStorage.s) { sessionStorage.s = 1; localStorage.setItem('cardvault_cloud_autosync_v1', '1'); localStorage.setItem('cardvault_cloud_known_version_v1', '${T1}'); localStorage.setItem('cardvault_value_history_v1', JSON.stringify({ '2026-12-10': { value: 12, cost: 5, copies: 2 } })); localStorage.setItem('cardvault_excluded_sales_v1', JSON.stringify({ 'venta-x': { reason: 'manual' } })); }`;
      const { page, errors, ctx } = await newPage(browser, seed, true);
      page.__policy = d => d.accept();
      await page.evaluate(() => { collectionItems.push({ id: 'cloud-vh', cardKey: key(cards[0]), variant: 'Base', qty: 1 }); persist(); });
      await page.waitForTimeout(3000);
      const vh = await page.evaluate(() => window.__cloud.row.payload.valueHistory || null);
      check('A7 nube: la copia incluye la evolución del valor', !!vh && vh['2026-12-10']?.value === 12, JSON.stringify(vh));
      check('Mejora 1 nube: la copia incluye las ventas excluidas', await page.evaluate(() => !!window.__cloud.row.payload.excludedSales?.['venta-x']));
      await page.evaluate(() => { const p = window.__cloud.row.payload; p.valueHistory = { '2026-11-01': { value: 7, cost: 3, copies: 1 } }; window.__cloud.row.updated_at = new Date().toISOString(); localStorage.setItem('cardvault_value_history_v1', JSON.stringify({ '2026-12-10': { value: 12, cost: 5, copies: 2 } })); });
      await page.evaluate(() => document.getElementById('cloudLoad').click()); await page.waitForTimeout(2500);
      const after = await page.evaluate(() => JSON.parse(localStorage.getItem('cardvault_value_history_v1') || '{}'));
      check('A7 nube: al restaurar recupera la evolución sin borrar la local', after['2026-11-01']?.value === 7 && after['2026-12-10']?.value === 12, JSON.stringify(after));
      check('A7 nube: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 6c. A8: supabase-js se sirve desde el propio dominio con integrity, y funciona sin acceso a CDNs externos.
    {
      const { page, errors, ctx } = await newPage(browser);
      const tag = await page.evaluate(() => { const s = [...document.scripts].find(x => /supabase/.test(x.src)); return s ? { src: s.src, integrity: s.integrity, cors: s.crossOrigin } : null; });
      check('A8 supabase-js: se carga desde el propio dominio', !!tag && tag.src.startsWith(BASE + '/assets/vendor/'), JSON.stringify(tag));
      check('A8 supabase-js: lleva integrity (SRI)', !!tag && /^sha384-/.test(tag.integrity || ''), JSON.stringify(tag));
      check('A8 supabase-js: disponible aunque los CDNs externos estén bloqueados', await page.evaluate(() => typeof window.supabase?.createClient === 'function'));
      check('A8: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 7. Precios de referencia que no cargan: aviso con reintento en lugar de «sin precio» en silencio.
    {
      flags.marketFail = true;
      const { page, errors, ctx } = await newPage(browser);
      check('Precios: el fallo de carga se avisa', /No se han podido cargar los precios/.test(await page.locator('#cvPriceAlert').innerText().catch(() => '')));
      const alertBox = await page.locator('#cvPriceAlert').boundingBox();
      check('Precios: el aviso es una franja compacta (≤ 64 px a 390 px)', !!alertBox && alertBox.height <= 64, JSON.stringify(alertBox));
      check('Precios: la explicación sigue disponible para lectores de pantalla', /Tus datos y tus propios registros no se han tocado/.test(await page.locator('#cvPriceAlert').textContent()));
      flags.marketFail = false;
      await page.click('#cvPriceAlert [data-notice-action="0"]');
      await page.waitForTimeout(1500);
      check('Precios: al reintentar con éxito el aviso desaparece', await page.locator('#cvPriceAlert').count() === 0);
      check('Precios: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 8. Importar backup: se guarda al momento aunque el catálogo no cargue, y no se sigue sin punto de recuperación.
    {
      const seedItems = () => { if (!sessionStorage.i) { sessionStorage.i = 1; localStorage.setItem('sc_collection_items', JSON.stringify([{ id: 'orig-1', cardKey: 'Base|1|Jugador Ficticio 1', variant: 'Base', qty: 1 }])); } };
      const backup = { version: 4, exported_at: '2026-12-10', activeCollectionId: L, collectionStateStore: { [L]: { prices: {}, favs: [], sales: {}, watch: {}, collectionItems: [{ id: 'imp-1', cardKey: 'Base|2|Jugador Ficticio 2', variant: 'Base', qty: 3 }] } } };
      const importFile = (page, data) => page.evaluate(async d => {
        const file = new File([JSON.stringify(d)], 'b.json', { type: 'application/json' });
        const input = document.querySelector('input[type=file][accept=".json"]');
        const dt = new DataTransfer(); dt.items.add(file); input.files = dt.files;
        importJSON({ target: input });
        await new Promise(r => setTimeout(r, 2500));
      }, data);
      const stored = page => page.evaluate(() => { const s = JSON.parse(localStorage.getItem('sc_multi_collection_state_v1') || '{}'); return Object.values(s).flatMap(x => (x.collectionItems || []).map(i => i.id)); });
      {
        const { page, errors, ctx, dialogs } = await newPage(browser, seedItems);
        await page.evaluate(() => { window.CardVaultSafety.snapshotChecked = async () => ({ ok: false }); });
        page.__policy = d => /punto de recuperación/.test(d.message()) ? d.dismiss() : d.accept();
        await importFile(page, backup);
        const ids = await stored(page);
        check('Importar: sin punto de recuperación se pregunta antes', dialogs.some(m => /punto de recuperación/.test(m)), dialogs.join(' | '));
        check('Importar: si se cancela, los datos no cambian', ids.includes('orig-1') && !ids.includes('imp-1'), ids.join(','));
        check('Importar (cancelado): sin errores JavaScript', errors.length === 0, errors.join(' | '));
        await ctx.close();
      }
      {
        const { page, errors, ctx, dialogs } = await newPage(browser, seedItems);
        flags.cardsFail = true;
        await importFile(page, backup);
        flags.cardsFail = false;
        const ids = await stored(page);
        check('Importar: con el catálogo caído los datos importados quedan guardados', ids.includes('imp-1'), ids.join(','));
        check('Importar: el mensaje no dice que falló la importación', dialogs.some(m => /importado y guardado/.test(m)) && !dialogs.some(m => /No se ha importado/.test(m)), dialogs.join(' | '));
        check('Importar (sin catálogo): sin errores JavaScript', errors.length === 0, errors.join(' | '));
        await ctx.close();
      }
    }
    // 9. Añadir cartas desde archivo: solo suma, conserva todo lo anterior y no duplica.
    {
      const X = '11111111-1111-4111-8111-111111111111', Y = '22222222-2222-4222-8222-222222222222';
      const seed = `if (!sessionStorage.a) { sessionStorage.a = 1; localStorage.setItem('sc_multi_collection_state_v1', JSON.stringify({ '${L}': { prices: { 'Base|1|Jugador Ficticio 1': 9 }, favs: [], sales: {}, watch: {}, collectionItems: [{ id: 'orig-L', cardKey: 'Base|1|Jugador Ficticio 1', variant: 'Base', qty: 2 }] }, '${X}': { prices: {}, favs: [], sales: {}, watch: {}, collectionItems: [{ id: 'orig-X', cardKey: 'Base|5|Otro Ficticio', variant: 'Base', qty: 1 }] } })); localStorage.setItem('sc_active_collection_id', '${L}'); }`;
      const file = { type: 'cardvault-add-items', version: 1, items: [
        { importId: 't-1', collectionId: L, cardKey: 'Base|2|Jugador Ficticio 2', variant: 'Base', qty: 1, unitCost: 3.5, label: 'Ficticia 2' },
        { importId: 't-2', collectionId: X, cardKey: 'Base|6|Otro Ficticio', variant: 'Refractor', qty: 1, unitCost: 1.25, label: 'Ficticia 6' },
        { importId: 't-3', collectionId: Y, cardKey: 'Base|7|Nuevo Ficticio', variant: 'Base', qty: 1, unitCost: 2, label: 'Ficticia 7' } ] };
      const { page, errors, ctx, dialogs } = await newPage(browser, seed);
      const add = () => page.evaluate(async d => {
        const input = document.querySelector('input[type=file][onchange^="addItemsFromFile"]');
        const dt = new DataTransfer(); dt.items.add(new File([JSON.stringify(d)], 'a.json')); input.files = dt.files;
        addItemsFromFile({ target: input }); await new Promise(r => setTimeout(r, 1500));
      }, file);
      const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('sc_multi_collection_state_v1')));
      await add();
      let st = await state();
      const ids = c => (st[c]?.collectionItems || []).map(i => i.id + ':' + (i.importId || ''));
      check('Añadir: se conservan las copias que ya había', ids(L).some(x => x.startsWith('orig-L')) && ids(X).some(x => x.startsWith('orig-X')) && st[L].prices['Base|1|Jugador Ficticio 1'] === 9, JSON.stringify(st).slice(0, 300));
      check('Añadir: se suman las nuevas en cada colección', ids(L).some(x => x.endsWith(':t-1')) && ids(X).some(x => x.endsWith(':t-2')) && ids(Y).some(x => x.endsWith(':t-3')), [ids(L), ids(X), ids(Y)].join(' / '));
      check('Añadir: guarda el precio pagado', st[L].collectionItems.find(i => i.importId === 't-1')?.unitCost === 3.5);
      await add();
      st = await state();
      check('Añadir: el mismo archivo dos veces no duplica', st[L].collectionItems.length === 2 && st[X].collectionItems.length === 2 && st[Y].collectionItems.length === 1 && dialogs.some(m => /ya estaban añadidas/.test(m)), JSON.stringify(st).slice(0, 300));
      await page.evaluate(async () => { const input = document.querySelector('input[type=file][onchange^="addItemsFromFile"]'); const dt = new DataTransfer(); dt.items.add(new File([JSON.stringify({ version: 4, collectionStateStore: {} })], 'b.json')); input.files = dt.files; addItemsFromFile({ target: input }); await new Promise(r => setTimeout(r, 800)); });
      st = await state();
      check('Añadir: un backup completo no se usa aquí y no borra nada', st[L].collectionItems.length === 2 && dialogs.some(m => /No se ha añadido nada/.test(m)));
      check('Añadir: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 10. Un archivo de cartas cargado por error con «Importar backup» también se AÑADE (no sustituye nada).
    {
      const X = '11111111-1111-4111-8111-111111111111';
      const seed = `if (!sessionStorage.a) { sessionStorage.a = 1; localStorage.setItem('sc_multi_collection_state_v1', JSON.stringify({ '${L}': { prices: { 'Base|1|Jugador Ficticio 1': 9 }, favs: [], sales: {}, watch: {}, collectionItems: [{ id: 'orig-L', cardKey: 'Base|1|Jugador Ficticio 1', variant: 'Base', qty: 2 }] } })); localStorage.setItem('sc_active_collection_id', '${L}'); }`;
      const file = { type: 'cardvault-add-items', version: 1, items: [
        { importId: 'b-1', collectionId: L, cardKey: 'Base|2|Jugador Ficticio 2', variant: 'Base', qty: 1, unitCost: 3.5, label: 'Ficticia 2' },
        { importId: 'b-2', collectionId: X, cardKey: 'Base|6|Otro Ficticio', variant: 'Refractor', qty: 1, unitCost: 1.25, label: 'Ficticia 6' } ] };
      const { page, errors, ctx, dialogs } = await newPage(browser, seed);
      await page.evaluate(async d => {
        const input = document.querySelector('input[type=file][onchange^="importJSON"]');
        const dt = new DataTransfer(); dt.items.add(new File([JSON.stringify(d)], 'a.json')); input.files = dt.files;
        importJSON({ target: input }); await new Promise(r => setTimeout(r, 1500));
      }, file);
      const st = await page.evaluate(() => JSON.parse(localStorage.getItem('sc_multi_collection_state_v1')));
      check('Importar backup con archivo de cartas: se añaden y se conserva lo anterior', st[L].collectionItems.some(i => i.id === 'orig-L') && st[L].collectionItems.some(i => i.importId === 'b-1') && (st[X]?.collectionItems || []).some(i => i.importId === 'b-2') && st[L].prices['Base|1|Jugador Ficticio 1'] === 9, JSON.stringify(st).slice(0, 300));
      check('Importar backup con archivo de cartas: no dice «Backup importado»', dialogs.some(m => /Añadidas 2 carta/.test(m)) && !dialogs.some(m => /Backup importado/.test(m)), dialogs.join(' | '));
      check('Importar backup con archivo de cartas: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 11. Fotos de ventas (130point) en la ficha: solo las de la carta exacta, con enlace, y sin guardar nada.
    {
      const { page, errors, ctx } = await newPage(browser);
      let calls = 0;
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
      await page.route(/i\.example\.test/, r => r.fulfill({ contentType: 'image/png', body: png }));
      await page.route(/\/api\/market-search/, r => { calls++; return r.fulfill({ json: { ok: true, sales: [
        { title: '2025-26 Topps Test Collection Jugador Ficticio 5 #5', price: 3, currency: 'EUR', url: 'https://www.ebay.com/itm/1', image: 'https://i.example.test/ok.jpg' },
        { title: '2025-26 Topps Test Collection Jugador Ficticio 5 #50', price: 3, currency: 'EUR', image: 'https://i.example.test/numero.jpg' },
        { title: '2025-26 Topps Test Collection Jugador Ficticio 6 #5', price: 3, currency: 'EUR', image: 'https://i.example.test/jugador.jpg' },
        { title: '2023-24 Topps Test Collection Jugador Ficticio 5 #5', price: 3, currency: 'EUR', image: 'https://i.example.test/temporada.jpg' },
        { title: '2025-26 Topps Test Collection Jugador Ficticio 5 #5', price: 3, currency: 'EUR', image: 'http://i.example.test/inseguro.jpg' },
        { title: '2025-26 Topps Test Collection Jugador Ficticio 5 #5 PSA 10', price: 9, currency: 'EUR', image: null } ] } }); });
      await page.evaluate(() => { window.CV_LIVE_SALES_ENABLED = true; });
      await page.evaluate(() => openCard(encodeURIComponent('Base|5|Jugador Ficticio 5')));
      const before = await page.$$eval('#cardSoldPhotos button', b => b.map(x => x.textContent));
      check('Fotos de ventas: la ficha no consulta nada hasta pulsar el botón', calls === 0 && before.some(t => /Ver fotos de ventas/.test(t)), before.join('|'));
      await page.click('#cardSoldPhotos button'); await page.waitForTimeout(800);
      const imgs = await page.$$eval('#cardSoldPhotos figure img', x => x.map(i => i.getAttribute('src')));
      const links = await page.$$eval('#cardSoldPhotos figure a', x => x.map(a => a.href));
      check('Fotos de ventas: solo la foto de la carta exacta (nombre, número, temporada, https)', imgs.length === 1 && imgs[0] === 'https://i.example.test/ok.jpg', imgs.join(' | '));
      check('Fotos de ventas: enlaza a la venta original', links.length === 1 && links[0].startsWith('https://www.ebay.com/itm/1'), links.join(' | '));
      const stored = await page.evaluate(() => Object.keys(localStorage).map(k => localStorage.getItem(k)).join(' '));
      const art = await page.$eval('#cvModalArt', e => e.innerHTML);
      const visible = await page.$eval('#cardSoldPhotos', e => e.offsetHeight > 0);
      check('Fotos de ventas: visibles en la ficha sin cambiar de pestaña y en el hueco «Sin foto»', visible && art.includes('i.example.test/ok.jpg'), art.slice(0, 200));
      check('Fotos de ventas: no se guardan en el dispositivo', !stored.includes('i.example.test'));
      await page.unroute(/i\.example\.test/); await page.route(/i\.example\.test/, r => r.abort());
      await page.unroute(/\/api\/market-search/);
      await page.route(/\/api\/market-search/, r => r.fulfill({ json: { ok: true, sales: [{ title: '2025-26 Topps Test Collection Jugador Ficticio 5 #5', price: 3, currency: 'EUR', url: 'https://www.ebay.com/itm/2', image: 'https://i.example.test/rota.jpg' }] } }));
      await page.evaluate(() => loadCardSoldPhotos(encodeURIComponent('Base|5|Jugador Ficticio 5'), true)); await page.waitForTimeout(800);
      const fallback = await page.$eval('#cardSoldPhotos', e => ({ links: [...e.querySelectorAll('.sold-photo-open')].map(a => a.href), warn: !!e.querySelector('.sold-photo-warning') }));
      check('Fotos de ventas: si la foto no carga, se avisa y queda el enlace a la venta', fallback.warn && fallback.links.length === 1, JSON.stringify(fallback));
      check('Fotos de ventas: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 12. Fotos de ventas también en la hoja de copias que se abre al tocar una carta en «Colección».
    {
      const seed = `if (!sessionStorage.a) { sessionStorage.a = 1; localStorage.setItem('sc_multi_collection_state_v1', JSON.stringify({ '${L}': { prices: {}, favs: [], sales: {}, watch: {}, collectionItems: [{ id: 'c-5', cardKey: 'Base|5|Jugador Ficticio 5', variant: 'Base', qty: 1, unitCost: 2 }] } })); localStorage.setItem('sc_active_collection_id', '${L}'); }`;
      const { page, errors, ctx } = await newPage(browser, seed);
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
      await page.route(/i\.example\.test/, r => r.fulfill({ contentType: 'image/png', body: png }));
      await page.route(/\/api\/market-search/, r => r.fulfill({ json: { ok: true, sales: [{ title: '2025-26 Topps Test Collection Jugador Ficticio 5 #5', price: 3, currency: 'EUR', url: 'https://www.ebay.com/itm/5', image: 'https://i.example.test/hoja.jpg' }] } }));
      await page.evaluate(() => { window.CV_LIVE_SALES_ENABLED = true; setActiveView('collection'); }); await page.waitForTimeout(600);
      await page.click('[data-cv-group]'); await page.waitForTimeout(400);
      const btn = await page.$eval('#cvGroupSheet .card-sold-photos button', b => b.textContent).catch(() => '');
      check('Colección: la hoja de copias muestra «Ver fotos de ventas»', /Ver fotos de ventas/.test(btn), btn);
      await page.click('#cvGroupSheet .card-sold-photos button'); await page.waitForTimeout(800);
      const imgs = await page.$$eval('#cvGroupSheet .card-sold-photos figure img', x => x.map(i => i.getAttribute('src')));
      check('Colección: la hoja de copias carga la foto de la venta', imgs.length === 1 && imgs[0].includes('hoja.jpg'), imgs.join(' | '));
      check('Colección (fotos): sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 13. Copias guardadas en una colección donde su carta no existe: se detectan y se recolocan solo si su colección es inequívoca.
    {
      const X2 = 'aaaaaaaa-0000-4000-8000-000000000002';
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await ctx.route(u => !u.toString().startsWith(BASE), r => r.abort());
      const card64 = { id: 'k64', collection_id: X2, card_number: '64', player_name: 'Otro Jugador', team_name: 'Test FC', subset: 'Base' };
      await ctx.route(/supabase\.co/, r => {
        const u = decodeURIComponent(r.request().url());
        if (u.includes('/collections?')) return r.fulfill({ json: [{ id: L, name: 'Test Collection', season: '2025/26' }, { id: X2, name: 'Otra Colección', season: '2025/26' }] });
        if (u.includes('/card_variants?id=eq.')) return r.fulfill({ json: [] });
        if (u.includes('/card_variants?card_id=in.(k64')) return r.fulfill({ json: [{ id: 'v-blue', card_id: 'k64', variant_name: 'Blue Mini Diamonds Refractor' }] });
        if (u.includes('/cards?player_name=eq.Otro Jugador')) return r.fulfill({ json: [card64] });
        if (u.includes('/cards?player_name=')) return r.fulfill({ json: [] });
        if (u.includes('/cards?collection_id=eq.' + X2)) return r.fulfill({ json: [card64] });
        if (u.includes('/cards?')) { const off = Number((u.match(/[?&]offset=(\d+)/) || [])[1] || 0); return r.fulfill({ json: bigCards.slice(off, off + 1000) }); }
        return r.fulfill({ json: [] });
      });
      const page = await ctx.newPage();
      const errors = [], dialogs = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('dialog', d => { dialogs.push(d.message()); return d.accept(); });
      await page.addInitScript(`if (!sessionStorage.a) { sessionStorage.a = 1; localStorage.setItem('sc_multi_collection_state_v1', JSON.stringify({ '${L}': { prices: { 'Base|64|Otro Jugador': { estimate: 20 } }, favs: [], sales: {}, watch: {}, collectionItems: [
        { id: 'c-5', cardKey: 'Base|5|Jugador Ficticio 5', variant: 'Base', qty: 1, unitCost: 2 },
        { id: 'o-64', cardKey: 'Base|64|Otro Jugador', variant: 'Blue Mini Diamonds Refractor', qty: 1, unitCost: 15, date: '2026-12-02', serialNumbers: ['76/150'], notes: 'nota', condition: 'Raw / sin graduar', saleStatus: 'En colección' },
        { id: 'o-999', cardKey: 'Base|999|Nadie Existe', variant: 'Base', qty: 1, unitCost: 1 } ] } })); localStorage.setItem('sc_active_collection_id', '${L}'); }`);
      await page.goto(BASE + '/'); await page.waitForTimeout(2500);
      await page.evaluate(() => setActiveView('collection')); await page.waitForTimeout(1500);
      const notice = await page.$eval('#cvRelocateNotice', e => e.hidden ? '' : e.innerText).catch(() => '');
      check('Recolocar: avisa de la copia mal colocada y de la que no tiene colección', /1 copia\(s\) están guardadas/.test(notice) && /Nadie Existe #999/.test(notice), notice);
      const gk = encodeURIComponent(L + '::Base|64|Otro Jugador');
      await page.evaluate(k => openCollectionGroup(decodeURIComponent(k)), gk); await page.waitForTimeout(300);
      const sheet = await page.$eval('#cvGroupSheet', e => ({ text: e.innerText, photos: !!e.querySelector('[data-sold-key]'), ficha: !!e.querySelector('[data-cv-card]') }));
      check('Recolocar: la hoja explica a qué colección pertenece y no ofrece fotos ni ficha rotas', /Otra Colección/.test(sheet.text) && !sheet.photos && !sheet.ficha, JSON.stringify(sheet).slice(0, 300));
      await page.evaluate(() => closeCollectionGroup());
      await page.evaluate(l => openGlobalInventoryCard(l, encodeURIComponent('Base|999|Nadie Existe')), L); await page.waitForTimeout(800);
      const view = await page.evaluate(() => !document.getElementById('collectionView').classList.contains('hide'));
      check('Ver ficha de una carta inexistente: avisa y no salta a la primera pestaña', view && dialogs.some(d => /no existe en/.test(d)), dialogs.join(' | '));
      await page.click('[data-cv-relocate]'); await page.waitForTimeout(2000);
      const st = await page.evaluate(() => JSON.parse(localStorage.getItem('sc_multi_collection_state_v1')));
      const L2 = Object.keys(st).filter(k => k !== 'aaaaaaaa-0000-4000-8000-000000000002');
      const src = st[L] || st[L2[0]];
      const moved = (st['aaaaaaaa-0000-4000-8000-000000000002']?.collectionItems || []).find(x => x.id === 'o-64');
      check('Recolocar: la copia pasa a su colección conservando precio, fecha, numeración y notas', moved && moved.cardKey === 'Base|64|Otro Jugador' && moved.unitCost === 15 && moved.date === '2026-12-02' && moved.serialNumbers[0] === '76/150' && moved.notes === 'nota' && moved.variantId === 'v-blue' && moved.relocatedFrom, JSON.stringify(moved));
      check('Recolocar: las demás copias se quedan donde estaban', src && src.collectionItems.map(x => x.id).sort().join(',') === 'c-5,o-999', JSON.stringify(src && src.collectionItems.map(x => x.id)));
      check('Recolocar: la valoración se copia a su colección sin borrarla del origen', st['aaaaaaaa-0000-4000-8000-000000000002'].prices['Base|64|Otro Jugador'].estimate === 20 && src.prices['Base|64|Otro Jugador'].estimate === 20);
      const snaps = await page.evaluate(() => CardVaultSafety.listSnapshots().then(l => l.map(x => x.reason)));
      check('Recolocar: antes guarda un punto de recuperación', snaps.includes('antes de recolocar copias'), snaps.join(' | '));
      const after = await page.$eval('#cvRelocateNotice', e => e.innerText).catch(() => '');
      check('Recolocar: tras moverla ya no queda aviso de copia mal colocada', !/están guardadas/.test(after) && /Deshacer/.test(after), after);
      await page.click('[data-cv-relocate-undo]'); await page.waitForTimeout(1500);
      const undone = await page.evaluate(() => JSON.parse(localStorage.getItem('sc_multi_collection_state_v1')));
      check('Recolocar: «Deshacer» deja todo como estaba', (undone[L] || undone[L2[0]]).collectionItems.some(x => x.id === 'o-64' && x.cardKey === 'Base|64|Otro Jugador') && !(undone['aaaaaaaa-0000-4000-8000-000000000002']?.collectionItems || []).some(x => x.id === 'o-64'));
      check('Recolocar: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 14. Botón «+» en cada carta del checklist: añade una copia sin abrir la ficha.
    {
      const { page, errors, ctx } = await newPage(browser, null);
      await page.evaluate(() => setActiveView('cards')); await page.waitForTimeout(500);
      const n = await page.locator('#cards .cv-qa-btn').count();
      check('Añadir rápido: cada carta tiene su botón «+»', n > 0 && n === await page.locator('#cards .cv-ctile').count(), String(n));
      await page.locator('#cards .cv-qa-btn').first().click(); await page.waitForTimeout(300);
      check('Añadir rápido: se abre la hoja sin abrir la ficha', await page.$eval('#cvQuickAdd', e => !e.hidden) && !(await page.$eval('#modal', e => e.classList.contains('show'))));
      await page.fill('#qaCost', '3.5'); await page.fill('#qaQty', '2');
      await page.click('[data-qa-save]'); await page.waitForTimeout(500);
      const items = await page.evaluate(() => collectionItems.map(x => ({ k: x.cardKey, q: x.qty, c: x.unitCost, v: x.variant, s: x.saleStatus })));
      check('Añadir rápido: guarda la copia con paralelo, cantidad y precio', items.length === 1 && items[0].q === 2 && items[0].c === 3.5 && items[0].v === 'Base' && items[0].s === 'En colección', JSON.stringify(items));
      const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('sc_multi_collection_state_v1')));
      check('Añadir rápido: queda guardada en el dispositivo', Object.values(stored).some(st => (st.collectionItems || []).some(x => x.unitCost === 3.5)));
      check('Añadir rápido: la hoja se cierra y avisa', await page.$eval('#cvQuickAdd', e => e.hidden) && /Añadida/.test(await page.$eval('#cvToast', e => e.textContent)));
      check('Añadir rápido: la carta muestra «Tengo ×2»', /Tengo ×2/.test(await page.locator('#cards .cv-ctile').first().innerText()));
      check('Añadir rápido: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 15. Herramientas (réplica PriceCharting): lote, centrado, checklist CSV y cambio de valor en Colección.
    {
      const seed = `if (!sessionStorage.a) { sessionStorage.a = 1; localStorage.setItem('sc_multi_collection_state_v1', JSON.stringify({ '${L}': { prices: {}, favs: [], sales: {}, watch: {}, collectionItems: [
        { id: 'h-7', cardKey: 'Base|7|Jugador Ficticio 7', variant: 'Base', qty: 1, unitCost: 2, marketValue: 5, marketHistory: [{ value: 3, date: '2026-12-01' }, { value: 5, date: '2026-12-10' }] } ] } })); localStorage.setItem('sc_active_collection_id', '${L}'); }`;
      const { page, errors, ctx, dialogs } = await newPage(browser, seed);
      await page.evaluate(() => setActiveView('collection')); await page.waitForTimeout(600);
      const tile = await page.locator('[data-cv-group]').first().innerText();
      check('Colección: muestra el cambio de valor desde la valoración anterior', /▲ \+2,00/.test(tile), tile);
      check('Colección: se puede ordenar por cambio de valor', await page.$eval('#collectionSort', s => [...s.options].some(o => o.value === 'change')));
      await page.evaluate(() => setActiveView('tools')); await page.waitForTimeout(300);
      await page.fill('#lotSearch', 'Jugador Ficticio 5'); await page.waitForTimeout(200);
      await page.locator('[data-lot-add]').first().click(); await page.waitForTimeout(200);
      await page.fill('[data-lot-qty="0"]', '2'); await page.fill('[data-lot-value="0"]', '4'); await page.fill('#lotAsk', '6'); await page.waitForTimeout(200);
      const totals = await page.$eval('#lotTotals', e => e.innerText);
      check('Lote: suma el valor y compara con el precio pedido', /8,00/.test(totals) && /75%/.test(totals), totals);
      await page.click('#lotAdd'); await page.waitForTimeout(800);
      const it = await page.evaluate(() => collectionItems.find(x => x.cardKey === 'Base|5|Jugador Ficticio 5'));
      check('Lote: se añade a la colección repartiendo el precio pagado', it && it.qty === 2 && it.unitCost === 3, JSON.stringify(it));
      check('Lote: no toca las copias que ya había', await page.evaluate(() => collectionItems.some(x => x.id === 'h-7' && x.unitCost === 2)));
      await page.click('.tool-card:nth-of-type(2) > summary');
      await page.fill('#ctFL', '2'); await page.fill('#ctFR', '3'); await page.fill('#ctFT', '2.5'); await page.fill('#ctFB', '2.5'); await page.waitForTimeout(100);
      const ct = await page.$eval('#ctResult', e => e.innerText);
      check('Centrado: 60/40 de frente da como máximo PSA 9', /60\/40/.test(ct) && /PSA 9/.test(ct), ct);
      await page.click('.tool-card:nth-of-type(3) > summary');
      const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#ckDownload')]);
      const csv = require('node:fs').readFileSync(await dl.path(), 'utf8');
      check('Checklist CSV: incluye todas las cartas y marca las que tengo', csv.split('\r\n').length === 1139 && /"Jugador Ficticio 5".*"2".*"Tengo"/.test(csv) && /"Falta"/.test(csv), csv.slice(0, 200));
      check('Herramientas: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 16. Carpetas: asignar, filtrar, valor por carpeta, renombrar y quitar sin borrar copias.
    {
      const seed = `if (!sessionStorage.a) { sessionStorage.a = 1; localStorage.setItem('sc_multi_collection_state_v1', JSON.stringify({ '${L}': { prices: {}, favs: [], sales: {}, watch: {}, collectionItems: [
        { id: 'f-1', cardKey: 'Base|1|Jugador Ficticio 1', variant: 'Base', qty: 2, unitCost: 3, marketValue: 5 },
        { id: 'f-2', cardKey: 'Base|2|Jugador Ficticio 2', variant: 'Base', qty: 1, unitCost: 1 } ] } })); localStorage.setItem('sc_active_collection_id', '${L}'); }`;
      const { page, errors, ctx } = await newPage(browser, seed);
      page.__policy = d => d.type() === 'prompt' ? d.accept('Para vender') : d.accept();
      await page.evaluate(() => setActiveView('collection')); await page.waitForTimeout(500);
      await page.evaluate(() => openCollectionGroup(document.querySelector('[data-cv-group*="Jugador Ficticio 1"]').getAttribute('data-cv-group'))); await page.waitForTimeout(200);
      await page.selectOption('#cvGroupSheet [data-cv-folder]', '__new__'); await page.waitForTimeout(400);
      const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('sc_multi_collection_state_v1')));
      let s1 = await st();
      check('Carpetas: la copia queda guardada en la carpeta', s1[L].collectionItems.find(x => x.id === 'f-1').folder === 'Para vender');
      await page.evaluate(() => closeCollectionGroup());
      await page.click('[data-folder="Para vender"]'); await page.waitForTimeout(300);
      const shown = await page.locator('[data-cv-group]').count();
      const info = await page.$eval('.cv-folder-info', e => e.innerText).catch(() => '');
      check('Carpetas: filtra y muestra copias, coste y valor de la carpeta', shown === 1 && /2 copia/.test(info) && /6,00/.test(info) && /10,00/.test(info), shown + ' · ' + info);
      page.__policy = d => d.type() === 'prompt' ? d.accept('PC') : d.accept();
      await page.click('[data-folder-rename]'); await page.waitForTimeout(300);
      s1 = await st();
      check('Carpetas: renombrar cambia todas sus copias', s1[L].collectionItems.find(x => x.id === 'f-1').folder === 'PC');
      await page.click('[data-folder-delete]'); await page.waitForTimeout(300);
      s1 = await st();
      check('Carpetas: quitar la carpeta no borra copias', s1[L].collectionItems.length === 2 && !s1[L].collectionItems.some(x => x.folder));
      check('Carpetas: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 17. A2: más de 1.000 líneas de probabilidades se leen todas (Supabase corta en 1.000 por petición).
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await ctx.route(u => !u.toString().startsWith(BASE), r => r.abort());
      const bigOdds = Array.from({ length: 1261 }, (_, i) => ({ product_name: 'Hobby', configuration: 'Pack', variant_name: 'Paralelo ' + (i + 1), odds_text: '1:' + (i + 2) }));
      await ctx.route(/supabase\.co/, r => {
        const u = decodeURIComponent(r.request().url());
        const page = (rows) => { const off = Number((u.match(/[?&]offset=(\d+)/) || [])[1] || 0), lim = Number((u.match(/[?&]limit=(\d+)/) || [])[1] || 1000); return r.fulfill({ json: rows.slice(off, off + Math.min(lim, 1000)) }); };
        if (u.includes('/collections?')) return r.fulfill({ json: [{ id: L, name: 'Test Collection', season: '2025/26' }] });
        if (u.includes('/odds?')) return page(bigOdds);
        if (u.includes('/cards?')) return page(bigCards);
        return r.fulfill({ json: [] });
      });
      const page = await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message));
      await page.goto(BASE + '/'); await page.waitForTimeout(3000);
      const n = await page.evaluate(() => odds.length);
      check('A2 probabilidades: se cargan las 1.261 líneas, no solo 1.000', n === 1261, String(n));
      check('A2 probabilidades: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 18. A9: selector de colección con buscador, agrupado por temporada y marca, sin colecciones vacías.
    {
      const X2 = 'aaaaaaaa-0000-4000-8000-000000000002', X3 = 'aaaaaaaa-0000-4000-8000-000000000003';
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await ctx.route(u => !u.toString().startsWith(BASE), r => r.abort());
      await ctx.route(/supabase\.co/, r => {
        const u = decodeURIComponent(r.request().url());
        const pg = rows => { const off = Number((u.match(/[?&]offset=(\d+)/) || [])[1] || 0), lim = Number((u.match(/[?&]limit=(\d+)/) || [])[1] || 1000); return r.fulfill({ json: rows.slice(off, off + Math.min(lim, 1000)) }); };
        if (u.includes('/collections?')) return r.fulfill({ json: [
          { id: L, name: '2025/26 Topps Test Collection', season: '2025/26', brand: 'Topps', cards: [{ count: 1138 }] },
          { id: X2, name: '2024/25 Topps Chrome Prueba', season: '2024/25', brand: 'Topps', cards: [{ count: 12 }] },
          { id: X3, name: '2025/26 Colección Vacía', season: '2025/26', brand: 'Topps', cards: [{ count: 0 }] } ] });
        if (u.includes('/cards?') && u.includes(X2)) return pg([{ id: 'x2-1', collection_id: X2, card_number: '1', player_name: 'Jugador Chrome', team_name: 'Test FC', subset: 'Base' }]);
        if (u.includes('/cards?')) return pg(bigCards);
        return r.fulfill({ json: [] });
      });
      const page = await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message));
      await page.goto(BASE + '/'); await page.waitForTimeout(2500);
      const btn = await page.$('#cvColPickerBtn');
      check('A9 selector: hay un botón con la colección activa', !!btn && /Test Collection/.test(await btn.innerText()), btn ? await btn.innerText() : 'sin botón');
      check('A9 selector: el desplegable no muestra colecciones vacías', await page.evaluate(() => [...document.querySelectorAll('#collectionSelect option')].every(o => !/Vacía/.test(o.textContent))));
      if (btn) await btn.click(); await page.waitForTimeout(200);
      const heads = await page.$$eval('#cvColPickList h4', h => h.map(x => x.textContent));
      check('A9 selector: agrupa por temporada y marca, la más reciente primero', heads.length === 2 && /2025\/26 · Topps/.test(heads[0]) && /2024\/25 · Topps/.test(heads[1]), heads.join(' | '));
      check('A9 selector: no lista colecciones vacías', await page.locator('#cvColPickList [data-colpick]').count() === 2);
      await page.fill('#cvColPickSearch', 'chrome'); await page.waitForTimeout(100);
      const found = await page.$$eval('#cvColPickList [data-colpick]', b => b.map(x => x.textContent));
      check('A9 selector: el buscador filtra', found.length === 1 && /Chrome Prueba/.test(found[0]), found.join(' | '));
      await page.click('#cvColPickList [data-colpick]'); await page.waitForTimeout(1500);
      check('A9 selector: elegir cambia de colección', await page.evaluate(X2 => activeCollectionId === X2 && cards.some(c => c.name === 'Jugador Chrome'), X2));
      check('A9 selector: el botón muestra la nueva colección', /Chrome Prueba/.test(await page.locator('#cvColPickerBtn').innerText()));
      check('A9 selector: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 19. Mejora 4: alta sin precio de compra y con origen; no cuenta en el resultado, sí en el valor.
    {
      const seed = `if (!sessionStorage.a) { sessionStorage.a = 1; localStorage.setItem('sc_multi_collection_state_v1', JSON.stringify({ '${L}': { prices: {}, favs: [], sales: {}, watch: {}, collectionItems: [
        { id: 'k-1', cardKey: 'Base|1|Jugador Ficticio 1', variant: 'Base', qty: 1, unitCost: 2, marketValue: 5 } ] } })); localStorage.setItem('sc_active_collection_id', '${L}'); }`;
      const { page, errors, ctx } = await newPage(browser, seed);
      await page.evaluate(() => cvQuickAdd.open(encodeURIComponent('Base|2|Jugador Ficticio 2'))); await page.waitForTimeout(200);
      await page.selectOption('#qaOrigin', 'Sobre');
      await page.click('[data-qa-save]'); await page.waitForTimeout(400);
      const it = await page.evaluate(() => collectionItems.find(x => x.cardKey === 'Base|2|Jugador Ficticio 2'));
      check('Alta sin precio: se guarda sin pedir precio, marcada como coste desconocido y con origen', !!it && it.costUnknown === true && it.origin === 'Sobre' && it.unitCost === 0, JSON.stringify(it));
      await page.evaluate(() => { const x = collectionItems.find(x => x.cardKey === 'Base|2|Jugador Ficticio 2'); x.marketValue = 40; persist(); setActiveView('collection'); renderCollection(); }); await page.waitForTimeout(300);
      const sum = await page.$eval('#collectionSummary', e => e.innerText);
      check('Alta sin precio: el valor la incluye y el resultado no la cuenta como beneficio', /45,00 €/.test(sum) && /\+3,00 €/.test(sum) && /1 copia sin precio de compra/.test(sum), sum.replace(/\n/g, ' | ').slice(0, 220));
      const tile = await page.locator('[data-cv-group*="Jugador Ficticio 2"]').innerText();
      check('Alta sin precio: la carta indica «Sin precio de compra» en vez de un beneficio falso', /Sin precio de compra/.test(tile) && !/\+40,00/.test(tile), tile.replace(/\n/g, ' | '));
      check('Alta sin precio: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 20. Mejora 4: variación diaria por carta y de toda la colección.
    {
      const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
      const seed = `if (!sessionStorage.a) { sessionStorage.a = 1; localStorage.setItem('sc_multi_collection_state_v1', JSON.stringify({ '${L}': { prices: {}, favs: [], sales: {}, watch: {}, collectionItems: [
        { id: 'd-1', cardKey: 'Base|1|Jugador Ficticio 1', variant: 'Base', qty: 1, unitCost: 2, marketValue: 5 } ] } })); localStorage.setItem('sc_active_collection_id', '${L}');
        localStorage.setItem('cardvault_card_day_values_v1', JSON.stringify({ '${y}': { '${L}::Base|1|Jugador Ficticio 1': 3 } }));
        localStorage.setItem('cardvault_value_history_v1', JSON.stringify({ '${y}': { value: 3, cost: 2, copies: 1, valued: 1 } })); }`;
      const { page, errors, ctx } = await newPage(browser, seed);
      await page.evaluate(() => setActiveView('collection')); await page.waitForTimeout(600);
      const tile = await page.locator('[data-cv-group]').first().innerText();
      check('Variación diaria: cada carta muestra el cambio desde ayer', /Hoy ▲ \+2,00 €/.test(tile), tile.replace(/\n/g, ' | '));
      const vh = await page.$eval('#cvValueHistory', e => e.innerText).catch(() => '');
      check('Variación diaria: la colección muestra el cambio desde el día anterior', new RegExp('Desde el ' + y + ': ▲ \\+2,00 €').test(vh), vh.replace(/\n/g, ' | ').slice(0, 200));
      check('Variación diaria: se guarda el valor de hoy por carta', await page.evaluate(L => { const h = JSON.parse(localStorage.getItem('cardvault_card_day_values_v1')); return h[new Date().toISOString().slice(0, 10)]?.[L + '::Base|1|Jugador Ficticio 1'] === 5; }, L));
      check('Variación diaria: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 21. «La busco»: marcar con un toque desde la ficha; queda en el radar y la miniatura lo indica.
    {
      const { page, errors, ctx } = await newPage(browser, `if (!sessionStorage.a) { sessionStorage.a = 1; localStorage.setItem('sc_active_collection_id', '${L}'); }`);
      const k = 'Base|3|Jugador Ficticio 3';
      await page.evaluate(k => openCard(encodeURIComponent(k)), k); await page.waitForTimeout(300);
      const btn = page.locator('#cvWantBtn');
      const vs = await page.evaluate(() => ({ opts: [...document.querySelectorAll('#ciVariant option')].map(o => o.textContent), hint: document.getElementById('ciVariantSourceHint')?.textContent || '' }));
      check('Variantes: sin paralelos en el catálogo, la ficha dice «sin paralelos verificados» y no afirma que la Base esté verificada', /sin paralelos verificados/i.test(vs.hint) && !/Solo se ha verificado/.test(vs.hint), JSON.stringify(vs));
      check('La busco: botón en la ficha', await btn.count() === 1 && /La busco/.test(await btn.innerText()) && (await btn.getAttribute('aria-pressed')) === 'false');
      await btn.click(); await page.waitForTimeout(200);
      check('La busco: un toque la añade al radar y se guarda', await page.evaluate(({ k, L }) => !!watch[k] && !!JSON.parse(localStorage.getItem('sc_multi_collection_state_v1'))[L].watch[k], { k, L }) && (await btn.getAttribute('aria-pressed')) === 'true');
      await page.evaluate(() => { closeModal(); setActiveView('cards'); render(); }); await page.waitForTimeout(300);
      check('La busco: la miniatura muestra «Busco»', /Busco/.test(await page.locator('.card.cv-ctile', { hasText: 'Jugador Ficticio 3' }).first().innerText()));
      await page.evaluate(k => openCard(encodeURIComponent(k)), k); await page.waitForTimeout(200);
      await page.click('#cvWantBtn'); await page.waitForTimeout(200);
      check('La busco: otro toque la quita', await page.evaluate(k => !watch[k], k));
      await page.evaluate(k => { watch[k] = { max: 20, offer: 0 }; persist(); openCard(encodeURIComponent(k)); }, k); await page.waitForTimeout(200);
      page.__policy = d => d.dismiss(); await page.click('#cvWantBtn'); page.__policy = null; await page.waitForTimeout(200);
      check('La busco: si tiene precio objetivo pide confirmación antes de quitarla', await page.evaluate(k => watch[k] && watch[k].max === 20, k));
      check('La busco: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 22. A13: sin onclick en línea en ninguna vista ni en la ficha (todo pasa por el gestor data-cv-act).
    {
      const seed = `if (!sessionStorage.a) { sessionStorage.a = 1; localStorage.setItem('sc_multi_collection_state_v1', JSON.stringify({ '${L}': { prices: {}, favs: [], sales: { 'Base|1|Jugador Ficticio 1': [{ id: 's1', date: '2026-01-01', gross: 5, qty: 1 }] }, watch: { 'Base|2|Jugador Ficticio 2': { max: 3, offer: 0 } }, collectionItems: [
        { id: 'o-1', cardKey: 'Base|1|Jugador Ficticio 1', variant: 'Base', qty: 1, unitCost: 2, marketValue: 5 } ] } })); localStorage.setItem('sc_active_collection_id', '${L}'); }`;
      const { page, errors, ctx } = await newPage(browser, seed);
      const found = new Set();
      const scan = async label => (await page.evaluate(() => [...document.querySelectorAll('[onclick]')].map(e => e.tagName + ' «' + (e.textContent || '').trim().slice(0, 25) + '» ' + e.getAttribute('onclick').slice(0, 40)))).forEach(x => found.add(label + ': ' + x));
      for (const v of ['cards', 'collection', 'data', 'favorites', 'grading', 'market', 'odds', 'pricefinder', 'radar', 'tools']) { await page.evaluate(v => setActiveView(v), v); await page.waitForTimeout(150); await scan(v); }
      await page.evaluate(() => openCard(encodeURIComponent('Base|1|Jugador Ficticio 1'))); await page.waitForTimeout(300);
      await page.evaluate(() => document.querySelectorAll('#modal details').forEach(d => d.open = true)); await scan('ficha');
      const bad = await page.evaluate(() => { const names = new Set([...document.querySelectorAll('[data-cv-act]')].map(e => e.dataset.cvAct)); for (const v of ['cards','collection','data','favorites','grading','market','odds','pricefinder','radar','tools']) { setActiveView(v); document.querySelectorAll('[data-cv-act]').forEach(e => names.add(e.dataset.cvAct)); } return [...names].filter(n => n !== 'pageMore' && (!CV_ACTIONS.has(n) || typeof n.split('.').reduce((o, p) => o == null ? o : o[p], window) !== 'function')); });
      check('A13: cada data-cv-act está permitido y apunta a una función existente', bad.length === 0, bad.join(', '));
      check('A13: index.html no tiene onclick en línea', !/onclick=/.test(require('fs').readFileSync(__dirname + '/../index.html', 'utf8')));
      check('A13: ningún onclick en línea en vistas ni ficha', found.size === 0, [...found].slice(0, 6).join(' | '));
      await page.evaluate(() => closeModal()); await page.evaluate(() => setActiveView('cards')); await page.waitForTimeout(200);
      await page.locator('.cv-ctile-main').first().click(); await page.waitForTimeout(300);
      check('A13: tocar una carta del catálogo sigue abriendo su ficha', await page.evaluate(() => document.getElementById('modal').classList.contains('show')));
      const mod = await page.evaluate(() => ({ script: !!document.querySelector('script[src="/assets/js/price-finder.js"]'), fn: typeof runPriceFinder === 'function' && typeof priceFinderLiveSales === 'function' }));
      check('A13: Precios va en su propio módulo (price-finder.js) y sigue disponible', mod.script && mod.fn && !/function runPriceFinder\(/.test(require('fs').readFileSync(__dirname + '/../assets/js/app.js', 'utf8')), JSON.stringify(mod));
      await page.evaluate(() => setActiveView('pricefinder')); await page.fill('#priceFinderSearch', 'Jugador Ficticio 1'); await page.waitForTimeout(400);
      await page.evaluate(() => document.getElementById('priceFinderAnalyse').click()); await page.waitForTimeout(300);
      check('A13: «Analizar» en Precios sigue respondiendo', ((await page.locator('#priceFinderResult').innerText()) || '').trim().length > 0);
      const mod2 = await page.evaluate(() => ({ script: !!document.querySelector('script[src="/assets/js/card-market.js"]'), fn: ['refreshCardMarketPrice', 'cardSoldPhotosHTML', 'loadCardSoldPhotos', 'cardSalesLiveHTML', 'refreshCardSales', 'cvLiveSalesOn'].every(n => typeof window[n] === 'function') }));
      check('A13: Cardmarket y ventas de la ficha van en card-market.js y siguen disponibles', mod2.script && mod2.fn && !/function refreshCardMarketPrice\(/.test(require('fs').readFileSync(__dirname + '/../assets/js/app.js', 'utf8')), JSON.stringify(mod2));
      await page.evaluate(() => openCard(encodeURIComponent('Base|1|Jugador Ficticio 1'))); await page.waitForTimeout(300);
      check('A13: la ficha sigue mostrando la sección de ventas y Cardmarket', /Cardmarket/.test(await page.locator('#modal').innerText()));
      await page.evaluate(() => closeModal());
      const mod3 = await page.evaluate(() => ({ script: !!document.querySelector('script[src="/assets/js/cardmarket-images.js"]'), fn: typeof startCardmarketImageScan === 'function' && typeof stopCardmarketImageScan === 'function' }));
      check('A13: el escaneo de imágenes de Cardmarket va en cardmarket-images.js y sigue disponible', mod3.script && mod3.fn && !/function startCardmarketImageScan\(/.test(require('fs').readFileSync(__dirname + '/../assets/js/app.js', 'utf8')), JSON.stringify(mod3));
      check('A13: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 23. Foto de ejemplo del diseño: una carta sin foto muestra la de otra del mismo subset, marcada como ejemplo y sin contar como foto propia.
    {
      const { page, errors, ctx } = await newPage(browser, `localStorage.setItem('sc_active_collection_id', '${L}');`);
      const img = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="14"><rect width="10" height="14" fill="red"/></svg>');
      const before = await page.evaluate(() => cards.filter(c => c.section === 'Base' && !cardImage(c)).length);
      await page.evaluate(img => { const k = 'Base|1|Jugador Ficticio 1'; supabaseImageMap[k] = img; imageStatusMap[k] = 'official_preview'; imageNoteMap[k] = { parallel: '', source: 'Prueba' }; cvBuildSampleImages(); setActiveView('cards'); render(); }, img);
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => { const c = cards.find(x => key(x) === 'Base|2|Jugador Ficticio 2'); const s = cardSample(c); return { s: !!s && s.name === 'Jugador Ficticio 1', own: cardImage(c), self: cardSample(cards.find(x => key(x) === 'Base|1|Jugador Ficticio 1')) }; });
      check('Ejemplo de diseño: la carta sin foto recibe la del mismo subset, sin cambiar su foto propia', before > 1 && r.s && r.own === '' && r.self === null);
      const tile = page.locator('.card.cv-ctile', { hasText: 'Jugador Ficticio 2' }).first();
      check('Ejemplo de diseño: la miniatura lo marca como «Ejemplo»', await tile.locator('img.cv-sample-img').count() === 1 && /Ejemplo/.test(await tile.innerText()));
      await page.evaluate(() => openCard(encodeURIComponent('Base|2|Jugador Ficticio 2'))); await page.waitForTimeout(300);
      check('Ejemplo de diseño: la ficha avisa de que no es esta carta', /No es esta carta/i.test(await page.locator('#modal').innerText()));
      check('Ejemplo de diseño: no cuenta en el filtro «con foto»', await page.evaluate(() => !cardImage(cards.find(x => key(x) === 'Base|2|Jugador Ficticio 2'))));
      check('Ejemplo de diseño: sin errores JavaScript', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
    // 24. Fotos de eBay: la ficha sin foto propia pide fotos de anuncios, filtra por jugador y número, enlaza y avisa; sin claves no estorba.
    {
      const { page, errors, ctx } = await newPage(browser, `localStorage.setItem('sc_active_collection_id', '${L}');`);
      const img = 'https://i.ebayimg.com/images/g/test/s-l500.jpg';
      let calls = 0;
      await ctx.route('**/api/ebay-photos**', r => { calls++; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, items: [
        { title: '2025 Topps Jugador Ficticio 2 #2 Refractor', image: img, url: 'https://www.ebay.co.uk/itm/1' },
        { title: 'Otro Jugador #2 Topps', image: img, url: 'https://www.ebay.co.uk/itm/2' } ] }) }); });
      await ctx.route('https://i.ebayimg.com/**', r => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="14"/>' }));
      await page.evaluate(() => openCard(encodeURIComponent('Base|2|Jugador Ficticio 2'))); await page.waitForTimeout(800);
      const box = page.locator('#modal .cv-ebay-photos');
      check('eBay: la ficha sin foto pide fotos automáticamente', calls === 1 && await box.count() === 1);
      check('eBay: solo enseña anuncios del mismo jugador y número, con enlace', await box.locator('figure').count() === 1 && await box.locator('a[href="https://www.ebay.co.uk/itm/1"]').count() === 1);
      check('eBay: avisa de que puede ser otro paralelo y que no se guarda', /otro paralelo/i.test(await box.innerText()) && /no se guardan/i.test(await box.innerText()));
      check('eBay: la ficha incluye el enlace a Fotos en Google', await page.locator('#modal a[href^="https://www.google.com/search?tbm=isch"]').count() >= 1);
      check('eBay: no se guarda nada en el dispositivo', !/ebayimg/.test(await page.evaluate(() => JSON.stringify(localStorage))));
      await page.evaluate(() => closeModal());
      await ctx.unroute('**/api/ebay-photos**');
      await ctx.route('**/api/ebay-photos**', r => r.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ ok: false, code: 'EBAY_NOT_CONFIGURED', error: 'faltan claves' }) }));
      await page.evaluate(() => { for (const k in cvEbayCache) delete cvEbayCache[k]; openCard(encodeURIComponent('Base|3|Jugador Ficticio 3')); }); await page.waitForTimeout(800);
      check('eBay: sin claves en Vercel el bloque desaparece sin errores', await page.locator('#modal .cv-ebay-photos').count() === 0 && errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
  } finally { await browser.close(); }
  const ok = results.filter(Boolean).length;
  console.log('\n' + ok + '/' + results.length + ' comprobaciones correctas');
  process.exit(ok === results.length ? 0 : 1);
})();

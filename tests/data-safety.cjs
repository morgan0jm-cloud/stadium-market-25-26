// Regresión de protección de datos de CardVault.
// Usa SOLO datos ficticios en un navegador aislado y bloquea toda la red externa:
// nunca lee ni modifica el inventario real ni Supabase.
// Uso: servir la carpeta del repo (p. ej. `python3 -m http.server 4173`) y ejecutar
//   CARDVAULT_LOCAL_URL=http://127.0.0.1:4173/ node tests/data-safety.cjs
const { chromium } = require('playwright');
const fs = require('node:fs');

const BASE = process.env.CARDVAULT_LOCAL_URL || 'http://127.0.0.1:4173/';
const L = '9a79ed29-a28a-4ce4-9c22-684574d47ff8';
const U = '3e938d51-3535-47b1-ba31-fdec1c653b36';
const BCN = 'ffffffff-0000-4000-8000-00000000bcn1';
const VIEWPORTS = [[360, 800], [390, 844], [430, 932], [1280, 900]];
const item = (id, cardKey, extra = {}) => ({ id, cardKey, variant: 'Base', qty: 1, condition: 'Raw / sin graduar', unitCost: 2, marketValue: 3, saleStatus: 'En colección', notes: 'TEST', ...extra });
const empty = items => ({ prices: {}, favs: [], sales: {}, watch: {}, collectionItems: items });

const results = [];
function check(name, ok, detail = '') { results.push({ name, ok: !!ok, detail }); console.log((ok ? 'OK   ' : 'FAIL ') + name + (detail ? ' · ' + detail : '')); }

async function newContext(browser, viewport = [390, 844]) {
  const ctx = await browser.newContext({ viewport: { width: viewport[0], height: viewport[1] }, deviceScaleFactor: 1, acceptDownloads: true });
  const origin = new URL(BASE).origin;
  await ctx.route(url => new URL(url).origin !== origin, route => route.abort());
  return ctx;
}
async function openSeeded(ctx, seed) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  await page.goto(BASE);
  await page.evaluate(seed);
  await page.reload();
  await page.waitForFunction(() => typeof globalInventoryRecords === 'function');
  await page.waitForTimeout(800);
  return { page, errors };
}
const seedStore = (store, active) => `(() => { localStorage.clear(); localStorage.setItem('sc_multi_collection_state_v1', ${JSON.stringify(JSON.stringify(store))}); ${active ? `localStorage.setItem('sc_active_collection_id', '${active}');` : ''} const a = ${JSON.stringify(active ? store[active] : Object.values(store)[0])}; if (a) localStorage.setItem('sc_collection_items', JSON.stringify(a.collectionItems)); })()`;
const ids = page => page.evaluate(() => globalInventoryRecords().map(r => r.collectionId.slice(0, 4) + ':' + r.id).sort());

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const base = {}; base[L] = empty([item('t-l1', 'Base|1|Test Uno'), item('t-l2', 'Base|2|Test Dos', { qty: 2 })]); base[U] = empty([item('t-u1', 'Base|1|Test Uno')]); base[BCN] = empty([item('t-b1', 'Base|7|Test Siete')]);

    // 1. Inventario global con varias colecciones (misma carta en dos productos no se confunde)
    {
      const ctx = await newContext(browser);
      const { page, errors } = await openSeeded(ctx, seedStore(base, L));
      const got = await ids(page);
      check('Inventario global reúne todas las colecciones', JSON.stringify(got) === JSON.stringify(['3e93:t-u1', '9a79:t-l1', '9a79:t-l2', 'ffff:t-b1']), got.join(','));
      const same = await page.evaluate(() => globalInventoryRecords().filter(r => r.cardKey === 'Base|1|Test Uno').map(r => r.collectionId));
      check('Misma carta en productos distintos se mantiene separada', same.length === 2 && new Set(same).size === 2);
      // 9. Cerrar y volver a abrir
      await page.reload(); await page.waitForTimeout(800);
      check('Reabrir la app conserva el inventario', (await ids(page)).length === 4);
      check('Sin errores JavaScript (arranque)', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }

    // Arranque sin sc_active_collection_id: no duplicar ejemplares en otra colección
    {
      const store = {}; store[U] = empty([item('t-u1', 'Base|9|Test Nueve')]);
      const ctx = await newContext(browser);
      const { page } = await openSeeded(ctx, seedStore(store, null));
      const got = await ids(page);
      check('Sin colección activa guardada no se duplican cartas', JSON.stringify(got) === JSON.stringify(['3e93:t-u1']), got.join(','));
      await ctx.close();
    }

    // Datos antiguos (solo claves planas, antes del multi-colección) se conservan
    {
      const ctx = await newContext(browser);
      const { page } = await openSeeded(ctx, `(() => { localStorage.clear(); localStorage.setItem('sc_collection_items', JSON.stringify([${JSON.stringify(item('t-old', 'Base|3|Test Antiguo'))}])); })()`);
      const got = await ids(page);
      check('Migración de datos antiguos conserva las cartas', got.includes('9a79:t-old'), got.join(','));
      await ctx.close();
    }

    // Dos pestañas abiertas: lo guardado en una no se pierde al guardar en la otra
    {
      const ctx = await newContext(browser);
      const { page: a } = await openSeeded(ctx, seedStore(base, L));
      const b = await ctx.newPage(); await b.goto(BASE); await b.waitForTimeout(800);
      await a.evaluate(() => { collectionItems.push({ id: 't-tabA', cardKey: 'Base|5|Test Cinco', variant: 'Base', qty: 1, saleStatus: 'En colección' }); persist(); });
      await b.waitForTimeout(300);
      await b.evaluate(() => { favs.push('Base|5|Test Cinco'); persist(); });
      const stored = await a.evaluate(k => JSON.parse(localStorage.getItem('sc_multi_collection_state_v1'))[k].collectionItems.map(x => x.id), L);
      check('Dos pestañas: no se pierde la carta añadida en la otra', stored.includes('t-tabA'), stored.join(','));
      await ctx.close();
    }

    // Añadir, varias copias, editar, eliminar (sobre el estado en memoria y su persistencia)
    {
      const ctx = await newContext(browser);
      const { page, errors } = await openSeeded(ctx, seedStore(base, L));
      await page.evaluate(() => { collectionItems.push({ id: 't-new', cardKey: 'Base|8|Test Ocho', variant: 'Gold Refractor', qty: 3, serialNumbers: [], condition: 'Raw / sin graduar', unitCost: 4, saleStatus: 'En colección' }); persist(); });
      await page.reload(); await page.waitForTimeout(800);
      const added = await page.evaluate(() => globalInventoryRecords().find(r => r.id === 't-new'));
      check('Añadir carta persiste tras recargar', !!added);
      check('Varias copias se registran (qty=3)', added && added.qty === 3);
      await page.evaluate(() => { const x = collectionItems.find(i => i.id === 't-new'); x.qty = 2; persist(); });
      await page.evaluate(() => { const i = collectionItems.findIndex(x => x.id === 't-l1'); collectionItems.splice(i, 1); persist(); });
      await page.reload(); await page.waitForTimeout(800);
      const after = await page.evaluate(() => globalInventoryRecords().map(r => r.id + ':' + r.qty).sort());
      check('Editar y eliminar ejemplar persiste', after.includes('t-new:2') && !after.some(x => x.startsWith('t-l1:')), after.join(','));
      check('Eliminar un ejemplar no afecta a otras colecciones', after.includes('t-u1:1') && after.includes('t-b1:1'));
      check('Sin errores JavaScript (alta/edición)', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }

    // Mi colección: ficha de copias y eliminación en otro producto sin cambiar de catálogo (sin conexión)
    {
      const ctx = await newContext(browser);
      const { page, errors } = await openSeeded(ctx, seedStore(base, L));
      await page.evaluate(() => setActiveView('collection'));
      await page.waitForTimeout(300);
      const tiles = await page.locator('#collectionList .cv-tile').count();
      check('Mi colección muestra una ficha por carta y producto', tiles === 4, String(tiles));
      const cols = await page.locator('#collectionList .cv-grid').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
      check('Dos cartas por fila en móvil', cols === 2, String(cols));
      await page.locator('#collectionList .cv-tile', { hasText: 'Test Siete' }).click();
      check('Tocar una carta abre sus copias', await page.locator('#cvGroupSheet:not([hidden]) .cv-copy').count() === 1);
      await page.locator('#cvGroupSheet [data-cv-delete]').click();
      await page.waitForTimeout(300);
      const after = await ids(page);
      check('Eliminar copia de otro producto funciona sin conexión', !after.includes('ffff:t-b1') && after.length === 3, after.join(','));
      check('El catálogo activo no cambia al eliminar', await page.evaluate(L => activeCollectionId === L, L));
      check('La hoja se cierra al quedarse sin copias', await page.locator('#cvGroupSheet[hidden]').count() === 1);
      await page.reload(); await page.waitForTimeout(800);
      check('La eliminación persiste tras recargar', !(await ids(page)).includes('ffff:t-b1'));
      check('Sin errores JavaScript (Mi colección)', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }

    // Catálogo con fichas: insignia «Tengo ×n», tocar abre la ficha, selección solo bajo demanda
    {
      const ctx = await newContext(browser);
      const { page, errors } = await openSeeded(ctx, seedStore(base, L));
      await page.evaluate(() => { collectionItems.push({ id: 't-cat', cardKey: key(cards[0]), variant: 'Base', qty: 2, saleStatus: 'En colección' }); persist(); });
      await page.reload(); await page.waitForTimeout(900);
      const first = page.locator('#cards .card.cv-ctile').first();
      check('Catálogo en fichas compactas (2 por fila)', await page.evaluate(() => getComputedStyle(document.getElementById('cards')).gridTemplateColumns.split(' ').length) === 2);
      check('La ficha muestra «Tengo ×2»', (await first.locator('.cv-qty').innerText()).includes('×2'));
      check('Barra de selección oculta hasta pulsar «Seleccionar»', await page.locator('#bulkCatalogToolbar').isHidden());
      await first.locator('.cv-ctile-main').click(); await page.waitForTimeout(300);
      check('Tocar una carta del catálogo abre su ficha', await page.locator('#modal.show').count() === 1);
      check('La ficha muestra foto arriba y las copias que tienes', await page.locator('#cvModalArt > *').count() === 1 && (await page.locator('#cvModalOwned').innerText()).includes('2 copias'));
      await page.locator('#cvTab-market').click();
      check('Pestañas de la ficha: Mercado muestra solo su panel', await page.evaluate(() => !document.getElementById('cvPanel-market').hidden && document.getElementById('cvPanel-mine').hidden));
      await page.locator('#btnAddToCollection').click(); await page.waitForTimeout(300);
      check('«＋ Mi colección» vuelve a la pestaña y abre el formulario', await page.evaluate(() => !document.getElementById('cvPanel-mine').hidden && document.getElementById('cvCollectionDetails').open));
      await page.evaluate(() => closeModal());
      await page.locator('#toggleBulkMode').click();
      await page.locator('#cards .cv-ctile-main').nth(1).click();
      check('En modo selección, tocar selecciona en vez de abrir', await page.evaluate(() => bulkSelected.size === 1 && !document.getElementById('modal').classList.contains('show')));
      check('La barra de selección aparece en modo selección', await page.locator('#bulkCatalogToolbar').isVisible());
      const nav = await page.evaluate(() => [...document.querySelectorAll('.bottom-nav .nav-item')].map(n => [parseFloat(getComputedStyle(n).fontSize), n.getBoundingClientRect().height]));
      check('Navegación legible y táctil (≥12px, ≥44px)', nav.every(([f, h]) => f >= 12 && h >= 44), JSON.stringify(nav));
      check('Sin errores JavaScript (catálogo)', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }

    // Mercado y Radar: «Filtros (n)» y estados vacíos con acción
    {
      const ctx = await newContext(browser);
      const { page, errors } = await openSeeded(ctx, seedStore(base, L));
      await page.evaluate(() => setActiveView('market'));
      await page.locator('#mkFiltersToggle').click();
      await page.selectOption('#marketType', 'listing');
      check('Mercado: «Filtros (n)» cuenta los filtros', (await page.locator('#mkFiltersToggle').innerText()) === 'Filtros (1)');
      check('Mercado: sin ventas se muestra un mensaje en vez de cifras a cero', await page.locator('#salesDashboard .cv-empty').count() === 1 && await page.locator('#salesDashboard .stat').count() === 0);
      await page.evaluate(() => setActiveView('radar'));
      check('Radar vacío: mensaje con acción y sin cajas a cero', await page.locator('#radarList [data-cv-goto="cards"]').count() === 1 && await page.locator('#radarSummary').isHidden());
      await page.locator('#radarList [data-cv-goto="cards"]').click();
      check('La acción del radar lleva al catálogo', await page.evaluate(() => !document.getElementById('cardView').classList.contains('hide')));
      check('Sin errores JavaScript (Mercado y Radar)', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }

    // Estilo Siesta: aviso de copia pendiente, «Filtros (n)» y filtros recordados al volver
    {
      const ctx = await newContext(browser);
      const { page, errors } = await openSeeded(ctx, seedStore(base, L));
      await page.evaluate(() => setActiveView('collection'));
      await page.waitForTimeout(300);
      check('Aviso de copia pendiente visible con cambios sin copia', await page.locator('#cvBackupNag:not([hidden]) [data-cv-backup]').count() === 1);
      await Promise.all([page.waitForEvent('download'), page.locator('#cvBackupNag [data-cv-backup]').click()]);
      await page.waitForTimeout(200);
      check('El aviso desaparece tras guardar la copia', await page.locator('#cvBackupNag[hidden]').count() === 1);
      await page.evaluate(() => { collectionItems.push({ id: 't-nag', cardKey: 'Base|4|Test Cuatro', variant: 'Base', qty: 1, saleStatus: 'En colección' }); persist(); renderCollection(); });
      check('El aviso vuelve tras un cambio nuevo', await page.locator('#cvBackupNag:not([hidden])').count() === 1);
      await page.locator('#cvFiltersToggle').click();
      check('«Filtros» despliega el panel', await page.evaluate(() => document.getElementById('collectionFilters').open));
      await page.selectOption('#collectionCondition', 'Raw / sin graduar');
      await page.selectOption('#collectionSort', 'name');
      check('El botón muestra el número de filtros activos', (await page.locator('#cvFiltersToggle').innerText()).includes('(1)'));
      await page.reload(); await page.waitForTimeout(900);
      await page.evaluate(() => setActiveView('collection'));
      const kept = await page.evaluate(() => [document.getElementById('collectionCondition').value, document.getElementById('collectionSort').value]);
      check('Filtros y orden se recuerdan al volver', kept[0] === 'Raw / sin graduar' && kept[1] === 'name', kept.join(','));
      check('Sin errores JavaScript (estilo Siesta)', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }

    // 11. Exportar e importar backup (ida y vuelta) + punto de recuperación previo a importar
    {
      const ctx = await newContext(browser);
      const { page } = await openSeeded(ctx, seedStore(base, L));
      const [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => exportJSON())]);
      const file = await dl.path();
      const backup = JSON.parse(fs.readFileSync(file, 'utf8'));
      check('Backup exportado contiene todas las colecciones', Object.keys(backup.collectionStateStore || {}).length >= 3);
      // Cambiar los datos tras exportar: la importación debe volver al estado del backup.
      await page.evaluate(() => { collectionItems.push({ id: 't-after-export', cardKey: 'Base|6|Test Seis', variant: 'Base', qty: 1, saleStatus: 'En colección' }); persist(); });
      await page.evaluate(() => { const i = document.querySelector('input[type=file][onchange^="importJSON"]'); i.removeAttribute('hidden'); });
      await page.setInputFiles('input[type=file][onchange^="importJSON"]', file);
      await page.waitForTimeout(1500);
      const got = await ids(page);
      check('Importar backup restaura el inventario completo', JSON.stringify(got) === JSON.stringify(['3e93:t-u1', '9a79:t-l1', '9a79:t-l2', 'ffff:t-b1']), got.join(','));
      const snaps = await page.evaluate(async () => (await window.CardVaultSafety.listSnapshots()).map(s => s.reason));
      check('Punto de recuperación al abrir y antes de importar', snaps.includes('al abrir la app') && snaps.includes('antes de importar backup'), snaps.join(','));
      await ctx.close();
    }

    // Punto de recuperación descargable e importable
    {
      const ctx = await newContext(browser);
      const { page } = await openSeeded(ctx, seedStore(base, L));
      await page.evaluate(() => window.cardVaultBootSnapshot);
      const snap = (await page.evaluate(async () => window.CardVaultSafety.listSnapshots()))[0];
      const payload = await page.evaluate(s => window.CardVaultSafety.backupPayload(s), snap);
      check('Punto de recuperación genera backup v4 válido', payload.version === 4 && Object.keys(payload.collectionStateStore).length === 3);
      await ctx.close();
    }

    // 12. Actualizar la app (nueva versión del service worker / recarga) sin perder datos
    {
      const ctx = await newContext(browser);
      const { page } = await openSeeded(ctx, seedStore(base, U));
      const before = await ids(page);
      await page.evaluate(async () => { const r = await navigator.serviceWorker?.getRegistration(); await r?.update(); });
      await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(800);
      const after = await ids(page);
      check('Actualizar/recargar la PWA conserva el inventario', JSON.stringify(before) === JSON.stringify(after) && after.length === 4, after.join(','));
      const active = await page.evaluate(() => activeCollectionId);
      check('Se mantiene la colección activa elegida', active === U || active === L, active);
      await ctx.close();
    }

    // 13/14. Sin errores JS y sin desbordamiento horizontal en las vistas principales
    for (const vp of VIEWPORTS) {
      const ctx = await newContext(browser, vp);
      const { page, errors } = await openSeeded(ctx, seedStore(base, L));
      const overflow = [];
      for (const view of ['cards', 'collection', 'radar', 'market', 'pricefinder', 'favorites', 'odds', 'grading', 'data']) {
        await page.evaluate(v => { try { setActiveView(v) } catch (e) {} }, view);
        await page.waitForTimeout(250);
        const w = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
        if (w.sw > w.cw + 1) overflow.push(view + ' ' + w.sw + '>' + w.cw);
      }
      check(`Sin desbordamiento horizontal ${vp[0]}x${vp[1]}`, overflow.length === 0, overflow.join('; '));
      check(`Sin errores JavaScript ${vp[0]}x${vp[1]}`, errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
  const failed = results.filter(r => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} comprobaciones correctas`);
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

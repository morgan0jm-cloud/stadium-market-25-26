// Ficha de carta: foto y datos clave arriba, contenido en tres pestañas (Mi colección · Mercado · Más).
// Solo reorganiza la presentación: no lee ni escribe datos del inventario.
(function () {
  const modal = document.getElementById('modal');
  if (!modal) return;
  const tabs = [...modal.querySelectorAll('[data-cv-tab]')];
  const panels = [...modal.querySelectorAll('[data-cv-panel]')];

  function showTab(name, focus) {
    tabs.forEach(t => {
      const on = t.dataset.cvTab === name;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    panels.forEach(p => { p.hidden = p.dataset.cvPanel !== name; });
  }
  window.cardVaultShowCardTab = showTab;

  tabs.forEach((t, i) => {
    t.addEventListener('click', () => showTab(t.dataset.cvTab));
    t.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      showTab(next.dataset.cvTab, true);
    });
  });

  // «＋ Mi colección» debe mostrar el formulario aunque se esté en otra pestaña (antes del manejador de app.js).
  document.addEventListener('click', e => {
    const t = e.target && e.target.nodeType === 1 ? e.target : e.target?.parentElement;
    if (t && t.closest('#btnAddToCollection')) showTab('mine');
  }, true);
  // Si algún código abre una sección que está en otra pestaña, se muestra esa pestaña.
  modal.addEventListener('toggle', e => {
    const d = e.target;
    if (!d.open) return;
    const panel = d.closest('[data-cv-panel]');
    if (panel && panel.hidden) showTab(panel.dataset.cvPanel);
  }, true);

  function decorate() {
    const art = document.getElementById('cvModalArt');
    const photo = document.querySelector('#modalPhoto > .card-photo-wrap, #modalPhoto > .photo-placeholder');
    if (art) { art.innerHTML = ''; if (photo) art.appendChild(photo); else art.innerHTML = '<div class="photo-placeholder">Sin foto</div>'; }
    // Las fotos privadas del ejemplar pertenecen a «Mi colección», no al mercado.
    const mine = document.getElementById('cvPanel-mine');
    const own = document.querySelector('#modalPhoto .cv-photo-details');
    // Se quita la sección de la ficha anterior: sus ids repetidos harían que la subida leyera el input viejo.
    if (mine && own) { mine.querySelectorAll('.cv-photo-details').forEach(x => x.remove()); mine.appendChild(own); }
    // Fotos de ventas (130point): bajo la cabecera, visibles sin cambiar de pestaña.
    const head = modal.querySelector('.cv-card-head');
    const sold = document.querySelector('#modalPhoto #cardSoldPhotos');
    if (head && sold) { modal.querySelectorAll('.cv-card-modal > #cardSoldPhotos').forEach(x => x.remove()); head.after(sold); }
    // Sin foto propia: se piden fotos de anuncios de eBay automáticamente (si la API está activada).
    const eb = modal.querySelector('.cv-ebay-photos [data-cv-act="loadEbayPhotos"]');
    if (eb && typeof loadEbayPhotos === 'function' && !document.querySelector('#cvModalArt .card-photo-wrap:not(.cv-sample)')) loadEbayPhotos(eb.dataset.cvArg, true);
    decorateOwned();
  }

  // openCard es una función global de app.js; se envuelve para reorganizar la ficha tras pintarla.
  const original = window.openCard;
  if (typeof original === 'function') {
    window.openCard = function () {
      const result = original.apply(this, arguments);
      try { showTab('mine'); decorate(); } catch (err) { console.warn('CardVault: ficha', err); }
      return result;
    };
  }
  // Al guardar o borrar copias se actualiza el resumen de la cabecera.
  const renderItems = window.renderCardCollectionItems;
  if (typeof renderItems === 'function') {
    window.renderCardCollectionItems = function () {
      const r = renderItems.apply(this, arguments);
      try { if (modal.classList.contains('show')) decorateOwned(); } catch (err) { console.warn('CardVault: ficha', err); }
      return r;
    };
  }
  // cards y currentCard son variables globales (let) de app.js: accesibles por nombre, no como window.*.
  function decorateOwned() {
    const owned = document.getElementById('cvModalOwned');
    if (!owned) return;
    const c = cards.find(x => key(x) === currentCard);
    const info = c ? cardOwnershipInfo(c) : null;
    owned.textContent = info && info.copies ? 'Tienes ' + info.copies + (info.copies === 1 ? ' copia' : ' copias') + ' · ' + info.variants.join(', ') : 'Aún no la tienes en tu colección';
    owned.classList.toggle('is-owned', !!(info && info.copies));
  }
})();

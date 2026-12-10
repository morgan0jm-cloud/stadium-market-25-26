// Mercado y Radar: patrón «Filtros (n)» y estados vacíos útiles en lugar de cajas a cero.
// Solo presentación: no lee ni escribe el inventario más allá de contar lo que ya hay en memoria.
(function () {
  // --- Mercado: buscador + «Filtros (n)» ---
  const toggle = document.getElementById('mkFiltersToggle');
  const panel = document.getElementById('mkFilters');
  const FIELDS = ['marketEvidence', 'marketType', 'marketReview'];
  function updateCount() {
    if (!toggle) return;
    const n = FIELDS.filter(id => (document.getElementById(id)?.value || '') !== '').length;
    toggle.textContent = 'Filtros (' + n + ')';
    toggle.classList.toggle('has-filters', n > 0);
  }
  function setOpen(open) {
    if (!toggle || !panel) return;
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  }
  toggle?.addEventListener('click', () => setOpen(panel.hidden));
  document.getElementById('mkFiltersDone')?.addEventListener('click', () => {
    setOpen(false);
    document.getElementById('marketHighlights')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  FIELDS.forEach(id => document.getElementById(id)?.addEventListener('change', updateCount));
  updateCount();

  const cta = (text, label, view) => '<div class="cv-empty"><p>' + text + '</p>' +
    (label ? '<button type="button" class="cv-btn" data-cv-goto="' + view + '">' + label + '</button>' : '') + '</div>';
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-cv-goto]');
    if (b && typeof setActiveView === 'function') { setActiveView(b.dataset.cvGoto); scrollTo(0, 0); }
  });

  // --- Radar: sin cartas, un único mensaje con acción ---
  const origRadar = window.renderRadar;
  if (typeof origRadar === 'function') {
    window.renderRadar = function () {
      const r = origRadar.apply(this, arguments);
      try {
        const empty = Object.keys(watch).length === 0;
        const summary = document.getElementById('radarSummary');
        if (summary) summary.hidden = empty;
        if (empty) document.getElementById('radarList').innerHTML = cta('Aún no sigues ninguna carta. Abre una carta del catálogo y pulsa «Añadir al radar» para fijar el precio máximo que pagarías.', 'Ir al catálogo', 'cards');
      } catch (err) { console.warn('CardVault: radar', err); }
      return r;
    };
  }

  // --- Historial de ventas: sin ventas, mensaje en lugar de 10 cifras a cero ---
  const origSales = window.renderSalesDashboard;
  if (typeof origSales === 'function') {
    window.renderSalesDashboard = function () {
      const r = origSales.apply(this, arguments);
      try {
        const count = Object.values(sales || {}).reduce((n, arr) => n + (Array.isArray(arr) ? arr.length : 0), 0);
        if (!count) document.getElementById('salesDashboard').innerHTML = cta('Aún no has registrado ventas en este catálogo. Para hacerlo, abre una carta y entra en «Más» → «Registrar una venta».', 'Ir a Mi colección', 'collection');
      } catch (err) { console.warn('CardVault: ventas', err); }
      return r;
    };
  }
  // Repintar una vez por si app.js ya los había dibujado antes de cargar este archivo.
  try { window.renderRadar?.(); window.renderSalesDashboard?.(); } catch (err) { console.warn('CardVault: vistas', err); }
})();

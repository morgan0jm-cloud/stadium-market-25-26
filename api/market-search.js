// CardVault · /api/market-search
// Fuente retirada el 24-12-2026: las ventas llegaban de 130point a través de ReefAPI, que se anuncia como
// alternativa a un scraper de 130point y no muestra permiso de 130point (ver docs/FUENTES-VENTAS-TERMINOS-2026-12-24.md).
// El endpoint ya no llama a ningún tercero ni usa ninguna clave. Una fuente futura solo entrará por API oficial.
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(410).json({
    ok: false,
    code: "SOURCE_REMOVED",
    error: "La búsqueda de ventas en directo está desactivada: la fuente anterior no tenía permiso de 130point. Volverá cuando haya una fuente con API oficial."
  });
}

# Fuentes de ventas: qué permiten los términos (24-12-2026)

Revisión pedida en `replica/README.md` (A3/A4) antes de seguir usando `/api/market-search`.

## ReefAPI (intermediario)

Leído el 24-12-2026 en https://reefapi.com/terms («Last updated November 4, 2026») y https://reefapi.com/docs/130point.

- Se presenta como plataforma que da acceso a «data aggregated from public sources».
- Deja la responsabilidad legal en el cliente: «You are solely responsible for how you use the data you retrieve and for
  ensuring your use complies with all applicable laws, third-party terms, and the rights of others».
- Prohíbe «build a competing bulk-redistribution product». Sobre propiedad: «we don't claim ownership of the underlying
  facts and don't grant rights beyond your lawful use».
- Su página de 130point dice: «Is the 130point API a 130point scraper? It is the managed alternative to a DIY 130point
  scraper», y que se ocupa de «anti-bot defenses, rate limits and IP bans that need rotating residential proxies».
- **No menciona ningún acuerdo, licencia ni permiso de 130point.**

## 130point (fuente original)

- https://130point.com/ y sus páginas de términos responden con el reto de Cloudflare («Just a moment… Enable JavaScript
  and cookies»). No se ha intentado saltar el bloqueo, así que **sus términos no se han podido leer**.
- La auditoría del 3-12-2026 (`docs/AUDITORIA-2026-12-03.md` §6) ya indicaba que 130point no ofrece API pública para
  terceros y recomendaba no hacer scraping.
- Las fotos que se mostraban eran de vendedores de eBay; eBay tampoco ha dado permiso a CardVault para mostrarlas.

## Decisión

No consta permiso de 130point, y el intermediario se anuncia como forma de esquivar sus defensas anti-bot. Las reglas
del proyecto prohíben saltarse bloqueos. **Se retira la fuente**:

- `api/market-search.js` responde `410 SOURCE_REMOVED`, no llama a ningún tercero y no lee `REEFAPI_API_KEY`
  (la variable puede borrarse de Vercel).
- La app ya no consulta ventas ni fotos por defecto. En su lugar enlaza a las búsquedas de vendidos de eBay España,
  eBay.com y Cardmarket, que se abren en la web de cada tienda.
- El circuito de la app (filtro de coincidencias, guardado sin duplicar, gráfica) queda apagado y probado detrás de
  `window.CV_LIVE_SALES_ENABLED`, para una fuente futura con API oficial (eBay Browse/Marketplace Insights, Cardmarket API).
- No se borra nada: las ventas que ya guardaste en el dispositivo siguen ahí.

A3 (límite de consultas y caché en memoria) deja de aplicar: el endpoint ya no gasta ningún cupo. Cuando entre una API
oficial, el límite y la caché deberán guardarse fuera de la memoria de la función, y el endpoint deberá comprobar el
origen de la app.

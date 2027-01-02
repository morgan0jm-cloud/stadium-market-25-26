# Fuentes de ventas europeas: solo por API oficial (mejora 3)

Estado a 25-12-2026: **ninguna activada**. Todas necesitan una cuenta de desarrollador a nombre del propietario de
CardVault; no se ha creado ninguna ni se ha introducido ninguna clave.

| Fuente | Qué da | Acceso | Coste | Qué falta |
| --- | --- | --- | --- | --- |
| eBay Browse API | Anuncios **activos** de eBay.es / .de / .co.uk / .fr / .it (precio pedido, no vendido) | Cuenta gratuita en developer.ebay.com + App ID y Cert ID (OAuth de aplicación) | Gratis dentro del cupo diario | Que el propietario cree la app y guarde las claves como variables de entorno de Vercel |
| eBay Marketplace Insights API | Ventas **cerradas** de los últimos 90 días | Restringida: eBay solo la concede a socios tras solicitud | Gratis si la conceden | Solicitar acceso a eBay; puede denegarse |
| Cardmarket API (MKM) | Precios de guía y ofertas de Cardmarket | Cuenta de vendedor/profesional y aprobación de app dedicada por Cardmarket | Gratis si la aprueban | Solicitud a Cardmarket |

## Cómo entraría en CardVault

- Un endpoint propio por fuente en `api/`, con la clave solo en el servidor, límite de consultas y caché fuera de la
  memoria de la función, y comprobación de origen.
- Los anuncios activos se mostrarían como **anuncios**, nunca como ventas, y no contarían en el valor estimado.
- Las ventas cerradas (Marketplace Insights) entrarían por el circuito ya probado (`CV_LIVE_SALES_ENABLED`): filtro de
  carta exacta, sin duplicar, en euros con la moneda original y excluibles.
- No se guardan fotos de vendedores.

## Fotos de anuncios de eBay (2027-01-02)
- `/api/ebay-photos?q=` usa la Browse API oficial (OAuth de aplicación, scope `https://api.ebay.com/oauth/api_scope`).
- Claves solo en Vercel: `EBAY_CLIENT_ID` (App ID) y `EBAY_CLIENT_SECRET` (Cert ID). Sin ellas responde 503 y la ficha oculta el bloque.
- La ficha sin foto propia pide fotos automáticamente; se muestran con enlace al anuncio, avisando de que puede ser otro paralelo. No se guardan ni en el dispositivo ni en Supabase.
- Límite: 20 búsquedas por minuto e IP en el endpoint; respuestas cacheadas 1 h en la CDN.

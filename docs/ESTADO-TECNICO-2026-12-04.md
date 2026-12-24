# CardVault · Estado técnico verificado

> **Histórico.** Sustituido por [`ESTADO-TECNICO-2026-12-24.md`](ESTADO-TECNICO-2026-12-24.md): hoy hay 64.258 cartas, 557.275 variantes y 281 colecciones.

**Fecha de consulta:** 4 de diciembre de 2026  
**Repositorio:** `morgan0jm-cloud/stadium-market-25-26` · rama `main`  
**Producción:** `https://stadium-market-25-26-web.vercel.app` · versión v95

Este documento recoge comprobaciones de solo lectura realizadas sobre el código de `main`, la base de datos `stadium_market` y el último despliegue READY. No se han modificado tablas, registros, políticas, funciones ni configuración de Supabase.

## 1. Producción y acceso

- Último despliegue verificado: `dpl_4qJKdVGdj8EHLtsR8L7294sQC6Au`, estado `READY`, commit `2dc04c4adfbf2361bc70a70fe2875c423570cb43`.
- CardVault abre sin exigir registro.
- La colección personal se guarda en el navegador; el acceso a sincronización cloud es opcional.
- La persistencia local no sustituye una copia de seguridad: exportar el backup JSON antes de borrar datos del navegador o cambiar de dispositivo.

## 2. Catálogo en Supabase

Consulta agrupada por colección, con conteo de cartas:

| Colección | Cartas |
|---|---:|
| 2025/26 Topps UEFA Stadium Club Chrome | 535 |
| Topps Chrome UEFA Club Competitions | 823 |
| Topps FC Barcelona Team Set | 50 |
| Topps Real Madrid Team Set | 122 |
| 2026/27 Topps Real Madrid Team Set | 49 |
| **Total** | **1.579** |

La base también contiene 35.309 variantes y 1.551 filas de probabilidades (odds). Las colecciones se cargan dinámicamente desde `stadium_market.collections`; el selector no está limitado a las tres colecciones iniciales.

## 3. Búsqueda, orden y filtros

En el código actual están presentes:
- Búsqueda por nombre, equipo, número, sección, tipo y texto de variante.
- Filtro por equipo y categoría/subset.
- Campo específico de número de carta, que reconoce códigos como `SC-9` y números naturales.
- Filtros por tipo de carta, fotografía y estado de colección.
- Orden del checklist por sección y número natural (1, 2, 10, 100), no por orden alfabético simple.

La existencia de estos controles está verificada en el código; queda pendiente la prueba de interacción en navegador móvil con cada colección.

## 4. Fotografías: principal déficit del catálogo

Consulta de cobertura:
- 1.579 cartas totales.
- 11 registros en `stadium_market.card_images`, todos con estado `official_preview` y tipo `front`.
- Solo 2 cartas tienen además `cards.image_url` informado; no se suman a las 11 porque puede haber solapamiento.
- Cobertura visual real: muy baja. La carga actual solo incorpora imágenes `verified` u `official_preview`; no se deben presentar imágenes no verificadas como oficiales.

**Prioridad técnica:** ampliar fotografías oficiales/preview con URL de origen y estado de verificación, empezando por la colección Stadium Club Chrome y las cartas más buscadas. No rellenar masivamente con imágenes de jugadores o cartas distintas.

## 5. Observaciones de mercado

Estado consultado:
- 18 observaciones en total.
- 16 `reviewed` + `exact`.
- 2 `pending_review` + `weak`: Jude Bellingham #19 Yellow /275 y Erling Haaland #55 Pink /250.
- Ambas pendientes no tienen `card_variant_id`; no deben entrar en estadísticas de variantes concretas.

Las 16 observaciones revisadas tienen vínculo a una variante canónica. La columna `variant` conserva el texto de la fuente y `card_variant_id` enlaza la variante normalizada. Por ejemplo, “Blue Green Electric /140” está enlazada a “Blue/Green Electric Charge /140”.

**Alerta de calidad:** la observación de Haaland WS-14 (Warp Speed), 203,50 USD, se aprobó como carta Base, pero el importe sigue siendo anómalo. La aprobación del enlace no certifica que el precio sea representativo; mantenerla señalada hasta revisar el comprobante.

## 6. Compras, lotes y ventas

El código actual registra:
- Precio de compra por copia y fecha de compra.
- Lotes independientes cuando se vuelve a comprar la misma variante.
- Coste medio ponderado del inventario.
- Consumo FIFO al registrar una venta.
- Restauración de los lotes consumidos si se elimina una venta.

La lógica FIFO fue probada anteriormente con dos lotes (2 unidades a 5 € y 2 a 15 €): vender 3 consume 2 × 5 € + 1 × 15 €; al revertir la venta, se recuperan las 4 unidades y el coste medio de 10 €. La fecha de cada compra se conserva en su lote.

## 7. Próximos trabajos recomendados

1. **Fotos reales:** ampliar cobertura con imágenes oficiales/preview verificables y registrar fuente por carta.
2. **QA móvil:** probar cambio de colección, filtros, apertura/guardado de ficha, cámara/galería, persistencia local y backup.
3. **Mercado:** resolver B1 y B2 solo con identificación inequívoca del paralelo; revisar el importe anómalo WS-14 sin borrar la observación a ciegas.
4. **Catálogo:** validar las diferencias de checklist de los Team Sets (122 y 49 cartas) contra sus fuentes oficiales antes de corregir cantidades.
5. **Auth opcional:** mantener intacto el acceso sin cuenta; revisar el enlace mágico solo si se retoma la sincronización cloud.

---
**Límites de esta auditoría:** no se ha ejecutado una prueba E2E real en un móvil; no se ha alterado Supabase; no se han certificado los enlaces de todas las fotografías ni las fuentes externas de cada checklist.

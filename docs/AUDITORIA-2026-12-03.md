# CardVault · Auditoría técnica y plan de mejora

Fecha: 3 de diciembre de 2026 · Rama: `claude/cardvault-master-doc-cdlraj`

Este informe parte del código del repositorio y de la base de datos (`stadium_market`), no de la documentación histórica. Todo lo marcado como "probado" se ha ejecutado; lo marcado como "no verificado" no.

---

## 1. Arquitectura encontrada

| Pieza | Realidad actual |
|---|---|
| Frontend | HTML + JS sin framework. `app.js` (≈98 KB) concentra catálogo, colección, mercado, radar, ventas, graduación, exportación y UI. Uso intensivo de `onclick` inline y variables globales implícitas (ids del DOM). |
| `catalog-data.js` | Copia local de la colección principal: **535 cartas** y 166 grupos de odds. Sirve como arranque offline. |
| Supabase (`stadium_market`) | 3 colecciones: Stadium Club Chrome UCL 25/26 (535 cartas, 290 filas de odds), Real Madrid Team Set (50), FC Barcelona Team Set (50). Total 635 cartas: la cifra "635" del documento maestro es la suma de las tres colecciones, no la colección principal. |
| `cloud-sync.js` | Login por enlace mágico, copia JSON v4 en `user_state`, sincronización automática con detección de conflicto, fotos privadas en `stadium-market-photos`. |
| Edge Functions | `cardmarket-prices` (sin clave configurada) y `thecardapi-sales` (bloqueada por `THECARDAPI_PUBLIC_DISPLAY`). Ambas exigen sesión real y no asignan precio ante coincidencias ambiguas. |
| PWA | `sw.js` + `manifest.webmanifest`. |
| CI | `.github/workflows/extract-pwa.yml` extraía `Stadium_Market_25_26_PWA.zip` (ambos eliminados del repositorio). |

Flujo de datos: el catálogo local se pinta al instante; después se consultan `collections`, `cards`, `odds`, `card_images` y `market_observations` por REST con la clave publicable (solo lectura por RLS). Los datos del usuario viven en `localStorage` (por colección) y opcionalmente en `user_state`.

## 2. Base de datos (auditoría de solo lectura)

**Correcto**
- RLS habilitado en las 11 tablas. Tablas de catálogo y mercado: solo `SELECT` para `anon`/`authenticated`. `user_state` y `user_card_photos`: acceso limitado a `auth.uid()`.
- Bucket `stadium-market-photos` privado, 5 MB, solo JPEG/PNG/WebP; políticas por carpeta `{uid}/…`.
- Claves foráneas con `ON DELETE CASCADE` coherentes; restricciones `CHECK` de precios no negativos y `sample_count > 0`.
- Identidad de carta: `UNIQUE (collection_id, card_number, subset)`. Sin nombres con espacios sobrantes ni equipos/sección nulos. Sin duplicados de odds.
- No se ha tocado nada del esquema `public` (Runnea Club).

**Hallazgos**
1. `card_variants`, `price_sources` y `price_history` están **vacías**: el modelo de variantes existe pero no se usa. Las variantes de la app salen de las odds y de una tabla de tiradas escrita a mano en `app.js`.
2. Nombres de variante no normalizados entre fuentes: las observaciones usan "Yellow /275", "Magenta Mini-Diamonds /399" o "Aqua Mini-Diamond /199", mientras la app ofrece "Yellow Refractor /275" o "Magenta Mini Diamonds /399". Sin un catálogo canónico no se pueden enlazar con fiabilidad.
3. `market_observations`: 18 filas, todas `sold_comp_summary`; **17 en USD y 1 en EUR**. 10 enlazan a una ficha concreta de carta y 8 solo al catálogo general de Comps.
4. Estado escrito de forma inconsistente: "Raw / sin gradear" (errata), "Raw / sin graduar" y "Ungraded".
5. Índices únicos en `collections`: `(name, season)` y `(name, season, region)`. **Corrección:** no son redundantes. `(name, season)` es más estricto, y `region` distingue International / Real Madrid / FC Barcelona. Se mantienen los dos.
6. 15 números de carta se repiten entre `Base` y `Members Only Image Variations` (mismo jugador). Es correcto según el checklist, pero confirma que **el número por sí solo no identifica la carta**: hace falta la sección.
7. Cobertura de imágenes: 11 imágenes `official_preview` (Topps, Collectosk, SetChecklists) más 2 `image_url` en `cards`.

## 3. Errores detectados y corregidos

| # | Error | Efecto | Corrección |
|---|---|---|---|
| 1 | La tarjeta mostraba **"Máx."** con el precio máximo del radar. | Se confundía el objetivo de compra personal con el máximo de mercado, justo lo que el documento maestro prohíbe. | Bloque nuevo: Mín. ref. · Mediana · Máx. ref. de mercado, y aparte "Tu máximo de compra (radar)". |
| 2 | La señal de mercado solo aceptaba EUR. | Con 17 de 18 observaciones en USD, solo 1 carta tenía datos. | Se usa la moneda original, sin convertir ni mezclar monedas. Se indica la moneda y cuántas referencias en otra moneda se han excluido. |
| 3 | Observaciones de catálogo general (no verificables) entraban en la "tendencia". | Precios no comprobables mezclados con referencias verificables. | Solo puntúan las observaciones enlazadas a la ficha concreta de la carta, más las referencias manuales del usuario. Las de catálogo siguen visibles en Mercado, etiquetadas. |
| 4 | La etiqueta "Ventas manuales" se aplicaba a datos externos (Comps/CardZone). | Atribución falsa. | La procedencia se muestra con su recuento: ventas individuales, resúmenes y número de ventas analizadas. |
| 5 | Filtro "Tipo de referencia" en Mercado: las observaciones de la base de datos solo aparecían con "Datos externos". | "Resumen de ventas" mostraba 0 aunque las 18 lo son. | Se filtra por el `observation_type` real. "Datos externos" pasa a ser "Solo datos externos (base de datos)". |
| 6 | Las fichas de Mercado ignoraban el tipo de observación y decían "N venta(s) resumidas" incluso en anuncios o estimaciones. | Un anuncio podía parecer una venta. | Etiqueta por tipo real + nivel de evidencia; "no es venta cerrada" para anuncios y estimaciones. |
| 7 | El botón "Eliminar referencia privada" generaba `onclick="deletePersonalMarketRef(\'id\')"`. | Error de sintaxis: no se podía borrar. | Comillas corregidas. Probado: guardar → filtrar → borrar. |
| 8 | Exportar ventas CSV unía las filas con el texto literal `\n`. | El CSV salía en una sola línea. | Salto de línea real. Probado. |
| 9 | Sincronización: comparaba `updated_at` como texto (`…Z` del cliente frente a `…+00:00` de Postgres). | Falsos conflictos que pausaban la sincronización automática tras guardar. | Comparación por instante y uso del `updated_at` que devuelve la base de datos. |
| 10 | Sincronización: lectura y `upsert` separados, con posible carrera entre dispositivos. | Una copia podía sobrescribir otra. | Escritura condicional: `UPDATE … WHERE updated_at = versión conocida`; si no actualiza nada, se pausa y se avisa. |
| 11 | Restaurar desde la nube (formato v4) no recuperaba los comparables graduados. | Pérdida silenciosa de `gradedMarketRefs` al restaurar. | Se restauran. |
| 12 | El selector de variante de la ficha quedaba vacío. | Selector en blanco (internamente se guardaba "Base"). | Valor por defecto "Base". |
| 13 | El laboratorio PSA comparaba el valor esperado neto con el raw bruto. | Sesgo a favor de graduar. | La venta raw también descuenta la comisión. |
| 14 | El Service Worker servía JS/CSS desde la caché primero. | Si no se subía la versión, los usuarios se quedaban con código antiguo. | Red primero con respaldo en caché para offline. Caché `v73`. |
| 15 | El workflow `extract-pwa.yml` se lanzaba al hacer push del ZIP. | El ZIP contiene un `index.html` monolítico antiguo (nov-2026): extraerlo **sobrescribiría la app actual**. | ZIP y workflow eliminados del repositorio (siguen en el historial de git). |
| 16 | Botón con atributo `class` duplicado y estilos `<style>` en línea en `index.html`. | Reglas de estilo dispersas. | Estilos movidos a `cardvault.css`. |

## 4. Archivos modificados

- `assets/js/app.js`: `marketStatsFor()` y la nueva `cardMarketSignalHTML()`, etiquetas por tipo, filtro de Mercado y correcciones 7, 8, 12 y 13.
- `assets/js/cloud-sync.js`: correcciones 9, 10 y 11.
- `assets/css/cardvault.css`: estilos de proveedores (antes en línea) y nuevo bloque de mercado (mediana destacada, rango debajo, objetivo del radar en otro color).
- `index.html`: sin `<style>` en línea, atributo duplicado corregido y etiqueta del filtro.
- `sw.js`: estrategia de caché y `cardvault-shell-v73`.
- `.github/workflows/extract-pwa.yml`: solo ejecución manual.
- `docs/AUDITORIA-2026-12-03.md`: este informe.

**Cambios de base de datos: ninguno.** Se recomiendan en el apartado 7, pero no se han aplicado sin tu aprobación.

## 5. Pruebas realizadas

Chromium (Playwright) contra un servidor local:
- Anchos 320, 360, 390, 430, 768, 1024 y 1280 px: sin desbordamiento horizontal ni errores JS. 36 cartas por página; 2 columnas hasta 768 px y 3 desde 1024 px.
- Referencia manual: guardar → filtro "Venta individual" (1 resultado) → borrar (0). Correcto.
- Señal de mercado con 3 referencias de prueba (venta, resumen y anuncio): el anuncio queda excluido. Mín. 10 €, mediana 12 €, máx. 14 €, 6 ventas analizadas. Correcto.
- Señal con las observaciones **reales** de la base de datos (inyectadas, porque el contenedor de pruebas no tiene salida a Supabase): Bellingham #19 (USD), Messi #36 (EUR), Henry #56 (USD) y Güler #63 (USD). Haaland #55 queda excluido por enlazar solo al catálogo general, y los paralelos no se aplican a Base. Correcto.
- CSV de ventas: líneas reales. Variante por defecto: "Base". Sintaxis: `node --check` en los 4 JS.

**No probado:** sincronización real entre dos dispositivos con cuenta real, flujo de login por correo, subida de fotos, Android físico ni despliegue en producción (esta rama genera solo una vista previa de Vercel; producción sale de `main`).

## 6. Mercado y precios: comparación de fuentes

| Fuente | API | Gratis | Ventas cerradas | Fútbol / Topps | ¿Mostrar en app pública? | Estado |
|---|---|---|---|---|---|---|
| **SportsCardsPro** | Sí, solo con suscripción de pago; token de 40 caracteres. Descarga CSV solo en el plan "Legendary" ([docs](https://sportscardspro.com/api-documentation), [FAQ](https://www.sportscardspro.com/faq)). | No | Precios guía derivados de ventas y desglosados por graduación (Ungraded, PSA 9, PSA 10…). No reverificado en esta sesión. | La app ya busca en la ruta `soccer-cards-2025-topps-stadium-club-chrome-uefa`; la cobertura carta a carta **no se ha verificado**. | **No verificado**: los términos de redistribución deben confirmarse por escrito antes de mostrar datos. | Candidata nº 1 por cobertura de grados y coste predecible. |
| **The Card API** | Sí (`/api/v1/market/sales`, conector ya desplegado). | No verificado | Sí: ventas individuales con plataforma, fecha, enlace y precio confirmado. | Multideporte; la coincidencia es textual. | Solo con licencia que lo permita. La guarda `THECARDAPI_PUBLIC_DISPLAY` se mantiene. | Bloqueada. No se encontraron públicamente precios ni términos. |
| **Cardmarket (API oficial / cardmarket.pro)** | API oficial con Price Guide (trend, low, medias) ([docs](https://api.cardmarket.com/ws/documentation/API_2.0:PriceGuide)). cardmarket.pro es el intermediario usado por el conector. | No verificado | No: son precios de referencia y de anuncios, no ventas cerradas. | Cobertura de fútbol **no verificada**. | Según contrato; la app ya respeta la caché de 5 minutos para imágenes. | Falta la clave. |
| **eBay Marketplace Insights** | Sí, pero es **Limited Release**: solo desarrolladores aprobados; 90 días de ventas ([docs](https://www.developer.ebay.com/api-docs/buy/marketplace-insights/overview.html)). | Sí, si aprueban el acceso | Sí, oficial | Universal | Sujeto a las condiciones de eBay | Hay que solicitar acceso (proceso Restricted Buy APIs). Su aprobación es incierta según los foros. |
| **130point, Card Ladder, Market Movers, Beckett** | Sin API pública para terceros (Card Ladder y Beckett son de pago). | No | 130point y Card Ladder muestran ventas | Sí | No | Solo enlaces externos, como ya hace la app. |
| **Comps.no / CardZone** | Sin API conocida | — | Resúmenes | Sí | Ya se usan como observaciones manuales con enlace. | Mantener solo las enlazadas a ficha concreta. |

**Recomendación (gratis para el usuario y sostenible):**
1. Seguir con las observaciones curadas en `market_observations` (coste cero) como base. Priorizar enlaces a la ficha concreta y la moneda original.
2. Solicitar acceso a eBay Marketplace Insights: es la única fuente oficial de ventas cerradas sin coste de licencia.
3. Si se acepta pagar una cuota fija como proyecto, la mejor relación cobertura/coste es una suscripción a SportsCardsPro, sincronizada en lote (por ejemplo, una vez al día) a `price_history` y servida desde Supabase. Nunca se consultaría desde el navegador. Antes hay que confirmar por escrito el derecho a mostrar los datos.
4. No activar The Card API ni Cardmarket hasta tener licencia y clave.
5. No hacer scraping.

### Arquitectura de proveedores desacoplada (propuesta)

Un contrato común para todos los proveedores, implementado en una Edge Function por proveedor y normalizado al guardar:

```
Observation {
  card_id, card_variant_id?,           // identidad canónica (ver §7)
  provider, provider_ref, source_url,
  observation_type: sold_comp | sold_comp_summary | listing | estimate | provider_reference,
  grader?, grade?,                     // NULL = sin graduar; nunca se mezclan
  price, currency, observed_at, sample_count,
  match_level: exact | probable | weak, match_reasons[],
  verification_status: auto_exact | reviewed | rejected
}
```

- Cada conector solo convierte la respuesta del proveedor a este formato. La UI y las estadísticas (`marketStatsFor`) leen solo el formato común, así que cambiar de proveedor no toca la interfaz.
- Solo las filas `exact` o `reviewed` entran en estadísticas. `probable` y `weak` van a una cola de revisión.
- La UI ya separa tipos y monedas, y graduadas frente a no graduadas.

## 7. Calidad de datos: identificación exacta (APLICADA el 2026-12-03)

Una carta se identifica por **colección + temporada + sección + número + variante (paralelo y tirada) + graduación**. El jugador solo sirve como comprobación.

Migración propuesta (aditiva, sin borrar datos):

```sql
-- 1) Catálogo canónico de variantes por carta (la tabla ya existe y está vacía)
--    poblado desde las odds del checklist oficial + tiradas (/275, /199…), con alias:
alter table stadium_market.card_variants add column if not exists aliases text[] default '{}';
-- 2) Enlazar observaciones a la variante canónica y guardar la confianza de la coincidencia
alter table stadium_market.market_observations
  add column if not exists card_variant_id uuid references stadium_market.card_variants(id) on delete set null,
  add column if not exists match_level text check (match_level in ('exact','probable','weak')),
  add column if not exists verification_status text default 'reviewed',
  add column if not exists grader text, add column if not exists grade text;
-- 3) Normalizar el estado ('Raw / sin gradear' → 'Raw / sin graduar') como UPDATE explícito y revisado.
-- 4) (Descartado) Los índices de collections no son redundantes; no se toca ninguno.
```

Aplicada como migración `stadium_market_canonical_variants_and_observation_links` (solo en `stadium_market`; `public` intacto). Resultado verificado:

- `card_variants`: **9.824 variantes canónicas para las 535 cartas** de la colección principal, generadas desde `odds` (checklist oficial) con tiradas. Columnas nuevas: `aliases`, `source`, `source_odds_name`. Base: 5.656 (101 cartas × 56). Chrome Autographs: 2.475.
- `market_observations`: columnas `card_variant_id`, `match_level` (exact/probable/weak), `verification_status` (reviewed/pending_review/…), `grader`, `grade`.
- Enlace de las 18 observaciones existentes:
  - 5 `exact` / `reviewed`: variante clara y URL a la ficha de la carta.
  - 6 `probable` / `pending_review`: el alias encaja ("Magenta Mini-Diamonds /399" → "Magenta Mini Diamonds /399", "RayWave Refractor" → "Ray Wave"…), pero la URL es de catálogo o el nombre difiere.
  - 7 `weak` / `pending_review`: 5 Base con URL de catálogo general, y 2 ambiguas **sin enlazar**: "Yellow /275" puede ser Refractor o Mini Diamonds, y "Pink /250" puede ser Refractor, Wave o Mini Diamonds.
- La errata "Raw / sin gradear" está corregida (0 filas restantes).
- La app (en `main`, SW v79) lee `match_level`/`verification_status`: solo las observaciones `exact` + `reviewed` con ficha concreta entran en estadísticas y en la referencia base; el resto se muestra como pendiente de revisión. La revisión se hace en la base de datos (los clientes solo tienen permiso de lectura).
- **Pendiente:** variantes de los Team Sets de Real Madrid y FC Barcelona. No se han generado porque no hay una fuente de odds verificada para ellos.

## 8. Limitaciones

- Sigue sin haber una fuente de precios en directo validada y operativa.
- La cobertura fotográfica sigue en 11 imágenes verificadas de 535. Vías legítimas: imágenes oficiales de Topps con permiso, fotos propias de los usuarios (ya implementado) o un proveedor con derecho de almacenamiento.
- `app.js` sigue siendo un único archivo. Modularizarlo (catálogo, mercado, colección, sync, UI) es recomendable, pero se ha evitado reescribirlo en esta fase para no comprometer lo que funciona.

## 9. Mejoras pendientes, por prioridad

1. Decidir la fuente de precios (§6) y solicitar el acceso a eBay Marketplace Insights.
2. Cola de revisión en la UI para las observaciones `pending_review` (§7), y variantes de los Team Sets cuando haya una fuente verificada.
3. Prueba real de extremo a extremo: dos dispositivos, una cuenta, conflicto y restauración. Android físico.
4. Modularizar `app.js` y sustituir `onclick` en línea por delegación de eventos.
5. Historial de precios por carta (`price_history`) con gráfica, una vez haya una fuente fiable.
6. ~~Retirar el ZIP obsoleto~~ (hecho).

## 10. Actualización 2026-12-04: variantes de Team Sets y Club Competitions

- Se ha creado solo la variante **Base** para las 920 cartas de *Topps Real Madrid Team Set* (50), *Topps FC Barcelona Team Set* (50) y *Topps Chrome UEFA Club Competitions* (820). Es la única variante segura sin checklist oficial. `source` lo indica.
- **Los paralelos no se han creado.** Las fuentes públicas no coinciden en la escala de paralelos de los Team Sets:
  - Topps solo publica garantías por caja: 3 Halo, 1 Static y 2 numerados.
  - Cartophilic, Fanter, Miao y Dennis the Ripper difieren en los tramos /250, /199 y /5, y en qué subsets llevan paralelos.
  - Se crearán cuando haya un checklist oficial por carta.
- Nota para el código de la app: en estas colecciones el aviso de `ciVariant` mostrará "Variantes del catálogo canónico · 1 registros" en lugar de "Solo se ofrece Base". Convendría tratar como "sin paralelos verificados" el caso en que la única variante es Base.
- Revisión de las 13 observaciones pendientes: ver `docs/REVISION-OBSERVACIONES-2026-12-04.md` (comps.no no es accesible desde el entorno de Claude).

## 11. Actualización 2026-12-04 (tarde): paralelos de Topps Chrome UEFA Club Competitions

Fuente: PDFs oficiales aportados por el propietario, `26TUCC_ChromeChecklist_FINAL_v3.pdf` y `2025-26_Topps_Chrome_UCC_Odds_1.pdf`.

- Checklist contrastado con la base de datos. Se han añadido 3 cartas de trofeo: CL-1, EL-1 y CO-1. El PDF no indica jugador, y así consta en `notes`. Total: 823 cartas.
- Variantes: 25.264 en la colección. Cada subset recibe los paralelos que el PDF de cuotas le asigna; la Superfractor lleva `print_run = 1`. Ejemplo: Bellingham #64 tiene Base y 75 paralelos.
- Cuotas: 1.261 filas en `stadium_market.odds`, en 11 configuraciones (Hobby, Jumbo, Value Box, Delight SE, Hanger Pack, Sapphire SE, Hongbao, Logofractor, Mega, FDI y FFNYC). `odds_denominator` = packs por carta.
- Líneas de cuotas que no se han convertido en variantes porque sus cartas no están en el checklist: Club & Country, The Grail G1/G3, Starball Legends, Sapphire Selections, Infinite Sapphire, Big Apple FFNYC y Shooting for the Stars. Se quedan solo como cuotas.
- Ficha de la app (petición directa del propietario): «Mi colección» pasa arriba y queda un único precio de compra por copia. El botón superior ya no añade copias sin avisar y se ocultan los paneles de proveedores sin activar. SW v88.
- La prueba de humo de `marketManualPrice` (vista Mercado) fallaba porque el formulario está dentro de un desplegable cerrado; la app no tenía el fallo, era la prueba. Corregida la prueba, las pruebas de humo pasan sin errores con `main` en v89.

## 12. Actualización 2026-12-04: checklists oficiales de Real Madrid

Fuente: PDFs oficiales aportados por el propietario.

- **Topps Real Madrid Team Set 2025/26** (`CheckList_T26RTS_VERSION2.pdf`):
  - Las 50 cartas base coinciden con las que ya estaban cargadas (nombres, subsets y rookies).
  - Se añaden 25 Rainbow Flick (RF-1 a RF-25) y 47 autógrafos: 34 Base Cards Autograph Variation y 13 Bonafide Baller Autograph Variation.
  - Total: 122 cartas.
- **Nueva colección 2026/27 Topps Real Madrid Team Set** (`CheckList_T27Real_Madrid.pdf`):
  - 24 First Team y 5 For The Badge.
  - 10 Gold Vault Limited Edition.
  - 10 autógrafos.
  - Total: 49 cartas.
- Ninguno de los dos PDFs publica paralelos ni cuotas, así que solo se crea la variante **Base**. Los paralelos se añadirán cuando haya un documento oficial de cuotas o paralelos.
- Comprobado con el rol `anon`: las colecciones, cartas y variantes son visibles para la app.

## 13. Actualización 2026-12-04: numeración (print run) de Chrome UEFA Club Competitions

- **Fuente:** tradingcardsapp.com, checklist «2025 Topps Chrome UEFA Club Competitions». Es una **fuente secundaria**, usada a petición del propietario, porque los PDF oficiales de Topps no incluyen la numeración. `robots.txt` permite `/checklists`. Los datos se tomaron de las respuestas de su propia API al cargar la página: 823 cartas y 315 combinaciones de set y paralelo, de las que 301 están numeradas. La numeración es coherente dentro de cada set.
- **Aplicado:** 18.359 filas de `card_variants` (298 combinaciones de subset y variante) con `print_run`, `is_numbered=true` y la nota «Numeración: tradingcardsapp.com (fuente secundaria, a petición del propietario, 2026-12-04)» añadida a `source`.
  - Ninguna fila tenía antes un `print_run` distinto del nuevo (0 conflictos). 743 ya tenían el mismo valor.
- **Equivalencias de nombre** aplicadas solo cuando el color y el set coinciden:
  - «Hongbao Green/Red (Foil)» → Green/Red Hongbao /9 y /8.
  - «Starball X» (autógrafos) → X Starball.
  - «UCL Logofractor Variation X Starball Refractor» (Power Players, Silenced, Wonderkids) → X Starball.
  - En Black Lazer Autographs: «Black/X Lazer» → X; «Nightshade Lazer» → NightShade /1; «Red/Black Lazer» → Red /5.
- **No se aplicó** (la fuente no los incluye o no está claro):
  - Sapphire, tanto Base como autógrafos.
  - Logofractor Starball del Base.
  - «Starball Base Autos».
  - Piece of Club History Superfractor.
  - UCL Final Performers Autographs «Blue Refractor» (la fuente solo da Black /10, Red /5 y Superfractor).
  - Frozenfractor (la fuente muestra «/-5», que no es válido).
- **Verificado con el rol anon:** Bellingham #64 Blue Refractor /150; Doku PP-7, 19 paralelos; Williams-Barnett BU-LWB, 11 paralelos. Coinciden con las capturas de la web.
- La tabla temporal `stadium_market._tca_stage` se creó y se borró. No se tocó el esquema `public`.

## Actualización 2026-12-17 (autorizada por el usuario)

Cambios en `stadium_market` (migración `stadium_market_search_trgm_and_cleanup`):

- Extensión `pg_trgm` en el esquema `extensions` e índices GIN trigram `cards_player_name_trgm_idx` y `cards_card_number_trgm_idx`. Una búsqueda `ilike '%yamal%'` sobre las 63.972 cartas pasa de unos 2,97 s (recorrido completo) a unos 0,36 s (índice).
- Borrado `user_card_photos_user_id_idx`: lo cubre `user_card_photos_user_card_created_idx (user_id, card_id, created_at)`.
- Borrada la restricción `collections_name_season_region_key`. La regla `(name, season)` sigue activa y es más estricta, así que lo permitido no cambia. Si algún día hay que tener la misma colección en varias regiones, habrá que sustituir `(name, season)` por `(name, season, region)`. Esto corrige el punto 5 de arriba.
- `NOT NULL` en `cards.subset`, `market_observations.sale_date` y `collections.season`, que no tenían ningún valor vacío.

No se borró ni se cambió ningún dato.

# CardVault · Mapa de reconocimiento (replica-recon)

**Fecha:** 24-12-2026 · **Fuente:** código del repositorio `stadium-market-25-26` (commit `1f9a0b0`), `docs/*.md`, pruebas de `tests/` ejecutadas en local y lecturas de solo consulta a Supabase.
**Producción:** https://stadium-market-25-26-web.vercel.app (responde 200; `GET /api/market-search` responde 405, como debe).

> **Qué es:** una PWA estática (HTML + JS sin framework) para coleccionistas de cartas Topps de fútbol. Sirve para consultar el checklist de cada producto, registrar las copias que tienes (con coste, lotes FIFO y ventas), valorar la colección y buscar ventas reales a través de 130point. No hace falta cuenta: todo vive en el navegador, y la copia en la nube (Supabase, con enlace mágico) es opcional.
>
> **Bucle principal:** buscar la carta → «+» para añadirla con su variante y su coste → «Mi colección» muestra valor, inversión y resultado → precio: «Precios» o la pestaña Mercado de la ficha (ventas de 130point / ReefAPI).

### Cómo se ha hecho y sus límites
- Se ha servido la carpeta con `python3 -m http.server 4173` y se ha abierto con Chromium (Playwright) a 390×844.
- **Supabase no ha respondido al navegador desde esta red:** todas las llamadas REST devuelven **401** («Forbidden use of secret API key in browser»), porque el proxy de este entorno inyecta otra credencial en las peticiones a `*.supabase.co`. No es un fallo de la app.
- Por eso la app arrancó con el **catálogo local de reserva** (`catalog-data.js`: Stadium Club Chrome, 535 cartas, 166 grupos de odds) y mostró su aviso «No se han podido cargar los precios de referencia».
- `cdn.jsdelivr.net` está bloqueado aquí, así que `supabase-js` no carga y la sincronización con la nube aparece como «No se ha podido cargar el módulo de sincronización».
- Las cifras de Supabase de este documento se leyeron con `curl` a través de ese proxy. **No es el rol `anon` de la app**, así que no prueban qué ve un usuario real. Además, `card_images`, `market_observations` y `user_state` devolvieron 403 con esa credencial y no se han podido contar.
- Capturas a 390 px con datos **ficticios** en `capturas/` (01–07). Son referencia y no se publican.

---

## 1. Pantallas (inventario)

La navegación es una barra inferior fija con 6 botones (Cartas · Colección · Precios · Registros · Radar · Más). «Más» abre un menú con Probabilidades, Favoritos, Datos / exportar y Laboratorio PSA. En la cabecera, siempre visibles, están el selector de colección (`#collectionSelect`) y el botón «⌕ Todas» (buscador global).

| ID | Pantalla | Cómo se llega (`data-view` / id) | Propósito | Componentes clave | Estados vistos / en código |
|---|---|---|---|---|---|
| S01 | Catálogo («Cartas») | Por defecto · `cards` · `#cardView` | Checklist de la colección activa | Progreso de colección (`#checklistProgress`), búsqueda, panel de filtros (sección, equipo, nº de carta, tipo, foto, estado, orden), chips de filtros activos, rejilla 2 col. (3 desde 1024 px), 36 por página, «Seleccionar» (modo masivo), estrella de favorito, «+» de alta rápida, insignia «Tengo ×N» | lleno, sin foto («1», «2»), aviso de precios no cargados, modo masivo, sin resultados |
| S02 | Alta rápida | «+» de una carta en S01 · `#cvQuickAdd` (quick-add.js) | Añadir una copia sin abrir la ficha | Hoja inferior: variante, copias, estado, coste; reutiliza `addCollectionItem` | abierta/cerrada, validación |
| S03 | Barra de selección masiva | «Seleccionar» en S01 | Añadir varias cartas de golpe | Toolbar: seleccionar visibles, limpiar, añadir a colección | 0/N seleccionadas |
| S04 | Ficha de carta (modal) | Tocar una carta · `#modal` | Todo sobre una carta | Foto o «Sin foto», datos (temporada, producto, serie, nº, equipo), «Tienes N copias», «Fotos de ventas reales · 130point», «+ Mi colección», «Añadir al radar», 3 pestañas | con/sin copias, con/sin foto |
| S04a | Ficha › pestaña «Mi colección» | `#cvPanel-mine` | Copias y lotes de esta carta | Lista de copias (variante ×N, estado, coste medio, valoración, diferencia), historial de compras (lotes), formulario de copia nueva (variante, copias, estado, coste/copia, fecha, numeración del ejemplar, valor actual, estado de inventario, notas) | vacía, con lotes |
| S04b | Ficha › pestaña «Mercado» | `#cvPanel-market` | Precio de la carta | Señal de mercado (mín./mediana/máx. y moneda), referencias por variante, evolución de precio (gráfica SVG), comparables graduados (PSA/BGS/CGC/SGC…), valoración manual (estimado, vendido, objetivo, fecha, fuente), enlaces externos (eBay, 130point, SCP, CardZone, Cardmarket), panel Cardmarket.pro (con sesión) | sin datos, pendiente de revisión, datos en otra moneda excluidos |
| S04c | Ficha › pestaña «Más» | `#cvPanel-more` | Radar, márgenes y ventas | Radar (máx. a pagar, oferta), calculadora de margen (comisión %, envíos, beneficio mínimo), registrar venta (copia, precio, fecha, comisiones, gastos, coste, URL), historial de ventas | sin ventas, con ventas (FIFO) |
| S05 | Editar ejemplar (modal) | «Editar» en una copia · `#collectionEditModal` | Corregir una copia | Variante, copias, estado, coste (bloqueado), valor, estado de inventario, fecha | — |
| S06 | Mi colección | `collection` · `#collectionView` | Inventario global (todas las colecciones) | Resumen VALOR / INVERTIDO / RESULTADO + «Más detalles», «Evolución del valor», mosaicos (Valor, Sin valorar, Radar), aviso de copia de seguridad (`#cvBackupNag`), aviso de recolocar (`#cvRelocateNotice`), búsqueda, filtros (producto, estado, destino, sección), orden (más valor/beneficio/inversión/rentabilidad/recientes/nombre), lista agrupada por carta, hoja de grupo, beneficio por jugador | vacía, llena, sin backup, huérfanas («Colección anterior») |
| S07 | Hoja de grupo de colección | Tocar una carta en S06 | Copias de una carta en todas las colecciones | Variantes, editar/eliminar | — |
| S08 | Precios («¿Cuánto pagar por esta carta?») | `pricefinder` · `#priceFinderView` | Buscar ventas cerradas de cualquier carta | Buscador con sugerencias del catálogo, «Buscar en» (todas o una colección), variante, «Buscar ventas y precios» (130point), «Limpiar», opciones avanzadas (set libre, variante libre, moneda, estado, margen %), resultados (mediana, comparables, «Añadir al radar», «Guardar») | vacío, consultando, sin coincidencias, error/límite (429/503), API no configurada (503) |
| S09 | Registros («Mis registros de precios», Mercado) | `market` · `#marketView` | Referencias de precio propias y de la base de datos | Formulario manual (carta, variante, tipo, precio, moneda, fecha, nº, fuente, URL), búsqueda, filtros (evidencia, tipo, revisión), destacados, «Ofertas activas · FootCards» (enlace), «Historial de ventas que guardes» (panel de ventas + CSV) | vacío, filtrado |
| S10 | Radar de oportunidades | `radar` · `#radarView` | Cartas vigiladas con precio máximo | Resumen y lista con avisos | vacío, con avisos |
| S11 | Probabilidades | Más › Probabilidades · `odds` | Odds por configuración de caja | Búsqueda y lista de odds | — |
| S12 | Favoritos | Más › Favoritos · `favorites` | Cartas marcadas con estrella | Rejilla | vacío |
| S13 | Datos / exportar («Resumen del catálogo» + «Tu base de datos») | Más › Datos · `data` · `#dataView` | Copias de seguridad, nube y estado del catálogo | Resumen (cartas, favoritas, valoraciones, odds), cobertura fotográfica, escaneo de imágenes Cardmarket, CSV de valoraciones, Backup JSON, Importar backup, Añadir cartas desde archivo, Borrar valoraciones y favoritos, puntos de recuperación automáticos (IndexedDB), nube (correo, enviar enlace, cerrar sesión, guardar en la nube, restaurar de la nube), reparación de colección (collection-repair.js) | no conectado, conectado, módulo no cargado |
| S14 | Laboratorio PSA | Más › Laboratorio PSA · `grading` | ¿Merece la pena graduar? | Raw, PSA 10, PSA 9, coste, probabilidad de 10, comisiones → resultado | — |
| S15 | Explorar (buscador global) | «⌕ Todas» en la cabecera (explore-ui.js) | Buscar un jugador en las 281 colecciones | Panel con resultados (120 como máx.), ficha de jugador, «más cartas de esta serie», cuántas tienes, botón para añadir, miniaturas y precios | sin red, sin resultados |
| S16 | Comparador | Botón flotante (price-history-ui.js, `cardvault_compare_v1`) | Comparar varias cartas | Lista de cartas marcadas para comparar | — |
| S17 | Instalar app | `#installApp` (install.js) | Instalar como PWA | Botón `beforeinstallprompt` | solo si el navegador lo permite |

**Recuento:** 17 pantallas o superficies (7 vistas de primer nivel, 4 del menú «Más», 2 modales, 3 hojas y el panel global).

## 2. Flujos y número de toques (camino feliz, móvil)

| ID | Objetivo | Recorrido | Toques |
|---|---|---|---|
| F01 | Buscar una carta (colección activa) | S01: tocar la búsqueda → escribir → resultados en vivo | **1 + texto** |
| F01b | Buscar en todas las colecciones | «⌕ Todas» → escribir → tocar el resultado | **2 + texto** |
| F01c | Cambiar de colección | `#collectionSelect` → elegir entre 281 opciones | 2 (y el selector es muy largo) |
| F02 | Añadir una carta a la colección | S01 «+» en la carta → (variante/coste opcionales) → Guardar | **2** (4–6 si rellenas variante, coste y fecha) |
| F02b | Añadir desde la ficha | Tocar la carta → «+ Mi colección» → formulario → «＋ Guardar copia nueva» | 3 + campos |
| F02c | Añadir muchas | «Seleccionar» → tocar N cartas → «Añadir» | 2 + N |
| F03 | Ver precio de una carta | Tocar la carta → pestaña «Mercado» (señal de mercado y evolución) | **2** |
| F03b | Ventas reales de 130point | Ficha → «Ver fotos de ventas» (o «Precios» → escribir → sugerencia → «Buscar ventas y precios») | 2 (ficha) / 3 + texto |
| F03c | Historial de precio | Ficha → «Mercado» → gráfica «Evolución de precio» (solo con ventas revisadas o propias) | 2 |
| F04 | Marcar / ver lo que falta | S01 «Filtros» → «Estado» → «Pendientes de conseguir» | **3** (no hay un botón «me falta» por carta; la falta se deduce de no tener copias) |
| F04b | Vigilar una carta que falta | Ficha → «Añadir al radar» (y máximo en «Más») | 2–4 |
| F05 | Ver el valor de la colección | Barra › «Colección» → VALOR / INVERTIDO / RESULTADO arriba | **1** |
| F06 | Sincronizar con la nube | Más → Datos → correo → «Enviar enlace de acceso» → abrir el correo y el enlace → volver → «Guardar copia en la nube» (después se sincroniza sola) | **≥5 + correo + cambiar de app** |
| F06b | Restaurar en otro móvil | Más → Datos → correo → enlace → «Restaurar copia de la nube» → confirmar | ≥5 + correo |
| F07 | Exportar una copia | Más → Datos / exportar → «Backup JSON» | **3** (o **2** desde el aviso «Guardar copia» de Mi colección) |
| F07b | Importar una copia | Más → Datos → «Importar backup» → elegir archivo (antes crea un punto de recuperación) | 3 + selector de archivos |
| F08 | Registrar una venta | Ficha → «Más» → rellenar la venta → Guardar (consume lotes FIFO) | 3 + campos |
| F09 | ¿Graduar o no? | Más → Laboratorio PSA → rellenar | 2 + campos |

Casos límite: colección sin checklist (aviso y vuelta a la anterior, `app.js:101`), carta de otra colección (no deja añadirla, `app.js:504`), 130point sin coincidencias, en calentamiento (503) o con el límite agotado (429), sin red (catálogo local), dos pestañas abiertas (sincroniza por el evento `storage`), conflicto con la nube (pausa la sincronización automática).

## 3. Componentes repetidos

Barra inferior con 6 botones y menú «Más». Selector de colección. Tarjeta de carta (foto o número, estrella, «+», insignia «Tengo ×N», nombre, nº, equipo y sección). Chips de filtros activos. Panel de filtros plegable con «Hecho». Hoja inferior (`.cv-sheet`: alta rápida, grupo). Modal (ficha, editar). Pestañas (`role=tab`, en la ficha). Tarjetas de estadísticas (`.stats`). Avisos (`cvNotice`: título, texto, botones). Mini-gráficas SVG. Botones `btn`/`primary`/`linklike`. Toasts (alta rápida). Paginación.

## 4. Modelo de datos

### 4.1 Supabase (esquema `stadium_market`, proyecto `brxjcglpfqmapoeibaed`)
La app lee por REST (PostgREST) con la clave publicable y la cabecera `Accept-Profile: stadium_market`. Según las auditorías, RLS solo permite lectura del catálogo y da a cada usuario acceso a sus propias filas.

| Tabla | Campos (vistos en las consultas de la app y en las filas leídas) | Recuento hoy* | Uso |
|---|---|---|---|
| `collections` | id, name, season, brand, product_line, region, release_date, checklist_source_url, odds_source_url, notes | **281** (2 sin cartas) | Selector de colección |
| `cards` | id, collection_id, card_number, player_name, team_name, subset, rarity, card_type, is_rookie, is_autograph, is_relic, image_url, checklist_source_url, notes | **64.258** | Checklist (la mayor colección tiene 1.138 cartas) |
| `card_variants` | id, card_id, variant_name, parallel_group, serial_number, print_run, is_numbered, is_auto, is_relic, image_url, aliases[], source, source_odds_name | **557.275** | Selector de variante / paralelo |
| `odds` | id, collection_id, product_name, configuration, variant_name, odds_text, odds_denominator, source_document, verified_at | **1.551** (1.261 de Chrome UCC 25/26) | Probabilidades |
| `card_images` | card_id, image_url, verification_status (official_preview/verified…), source_name, notes | no legible* (11 según la auditoría del 4-12) | Fotos |
| `market_observations` | card_id, card_variant_id, variant, price, currency, sale_date, sample_count, condition, source_name, source_url, notes, observation_type, verification_status, match_level, grader, grade | no legible* (18 según la auditoría) | Señal de mercado e historial |
| `price_history`, `price_sources` | — | **0 / 0** (siguen vacías) | Sin uso |
| `user_state` | user_id, payload JSON v4, updated_at | no legible* | Copia en la nube (RLS por `auth.uid()`) |
| `user_card_photos` + bucket privado `stadium-market-photos` | user_id, card_id, ruta, created_at | — | Fotos propias (5 MB, JPEG/PNG/WebP) |
| Edge Functions `cardmarket-prices`, `thecardapi-sales` | — | — | Exigen sesión; según la auditoría, sin clave o bloqueadas |

\* Recuentos del 24-12-2026 leídos con la credencial que inyecta el proxy de este entorno, no con `anon`. Las tablas marcadas «no legible» devolvieron 403 con esa credencial. **El encargo hablaba de 1.579 cartas y 35.309 variantes, pero eso es el estado del 4-12.** Hoy el catálogo es unas 40 veces mayor.

### 4.2 En el dispositivo

| Dónde | Clave | Contenido |
|---|---|---|
| localStorage | `sc_multi_collection_state_v1` | **Fuente principal:** `{ [collectionId]: { prices, favs, sales, watch, collectionItems } }` |
| localStorage | `sc_active_collection_id` | Colección activa |
| localStorage | `sc_collection_items`, `sc_prices`, `sc_favs`, `sc_sales`, `sc_watch` | Copia del formato antiguo con los datos de la colección activa (se reescribe en cada `persist()`, `app.js:104`) |
| localStorage | `cardvault_personal_market_refs`, `cardvault_graded_market_refs` | Referencias de precio propias y comparables graduados |
| localStorage | `cardvault_value_history_v1` | Una foto diaria del valor total de la colección |
| localStorage | `cardvault_compare_v1` | Lista del comparador |
| localStorage | `cardvault_last_backup_v1` | Fecha y huella de la última copia (para el aviso) |
| localStorage | `cardvault_cloud_autosync_v1`, `cardvault_cloud_known_version_v1` | Sincronización automática y versión conocida de la nube |
| localStorage | `STATS_KEY` de explore-ui | Recuentos del catálogo global en caché |
| sessionStorage | filtros de Mi colección, avisos de una vez | Estado de la interfaz |
| IndexedDB | puntos de recuperación (data-safety.js) | Las 10 últimas instantáneas del almacén, sin duplicados |
| Cache Storage | `cardvault-shell-v161` | App (red primero; caché si no hay conexión) y supabase-js |

**Entidad de copia (`collectionItems[]`):** `id, cardKey ("sección|número|nombre"), variant, qty, condition, unitCost, marketValue, saleStatus (En colección / Disponible para vender / … / Vendida), date, serial, notes, lots[] (compras FIFO)`. Las **ventas** (`sales[cardKey][]`) guardan `date, source, condition, qty, price, fees, expenses, cost, url` y los lotes que consumieron. En **radar** (`watch[cardKey]`) se guardan el máximo y la oferta. La **carta** no lleva el producto en su clave: el producto lo da la colección (`collectionId`) donde está guardada.

### 4.3 Qué se queda en el dispositivo y qué va a la nube
- **Solo en el dispositivo (por defecto):** todo lo anterior. No hace falta cuenta.
- **En la nube, si inicias sesión con el enlace mágico** (`cloud-sync.js:50`): un JSON v4 con `activeCollectionId, collectionStateStore, prices, favs, sales, watch, collectionItems, personalMarketRefs, gradedMarketRefs` en `user_state`. Se guarda entero y sin fusionar; la escritura solo se hace si la versión remota es la que conocía este dispositivo (`UPDATE … WHERE updated_at = …`). Las fotos propias van al bucket privado.
- **No van a la nube:** `cardvault_value_history_v1` (el **Backup JSON sí lo incluye**, `app.js:982`), el comparador, los puntos de recuperación ni las preferencias.
- **Siempre en la nube (solo lectura):** el catálogo, las odds, las imágenes y las observaciones de mercado.

## 5. De dónde salen los precios

1. **Ventas en directo, con `api/market-search.js` (función de Vercel):**
   - `POST /api/market-search` con `{query, limit, graded?, grader?, grade?}`. La función reenvía la consulta a **`https://api.reefapi.com/130point/v1/search`**, una API de terceros (ReefAPI) que devuelve las **ventas cerradas de eBay que indexa 130point**. La clave `REEFAPI_API_KEY` solo está en el servidor; sin ella, responde 503 `API_NOT_CONFIGURED`.
   - **Validación:** la consulta debe tener entre 3 y 180 caracteres y `limit` está entre 10 y 50. Solo acepta las empresas de graduación PSA/BGS/CGC/SGC/TAG, una nota con formato `\d{1,2}(\.\d)?` y `graded=raw`.
   - **Protección de cuota:** 10 consultas por IP cada 10 minutos y caché de 90 s por consulta, ambas guardadas en memoria (`globalThis`) de la instancia que esté activa. Si la consulta a la fuente falla, no gasta cupo. El tiempo de espera es de 25 s.
   - **Normalización:** cada venta queda como `{title, price, currency, soldAt, url, marketplace, saleType, listPrice, grade, image}`. Se descartan las ventas sin título, con precio ≤ 0 o sin moneda ISO de 3 letras. No se convierte moneda. Cuando la fuente dice «no results», devuelve `noMatch:true`.
   - **Quién la llama:** `app.js:239`, «Fotos de ventas reales» de la ficha (la consulta se monta con nombre, nº, temporada, «Topps» y producto, y se filtran las ventas con `soldPhotoMatches`), y `app.js:921`, el buscador «Precios» (un reintento si la fuente está en calentamiento). En la ficha, las ventas se muestran sin guardarse. En Precios, el usuario puede guardarlas como referencia propia (`priceFinderSaveLive`).
2. **Observaciones curadas en Supabase (`market_observations`):**
   - Las carga `app.js:145` para la colección activa. **En las estadísticas solo cuentan las filas `exact` + `reviewed` con URL de la ficha concreta** (`marketStatsFor` y `marketRefFor`). Cada moneda se trata por separado, sin conversiones.
   - Si la carga falla, aparece el aviso «No se han podido cargar los precios de referencia».
3. **Datos del propio usuario:** valoración manual por copia (`marketValue`), referencias en Registros, comparables graduados y ventas registradas. Con ellos se calcula el VALOR de la colección: copias por valor por copia.
4. **Edge Functions con sesión iniciada:** `cardmarket-prices` (referencias de Cardmarket.pro en EUR, `app.js:167`) y `thecardapi-sales` (`app.js:268`). Según la auditoría del 3-12, una no tiene clave y la otra está bloqueada.
5. **Enlaces externos** (abren otra web, no traen datos): eBay vendidos, 130point, SportsCardsPro, CardZone, Cardmarket, FootCards y Comps.no.

## 6. Estado de las pruebas (ejecutadas el 24-12-2026)

Servidor: `python3 -m http.server 4173`. Node con Playwright y Chromium preinstalado. Las pruebas se lanzaron desde el scratchpad para que sus artefactos no cayeran en el repositorio.

| Prueba | Qué cubre | Resultado |
|---|---|---|
| `tests/data-safety.cjs` | Puntos de recuperación, sincronización entre pestañas, duplicados al arrancar, backup e importación, a 360/390/430/1280 px y sin red | **57/57 OK** |
| `tests/price-history.cjs` | «Evolución de precio» (ficha) y «Evolución del valor» (Mi colección), con Supabase simulado | **35/35 OK** |
| `tests/robustness.cjs` | Datos dañados, almacenamiento lleno, catálogos de más de 1.000 cartas, errores del buscador de ventas, enlaces peligrosos, nube simulada, alta rápida, recolocación | **68/68 OK** |
| `tests/layout.cjs` | Solapamientos a 320/360/412 px y con zoom 1,3 | **1/1 OK** («Sin elementos montados») |
| `tests/visual-audit.cjs` (pensada para producción; ejecutada contra la copia local) | Desbordamientos, contraste e inventario global | **Falla (exit 1)** con 2 errores: «UCC product filter option missing» y «Stadium Club Chrome collection option missing». Necesita el catálogo real de Supabase, que aquí no carga (401). En la CI se ejecuta contra producción. |

No se ha probado: sincronización real con cuenta, enlace mágico, subida de fotos, Android físico ni `/api/market-search` con clave (no se ha gastado cupo de ReefAPI).

## 7. Qué no se puede clonar o reutilizar (skip)
- Los datos de ventas de 130point/eBay a través de ReefAPI: hacen falta una clave y licencia de terceros.
- Las imágenes oficiales de Topps y las fotos de vendedores.
- Las fuentes de checklist y odds: PDF de Topps aportados por el propietario y tradingcardsapp.com como fuente secundaria.

## 8. Tamaño
17 pantallas, 9 flujos principales, unas 10 entidades. Lo difícil: (1) identificar la carta exacta (colección + sección + nº + variante + graduación) para casar las ventas; (2) que los datos locales sean fiables (lotes FIFO, puntos de recuperación, pestañas, conflictos con la nube); (3) la fuente de precios (licencia, cupo y emparejamiento). Rehacerla entera sería de **talla M** (unas semanas). Siguiente paso: `/replica-architect`.

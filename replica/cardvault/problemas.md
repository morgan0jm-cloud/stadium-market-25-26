# CardVault · Problemas detectados (24-12-2026)

Leyenda: 🔴 alto · 🟠 medio · 🟡 bajo. **Comprobado** = reproducido aquí. **Leído** = visto en el código, sin ejecutarlo.
`index.html` está casi entero en una sola línea (la 10), así que los problemas de ese archivo se citan por su `id` y no por número de línea.

## A. Fallos nuevos (no aparecen en docs/)

| # | Gravedad | Dónde | Problema | Evidencia |
|---|---|---|---|---|
| A1 | 🔴 | `assets/js/app.js:138` | `let gradedMarketRefs=JSON.parse(localStorage.getItem("cardvault_graded_market_refs")…)` no pasa por `cvSafeParse`. Si esa clave se corrompe, `app.js` lanza una excepción al arrancar y **el catálogo queda vacío** (0 cartas pintadas), aunque `cards` tenga 535. Además, la clave no está en `cvCorruptKeys` ni en `tests/robustness.cjs`. | **Comprobado:** con `'{roto'` en la clave, sale el error «Expected property name…» y `#cards` se queda con 0 hijos, también al recargar. |
| A2 | 🟠 | `assets/js/app.js:85` (`loadCollectionData`) | Las odds se leen con `fetch(...&limit=5000)` y no con `sbFetchAll`. PostgREST corta en **1.000 filas** y *2025/26 Topps Chrome UEFA Club Competitions* tiene **1.261**, así que **se pierden 261 líneas de probabilidades** sin aviso. Las cartas sí se paginan bien. | **Comprobado:** la misma URL devuelve 1.000 filas y `Content-Range` dice 1.261. |
| A3 | 🟠 | `api/market-search.js:17-30` | El límite de 10 consultas por IP cada 10 min y la caché de 90 s viven en `globalThis`, solo en la instancia activa. Con varias instancias, o tras un arranque en frío, se reinician, así que **no protegen de verdad la cuota de ReefAPI**. El endpoint es público (sin sesión ni comprobación de origen): cualquiera puede gastar el cupo con `curl`. | Leído. El propio comentario dice «Best-effort». |
| A4 | 🟠 | `api/market-search.js:33` y `docs/AUDITORIA-2026-12-03.md` §6 | La fuente real de precios es **130point a través de ReefAPI** (un tercero). La auditoría del 3-12 decía que 130point «no tiene API pública para terceros… solo enlaces externos» y recomendaba «No hacer scraping». Hoy la app muestra en pantalla datos y fotos de vendedores de eBay que llegan por un intermediario. **Hay que revisar los términos de ReefAPI, 130point y eBay** antes de seguir creciendo. | Leído. |
| A5 | 🟡 | `api/market-search.js:67` | Se descartan las ventas sin moneda ISO de 3 letras, y tampoco se convierte entre monedas. El buscador mezcla USD, GBP y EUR, y la mediana solo usa una moneda, así que con pocas ventas por moneda el resultado es pobre. | Leído. |
| A6 | 🟡 | `api/market-search.js:37` | Espera de 25 s a la fuente. Si el proyecto de Vercel tiene una duración máxima menor, la función se corta antes y el cliente no recibe el 504 propio. | Leído; no se ha comprobado la configuración del proyecto. |
| A7 | 🟡 | `assets/js/cloud-sync.js:50` y `app.js:982` | El Backup JSON incluye `valueHistory` (la evolución del valor), pero la copia en la nube no. Si cambias de móvil restaurando desde la nube, **pierdes la evolución del valor**. Tampoco suben el comparador ni la fecha del último backup. | Leído. |
| A8 | 🟠 | `index.html` (script de `cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.1`) | Toda la parte de nube depende de un CDN externo, **sin `integrity` (SRI)**. Si el CDN está bloqueado (como aquí), no hay login ni sincronización, ni tampoco el precio de Cardmarket (`app.js:167` necesita `window.stadiumMarketSupabase`). | **Comprobado:** con jsdelivr bloqueado, aparece «No se ha podido cargar el módulo de sincronización». `grep integrity index.html` da 0. |
| A9 | 🟠 | `index.html#collectionSelect`, `app.js:84` | El selector carga **281 colecciones** en un `<select>` plano, ordenado por temporada y nombre, y 2 de ellas no tienen cartas (al elegirlas sale un `alert`, `app.js:101`). En el móvil es muy difícil de usar: no hay búsqueda, ni favoritas, ni agrupación por marca o liga. | Recuento comprobado en Supabase (`collections?select=name,cards(count)`). |
| A10 | 🟡 | `tests/visual-audit.cjs:116-118` | La auditoría visual depende del catálogo real: fuera de producción falla con «UCC product filter option missing» y «Stadium Club Chrome collection option missing». La CI la ejecuta contra producción, así que **lo que valida no es el commit, sino lo que ya está desplegado**. | **Comprobado:** exit 1 en local. |
| A11 | 🟡 | `README.txt` | Dice «LocalStorage values… are not synced between devices yet», pero hay sincronización con la nube desde hace semanas. | Leído. |
| A12 | 🟡 | `docs/ESTADO-TECNICO-2026-12-04.md` §2 | Habla de 1.579 cartas y 35.309 variantes. **Hoy hay 64.258 cartas, 557.275 variantes y 281 colecciones**, y las odds siguen en 1.551. Los documentos de estado están desfasados. | Recuentos con `Prefer: count=exact` (ver la nota de credencial en recon.md). |
| A13 | 🟡 | `assets/js/app.js` (196 KB, 1.030 líneas muy largas) | 18 `onclick` en línea en `app.js` y 5 en `index.html`, y HTML hecho a base de concatenar cadenas. Es la deuda señalada en AUDITORIA §8 y §9.4, y **sigue igual**. | `grep -c onclick=`. |

## B. Lo que dicen las auditorías de docs/ y cómo está hoy

| Origen | Hallazgo | Estado hoy |
|---|---|---|
| AUDITORIA-12-03 §3 (16 fallos corregidos) | CSV con `\n` literal, comillas al borrar referencias, comparación de `updated_at` como texto, escritura condicional, restauración de `gradedMarketRefs`, laboratorio PSA, SW con caché primero… | **Siguen corregidos:** `exportCSV`/`exportSalesCSV` unen las filas con `'\n'` real (`app.js:981-982`), `sameStamp` compara por instante (`cloud-sync.js`) y el SW usa red primero (`sw.js`). Las pruebas de robustez y de seguridad de datos pasan. |
| AUDITORIA §2.1 | `card_variants`, `price_sources` y `price_history` vacías | `card_variants` **ya está poblada** (557.275 filas). `price_sources` y `price_history` **siguen vacías (0)**. |
| AUDITORIA §8 y ESTADO §4 | Cobertura de fotos muy baja (11 imágenes) | **Sigue baja:** con el catálogo local, la app muestra «2 de 535 cartas · 0,4 %» (captura 07). `card_images` no se ha podido contar desde aquí. |
| AUDITORIA §9.1 | No hay fuente de precios en directo validada | **Cambió:** ahora existe `/api/market-search` (ReefAPI/130point). Queda pendiente la validación legal (A4) y la robustez del cupo (A3). eBay Marketplace Insights no aparece en el código. |
| AUDITORIA §9.2 | Falta una cola de revisión en la interfaz para las observaciones `pending_review` | **Sigue pendiente:** la vista Registros solo filtra por «Estado de revisión»; no se puede aprobar nada desde la app (los clientes solo tienen permiso de lectura). |
| AUDITORIA §9.3 | Prueba E2E con dos dispositivos y Android físico | **Sigue pendiente.** Las pruebas usan una nube simulada (`robustness.cjs`). |
| AUDITORIA §9.4 | Modularizar `app.js` | **A medias:** hay módulos nuevos (quick-add, explore-ui, price-history-ui, data-safety, collection-repair…), pero `app.js` ha crecido de unos 98 KB a 196 KB. |
| AUDITORIA §9.5 | Historial de precios con gráfica | **Hecho en parte:** hay gráficas en la ficha y en Mi colección, con datos locales y observaciones revisadas. `price_history` no se usa. |
| AUDITORIA §6 | Cardmarket y The Card API | **Siguen sin activar** en el código: `cardmarket-prices` exige sesión y `thecardapi-sales` está detrás de una licencia (`app.js:167`, `app.js:268`). No se ha comprobado si ya tienen clave. |
| ESTADO §5 y REVISION-OBS | Observaciones B1 (Bellingham #19 Yellow /275) y B2 (Haaland #55 Pink /250) pendientes; WS-14 a 203,50 USD anómalo | **No verificable desde aquí** (403 al leer `market_observations` con la credencial del entorno). No hay ningún cambio en el código que las trate. |
| ESTADO §7.4 | Checklists de Team Sets sin validar | Sin cambios visibles. Los Team Sets siguen solo con la variante Base. |
| AUDITORIA §10, nota de código | Cuando la única variante es Base, `ciVariant` debería decir «sin paralelos verificados» | No se ha comprobado en el navegador (sin Supabase, la app usa la tabla de tiradas local). |
| FASE1 R1 (dos pestañas) | Pérdida de cartas entre pestañas | **Corregido y cubierto por pruebas** (`data-safety.cjs`, 57/57). |
| FASE1 R2 (duplicados al arrancar) | — | **Corregido y probado.** |
| FASE1 R3/R4 (importar o restaurar sin red de seguridad) | — | **Mitigado:** hay puntos de recuperación en IndexedDB. |
| FASE1 R5 (Safari vacía el almacenamiento) | — | Mitigación parcial con `storage.persist()` y el aviso `#cvBackupNag`. Sigue dependiendo del backup. |
| FASE1 R6 (localStorage lleno) | Pendiente en la fase 1 | **Corregido:** `persist()` está en un try/catch con `cvStorageFailed` (`app.js:104`), y `robustness.cjs` prueba «almacenamiento lleno». |
| FASE1 R7 (la nube no fusiona) | — | **Sigue igual:** se guarda el JSON completo, y ante un conflicto la sincronización se pausa y el usuario elige. No hay fusión por ejemplar. |
| FASE1 R8 (editar un ejemplar de otro producto sin red) | — | **Sigue igual:** `editGlobalCollectionItem` (`app.js:69`) cambia de producto y necesita descargar su catálogo. |

## C. Observaciones de UX (de las capturas a 390 px)
- El aviso «No se han podido cargar los precios de referencia» ocupa el primer tercio de **todas** las vistas cuando falla Supabase (capturas 01–07). Debería ser una franja compacta.
- El selector de colección se corta en «UEFA S…» y no se ve qué producto está activo.
- La barra inferior fija tapa el contenido de abajo mientras no haces scroll (en la captura 03 tapa «Guardar copia»). `layout.cjs` no detecta solapes porque excluye los elementos fijos: conviene comprobar que al final del scroll todo queda visible.
- No hay manera directa de marcar «me falta / la busco» en una carta: solo existe el filtro «Pendientes de conseguir» y el radar.

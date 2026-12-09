# CardVault · Fase 1 — Auditoría de arquitectura y protección de datos

**Fecha:** 9 de diciembre de 2026 · **Base auditada:** `main` @ `c645230`
**Alcance:** solo código del repositorio. No se ha tocado Supabase (ni `public` ni `stadium_market`).

## 1. Arquitectura

| Pieza | Archivo | Función |
|---|---|---|
| Shell PWA | `index.html`, `sw.js`, `manifest.webmanifest` | SW *network-first* (`cardvault-shell-vNNN`). Solo cachea los archivos de la app; **nunca toca `localStorage`**. |
| Lógica | `assets/js/app.js` (~730 líneas muy largas) | Catálogo, ficha, colección, mercado, backup. |
| Catálogo local de reserva | `assets/js/catalog-data.js` | Stadium Club Chrome; se usa si Supabase no responde. |
| Nube (opcional) | `assets/js/cloud-sync.js` | Login por enlace mágico, copia en `stadium_market.user_state`, fotos privadas en `user_card_photos` + bucket `stadium-market-photos`. |
| API | `api/market-search.js` | Función Vercel de búsqueda de mercado. |

## 2. Dónde vive la colección personal (solo en el navegador)

| Clave `localStorage` | Contenido |
|---|---|
| `sc_multi_collection_state_v1` | **Fuente principal.** `{ [collectionId]: { prices, favs, sales, watch, collectionItems } }` |
| `sc_active_collection_id` | Colección activa. |
| `sc_collection_items`, `sc_prices`, `sc_favs`, `sc_sales`, `sc_watch` | Formato antiguo: ahora es un **espejo de la colección activa** (se reescribe en cada `persist()`). |
| `cardvault_personal_market_refs`, `cardvault_graded_market_refs` | Referencias de mercado personales. |
| `cardvault_cloud_autosync_v1` | Indicador de sincronización automática. |

- Identificador de carta: `cardKey = sección|número|nombre` (sin producto). Cada ejemplar queda separado por producto porque se guarda dentro de su `collectionId`.
- «Mi colección» ya es global: `globalInventoryRecords()` reúne los ejemplares de todas las colecciones del almacén, incluso las que no tienen ficha en el catálogo («Colección anterior»).
- Migración antigua: `migrateLegacyCollection()` crea ejemplares `legacy-*` a partir de `sc_prices[*].qty`.

## 3. Riesgos detectados (probados en navegador con datos ficticios)

| # | Riesgo | Gravedad | Estado |
|---|---|---|---|
| R1 | **Dos pestañas o PWA + navegador abiertos a la vez:** cada una guarda el almacén entero que tiene en memoria; la última en guardar borra lo añadido en la otra. | **Alta (pérdida de cartas)** | **Corregido**: sincronización entre pestañas (`storage` event) en `data-safety.js`. |
| R2 | **Falta `sc_active_collection_id`:** al arrancar, las claves espejo (de otra colección) se copiaban a Stadium Club → cartas duplicadas en el inventario global. | Media (duplicados) | **Corregido** en el arranque de `app.js`. |
| R3 | Importar un backup o restaurar desde la nube **sustituye** todo el inventario local, sin copia automática previa. | Alta si el backup es antiguo | **Mitigado**: punto de recuperación automático antes de importar, restaurar o borrar. |
| R4 | No había forma de volver a un estado anterior si algo fallaba al arrancar. | Alta | **Mitigado**: punto de recuperación al abrir la app (antes de cualquier migración), guardado en IndexedDB (no gasta cuota de `localStorage`). |
| R5 | El navegador puede vaciar el almacenamiento si falta espacio (y Safari iOS lo vacía tras 7 días sin uso si la app no está instalada en la pantalla de inicio). | Media | **Mitigado parcialmente**: se pide almacenamiento persistente (`navigator.storage.persist()`). Sigue siendo imprescindible el backup JSON o la copia en la nube. |
| R6 | Si `localStorage` se llena, `persist()` puede lanzar una excepción a mitad de escritura. | Baja | Pendiente (Fase 2). |
| R7 | La sincronización automática con la nube guarda el almacén completo; la protección por `updated_at` evita sobrescribir entre dispositivos, pero no fusiona. | Baja | Sin cambios; documentado. |
| R8 | Editar o eliminar un ejemplar desde «Mi colección» cambia de producto activo y necesita descargar su catálogo; sin conexión no se puede editar un ejemplar de otro producto. | Baja (no hay pérdida) | Pendiente (Fase 4). |

## 4. Cambios de la Fase 1

- `assets/js/data-safety.js` (nuevo, se carga **antes** de `app.js`): puntos de recuperación en IndexedDB (últimos 10, sin duplicar estados idénticos), descarga como backup v4 compatible con «Importar backup», sincronización entre pestañas y petición de almacenamiento persistente. **No escribe ni borra ninguna clave del inventario.**
- `assets/js/app.js`: protección contra duplicados al arrancar (R2) y punto de recuperación antes de importar o borrar valoraciones.
- `assets/js/cloud-sync.js`: punto de recuperación antes de restaurar desde la nube.
- `index.html`: carga de `data-safety.js` y panel «Puntos de recuperación automáticos» en *Datos*.
- `sw.js`: caché `v125`, incluye `data-safety.js`.
- `tests/data-safety.cjs` + paso en la CI: 26 comprobaciones con datos ficticios, sin red, en 360×800, 390×844, 430×932 y 1280×900.

## 5. Cómo recuperar datos

*Datos → Puntos de recuperación automáticos →* **Descargar** → *Importar backup* con ese archivo. (Al importar se crea antes otro punto de recuperación, así que también se puede deshacer).

## 6. Pruebas

`python3 -m http.server 4173` en la raíz y `CARDVAULT_LOCAL_URL=http://127.0.0.1:4173/ node tests/data-safety.cjs`.
Sobre `main` sin estos cambios fallan R1 y R2; con los cambios pasan las 26 comprobaciones.

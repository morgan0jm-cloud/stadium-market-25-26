# CardVault · Estado técnico verificado

**Fecha de consulta:** 24 de diciembre de 2026
**Repositorio:** `morgan0jm-cloud/stadium-market-25-26` · rama `main`
**Producción:** `https://stadium-market-25-26-web.vercel.app`

Sustituye a `ESTADO-TECNICO-2026-12-04.md`, que queda como histórico. Recuentos leídos en solo lectura en el esquema
`stadium_market` (`Prefer: count=exact` y SQL de lectura). No se ha modificado ninguna tabla.

## 1. Catálogo en Supabase

| Tabla | Filas |
|---|---:|
| `collections` | **281** (279 Topps; 2 de Panini sin cartas, que la app ya no muestra) |
| `cards` | **64.258** |
| `card_variants` | **557.275** |
| `odds` | 1.551 |
| `card_images` | 2.322 (2.306 cartas con foto) |
| `market_observations` | 18 |
| `price_history` | 0 |
| `price_sources` | 0 |

Temporadas: 2020/21 a 2026/27. El selector de colección ya tiene buscador y agrupa por temporada y marca (A9).

## 2. Cambios de esta revisión (replica/README.md, A1–A12)

| # | Estado | Qué se hizo |
|---|---|---|
| A1 | ✅ | `cardvault_graded_market_refs` pasa por `cvSafeParse`: si se daña, se aparta y el catálogo sigue saliendo. |
| A2 | ✅ | Las odds se leen paginadas con `sbFetchAll` (antes se cortaban en 1.000). |
| A3/A4 | ✅ | Fuente 130point/ReefAPI **retirada**: no consta permiso de 130point. Ver `FUENTES-VENTAS-TERMINOS-2026-12-24.md`. `/api/market-search` responde 410 sin llamar a nadie. |
| A7 | ✅ | La copia en la nube guarda y restaura la evolución del valor (`valueHistory`). |
| A8 | ✅ | supabase-js 2.49.1 servido desde `/assets/vendor/` con `integrity` (copia verificada con la huella sha512 de npm). |
| A9 | ✅ | Selector con buscador, agrupado por temporada y marca, sin colecciones vacías. |
| A12 | ✅ | Este documento y `README.txt`. |

Todo cubierto por pruebas en `tests/robustness.cjs`, junto con `data-safety`, `price-history` y `layout`.

## 3. Datos personales

- La colección personal sigue en el navegador (`sc_multi_collection_state_v1`), con puntos de recuperación en IndexedDB.
- La copia en la nube (opcional, con enlace mágico) guarda colecciones, precios propios, ventas, radar y evolución del valor.
- Las carpetas se guardan en cada copia (`folder`), así que van en los backups y en la nube.

## 4. Pendientes conocidos

- `price_history` y `price_sources` siguen vacías: los precios de mercado vienen de `market_observations` revisadas y de
  lo que guarda cada usuario.
- No hay ventas en directo hasta tener una API oficial (eBay Browse/Marketplace Insights o Cardmarket).
- Sin prueba E2E con dos dispositivos reales ni en un Android físico.
- `app.js` sigue siendo grande (A13).

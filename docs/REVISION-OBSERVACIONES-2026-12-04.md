# Revisión de observaciones de mercado pendientes (2026-12-04)

> **Estado:** el propietario aprobó todo el 2026-12-04. Se aplicaron A1–A6 y C1–C5 (11 filas, ahora `exact` + `reviewed`). B1 y B2 siguen pendientes porque hay que elegir el paralelo concreto.

La revisión partió de 13 filas con `verification_status = 'pending_review'`: se aprobaron y enlazaron A1–A6 y C1–C5 (11 filas); B1 y B2 continúan pendientes. La consulta de estado del 2026-12-04 confirma 18 observaciones en total: 16 `reviewed` + `exact` y 2 `pending_review` + `weak`. Las 5 observaciones adicionales ya revisadas proceden de otras cargas de mercado, no de esta tanda.

La sesión de Claude no pudo acceder a comps.no. A1–A6 y C1–C5 se aplicaron siguiendo la aprobación expresa del propietario; por tanto, el estado `reviewed` refleja esa decisión y no una comprobación independiente de cada venta. B1 y B2 no se deben resolver sin identificar el paralelo exacto.

**Leyenda de decisión:** ✅ confirmar (pasa a `exact`/`reviewed`) · ✏️ corregir la variante · ❌ rechazar (`rejected`).

## A. Coincidencia probable: el alias encaja y solo falta confirmar

| # | Carta | Nombre en la fuente | Variante canónica propuesta | Precio | Fecha | Enlace | Decisión |
|---|---|---|---|---|---|---|---|
| A1 | Base #30 Lamine Yamal | Blue Green Electric /140 | Blue/Green Electric Charge /140 | 200,00 USD | 18-11 | catálogo general | ✅ |
| A2 | Base #36 Lionel Messi | Aqua Mini-Diamond /199 | Aqua Mini Diamonds /199 | 115,50 USD | 08-11 | catálogo general | ✅ |
| A3 | Base #55 Erling Haaland | Magenta Mini-Diamonds /399 | Magenta Mini Diamonds /399 | 9,43 USD | 16-11 | catálogo general | ✅ |
| A4 | Base #55 Erling Haaland | RayWave Refractor | Ray Wave | 6,00 USD | 17-11 | [ficha](https://comps.no/kort/2025-26-topps-stadium-club-chrome-ucl/erling-haaland-2025-26-stadium-club-chrome-ucl-55-raywave-refractor-254063) | ✅ |
| A5 | Base #60 Kevin de Bruyne | Aqua Wave Refractor /199 | Aqua Wave /199 | 5,00 USD | 23-11 | catálogo general | ✅ |
| A6 | Base #95 Diego Maradona | Aqua Wave Refractor /199 | Aqua Wave /199 | 19,95 USD | 15-11 | catálogo general | ✅ |

## B. Ambiguas: la variante tiene más de un candidato y no está enlazada

| # | Carta | Nombre en la fuente | Candidatos | Precio | Enlace | Decisión |
|---|---|---|---|---|---|---|
| B1 | Base #19 Jude Bellingham | Yellow /275 | Yellow Refractor /275 · Yellow Mini Diamonds /275 | 9,50 USD | [ficha](https://comps.no/kort/2025-26-topps-stadium-club-chrome-ucl/jude-bellingham-2025-26-stadium-club-chrome-ucl-19-yellow-be5b49) | |
| B2 | Base #55 Erling Haaland | Pink /250 | Pink Refractor · Pink Wave · Pink Mini Diamonds (/250) | 29,99 USD | catálogo general | |

## C. Base con enlace solo al catálogo general

| # | Carta | Precio | Fecha | Nota | Decisión |
|---|---|---|---|---|---|
| C1 | Base #55 Erling Haaland | 5,50 USD | 20-11 | | ✅ |
| C2 | Say Cheese SC-9 Lamine Yamal | 19,99 USD | 10-11 | | ✅ |
| C3 | That UCL Feeling TUF-16 Erling Haaland | 10,50 USD | 17-11 | | ✅ |
| C4 | That UCL Feeling TUF-7 Lionel Messi | 19,95 USD | 11-11 | | ✅ |
| C5 | Warp Speed WS-14 Erling Haaland | 203,50 USD | 11-11 | ⚠️ Precio anómalo para un inserto Base: probablemente sea un paralelo o una venta graduada. Se aprobó el enlace a la carta Base, pero el importe sigue siendo atípico y no debe tratarse como una referencia representativa sin comprobar el comprobante. | ✅ |

## Cómo aplicar las decisiones

Claude aplica las decisiones en la base de datos cuando se las indiques; por ejemplo: "A1–A6 ✅, B1 Yellow Refractor, C5 ❌". Cada fila confirmada pasa a `match_level = 'exact'`, `verification_status = 'reviewed'` y queda enlazada a su variante canónica.

Las filas del catálogo general no tienen comprobante individual. Si se confirman, es con la palabra de quien revisó la fuente. La aprobación confirma el enlace de la observación a la carta/variante indicada, no garantiza que el precio sea una referencia de mercado representativa. En especial, C5 (203,50 USD para WS-14 Base) sigue marcado como importe atípico.

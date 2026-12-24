# CardVault frente a Card Ladder (replica, 24/12/2026)

Julián: «Hazme réplica Skill a Card Ladder para mejorar mi app Vault». Hay dos estudios hechos con las skills Replica
(recon, entrepreneur y diff):

| carpeta | qué contiene |
| --- | --- |
| [`cardladder/`](cardladder/) | Card Ladder a fondo: `recon.md` (18 pantallas, 10 flujos, datos y precios), `reviews.csv` (475 reseñas literales del App Store con enlace), `feedback.md` (qué gusta y qué se odia), `features.csv` (48 funciones) y `parity.md`. |
| [`cardvault/`](cardvault/) | CardVault desde su código: `recon.md` (17 pantallas, 9 flujos con sus toques), `features.csv` (unas 70 funciones), `problemas.md` (13 fallos nuevos y estado de las auditorías de `docs/`) y `capturas/` (a 390 px, con datos ficticios). |

**Límites:** WebFetch no estaba disponible y cardladder.com respondía 403, así que lo de su web sale de extractos de
búsqueda. Supabase no se pudo usar desde el navegador en este entorno, porque el proxy pone su propia clave, y la app
local arrancó con el catálogo de reserva. Los recuentos se leyeron aparte.

## Resultado

**Paridad de CardVault frente a Card Ladder: 47,6/100** (3 de 10 imprescindibles; `cardladder/parity.md`). Mide
cuánto de lo que hace Card Ladder tiene CardVault. No cuenta lo que solo tiene CardVault:
- en español y con el catálogo exacto de Topps UEFA y de los equipos;
- gratis y sin cuenta;
- registro de ventas con FIFO;
- calculadora de márgenes;
- laboratorio de gradación;
- copias de seguridad y puntos de recuperación.

**Lo que Card Ladder hace mejor que nadie:**
- más de 100 millones de ventas revisadas (eBay y casas de subastas);
- un valor estimado de cada carta con su confianza de 1 a 5;
- índices de mercado;
- la población de cartas gradadas;
- el valor diario de la colección.

**Lo que odian sus usuarios:**
- el precio: Pro cuesta 22,99 €/mes en España, y 120 reseñas lo critican;
- un escáner que no distingue paralelos ni refractor;
- fallos y pagos de Pro que no se activan;
- un catálogo flojo en cartas sin gradar;
- una búsqueda que exige el nombre exacto;
- ventas no pagadas que cuentan en el valor, sin forma de reportarlas;
- tener que poner siempre el precio de compra;
- todo en dólares.

**El hueco:**
- Card Ladder está solo en inglés y tiene 12 valoraciones en España;
- ninguna de sus 475 reseñas habla de fútbol ni de Europa;
- sus datos son sobre todo del eBay de EE. UU.

CardVault ya tiene lo que Card Ladder no ofrece: español, euros, catálogo exacto con paralelos y numeración, y uso
gratis y sin cuenta.

## Fallos de CardVault que hay que arreglar primero (de `cardvault/problemas.md`)

| # | grav. | qué pasa | dónde |
| --- | --- | --- | --- |
| A1 | 🔴 | Si la clave `cardvault_graded_market_refs` se corrompe, la app lanza un error al arrancar y el catálogo sale vacío, también al recargar. **Reproducido.** | `assets/js/app.js:138` (no pasa por `cvSafeParse`) |
| A2 | 🟠 | Las odds se leen sin paginar y Supabase corta en 1.000. Chrome UCC tiene 1.261, así que se pierden 261 sin aviso. **Comprobado.** | `assets/js/app.js:85` (usar `sbFetchAll`) |
| A3/A4 | 🟠 | Los precios vienen de 130point a través de ReefAPI. El límite de consultas y la caché solo viven en la memoria de la función y el endpoint es público, así que cualquiera puede gastar el cupo. Además, la auditoría del 3-12 decía que 130point no tenía API para terceros. **Hay que revisar los términos de ReefAPI y 130point.** | `api/market-search.js:17-37` |
| A7 | 🟡 | La copia en la nube no guarda la evolución del valor; el Backup JSON sí. | `assets/js/cloud-sync.js:50` |
| A8 | 🟠 | supabase-js se carga desde un CDN sin `integrity`. Si el CDN falla, no hay ni login ni sincronización. | `index.html` |
| A9 | 🟠 | 281 colecciones en un desplegable plano en el móvil, 2 de ellas vacías. | `index.html#collectionSelect`, `app.js:84,101` |
| A12 | 🟡 | Los documentos de estado están desfasados: hablan de 1.579 cartas y hoy hay 64.258 cartas, 557.275 variantes y 281 colecciones. | `docs/ESTADO-TECNICO-2026-12-04.md` |

## Mejoras, por orden (lo que falta frente a Card Ladder y cubre su hueco)

**1. Valor fiable de cada carta**
- Un «valor estimado» con su confianza: la última venta revisada, la mediana de las últimas N y el número de ventas.
  Siempre explicando cómo sale («basado en 4 ventas de los últimos 60 días»).
- Una sola moneda de referencia, el euro, con la conversión del día y el original a la vista.
- Excluir y reportar las ventas no pagadas o erróneas.

Arregla los temas 1 y 3 de las quejas a Card Ladder.

**2. Historial de ventas guardado**
- Guardar en `price_history` las ventas revisadas (hoy está vacía).
- La gráfica de precio por carta, con rangos de tiempo.
- Una cola de revisión de observaciones en la app (`market_observations`).

**3. Ventas europeas:** sumar fuentes europeas con permiso o API oficial: eBay España, Alemania y Reino Unido por la API
de eBay, y Cardmarket por su API. Nada de scraping sin permiso.

**4. Colección como cartera**
- La evolución del valor también en la nube (A7).
- Variación diaria por carta.
- Carpetas o álbumes.
- Alta sin precio de compra y con el origen (sobre, caja, intercambio).

**5. Selector de colección usable:** buscador y agrupado por temporada y marca, en vez de 281 opciones en una lista
(A9).

**6. Alertas de precio fuera de la app:** push en la PWA o correo, cuando una carta del radar baje del precio máximo.

**7. Índice propio:** del fútbol, por club o por colección, calculado con las ventas guardadas. No es el CL50 ni su
método: es un diseño propio.

**8. Escanear y confirmar el paralelo:** reconocer la carta por la foto y que el usuario confirme el paralelo en 1
toque. Es justo donde falla Card Ladder.

**9. Escaparate público de la colección** con un enlace.

**10. Más adelante:**
- búsqueda por número de certificado de PSA o BGS;
- población de gradadas (solo enlazando a las webs oficiales).

**Qué no copiar:**
- la base de ventas de Card Ladder;
- su marca;
- el CL50 y su método;
- los datos de población de las gradadoras;
- el muro de pago para ver tu propia colección.

## Texto para el chat donde construyes CardVault

```
Haz git pull origin main y lee replica/README.md (CardVault frente a Card Ladder) y replica/cardvault/problemas.md. Cada cambio con su prueba en tests/ (que falle antes y pase después) y sin romper data-safety, price-history, robustness ni layout.
Primero, los fallos:
1. A1: assets/js/app.js:138, gradedMarketRefs con cvSafeParse (hoy, si la clave se corrompe, el catálogo sale vacío). Prueba en tests/robustness.
2. A2: app.js:85, leer las odds con sbFetchAll (hoy se pierden 261 de Chrome UCC al cortar en 1.000).
3. A3/A4: api/market-search.js. Límite de consultas y caché que no dependan de la memoria de una instancia (por ejemplo, en Supabase o en un KV), y endpoint protegido (origen o clave de la app). Antes de seguir, apunta en docs/ qué permiten los términos de ReefAPI y de 130point; si no lo permiten, quita esa fuente.
4. A7: la copia en la nube incluye la evolución del valor (cloud-sync.js:50).
5. A8: supabase-js con integrity, o servido desde el propio dominio.
6. A9: selector de colección con buscador y agrupado por temporada y marca, sin las vacías.
7. A12: actualiza docs/ESTADO-TECNICO (64.258 cartas, 557.275 variantes, 281 colecciones) y el README.
Después, las mejoras 1 a 4 de replica/README.md:
- valor estimado con confianza y explicado, en euros con la moneda original a la vista, y reportar o excluir ventas no pagadas;
- price_history con gráfica por carta y cola de revisión;
- fuentes europeas solo por API oficial (eBay Browse/Marketplace Insights si hay acceso, Cardmarket API);
- cartera con evolución en la nube, variación diaria, carpetas y alta sin precio de compra.
No copies datos, marca, índice ni textos de Card Ladder.
```

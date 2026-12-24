# Recon: Card Ladder (iOS, Android, web)

- **Alcance:** el bucle central de Card Ladder: buscar una carta → ver sus ventas reales y la gráfica de precio → valorarla (CL Value) → meterla en la colección y seguir el valor total. Se añaden índices, alertas, comparativas, población de gradaciones, importación, escaneo y showcase.
- **Para:** CardVault (PWA de Julián, cromos/cartas Topps de fútbol: Stadium Club Chrome, UEFA Club Competitions y team sets de Real Madrid y Barcelona; catálogo en Supabase, colección local). El estudio sirve para elegir qué patrones adoptar, no para copiar datos ni marca.
- **Fecha:** 2026-12-24
- **Método y límites:** solo fuentes públicas. Usé WebSearch, la API de búsqueda/lookup de iTunes, el feed RSS oficial de reseñas de Apple y las fichas públicas de apps.apple.com, que leí con curl, una por país (us, es, gb). **WebFetch no está disponible.** Desde el proxy, **cardladder.com respondió 403** y **cardladder.zendesk.com quedó bloqueado** (host no permitido), así que el contenido de su web y de su centro de ayuda llega de los extractos de WebSearch y no de una lectura directa. No vi capturas de pantalla ni usé ninguna cuenta. Lo que se deduce de reseñas o de terceros va marcado con su confianza.

## Fuentes

| # | fuente | URL | qué aporta |
| --- | --- | --- | --- |
| 1 | Ficha App Store US (lookup API + página) | https://apps.apple.com/us/app/card-ladder/id1541535971 · https://itunes.apple.com/lookup?id=1541535971&country=us | descripción Free vs Pro, IAP 19,99 $/mes y 199,99 $/año, versión 4.4.1 (2026-12-23), 4,86★ con 13.431 valoraciones, iOS 15.1+, «Designed for iPhone», solo inglés, n.º 40 en Deportes |
| 2 | Ficha App Store ES | https://apps.apple.com/es/app/card-ladder/id1541535971 | 22,99 €/mes y 229,99 €/año; **12 valoraciones** en España; idioma EN |
| 3 | Ficha App Store GB | https://apps.apple.com/gb/app/card-ladder/id1541535971 | 19,99 £/mes y 199,99 £/año; 142 valoraciones; n.º 143 en Deportes |
| 4 | Notas de versión (lookup `releaseNotes`) | lookup del n.º 1 | «Add Veriswap and PokeColor comps», «Handle restore purchases…», «Alert users when they've already had a free trial in the past and will be billed immediately» |
| 5 | Página Go Pro (extracto de búsqueda) | https://www.cardladder.com/go-pro | 20 $/mes o 200 $/año, prueba de 7 días, tabla Free/Pro (Collection, Sales History y Watchlist solo Pro), «CL Value estimates» y «camera search» solo Pro, población con crecimiento en el tiempo |
| 6 | Página de precios (extracto de búsqueda) | https://www.cardladder.com/pricing | subida de 15 a 20 $/mes y de 150 a 200 $/año desde el 1 de febrero de 2025 |
| 7 | Home cardladder.com (extracto de búsqueda) | https://cardladder.com | «100M+ historical sales», fuentes eBay, Goldin, Heritage y Fanatics, población de PSA, BGS, SGC y CGC |
| 8 | Ayuda: «What is Card Ladder Value» (extracto de búsqueda) | https://cardladder.zendesk.com/hc/en-us/articles/11943876265239-What-is-Card-Ladder-Value | CL Value = último precio vendido anclado al índice de mercado del jugador; confianza de 1 a 5; remite a un white paper |
| 9 | Índices | https://www.cardladder.com/indexes · https://www.cardladder.com/indexes/sealed | índices de mercado, incluido uno de producto sellado |
| 10 | «Why Card Ladder» (extracto de búsqueda) | https://cardladder.com/why-card-ladder | qué no cuenta (marketplaces de redes sociales, ventas privadas, tiendas y ferias, salvo verificación del Research Team); filtra ventas manipuladas y atípicas |
| 11 | Compra por Collectors Universe (PSA) | https://sportscollectorsdigest.com/news/collectors-universe-acquires-card-ladder-card-grading-values · https://dynespressbox.com/?p=3067 | adquisición anunciada el 2 de diciembre de 2021 |
| 12 | eBay usa datos de Card Ladder | https://www.cllct.com/sports-collectibles/memorabilia/ebay-to-add-card-ladder-data-to-its-price-guide | el índice de Card Ladder alimenta la guía de precios de eBay |
| 13 | Card Ladder en Fanatics Collect | https://www.si.com/collectibles/news/posts/card-ladder-coming-to-fanatics-collect-listings-01j92142txaf | sus datos aparecen en los anuncios de Fanatics Collect (antes PWCC) |
| 14 | Reportajes mensuales con datos de Card Ladder | https://www.cllct.com/sports-collectibles/sports-cards/record-416-million-spent-on-online-card-sales-in-august · https://www.cllct.com/sports-collectibles/sports-cards/december-2025-finishes-as-fourth-highest-month-for-card-sales-in-history | reparto por plataforma (eBay, Fanatics Collect, Heritage, Goldin, REA, Alt) |
| 15 | SI: cartas Topps Chrome UEFA con datos de Card Ladder | https://www.si.com/collectibles/news/lamine-yamal-and-sir-alex-ferguson-hot-cards-of-topps-chrome-uefa-club | Card Ladder sí registra ventas de Topps Chrome UEFA (p. ej. «102 sales registered by Card Ladder» de una carta de Nwaneri) |
| 16 | Comparativa de un tercero, mercado canadiense | https://pregradecards.com/blog/cardsource-vs-cardladder-canadian-market-data-2026 | describe los datos de eBay de Card Ladder como «Primarily US eBay sales data» (fuente secundaria) |
| 17 | Ficha Google Play (agregadores) | https://apkcombo.com/card-ladder/com.ladderstudios.cardladder/ · https://apppricinglab.com/app/google_play/com.ladderstudios.cardladder | paquete `com.ladderstudios.cardladder`, Android 7.0+, v4.4.0; no se leyó la ficha oficial de Play |
| 18 | Desglose de UX de un tercero | https://screensdesign.com/apps/card-ladder/ | pantalla de cámara (disparador y galería) y búsqueda de ventas por número de certificado y por foto |
| 19 | Crítica de un dealer | https://cardscrubs.substack.com/p/stop-using-cardladder | afirma que eBay «See Insights» da casi los mismos datos; un comentario dice que Card Ladder no permite comps en bloque |
| 20 | Feed oficial de reseñas de Apple | https://itunes.apple.com/{us,gb,ca,au,es}/rss/customerreviews/page={1..10}/id=1541535971/sortby=mostrecent/json | 475 reseñas (ver `reviews.csv` y `feedback.md`) |
| 21 | Competidores (lookup API, US/ES/GB) | ver la sección «Competidores» | descripción, valoraciones y presencia por país |

## Bucle central

**Un coleccionista o vendedor busca una carta concreta (año, set, jugador, paralelo, gradación), ve todas sus ventas reales de varias casas y un valor estimado que se actualiza a diario, y sigue el valor de su colección como si fuera una cartera de bolsa.** Pagan por las ventas históricas completas y la valoración diaria de la colección: ambas son solo Pro (fuentes 1 y 5).

## Plataformas y precio

| | dato | fuente |
| --- | --- | --- |
| iOS | iPhone y iPod touch con iOS 15.1+, Mac con M1 o posterior, visionOS; en iPad es «Designed for iPhone», sin interfaz nativa de iPad | 1 |
| Android | Google Play, `com.ladderstudios.cardladder`, Android 7.0+ | 17 |
| Web | cardladder.com: la web es anterior a la app; la app iOS salió el 2 de febrero de 2021 y la acompañó una ola de reseñas de «finally a mobile app» | 1, 7, reseñas |
| Idioma | solo inglés, también en la tienda española | 1, 2 |
| Free | buscar valores y estadísticas de las cartas verificadas, noticias diarias, resúmenes diarios de ventas, seguir el Card Ladder Index, comprar en varios marketplaces | 1 |
| Pro | todo lo de Free más: histórico completo de ventas de cada marketplace, CL Value avanzado, añadir cualquier carta a la colección con su valor, valor total de la colección, rendimiento de mercado por jugador, alertas de precio, dashboard personalizable, búsqueda, filtros y orden avanzados, comparativas de varias cartas, ver showcases de otros, búsqueda por cámara | 1, 5 |
| Precio Pro | 19,99 $/mes o 199,99 $/año (US) · 22,99 €/mes o 229,99 €/año (ES) · 19,99 £/mes o 199,99 £/año (GB) · prueba de 7 días · 15 → 20 $/mes desde el 1 de febrero de 2025 | 1, 2, 3, 5, 6 |
| Propiedad | Ladder Studios, Inc.; comprada por Collectors Universe (PSA) el 2 de diciembre de 2021; Collectors también es dueña de SGC y Beckett | 11, https://www.espn.com/espn/story/_/id/47319181/psa-parent-company-buys-card-grading-rival-beckett |

## De dónde salen los datos

- **Ventas.** Son «100M+ historical sales» de cartas deportivas, TCG y no deportivas (fuente 7). La ficha de la app habla de «sales data from all the top platforms»; un extracto de búsqueda cita «14 platforms» sin dar la lista. Por nombre: **eBay, Goldin, Heritage, Fanatics Collect (antes PWCC)** (fuente 7), Robert Edwards Auctions (REA) y **Alt** en los informes mensuales (fuente 14), y **Veriswap y PokeColor**, añadidos en la versión 4.4.x (fuente 4). Para comprar enlaza a PWCC, eBay y MySlabs (extracto de la ficha).
- **Qué no cuenta.** Facebook Marketplace y otros marketplaces de redes sociales, ventas privadas, tiendas y ferias, salvo que un researcher de Card Ladder las verifique. Tampoco cuenta tiendas minoristas ni memorabilia (fuente 10).
- **Curación.** Un «Research Team verifies thousands of sales every day»; filtran manipulación y valores atípicos (fuente 10). Aun así, varias reseñas se quejan de ventas falsas o no pagadas que siguen ahí y de que no hay forma de reportarlas (ver `feedback.md`).
- **Población.** Informes de población de **PSA, BGS, SGC y CGC**, con su crecimiento en el tiempo en Pro (fuentes 5 y 7). La versión de soporte CGC/CSG añadió búsqueda por certificado CGC (extracto de la ficha).
- **Distribución B2B.** Sus datos alimentan la guía de precios de eBay (fuente 12) y aparecen en los anuncios de Fanatics Collect (fuente 13). Es la referencia de la industria.
- **Sesgo geográfico.** Una fuente secundaria los describe como «Primarily US eBay sales data» (fuente 16). Las ventas de cartas UEFA que aparecen en SI van en dólares (fuente 15). No encontré ninguna fuente que diga que cubren eBay.es, eBay.de, eBay.co.uk, Cardmarket, Wallapop ni Vinted. **Inferencia de confianza media:** su cobertura del mercado europeo en euros es pequeña o nula.

## Pantallas (inventario inferido)

| ID | pantalla | cómo se llega | propósito | componentes clave | estados vistos / citados | evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| S01 | Inicio / Dashboard | pestaña inicial | resumen: valor de la colección, índice, noticias | tarjetas de widget, botón de ajustes (engranaje), dashboard personalizable (Pro) | normal; crash al tocar el engranaje (2024) | 1; reseña 10951338532 |
| S02 | Feed / noticias / resumen diario de ventas | pestaña Feed | contenido del hobby y top ventas del día | lista de artículos, recap diario | filtro por deporte pedido | 1; reseña 8553164160 |
| S03 | Búsqueda | pestaña Search | encontrar una carta o una venta | barra de búsqueda (el foco no entra solo), filtros avanzados (Pro), búsqueda por certificado, por foto | «not found, try searching something else», exige el texto exacto, carga infinita | 18; reseñas 14729346276, 12661952645, 13657687225 |
| S04 | Cámara / búsqueda por foto | botón de cámara en Search o en Añadir | identificar la carta con una foto | visor, disparador, galería | sin resultados, carta equivocada, imagen oscura, opción desaparecida tras una actualización | 5, 18; reseñas 14570735393, 14701202986, 11434755683 |
| S05 | Ficha de carta (perfil de la carta) | resultado de búsqueda | ver CL Value, gráfica, ventas y población | cabecera con imagen, CL Value con confianza 1–5, gráfica de precio con rango temporal (más allá de 2 semanas o 6 meses solo Pro), selector de gradación y de empresa | bloqueado a un perfil de gradación tras la actualización de 2026 | 8; reseñas 8221951389, 14863069977, 14033178080 |
| S06 | Historial de ventas (Sales History) | ficha → Sales, o pestaña Sales | lista de todas las ventas reales | fila de venta (fecha, precio, plataforma, gradación, foto, enlace), filtros, CL Value en cada venta | Pro; ventas antiguas que faltan | 1, 5, 8; reseñas 14892217207, 14527697340 |
| S07 | Población (Pop report) | ficha → Pop | población por nota y empresa | tabla por nota, gráfica de crecimiento (Pro), cambio de empresa PSA/BGS/SGC/CGC | fallo de navegación: al tocar una venta desde Pop vuelve a la anterior | 5, 7; reseñas 14291504803, 14033178080 |
| S08 | Comparar cartas | ficha → Compare (Pro) | superponer las gráficas de varias cartas | selector múltiple, gráfica superpuesta | Pro | 1 |
| S09 | Índices | pestaña Indexes / Ladder | CL50 y otros índices de categoría, jugador o sellado | gráfica del índice, variación por periodo, lista de componentes | Free (índice CL), Pro (jugadores) | 1, 9; CB Insights (https://www.cbinsights.com/company/card-ladder) |
| S10 | Ficha de jugador / mercado del jugador | índice → jugador | índice del jugador y sus cartas | gráfica, lista de cartas | Pro | 1, 8 |
| S11 | Colección (My Collection) | pestaña Collection (Pro) | valor total y su evolución | total, gráfica de evolución, carpetas, lista de cartas con CL Value, ganancia o pérdida | vacía; pestaña ausente si Pro no se activa; valores en USD que cambian el coste en otra divisa | 1, 5; reseñas 13778398226, 14217349091 |
| S12 | Añadir carta a la colección | Colección → + o ficha → Add | registrar una carta | buscador, campos (gradación, cert, precio y fecha de compra obligatorios), carpeta | datos que solo se rellenan solos si es slab; obliga a poner precio de compra | reseñas 12013314056, 14195969950, 8426746243 |
| S13 | Importar colección | web / Colección | alta masiva | importación CSV (un tercero lo menciona), sincronización con PSA Vault, que no es fácil | la importación desde PSA Vault se pide | reseña 14267425996; búsqueda (sin documentación oficial) |
| S14 | Watchlist y alertas de precio | ficha → estrella / campana (Pro) | seguir cartas y recibir aviso | lista, umbral de precio, push y correo diario del valor | Pro | 1, 5; reseñas 12423057980, 6966512243 |
| S15 | Showcase | perfil / colección → compartir | mostrar la colección con un enlace público | galería pública, enlace | el nivel (Free o Pro) no está claro | 1, 5; https://www.cardladder.com/showcase/XwR1b0DrDEcswARrWp9qYEawdWX2 |
| S16 | Shop | pestaña Shop | comprar en eBay, PWCC/Fanatics, MySlabs | listado de anuncios externos | se queda girando | 1; reseña 11128597248 |
| S17 | Go Pro / paywall | cualquier función Pro | suscripción | tabla Free/Pro, prueba de 7 días, IAP mensual y anual, restaurar compras | Pro no se activa tras pagar; «already subscribed» | 1, 4, 5; tema «billing» en `feedback.md` |
| S18 | Ajustes / cuenta | engranaje | divisa (solo Pro), metodología de precio, modo oscuro, cerrar sesión | selector de divisa, de metodología («several pricing methodologies») | divisa bloqueada en Free; cierres de sesión | reseñas 14754882026, 13443819406, 9111973323, 14759617087 |

Total: 18 pantallas.

## Flujos

```
F01 Comprobar cuánto vale una carta (comp)
    S03 búsqueda -> S05 ficha -> S06 ventas
    clics del camino feliz: ~4 (tocar Search, tocar el campo, escribir, elegir resultado)
    bordes: el nombre no se escribe exactamente igual -> 0 resultados; carta raw sin ficha;
            cambiar de empresa de gradación; histórico bloqueado sin Pro

F02 Identificar una carta con la cámara
    S03/S12 -> S04 cámara -> S05 ficha
    clics: 3
    bordes: refractor/brillo, funda o top loader, poca luz, sin coincidencia -> escribir a mano

F03 Añadir una carta a la colección
    S05 -> S12 añadir (gradación, cert, precio y fecha de compra, carpeta) -> S11
    clics: ~6-8 por carta; una carta cada vez; no se pueden añadir varias a una carpeta
    bordes: carta sacada de un sobre (sin precio de compra), carta heredada, divisa distinta de USD

F04 Seguir el valor de la colección
    S11 total y gráfica -> carta -> S05
    aviso diario por correo con el valor (reseña 6966512243)

F05 Crear una alerta de precio
    S05 -> S14 umbral -> push

F06 Leer el mercado
    S09 índice CL50/categoría -> S10 jugador -> S05 carta

F07 Ver la población de una carta graduada
    S05 -> S07 pop por empresa y nota -> venta

F08 Comparar varias cartas
    S05 -> S08 añadir cartas -> gráfica superpuesta

F09 Hacerse Pro
    cualquier función Pro -> S17 -> prueba de 7 días -> IAP
    bordes: compra no reconocida, nuevo teléfono, restaurar compras, prueba ya usada -> cobro inmediato (nota de la v4.4)

F10 Compartir la colección
    S11 -> S15 showcase -> enlace
```

## Componentes

| componente | variantes | estados | dónde |
| --- | --- | --- | --- |
| Barra de búsqueda | texto, cert, foto | vacía, cargando, sin resultados | S03, S12 |
| Fila de venta | raw/graded, plataforma, con foto | normal, sin verificar (muestra el CL Value) | S06, S07 |
| Gráfica de precio o índice | 2 semanas (Free), 6 meses, 1 año, todo (Pro), comparativa superpuesta | cargando, bloqueada (Pro) | S05, S08, S09, S10, S11 |
| Badge de CL Value + confianza 1–5 | | | S05, S06, S11 |
| Tabla de población | PSA, BGS, SGC, CGC | | S07 |
| Tarjeta de carta | imagen, jugador, set, paralelo, nota, valor, Δ | | S03, S11, S15 |
| Paywall / upsell «Go Pro» | modal, banner, candado inline | | todas |
| Selector de empresa de gradación | | | S05, S07, S12 |
| Formulario de alta en la colección | | | S12 |
| Navegación por pestañas | Home, Search, Collection, Indexes/Ladder, Shop | | global |

## Modelo de datos inferido

```
Card        id, sport/category, year, set, subset/insert, number, player_id, parallel, print_run (/N),
            image_url, is_rookie, verified (catálogo «verified cards»)
            evidencia: ficha 1 («verified cards»), reseñas sobre paralelos y refractors, búsqueda por set y jugador
            confianza: alta (campos exactos: media)

Player      id, name, sport, index_id
            evidencia: 1 («Track player market performances»), 8 (índice del jugador)
            confianza: alta

GradeProfile  card_id, grader (PSA|BGS|SGC|CGC|raw…), grade (1–10, 9.5…)
            evidencia: 5, 7; reseñas 14033178080, 14127734549 (falta TAG), 13917392621 (falta ACE)
            confianza: alta

Sale        id, card_id, grade_profile_id, platform (eBay|Goldin|Heritage|Fanatics|REA|Alt|Veriswap|PokeColor…),
            sale_type (auction|BIN|best offer), price_usd, sold_at, listing_url, image, cert_number,
            verified (bool), excluded_reason (outlier|manipulation|unpaid)
            evidencia: 4, 7, 8 («unverified sales»), 10, reseñas 14658867544 y 14530808718 (ventas no pagadas)
            confianza: alta (sale_type y excluded_reason: guess)

Index       id, kind (market CL50 | category | player | sealed), value, date (serie diaria), constituents
            evidencia: 1, 8, 9, CB Insights
            confianza: alta (constituents: media)

CLValue     card_id + grade_profile_id, value_usd, confidence (1–5), anchor_sale_id, computed_at (diario)
            regla: último vendido × (índice del jugador hoy / índice del jugador en la fecha de esa venta)
            evidencia: 8
            confianza: alta en la regla general, guess en la fórmula exacta (white paper no leído)

Population  card_id, grader, grade, count, as_of (serie temporal)
            evidencia: 5, 7
            confianza: alta

User        id, email, plan (free|pro_monthly|pro_yearly), trial_used, currency (Pro), pricing_methodology, theme
            evidencia: 4, 5, reseñas 14754882026 y 13443819406
            confianza: alta

CollectionItem  id, user_id, card_id, grade_profile_id, cert_number, purchase_price, purchase_currency?
            (se guarda en USD: reseña 14217349091), purchase_date, folder_id, notes
            evidencia: reseñas 14195969950, 14267425996, 14652970751
            confianza: alta (divisa: media)

Folder      id, user_id, name
            evidencia: reseña 14267425996; confianza: alta

CollectionSnapshot  user_id, date, total_value  (gráfica de evolución y correo diario)
            evidencia: reseñas 6966512243 y 13201549022 («daily updates of collection value»); confianza: media

Watch/Alert  user_id, card_id|player_id, threshold, direction, channel
            evidencia: 1 («Configure price alerts»), 5 (Watchlist); confianza: alta

Showcase    user_id, public_slug, items
            evidencia: 1, 5, URL /showcase/{uid}; confianza: alta

Article/DailyRecap  id, date, title, body, top_sales[]
            evidencia: 1; confianza: alta
```

Relaciones: Player 1-n Card, Card 1-n GradeProfile, GradeProfile 1-n Sale, GradeProfile 1-1 CLValue (diario), GradeProfile 1-n Population, Player 1-1 Index, User 1-n CollectionItem → GradeProfile, User 1-n Folder, User 1-n Alert, User 1-1 Showcase.

**Conclusión para CardVault:** el corazón de Card Ladder es la separación **carta (catálogo) → perfil de gradación → venta observada → valor derivado**. CardVault ya tiene `cards` → `card_variants` (paralelos y numeración) → `market_observations` (con `reviewed`, `exact` y `card_variant_id`). Le faltan la dimensión de gradación, el valor derivado con confianza y las instantáneas del valor de la colección.

## Matriz de funciones

Ver `features.csv`: 48 filas (must 15, should 19, could 8, skip 6). En `original`: yes = lo tiene, no = no lo tiene (son mejoras sacadas de las reseñas), partial o unknown cuando la evidencia es parcial. La columna `clone` (CardVault) está vacía a propósito: la rellenará otra revisión.

## Fuera de alcance (no se puede o no se debe clonar)

- La base de ventas de Card Ladder (los «100M+ historical sales») y su Research Team. Son datos y trabajo suyos. CardVault tiene que construir su propia fuente de observaciones.
- Los acuerdos B2B con eBay, Fanatics Collect, Goldin, Heritage, etc.
- Los datos de población de PSA, BGS, SGC y CGC. Pertenecen a las empresas de gradación; solo se pueden enlazar o consultar por las vías públicas de cada una.
- La marca, el nombre, el CL50 y el contenido editorial.
- La metodología exacta del índice, publicada en su white paper (no leído).

## Tamaño

Inventario: 18 pantallas, 10 flujos y unas 13 entidades. Para CardVault el alcance útil es menor: S03, S05, S06, S11, S12, S14 y S15, más un índice propio de fútbol.

Partes difíciles:
1. Una fuente de ventas fiable en euros, con deduplicación y descarte de ventas no pagadas.
2. Un valor derivado con confianza cuando hay pocas ventas, que es lo normal en cartas /50 o /25 de fútbol.
3. Reconocimiento por cámara de paralelos Chrome y refractors, justo donde Card Ladder falla.

Tamaño: **L** para todo el bucle con valoración diaria; **M** para colección, ventas observadas manualmente, gráfica, valor total y alertas.

## Competidores directos (contexto)

Valoraciones de la API lookup de iTunes (2026-12-24). CollX no aparece en la consulta de lookup para `es` ni para `gb`.

| app | id | valoración US | ES / GB | qué hace mejor que nadie | fuente |
| --- | --- | --- | --- | --- | --- |
| **Card Ladder** | 1541535971 | 4,86★ · 13.431 | 12 / 142 | **Datos de ventas verificadas de muchas casas de subastas, CL Value e índices** («S&P 500 de las cartas»); es la referencia que usan eBay y Fanatics | fuentes 1, 7, 12, 13 |
| **Collectr** | 1603892248 | 4,88★ · 72.838 | 762 / 6.081 | **Cartera multi-TCG** (Pokémon, Magic, One Piece, Lorcana… y Funko) con raw, graded y sellado, **multidivisa** («including crypto»), mayores subidas y bajadas | https://apps.apple.com/us/app/collectr-tcg-collector-app/id1603892248 |
| **CollX** | 1581164444 | 4,60★ · 52.466 | — / — | **Escáner visual gratuito** contra «20+ million cards», incluidos paralelos y graded, **más marketplace propio** para vender con envío y seguimiento; cubre fútbol | https://apps.apple.com/us/app/collx-sports-card-scanner/id1581164444 |
| **PSA** | 996239729 | 4,83★ · 67.911 | 170 / 530 | **Ciclo completo de gradación**: verificar certificados, enviar a gradar, seguir pedidos, cartera, vender por PSA Vault y eBay, carpetas y enlaces públicos | https://apps.apple.com/us/app/psa-card-tracking-grading/id996239729 |
| **Sports Card Investor** (Market Movers) | 1533690124 | 4,84★ · 37.895 | 16 / 206 | **Gratis al 100 %**: tendencias hot/cold, «best deals» y comps de 11 marketplaces; se financia con afiliación | https://apps.apple.com/us/app/sports-card-investor/id1533690124 |
| **PriceCharting** | 6452190948 | 4,82★ · 28.673 | 270 / 1.302 | **Gratis y multicategoría** (videojuegos, cartas, cómics, monedas, LEGO), **localizada en 13 idiomas, español incluido**, búsqueda por foto o código de barras, avisos de anuncios por debajo del valor de mercado, lotes en PDF para ferias, recomendación de qué gradar | https://apps.apple.com/us/app/pricecharting-tcg-collector/id6452190948 |

En las reseñas de Card Ladder también se nombra **Alt** como alternativa gratuita que retira las ventas no pagadas (reseñas 14658867544 y 14313018825). También aparecen Ludex (alta de cartas más simple, reseña 11060398045) y TCGplayer (mejor cámara, reseña 13851794685).

## Siguiente paso

`/replica-architect` con la parte de CardVault (gradación, valor derivado y snapshots), después de que otra revisión rellene la columna `clone` de `features.csv`.

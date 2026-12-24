# Card Ladder: qué dicen sus usuarios

- **Fecha:** 2026-12-24
- **Muestra:** **475 reseñas** del feed oficial de reseñas de Apple: us 437, ca 29, au 5, gb 4, **es 0** (páginas 1-10 de cada país; las demás páginas vinieron vacías). `reviews.py` quitó 1 duplicado de texto y analizó 474.
- **Estrellas:** 5★ 241 · 4★ 25 · 3★ 28 · 2★ 30 · 1★ 151. Fechas del 2021-02-03 al 2026-12-21.
- **Fuente única:** todas las reseñas son del App Store. Google Play, Reddit, Trustpilot y similares no se recogieron (WebFetch no está disponible y esos dominios no son accesibles desde aquí). Por eso `reviews.py` marca como «thin» los temas que solo aparecen en un país. Las citas son literales, en el inglés original, y cada una enlaza a la página del feed donde está la reseña (el `#review-<id>` es el id de Apple, también en `reviews.csv`).
- **Texto:** en `reviews.csv` el campo `text` es «título + salto de línea + cuerpo», tal cual los publica Apple.

**Dos sesgos que conviene saber antes de leer los números:**
1. La ficha US tiene 4,86★ sobre 13.431 valoraciones, pero las reseñas escritas son mucho más negativas: el 38 % tiene 1 o 2★. Quien escribe suele ser quien se queja.
2. **46 de las 81 reseñas de 5★ de 2021 llegaron en la semana del lanzamiento de la app iOS** (2 al 10 de febrero de 2021). Muchas nombran al equipo (Chris, Josh, Kristina): es la comunidad que ya usaba la web. En 2026 el reparto 1★/5★ es 91/92.

**Lo que no aparece:** ninguna de las 475 reseñas menciona fútbol (*soccer*), UEFA, la Premier League ni Europa. En España la app tiene 12 valoraciones (ficha ES).

## Lo que más gusta (por qué pagan)

Conteos sobre reseñas de 4 y 5★ por palabras clave: comps, ventas o *last sold* 35 · colección o portfolio 45 · índices y datos de mercado 19 · equipo y comunidad 12.

1. **Es el estándar para comprobar ventas (comps): rápido y con varias fuentes.** Lo dicen sobre todo los revendedores.
> «This app is the gold standard for comps and pricing.» — 5★, app-store-us, 2026-09-20 · [14573909956](https://itunes.apple.com/us/rss/customerreviews/page=2/id=1541535971/sortby=mostrecent/json#review-14573909956)
> «I truly believe that there is no better app/site than Card Ladder to quickly and efficiently get me the most accurate sales.» — 5★, app-store-us, 2025-07-19 · [12913009773](https://itunes.apple.com/us/rss/customerreviews/page=6/id=1541535971/sortby=mostrecent/json#review-12913009773)
> «By far the best app that pulls from multiple sources very quickly.» — 5★, app-store-us, 2025-03-19 · [12440134702](https://itunes.apple.com/us/rss/customerreviews/page=6/id=1541535971/sortby=mostrecent/json#review-12440134702)
2. **La curación de las ventas** (quitar las malas) y la confianza en los datos.
> «they add good comps and remove the bad ones» — 5★, app-store-us, 2025-04-28 · [12595626716](https://itunes.apple.com/us/rss/customerreviews/page=6/id=1541535971/sortby=mostrecent/json#review-12595626716)
> «Whether it was not being able to find a card in their database, or simply inaccurate comp numbers. Card Ladder has proven to be far superior than any of them.» — 5★, app-store-us, 2025-02-27 · [12360446032](https://itunes.apple.com/us/rss/customerreviews/page=6/id=1541535971/sortby=mostrecent/json#review-12360446032)
3. **Ver la colección como una cartera:** valor diario, correo cada mañana y alertas.
> «The daily morning emails with your updated collection value are really helpful too.» — 5★, app-store-us, 2021-02-07 · [6966512243](https://itunes.apple.com/us/rss/customerreviews/page=8/id=1541535971/sortby=mostrecent/json#review-6966512243)
> «makes it easy to track the value of my collection, set alerts to buy and sell, find pop & undervalued cards and its seamlessly integrated with PSA» — 5★, app-store-us, 2025-03-15 · [12423057980](https://itunes.apple.com/us/rss/customerreviews/page=6/id=1541535971/sortby=mostrecent/json#review-12423057980)
4. **Lectura macro del mercado** con índices de jugador y de categoría. Lo valoran incluso quienes ponen 3★.
> «The data in the app about players, pokemon characters, indexes, etc provides an exceptional overview of both the macro and microeconomics of the trading card resale market.» — 3★, app-store-us, 2026-05-18 · [14080905053](https://itunes.apple.com/us/rss/customerreviews/page=4/id=1541535971/sortby=mostrecent/json#review-14080905053)
5. **Hecho por coleccionistas:** comunidad, contenido en YouTube e Instagram y un equipo con nombre.
> «Can’t imagine the hobby without it.» — 5★, app-store-ca, 2026-09-28 · [14605614271](https://itunes.apple.com/ca/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14605614271)

## Lo que más se odia (ranking de `reviews.py`, ponderado por estrellas bajas y reseñas recientes)

| # | tema | reseñas | ★ media | países | nota |
| --- | --- | --- | --- | --- | --- |
| 1 | Precio y muro de pago Pro | 120 | 2,4 | 3 | el tema más sólido; la subida de 2025 (de 15 a 20 $) se menciona |
| 2 | Escaneo o cámara que no reconoce la carta | 47 | 2,1 | 3 | sobre todo en paralelos y refractors, justo las cartas Chrome |
| 3 | Crashes y fallos | 34 | 1,3 | 3 | pico: **10 reseñas del 29 al 31 de octubre de 2026** por una versión que no abría |
| 4 | Cobros, prueba gratis y Pro que no se activa tras pagar | 35 | 1,2 | 2 | la peor nota media; la v4.4 lo intenta arreglar («restore purchases») |
| 5 | No encuentra la carta: catálogo incompleto, sobre todo raw y gama media | 41 | 2,1 | 3 | |
| 6 | UI confusa o anticuada | 26 | 2,8 | 3 | |
| 7 | CL Value poco fiable | 17 | 2,2 | 1 (thin) | |
| 8 | Una actualización la empeoró | 14 | 1,4 | 3 | |
| 9 | Búsqueda que exige el texto exacto | 18 | 2,2 | 1 (thin) | |
| 10 | Soporte | 14 | 1,9 | 1 (thin) | |
| 11 | Comps desactualizados, incompletos o falsos | 15 | 2,5 | 1 (thin) | |
| 12 | Alta de cartas en la colección pesada | 12 | 2,1 | 2 | |
| 13 | Divisas fuera de EE. UU. | 2 | 2,0 | 1 (thin) | anecdótico en número, pero muy relevante para CardVault |

(«thin» = menos de 3 reseñas o una sola fuente. Aquí casi todo es App Store US, así que lean el número como una tendencia dentro de esa tienda.)

### 1. Precio y muro de pago
> «Can’t do anything in the app without spending $200/yr for something a hundred other apps do for free.» — 1★, app-store-us, 2026-12-21 · [14943465314](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14943465314)
> «It seems all helpful features (searching for a specific card) are hidden behind a paywall» — 1★, app-store-us, 2026-03-06 · [13821030283](https://itunes.apple.com/us/rss/customerreviews/page=4/id=1541535971/sortby=mostrecent/json#review-13821030283)
> «Can’t even switch currencies in the default settings if you don’t pay for Pro LOL.» — 1★, app-store-ca, 2026-11-05 · [14754882026](https://itunes.apple.com/ca/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14754882026)
> «25% increase in monthly rate» — 2★, app-store-ca, 2025-02-07 · [12283508117](https://itunes.apple.com/ca/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-12283508117)

### 2. Escáner que no sirve para paralelos
> «98% of the time I take a photo of a card EVERY PARALLEL aside from the one I took a photo of appears.» — 2★, app-store-us, 2026-08-04 · [14389142097](https://itunes.apple.com/us/rss/customerreviews/page=3/id=1541535971/sortby=mostrecent/json#review-14389142097)
> «I started tonight with 78 cards and only 15 scanned correctly.» — 1★, app-store-us, 2025-07-17 · [12904747627](https://itunes.apple.com/us/rss/customerreviews/page=6/id=1541535971/sortby=mostrecent/json#review-12904747627)
> «Be prepared to type because the camera will maybe recognize 1 in 10 cards.» — 2★, app-store-us, 2026-08-05 · [14391765746](https://itunes.apple.com/us/rss/customerreviews/page=3/id=1541535971/sortby=mostrecent/json#review-14391765746)

### 3. Crashes y actualizaciones que rompen cosas
> «But now the app crashes without loading every time I try to open it.» — 1★, app-store-us, 2026-10-30 · [14729234346](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14729234346)
> «Now the app is locked to one grading profile unless you completely back out and search again.» — 1★, app-store-us, 2026-05-05 · [14033178080](https://itunes.apple.com/us/rss/customerreviews/page=4/id=1541535971/sortby=mostrecent/json#review-14033178080)
> «Before, you could view all graded sales across different grading companies, but now it only shows sales based on the selected grading company.» — 2★, app-store-us, 2026-05-06 · [14035909760](https://itunes.apple.com/us/rss/customerreviews/page=4/id=1541535971/sortby=mostrecent/json#review-14035909760)

### 4. Pago, prueba gratis y Pro que no se activa
> «it just keeps saying “you already are subscribed” and I can’t access any features» — 1★, app-store-us, 2026-08-30 · [14492415230](https://itunes.apple.com/us/rss/customerreviews/page=2/id=1541535971/sortby=mostrecent/json#review-14492415230)
> «Tried to cancel multiple times. They continue to charge me.» — 1★, app-store-ca, 2026-11-14 · [14792016321](https://itunes.apple.com/ca/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14792016321)
> «I just purchased the pro version for 19.99$ a month and nothing changed.» — 1★, app-store-us, 2025-08-11 · [13004123757](https://itunes.apple.com/us/rss/customerreviews/page=5/id=1541535971/sortby=mostrecent/json#review-13004123757)

### 5. Catálogo: solo bien para slabs y cartas caras
> «Seems great for tracking your high value and high pop collection but not great for tracking the middle ground.» — 3★, app-store-us, 2026-05-18 · [14080905053](https://itunes.apple.com/us/rss/customerreviews/page=4/id=1541535971/sortby=mostrecent/json#review-14080905053)
> «Only good if you have slabs but not for raw cards.» — 1★, app-store-us, 2026-01-29 · [13691753602](https://itunes.apple.com/us/rss/customerreviews/page=5/id=1541535971/sortby=mostrecent/json#review-13691753602)
> «This app doesn’t register 90% of my cards.» — 1★, app-store-us, 2026-10-21 · [14694958850](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14694958850)

### 6. Valor estimado (CL Value) y frescura de los comps
> «The biggest one being the “made up” values for your PSA graded cards.» — 2★, app-store-us, 2026-08-24 · [14467891596](https://itunes.apple.com/us/rss/customerreviews/page=2/id=1541535971/sortby=mostrecent/json#review-14467891596)
> «It treats each raw card as a separate entity.» — 1★, app-store-us, 2026-12-06 · [14880276960](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14880276960)
> «the auction sale from Alt didn’t show up on their sales history until a week after it was sold» — 1★, app-store-us, 2026-11-28 · [14848361803](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14848361803)
> «You all post sales that never happened.» — 1★, app-store-us, 2026-09-09 · [14530808718](https://itunes.apple.com/us/rss/customerreviews/page=2/id=1541535971/sortby=mostrecent/json#review-14530808718)
> «Obviously shill bidder items are still listed as legit sales» — 1★, app-store-us, 2025-08-01 · [12964835378](https://itunes.apple.com/us/rss/customerreviews/page=5/id=1541535971/sortby=mostrecent/json#review-12964835378)

### 7. Gestionar la colección
> «you have to have a purchase price to add the card to the collection. Why is this a requirement??» — 1★, app-store-us, 2026-06-17 · [14195969950](https://itunes.apple.com/us/rss/customerreviews/page=4/id=1541535971/sortby=mostrecent/json#review-14195969950)
> «They force you to input a ton of info for EVERY SINGLE CARD.» — 1★, app-store-us, 2024-08-06 · [11580609738](https://itunes.apple.com/us/rss/customerreviews/page=6/id=1541535971/sortby=mostrecent/json#review-11580609738)
> «can’t easily import collection from PSA vault, can’t add more then 1 card at a time to folders» — 2★, app-store-us, 2026-07-05 · [14267425996](https://itunes.apple.com/us/rss/customerreviews/page=4/id=1541535971/sortby=mostrecent/json#review-14267425996)
> «The app changes what you put as your purchase price for any cards in your collection.» — 1★, app-store-ca, 2026-10-11 · [14652970751](https://itunes.apple.com/ca/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14652970751)

### 8. Divisa: coste de compra que cambia solo (crítico para un usuario en euros)
> «Historical purchase prices change over time because all prices are stored in USD and converted using the current exchange rate.» — 3★, app-store-ca, 2026-06-23 · [14217349091](https://itunes.apple.com/ca/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14217349091)
> «I contacted support about this and was told it is working as intended.» — 3★, app-store-ca, 2026-06-23 · [14217349091](https://itunes.apple.com/ca/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14217349091)

### 9. Búsqueda, soporte y UI
> «Unless the card is typed in EXACTLY as card ladder has it entered you pull up no results.» — 2★, app-store-us, 2025-05-16 · [12661952645](https://itunes.apple.com/us/rss/customerreviews/page=6/id=1541535971/sortby=mostrecent/json#review-12661952645)
> «Also, why is there no place to report errors?» — 1★, app-store-us, 2026-12-09 · [14892217207](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14892217207)
> «Zero interest in help outside of emailing links and offering quick 1 sentence responses.» — 1★, app-store-us, 2025-10-09 · [13245918769](https://itunes.apple.com/us/rss/customerreviews/page=5/id=1541535971/sortby=mostrecent/json#review-13245918769)
> «Functions and looks like an app from 2000.» — 1★, app-store-us, 2026-12-15 · [14915320744](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14915320744)

## Lo que piden por su nombre

- **Más gradadoras (TAG, ACE):** 18 reseñas tocan gradación o raw frente a graded.
> «Not sure why they still haven’t integrated TAG» — 3★, app-store-us, 2026-05-31 · [14127734549](https://itunes.apple.com/us/rss/customerreviews/page=4/id=1541535971/sortby=mostrecent/json#review-14127734549)
> «Add Ace grading though however 5 STARS.» — 5★, app-store-gb, 2026-04-03 · [13917392621](https://itunes.apple.com/gb/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-13917392621)
- **Dar de alta sin precio de compra, o indicando que la carta salió de un sobre o caja:**
> «you should include something that doesn’t make us put a purchase price or purchase date.» — 3★, app-store-us, 2022-03-06 · [8426746243](https://itunes.apple.com/us/rss/customerreviews/page=7/id=1541535971/sortby=mostrecent/json#review-8426746243)
> «I would love if they added an option to select that you pulled the card that you’re adding to your collection from sealed wax (hobby, mega, blaster, etc.) instead of having to put a price that you bought the card for.» — 3★, app-store-us, 2023-03-01 · [9668737914](https://itunes.apple.com/us/rss/customerreviews/page=7/id=1541535971/sortby=mostrecent/json#review-9668737914)
- **Variación diaria en verde o rojo, y un índice que no infle cartas sin ventas recientes:**
> «Add a daily price change field so users can see how f a card value increased (green) or decreased (red) and by how much.» — 4★, app-store-us, 2025-11-26 · [13443819406](https://itunes.apple.com/us/rss/customerreviews/page=5/id=1541535971/sortby=mostrecent/json#review-13443819406)
> «just because a player index is up 20% for cards ranging in value of 100 to 1000 does not mean a 50K card with last comp of 6 months or more should be valued at 20% higher.» — 4★, app-store-us, 2025-11-26 · [13443819406](https://itunes.apple.com/us/rss/customerreviews/page=5/id=1541535971/sortby=mostrecent/json#review-13443819406)
- **Reportar o eliminar ventas no pagadas:**
> «there should be an update where buyers do not pay the comp on ebay or any other auction platform and card ladder than removes that comp.» — 3★, app-store-us, 2026-10-12 · [14658867544](https://itunes.apple.com/us/rss/customerreviews/page=2/id=1541535971/sortby=mostrecent/json#review-14658867544)
- **Plan familiar o más barato:**
> «Maybe do like the base price, but +$5 a month for each additional family member?» — 5★, app-store-us, 2026-11-15 · [14796652203](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14796652203)
> «I could see $10 a month and a yearly subscription.» — 4★, app-store-us, 2025-08-08 · [12993580849](https://itunes.apple.com/us/rss/customerreviews/page=5/id=1541535971/sortby=mostrecent/json#review-12993580849)
- **Showcase con trato directo entre usuarios:**
> «Enhance the showcase feature to make it easier to connect with other users to facilitate private trades/transactions.» — 4★, app-store-us, 2025-11-26 · [13443819406](https://itunes.apple.com/us/rss/customerreviews/page=5/id=1541535971/sortby=mostrecent/json#review-13443819406)
- **Modo oscuro según el sistema:**
> «allow dark and light mode based on system preferences» — 5★, app-store-us, 2022-09-22 · [9111973323](https://itunes.apple.com/us/rss/customerreviews/page=7/id=1541535971/sortby=mostrecent/json#review-9111973323)

## Lo que no resuelve (posicionamiento)

1. **Las cartas de gama media y raw.** El producto está pensado para slabs caros y de alta población de deportes de EE. UU.; la «middle ground» queda fuera. Las cartas de un coleccionista de Topps UEFA o de un team set son justo esa gama media.
2. **Usar una sola app.** Un usuario reparte el trabajo entre tres:
> «I now use all 3 apps for what they specialize in (Collectr to track my collection, Alt to search, track, and price cards, and CL to quickly source pricing when vending).» — 2★, app-store-us, 2026-09-22 · [14580993812](https://itunes.apple.com/us/rss/customerreviews/page=2/id=1541535971/sortby=mostrecent/json#review-14580993812)
3. **Quien no vive en dólares.** Todo se guarda en USD, la divisa es solo Pro, la app está solo en inglés y en España tiene 12 valoraciones. Ninguna reseña habla de fútbol europeo.
4. **El coleccionista que no especula.** Lo pide quien abre sobres y quien hereda cartas: no exigir un precio de compra, apuntar el sobre o la caja de origen.

## Competidores que los usuarios nombran como mejores en algo

Alt (comps gratis y más rápidos; retira las ventas no pagadas), Komp (publica el mismo día), 130point (gratis), eBay (su cámara identifica mejor el paralelo), Ludex (alta de cartas más simple), TCGplayer (cámara), Collectr (colección), CollX y Sports Card Investor:
> «collx and sports cards investor apps are much better.» — 1★, app-store-us, 2026-06-11 · [14169344296](https://itunes.apple.com/us/rss/customerreviews/page=4/id=1541535971/sortby=mostrecent/json#review-14169344296)
> «I’ve used Ludex for over a year, their app is not perfect, but adding cards to my collection is so simple.» — 2★, app-store-us, 2024-03-18 · [11060398045](https://itunes.apple.com/us/rss/customerreviews/page=7/id=1541535971/sortby=mostrecent/json#review-11060398045)

---

## Anexo: salida de `reviews.py`

Comando: `python3 /home/user/nutricion/.claude/skills/replica-entrepreneur/reviews.py replica/cardladder/reviews.csv --themes <themes-cardladder.json> --today 2026-12-24`.

Los temas son una adaptación del `themes.json` de la skill a apps de precios de cartas (escáner, catálogo, comps, CL Value, gradadoras, divisas, etc.). Ese fichero de temas está en la carpeta temporal de la sesión, no en el repo. Los encabezados de esta salida están en inglés porque así los escribe la herramienta.

### Salida literal de reviews.py

474 reviews from 4 sources (app-store-au, app-store-ca, app-store-gb, app-store-us). 474 had star ratings.
1 duplicate reviews removed.

## What they hate

| rank | theme | score | reviews | share | avg stars | sources |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Precio y muro de pago (Pro) | 76.6 | 120 | 25% | 2.4 | 3 |
| 2 | Escaneo/cámara que no reconoce la carta | 33.9 | 47 | 10% | 2.1 | 3 |
| 3 | Crashes y fallos tras actualizaciones | 29.2 | 34 | 7% | 1.3 | 3 |
| 4 | Cobros, prueba gratis y Pro que no se activa | 28.9 | 35 | 7% | 1.2 | 2 |
| 5 | No encuentra la carta / catálogo incompleto | 24.2 | 41 | 9% | 2.1 | 3 |
| 6 | UI confusa, anticuada o torpe | 12.8 | 26 | 6% | 2.8 | 3 |
| 7 | CL Value / valoración de colección poco fiable (thin) | 12.4 | 17 | 4% | 2.2 | 1 |
| 8 | Una actualización empeoró la app | 12.2 | 14 | 3% | 1.4 | 3 |
| 9 | Búsqueda exige escribir el nombre exacto (thin) | 11.0 | 18 | 4% | 2.2 | 1 |
| 10 | Soporte que no responde (thin) | 10.8 | 14 | 3% | 1.9 | 1 |
| 11 | Ventas (comps) desactualizadas, incompletas o falsas (thin) | 10.4 | 15 | 3% | 2.5 | 1 |
| 12 | Añadir cartas y gestionar la colección es pesado | 7.4 | 12 | 2% | 2.1 | 2 |
| 13 | Divisas y mercados fuera de EE. UU. (thin) | 1.6 | 2 | 0% | 2.0 | 1 |

**Precio y muro de pago (Pro)**
- "Paywall" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=5/id=1541535971/sortby=mostrecent/json#review-13682962233
- "Worthless" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=5/id=1541535971/sortby=mostrecent/json#review-12964835378
- "Way too expensive" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14943465314

**Escaneo/cámara que no reconoce la carta**
- "Camera" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=2/id=1541535971/sortby=mostrecent/json#review-14570735393
- "Camera look up" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14701202986
- "Camera option gone!" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=6/id=1541535971/sortby=mostrecent/json#review-11434755683

**Crashes y fallos tras actualizaciones**
- "ERROR" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14880312655
- "Buggy" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=5/id=1541535971/sortby=mostrecent/json#review-13551261244
- "Crashes" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14730211302

**Cobros, prueba gratis y Pro que no se activa**
- "Scam" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=4/id=1541535971/sortby=mostrecent/json#review-13873027047
- "Tried to cancel multiple times." (app-store-ca, 1*) https://itunes.apple.com/ca/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14792016321
- "Bought pro and app never upgraded" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=5/id=1541535971/sortby=mostrecent/json#review-13525513816

**No encuentra la carta / catálogo incompleto**
- "No cards on here" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=7/id=1541535971/sortby=mostrecent/json#review-8389376852
- "Can’t find my card" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14821153731
- "Doesnt show comps and cant find cards" (app-store-ca, 1*) https://itunes.apple.com/ca/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-11197615528

**UI confusa, anticuada o torpe**
- "confusing to us" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=6/id=1541535971/sortby=mostrecent/json#review-11469445041
- "Clunky and limited" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=7/id=1541535971/sortby=mostrecent/json#review-8246638850
- "Poor user interface" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=4/id=1541535971/sortby=mostrecent/json#review-14195969950

## What they ask for

| rank | theme | score | reviews | share | avg stars | sources |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Empresas de gradación (TAG, ACE, CGC, BGS) y raw vs graded | 10.8 | 18 | 4% | 2.6 | 2 |
| 2 | Personalización (modo oscuro, icono, dashboard) | 1.9 | 5 | 1% | 3.2 | 3 |
| 3 | Planes más baratos / familiares / pago único (thin) | 1.6 | 6 | 1% | 4.2 | 1 |
| 4 | Alertas y avisos (thin) | 0.6 | 3 | 1% | 4.7 | 1 |
| 5 | Origen de la carta (sobre/caja), sellado y memorabilia (thin) | 0.5 | 2 | 0% | 4.0 | 1 |

**Empresas de gradación (TAG, ACE, CGC, BGS) y raw vs graded**
- "No value for PSA graded cards???" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=6/id=1541535971/sortby=mostrecent/json#review-11734046014
- "Only good if you have slabs but not for raw cards." (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=5/id=1541535971/sortby=mostrecent/json#review-13691753602
- "Photo scan never works and searching anything other than graded cards is a nightmare" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14699681533

**Personalización (modo oscuro, icono, dashboard)**
- "At least allow us to change the home screen app icon in the settings." (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14915320744
- "Tapping the settings gear on the dashboard immediately crashes the app." (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=7/id=1541535971/sortby=mostrecent/json#review-10951338532
- "Seems good but it would be better if we could filter by genre, I only really collect hockey but the feeds seem to be everything but hockey" (app-store-ca, 4*) https://itunes.apple.com/ca/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-8553164160

**Planes más baratos / familiares / pago único**
- "I can understand MAYBE $2 a month but I’ll just look things up on google instead of paying a massive subscription cost." (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=8/id=1541535971/sortby=mostrecent/json#review-8221951389
- "I could see $10 a month and a yearly subscription." (app-store-us, 4*) https://itunes.apple.com/us/rss/customerreviews/page=5/id=1541535971/sortby=mostrecent/json#review-12993580849
- "Lower the monthly price" (app-store-us, 5*) https://itunes.apple.com/us/rss/customerreviews/page=3/id=1541535971/sortby=mostrecent/json#review-14325047263

**Alertas y avisos**
- "Add a daily price change field so users can see how f a card value increased (green) or decreased (red) and by how much." (app-store-us, 4*) https://itunes.apple.com/us/rss/customerreviews/page=5/id=1541535971/sortby=mostrecent/json#review-13443819406
- "The daily morning emails with your updated collection value are really helpful too." (app-store-us, 5*) https://itunes.apple.com/us/rss/customerreviews/page=8/id=1541535971/sortby=mostrecent/json#review-6966512243
- "I love this app, makes it easy to track the value of my collection, set alerts to buy and sell, find pop & undervalued cards and its seamlessly integrated with PSA.." (app-store-us, 5*) https://itunes.apple.com/us/rss/customerreviews/page=6/id=1541535971/sortby=mostrecent/json#review-12423057980

**Origen de la carta (sobre/caja), sellado y memorabilia**
- "I would love if they added an option to select that you pulled the card that you’re adding to your collection from sealed wax (hobby, mega, blaster, etc.) instead of having to put a price that you bought the card for." (app-store-us, 3*) https://itunes.apple.com/us/rss/customerreviews/page=7/id=1541535971/sortby=mostrecent/json#review-9668737914
- "A broader selection of cards and memorabilia." (app-store-us, 5*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14814031733

## Asked for in their own words

- "The features are lacking from comparable apps." (app-store-ca, 1*) https://itunes.apple.com/ca/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14461430623
- "Great data, but this issue needs to be addressed." (app-store-ca, 3*) https://itunes.apple.com/ca/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14217349091
- "Scanning cards Needs to be updated doesnt show real last solds." (app-store-ca, 4*) https://itunes.apple.com/ca/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-12988287432
- "I definitely recommend this for card collectors and it is an amazing app for card values.Add Ace grading though however 5 STARS." (app-store-gb, 5*) https://itunes.apple.com/gb/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-13917392621
- "Needs modernized" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14915320744
- "Very lacking in accuracy and correct pricing" (app-store-us, 2*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14914323967
- "Need to do a lot better at updating sales." (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14892217207
- "Not as accurate as it should be." (app-store-us, 2*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14872000360
- "Doesn’t even let you see a 6month chat without an expensive subscription and missing so many pokemon cards it’s pointless" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14863069977
- "I feel there should be a broader selection of cards, old ones and new ones and memorabilia." (app-store-us, 5*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14814031733
- "Would love a 20$ refund but paid 20$ to see this app is terrible for sports cards." (app-store-us, 2*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14810037665
- "Love Card Ladder So Much I Need a Family Plan option!!" (app-store-us, 5*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14796652203
- "Needs to be more intuitive on the search." (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14731962657
- "Please fix." (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14730273203
- "Please fix." (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14729221703
- "Please fix this!!" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14728230248
- "Just bought pro says I need to subscribe still after paying $20 this is truly unfair" (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14698975192
- "The app is great don’t get me wrong, but there should be an update where buyers do not pay the comp on ebay or any other auction platform and card ladder than removes that comp." (app-store-us, 3*) https://itunes.apple.com/us/rss/customerreviews/page=2/id=1541535971/sortby=mostrecent/json#review-14658867544
- "Also card ladder is missing sales that show up on alt." (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=2/id=1541535971/sortby=mostrecent/json#review-14530808718
- "Missing a majority of completed sales." (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=2/id=1541535971/sortby=mostrecent/json#review-14527697340
- "When you find the one you’re looking for I wish it just brought up all of those and their last sold values instead of the CL # that no one really cares about." (app-store-us, 2*) https://itunes.apple.com/us/rss/customerreviews/page=2/id=1541535971/sortby=mostrecent/json#review-14467891596
- "Having to type everything in exactly perfect to generate matches, spell check would be helpful when searching for comps fast." (app-store-us, 4*) https://itunes.apple.com/us/rss/customerreviews/page=3/id=1541535971/sortby=mostrecent/json#review-14408929784
- "It’s really frustrating and I hate giving a low review score to something that has helped me, but there’s not enough effort going into this app which should be saving its customers time and money." (app-store-us, 2*) https://itunes.apple.com/us/rss/customerreviews/page=3/id=1541535971/sortby=mostrecent/json#review-14389142097
- "This needs to have a flash so it can take a picture of the cards and be able to make it out doesn’t make out the card so it always says no history." (app-store-us, 4*) https://itunes.apple.com/us/rss/customerreviews/page=3/id=1541535971/sortby=mostrecent/json#review-14345911474
- "Missing lots of sales" (app-store-us, 4*) https://itunes.apple.com/us/rss/customerreviews/page=3/id=1541535971/sortby=mostrecent/json#review-14288239622

## Read these by hand

Low ratings that matched no theme. Either noise, or a theme themes.json does not have yet. Often the most useful part.

- (app-store-ca, 1*) https://itunes.apple.com/ca/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-13476411660: "Unhappy
There are no rookie players, even if they have a triple color patch and even veterans with a patch don’t come up on a player search so don’t tell me that this site has every player. I only just checked four cards"
- (app-store-ca, 2*) https://itunes.apple.com/ca/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-12283508117: "25% increase in monthly rate
The arrogance that comes with a decision like that is mind boggling. I can see an increase but that’s a leap of mountains. Sad and shameful"
- (app-store-ca, 1*) https://itunes.apple.com/ca/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-11696230752: "Not user friendly
Terrible app"
- (app-store-ca, 1*) https://itunes.apple.com/ca/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-7464764293: "Poor
Tried a few different names and cards for hockey and only got two hits out of six different cards. Not going to spend money on an app that I don’t get results"
- (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=1/id=1541535971/sortby=mostrecent/json#review-14694958850: "sucks
This app doesn’t register 90% of my cards. I would never recommend this app to anyone, and it doesn’t even tell you what the card is worth if you grade it"
- (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=2/id=1541535971/sortby=mostrecent/json#review-14566362978: "Images
Won’t depict cards"
- (app-store-us, 2*) https://itunes.apple.com/us/rss/customerreviews/page=3/id=1541535971/sortby=mostrecent/json#review-14392277430: "Okay
I type so much card none popped up it was horrible"
- (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=3/id=1541535971/sortby=mostrecent/json#review-14356959114: "What are doing?
Pikachu comes up but pikachu 2017 comes up with nothing what brain dead person messed up the search"
- (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=3/id=1541535971/sortby=mostrecent/json#review-14348904819: "Doesn’t even work
Horrible"
- (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=4/id=1541535971/sortby=mostrecent/json#review-14266279303: "VPNs Blocked on recent updates
For those of us that use public WiFi at card shows with VPNs, we are now restricted from using the essential tool.  Digital security when dealing with funds across banks accounts, Zelle, Ve"
- (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=4/id=1541535971/sortby=mostrecent/json#review-14169344296: "Awful
It’s awful if I could give it zero stars  I would. 
collx and sports cards investor apps are much better."
- (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=4/id=1541535971/sortby=mostrecent/json#review-14160789266: "Horrible
Can’t access my account"
- (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=4/id=1541535971/sortby=mostrecent/json#review-14090647495: "Doesn’t work
Can’t search. Constantly blanks after I type a card in. Shop and ladder"
- (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=4/id=1541535971/sortby=mostrecent/json#review-14062243022: "Trash
This app is trash."
- (app-store-us, 1*) https://itunes.apple.com/us/rss/customerreviews/page=5/id=1541535971/sortby=mostrecent/json#review-13699621202: "terrible
horrible"


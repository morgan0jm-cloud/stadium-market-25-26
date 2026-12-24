## Parity: 47.6 / 100

features 47.6  (29 counted, must-haves 3 of 10 done)

Not shippable yet: 7 must-have features are not done.

## By area, weakest first
- escaneo                        0.0  (1 features)
- población                      0.0  (1 features)
- índices                        0.0  (2 features)
- social                         0.0  (1 features)
- contenido                      0.0  (1 features)
- valoración                    25.0  (3 features)
- alertas                       40.0  (3 features)
- ficha                         50.0  (2 features)
- ventas                        50.0  (1 features)
- datos                         50.0  (2 features)
- análisis                      50.0  (1 features)
- comercio                      50.0  (1 features)
- búsqueda                      60.0  (2 features)
- colección                     75.0  (4 features)
- importación                   75.0  (2 features)
- gradación                     80.0  (2 features)

## Missing, in build order
- [must] valoración: Valor estimado de la carta (CL Value) con nivel de confianza 1-5, no  (fuente 8: último vendido anclado al índice del jugador)
- [must] colección: Evolución del valor de la colección en el tiempo (snapshots), partial  (reseñas 13201549022 6966512243)
- [must] datos: Agregar ventas de varias plataformas (eBay + casas de subasta), partial  («100M+ historical sales» eBay Goldin Heritage Fanatics… (fuente 7); para Europa: eBay.es/.de/.co.uk Cardmarket Wallapop Vinted (no cubiertos))
- [must] datos: Verificación/curación de ventas (descartar outliers y manipulación), partial  (Research Team (fuente 10); CardVault ya tiene reviewed/exact en market_observations)
- [must] ficha: Ficha de carta con imagen y datos de catálogo, partial  (S05)
- [must] ficha: Gráfica de precio con rangos temporales, partial  (S05; Free limitado a ~2 semanas (reseña 8221951389) y 6 meses bloqueado (reseña 14863069977))
- [must] ventas: Historial de ventas reales con fecha/precio/plataforma/enlace, partial  (S06; Pro (fuentes 1 y 5))
- [should] alertas: Alertas de precio (umbral) por push/correo, no  (fuente 1 «Configure price alerts»)
- [should] búsqueda: Búsqueda por número de certificado de gradación, no  (S03; screensdesign.com/apps/card-ladder y soporte CGC cert)
- [should] escaneo: Búsqueda por foto / cámara, no  (S04; Pro en Card Ladder (go-pro); 47 reseñas se quejan del reconocimiento)
- [should] social: Showcase público de la colección con enlace, no  (S15; fuente 5)
- [should] índices: Índice de mercado general (CL50), no  (S09; fuente 9; CB Insights)
- [should] índices: Índices por jugador y categoría (incl. sellado), no  (S10; fuentes 1 8 9; para CardVault: índice propio de fútbol/club/colección)
- [should] colección: Carpetas en la colección, partial  (reseña 14267425996)
- [should] comercio: Comprar en marketplaces enlazados (afiliación), partial  (S16; PWCC eBay MySlabs)
- [should] gradación: Comparar ventas entre gradadoras en la misma vista, partial  (se perdió en una actualización 2026: reseñas 14035909760 14033178080)
- [should] importación: Importación de colección (CSV / PSA Vault), partial  (PSA Vault difícil (reseña 14267425996); CSV sin doc oficial)
- [should] valoración: Mostrar «último vendido» junto al valor estimado y explicar el cálculo, partial  (reseñas 14467891596 13089931103 piden last sold transparente)
- [could] alertas: Resumen diario del valor por correo, no  (reseña 6966512243)
- [could] contenido: Noticias y resumen diario de ventas, no  (S02; fuente 1)
- [could] población: Informe de población por nota y empresa, no  (S07; fuentes 5 y 7; datos de terceros (ver skip))
- [could] análisis: Comparar varias cartas en una gráfica, partial  (S08; Pro)
- [could] valoración: Selector de metodología de precio (último/media/mediana), partial  (reseña 13443819406 «choose from several pricing methodologies»)

## Left out on purpose (not scored)
- Base de datos de 100M+ ventas de Card Ladder: datos propiedad de Card Ladder; construir fuente propia
- Datos de población oficiales de PSA/BGS/SGC/CGC: pertenecen a las gradadoras; solo enlace/consulta pública
- Integración B2B con eBay price guide / Fanatics Collect: acuerdos comerciales de Collectors/PSA
- Metodología exacta del índice (white paper): propiedad intelectual; diseñar índice propio
- Marca/nombre «Card Ladder» y CL50: no usar nombre ni marcas

## Yours, not in the original (not scored)
- Búsqueda tolerante a errores (fuzzy/sinónimos/sin acentos)
- Escaneo fiable de paralelos Chrome/refractor (o confirmación rápida de paralelo tras escanear)
- Ventas y precios en euros / multidivisa nativa
- Reportar venta errónea o no pagada desde la app
- Marcar ventas no pagadas/canceladas y excluirlas del valor
- Soporte TAG/ACE y otras gradadoras europeas
- Alta de carta sin precio de compra obligatorio (sacada de sobre/heredada)
- Origen de la carta (sobre hobby/blaster/mega/caja) y coste prorrateado
- Alta masiva / varias cartas a la vez a una carpeta
- Variación diaria (verde/rojo) por carta
- Free útil sin muro (colección y búsqueda gratis)
- App en español y catálogo europeo (Topps UEFA/Liga/team sets)
- Plan familiar / precio bajo o pago único
- Envío a gradar y PSA Vault

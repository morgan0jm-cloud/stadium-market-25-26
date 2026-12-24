CardVault (stadium-market-25-26)

PWA gratuita para llevar colecciones de cartas Topps: checklist, copias, precios propios, ventas con FIFO,
radar y laboratorio PSA. Sin build: index.html + assets/. Producción: https://stadium-market-25-26-web.vercel.app

Datos
- Catálogo de solo lectura en Supabase (esquema stadium_market) con la clave publicable.
  A 24-12-2026: 281 colecciones, 64.258 cartas y 557.275 variantes (docs/ESTADO-TECNICO-2026-12-24.md).
- La colección personal se guarda en el navegador. Copia de seguridad en JSON (Datos / exportar).
- Copia en la nube opcional con enlace mágico: sincroniza colecciones, precios, ventas, radar y evolución del valor entre
  dispositivos. Si la nube tiene una versión que este dispositivo no conoce, la sincronización se pausa y pregunta.

Pruebas (con `python3 -m http.server 4173` en esta carpeta)
  node tests/data-safety.cjs · node tests/price-history.cjs · node tests/robustness.cjs · node tests/layout.cjs

Despliegue: Vercel desde main. Al cambiar archivos del shell, subir CACHE en sw.js y el ?v= del CSS.

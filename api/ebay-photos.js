// CardVault · /api/ebay-photos
// Fotos de anuncios ACTIVOS de eBay mediante la API oficial (Browse API, OAuth de aplicación).
// Las claves viven solo en Vercel (EBAY_CLIENT_ID, EBAY_CLIENT_SECRET); nunca llegan al navegador.
// No se guarda nada: la app enseña las fotos en directo con enlace al anuncio.
let token = null, tokenExp = 0;
const hits = new Map();
const MARKETS = new Set(["EBAY_ES", "EBAY_GB", "EBAY_DE", "EBAY_FR", "EBAY_IT", "EBAY_US"]);

async function appToken(id, secret) {
  if (token && Date.now() < tokenExp - 60000) return token;
  const r = await fetch("https://api.ebay.com/identity/v1/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: "Basic " + Buffer.from(id + ":" + secret).toString("base64") },
    body: "grant_type=client_credentials&scope=" + encodeURIComponent("https://api.ebay.com/oauth/api_scope")
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw Object.assign(new Error("eBay no ha aceptado las claves de la aplicación."), { status: 502 });
  token = j.access_token; tokenExp = Date.now() + (Number(j.expires_in) || 7200) * 1000;
  return token;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ ok: false, error: "Solo GET." });
  const id = process.env.EBAY_CLIENT_ID, secret = process.env.EBAY_CLIENT_SECRET;
  if (!id || !secret) return res.status(503).json({ ok: false, code: "EBAY_NOT_CONFIGURED", error: "Las fotos de eBay aún no están activadas: faltan las claves de la aplicación de eBay en Vercel." });
  const q = String(req.query.q || "").replace(/\s+/g, " ").trim().slice(0, 150);
  if (q.length < 3) return res.status(400).json({ ok: false, error: "Búsqueda demasiado corta." });
  const market = MARKETS.has(String(req.query.market)) ? String(req.query.market) : "EBAY_GB";
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0] || "x", now = Date.now();
  const h = (hits.get(ip) || []).filter(t => now - t < 60000); h.push(now); hits.set(ip, h);
  if (h.length > 20) return res.status(429).json({ ok: false, code: "RATE_LIMIT", error: "Demasiadas búsquedas seguidas. Espera un minuto." });
  try {
    const t = await appToken(id, secret);
    const url = "https://api.ebay.com/buy/browse/v1/item_summary/search?limit=40&q=" + encodeURIComponent(q);
    const r = await fetch(url, { headers: { Authorization: "Bearer " + t, "X-EBAY-C-MARKETPLACE-ID": market } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(502).json({ ok: false, error: "eBay ha respondido con error " + r.status + "." });
    const items = (j.itemSummaries || []).filter(x => x.image && x.image.imageUrl).map(x => ({
      title: String(x.title || ""), image: x.image.imageUrl, url: x.itemWebUrl || "",
      price: x.price ? Number(x.price.value) : null, currency: x.price ? x.price.currency : null
    }));
    res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    return res.status(200).json({ ok: true, source: "eBay Browse API", market, query: q, total: Number(j.total) || items.length, items });
  } catch (e) {
    return res.status(e.status || 500).json({ ok: false, error: e.message || "No se ha podido consultar eBay." });
  }
}

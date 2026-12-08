// CardVault live sold-comps proxy. The ReefAPI key is server-only.
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }
  const key = process.env.REEFAPI_API_KEY;
  if (!key) return res.status(503).json({ ok: false, code: "API_NOT_CONFIGURED", error: "La conexión de ventas todavía no está activada." });
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const query = String(body.query || "").trim().replace(/\s+/g, " ");
  if (query.length < 3 || query.length > 180) return res.status(400).json({ ok: false, error: "La búsqueda debe tener entre 3 y 180 caracteres." });
  const limit = Math.max(10, Math.min(50, Number(body.limit) || 30));
  const payload = { query, limit };
  if (["PSA", "BGS", "CGC", "SGC", "TAG"].includes(String(body.grader || "").toUpperCase())) payload.grader = String(body.grader).toUpperCase();
  if (/^\d{1,2}(\.\d)?$/.test(String(body.grade || ""))) payload.grade = String(body.grade);
  if (body.graded === "raw") payload.graded = "raw";
  try {
    const upstream = await fetch("https://api.reefapi.com/130point/v1/search", {
      method: "POST",
      headers: { "x-api-key": key, "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(25000)
    });
    const data = await upstream.json().catch(() => null);
    const upstreamError = String(data?.error?.message || data?.error || "");
    if (/no sold items match|no items found|no results/i.test(upstreamError)) {
      return res.status(200).json({ ok: true, sales: [], noMatch: true, source: "130point / ReefAPI" });
    }
    if (!upstream.ok || !data || data.ok === false) {
      return res.status(upstream.status === 429 ? 429 : 502).json({ ok: false, error: upstreamError || "No se pudo consultar la fuente.", upstreamStatus: upstream.status });
    }
    const root = data.data;
    const rows = Array.isArray(root) ? root : (Array.isArray(root?.sales) ? root.sales : Array.isArray(root?.results) ? root.results : Array.isArray(root?.items) ? root.items : []);
    const sales = rows.map((r) => ({
      title: String(r.title || r.name || ""),
      price: Number(r.sold_price ?? r.price ?? r.sale_price),
      currency: String(r.currency || r.sold_currency || "").toUpperCase(),
      soldAt: r.sold_at || r.sale_date || r.date || null,
      url: r.url || r.link || r.item_url || null,
      marketplace: r.marketplace_label || r.marketplace || "Fuente externa",
      saleType: r.sale_type || null,
      listPrice: Number.isFinite(Number(r.list_price)) ? Number(r.list_price) : null,
      grade: r.grading || r.grade || null,
      image: r.image || r.image_url || null
    })).filter(r => r.title && Number.isFinite(r.price) && r.price > 0 && /^[A-Z]{3}$/.test(r.currency));
    return res.status(200).json({ ok: true, sales, meta: data.meta || {}, stats: root?.stats || null, source: "130point / ReefAPI", queriedAt: new Date().toISOString() });
  } catch (error) {
    return res.status(504).json({ ok: false, error: "Tiempo de espera agotado consultando ventas." });
  }
}

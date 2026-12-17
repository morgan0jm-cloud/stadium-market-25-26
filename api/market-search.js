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
  // Best-effort protection for the free API quota on warm serverless instances.
  const now = Date.now();
  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
  const limits = globalThis.__cardvaultMarketLimits || (globalThis.__cardvaultMarketLimits = new Map());
  const cache = globalThis.__cardvaultMarketCache || (globalThis.__cardvaultMarketCache = new Map());
  for (const [k, v] of limits) if (now - v.start > 10 * 60 * 1000) limits.delete(k);
  for (const [k, v] of cache) if (now - v.time > 90 * 1000) cache.delete(k);
  const cacheKey = [query.toLowerCase(), limit, body.graded || "", body.grader || "", body.grade || ""].join("|");
  const cached = cache.get(cacheKey);
  if (cached) return res.status(200).json({ ...cached.data, cached: true });
  const usage = limits.get(ip) || { start: now, count: 0 };
  if (usage.count >= 10) return res.status(429).json({ ok: false, code: "LOCAL_RATE_LIMIT", error: "Has alcanzado el límite temporal de búsquedas. Espera unos minutos antes de volver a consultar." });
  usage.count += 1;
  limits.set(ip, usage);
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
      const emptyResult = { ok: true, sales: [], noMatch: true, source: "130point / ReefAPI" };
      cache.set(cacheKey, { time: now, data: emptyResult });
      return res.status(200).json(emptyResult);
    }
    if (!upstream.ok || !data || data.ok === false) {
      usage.count = Math.max(0, usage.count - 1); // a failed upstream call does not use up the visitor's quota
      if (/warming up|retry shortly|temporarily unavailable|try again/i.test(upstreamError) || upstream.status === 503) {
        return res.status(503).json({ ok: false, code: "UPSTREAM_WARMING", error: "La fuente de ventas se está iniciando. Vuelve a intentarlo en unos segundos.", upstreamStatus: upstream.status });
      }
      if (upstream.status === 429) return res.status(429).json({ ok: false, code: "UPSTREAM_RATE_LIMIT", error: "La fuente de ventas ha alcanzado su límite de consultas. Inténtalo más tarde.", upstreamStatus: 429 });
      return res.status(502).json({ ok: false, code: "UPSTREAM_ERROR", error: "La fuente de ventas no ha respondido correctamente.", detail: upstreamError.slice(0, 160), upstreamStatus: upstream.status });
    }
    const root = data.data;
    const rows = Array.isArray(root) ? root : (Array.isArray(root?.sales) ? root.sales : Array.isArray(root?.results) ? root.results : Array.isArray(root?.items) ? root.items : []);
    const sales = rows.map((r) => ({
      title: String(r.title || r.name || ""),
      price: Number(r.sold_price ?? r.price ?? r.sale_price),
      currency: String(r.currency || r.sold_currency || "").toUpperCase(),
      soldAt: r.sold_at || r.sale_date || r.date || null,
      url: /^https?:\/\//i.test(String(r.url || r.link || r.item_url || "")) ? String(r.url || r.link || r.item_url) : null,
      marketplace: r.marketplace_label || r.marketplace || "Fuente externa",
      saleType: r.sale_type || null,
      listPrice: Number.isFinite(Number(r.list_price)) ? Number(r.list_price) : null,
      grade: r.grading || r.grade || null,
      image: r.image || r.image_url || null
    })).filter(r => r.title && Number.isFinite(r.price) && r.price > 0 && /^[A-Z]{3}$/.test(r.currency));
    const result = { ok: true, sales, meta: data.meta || {}, stats: root?.stats || null, source: "130point / ReefAPI", queriedAt: new Date().toISOString() };
    cache.set(cacheKey, { time: now, data: result });
    return res.status(200).json(result);
  } catch (error) {
    usage.count = Math.max(0, usage.count - 1);
    return res.status(504).json({ ok: false, error: "Tiempo de espera agotado consultando ventas." });
  }
}

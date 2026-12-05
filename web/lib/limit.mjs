// Per-visitor limit on fresh reads through the JSON API (best effort: counted per server instance).
// Repeat reads of the same token are served from cache and are not counted.
const WINDOW = 10 * 60 * 1000, MAX = 30;
const hits = new Map();
export function allow(ip, mint) {
  const now = Date.now();
  const h = (hits.get(ip) || []).filter((x) => now - x.t < WINDOW);
  if (h.some((x) => x.mint === mint)) { hits.set(ip, h); return { ok: true }; }
  if (h.length >= MAX) return { ok: false, retryAfter: Math.ceil((WINDOW - (now - h[0].t)) / 1000) };
  h.push({ t: now, mint }); hits.set(ip, h);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((x) => now - x.t < WINDOW)) hits.delete(k);
  return { ok: true };
}

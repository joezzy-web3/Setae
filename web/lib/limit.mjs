// Per-visitor limit on reads through the JSON API (best effort: counted per server instance).
// Every request counts; repeats of a token already read get a higher cap because they are mostly cache hits.
// Add a Vercel Firewall rate-limit rule on /api/* as well: this map is per instance and resets on cold starts.
const WINDOW = 10 * 60 * 1000, MAX_NEW = 30, MAX_ALL = 120;
const MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const hits = new Map();
export const isMint = (s) => typeof s === "string" && MINT.test(s);
export function allow(ip, mint) {
  const now = Date.now();
  const h = (hits.get(ip) || []).filter((x) => now - x.t < WINDOW);
  const seen = h.some((x) => x.mint === mint);
  if (h.length >= MAX_ALL || (!seen && new Set(h.map((x) => x.mint)).size >= MAX_NEW))
    { hits.set(ip, h); return { ok: false, retryAfter: Math.ceil((WINDOW - (now - h[0].t)) / 1000) }; }
  h.push({ t: now, mint }); hits.set(ip, h);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((x) => now - x.t < WINDOW)) hits.delete(k);
  return { ok: true };
}

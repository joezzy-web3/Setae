// Server-only CoinGecko client. The key comes from the environment and only ever travels in a request header.
import "server-only";
const BASE = process.env.COINGECKO_BASE_URL || "https://pro-api.coingecko.com/api/v3";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function cg(path, params = {}, revalidate = 300) {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new Error("COINGECKO_API_KEY is not set on the server");
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
  const url = `${BASE}${path}${qs.size ? `?${qs}` : ""}`;
  for (let i = 0; i < 2; i++) {   // at most ~1.2 s of waiting per call: a serverless request must not sit on a rate-limited key
    const r = await fetch(url, { headers: { "x-cg-pro-api-key": key, accept: "application/json" }, next: { revalidate } });
    if (r.status === 429) { await sleep(1200 * (i + 1)); continue; }
    return { status: r.status, body: r.ok ? await r.json() : null };
  }
  return { status: 429, body: null };
}

import { guard } from "../../../../lib/guard.mjs";
import { allow, isMint } from "../../../../lib/limit.mjs";

export async function GET(req, { params }) {
  const { mint } = await params;
  if (!isMint(mint)) return Response.json({ status: "invalid", mint: String(mint).slice(0, 50) }, { status: 400 });   // before the limiter and CoinGecko
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const gate = allow(ip, mint);
  if (!gate.ok) return Response.json({ status: "rate_limited", detail: "Too many different tokens in 10 minutes. Try again shortly." },
    { status: 429, headers: { "Retry-After": String(gate.retryAfter) } });
  try {
    const g = await guard(mint);
    return Response.json({ ...g, source: "Data provided by CoinGecko (https://www.coingecko.com)" }, { status: g.status === "invalid" ? 400 : 200,
      headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120", "Access-Control-Allow-Origin": "*" } });
  } catch {
    return Response.json({ status: "error", mint, detail: "guard failed" }, { status: 502 });
  }
}

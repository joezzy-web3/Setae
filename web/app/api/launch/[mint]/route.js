import { readLaunch } from "../../../../lib/launch.mjs";
import { watchData } from "../../../../lib/watch.mjs";
import { forwardRecord } from "../../../../lib/forward.mjs";
import { allow, isMint } from "../../../../lib/limit.mjs";

export async function GET(req, { params }) {
  const { mint } = await params;
  if (!isMint(mint)) return Response.json({ status: "invalid", mint: String(mint).slice(0, 50) }, { status: 400 });   // before the limiter and CoinGecko
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const gate = allow(ip, mint);
  if (!gate.ok) return Response.json({ status: "rate_limited", detail: "Too many different tokens read in 10 minutes. Try again shortly." },
    { status: 429, headers: { "Retry-After": String(gate.retryAfter) } });
  try {
    const sealed = await forwardRecord(mint).catch(() => null);
    const [r, w] = await Promise.all([readLaunch(mint, sealed?.rec), watchData()]);
    const st = w.state[mint];
    const watch = { incidents: w.incidents.filter((x) => x.mint === mint).map(({ kind, at, facts, note, report_hash }) =>
      ({ kind, at, facts, note: note.text, note_source: note.source, report_hash })),
      alert_on_solana: st?.onchain ? { attestation: st.onchain.attestation, reason: st.onchain.reason, expiry: st.onchain.expiry } : null };
    const code = r.status === "invalid" ? 400 : r.status === "not_found" ? 404 : r.status === "error" ? 502 : 200;
    return Response.json({ ...r, watch, model: "prereg-795771c", source: "Data provided by CoinGecko (https://www.coingecko.com)" }, {
      status: code, headers: { "Cache-Control": code === 502 ? "no-store" : "public, s-maxage=300, stale-while-revalidate=600" } });   // never cache a failed read
  } catch {
    return Response.json({ status: "error", mint, detail: "reader failed" }, { status: 502 });
  }
}

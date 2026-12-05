import { readLaunch } from "../../../../lib/launch.mjs";
import { watchData } from "../../../../lib/watch.mjs";

export async function GET(_req, { params }) {
  const { mint } = await params;
  try {
    const [r, w] = await Promise.all([readLaunch(mint), watchData()]);
    const st = w.state[mint];
    const watch = { incidents: w.incidents.filter((x) => x.mint === mint).map(({ kind, at, facts, note, report_hash }) =>
      ({ kind, at, facts, note: note.text, note_source: note.source, report_hash })),
      alert_on_solana: st?.onchain ? { attestation: st.onchain.attestation, reason: st.onchain.reason, expiry: st.onchain.expiry } : null };
    const code = r.status === "invalid" ? 400 : r.status === "not_found" ? 404 : r.status === "error" ? 502 : 200;
    return Response.json({ ...r, watch, model: "prereg-795771c", source: "Data by Coingecko API" }, {
      status: code, headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
  } catch {
    return Response.json({ status: "error", mint, detail: "reader failed" }, { status: 502 });
  }
}

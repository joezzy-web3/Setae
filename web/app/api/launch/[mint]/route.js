import { readLaunch } from "../../../../lib/launch.mjs";

export async function GET(_req, { params }) {
  const { mint } = await params;
  try {
    const r = await readLaunch(mint);
    const code = r.status === "invalid" ? 400 : r.status === "not_found" ? 404 : r.status === "error" ? 502 : 200;
    return Response.json({ ...r, model: "prereg-795771c", source: "Data by Coingecko API" }, {
      status: code, headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
  } catch {
    return Response.json({ status: "error", mint, detail: "reader failed" }, { status: 502 });
  }
}

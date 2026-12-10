import { exitTest } from "../../../../lib/exitquote.mjs";

export async function GET(_req, { params }) {
  const { mint } = await params;
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint)) return Response.json({ status: "invalid" }, { status: 400 });
  const r = await exitTest(mint);
  const cache = r.status === "ok" || r.status === "no_route" ? "public, s-maxage=120, stale-while-revalidate=60" : "no-store";
  return Response.json({ mint, ...r }, { headers: { "cache-control": cache, "access-control-allow-origin": "*" } });
}

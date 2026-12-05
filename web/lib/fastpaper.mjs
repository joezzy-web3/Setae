// Fast-lane flags and paper-trading record, read from the repo (refreshed every minute).
const RAW = "https://raw.githubusercontent.com/joezzy-web3/Setae/main/data";
const get = async (path, ttl = 60) => {
  if (process.env.FAST_LOCAL_DIR) {
    const fs = await import("node:fs");
    try { return fs.readFileSync(`${process.env.FAST_LOCAL_DIR}/${path}`, "utf8"); } catch { return null; }
  }
  try { const r = await fetch(`${RAW}/${path}`, { next: { revalidate: ttl } }); return r.ok ? await r.text() : null; } catch { return null; }
};
const parse = (t, d) => { try { return t ? JSON.parse(t) : d; } catch { return d; } };
export async function fastState() { return parse(await get("fast/state.json"), {}); }
export async function paperData() {
  const [summary, open, trades] = await Promise.all([get("paper/summary.json"), get("paper/open.json"), get("paper/trades.jsonl")]);
  return { summary: parse(summary, null), open: parse(open, []),
    trades: (trades || "").split("\n").filter(Boolean).map((l) => parse(l, null)).filter(Boolean).sort((a, b) => b.exit_at - a.exit_at) };
}

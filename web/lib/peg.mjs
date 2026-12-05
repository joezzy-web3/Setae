// Reads the peg watch's public record from the repo, refreshed every 5 minutes.
const RAW = "https://raw.githubusercontent.com/joezzy-web3/Setae/main/data/peg";
const get = async (path) => {
  if (process.env.PEG_LOCAL_DIR) {  // local preview only
    const fs = await import("node:fs");
    try { return fs.readFileSync(`${process.env.PEG_LOCAL_DIR}/${path}`, "utf8"); } catch { return null; }
  }
  try { const r = await fetch(`${RAW}/${path}`, { next: { revalidate: 300 } }); return r.ok ? await r.text() : null; } catch { return null; }
};
const parse = (t, d) => { try { return t ? JSON.parse(t) : d; } catch { return d; } };
export async function pegData() {
  const [latest, state, inc] = await Promise.all([get("latest.json"), get("state.json"), get("incidents.jsonl")]);
  const incidents = (inc || "").split("\n").filter(Boolean).map((l) => parse(l, null)).filter(Boolean).sort((a, b) => b.at - a.at);
  return { latest: parse(latest, { assets: {} }), state: parse(state, {}), incidents };
}

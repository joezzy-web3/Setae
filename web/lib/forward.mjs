// Reads the forward test straight from the public repo, refreshed every 5 minutes.
const RAW = "https://raw.githubusercontent.com/joezzy-web3/Setae/main/data/forward";
const get = async (path, kind = "json") => {
  try {
    const r = await fetch(`${RAW}/${path}`, { next: { revalidate: 300 } });
    if (!r.ok) return null;
    return kind === "json" ? await r.json() : await r.text();
  } catch { return null; }
};
const days = () => {
  const out = [], start = Date.UTC(2026, 11, 5), now = Date.now();
  for (let t = start; t <= now; t += 86400000) out.push(new Date(t).toISOString().slice(0, 10));
  return out.reverse();
};
export async function forwardData() {
  const dates = days();
  const [calibration, ...perDay] = await Promise.all([
    get("calibration.json"),
    ...dates.flatMap((d) => [get(`scores/${d}.jsonl`, "text"), get(`roots/${d}.json`)]),
  ]);
  const rows = dates.map((d, i) => {
    const text = perDay[i * 2], root = perDay[i * 2 + 1];
    return { date: d, scored: text ? text.trim().split("\n").filter(Boolean).length : 0, root };
  });
  return { calibration, rows };
}

// The newest launches the forward test scored (today and yesterday, UTC).
export async function recentScores(n = 12) {
  const d = days().slice(0, 2);
  const texts = await Promise.all(d.map((x) => get(`scores/${x}.jsonl`, "text")));
  return texts.flatMap((t) => (t || "").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }))
    .filter(Boolean).sort((a, b) => b.scored_at - a.scored_at || b.t0 - a.t0).slice(0, n);
}

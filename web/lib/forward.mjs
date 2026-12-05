// Reads the forward test from the public repo at its latest commit.
import { repoText } from "./repo.mjs";
const get = async (path, kind = "json") => {
  const t = await repoText(`data/forward/${path}`);
  if (t == null) return null;
  if (kind !== "json") return t;
  try { return JSON.parse(t); } catch { return null; }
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

// The forward test's committed record for one launch, if it was scored: which day's file and root hold it.
export async function forwardRecord(mint) {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint)) return null;
  const needle = `"mint": "${mint}"`;
  for (const d of days()) {
    const text = await get(`scores/${d}.jsonl`, "text");
    const line = (text || "").split("\n").find((l) => l.includes(needle));
    if (line) {
      let rec = null; try { rec = JSON.parse(line); } catch { return null; }
      return { date: d, rec, root: await get(`roots/${d}.json`) };
    }
  }
  return null;
}

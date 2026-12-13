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
  const [calibration, gradesText, namesText, incText, ...perDay] = await Promise.all([
    get("calibration.json"), get("grades.jsonl", "text"),
    repoText("data/watch/names.json"), repoText("data/watch/incidents.jsonl"),
    ...dates.flatMap((d) => [get(`scores/${d}.jsonl`, "text"), get(`roots/${d}.json`)]),
  ]);
  const lines = (t) => (t || "").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  let names = {}; try { names = JSON.parse(namesText || "{}"); } catch { names = {}; }
  const grades = Object.fromEntries(lines(gradesText).map((g) => [g.mint, g.alive_24h_strict]));
  const flagged = new Set(lines(incText).map((x) => x.mint));
  const rows = dates.map((d, i) => {
    const text = perDay[i * 2], root = perDay[i * 2 + 1];
    return { date: d, scored: text ? text.trim().split("\n").filter(Boolean).length : 0, root };
  });
  // Every scored launch, compact, for the browsable list on the forward page.
  const launches = dates.flatMap((d, i) => lines(perDay[i * 2]).map((r) => ({
    m: r.mint, n: names[r.mint] || null, s: r.score, t: r.n_trades, w: r.n_wallets, at: r.scored_at, d: r.launch_dex,
    g: r.mint in grades ? grades[r.mint] : null, f: flagged.has(r.mint) ? 1 : 0 })));
  return { calibration, rows, launches };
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

// Live day-2 rates by launchpad group and score band (complete reads), from the hourly calibration.
export async function liveRates() {
  return (await get("calibration.json"))?.live_rates || null;
}

// Model B's live test status (model_b_live.py, hourly).
export async function modelBLive() {
  return await get("model_b_live.json");
}

// The hourly calibration summary (forward.py calibration): predictions made, matured, model vs volume, by day.
export async function calibrationData() {
  return await get("calibration.json");
}

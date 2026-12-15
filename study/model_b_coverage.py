"""Robustness check for pre-registration 3 (Model B), added 15 Dec after an outside audit. Not a change to the frozen check.

The frozen check counts a rug if the watcher flagged it within the launch's 48-hour watch, as the watch ran. Quiet launches
leave data/watch/state.json once their watch ends, so their coverage lives in git history: this script rebuilds, for every
test launch, the latest point its watch reached, then reruns the test counting only rugs inside a window that EVERY test
launch was watched through. Run from a full clone (git history needed): python3 study/model_b_coverage.py
"""
import glob, json, subprocess, sys
import numpy as np
sys.path.insert(0, ".")
from model_b import rug_risk, venue_baseline, venue

T_FROM, T_TO = 1796817600, 1797120000
jl = lambda p: [json.loads(l) for l in open(p) if l.strip()]
rows = [r for f in sorted(glob.glob("data/forward/scores/*.jsonl")) for r in jl(f) if T_FROM <= r["t0"] < T_TO]
want = {r["mint"] for r in rows}; reach = {}
shas = subprocess.check_output(["git", "log", "--since=2026-12-09T10:00", "--until=2026-12-15T06:00", "--format=%H",
                                "--", "data/watch/state.json"], text=True).split()
for s in shas:
    try: st = json.loads(subprocess.check_output(["git", "show", f"{s}:data/watch/state.json"], text=True))
    except Exception: continue
    for m, v in st.items():
        if m in want and v: reach[m] = max(reach.get(m, 0), v.get("last_checked", 0))
hours = np.array([(reach.get(r["mint"], 0) - r["t0"]) / 3600 for r in rows])
H = float(np.floor(hours.min() * 10) / 10)
print(f"{len(rows)} test launches, {len(shas)} committed watch states; every launch watched through hour {H} "
      f"(median {np.median(hours):.1f}, {int((hours >= 47).sum())} to hour 47+)")

inc = {}
for x in jl("data/watch/incidents.jsonl"): inc.setdefault(x["mint"], []).append(x["at"])
def auc(y, p):
    p = np.asarray(p); r = p.argsort().argsort() + 1.0
    for v in np.unique(p): m = p == v; r[m] = r[m].mean()
    n1 = y.sum(); n0 = len(y) - n1
    return (r[y].sum() - n1 * (n1 + 1) / 2) / (n1 * n0)
pb = np.array([rug_risk(r) for r in rows]); pv = np.array([venue_baseline(r) for r in rows])
ps = np.array([venue(r) == "pumpswap" for r in rows])
for h in (H, 48):
    y = np.array([any(a <= r["t0"] + h * 3600 for a in inc.get(r["mint"], [])) for r in rows])
    ab, av = auc(y, pb), auc(y, pv); rng = np.random.default_rng(0); d = []
    for _ in range(2000):
        i = rng.integers(0, len(y), len(y)); d.append(auc(y[i], pb[i]) - auc(y[i], pv[i]))
    lo, hi = np.percentile(d, [2.5, 97.5])
    print(f"rugs by hour {h:g}: {int(y.sum())} | Model B {ab:.3f} vs launchpad {av:.3f}, difference {ab - av:+.3f} "
          f"(95% range {lo:+.3f} to {hi:+.3f}) | inside PumpSwap {auc(y[ps], pb[ps]):.3f}")

"""Checks pre-registration 3 (prereg_model_b.md). Frozen with it: run from the repo root, change nothing."""
import glob, json, sys
import numpy as np
sys.path.insert(0, ".")
from model_b import rug_risk, venue_baseline, venue

T_FROM, T_TO, WATCH = 1796817600, 1797120000, 172800   # 2026-12-09 12:00 UTC to 2026-12-13 00:00 UTC; 48-hour watch

jl = lambda p: [json.loads(l) for l in open(p) if l.strip()]
inc = {}
for x in jl("data/watch/incidents.jsonl"): inc.setdefault(x["mint"], []).append(x["at"])
latest = max((v or {}).get("last_checked", 0) for v in json.load(open("data/watch/state.json")).values())   # how far the committed watch reaches
rows = [r for f in sorted(glob.glob("data/forward/scores/*.jsonl")) for r in jl(f) if T_FROM <= r["t0"] < T_TO]
done = [r for r in rows if r["t0"] + WATCH <= latest]          # watch over, as far as the committed record shows
y = np.array([any(a <= r["t0"] + WATCH for a in inc.get(r["mint"], [])) for r in done])

def auc(y, p):
    p = np.asarray(p); r = p.argsort().argsort() + 1.0
    for v in np.unique(p):                                     # average ranks for ties
        m = p == v; r[m] = r[m].mean()
    n1 = y.sum(); n0 = len(y) - n1
    return (r[y].sum() - n1 * (n1 + 1) / 2) / (n1 * n0)

print(f"test set: {len(rows)} launches scored, {len(done)} with their 48-hour watch over, {int(y.sum())} rugs among those")
if len(done) < len(rows) or y.sum() < 30:
    print("result: not final yet" if len(done) < len(rows) else "", "(inconclusive below 30 rugs)" if y.sum() < 30 else "")
if y.sum() == 0 or y.sum() == len(y): raise SystemExit
pb = np.array([rug_risk(r) for r in done]); pv = np.array([venue_baseline(r) for r in done])
ab, av = auc(y, pb), auc(y, pv)
rng = np.random.default_rng(0); d = []
for _ in range(2000):
    i = rng.integers(0, len(y), len(y))
    if 0 < y[i].sum() < len(i): d.append(auc(y[i], pb[i]) - auc(y[i], pv[i]))
lo, hi = np.percentile(d, [2.5, 97.5])
h1 = (ab - av) >= 0.05 and lo > 0
print(f"H1: Model B AUC {ab:.3f} vs launchpad alone {av:.3f}, difference {ab - av:+.3f} (95% range {lo:+.3f} to {hi:+.3f}) -> {'PASS' if h1 else 'FAIL'}")
ps = np.array([venue(r) == "pumpswap" for r in done])
if 0 < y[ps].sum() < ps.sum():
    a2 = auc(y[ps], pb[ps]); print(f"H2: within PumpSwap launches ({int(ps.sum())}, {int(y[ps].sum())} rugs), Model B AUC {a2:.3f} (rule: at least 0.70) -> {'PASS' if a2 >= 0.70 else 'FAIL'}")

# Early look (reported, not the pass rule): the same comparison graded 6 hours after launch, when about 96% of rugs
# in the training data had happened. Available about a day after each launch instead of two.
EARLY = 6 * 3600
er = [r for r in rows if r["t0"] + EARLY <= latest]
ey = np.array([any(a <= r["t0"] + EARLY for a in inc.get(r["mint"], [])) for r in er])
if 0 < ey.sum() < len(ey):
    eb = auc(ey, [rug_risk(r) for r in er]); ev = auc(ey, [venue_baseline(r) for r in er])
    print(f"early look (6 h): {len(er)} launches, {int(ey.sum())} rugs, Model B AUC {eb:.3f} vs launchpad alone {ev:.3f} ({eb - ev:+.3f})")
# Timing (reported): of the test's liquidity pulls with an on-chain time recorded, how many came after minute 30.
st = json.load(open("data/watch/state.json")); fr = [st[r["mint"]]["first_removal_at"] - r["t0"] for r in done
      if y[done.index(r)] and (st.get(r["mint"]) or {}).get("first_removal_at")]
if fr: print(f"timing: {sum(1 for d in fr if d > 1800)} of {len(fr)} pulls with an on-chain time happened after minute 30")

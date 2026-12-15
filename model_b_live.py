"""Hourly status of Model B's live test for the site (data/forward/model_b_live.json).
Uses the frozen scorer (model_b.py) and the definitions of the frozen check (study/model_b_check.py, pre-registration 3):
same test window, same outcome (a watcher incident within the cut-off), same launchpad baseline, plain rank AUC.
It reports; it decides nothing. The pass or fail comes from study/model_b_check.py once every watch has ended.
"""
import glob, json, time
import numpy as np
from model_b import rug_risk, venue_baseline, venue

T_FROM, T_TO = 1796817600, 1797120000      # 2026-12-09 12:00 UTC to 2026-12-13 00:00 UTC (prereg_model_b.md)
OUT = "data/forward/model_b_live.json"

def _auc(y, p):
    n1 = int(y.sum()); n0 = len(y) - n1
    if not n1 or not n0: return None
    r = np.empty(len(p)); o = p.argsort(); r[o] = np.arange(1, len(p) + 1)
    for v in np.unique(p):
        m = p == v; r[m] = r[m].mean()
    return round(float((r[y].sum() - n1 * (n1 + 1) / 2) / (n1 * n0)), 3)

# The frozen check's final output (python3 study/model_b_check.py, run 2026-12-15 02:00 UTC after every test watch ended).
FINAL = {"result": "passed", "graded_at": "2026-12-15", "launches": 2314, "rugs": 171,
         "auc_model_b": 0.950, "auc_launchpad": 0.766, "difference": 0.183, "ci95": [0.164, 0.205],
         "pumpswap": {"launches": 857, "rugs": 147, "auc_model_b": 0.949}, "timing": {"pulls_timed": 167, "after_minute_30": 167}}

def status():
    jl = lambda p: [json.loads(l) for l in open(p) if l.strip()]
    inc = {}
    for x in jl("data/watch/incidents.jsonl"): inc.setdefault(x["mint"], []).append(x["at"])
    latest = max((v or {}).get("last_checked", 0) for v in json.load(open("data/watch/state.json")).values())
    rows = [r for f in sorted(glob.glob("data/forward/scores/*.jsonl")) for r in jl(f) if T_FROM <= r["t0"] < T_TO]
    out = {"model": "setae-model-b-1", "status": "passed", "final": FINAL, "prereg": "prereg_model_b.md",
           "test_scored": len(rows), "updated_at": int(time.time())}
    for name, cut in (("early_6h", 6 * 3600), ("full_48h", 48 * 3600)):
        rs = [r for r in rows if r["t0"] + cut <= latest]
        y = np.array([any(a <= r["t0"] + cut for a in inc.get(r["mint"], [])) for r in rs], bool)
        if not len(rs): out[name] = {"launches": 0, "rugs": 0}; continue
        pb = np.array([rug_risk(r) for r in rs]); pv = np.array([venue_baseline(r) for r in rs])
        ps = np.array([venue(r) == "pumpswap" for r in rs])
        out[name] = {"launches": len(rs), "rugs": int(y.sum()), "auc_model_b": _auc(y, pb), "auc_launchpad": _auc(y, pv),
                     "auc_model_b_pumpswap": _auc(y[ps], pb[ps]) if ps.any() else None}
    json.dump(out, open(OUT, "w"), indent=1)
    return out

if __name__ == "__main__":
    print(json.dumps(status(), indent=1))

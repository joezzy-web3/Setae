"""Robustness of the forward test: does the model still beat volume alone when launches are not treated as independent?
Launches from the same day or the same launchpad share market conditions, so plain bootstrap ranges can be too narrow.
Resamples whole clusters (launch day, launchpad, or launchpad x day) instead of single launches, and reports every
cluster's own AUCs, deterioration included. Same population as the forward page's headline (forward.official):
launched from 6 December, complete reads. With few clusters these ranges are rough: a range is only reported when
there are at least 5 clusters, and launchpad x day groups are nested inside launchpads and days, so they are not
independent evidence of generalisation.
Usage: python3 study/forward_robust.py   (writes data/forward/robust.json)
"""
import glob, json, time
import numpy as np

jl = lambda p: [json.loads(l) for l in open(p) if l.strip()]
grades = {g["mint"]: g["alive_24h_strict"] for g in jl("data/forward/grades.jsonl")}
import sys; sys.path.insert(0, ".")
from forward import official
rows = [r for f in sorted(glob.glob("data/forward/scores/*.jsonl")) for r in jl(f) if r["mint"] in grades and official(r)]
MIN_CLUSTERS = 5
y = np.array([grades[r["mint"]] for r in rows], bool)
pm = np.array([r["score"] for r in rows]); pv = np.array([r["vol_score"] for r in rows])
day = np.array([time.strftime("%Y-%m-%d", time.gmtime(r["t0"])) for r in rows])
pad = np.array([r.get("launch_dex") or "?" for r in rows])

def auc(y, p):
    n1 = y.sum(); n0 = len(y) - n1
    if not n1 or not n0: return None
    order = p.argsort(); r = np.empty(len(p)); r[order] = np.arange(1, len(p) + 1)
    for v in np.unique(p[np.r_[False, np.diff(p[order]) == 0]] if len(p) > 1 else []):
        m = p == v; r[m] = r[m].mean()
    return (r[y].sum() - n1 * (n1 + 1) / 2) / (n1 * n0)

def lift(i):
    a, b = auc(y[i], pm[i]), auc(y[i], pv[i])
    return None if a is None or b is None else a - b

def boot(groups, n=2000, seed=0):
    rng = np.random.default_rng(seed); keys = np.unique(groups); idx = {k: np.where(groups == k)[0] for k in keys}; out = []
    for _ in range(n):
        i = np.concatenate([idx[k] for k in rng.choice(keys, len(keys))])
        d = lift(i)
        if d is not None: out.append(d)
    return [round(float(x), 3) for x in np.percentile(out, [2.5, 97.5])], len(keys)

allidx = np.arange(len(y))
res = {"launches": len(y), "still_trading": int(y.sum()), "auc_model": round(auc(y, pm), 3), "auc_volume": round(auc(y, pv), 3),
       "lift": round(lift(allidx), 3), "ranges_95": {}}
for name, g in [("launches (plain)", allidx), ("launch day", day), ("launchpad", pad), ("launchpad x day", np.char.add(pad, day))]:
    k = len(np.unique(g))
    res["ranges_95"][name] = {"range": boot(g)[0], "clusters": int(k)} if k >= MIN_CLUSTERS else {"range": None, "clusters": int(k), "note": f"fewer than {MIN_CLUSTERS} clusters: not resampled"}
res["by_day"] = {d: {"launches": int((day == d).sum()), "still_trading": int(y[day == d].sum()),
                     "auc_model": (lambda a: a and round(a, 3))(auc(y[day == d], pm[day == d])),
                     "auc_volume": (lambda a: a and round(a, 3))(auc(y[day == d], pv[day == d]))} for d in sorted(set(day))}
res["by_launchpad"] = {p: {"launches": int((pad == p).sum()), "still_trading": int(y[pad == p].sum()),
                           "auc_model": (lambda a: a and round(a, 3))(auc(y[pad == p], pm[pad == p])),
                           "auc_volume": (lambda a: a and round(a, 3))(auc(y[pad == p], pv[pad == p]))} for p in sorted(set(pad))}
json.dump(res, open("data/forward/robust.json", "w"), indent=1)
print(f"{res['launches']} graded launches, {res['still_trading']} still trading; model {res['auc_model']} vs volume {res['auc_volume']}, lift {res['lift']:+}")
for k, v in res["ranges_95"].items():
    print(f"  95% range, resampling {k} ({v['clusters']} clusters): " + (f"{v['range'][0]:+} to {v['range'][1]:+}" if v["range"] else v["note"]))
for k, v in {**res["by_day"], **res["by_launchpad"]}.items(): print(f"  {k}: {v}")

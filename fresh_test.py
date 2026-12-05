"""PRE-REGISTERED ONE-SHOT TEST (see prereg.md). Runs once; refuses to run again."""
import json, os, subprocess, sys
import numpy as np
from sklearn.metrics import roc_auc_score, brier_score_loss
from modelsel import load, v, SETS, MODELS

RESULT = "data/study/fresh_result.json"
if os.path.exists(RESULT):
    print("Already run once. Result:\n" + open(RESULT).read()); sys.exit(0)

FEATS = SETS["all but price"]
dev = load("data/study/tokens_v2.csv", "data/cohort2")
fresh = load("data/study/fresh_v2.csv", "data/cohort3")
dev_mints = {r["mint"] for r in dev}
fresh = [r for r in fresh if r["mint"] not in dev_mints]          # never test on a token we learned from
X = lambda rows, ks: np.array([[v(r, k) for k in ks] for r in rows])

def one(target):
    ytr = np.array([int(r[target]) for r in dev]); yte = np.array([int(r[target]) for r in fresh])
    m = MODELS["boosted trees"](); m.fit(X(dev, FEATS), ytr)
    b = MODELS["logistic"](); b.fit(X(dev, ["vol_usd"]), ytr)
    pm = m.predict_proba(X(fresh, FEATS))[:, 1]; pb = b.predict_proba(X(fresh, ["vol_usd"]))[:, 1]
    am, ab = roc_auc_score(yte, pm), roc_auc_score(yte, pb)
    rng = np.random.default_rng(7); lifts = []
    for _ in range(2000):
        i = rng.integers(0, len(yte), len(yte))
        if yte[i].min() == yte[i].max(): continue
        lifts.append(roc_auc_score(yte[i], pm[i]) - roc_auc_score(yte[i], pb[i]))
    lo, hi = np.percentile(lifts, [2.5, 97.5])
    calib = []
    for a in [0, .2, .4, .6, .8]:
        k = (pm >= a) & (pm < a + .2) if a < .8 else pm >= .8
        if k.sum(): calib.append({"bucket": f"{int(a*100)}-{int(a*100)+20}%", "predicted": round(float(pm[k].mean()), 3),
                                  "actual": round(float(yte[k].mean()), 3), "n": int(k.sum())})
    return {"target": target, "n": len(yte), "base_rate": round(float(yte.mean()), 3),
            "auc_model": round(am, 3), "auc_volume": round(ab, 3), "lift": round(am - ab, 3),
            "lift_95": [round(float(lo), 3), round(float(hi), 3)],
            "brier_model": round(brier_score_loss(yte, pm), 3), "brier_volume": round(brier_score_loss(yte, pb), 3),
            "calibration": calib}

primary = one("alive_24h_strict")
secondary = one("alive_7d_strict")
verdict = "PASS" if primary["lift_95"][0] > 0 else "FAIL"
commit = subprocess.run(["git", "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()
out = {"verdict": verdict, "rule": "PASS if the lower end of the 95% range of the 24h lift is above 0",
       "code_commit": commit, "features": FEATS, "primary_24h": primary, "secondary_7d": secondary,
       "source": "Data by Coingecko API"}
json.dump(out, open(RESULT, "w"), indent=1)
p = primary
print(f"VERDICT: {verdict}\n24h (primary): n={p['n']} | model AUC {p['auc_model']} vs volume {p['auc_volume']} | "
      f"lift {p['lift']:+} [{p['lift_95'][0]:+} to {p['lift_95'][1]:+}]")
s = secondary
print(f"7d (secondary): model AUC {s['auc_model']} vs volume {s['auc_volume']} | lift {s['lift']:+} [{s['lift_95'][0]:+} to {s['lift_95'][1]:+}]")
print(f"saved to {RESULT}")

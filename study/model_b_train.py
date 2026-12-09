"""Builds model_b.json (Setae Model B, rug risk). Run once, from the repo root, before the freeze; never after.
Training set: every scored launch whose 48-hour watch had ended when this ran (t0 + 48 h <= TRAIN_END).
Outcome: any watcher incident (liquidity pulled, developer sold, linked wallets sold) during that watch.
Model: logistic regression on standardized inputs, C = 0.3 (chosen on a time split: first 60% of launches to train,
the later 40% to check; see prereg_model_b.md). Needs scikit-learn and numpy; scoring (model_b.py) does not.
Usage: python3 study/model_b_train.py <TRAIN_END unix seconds>
"""
import glob, json, subprocess, sys
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
sys.path.insert(0, ".")
from model_b import NAMES, vec, venue

END = int(sys.argv[1])
jl = lambda p: [json.loads(l) for l in open(p) if l.strip()]
rows = [r for f in sorted(glob.glob("data/forward/scores/*.jsonl")) for r in jl(f) if r["t0"] + 172800 <= END]
bad = {x["mint"] for x in jl("data/watch/incidents.jsonl") if x["at"] <= END}
X = np.array([vec(r) for r in rows]); y = np.array([r["mint"] in bad for r in rows])
sc = StandardScaler().fit(X); scale = np.where(sc.scale_ > 0, sc.scale_, 1.0)
m = LogisticRegression(C=0.3, max_iter=5000).fit((X - sc.mean_) / scale, y)
rates = {}
for r, yy in zip(rows, y): rates.setdefault(venue(r), []).append(yy)
out = {"model": "setae-model-b-1", "question": "liquidity pulled, developer sold or linked wallets sold within the 48-hour watch",
       "inputs": NAMES, "mean": sc.mean_.round(6).tolist(), "scale": scale.round(6).tolist(),
       "coef": m.coef_[0].round(6).tolist(), "intercept": round(float(m.intercept_[0]), 6),
       "venue_rates": {k: round(float(np.mean(v)), 6) for k, v in sorted(rates.items())},
       "train": {"t0_last": max(r["t0"] for r in rows), "train_end": END, "launches": len(rows), "rugs": int(y.sum()),
                 "data_commit": subprocess.run(["git", "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()}}
json.dump(out, open("model_b.json", "w"), indent=1)
print(f"trained on {len(rows)} launches, {int(y.sum())} rugs; venue rates {out['venue_rates']}")

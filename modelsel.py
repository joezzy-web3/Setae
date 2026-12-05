"""Model selection on the DEV SET only (time-based cross-validation).
Outcome: alive_24h_strict. Nothing here touches the fresh held-out set."""
import csv, json, glob, math, collections
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.metrics import roc_auc_score

TARGET = "alive_24h_strict"
LOG = {"vol_usd", "n_trades", "n_wallets", "median_trade_usd", "max_block_buyers", "dev_prior", "first_big_sell_min"}
SETS = {
    "volume only": ["vol_usd"],
    "proven 4": ["vol_usd", "buy_share", "decay", "ret_30m"],
    "all signals": ["vol_usd", "buy_share", "decay", "ret_30m", "fresh_late", "net_flow", "seller_buyer_ratio",
                    "median_trade_usd", "max_block_buyers", "dev_sell_ratio", "launch_block_share",
                    "first_big_sell_min", "dev_prior", "dev_sold_30m"],
    "all but price": ["vol_usd", "buy_share", "decay", "fresh_late", "net_flow", "seller_buyer_ratio",
                      "median_trade_usd", "max_block_buyers", "dev_sell_ratio", "dev_prior"],
    "compact": ["vol_usd", "fresh_late", "net_flow", "decay", "ret_30m", "dev_prior"],
}
MODELS = {
    "logistic": lambda: make_pipeline(StandardScaler(), LogisticRegression(C=0.5, max_iter=2000)),
    "boosted trees": lambda: HistGradientBoostingClassifier(max_depth=3, learning_rate=0.05, max_iter=200,
                                                            min_samples_leaf=40, l2_regularization=1.0, random_state=7),
}

def v(r, k):
    x = float(r[k])
    if k in LOG: return math.log1p(max(x, 0))
    if k == "ret_30m": return math.log1p(min(max(x, -0.99), 50))
    if k == "decay": return math.log1p(min(x, 50))
    return x

def load(table, cohort_dir):
    rows = list(csv.DictReader(open(table)))
    info = {}
    for f in glob.glob(f"{cohort_dir}/*.json"):
        r = json.load(open(f)); info[r["mint"]] = (r["info"].get("developer_address"), r["t0"])
    by_dev = collections.defaultdict(list)
    for d, t0 in info.values():
        if d: by_dev[d].append(t0)
    for r in rows:
        d, t0 = info[r["mint"]]
        r["t0"] = t0
        r["dev_prior"] = sum(1 for t in by_dev.get(d, []) if t < t0) if d else 0
    return sorted(rows, key=lambda r: r["t0"])

if __name__ == "__main__":
    rows = load("data/study/tokens_v2.csv", "data/cohort2")
    y = np.array([int(r[TARGET]) for r in rows])
    X = lambda ks: np.array([[v(r, k) for k in ks] for r in rows])
    K = 5; edges = [round(len(rows) * i / K) for i in range(K + 1)]
    folds = [(np.arange(0, edges[k]), np.arange(edges[k], edges[k + 1])) for k in range(2, K)]
    xb = X(SETS["volume only"]); base = []
    for tr, te in folds:
        m = MODELS["logistic"](); m.fit(xb[tr], y[tr]); base.append(roc_auc_score(y[te], m.predict_proba(xb[te])[:, 1]))
    print(f"dev set: {len(rows)} launches, outcome {TARGET}")
    print("folds (train older -> test next newer):", ", ".join(f"{len(tr)}->{len(te)} (alive {100*y[te].mean():.0f}%)" for tr, te in folds))
    print("volume-only AUC per fold:", " ".join(f"{a:.3f}" for a in base), "\n")
    res = []
    for s, ks in SETS.items():
        if s == "volume only": continue
        Xs = X(ks)
        for mn, mk in MODELS.items():
            aucs = []
            for tr, te in folds:
                m = mk(); m.fit(Xs[tr], y[tr]); aucs.append(roc_auc_score(y[te], m.predict_proba(Xs[te])[:, 1]))
            lifts = [a - b for a, b in zip(aucs, base)]
            res.append({"set": s, "model": mn, "mean_lift": float(np.mean(lifts)), "worst_lift": float(min(lifts)),
                        "aucs": [round(a, 3) for a in aucs]})
    res.sort(key=lambda d: d["mean_lift"], reverse=True)
    for d in res:
        print(f"  {d['set']:14} {d['model']:14} mean lift {d['mean_lift']:+.3f} | worst fold {d['worst_lift']:+.3f} | AUCs {d['aucs']}")
    ok = [d for d in res if d["worst_lift"] > 0]
    pick = ok[0] if ok else None
    print("\nRULE: highest mean lift among candidates that beat volume in EVERY fold")
    print("CHOSEN:", f"{pick['set']} + {pick['model']} (mean lift {pick['mean_lift']:+.3f})" if pick else "none beat volume in every fold")
    json.dump({"target": TARGET, "volume_fold_aucs": [round(a, 3) for a in base], "results": res,
               "chosen": pick, "features": SETS[pick["set"]] if pick else None},
              open("data/study/modelsel.json", "w"), indent=1)

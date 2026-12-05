"""The frozen pre-registered model (prereg.md), trained from data/study/train_dev.csv.
export: writes web/model.json so the website scores with the exact same trees."""
import csv, json, sys
import numpy as np
from modelsel import v, MODELS, LOG
from tp_features import MODEL_FEATS

def train(path="data/study/train_dev.csv"):
    rows = list(csv.DictReader(open(path)))
    y = np.array([int(r["alive_24h_strict"]) for r in rows])
    model = MODELS["boosted trees"](); model.fit(np.array([[v(r, k) for k in MODEL_FEATS] for r in rows]), y)
    base = MODELS["logistic"](); base.fit(np.array([[v(r, "vol_usd")] for r in rows]), y)
    return model, base, rows

def export(out="web/model.json", check_out="web/model_check.json"):
    model, base, rows = train()
    trees = []
    for it in model._predictors:
        n = it[0].nodes
        trees.append({"value": n["value"].tolist(), "feature": n["feature_idx"].tolist(),
                      "threshold": n["num_threshold"].tolist(), "left": n["left"].tolist(),
                      "right": n["right"].tolist(), "leaf": n["is_leaf"].astype(int).tolist(),
                      "missing_left": n["missing_go_to_left"].astype(int).tolist()})
    sc, lr = base.named_steps["standardscaler"], base.named_steps["logisticregression"]
    json.dump({"model": "prereg-795771c", "features": MODEL_FEATS, "log_features": sorted(LOG & set(MODEL_FEATS)),
               "decay_cap": 50, "baseline_raw": float(model._baseline_prediction.ravel()[0]), "trees": trees,
               "volume_baseline": {"mean": float(sc.mean_[0]), "scale": float(sc.scale_[0]),
                                   "coef": float(lr.coef_[0][0]), "intercept": float(lr.intercept_[0])}},
              open(out, "w"))
    X = np.array([[v(r, k) for k in MODEL_FEATS] for r in rows])
    json.dump({"rows": [{k: float(r[k]) for k in MODEL_FEATS} for r in rows],
               "python_score": model.predict_proba(X)[:, 1].tolist(),
               "python_vol_score": base.predict_proba(np.array([[v(r, "vol_usd")] for r in rows]))[:, 1].tolist()},
              open(check_out, "w"))
    print(f"exported {len(trees)} trees -> {out}; parity sample of {len(rows)} -> {check_out}")

if __name__ == "__main__" and sys.argv[1:] == ["export"]:
    export()

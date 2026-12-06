"""Writes the frozen model's training table (dev set only) and the dev-launch registry.
Both hold per-token numbers and public on-chain addresses only; safe to commit."""
import csv, json, glob, os
from modelsel import load
from tp_features import MODEL_FEATS
rows = load("data/study/tokens_v2.csv", "data/cohort2")
cols = ["mint", "t0"] + MODEL_FEATS + ["alive_24h_strict", "alive_7d_strict"]
with open("data/study/train_dev.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(cols); w.writerows([[r[c] for c in cols] for r in rows])
reg = []
for d in ["data/cohort2", "data/cohort3"]:
    for fn in glob.glob(f"{d}/*.json"):
        r = json.load(open(fn)); dev = r["info"].get("developer_address")
        if dev: reg.append((dev, r["t0"], r["mint"]))
os.makedirs("data/forward", exist_ok=True)
with open("data/forward/dev_registry.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(["dev", "t0", "mint"]); w.writerows(sorted(set(reg)))
print(f"train_dev.csv: {len(rows)} launches | dev_registry.csv: {len(reg)} launches")

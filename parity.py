"""Checks that tp_features.py reproduces the study's numbers exactly on the dev set."""
import csv, json, glob, collections
from tp_features import compute, dev_prior, MODEL_FEATS
from modelsel import load
study = {r["mint"]: r for r in load("data/study/tokens_v2.csv", "data/cohort2")}
reg = collections.defaultdict(list); recs = {}
for f in glob.glob("data/cohort2/*.json"):
    r = json.load(open(f)); recs[r["mint"]] = r
    d = r["info"].get("developer_address")
    if d: reg[d].append(r["t0"])
bad = collections.Counter(); checked = 0
for mint, s in study.items():
    r = recs[mint]; dev = r["info"].get("developer_address")
    live = compute(r["t0"], r["trades_30m"], dev); live["dev_prior"] = dev_prior(reg, dev, r["t0"])
    checked += 1
    for k in MODEL_FEATS + ["n_trades", "n_wallets"]:
        if abs(float(live[k]) - float(s[k])) > 1e-9: bad[k] += 1
print(f"checked {checked} launches |", "ALL MATCH" if not bad else f"mismatches: {dict(bad)}")

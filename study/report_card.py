from stats import *
import json
R = sorted(csv.DictReader(open("data/study/tokens_strict.csv")), key=lambda r: -float(r["age_d"]))
cut = int(len(R) * 2 / 3); train, test = R[:cut], R[cut:]
OUT = ["alive_24h", "alive_24h_strict", "alive_7d", "alive_7d_strict"]
card = {}
for k in FEATS:
    card[k] = {}
    for tgt in OUT:
        ytr = [int(r[tgt]) for r in train]; yte = [int(r[tgt]) for r in test]
        sign = 1 if auc([val(r, k) for r in train], ytr) >= .5 else -1
        s = [sign * val(r, k) for r in test]
        lo, hi = boot(lambda idx: auc([s[i] for i in idx], [yte[i] for i in idx]), len(test))
        card[k][tgt] = {"auc": round(auc(s, yte), 3), "lo": round(lo, 3), "hi": round(hi, 3), "dir": sign}
    c = card[k]; ok = lambda t: c[t]["lo"] > 0.5
    flips = any(c[t]["hi"] < 0.5 for t in OUT)
    if ok("alive_24h") and ok("alive_24h_strict") and c["alive_24h"]["dir"] == c["alive_24h_strict"]["dir"]:
        v = "HOLDS (24h" + (" and 7d)" if ok("alive_7d") and ok("alive_7d_strict") else " only)")
    elif ok("alive_24h") and not ok("alive_24h_strict"): v = "ARTIFACT of the dollar rule"
    elif flips: v = "UNSTABLE (flips direction)"
    else: v = "NO SIGNAL (coin flip)"
    card[k]["verdict"] = v
for k in ["mint_auth", "freeze_auth"]:
    card[k] = {"fires_on": sum(int(r[k]) for r in R), "of": len(R), "verdict": "NEVER FIRES on these launches"}
meta = {"tokens": len(R), "learn_days": [train[-1]["age_d"], train[0]["age_d"]],
        "check_days": [test[-1]["age_d"], test[0]["age_d"]], "source": "Data by Coingecko API",
        "rules": {"dollar": "any hour with >= $100 volume after the window",
                  "activity": ">= 10 trades from >= 5 wallets in the following day"}}
json.dump({"meta": meta, "signals": card}, open("data/study/report_card.json", "w"), indent=1)
for k, c in card.items():
    a = c.get("alive_24h_strict", {}).get("auc", "")
    print(f"{k:16} {str(a):6} {c['verdict']}")

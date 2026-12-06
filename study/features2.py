from stats import auc, boot
import csv, json, glob, statistics, os
from datetime import datetime
ts = lambda s: int(datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp())
usd = lambda x: float(x.get("volume_in_usd") or 0)
base = {r["mint"]: r for r in csv.DictReader(open(os.environ.get("TP_STRICT", "data/study/tokens_strict.csv")))}
out = []
for f in glob.glob(os.environ.get("TP_COHORT", "data/cohort2") + "/*.json"):
    r = json.load(open(f)); b = base.get(r["mint"])
    if not b: continue
    t0, dev = r["t0"], r["info"].get("developer_address")
    tr = sorted((x for x in r["trades_30m"] if not x.get("is_anomalous")),
                key=lambda x: (int(x["block_number"]), ts(x["block_timestamp"])))
    buys = [x for x in tr if x["kind"] == "buy"]; sells = [x for x in tr if x["kind"] == "sell"]
    bu, su = sum(map(usd, buys)), sum(map(usd, sells))
    b0 = int(tr[0]["block_number"]) if tr else 0
    per_block, first_seen, counts = {}, {}, {}
    for x in buys: per_block.setdefault(x["block_number"], set()).add(x["tx_from_address"])
    for x in tr:
        first_seen.setdefault(x["tx_from_address"], ts(x["block_timestamp"]) - t0)
        counts[x["tx_from_address"]] = counts.get(x["tx_from_address"], 0) + 1
    big = [ts(x["block_timestamp"]) - t0 for x in sells if usd(x) >= 500]
    dbuy = sum(usd(x) for x in buys if dev and x["tx_from_address"] == dev)
    dsell = sum(usd(x) for x in sells if dev and x["tx_from_address"] == dev)
    buyers = {x["tx_from_address"] for x in buys}; sellers = {x["tx_from_address"] for x in sells}
    out.append({**b,
        "launch_block_share": round(sum(usd(x) for x in buys if int(x["block_number"]) <= b0 + 2) / bu, 3) if bu else 0,
        "max_block_buyers": max((len(v) for v in per_block.values()), default=0),
        "net_flow": round((bu - su) / (bu + su), 3) if bu + su else 0,
        "fresh_late": round(sum(1 for v in first_seen.values() if v >= 1200) / len(first_seen), 3) if first_seen else 0,
        "first_big_sell_min": round(min(big) / 60, 1) if big else 31,
        "dev_sell_ratio": round(min(dsell / dbuy, 5), 3) if dbuy else (5 if dsell else 0),
        "seller_buyer_ratio": round(len(sellers) / len(buyers), 3) if buyers else 0,
        "median_trade_usd": round(statistics.median(map(usd, tr)), 2) if tr else 0,
        "bot_share": round(sum(c for c in counts.values() if c >= 5) / len(tr), 3) if tr else 0})

with open(os.environ.get("TP_V2", "data/study/tokens_v2.csv"), "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(out[0].keys())); w.writeheader(); w.writerows(out)
if os.environ.get("TP_QUIET"): print(f"signals built for {len(out)} launches"); raise SystemExit
NEW = ["launch_block_share", "max_block_buyers", "net_flow", "fresh_late", "first_big_sell_min",
       "dev_sell_ratio", "seller_buyer_ratio", "median_trade_usd", "bot_share"]
OLD = ["vol_usd", "buy_share", "decay", "ret_30m"]
y = [int(r["alive_24h_strict"]) for r in out]
print(f"dev set: {len(out)} launches | EXPLORATION ONLY, not a test\n")
res = []
for k in OLD + NEW:
    s = [float(r[k]) for r in out]; a = auc(s, y); sign = 1 if a >= .5 else -1
    s2 = [sign * v for v in s]
    lo, hi = boot(lambda idx: auc([s2[i] for i in idx], [y[i] for i in idx]), len(out), 300)
    res.append((max(a, 1 - a), k, lo, hi, sign))
for a, k, lo, hi, sign in sorted(res, reverse=True):
    print(f"  {k:20} {a:.3f} [{lo:.3f}-{hi:.3f}] {'higher=better' if sign > 0 else 'higher=worse'}{'  (new)' if k in NEW else ''}")

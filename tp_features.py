"""Shared launch signals for live use (forward test, watcher, web).
Reproduces label.py + features2.py exactly, including rounding, so live scores
match what the frozen model was trained on. parity.py checks this on the dev set."""
import statistics
from datetime import datetime

MODEL_FEATS = ["vol_usd", "buy_share", "decay", "fresh_late", "net_flow", "seller_buyer_ratio",
               "median_trade_usd", "max_block_buyers", "dev_sell_ratio", "dev_prior"]
ts = lambda s: int(datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp())
usd = lambda x: float(x.get("volume_in_usd") or 0)

def dev_prior(registry, dev, t0):
    """Launches by the same dev seen before t0. registry: {dev: [t0, ...]}"""
    return sum(1 for t in registry.get(dev, []) if t < t0) if dev else 0

def compute(t0, trades_30m, dev):
    """trades_30m: raw trade attributes for [t0, t0+30min], anomalous included (they are dropped here)."""
    clean = [x for x in trades_30m if not x.get("is_anomalous")]
    # label.py part (sorted by time)
    tr = sorted(clean, key=lambda x: ts(x["block_timestamp"]))
    t = [ts(x["block_timestamp"]) for x in tr]
    buys = [x for x in tr if x.get("kind") == "buy"]
    early = sum(1 for s in t if s - t0 < 600); late = sum(1 for s in t if s - t0 >= 1200)
    f = {"n_trades": len(tr), "n_wallets": len({x["tx_from_address"] for x in tr}),
         "buy_share": round(len(buys) / len(tr), 3) if tr else 0,
         "vol_usd": round(sum(usd(x) for x in tr), 2),
         "decay": round(late / early, 3) if early else 0}
    # features2.py part (sorted by block, then time)
    tr = sorted(clean, key=lambda x: (int(x["block_number"]), ts(x["block_timestamp"])))
    buys = [x for x in tr if x["kind"] == "buy"]; sells = [x for x in tr if x["kind"] == "sell"]
    bu, su = sum(map(usd, buys)), sum(map(usd, sells))
    per_block, first_seen = {}, {}
    for x in buys: per_block.setdefault(x["block_number"], set()).add(x["tx_from_address"])
    for x in tr: first_seen.setdefault(x["tx_from_address"], ts(x["block_timestamp"]) - t0)
    dbuy = sum(usd(x) for x in buys if dev and x["tx_from_address"] == dev)
    dsell = sum(usd(x) for x in sells if dev and x["tx_from_address"] == dev)
    buyers = {x["tx_from_address"] for x in buys}; sellers = {x["tx_from_address"] for x in sells}
    f.update({
        "max_block_buyers": max((len(v) for v in per_block.values()), default=0),
        "net_flow": round((bu - su) / (bu + su), 3) if bu + su else 0,
        "fresh_late": round(sum(1 for v in first_seen.values() if v >= 1200) / len(first_seen), 3) if first_seen else 0,
        "dev_sell_ratio": round(min(dsell / dbuy, 5), 3) if dbuy else (5 if dsell else 0),
        "seller_buyer_ratio": round(len(sellers) / len(buyers), 3) if buyers else 0,
        "median_trade_usd": round(statistics.median(map(usd, tr)), 2) if tr else 0})
    f["real_launch"] = int(f["n_trades"] >= 20 and f["n_wallets"] >= 10)
    return f

import json, glob, csv, os, statistics
from datetime import datetime
ts = lambda s: int(datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp())
ACTIVE_USD, QUIET_H = 100, 72
os.makedirs("data/study", exist_ok=True)
flag = lambda v: v not in (None, "", "no", "No", False, 0, "0")

def price(x):
    p = x.get("price_to_in_usd") if x.get("kind") == "buy" else x.get("price_from_in_usd")
    try: return float(p)
    except (TypeError, ValueError): return None

rows = []
for f in glob.glob(os.environ.get("TP_COHORT", "data/cohort2") + "/*.json"):
    try: r = json.load(open(f))
    except Exception: continue
    t0, now, info, pools = r["t0"], r["collected_at"], r["info"], r["pools"]
    tr = sorted((x for x in r["trades_30m"] if not x.get("is_anomalous")), key=lambda x: ts(x["block_timestamp"]))
    t = [ts(x["block_timestamp"]) for x in tr]
    buys = [x for x in tr if x.get("kind") == "buy"]
    usd = lambda x: float(x.get("volume_in_usd") or 0)
    buy_vol = {}
    for x in buys: buy_vol[x["tx_from_address"]] = buy_vol.get(x["tx_from_address"], 0) + usd(x)
    tot_buy, dev = sum(buy_vol.values()), info.get("developer_address")
    dev_sell = sum(usd(x) for x in tr if dev and x["tx_from_address"] == dev and x.get("kind") == "sell")
    early = sum(1 for s in t if s - t0 < 600); late = sum(1 for s in t if s - t0 >= 1200)
    prices = [p for p in (price(x) for x in tr) if p]
    first = min(pools, key=lambda p: p["created"])
    active = [c[0] for c in r["ohlcv"] if c[5] and float(c[5]) >= ACTIVE_USD]
    last = max(active) if active else t0
    row = {"mint": r["mint"], "launch_dex": first["dex"], "n_trades": len(tr),
        "n_wallets": len({x["tx_from_address"] for x in tr}),
        "buy_share": round(len(buys) / len(tr), 3) if tr else 0,
        "vol_usd": round(sum(usd(x) for x in tr), 2),
        "top_buyer_share": round(max(buy_vol.values()) / tot_buy, 3) if tot_buy else 0,
        "dev_sold_30m": int(dev_sell > 0), "dev_sell_usd": round(dev_sell, 2),
        "decay": round(late / early, 3) if early else 0,
        "ret_30m": round(prices[-1] / prices[0] - 1, 3) if len(prices) > 1 and prices[0] else 0,
        "graduated_30m": int(any(p["dex"] != first["dex"] and p["created"] <= t0 + 1800 for p in pools)),
        "mint_auth": int(flag(info.get("mint_authority"))), "freeze_auth": int(flag(info.get("freeze_authority"))),
        "anomalous": sum(1 for x in r["trades_30m"] if x.get("is_anomalous")),
        "trades_complete": int(r["trades_complete"]),
        "liq_now": round(sum(p["reserve_usd"] for p in pools), 2),
        "lifespan_h": round((last + 3600 - t0) / 3600, 1),
        "alive_24h": int(last >= t0 + 86400), "alive_7d": int(last >= t0 + 7 * 86400),
        "dead": int((now - last) / 3600 > QUIET_H)}
    row["age_d"] = round((now - t0) / 86400, 1)
    row["qualified"] = int(row["n_trades"] >= 20 and row["n_wallets"] >= 10 and float(os.environ.get("TP_AGE_MIN", 10)) <= row["age_d"] <= float(os.environ.get("TP_AGE_MAX", 31)))
    rows.append(row)

with open(os.environ.get("TP_TABLE", "data/study/tokens.csv"), "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
q = [x for x in rows if x["qualified"]]
if os.environ.get("TP_QUIET"): print(f"labelled {len(rows)} tokens, {len(q)} real launches"); raise SystemExit
pct = lambda g, k: f"{100 * sum(x[k] for x in g) / len(g):.0f}%" if g else "-"
print(f"tokens: {len(rows)} | real launches: {len(q)} | alive@24h: {pct(q,'alive_24h')} | "
      f"alive@7d: {pct(q,'alive_7d')} | median lifespan: {statistics.median(x['lifespan_h'] for x in q) if q else '-'}h\n")
print("FIRST LOOK (not yet a proper test): survival at 24h, split at the median")
for k in ["n_trades", "n_wallets", "buy_share", "vol_usd", "top_buyer_share", "decay", "ret_30m"]:
    m = statistics.median(x[k] for x in q); hi = [x for x in q if x[k] > m]; lo = [x for x in q if x[k] <= m]
    print(f"  {k:16} high: {pct(hi,'alive_24h'):>4} ({len(hi)}) | low: {pct(lo,'alive_24h'):>4} ({len(lo)})")
for k in ["dev_sold_30m", "graduated_30m", "mint_auth", "freeze_auth"]:
    y = [x for x in q if x[k]]; n = [x for x in q if not x[k]]
    print(f"  {k:16} yes:  {pct(y,'alive_24h'):>4} ({len(y)}) | no:  {pct(n,'alive_24h'):>4} ({len(n)})")

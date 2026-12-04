import json, glob, time
from datetime import datetime
ts = lambda s: int(datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp())
now = time.time(); rows = []
for f in sorted(glob.glob("data/cohort/*.json")):
    r = json.load(open(f)); tr = r["trades_6h"]; dev = r["info"].get("developer_address")
    t = [ts(x["block_timestamp"]) for x in tr]
    order = "newest-first" if len(t) > 1 and t[0] > t[-1] else "oldest-first" if len(t) > 1 else "-"
    span = f"{(min(t)-r['t0'])/3600:.1f}h-{(max(t)-r['t0'])/3600:.1f}h" if t else "-"
    anom = sum(1 for x in tr if x.get("is_anomalous"))
    dev_sells = sum(1 for x in tr if dev and x["tx_from_address"] == dev and x.get("kind") == "sell")
    ol = ((r.get("ohlcv") or {}).get("data") or {}).get("attributes", {}).get("ohlcv_list", [])
    active = [c[0] for c in ol if c[5] and float(c[5]) >= 100]
    quiet_h = (now - max(active)) / 3600 if active else None
    closes = [float(c[4]) for c in ol if c[4]]
    dd = (1 - closes[0] / max(closes)) * 100 if closes and max(closes) > 0 else None
    status = "no-data" if quiet_h is None else ("QUIET>72h" if quiet_h > 72 else "active")
    rows.append(status)
    print(f"{r['mint'][:6]} trades={len(tr):4} {order:12} covers={span:11} anom={anom:3} "
          f"devsells={dev_sells:2} quiet={'-' if quiet_h is None else f'{quiet_h:5.0f}h'} "
          f"off-peak={'-' if dd is None else f'{dd:4.0f}%'} {status}")
print("\nstatus counts:", {s: rows.count(s) for s in set(rows)})

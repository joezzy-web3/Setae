import json, glob
from datetime import datetime
from cg import get
ts = lambda s: int(datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp())
f = [x for x in glob.glob("data/cohort/*.json") if x.split("/")[-1].startswith("3sGhCC")][0]
r = json.load(open(f)); mint, t0 = r["mint"], r["t0"]
cur, total = None, 0
for page in range(1, 21):
    params = {"from": t0, "to": t0 + 6 * 3600, "per_page": 300}
    if cur: params["cursor"] = cur
    st, d = get(f"/onchain/networks/solana/tokens/{mint}/trades/range", params)
    t = [ts(x["attributes"]["block_timestamp"]) for x in d.get("data", [])]
    total += len(t)
    if t: print(f"page {page:2}: {len(t)} trades, from {(min(t)-t0)/60:6.1f} to {(max(t)-t0)/60:6.1f} min after launch")
    cur = (d.get("meta") or {}).get("next_cursor")
    if not cur: break
print(f"total trades in first 6h: {total} | more pages left: {bool(cur)}")

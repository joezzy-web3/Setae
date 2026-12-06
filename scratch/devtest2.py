import csv, json, glob, collections
from datetime import datetime
from cg import get
ts = lambda s: int(datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp())
info = {}
for f in glob.glob("data/cohort2/*.json"):
    r = json.load(open(f)); d = r["info"].get("developer_address")
    if d: info[r["mint"]] = (d, r["t0"])
for mint, (dev, t0) in list(info.items())[:3]:
    st, d = get(f"/onchain/networks/solana/wallets/{dev}/trades", {"per_page": 300, "trading_period": "30d"})
    rows = [x["attributes"] for x in d.get("data", [])] if isinstance(d, dict) else []
    print(f"dev {dev[:6]} (30d lookback): status {st} | trades {len(rows)} | "
          f"before launch {sum(1 for x in rows if ts(x['block_timestamp']) < t0)}")
    if st != 200: print("  reply:", str(d)[:200])

lab = {r["mint"]: int(r["alive_24h_strict"]) for r in csv.DictReader(open("data/study/tokens_v2.csv"))}
by_dev = collections.defaultdict(list)
for mint, (dev, t0) in info.items(): by_dev[dev].append((t0, mint))
groups = collections.defaultdict(list)
for dev, launches in by_dev.items():
    for i, (t0, mint) in enumerate(sorted(launches)):
        if mint in lab: groups["first launch seen" if i == 0 else "dev launched before"].append(lab[mint])
print(f"\ndevs: {len(by_dev)} | devs with 2+ launches in our sample: {sum(1 for v in by_dev.values() if len(v) > 1)}")
for g, ys in groups.items():
    print(f"  {g:20} n={len(ys):4} | alive on day 2: {100 * sum(ys) / len(ys):.0f}%")
